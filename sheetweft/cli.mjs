#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { initial, manifest, layout, papers, sizes } from "./lib/model.ts";
import { inspect, pairsFor, printJob, testSheet } from "./lib/engine.ts";

const usage = `SheetWeft • arrange PDF pages and images on printable sheets
node sheetweft/cli.mjs --front designs.pdf [--back backs.pdf] --out print.pdf
node sheetweft/cli.mjs --front pairs.pdf --alternating --out cards.pdf
node sheetweft/cli.mjs --calibration --out test.pdf

Repeat --front or --back in the order you want. A single back is shared.
  --paper letter|a4|a3|legal|tabloid|press|sra3    --landscape
  --card us|eu|credit|poker|a6|postcard|photo|square|tag|label
  --copies NUMBER      --order cycle|group|stack      --flip long|short
  --gap MM    --margin MM    --bleed MM    --dx MM    --dy MM
  --marks outer|front|none      --fit contain|cover
  --config settings.json        --map positions.csv
  --mode duplex|front|back|reverse   --out filename.pdf

Dimensions and offsets in the CLI and JSON always use millimetres.
The CLI never overwrites an existing file. Print the PDF at actual size.`;
async function main() {
  const flags = new Set(["--alternating", "--landscape", "--calibration", "--help"]);
  const options = new Set([
    "--paper",
    "--card",
    "--copies",
    "--order",
    "--flip",
    "--gap",
    "--margin",
    "--bleed",
    "--dx",
    "--dy",
    "--marks",
    "--fit",
    "--config",
    "--map",
    "--mode",
    "--out",
    "--front",
    "--back",
  ]);
  const args = process.argv.slice(2),
    settings = {},
    front = [],
    back = [];
  if (!args.length || args.includes("--help")) return console.log(usage);
  while (args.length) {
    const key = args.shift();
    if (flags.has(key)) {
      settings[key.slice(2)] = true;
      continue;
    }
    if (!options.has(key) || !args.length || args[0].startsWith("--"))
      throw Error("Check option " + key + " or run with --help.");
    const value = args.shift();
    if (key === "--front") front.push(value);
    else if (key === "--back") back.push(value);
    else settings[key.slice(2)] = value;
  }
  const output = settings.out;
  if (!output || !output.toLowerCase().endsWith(".pdf"))
    throw Error("Set --out to a new PDF path.");
  if (settings.map && !settings.map.toLowerCase().endsWith(".csv"))
    throw Error("Set --map to a new CSV path.");
  const s = { ...initial };
  if (settings.config) {
    const obj = JSON.parse(await readFile(settings.config, "utf8"));
    for (const key of Object.keys(s)) if (Object.hasOwn(obj, key)) s[key] = obj[key];
  }
  if (settings.paper) {
    if (!Object.hasOwn(papers, settings.paper)) throw Error("Unknown paper preset.");
    const p = papers[settings.paper];
    s.paperW = p.w;
    s.paperH = p.h;
  }
  if (settings.landscape && s.paperW < s.paperH) [s.paperW, s.paperH] = [s.paperH, s.paperW];
  if (settings.card) {
    if (!Object.hasOwn(sizes, settings.card)) throw Error("Unknown card preset.");
    const p = sizes[settings.card];
    s.w = p.w;
    s.h = p.h;
  }
  for (const key of ["copies", "margin", "gap", "bleed", "dx", "dy"])
    if (key in settings) s[key] = Number(settings[key]);
  for (const key of ["order", "flip", "marks", "fit"]) if (key in settings) s[key] = settings[key];
  const save = (name, data) => writeFile(name, data, { flag: "wx" });
  if (settings.calibration) {
    await save(output, await testSheet(s));
    console.log("Created a two-page alignment test.");
    return;
  }
  async function open(paths) {
    const out = [];
    for (const path of paths)
      out.push(await inspect(basename(path), new Uint8Array(await readFile(path))));
    return out;
  }
  const fronts = await open(front),
    backs = await open(back);
  const pairs = pairsFor(fronts, backs, settings.alternating);
  const g = layout(s, pairs.length, !!pairs[0].back);
  const bytes = await printJob(
    { sources: [...fronts, ...backs], settings: s, pairs },
    settings.mode || "duplex",
  );
  await save(output, bytes);
  if (settings.map) await save(settings.map, manifest(s, pairs));
  console.log(
    g.total +
      " cards, " +
      g.capacity +
      " per sheet, " +
      g.sheets +
      " physical sheets. Use actual size (100%).",
  );
}
main().catch((e) => {
  console.error(e.code === "EEXIST" ? "File exists. Choose another output path." : e.message);
  process.exitCode = 1;
});
