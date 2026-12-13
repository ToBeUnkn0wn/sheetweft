import { useState, useMemo, useEffect, useRef } from "react";
import {
  BookOpen,
  ArrowRight,
  Download,
  Printer,
  Check,
  Trash2,
  Info,
  Layers3,
  GalleryVerticalEnd,
  LayoutGrid,
  CheckCircle2,
  RotateCcw,
  FileSpreadsheet,
  HardDrive,
  AlignCenter,
  Images,
  SlidersHorizontal,
  ScanLine,
  Scan,
  FileText,
  PanelsTopLeft,
  ShieldCheck,
  FolderOpen,
  Bookmark,
  HelpCircle,
  Eye,
  LoaderCircle,
} from "lucide-react";
import { Bar, ErrorText, errMessage, Notice, saveFile, Confirm } from "../../shared/kit.tsx";
import {
  layout,
  manifest,
  dimension,
  initial,
  type Settings,
  type Side,
  type Grid,
  type Pair,
} from "../lib/model.ts";
import type { Mode, Asset } from "../lib/engine.ts";
import { engine, empty, pairs, quality, sample, release, type Sources } from "../lib/files.ts";
import { ArtworkPanel, SheetPanel, AlignPanel } from "./panels.tsx";
import { Presets, Guide, Export } from "./dialogs.tsx";
import { Preview } from "./preview.tsx";

const tabs = [
  ["art", "Artwork", Images],
  ["sheet", "Layout", LayoutGrid],
  ["align", "Alignment", Scan],
] as const;
type View = (typeof tabs)[number][0];
export default function App() {
  const [s, settings] = useState<Settings>({ ...initial, copies: 2 }),
    [src, files] = useState<Sources>(empty);
  const [demo, practice] = useState(true),
    [view, tab] = useState<View>("art"),
    [side, face] = useState<Side>("front"),
    [sheet, turn] = useState(0);
  const [dialog, show] = useState(""),
    [busy, progress] = useState(""),
    [note, tell] = useState(""),
    [error, fail] = useState(""),
    [guides, trace] = useState(false);
  const assets = useMemo(() => [...src.fronts, ...src.backs], [src]);
  const calculated = useMemo(() => {
    let art: Pair[] = [];
    try {
      if (!demo && !src.fronts.length) return { art, g: null, problem: "" };
      art = pairs(src, demo);
      return { art, g: layout(s, art.length, !!art[0]?.back), problem: "" };
    } catch (e) {
      return { art, g: null, problem: errMessage(e) };
    }
  }, [s, src, demo]);
  const { art, g, problem } = calculated;
  const warnings = useMemo(() => (demo ? [] : quality(s, assets, art)), [demo, s, assets, art]);
  const page = g ? Math.min(sheet, g.sheets - 1) : 0,
    actual = g?.hasBack ? side : "front";
  function change(p: Partial<Settings>) {
    settings((v) => ({ ...v, ...p }));
    fail("");
    turn(0);
  }
  function switchView(v: View) {
    tab(v);
    if (v === "align" && g?.hasBack) face("back");
  }
  function modify(next: Sources) {
    if (!next.fronts.length) {
      next.backs.forEach(release);
      next = empty;
    }
    files(next);
    face("front");
    turn(0);
    fail("");
  }
  function start(list: Asset[]) {
    assets.forEach(release);
    modify({ fronts: list, backs: [], alternate: false });
    if (demo && s.copies === 2) change({ copies: 1 });
    practice(false);
  }
  function clear() {
    if (busy) return;
    start([]);
    trace(false);
    tab("art");
  }
  function example() {
    clear();
    practice(true);
    settings({ ...initial, copies: 2 });
  }
  function open(which: string) {
    fail("");
    show(which);
  }
  function close() {
    if (!busy) {
      show("");
      fail("");
    }
  }
  async function download(mode: Mode | "test") {
    if (busy) return;
    fail("");
    progress("Preparing PDF…");
    try {
      const lib = await engine();
      const bytes =
        mode === "test"
          ? await lib.testSheet(s)
          : await lib.printJob(
              { settings: s, pairs: art, sources: demo ? await sample() : assets },
              mode,
              (n, t) => progress("Building page " + n + " of " + t + "…"),
            );
      const suffix =
        mode === "test"
          ? "alignment"
          : mode === "duplex"
            ? "cards"
            : mode === "reverse"
              ? "backs-reversed"
              : mode + "s";
      saveFile(
        "sheetweft-" + (demo && mode !== "test" ? "sample-" : "") + suffix + ".pdf",
        new Blob([bytes], { type: "application/pdf" }),
      );
      tell(
        mode === "test"
          ? "Test ready. Print double-sided at actual size."
          : "PDF ready. Print at 100% scale.",
      );
      show("");
    } catch (e) {
      fail(errMessage(e, "This job could not be exported. Try a smaller batch."));
    } finally {
      progress("");
    }
  }
  function map() {
    saveFile("sheetweft-positions.csv", manifest(s, art), "text/csv;charset=utf-8");
  }
  const estimate = g ? g.sheets * (g.hasBack ? 2 : 1) : 0;
  const closeNotice = () => tell("");
  return (
    <>
      <Bar
        name="SheetWeft"
        source="https://github.com/ToBeUnkn0wn/sheetweft"
        extra={
          <button type="button" className="subtle book" onClick={() => open("guide")}>
            <BookOpen size={17} />
            Print guide
          </button>
        }
      />
      <main className="container tool">
        <div className="mast">
          <div>
            <h1>Print multiple cards per sheet.</h1>
            <p>Arrange PDFs or images, line up the backs and export a PDF with crop marks.</p>
          </div>
          <div className="buttons">
            <button
              type="button"
              className="action outline preset"
              aria-label="Presets"
              onClick={() => open("presets")}
              disabled={!!busy}
            >
              <Bookmark size={17} />
              <span>Presets</span>
            </button>
            <button
              type="button"
              className="action main-btn"
              disabled={!g || !!busy}
              onClick={() => open("export")}
            >
              <Download size={18} />
              Export PDF
            </button>
          </div>
        </div>
        <div className="workspace">
          <div className="control-zone">
            <section className="toolbox">
              <h2 className="sr-only">Configure artwork and printing</h2>
              <div className="tabs" role="group" aria-label="Job settings">
                {tabs.map(([k, name, Icon]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={view === k}
                    disabled={!!busy}
                    onClick={() => switchView(k)}
                  >
                    <Icon size={17} />
                    {name}
                  </button>
                ))}
              </div>
              <fieldset className="controls" disabled={!!busy}>
                <legend className="sr-only">Card settings</legend>
                {view === "art" ? (
                  <ArtworkPanel
                    s={s}
                    change={change}
                    demo={demo}
                    src={src}
                    modify={modify}
                    start={start}
                    pickSheet={() => switchView("sheet")}
                    busy={busy}
                    progress={progress}
                    showSample={example}
                    reset={clear}
                  />
                ) : view === "sheet" ? (
                  <SheetPanel s={s} change={change} presets={() => open("presets")} />
                ) : (
                  <AlignPanel
                    s={s}
                    change={change}
                    duplex={!!art?.[0]?.back}
                    calibrate={() => download("test")}
                    look={() => {
                      if (art[0]?.back) face("back");
                    }}
                  />
                )}
                {busy && !dialog && (
                  <div className="pending">
                    <LoaderCircle size={16} className="spin" />
                    {busy}
                  </div>
                )}
                {problem && <ErrorText text={problem} />}
                {!dialog && <ErrorText text={error} />}
                {!!warnings.length && (
                  <div className="warnings">
                    {warnings.map((message) => (
                      <p className="warn" key={message}>
                        <Info size={15} />
                        {message}
                      </p>
                    ))}
                  </div>
                )}
              </fieldset>
            </section>
            <div className="local">
              <span>
                <HardDrive size={15} /> Files stay on this device
              </span>
              {!demo && assets.length > 0 && (
                <button
                  type="button"
                  disabled={!!busy}
                  className="inline-ctrl"
                  onClick={() => open("clear")}
                >
                  <Trash2 size={14} />
                  Clear files
                </button>
              )}
            </div>
          </div>
          <div className="output">
            <Preview
              s={s}
              g={g}
              files={assets}
              art={art}
              demo={demo}
              side={actual}
              switchSide={face}
              sheet={page}
              turn={turn}
              error={problem}
              guide={guides}
              guideChange={trace}
            />
            <div className="summary" aria-live="polite">
              <div>
                <span>Total cards</span>
                <strong>{g?.total ?? "—"}</strong>
              </div>
              <div>
                <span>Per sheet</span>
                <strong>
                  {g?.capacity ?? "—"}
                  {g && (
                    <small>
                      {g.across} × {g.down}
                    </small>
                  )}
                </strong>
              </div>
              <div>
                <span>Sheets</span>
                <strong>{g?.sheets ?? "—"}</strong>
              </div>
              <div>
                <span>PDF pages</span>
                <strong>{estimate || "—"}</strong>
              </div>
            </div>
            <p className="bottom-hint">
              <Info size={15} />{" "}
              {guides
                ? "The dashed trim lines and design numbers are for preview only."
                : "Print at actual size (100%). Start with one test sheet."}
            </p>
          </div>
        </div>
        <div className="extras">
          <span>
            SheetWeft <b> / </b> Local PDF layout
          </span>
          <div>
            <button type="button" onClick={() => open("guide")}>
              Print guide
            </button>
            <a href="/third-party.txt" target="_blank" rel="noreferrer">
              Licenses
            </a>
          </div>
        </div>
      </main>
      {dialog === "export" && g && (
        <Export
          s={s}
          g={g}
          demo={demo}
          close={close}
          run={download}
          map={map}
          busy={busy}
          error={error}
          warnings={warnings}
        />
      )}
      {dialog === "guide" && <Guide close={close} />}
      {dialog === "presets" && (
        <Presets
          s={s}
          load={(v) => {
            change(v);
            tell("Layout loaded.");
          }}
          close={close}
        />
      )}
      {dialog === "clear" && (
        <Confirm
          title="Clear this artwork?"
          body="This removes the selected files from the current tab. The originals on your device and your layout settings are unchanged."
          label="Clear artwork"
          accept={clear}
          close={close}
        />
      )}
      <Notice text={note} clear={closeNotice} />
    </>
  );
}
