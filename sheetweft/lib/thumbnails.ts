import {
  getDocument,
  GlobalWorkerOptions,
  VerbosityLevel,
  type PDFDocumentLoadingTask,
} from "pdfjs-dist";
import type { Asset } from "./engine.ts";
GlobalWorkerOptions.workerSrc = "/pdf-renderer.js";
const files = new WeakMap<Asset, PDFDocumentLoadingTask>();
export async function thumb(asset: Asset, index: number) {
  let task = files.get(asset);
  if (!task) {
    task = getDocument({
      data: asset.data.slice(),
      useSystemFonts: true,
      enableXfa: false,
      useWasm: false,
      canvasMaxAreaInBytes: 64000000,
      standardFontDataUrl: new URL("/pdf-fonts/", location.href).href,
      verbosity: VerbosityLevel.ERRORS,
    });
    files.set(asset, task);
  }
  const pdf = await task.promise;
  const page = await pdf.getPage(index + 1);
  const bounds = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({
    scale: Math.min(4, 630 / Math.max(bounds.width, bounds.height)),
  });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  try {
    await page.render({ canvas, viewport, background: "white", annotationMode: 0 }).promise;
    return canvas.toDataURL("image/png");
  } finally {
    canvas.width = 0;
    page.cleanup();
  }
}
export async function clear(asset: Asset) {
  const task = files.get(asset);
  files.delete(asset);
  if (task) await task.destroy();
}
