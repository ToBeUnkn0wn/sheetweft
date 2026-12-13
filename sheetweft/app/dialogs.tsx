import { useState } from "react";
import {
  Download,
  Trash2,
  Check,
  FileSpreadsheet,
  ArrowRight,
  Save,
  LoaderCircle,
  SlidersHorizontal,
  RotateCcw,
  FolderOpen,
  Info,
} from "lucide-react";
import { ErrorText, errMessage, Modal, onSubmit, saveJSON, useLocal } from "../../shared/kit.tsx";
import type { Mode } from "../lib/engine.ts";
import { dimension, layout, valCheck, type Grid, type Settings, initial } from "../lib/model.ts";
export type Preset = { id: string; name: string; settings: Settings };
export function validatePresets(p: unknown) {
  try {
    return (
      Array.isArray(p) &&
      p.every((a) => {
        if (typeof a?.id !== "string" || typeof a.name !== "string") return false;
        valCheck(a.settings);
        return true;
      })
    );
  } catch {
    return false;
  }
}
export function Presets({
  s,
  load,
  close,
}: {
  s: Settings;
  load: (s: Settings) => void;
  close: () => void;
}) {
  const [saved, save, ready, problem] = useLocal<Preset[]>(
    "sheetweft:layouts:1",
    [],
    validatePresets,
  );
  const [label, set] = useState(""),
    [error, fail] = useState("");
  function store() {
    try {
      if (!label.trim()) throw Error("Name this setup first.");
      if (saved.some((item) => item.name.toLowerCase() === label.trim().toLowerCase()))
        throw Error("There is already a preset with that name.");
      if (saved.length >= 50) throw Error("Remove an unused preset first.");
      layout(s, 1, true);
      save([{ name: label.trim(), settings: { ...s }, id: crypto.randomUUID() }, ...saved]);
      set("");
      fail("");
    } catch (e) {
      fail(errMessage(e));
    }
  }
  async function upload(file: File) {
    try {
      if (file.size > 20000) throw Error();
      const raw = JSON.parse(await file.text());
      const next: Settings = { ...initial };
      for (const key of Object.keys(initial))
        if (Object.hasOwn(raw, key)) Object.assign(next, { [key]: raw[key] });
      if (!Object.hasOwn(raw, "paperW") || !Object.hasOwn(raw, "paperH")) throw Error();
      valCheck(next);
      load(next);
      close();
    } catch {
      fail("Please choose a settings JSON file exported by SheetWeft.");
    }
  }
  return (
    <Modal title="Layout presets" close={close}>
      <div className="form">
        <p className="explain">
          Keep sizes, print order, copies and printer offsets in this browser. Artwork is never
          saved with a preset.
        </p>
        <form className="preset-maker" onSubmit={onSubmit(store)}>
          <label className="field">
            Preset name
            <input
              value={label}
              onChange={(e) => set(e.target.value)}
              required
              maxLength={60}
              placeholder="Studio printer · business cards"
            />
          </label>
          <button type="submit" className="action" disabled={!ready || !!problem}>
            <Save size={16} />
            Save
          </button>
        </form>
        <ErrorText text={problem || error} />
        {saved.length > 0 && (
          <div className="layouts">
            {saved.map(({ name, id, settings }) => (
              <div className="between" key={id}>
                <button
                  type="button"
                  onClick={() => {
                    load(settings);
                    close();
                  }}
                >
                  <b>{name}</b>
                  <small>
                    {dimension(settings.w, settings.h, settings.unit)} · {settings.copies} per
                    design
                  </small>
                </button>
                <button
                  type="button"
                  aria-label={"Remove preset " + name}
                  className="icon-btn"
                  onClick={() => save(saved.filter((x) => x.id !== id))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="buttons">
          <button
            type="button"
            className="action outline"
            onClick={() => saveJSON("sheetweft-settings.json", s)}
          >
            <Download size={15} />
            Export JSON
          </button>
          <label className="action outline clickable">
            <FolderOpen size={16} />
            Load JSON
            <input
              className="sr-only"
              type="file"
              accept=".json"
              onChange={(ev) => {
                const f = ev.target.files?.[0];
                if (f) void upload(f);
                ev.target.value = "";
              }}
            />
          </label>
        </div>
        <button
          type="button"
          className="inline-ctrl"
          onClick={() => {
            load(initial);
            close();
          }}
        >
          <RotateCcw size={15} />
          Reset layout to defaults
        </button>
      </div>
    </Modal>
  );
}
export function Export({
  s,
  g,
  demo,
  close,
  run,
  map,
  busy,
  error,
  warnings,
}: {
  s: Settings;
  g: Grid;
  demo: boolean;
  close: () => void;
  run: (mode: Mode) => void;
  map: () => void;
  busy: string;
  error: string;
  warnings: string[];
}) {
  const [mode, set] = useState<Mode>("duplex");
  const count = g.sheets * (mode === "duplex" && g.hasBack ? 2 : 1);
  return (
    <Modal
      title={demo ? "Export sample PDF" : "Export print PDF"}
      close={() => {
        if (!busy) close();
      }}
    >
      <div className="form">
        <div className="paper-summary">
          <b>
            {g.total} card{g.total === 1 ? "" : "s"} · {count} PDF page{count === 1 ? "" : "s"}
          </b>
          <p>
            {dimension(s.paperW, s.paperH, s.unit)} sheets · {dimension(s.w, s.h, s.unit)} trim
          </p>
        </div>
        {g.hasBack && (
          <label className="field">
            Pages to export
            <select value={mode} onChange={(e) => set(e.target.value as Mode)}>
              <option value="duplex">Front, back, front, back</option>
              <option value="front">Fronts only</option>
              <option value="back">Backs only</option>
              <option value="reverse">Backs only · reverse sheet order</option>
            </select>
          </label>
        )}
        <div>
          <p className="explain">
            Print at <strong>actual size (100%)</strong> with one PDF page per sheet side.{" "}
            {g.hasBack && mode === "duplex"
              ? "Select duplex and flip on the " + s.flip + " edge. "
              : "Use single-sided printing. "}
            Test one sheet before printing a batch.
          </p>
        </div>
        <small>
          {s.marks === "none"
            ? "Crop marks are off."
            : s.marks === "front"
              ? "Crop marks print on fronts only."
              : "Crop marks print outside the grid."}{" "}
          Numbered guides stay in the preview. Check your printer’s margins.
        </small>
        {warnings.map((item) => (
          <p key={item} className="warn">
            <Info size={16} />
            {item}
          </p>
        ))}
        <ErrorText text={error} />
        <button
          type="button"
          className="action main-btn"
          disabled={!!busy}
          onClick={() => run(mode)}
        >
          {busy ? <LoaderCircle size={17} className="spin" /> : <Download size={18} />}
          {busy || "Download PDF"}
        </button>
        <button type="button" className="inline-ctrl center" disabled={!!busy} onClick={map}>
          <FileSpreadsheet size={16} />
          Download full placement CSV
        </button>
      </div>
    </Modal>
  );
}
export function Guide({ close }: { close: () => void }) {
  return (
    <Modal title="Print guide" close={close} wide>
      <div className="prose">
        <h3>1. Add one design per page</h3>
        <p>
          Choose PDFs, JPEGs or PNGs, together or separately. Each PDF page is one design. Up to
          1,000 designs and 160 MB of source files can go into one job. High-resolution jobs may
          need a desktop browser. Organize the input files under Manage files.
        </p>
        <h3>2. Choose how the backs match</h3>
        <p>
          Add one shared back, a set of backs in the same order as the fronts, or a single PDF with
          alternating front and back pages. For paired pages select the alternating option. Back
          positions follow the printer’s flip edge. The design itself stays readable.
        </p>
        <h3>3. Set paper, trim and bleed</h3>
        <p>
          Finished size is the size after cutting. Margin is the minimum space around the artwork.
          Gap is extra blank space between designs. Bleed is printed beyond all four trim edges. A 3
          mm bleed on an 85 × 55 mm card expects 91 × 61 mm artwork. Start with files free of old
          crop marks. Fit leaves white space when the shape differs. Fill crops centrally.
        </p>
        <h3>4. Check before printing</h3>
        <p>
          Turn on guides to inspect matching design numbers and dashed trim positions. These
          overlays do not print. Crop marks are thin black lines outside the layout. Keep both
          outside marks visible until you have transferred the cut positions. For manual duplex,
          export fronts and backs separately and test how your printer feeds the stack.
        </p>
        <p>
          Set the printer to actual size, one PDF page per side, and the same flip edge as the
          Alignment tab. Use its test PDF to measure a repeatable shift. Offset settings cannot
          correct skew or inconsistent paper feed.
        </p>
        <h3>Privacy & formats</h3>
        <p>
          Uploaded artwork is processed in this tab and stays on your device. Only the presets you
          save are stored in this browser. The distributed PDF contains the artwork you choose to
          place. Flatten interactive forms and annotations first. Check professional color and
          specialty print settings with your printer.
        </p>
        <p>
          <a href="/examples/fronts.pdf" download>
            Sample fronts
          </a>{" "}
          ·{" "}
          <a href="/examples/backs.pdf" download>
            Sample backs
          </a>{" "}
          ·{" "}
          <a href="/third-party.txt" target="_blank" rel="noreferrer">
            Library notices
          </a>
        </p>
      </div>
    </Modal>
  );
}
