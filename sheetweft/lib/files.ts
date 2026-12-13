import type { Asset, Mode } from "./engine.ts";
import { pairUp, type Pair, type ArtRef, type Settings } from "./model.ts";
const runtime = "/engine.js",
  thumbnails = "/pdf-read.js";
export const engine = (): Promise<typeof import("./engine.ts")> => import(runtime);
const reader = (): Promise<typeof import("./thumbnails.ts")> => import(thumbnails);
const cache = new WeakMap<Asset, Map<number, Promise<string>>>();
const urls = new WeakMap<Asset, string>();
export const label = (a: ArtRef) => a.file + "-" + a.page;
export const presetPairs = pairUp(
  [0, 1, 2, 3, 4].map((page) => ({ file: 0, page })),
  [0, 1, 2, 3, 4].map((page) => ({ file: 1, page })),
);
export type Sources = { fronts: Asset[]; backs: Asset[]; alternate: boolean };
export const empty: Sources = { fronts: [], backs: [], alternate: false };
export function pairs(state: Sources, demo = false) {
  if (demo) return presetPairs;
  const refs = (files: Asset[], offset = 0) =>
    files.flatMap((source, i) => source.pages.map((_, page) => ({ file: i + offset, page })));
  return pairUp(refs(state.fronts), refs(state.backs, state.fronts.length), state.alternate);
}
export async function sample() {
  const { inspect } = await engine();
  return await Promise.all(
    ["fronts", "backs"].map(async (n) => {
      const res = await fetch("/examples/" + n + ".pdf");
      if (!res.ok) throw Error("The sample was unavailable. Try again.");
      return inspect(n + ".pdf", new Uint8Array(await res.arrayBuffer()));
    }),
  );
}
async function browserImage(file: File) {
  if (!/\.jpe?g$/i.test(file.name) || typeof createImageBitmap !== "function")
    return new Uint8Array(await file.arrayBuffer());
  const original = new Uint8Array(await file.arrayBuffer());
  // JPEGs without EXIF are embedded directly. Reorient phone photos consistently with their preview.
  if (!new TextDecoder("latin1").decode(original.subarray(0, 65536)).includes("Exif\u0000\u0000"))
    return original;
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    if (bitmap.width * bitmap.height > 60000000)
      throw Error("Use a smaller photo under 60 megapixels.");
    const c = document.createElement("canvas");
    c.width = bitmap.width;
    c.height = bitmap.height;
    const g = c.getContext("2d");
    if (!g) throw Error("Could not prepare this photo.");
    g.drawImage(bitmap, 0, 0);
    const result = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.97));
    if (!result) throw Error("Please convert this photo to PNG.");
    return new Uint8Array(await result.arrayBuffer());
  } finally {
    bitmap.close();
  }
}
export async function readFiles(files: File[], existing: Asset[], note: (s: string) => void) {
  if (files.some((f) => !/\.(pdf|png|jpe?g)$/i.test(f.name)))
    throw Error("Choose a PDF, PNG or JPEG file.");
  if (
    files.length + existing.length > 1000 ||
    files.reduce((sum, f) => sum + f.size, 0) +
      existing.reduce((sum, f) => sum + f.data.length, 0) >
      160 * 1024 * 1024
  )
    throw Error("Choose up to 1,000 files with a combined size under 160 MB.");
  const lib = await engine(),
    newItems: Asset[] = [];
  for (const [i, file] of files.entries()) {
    note("Opening file " + (i + 1) + " of " + files.length + "…");
    const data = await browserImage(file);
    newItems.push(await lib.inspect(file.name, data));
  }
  return newItems;
}
export function preview(asset: Asset, index: number) {
  let map = cache.get(asset);
  if (!map) {
    map = new Map();
    cache.set(asset, map);
  }
  let result = map.get(index);
  if (!result) {
    if (asset.kind === "pdf") result = reader().then((m) => m.thumb(asset, index));
    else {
      if (!urls.has(asset))
        urls.set(
          asset,
          URL.createObjectURL(
            new Blob([asset.data as BlobPart], {
              type: asset.kind === "png" ? "image/png" : "image/jpeg",
            }),
          ),
        );
      result = Promise.resolve(urls.get(asset)!);
    }
    if (map.size > 140) map.delete(map.keys().next().value!);
    map.set(index, result);
  }
  return result;
}
export function release(s: Asset) {
  const url = urls.get(s);
  if (url) URL.revokeObjectURL(url);
  if (s.kind === "pdf" && cache.has(s))
    void reader()
      .then((lib) => lib.clear(s))
      .catch(() => {});
  urls.delete(s);
  cache.delete(s);
}
export function quality(s: Settings, files: Asset[], items: Pair[]) {
  if (!files.length) return [];
  let mismatches = 0,
    dpi = Infinity,
    comments = false,
    blank = false;
  const w = s.w + 2 * s.bleed,
    h = s.h + 2 * s.bleed;
  const unique = new Set<string>();
  for (const pair of items)
    for (const ref of [pair.front, pair.back]) {
      if (!ref || unique.has(label(ref))) continue;
      unique.add(label(ref));
      const source = files[ref.file],
        current = source.pages[ref.page];
      if (current.empty) blank = true;
      if (current.annotated) comments = true;
      if (Math.abs(1 - current.w / current.h / (w / h)) > 0.008) mismatches++;
      if (source.kind !== "pdf") {
        const effective =
          (s.fit === "cover" ? Math.min : Math.max)(current.w / w, current.h / h) * 25.4;
        dpi = Math.min(dpi, effective);
      }
    }
  const warnings: string[] = [];
  if (mismatches)
    warnings.push(
      mismatches +
        " page" +
        (mismatches === 1 ? " has" : "s have") +
        " a different shape. " +
        (s.fit === "cover" ? "Fill will crop the edges." : "Fit will leave blank space."),
    );
  if (dpi < 180)
    warnings.push(
      "Lowest image resolution is " +
        Math.floor(dpi) +
        " ppi at this size. Check the printed detail.",
    );
  if (comments)
    warnings.push(
      "PDF fields and comments are omitted. Flatten the PDF first if you want those printed.",
    );
  if (blank) warnings.push("At least one source page is blank. Check your front and back order.");
  return warnings;
}
