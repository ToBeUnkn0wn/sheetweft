// All dimensions use millimetres, measured down and right from the top left.
export const papers = {
  letter: { name: "US Letter", w: 215.9, h: 279.4 },
  a4: { name: "A4", w: 210, h: 297 },
  legal: { name: "US Legal", w: 215.9, h: 355.6 },
  a3: { name: "A3", w: 297, h: 420 },
  tabloid: { name: "Tabloid", w: 279.4, h: 431.8 },
  press: { name: "12 × 18 in", w: 304.8, h: 457.2 },
  sra3: { name: "SRA3", w: 320, h: 450 },
};
export const sizes = {
  us: { name: "US business card", w: 88.9, h: 50.8 },
  eu: { name: "EU business card", w: 85, h: 55 },
  credit: { name: "ID card", w: 85.6, h: 53.98 },
  poker: { name: "Standard card", w: 63.5, h: 88.9 },
  a6: { name: "A6 postcard", w: 105, h: 148 },
  postcard: { name: "4 × 6 in", w: 101.6, h: 152.4 },
  photo: { name: "2 × 3 in", w: 50.8, h: 76.2 },
  square: { name: "2 in square", w: 50.8, h: 50.8 },
  tag: { name: "Hang tag", w: 50, h: 90 },
  label: { name: "Product label", w: 65, h: 35 },
};
export type Ordering = "cycle" | "group" | "stack";
export type Axis = "x" | "y";
export type Side = "front" | "back";
export type Unit = "mm" | "in";
export type Settings = {
  paperW: number;
  paperH: number;
  w: number;
  h: number;
  gap: number;
  bleed: number;
  margin: number;
  dx: number;
  dy: number;
  copies: number;
  flip: "long" | "short";
  order: Ordering;
  fit: "contain" | "cover";
  marks: "outer" | "front" | "none";
  unit: Unit;
};
export const initial: Settings = {
  paperW: 215.9,
  paperH: 279.4,
  w: 88.9,
  h: 50.8,
  margin: 6.35,
  gap: 0,
  bleed: 0,
  dx: 0,
  dy: 0,
  copies: 1,
  flip: "long",
  order: "cycle",
  fit: "contain",
  marks: "outer",
  unit: "in",
};
export type ArtRef = { file: number; page: number };
export type Pair = { front: ArtRef; back?: ArtRef };
export type Rect = { x: number; y: number; w: number; h: number };
export type Grid = {
  across: number;
  down: number;
  capacity: number;
  total: number;
  sheets: number;
  left: number;
  top: number;
  cellW: number;
  cellH: number;
  stepX: number;
  stepY: number;
  axis: Axis;
  hasBack: boolean;
};
export type Item = {
  design: number;
  copy: number;
  sequence: number;
  position: number;
  box: Rect;
  trim: Rect;
};
export type Mark = [number, number, number, number];
export const PT = 72 / 25.4;
export const nice = (n: number, precision = 3) => Number(n.toFixed(precision));
export const display = (mm: number, unit: Unit) =>
  nice(unit === "in" ? mm / 25.4 : mm, unit === "in" ? 4 : 3);
export const toMM = (n: number, unit: Unit) => nice(unit === "in" ? n * 25.4 : n, 6);
export const dimension = (w: number, h: number, u: Unit) =>
  display(w, u) + " × " + display(h, u) + " " + u;
export function valCheck(s: Settings) {
  if (
    !s ||
    !["mm", "in"].includes(s.unit) ||
    !["long", "short"].includes(s.flip) ||
    !["cycle", "group", "stack"].includes(s.order) ||
    !["outer", "front", "none"].includes(s.marks) ||
    !["cover", "contain"].includes(s.fit)
  )
    throw Error("Check your layout choices.");
  if ([s.paperW, s.paperH].some((n) => !Number.isFinite(n) || n < 60 || n > 1000))
    throw Error("Use paper between 60 and 1,000 mm on each side.");
  if ([s.w, s.h].some((n) => !Number.isFinite(n) || n < 10 || n > 1000))
    throw Error("Set each finished side between 10 and 1,000 mm.");
  if ([s.bleed, s.margin, s.gap].some((n) => !Number.isFinite(n) || n < 0 || n > 240))
    throw Error("Bleed, margin and gap must be from 0 to 240 mm.");
  if ([s.dx, s.dy].some((n) => !Number.isFinite(n) || Math.abs(n) > 30))
    throw Error("Keep back offsets within 30 mm of the starting position.");
  if (!Number.isInteger(s.copies) || s.copies < 1 || s.copies > 5000)
    throw Error("Choose 1 to 5,000 copies of each design.");
}
export function pairUp(fronts: ArtRef[], backs: ArtRef[], alternating = false): Pair[] {
  if (!fronts.length) throw Error("Add a front PDF or image to get started.");
  if (alternating) {
    if (backs.length) throw Error("Remove the separate backs before using alternating pages.");
    if (fronts.length % 2)
      throw Error(
        "Alternating pages require a back after each front. Your file ends on an unpaired page.",
      );
    return fronts
      .filter((_, i) => i % 2 === 0)
      .map((front, i) => ({ front, back: fronts[2 * i + 1] }));
  }
  if (backs.length && backs.length !== 1 && backs.length !== fronts.length)
    throw Error(
      "Use one shared back or exactly " +
        fronts.length +
        " back pages to match your fronts. You supplied " +
        backs.length +
        ".",
    );
  return fronts.map((front, i) => ({ front, back: backs.length === 1 ? backs[0] : backs[i] }));
}
export function layout(s: Settings, count: number, hasBack: boolean): Grid {
  valCheck(s);
  if (!Number.isInteger(count) || count < 1 || count > 1000)
    throw Error("Use 1 to 1,000 different designs per job.");
  const total = count * s.copies;
  if (total > 20000) throw Error("Reduce this job to 20,000 cards or fewer.");
  const cellW = s.w + 2 * s.bleed,
    cellH = s.h + 2 * s.bleed,
    stepX = cellW + s.gap,
    stepY = cellH + s.gap;
  const across = Math.floor((s.paperW - 2 * s.margin + s.gap + 1e-6) / stepX);
  const down = Math.floor((s.paperH - 2 * s.margin + s.gap + 1e-6) / stepY);
  if (across < 1 || down < 1)
    throw Error(
      "No card fits inside these margins. Try larger paper, a smaller card or a narrower margin.",
    );
  const capacity = across * down;
  if (capacity > 1000)
    throw Error("Choose a smaller sheet or larger cards to keep each sheet under 1,001 cards.");
  const sheets = Math.ceil(total / capacity);
  if (sheets > 1000) throw Error("Split jobs over 1,000 sheets into smaller exports.");
  const left = (s.paperW - across * stepX + s.gap) / 2,
    top = (s.paperH - down * stepY + s.gap) / 2;
  const axis = s.paperH >= s.paperW === (s.flip === "long") ? "x" : "y";
  const marks = s.marks === "none" ? 0 : 3.25;
  const backMark = s.marks === "outer" ? 3.25 : 0;
  if (Math.min(left, top) < marks - 1e-6)
    throw Error(
      "Crop marks need 3.25 mm of space outside the artwork. Increase the margin or turn marks off.",
    );
  if (hasBack && Math.min(left - Math.abs(s.dx), top - Math.abs(s.dy)) < backMark - 1e-6)
    throw Error(
      "The back offset puts artwork or marks off the sheet. Use a smaller correction or increase the margin.",
    );
  return {
    across,
    down,
    capacity,
    sheets,
    total,
    left,
    top,
    cellW,
    cellH,
    stepX,
    stepY,
    axis,
    hasBack,
  };
}
export function reflect(position: number, g: Grid) {
  const c = position % g.across,
    r = Math.floor(position / g.across);
  return g.axis === "x" ? r * g.across + g.across - 1 - c : (g.down - 1 - r) * g.across + c;
}
export function slots(s: Settings, g: Grid, sheet: number, side: Side): Item[] {
  if (!Number.isInteger(sheet) || sheet < 0 || sheet >= g.sheets)
    throw Error("Sheet number is out of range.");
  if (side === "back" && !g.hasBack) throw Error("Add back artwork before printing backs.");
  const count = g.total / s.copies,
    items: Item[] = [];
  for (let k = 0; k < g.capacity; k++) {
    const sequence = s.order === "stack" ? k * g.sheets + sheet : sheet * g.capacity + k;
    if (sequence >= g.total) continue;
    const design = s.order === "group" ? Math.floor(sequence / s.copies) : sequence % count;
    const copy = s.order === "group" ? sequence % s.copies : Math.floor(sequence / count);
    const back = side === "back";
    const position = back ? reflect(k, g) : k;
    const x = g.left + (position % g.across) * g.stepX + (back ? s.dx : 0);
    const y = g.top + Math.floor(position / g.across) * g.stepY + (back ? s.dy : 0);
    items.push({
      design,
      copy,
      sequence,
      position,
      box: { x, y, w: g.cellW, h: g.cellH },
      trim: { x: x + s.bleed, y: y + s.bleed, w: s.w, h: s.h },
    });
  }
  return items;
}
export function crop(s: Settings, g: Grid, side: Side): Mark[] {
  if (s.marks === "none" || (side === "back" && s.marks === "front")) return [];
  const dx = side === "back" ? s.dx : 0,
    dy = side === "back" ? s.dy : 0;
  const minX = g.left + dx,
    maxX = s.paperW - g.left + dx,
    minY = g.top + dy,
    maxY = s.paperH - g.top + dy;
  const xLines = new Set<number>(),
    yLines = new Set<number>();
  for (let i = 0; i < g.across; i++) {
    const x = minX + i * g.stepX + s.bleed;
    xLines.add(nice(x, 6));
    xLines.add(nice(x + s.w, 6));
  }
  for (let i = 0; i < g.down; i++) {
    const y = minY + i * g.stepY + s.bleed;
    yLines.add(nice(y, 6));
    yLines.add(nice(y + s.h, 6));
  }
  const marks: Mark[] = [];
  for (const x of xLines)
    marks.push([x, minY - 3.25, x, minY - 0.65], [x, maxY + 0.65, x, maxY + 3.25]);
  for (const y of yLines)
    marks.push([minX - 3.25, y, minX - 0.65, y], [maxX + 0.65, y, maxX + 3.25, y]);
  return marks;
}
export function fitRect(art: { w: number; h: number }, box: Rect, how: Settings["fit"]): Rect {
  if (!Number.isFinite(art.w) || !Number.isFinite(art.h) || art.w <= 0 || art.h <= 0)
    throw Error("Invalid artwork dimensions.");
  const scale = (how === "cover" ? Math.max : Math.min)(box.w / art.w, box.h / art.h);
  const w = art.w * scale,
    h = art.h * scale;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}
export function runList(g: Grid, mode: "duplex" | "front" | "back" | "reverse" = "duplex") {
  const out: { side: Side; sheet: number }[] = [];
  if ((mode === "back" || mode === "reverse") && !g.hasBack)
    throw Error("There are no backs to export.");
  for (let i = 0; i < g.sheets; i++) {
    if (mode === "duplex" || mode === "front") out.push({ side: "front", sheet: i });
    if (g.hasBack && mode !== "front")
      out.push({ side: "back", sheet: mode === "reverse" ? g.sheets - 1 - i : i });
  }
  return out;
}
export function manifest(s: Settings, pairs: Pair[]) {
  const g = layout(s, pairs.length, !!pairs[0]?.back);
  const lines = [
    "sheet,side,print_slot,design,copy,source_file,source_page,trim_left_mm,trim_top_mm,trim_width_mm,trim_height_mm",
  ];
  for (const { side, sheet } of runList(g)) {
    for (const item of slots(s, g, sheet, side).sort((a, b) => a.position - b.position)) {
      const ref = pairs[item.design][side];
      if (!ref) throw Error("A source page is missing.");
      const r = item.trim;
      lines.push(
        [
          sheet + 1,
          side,
          item.position + 1,
          item.design + 1,
          item.copy + 1,
          ref.file + 1,
          ref.page + 1,
          nice(r.x),
          nice(r.y),
          nice(r.w),
          nice(r.h),
        ].join(","),
      );
    }
  }
  return lines.join("\r\n") + "\r\n";
}
