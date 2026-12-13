import {
  PDFDocument,
  PDFName,
  PDFImage,
  StandardFonts,
  rgb,
  clip,
  endPath,
  rectangle,
  popGraphicsState,
  pushGraphicsState,
  degrees,
  type PDFEmbeddedPage,
  type PDFPage,
} from "pdf-lib";
import {
  layout,
  crop,
  slots,
  fitRect,
  pairUp,
  runList,
  valCheck,
  PT,
  nice,
  type Rect,
  type Settings,
  type Pair,
  type ArtRef,
} from "./model.ts";
export type Geometry = {
  w: number;
  h: number;
  angle: number;
  x: number;
  y: number;
  annotated?: boolean;
  empty?: boolean;
};
export type Asset = {
  name: string;
  kind: "pdf" | "jpg" | "png";
  data: Uint8Array;
  pages: Geometry[];
  doc?: PDFDocument;
};
type Embedded = { image: PDFImage } | { pdf: PDFEmbeddedPage } | null;
export type Job = { sources: Asset[]; pairs: Pair[]; settings: Settings };
export type Mode = "duplex" | "front" | "back" | "reverse";
const limits = "Choose at most 160 MB of source files and 1,000 designs.";
export async function inspect(name: string, bytes: Uint8Array): Promise<Asset> {
  if (!bytes.length || bytes.length > 160 * 1024 * 1024) throw Error(limits);
  if (/\.pdf$/i.test(name)) {
    let doc: PDFDocument;
    try {
      doc = await PDFDocument.load(bytes, { updateMetadata: false });
    } catch {
      throw Error(
        "Could not open " + name + ". Use a standard, unlocked PDF or export the pages as images.",
      );
    }
    if (!doc.getPageCount() || doc.getPageCount() > 2000)
      throw Error("Choose a PDF with 1 to 2,000 pages.");
    const pages = doc.getPages().map((page) => {
      const { x, y, width, height } = page.getCropBox();
      const angle = ((page.getRotation().angle % 360) + 360) % 360;
      if (![0, 90, 180, 270].includes(angle) || !(width > 0 && height > 0))
        throw Error("This PDF contains an unsupported page size or rotation.");
      return {
        x,
        y,
        w: angle % 180 ? height : width,
        h: angle % 180 ? width : height,
        angle,
        annotated: !!page.node.Annots()?.size(),
        empty: !page.node.Contents(),
      };
    });
    return { kind: "pdf", name, pages, data: bytes, doc };
  }
  if (!/\.(jpe?g|png)$/i.test(name)) throw Error("Choose PDF, JPEG or PNG artwork.");
  const kind = /\.png$/i.test(name) ? "png" : "jpg";
  try {
    if (kind === "png" && bytes.length >= 24) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      if (view.getUint32(16) * view.getUint32(20) > 60000000) throw Error("Large image");
    }
    const holder = await PDFDocument.create();
    const pic =
      kind === "png" ? await holder.embedPng(bytes.slice()) : await holder.embedJpg(bytes.slice());
    if (!pic.width || !pic.height) throw Error("Invalid image dimensions");
    return {
      kind,
      name,
      data: bytes,
      pages: [{ x: 0, y: 0, w: pic.width, h: pic.height, angle: 0 }],
    };
  } catch {
    throw Error("Unable to use " + name + ". Choose an RGB JPEG or PNG under 60 megapixels.");
  }
}
export function pairsFor(fronts: Asset[], backs: Asset[], alternating = false) {
  if ([...fronts, ...backs].reduce((n, x) => n + x.data.length, 0) > 160 * 1024 * 1024)
    throw Error(limits);
  const all = (items: Asset[], start = 0) =>
    items.flatMap((src, j) => src.pages.map((_, i): ArtRef => ({ file: start + j, page: i })));
  return pairUp(all(fronts), all(backs, fronts.length), alternating);
}
function newDocument(title: string) {
  return PDFDocument.create().then((doc) => {
    doc.setTitle(title);
    doc.setAuthor("SheetWeft");
    doc.setCreator("SheetWeft");
    doc.setProducer("SheetWeft");
    return doc;
  });
}
const reference = (a: ArtRef) => a.file + "/" + a.page;
async function embedded(doc: PDFDocument, sources: Asset[], refs: ArtRef[]) {
  const out = new Map<string, Embedded>();
  const table = new Map<number, Set<number>>();
  for (const r of refs) {
    if (!sources[r.file]?.pages[r.page])
      throw Error("A page is no longer available. Check the source list.");
    if (!table.has(r.file)) table.set(r.file, new Set());
    table.get(r.file)!.add(r.page);
  }
  for (const [index, parts] of table) {
    const source = sources[index];
    if (source.kind === "pdf") {
      const ids = Array.from(parts).filter((n) => !source.pages[n].empty);
      const pages = ids.map((n) => source.doc!.getPage(n));
      const bounds = pages.map((page) => {
        const { x, y, width, height } = page.getCropBox();
        return { left: x, bottom: y, right: x + width, top: y + height };
      });
      const content = await doc.embedPages(pages, bounds);
      for (const n of parts) out.set(index + "/" + n, null);
      ids.forEach((n, i) => out.set(index + "/" + n, { pdf: content[i] }));
    } else {
      const image =
        source.kind === "png"
          ? await doc.embedPng(source.data.slice())
          : await doc.embedJpg(source.data.slice());
      out.set(index + "/0", { image });
    }
  }
  return out;
}
function drawArt(page: PDFPage, box: Rect, asset: Embedded, geometry: Geometry, s: Settings) {
  if (!asset) return;
  const target = fitRect(geometry, box, s.fit),
    bottom = (s.paperH - target.y - target.h) * PT,
    left = target.x * PT;
  page.pushOperators(
    pushGraphicsState(),
    rectangle(box.x * PT, (s.paperH - box.y - box.h) * PT, box.w * PT, box.h * PT),
    clip(),
    endPath(),
  );
  if ("image" in asset)
    page.drawImage(asset.image, {
      x: left,
      y: bottom,
      width: target.w * PT,
      height: target.h * PT,
    });
  else {
    const angle = geometry.angle;
    const scale = (target.w * PT) / geometry.w;
    const x = left + ([180, 270].includes(angle) ? target.w * PT : 0);
    const y = bottom + ([90, 180].includes(angle) ? target.h * PT : 0);
    page.drawPage(asset.pdf, { x, y, xScale: scale, yScale: scale, rotate: degrees(-angle) });
  }
  page.pushOperators(popGraphicsState());
}
export async function printJob(
  { sources, pairs, settings: s }: Job,
  mode: Mode = "duplex",
  progress?: (n: number, total: number) => void,
) {
  const both = !!pairs[0]?.back;
  if (pairs.some((p) => !p.front || !!p.back !== both))
    throw Error("Some designs have unmatched backs.");
  if (!["duplex", "front", "back", "reverse"].includes(mode))
    throw Error("Choose a valid output order.");
  const g = layout(s, pairs.length, both),
    runs = runList(g, mode);
  const doc = await newDocument("SheetWeft - " + g.total + " cards - " + g.sheets + " sheets");
  const sides = Array.from(new Set(runs.map((r) => r.side)));
  const instances = await embedded(
    doc,
    sources,
    pairs.flatMap((p) => sides.map((k) => p[k]!)),
  );
  for (const [i, { sheet, side }] of runs.entries()) {
    const page = doc.addPage([s.paperW * PT, s.paperH * PT]);
    for (const item of slots(s, g, sheet, side)) {
      const ref = pairs[item.design][side]!;
      const src = sources[ref.file];
      drawArt(page, item.box, instances.get(reference(ref))!, src.pages[ref.page], s);
    }
    for (const [x1, y1, x2, y2] of crop(s, g, side))
      page.drawLine({
        start: { x: x1 * PT, y: (s.paperH - y1) * PT },
        end: { x: x2 * PT, y: (s.paperH - y2) * PT },
        color: rgb(0.08, 0.08, 0.08),
        thickness: 0.33,
      });
    if (progress && (i % 5 === 0 || i + 1 === runs.length)) {
      progress(i + 1, runs.length);
      await new Promise<void>((ok) => setTimeout(ok, 0));
    }
  }
  return new Uint8Array(await doc.save());
}
export async function testSheet(s: Settings) {
  valCheck(s);
  if (Math.min(s.paperW, s.paperH) < 120)
    throw Error("Choose a sheet at least 120 mm wide and tall for the alignment test.");
  const doc = await newDocument("SheetWeft duplex alignment test");
  const normal = await doc.embedFont(StandardFonts.Helvetica),
    bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.09, 0.11, 0.1),
    muted = rgb(0.28, 0.3, 0.3),
    light = rgb(0.57, 0.58, 0.59);
  const w = s.paperW,
    h = s.paperH;
  for (const back of [false, true]) {
    const page = doc.addPage([w * PT, h * PT]);
    function line(x: number, y: number, u: number, v: number, c = ink, t = 0.35) {
      page.drawLine({
        start: { x: x * PT, y: (h - y) * PT },
        end: { x: u * PT, y: (h - v) * PT },
        color: c,
        thickness: t,
      });
    }
    function txt(str: string, x: number, y: number, size = 9, b = false, c = ink) {
      const f = b ? bold : normal,
        scale = Math.min(size, ((w - 19) * PT) / f.widthOfTextAtSize(str, 1));
      page.drawText(str, {
        x: x * PT - f.widthOfTextAtSize(str, scale) / 2,
        y: (h - y) * PT - scale / 3,
        font: f,
        size: scale,
        color: c,
      });
    }
    txt(
      "SHEETWEFT     /     " +
        (back ? "BACK  02" : "FRONT  01") +
        "     /     " +
        s.flip.toUpperCase() +
        " EDGE",
      w / 2,
      10,
      10,
      true,
    );
    txt(
      back
        ? "Look at this side with the page held up to a light."
        : "Print both pages at actual size (100%) with duplex enabled.",
      w / 2,
      16,
      9,
      false,
      muted,
    );
    const pos = [
      [w / 2, h / 2],
      [18, 31],
      [w - 18, 31],
      [18, h - 31],
      [w - 18, h - 31],
    ];
    for (const [i, [x, y]] of pos.entries()) {
      if (back) {
        page.drawCircle({ x: x * PT, y: (h - y) * PT, size: 0.7 * PT, color: ink });
        page.drawCircle({
          x: x * PT,
          y: (h - y) * PT,
          size: 4.7 * PT,
          borderColor: ink,
          borderWidth: 0.7,
        });
      } else {
        for (let m = -8; m <= 8; m++) {
          line(x + m, y - 8, x + m, y + 8, m === 0 ? ink : light, m === 0 ? 0.85 : 0.3);
          line(x - 8, y + m, x + 8, y + m, m === 0 ? ink : light, m === 0 ? 0.85 : 0.3);
        }
        page.drawRectangle({
          x: (x - 8) * PT,
          y: (h - y - 8) * PT,
          width: 16 * PT,
          height: 16 * PT,
          borderWidth: 0.55,
          borderColor: ink,
        });
      }
    }
    txt(
      back
        ? "Each faint grid square is 1 mm. Measure from the center to the dot."
        : "Each square is 1 mm. Turn the sheet over to measure the dots.",
      w / 2,
      h / 2 - 16,
      10,
      true,
    );
    if (back) {
      txt(
        "Dot to the right? Use a negative X offset. Dot below? Use a negative Y.",
        w / 2,
        h / 2 + 16,
        9,
        true,
      );
      txt(
        "For example, 2 mm right and 1 mm down means X = -2 and Y = -1 mm.",
        w / 2,
        h / 2 + 22,
        8.7,
        false,
        muted,
      );
      txt("These targets are centered with no correction applied.", w / 2, h - 13, 9, false, muted);
    } else {
      txt(
        "If the corners disagree, check printer skew or paper feed before correcting.",
        w / 2,
        h / 2 + 16,
        9,
        false,
        muted,
      );
      const l = w / 2 - 50;
      line(l, h - 14, l + 100, h - 14);
      for (let i = 0; i <= 100; i++)
        line(l + i, h - 14, l + i, h - 14 - (i % 10 === 0 ? 4 : i % 5 === 0 ? 2.5 : 1.2), ink, 0.4);
      txt("Check this ruler measures exactly 100 mm", w / 2, h - 9, 8.5, true);
    }
  }
  return new Uint8Array(await doc.save());
}
