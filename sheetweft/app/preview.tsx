import { useEffect, useState, useRef, useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  ZoomIn,
  ZoomOut,
  Scan,
  Grid2X2,
  Eye,
  ArrowRight,
  PanelsTopLeft,
  LoaderCircle,
  Maximize2,
  Minimize2,
  FlipHorizontal2,
  FlipVertical2,
  Move,
  MousePointer2,
} from "lucide-react";
import { errMessage, ErrorText } from "../../shared/kit.tsx";
import {
  crop,
  slots,
  dimension,
  display,
  nice,
  type Side,
  type Grid,
  type Settings,
  type Pair,
  type ArtRef,
} from "../lib/model.ts";
import { label, preview } from "../lib/files.ts";
import type { Asset } from "../lib/engine.ts";
type ViewProps = {
  s: Settings;
  g: Grid;
  art: Pair[];
  files: Asset[];
  side: Side;
  sheet: number;
  demo: boolean;
  guides: boolean;
};
function Drawing({ s, g, art, files, side, sheet, demo, guides }: ViewProps) {
  const [thumbs, fill] = useState<Record<string, string>>({}),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false);
  const cells = useMemo(() => slots(s, g, sheet, side), [s, g, sheet, side]);
  const marks = crop(s, g, side);
  const visible = useMemo(
    () =>
      Array.from(
        new Map(
          cells.map((item) => {
            const a = art[item.design][side]!;
            return [label(a), a];
          }),
        ).values(),
      ),
    [art, cells, side],
  );
  const sources = useRef(files);
  useEffect(() => {
    let stop = false;
    if (sources.current !== files) {
      fill({});
      sources.current = files;
    }
    if (demo) {
      setBusy(false);
      fail("");
      return;
    }
    async function read() {
      setBusy(true);
      fail("");
      try {
        const result: Record<string, string> = {};
        for (let i = 0; i < visible.length; i += 5) {
          if (stop) return;
          await Promise.all(
            visible.slice(i, i + 5).map(async (a) => {
              result[label(a)] = await preview(files[a.file], a.page);
            }),
          );
          if (!stop) fill({ ...result });
        }
      } catch (e) {
        if (!stop)
          fail("A thumbnail could not be rendered. " + errMessage(e, "Try an unlocked PDF."));
      } finally {
        if (!stop) setBusy(false);
      }
    }
    void read();
    return () => {
      stop = true;
    };
  }, [visible, demo, files]);
  return (
    <>
      <svg
        className="sheet-paper"
        role="img"
        aria-label={side + " of sheet " + (sheet + 1) + ", " + cells.length + " cards"}
        viewBox={"0 0 " + s.paperW + " " + s.paperH}
        width={s.paperW}
        height={s.paperH}
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect fill="#fff" width={s.paperW} height={s.paperH} />
        {cells.map((cell) => {
          const a = art[cell.design][side]!,
            b = cell.box;
          const href = demo ? "/examples/" + side + "-" + a.page + ".svg" : thumbs[label(a)];
          return (
            <g key={cell.sequence}>
              <title>
                {"Design " +
                  (cell.design + 1) +
                  ", copy " +
                  (cell.copy + 1) +
                  ", slot " +
                  (cell.position + 1)}
              </title>
              {href ? (
                <svg x={b.x} y={b.y} width={b.w} height={b.h} overflow="hidden">
                  <image
                    width="100%"
                    height="100%"
                    href={href}
                    preserveAspectRatio={"xMidYMid " + (s.fit === "cover" ? "slice" : "meet")}
                  />
                </svg>
              ) : (
                <rect
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  fill="#f6f3ee"
                  stroke="#e4ded8"
                  strokeWidth=".2"
                />
              )}
            </g>
          );
        })}
        {marks.map(([x, y, x2, y2], i) => (
          <line key={i} x1={x} x2={x2} y1={y} y2={y2} stroke="#161616" strokeWidth=".28" />
        ))}
        {guides &&
          cells.map((item) => {
            const b = item.trim;
            const x = b.x - (side === "back" ? s.dx : 0),
              y = b.y - (side === "back" ? s.dy : 0);
            const size = Math.min(b.h * 0.22, b.w * 0.23, 8);
            return (
              <g key={item.sequence}>
                <rect
                  x={x}
                  y={y}
                  width={b.w}
                  height={b.h}
                  fill="none"
                  stroke="#fff"
                  strokeWidth=".77"
                />
                <rect
                  x={x}
                  y={y}
                  width={b.w}
                  height={b.h}
                  fill="none"
                  stroke="#cc3108"
                  strokeWidth=".5"
                  strokeDasharray="1.4 .85"
                />
                <rect
                  x={b.x + 0.8}
                  y={b.y + 0.8}
                  width={size * 2.3}
                  height={size}
                  fill="#201f1e"
                  stroke="#fff"
                  strokeWidth=".18"
                  rx=".9"
                />
                <text
                  textAnchor="middle"
                  x={b.x + 0.8 + size * 1.15}
                  y={b.y + 0.8 + size * 0.695}
                  fontFamily="monospace"
                  fontSize={size * 0.61}
                  fill="#fff"
                >
                  {item.design + 1}
                </text>
              </g>
            );
          })}
      </svg>
      {busy && (
        <div className="rendering">
          <LoaderCircle size={15} className="spin" />
          Rendering previews
        </div>
      )}
      {error && (
        <div className="render-error">
          <ErrorText text={error} />
        </div>
      )}
    </>
  );
}
export function Preview({
  s,
  g,
  files,
  art,
  demo,
  side,
  switchSide,
  sheet,
  turn,
  error,
  guide,
  guideChange,
}: {
  s: Settings;
  g: Grid | null;
  files: Asset[];
  art: Pair[];
  demo: boolean;
  side: Side;
  switchSide: (v: Side) => void;
  sheet: number;
  turn: (n: number) => void;
  error: string;
  guide: boolean;
  guideChange: (v: boolean) => void;
}) {
  const [zoom, setZoom] = useState(1),
    [large, enlarge] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!large) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") enlarge(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [large]);
  function adjust(next: number) {
    const viewport = area.current;
    if (viewport) {
      const cx = (viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth;
      const cy = (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight;
      requestAnimationFrame(() =>
        viewport.scrollTo?.({
          left: cx * viewport.scrollWidth - viewport.clientWidth / 2,
          top: cy * viewport.scrollHeight - viewport.clientHeight / 2,
        }),
      );
    }
    setZoom(next);
  }
  const Icon = g?.axis === "x" ? FlipHorizontal2 : FlipVertical2;
  return (
    <section className={"preflight" + (large ? " large" : "")} aria-label="Sheet preview">
      <div className="preview-tools">
        <div className="preview-title">
          Sheet preview {demo && <span className="sample">Sample</span>}
        </div>
        <div className="group face" role="group" aria-label="Preview side">
          <button type="button" aria-pressed={side === "front"} onClick={() => switchSide("front")}>
            Front
          </button>
          <button
            type="button"
            disabled={!g?.hasBack}
            aria-pressed={side === "back"}
            onClick={() => switchSide("back")}
          >
            Back
          </button>
        </div>
        <div className="zcontrols">
          <button
            type="button"
            aria-label="Zoom out"
            className="icon-btn"
            disabled={zoom === 1}
            onClick={() => adjust(zoom - 0.5)}
          >
            <Minus size={16} />
          </button>
          <button type="button" className="zreset" aria-label="Fit page" onClick={() => adjust(1)}>
            {zoom === 1 ? "Fit" : Math.round(zoom * 100) + "%"}
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            className="icon-btn"
            disabled={zoom === 4}
            onClick={() => adjust(zoom + 0.5)}
          >
            <Plus size={16} />
          </button>
          <span />
          <button
            type="button"
            className="icon-btn"
            aria-label={large ? "Exit expanded preview" : "Expand preview"}
            onClick={() => enlarge(!large)}
          >
            {large ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>
      </div>
      <div className="stage" ref={area}>
        {g ? (
          <div className="sw-scroll" style={{ height: zoom * 100 + "%", width: zoom * 100 + "%" }}>
            <div
              className="paper-size"
              style={{ "--scale": zoom, "--ratio": s.paperW / s.paperH } as React.CSSProperties}
            >
              <Drawing
                s={s}
                g={g}
                art={art}
                files={files}
                side={side}
                sheet={sheet}
                demo={demo}
                guides={guide}
              />
            </div>
          </div>
        ) : (
          <div className="nothing">
            <Scan size={37} />
            <h3>{files.length ? "Check your layout" : "Add your artwork"}</h3>
            <p>{error || "Start with a PDF, JPG or PNG file. Each page becomes one design."}</p>
          </div>
        )}
      </div>
      <div className="preview-foot">
        <button
          type="button"
          className="guides"
          title="Show trim edges and design numbers in the preview only"
          aria-pressed={guide}
          disabled={!g}
          onClick={() => guideChange(!guide)}
        >
          <Scan size={16} /> {guide ? "Hide guides" : "Show guides"}
        </button>
        <div className="pages">
          <button
            type="button"
            aria-label="Previous sheet"
            className="icon-btn"
            disabled={sheet === 0}
            onClick={() => turn(sheet - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <span>
            Sheet {g ? sheet + 1 : 0} of {g?.sheets || 0}
          </span>
          <button
            type="button"
            aria-label="Next sheet"
            className="icon-btn"
            disabled={!g || sheet + 1 >= g.sheets}
            onClick={() => turn(sheet + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
        <span className="flip-info">
          {g?.hasBack && <Icon size={15} />}
          {g?.hasBack ? (s.flip === "long" ? "Long" : "Short") + " edge" : "Single-sided"}
        </span>
      </div>
    </section>
  );
}
