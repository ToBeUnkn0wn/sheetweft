import test from "node:test";
import assert from "node:assert/strict";
import {
  pairUp,
  papers,
  layout,
  slots,
  crop,
  initial,
  fitRect,
  manifest,
  display,
  toMM,
  runList,
  reflect,
} from "../lib/model.ts";
import { quality } from "../lib/files.ts";
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.00001, a + " should equal " + b);
const refs = (n, file = 0) => Array.from({ length: n }, (_, page) => ({ page, file }));
test("ten standard business cards fit letter stock and crop marks are outside every card", () => {
  const g = layout(initial, 1, true);
  assert.equal(g.capacity, 10);
  assert.equal(g.across, 2);
  assert.equal(g.down, 5);
  near(g.left, 19.05);
  near(g.top, 12.7);
  assert.equal(crop(initial, g, "front").length, 18);
  for (const [a, b, c, d] of crop(initial, g, "front")) {
    assert.ok(a === c || b === d);
    assert.ok(
      Math.max(a, c) < g.left ||
        Math.min(a, c) > initial.paperW - g.left ||
        Math.max(b, d) < g.top ||
        Math.min(b, d) > initial.paperH - g.top,
    );
  }
});
test("one shared back, matching backs, and alternating pages are explicit", () => {
  assert.deepEqual(
    pairUp(refs(3), refs(1, 1)).map((a) => a.back.page),
    [0, 0, 0],
  );
  assert.deepEqual(
    pairUp(refs(4), refs(4, 1)).map((a) => a.back.page),
    [0, 1, 2, 3],
  );
  assert.deepEqual(
    pairUp(refs(4), [], true).map((a) => [a.front.page, a.back.page]),
    [
      [0, 1],
      [2, 3],
    ],
  );
  assert.throws(() => pairUp(refs(3), refs(2, 1)), /exactly 3/);
  assert.throws(() => pairUp(refs(3), [], true), /unpaired/);
  assert.throws(() => pairUp(refs(4), refs(1), true), /separate/);
});
test("a partial final sheet reflects the occupied slots instead of reversing only the cards", () => {
  const g = layout(initial, 13, true);
  const back = slots(initial, g, 1, "back");
  assert.deepEqual(
    back.map((a) => a.position),
    [1, 0, 3],
  );
  assert.deepEqual(
    back.map((a) => a.design),
    [10, 11, 12],
  );
  assert.equal(g.sheets, 2);
  const s = { ...initial, flip: "short" };
  assert.deepEqual(
    slots(s, layout(s, 13, true), 1, "back").map((a) => a.position),
    [8, 9, 6],
  );
});
test("physical flip geometry holds for both paper orientations and independent XY corrections", () => {
  for (const paper of Object.values(papers))
    for (const rotate of [false, true])
      for (const flip of ["long", "short"]) {
        const s = {
          ...initial,
          flip,
          paperW: rotate ? paper.h : paper.w,
          paperH: rotate ? paper.w : paper.h,
          dx: 1.2,
          dy: -0.95,
          gap: 1.5,
          bleed: 1,
        };
        const g = layout(s, 49, true);
        for (let i = 0; i < g.sheets; i++) {
          const fronts = slots(s, g, i, "front"),
            backs = slots(s, g, i, "back");
          for (const [j, a] of fronts.entries()) {
            const b = backs[j];
            assert.equal(b.design, a.design);
            assert.equal(b.position, reflect(a.position, g));
            near(
              b.trim.x - s.dx,
              (flip === "long") !== rotate ? s.paperW - a.trim.x - s.w : a.trim.x,
            );
            near(
              b.trim.y - s.dy,
              (flip === "long") !== rotate ? a.trim.y : s.paperH - a.trim.y - s.h,
            );
          }
        }
      }
});
test("500 unique designs survive cut-and-stack imposition on 12 by 18 stock", () => {
  const s = { ...initial, paperW: 304.8, paperH: 457.2, order: "stack", gap: 3.2 };
  const g = layout(s, 500, true);
  assert.equal(g.sheets, 21);
  assert.equal(g.capacity, 24);
  const sheets = Array.from({ length: g.sheets }, (_, i) => slots(s, g, i, "front"));
  const order = [];
  for (let col = 0; col < g.capacity; col++)
    for (const items of sheets) if (items[col]) order.push(items[col].design);
  assert.deepEqual(
    order,
    refs(500).map((r) => r.page),
  );
  const map = manifest(s, pairUp(refs(500), refs(1, 1)))
    .trim()
    .split(/\r?\n/);
  assert.equal(map.length, 1001);
  assert.match(map[1], /^1,front,1,1,1,1,1,/);
});
test("all three orders preserve unique design and copy indices", () => {
  for (const order of ["cycle", "group", "stack"])
    for (const copies of [1, 2, 5, 10, 31]) {
      const s = { ...initial, copies, order },
        g = layout(s, 23, false),
        ids = new Set();
      for (const { sheet } of runList(g))
        for (const cell of slots(s, g, sheet, "front")) ids.add(cell.design + "-" + cell.copy);
      assert.equal(ids.size, 23 * copies);
    }
});
test("reverse manual duplex reverses sheet order and keeps the same positions", () => {
  const g = layout(initial, 29, true);
  assert.deepEqual(
    runList(g, "reverse").map((a) => a.sheet),
    [2, 1, 0],
  );
  assert.deepEqual(
    runList(g, "duplex").map((a) => a.side),
    ["front", "back", "front", "back", "front", "back"],
  );
  assert.throws(() => runList(layout(initial, 3, false), "reverse"), /no backs/);
});
test("finished size is independent of bleed, gap and display units", () => {
  const s = { ...initial, w: 85, h: 55, bleed: 3, gap: 1.5, margin: 5 };
  const g = layout(s, 10, true),
    [a, b] = slots(s, g, 0, "front");
  near(a.box.w, 91);
  near(a.trim.w, 85);
  near(a.trim.x - a.box.x, 3);
  near(b.trim.x - a.trim.x - s.w, 7.5);
  near(display(88.9, "in"), 3.5);
  near(toMM(0.125, "in"), 3.175);
  const box = { x: 0, y: 0, w: 100, h: 50 };
  assert.deepEqual(fitRect({ w: 1, h: 1 }, box, "contain"), { x: 25, y: 0, w: 50, h: 50 });
  assert.deepEqual(fitRect({ w: 1, h: 1 }, box, "cover"), { x: 0, y: -25, w: 100, h: 100 });
});
test("bad counts, off-sheet corrections and impossible grids are rejected", () => {
  for (const patch of [
    { copies: 0 },
    { copies: 1.5 },
    { margin: 231 },
    { w: 230 },
    { h: 0 },
    { bleed: -1 },
    { dy: 30 },
    { dx: Infinity },
    { gap: NaN },
    { order: "shuffle" },
    { paperW: 55 },
  ]) {
    assert.throws(() => layout({ ...initial, ...patch }, 2, true));
  }
  assert.throws(() => layout({ ...initial, margin: 0, paperW: 177.8 }, 4, true), /Crop marks/);
  assert.throws(() => layout({ ...initial, copies: 5000 }, 30, false), /20,000/);
});
test("low resolution, aspect ratio, annotations and blank pages are flagged", () => {
  const issue = quality(
    initial,
    [{ kind: "jpg", pages: [{ w: 32, h: 32, annotated: true, empty: true }] }],
    pairUp(refs(1), []),
  );
  assert.equal(issue.length, 4);
  assert.ok(issue.some((s) => s.includes("resolution")));
});
