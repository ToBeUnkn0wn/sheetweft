import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  ArrowLeftRight,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ArrowRight,
  FileStack,
  FileImage,
  FilePlus2,
  UploadCloud,
  Upload,
  Plus,
  Minus,
  Replace,
  Trash2,
  Undo2,
  X,
  Download,
  Ruler,
  Info,
  Scan,
  Save,
  Layers3,
  FlipHorizontal2,
  FlipVertical2,
  ArrowDownUp,
  Files,
  BookOpen,
  SlidersHorizontal,
  GripVertical,
  Copy,
} from "lucide-react";
import { ErrorText, Modal, errMessage, saveFile, saveJSON, onSubmit } from "../../shared/kit.tsx";
import {
  layout,
  papers,
  sizes,
  dimension,
  nice,
  display,
  toMM,
  initial,
  valCheck,
  type Unit,
  type Settings,
  type Grid,
  type Side,
} from "../lib/model.ts";
import { readFiles, release, type Sources } from "../lib/files.ts";
import type { Asset } from "../lib/engine.ts";
type Change = (changes: Partial<Settings>) => void;
type Props = { s: Settings; change: Change };
export function Compass({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (s: string) => void;
  options: [string, string][];
  label: string;
}) {
  return (
    <div className="group" role="group" aria-label={label}>
      {options.map(([v, t]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>
          {t}
        </button>
      ))}
    </div>
  );
}
export function Measure({
  label,
  value,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  unit: Unit;
  onChange: (n: number) => void;
}) {
  const [draft, set] = useState<string | null>(null);
  useEffect(() => {
    set(null);
  }, [unit]);
  function commit() {
    if (draft !== null && draft.trim() && Number.isFinite(Number(draft)))
      onChange(toMM(Number(draft), unit));
    set(null);
  }
  return (
    <label className="field measure">
      {label}
      <span>
        <input
          type="number"
          step="any"
          inputMode="decimal"
          value={draft ?? display(value, unit)}
          onChange={(e) => {
            const raw = e.target.value;
            set(raw);
            if (raw.trim() && Number.isFinite(Number(raw))) onChange(toMM(Number(raw), unit));
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
        <i>{unit}</i>
      </span>
    </label>
  );
}
function List({
  title,
  files,
  change,
}: {
  title: string;
  files: Asset[];
  change: (a: Asset[]) => void;
}) {
  function move(from: number, to: number) {
    const copy = files.slice(),
      [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    change(copy);
  }
  return (
    <div className="asset-group">
      <h3>{title}</h3>
      {files.map((file, i) => (
        <div className="asset" key={i}>
          <div>
            <strong>{file.name}</strong>
            <small>
              {file.pages.length} page{file.pages.length === 1 ? "" : "s"}
            </small>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label={"Move " + file.name + " up"}
            disabled={!i}
            onClick={() => move(i, i - 1)}
          >
            <ArrowUp size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={"Move " + file.name + " down"}
            disabled={i === files.length - 1}
            onClick={() => move(i, i + 1)}
          >
            <ArrowDown size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={"Remove " + file.name}
            onClick={() => {
              release(file);
              change(files.filter((_, n) => n !== i));
            }}
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
export function ArtworkPanel({
  s,
  change,
  src,
  demo,
  start,
  modify,
  pickSheet,
  busy,
  progress,
  showSample,
  reset,
}: {
  src: Sources;
  demo: boolean;
  start: (a: Asset[]) => void;
  modify: (a: Sources) => void;
  pickSheet: () => void;
  busy: string;
  progress: (s: string) => void;
  showSample: () => void;
  reset: () => void;
} & Props) {
  const ref = useRef<HTMLInputElement>(null),
    intent = useRef<"first" | "replace" | "more" | "back" | "moreback">("first");
  const [extra, toggle] = useState(false),
    [dragging, drag] = useState(false),
    [error, fail] = useState(""),
    [manage, open] = useState(false);
  const total = (a: Asset[]) => a.reduce((n, s) => n + s.pages.length, 0);
  const fronts = total(src.fronts),
    backs = total(src.backs);
  function pick(action: typeof intent.current) {
    intent.current = action;
    ref.current?.click();
  }
  async function add(files: File[], action: typeof intent.current) {
    if (!files.length || busy) return;
    progress("Opening artwork…");
    fail("");
    try {
      const held =
        action === "first"
          ? []
          : action === "replace"
            ? src.backs
            : action === "back"
              ? src.fronts
              : [...src.fronts, ...src.backs];
      const opened = await readFiles(files, held, progress);
      if (action === "first") {
        start(opened);
        return;
      }
      if (action === "replace") {
        src.fronts.forEach(release);
        modify({ ...src, fronts: opened, alternate: false });
        return;
      }
      if (action === "more") {
        modify({ ...src, fronts: [...src.fronts, ...opened] });
        return;
      }
      if (action === "back") src.backs.forEach(release);
      modify({
        ...src,
        backs: action === "moreback" ? [...src.backs, ...opened] : opened,
        alternate: false,
      });
    } catch (e) {
      fail(errMessage(e));
    } finally {
      progress("");
    }
  }
  const type =
    Object.values(papers).find(
      (p) => (p.w === s.paperW && p.h === s.paperH) || (p.h === s.paperW && p.w === s.paperH),
    )?.name || "Custom";
  return (
    <div className="sw-fields">
      <input
        ref={ref}
        type="file"
        hidden
        aria-label="Select artwork"
        accept=".pdf,.png,.jpg,.jpeg"
        multiple
        onChange={(ev) => {
          void add(Array.from(ev.target.files || []), intent.current);
          ev.target.value = "";
        }}
      />
      {demo || !fronts ? (
        <button
          className={"drop" + (dragging ? " over" : "")}
          type="button"
          onClick={() => pick("first")}
          disabled={!!busy}
          onDragOver={(e) => {
            e.preventDefault();
            drag(true);
          }}
          onDragLeave={() => drag(false)}
          onDrop={(e) => {
            e.preventDefault();
            drag(false);
            void add(Array.from(e.dataTransfer.files), "first");
          }}
        >
          <span className="ico">
            <UploadCloud size={27} strokeWidth={1.8} />
          </span>
          <strong>{busy || "Drop artwork here"}</strong>
          <span>PDF, PNG or JPG · multiple files welcome</span>
          <span className="action dark">
            Choose files <Plus size={16} />
          </span>
        </button>
      ) : (
        <div className="inputs">
          <div className="between">
            <h3>Artwork</h3>
            <button type="button" className="inline-ctrl" onClick={() => open(true)}>
              Manage files
              <ChevronRight size={15} />
            </button>
          </div>
          <div className="asset-title">
            <FileStack size={20} />
            <div>
              <strong>
                {src.alternate ? "Pairs" : "Fronts"} · {fronts} page{fronts === 1 ? "" : "s"}
              </strong>
              <small>
                {src.fronts[0].name}
                {src.fronts.length > 1 ? " + " + (src.fronts.length - 1) : ""}
              </small>
            </div>
            <button
              type="button"
              className="icon-btn"
              aria-label="Add more fronts"
              onClick={() => pick("more")}
            >
              <Plus size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Replace fronts"
              onClick={() => pick("replace")}
            >
              <Replace size={17} />
            </button>
          </div>
          {fronts > 1 && !backs && (
            <label className="check">
              <input
                type="checkbox"
                checked={src.alternate}
                onChange={(e) => modify({ ...src, alternate: e.target.checked })}
              />
              Alternating front and back pages
            </label>
          )}
          {!src.alternate &&
            (backs ? (
              <div className="asset-title">
                <FileStack size={20} />
                <div>
                  <strong>{backs === 1 ? "One shared back" : "Backs · " + backs + " pages"}</strong>
                  <small>
                    {src.backs[0].name}
                    {src.backs.length > 1 ? " + " + (src.backs.length - 1) : ""}
                  </small>
                </div>
                <button
                  className="icon-btn"
                  type="button"
                  aria-label="Add more backs"
                  onClick={() => pick("moreback")}
                >
                  <Plus size={17} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Remove all backs"
                  onClick={() => {
                    src.backs.forEach(release);
                    modify({ ...src, backs: [] });
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ) : (
              <button type="button" className="back-file" onClick={() => pick("back")}>
                <Plus size={17} />
                Add backs <span>One shared or one per front</span>
              </button>
            ))}
        </div>
      )}
      <ErrorText text={error} />
      {demo ? (
        <div className="demo-note">
          <div className="swatch">
            <img src="/examples/front-0.svg" width={44} height={26} alt="" />
            <img src="/examples/front-1.svg" width={44} height={26} alt="" />
          </div>
          <div>
            <b>Sample artwork</b>
            <small>5 fronts and matching backs</small>
          </div>
          <button
            type="button"
            title="Clear samples"
            className="icon-btn"
            aria-label="Clear samples"
            onClick={reset}
          >
            <X size={16} />
          </button>
        </div>
      ) : !fronts ? (
        <button type="button" className="inline-ctrl" onClick={showSample}>
          Try sample artwork <ArrowRight size={15} />
        </button>
      ) : null}
      <button
        type="button"
        className="extras-toggle"
        aria-expanded={extra}
        onClick={() => toggle(!extra)}
      >
        <span>Copies & print order</span>
        <span>
          {s.copies} per design {extra ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </span>
      </button>
      <div className={"art-extra" + (extra ? " open" : "")}>
        <hr />
        <div className="between">
          <div>
            <h3>Copies per design</h3>
            <small>Repeat each front and back.</small>
          </div>
          <div className="stepper">
            <button
              type="button"
              aria-label="Fewer copies"
              disabled={s.copies <= 1}
              onClick={() => change({ copies: s.copies - 1 })}
            >
              <Minus size={15} />
            </button>
            <input
              type="number"
              min="1"
              max="5000"
              aria-label="Copies per design"
              value={s.copies || ""}
              onChange={(e) => change({ copies: Number(e.target.value) })}
              onBlur={() => {
                if (!s.copies) change({ copies: 1 });
              }}
            />
            <button
              type="button"
              aria-label="More copies"
              disabled={s.copies >= 5000}
              onClick={() => change({ copies: s.copies + 1 })}
            >
              <Plus size={15} />
            </button>
          </div>
        </div>
        <label className="field">
          Print order
          <select
            value={s.order}
            onChange={(e) => change({ order: e.target.value as Settings["order"] })}
          >
            <option value="cycle">Repeat the set in order</option>
            <option value="group">Group copies of each design</option>
            <option value="stack">Cut and stack in sequence</option>
          </select>
          {s.order === "stack" && (
            <small>
              Keep the sheets in order. Cut the stack, then collect piles left to right, top to
              bottom.
            </small>
          )}
        </label>
        <button type="button" className="layout-link" onClick={pickSheet}>
          <Ruler size={20} />
          <span>
            <b>
              {type} · {dimension(s.w, s.h, s.unit)}
            </b>
            <small>Change paper, card size or crop marks</small>
          </span>
          <ChevronRight size={17} />
        </button>
      </div>
      {manage && (
        <Modal title="Arrange files" close={() => open(false)}>
          <p className="explain">
            Files print in this order. Each PDF keeps its page order. Back pages match the fronts by
            position.
          </p>
          <List
            title="Front files"
            files={src.fronts}
            change={(fronts) => {
              modify({ ...src, fronts });
              if (!fronts.length) open(false);
            }}
          />
          {!!src.backs.length && (
            <List
              title="Back files"
              files={src.backs}
              change={(backs) => modify({ ...src, backs })}
            />
          )}
          <div className="buttons end">
            <button type="button" className="action" onClick={() => open(false)}>
              Done
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
export function SheetPanel({ s, change, presets }: { presets: () => void } & Props) {
  const [custom, customize] = useState({ stock: false, size: false });
  const paper = Object.entries(papers).find(
    ([, p]) => (p.w === s.paperW && p.h === s.paperH) || (p.h === s.paperW && p.w === s.paperH),
  )?.[0];
  const card = Object.entries(sizes).find(([, p]) => p.w === s.w && p.h === s.h)?.[0];
  const measure = (
    key: "paperW" | "paperH" | "w" | "h" | "gap" | "bleed" | "margin",
    name: string,
  ) => <Measure label={name} unit={s.unit} value={s[key]} onChange={(n) => change({ [key]: n })} />;
  return (
    <div className="sw-fields layout">
      <div className="between">
        <h3>Paper & dimensions</h3>
        <Compass
          label="Measurement units"
          options={[
            ["in", "in"],
            ["mm", "mm"],
          ]}
          value={s.unit}
          onChange={(v) => change({ unit: v as Unit })}
        />
      </div>
      <div className="select-side">
        <label className="field">
          Paper size
          <select
            value={custom.stock ? "custom" : (paper ?? "custom")}
            onChange={(e) => {
              const p = papers[e.target.value as keyof typeof papers];
              customize({ ...custom, stock: !p });
              if (p) change({ paperW: p.w, paperH: p.h });
            }}
          >
            {Object.entries(papers).map(([k, p]) => (
              <option value={k} key={k}>
                {p.name} · {dimension(p.w, p.h, s.unit)}
              </option>
            ))}
            <option value="custom">Custom paper</option>
          </select>
        </label>
        <button
          className="square"
          type="button"
          title="Rotate paper"
          aria-label="Rotate paper"
          onClick={() => change({ paperW: s.paperH, paperH: s.paperW })}
        >
          <ArrowLeftRight size={18} />
        </button>
      </div>
      {custom.stock || !paper ? (
        <div className="field-row">
          {measure("paperW", "Sheet width")}
          {measure("paperH", "Sheet height")}
        </div>
      ) : s.paperW > s.paperH ? (
        <small className="land">Landscape · {dimension(s.paperW, s.paperH, s.unit)}</small>
      ) : null}
      <label className="field">
        Finished card size
        <select
          value={custom.size ? "custom" : (card ?? "custom")}
          onChange={(e) => {
            const p = sizes[e.target.value as keyof typeof sizes];
            customize({ ...custom, size: !p });
            if (p) change({ w: p.w, h: p.h });
          }}
        >
          {Object.entries(sizes).map(([k, p]) => (
            <option key={k} value={k}>
              {p.name} · {dimension(p.w, p.h, s.unit)}
            </option>
          ))}
          <option value="custom">Custom card size</option>
        </select>
      </label>
      {(custom.size || !card) && (
        <div className="field-row">
          {measure("w", "Card width")}
          {measure("h", "Card height")}
        </div>
      )}
      <div className="field-row thirds">
        {measure("margin", "Margin")}
        {measure("gap", "Gap")}
        {measure("bleed", "Bleed")}
      </div>
      <small className="under">
        Bleed adds space around each trim edge. The gap sits between the bleed areas.
      </small>
      <label className="field">
        Crop marks
        <select
          value={s.marks}
          onChange={(e) => change({ marks: e.target.value as Settings["marks"] })}
        >
          <option value="outer">Both sides, outside the grid</option>
          <option value="front">Front only</option>
          <option value="none">No marks</option>
        </select>
      </label>
      <div className="fit">
        <h3>Fit artwork</h3>
        <Compass
          label="Fit artwork"
          value={s.fit}
          options={[
            ["contain", "Fit inside"],
            ["cover", "Fill & crop"],
          ]}
          onChange={(v) => change({ fit: v as Settings["fit"] })}
        />
      </div>
      <button className="action outline" type="button" onClick={presets}>
        <Save size={16} />
        Save or load preset
      </button>
    </div>
  );
}
export function AlignPanel({
  s,
  change,
  calibrate,
  duplex,
  look,
}: { duplex: boolean; calibrate: () => void; look: () => void } & Props) {
  const axis = s.paperH >= s.paperW === (s.flip === "long") ? "columns" : "rows";
  return (
    <div className="sw-fields adjust">
      <div>
        <h3>Double-sided printing</h3>
        <small>Match your printer’s flip setting.</small>
      </div>
      <Compass
        label="Flip edge"
        options={[
          ["long", "Long edge"],
          ["short", "Short edge"],
        ]}
        value={s.flip}
        onChange={(v) => {
          change({ flip: v as Settings["flip"] });
          look();
        }}
      />
      <small className="under">The backs swap {axis} to line up. Their text stays upright.</small>
      <div className="calibrate">
        <div className="flex">
          <Scan size={19} />
          <h3>Check your printer</h3>
        </div>
        <p>
          Print the test at 100%. Hold it up to light with the back facing you. Each square is 1 mm.
        </p>
        <button type="button" className="action outline" onClick={calibrate}>
          <Download size={16} />
          Alignment test PDF
        </button>
      </div>
      <div className="between">
        <h3>Shift the backs</h3>
        <Compass
          label="Measurement units"
          options={[
            ["in", "in"],
            ["mm", "mm"],
          ]}
          value={s.unit}
          onChange={(v) => change({ unit: v as Unit })}
        />
      </div>
      <div className="field-row">
        <Measure
          label="Right (+) / left (−)"
          unit={s.unit}
          value={s.dx}
          onChange={(dx) => {
            change({ dx });
            look();
          }}
        />
        <Measure
          label="Down (+) / up (−)"
          unit={s.unit}
          value={s.dy}
          onChange={(dy) => {
            change({ dy });
            look();
          }}
        />
      </div>
      <small className="under">
        If the dot prints 2 mm right and 1 mm down, set X to −2 mm and Y to −1 mm. This shifts only
        the backs.
      </small>
      {duplex ? (
        <button type="button" className="inline-ctrl" onClick={() => change({ dx: 0, dy: 0 })}>
          <Undo2 size={15} /> Reset offsets
        </button>
      ) : (
        <small>Add back artwork in the Artwork tab to preview this correction.</small>
      )}
    </div>
  );
}
