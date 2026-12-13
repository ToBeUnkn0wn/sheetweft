import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PDFDocument, StandardFonts, degrees, PDFName } from "pdf-lib";
import { inspect, printJob, pairsFor, testSheet } from "../lib/engine.ts";
import { initial, PT } from "../lib/model.ts";
async function example(name) {
  return inspect(name, await readFile(new URL("../public/examples/" + name, import.meta.url)));
}
test("a mixed run outputs the correct page count and paper dimensions on the front and back", async () => {
  const a = await example("fronts.pdf"),
    b = await example("backs.pdf");
  const pairs = pairsFor([a], [b]);
  assert.equal(pairs.length, 5);
  const job = { sources: [a, b], pairs, settings: { ...initial, copies: 5 } };
  const doc = await PDFDocument.load(await printJob(job));
  assert.equal(doc.getPageCount(), 6);
  const page = doc.getPage(0);
  assert.ok(Math.abs(page.getWidth() - 612) < 0.0001);
  assert.ok(Math.abs(page.getHeight() - 792) < 0.0001);
  const objects = page.node.Resources().lookup(PDFName.of("XObject"));
  const forms = objects
    .values()
    .map((r) => doc.context.lookup(r).dict.get(PDFName.of("Subtype")).toString());
  assert.ok(forms.length > 0 && forms.every((f) => f === "/Form"));
  for (const mode of ["front", "back", "reverse"]) {
    const simple = await PDFDocument.load(await printJob(job, mode));
    assert.equal(simple.getPageCount(), 3);
  }
});
test("a rotated page with a crop offset and a blank back both remain usable", async () => {
  const doc = await PDFDocument.create();
  const p = doc.addPage([168, 280]);
  p.setCropBox(12, 14, 144, 252);
  p.setRotation(degrees(90));
  p.drawText("Front", { x: 34, y: 130 });
  doc.addPage([252, 144]);
  const input = await inspect("rotated.pdf", await doc.save());
  assert.equal(input.pages[0].w, 252);
  assert.equal(input.pages[0].h, 144);
  assert.equal(input.pages[0].angle, 90);
  assert.ok(input.pages[1].empty);
  const out = await printJob({
    sources: [input],
    pairs: pairsFor([input], [], true),
    settings: initial,
  });
  assert.equal((await PDFDocument.load(out)).getPageCount(), 2);
});
test("a PNG stays an image and can be used as a shared back", async () => {
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  );
  const b = await inspect("shared.png", png),
    a = await example("fronts.pdf");
  const pairs = pairsFor([a], [b]);
  assert.equal(b.pages[0].w, 1);
  const result = await printJob({ sources: [a, b], pairs, settings: initial });
  assert.equal((await PDFDocument.load(result)).getPageCount(), 2);
});
test("the printable alignment reference uses the exact custom stock and both faces", async () => {
  const s = { ...initial, paperW: 210, paperH: 297, flip: "short" };
  const doc = await PDFDocument.load(await testSheet(s));
  assert.equal(doc.getPageCount(), 2);
  assert.ok(Math.abs(doc.getPage(1).getWidth() / PT - 210) < 0.001);
  assert.ok(Math.abs(doc.getPage(1).getHeight() / PT - 297) < 0.001);
  await assert.rejects(() => testSheet({ ...s, paperW: 105 }), /120 mm/);
});
test("invalid inputs fail before writing a result", async () => {
  await assert.rejects(() => inspect("bad.pdf", new Uint8Array([101, 2, 4, 2])), /unlocked/);
  await assert.rejects(() => inspect("wrong.txt", new Uint8Array([2])), /PDF/);
  const a = await example("fronts.pdf");
  await assert.rejects(
    () => printJob({ sources: [a], settings: initial, pairs: [{ front: { file: 0, page: 8 } }] }),
    /no longer available/,
  );
});
