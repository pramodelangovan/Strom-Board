import { Check, CheckCircle2, MessageSquare, RotateCcw, Send, Trash2 } from "lucide-react";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { cx } from "../hud/cx";
import { connectorGeom } from "./connector";
import { useWB } from "./context";
import { RichText } from "./RichText";
import { SHAPE_BY_ID, shapeGeom } from "./shapes";
import { PEN_LOOK, strokePath } from "./strokes";
import type { Arrow, CommentEl, ConnectorEl, DiagramEl, El, PollEl, ShapeEl, StickyEl, StrokeEl, TextEl } from "./types";
import { COMMENT_PIN, dashArray, textStyleCss } from "./util";

interface ViewProps {
  el: El;
  editing: boolean;
  /** bumps on every store change; connectors need it to follow their shapes */
  version?: number;
  /** under the eraser */
  dimmed?: boolean;
}

export const ElementView = memo(function ElementView({ el, editing, dimmed }: ViewProps) {
  switch (el.kind) {
    case "stroke":
      return <StrokeView el={el} dimmed={dimmed} />;
    case "text":
    case "sticky":
      return <TextView el={el} editing={editing} />;
    case "shape":
      return <ShapeView el={el} editing={editing} />;
    case "connector":
      return <ConnectorView el={el} editing={editing} />;
    case "poll":
      return <PollView el={el} />;
    case "comment":
      return <CommentView el={el} />;
    case "diagram":
      return <DiagramView el={el} />;
  }
});

const pos = (d: { x: number; y: number; w: number; h: number }): CSSProperties => ({
  position: "absolute",
  left: d.x,
  top: d.y,
  width: d.w,
  height: d.h,
});

/** Reports a rendered height that differs from the stored one (auto-height elements). */
function useMeasuredHeight(id: string, h: number) {
  const { store } = useWB();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const check = () => {
      const measured = Math.ceil(node.offsetHeight);
      const cur = store.get(id);
      if (cur && "h" in cur.data && Math.abs(measured - cur.data.h) > 1) {
        store.putSilently([{ ...cur, data: { ...cur.data, h: measured } } as El]);
      }
    };
    const ro = new ResizeObserver(check);
    ro.observe(node);
    return () => ro.disconnect();
  }, [id, store, h]);
  return ref;
}

/* ---- stroke ----------------------------------------------------------------------------- */

function StrokeView({ el, dimmed }: { el: StrokeEl; dimmed?: boolean }) {
  const d = el.data;
  const path = useMemo(() => strokePath(d), [d]);
  return (
    <div data-el={el.id} style={{ ...pos(d), pointerEvents: "none" }}>
      <svg width={d.w} height={d.h} viewBox={`0 0 ${d.ow} ${d.oh}`} preserveAspectRatio="none" style={{ overflow: "visible", display: "block" }}>
        <path d={path} fill={d.color} opacity={PEN_LOOK[d.tool].opacity * (dimmed ? 0.2 : 1)} style={{ pointerEvents: "visiblePainted" }} />
      </svg>
    </div>
  );
}

/* ---- text box & sticky note ------------------------------------------------------------- */

function TextView({ el, editing }: { el: TextEl | StickyEl; editing: boolean }) {
  const { patch, setEditingId } = useWB();
  const d = el.data;
  const sticky = el.kind === "sticky";
  const measureRef = useMeasuredHeight(el.id, d.h);
  return (
    <div
      data-el={el.id}
      ref={sticky ? undefined : measureRef}
      className={cx(sticky ? "wb-sticky" : "wb-text", editing && "wb-editing")}
      style={{ ...pos(d), height: sticky ? d.h : "auto", minHeight: sticky ? undefined : 32, background: sticky ? d.fill : undefined }}
    >
      <RichText
        html={d.html}
        editing={editing}
        placeholder={sticky ? "Write a note…" : "Type something…"}
        className={sticky ? "h-full overflow-hidden" : undefined}
        style={{ ...textStyleCss(d), lineHeight: 1.35 }}
        onCommit={(html) => {
          setEditingId(null);
          if (html !== d.html) patch([el.id], { html });
        }}
      />
    </div>
  );
}

/* ---- shape -------------------------------------------------------------------------------- */

function ShapeView({ el, editing }: { el: ShapeEl; editing: boolean }) {
  const { patch, setEditingId } = useWB();
  const d = el.data;
  const def = SHAPE_BY_ID.get(d.shape);
  const geom = useMemo(() => shapeGeom(d.shape, d.w, d.h), [d.shape, d.w, d.h]);
  const sw = d.strokeWidth;
  const textPos = def?.text ?? "center";
  return (
    <div data-el={el.id} style={{ ...pos(d), opacity: d.opacity, pointerEvents: "none" }}>
      <svg width={d.w} height={d.h} style={{ overflow: "visible", display: "block", position: "absolute", inset: 0 }}>
        <path d={geom.d} fill={d.fill === "transparent" ? "rgba(0,0,0,0.001)" : d.fill} stroke={d.stroke} strokeWidth={sw}
          strokeDasharray={dashArray(d.dash, sw)} strokeLinejoin="round" style={{ pointerEvents: "visiblePainted" }} />
        {geom.lines && (
          <path d={geom.lines} fill="none" stroke={d.stroke} strokeWidth={sw} strokeDasharray={dashArray(d.dash, sw)} strokeLinecap="round" />
        )}
      </svg>
      <div
        className="absolute flex px-2"
        style={{
          ...(textPos === "below"
            ? { left: -60, right: -60, top: "100%", paddingTop: 4, justifyContent: "center" }
            : textPos === "top"
              ? { left: 0, right: 0, top: 0, height: Math.min(36, d.h), alignItems: "center", justifyContent: "center" }
              : { inset: 0, alignItems: "center", justifyContent: "center" }),
          pointerEvents: editing ? "auto" : "none",
        }}
      >
        <RichText
          html={d.text}
          editing={editing}
          className="w-full"
          style={{ ...textStyleCss(d), lineHeight: 1.25 }}
          onCommit={(text) => {
            setEditingId(null);
            if (text !== d.text) patch([el.id], { text });
          }}
        />
      </div>
    </div>
  );
}

/* ---- connector ---------------------------------------------------------------------------- */

function Marker({ id, type, color, start }: { id: string; type: Arrow; color: string; start?: boolean }) {
  if (type === "none") return null;
  const shape =
    type === "arrow" ? <path d="M0,0 L10,5 L0,10 Z" fill={color} />
      : type === "open" ? <path d="M1,1 L9,5 L1,9" fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
        : type === "diamond" ? <path d="M0,5 L5,1 L10,5 L5,9 Z" fill={color} />
          : <circle cx={5} cy={5} r={3.5} fill={color} />;
  return (
    <marker id={id} viewBox="0 0 10 10" refX={type === "circle" || type === "diamond" ? 5 : 9} refY={5}
      markerWidth={7} markerHeight={7} orient={start ? "auto-start-reverse" : "auto"} markerUnits="strokeWidth">
      {shape}
    </marker>
  );
}

function ConnectorView({ el, editing }: { el: ConnectorEl; editing: boolean }) {
  const { store, patch, setEditingId } = useWB();
  const d = el.data;
  const g = connectorGeom(d, store.els);
  const sw = d.strokeWidth;
  const mid = g.mid;
  return (
    <div data-el={el.id} style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0 }}>
      <svg width={1} height={1} style={{ position: "absolute", overflow: "visible", pointerEvents: "none" }}>
        <defs>
          <Marker id={`${el.id}-s`} type={d.startArrow} color={d.stroke} start />
          <Marker id={`${el.id}-e`} type={d.endArrow} color={d.stroke} />
        </defs>
        <path d={g.d} fill="none" stroke="transparent" strokeWidth={Math.max(14, sw + 10)} style={{ pointerEvents: "stroke" }} />
        <path d={g.d} fill="none" stroke={d.stroke} strokeWidth={sw} strokeDasharray={dashArray(d.dash, sw)} strokeLinejoin="round"
          strokeLinecap="round" markerStart={d.startArrow !== "none" ? `url(#${el.id}-s)` : undefined}
          markerEnd={d.endArrow !== "none" ? `url(#${el.id}-e)` : undefined} />
      </svg>
      {(d.label || editing) && (
        <div className="wb-connector-label" style={{ left: mid.x, top: mid.y }}>
          {editing ? (
            <input
              autoFocus
              defaultValue={d.label}
              className="w-40 bg-transparent text-center outline-none"
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
              }}
              onBlur={(e) => {
                setEditingId(null);
                if (e.currentTarget.value !== d.label) patch([el.id], { label: e.currentTarget.value.slice(0, 200) });
              }}
            />
          ) : (
            d.label
          )}
        </div>
      )}
    </div>
  );
}

/* ---- poll --------------------------------------------------------------------------------- */

function PollView({ el }: { el: PollEl }) {
  const { store } = useWB();
  const d = el.data;
  const ref = useMeasuredHeight(el.id, d.h);
  const summary = el.poll ?? { counts: {}, total: 0, mine: [] };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const totalChoices = Object.values(summary.counts).reduce((a, b) => a + b, 0);

  const vote = async (optionId: string) => {
    if (d.closed || busy) return;
    const mine = summary.mine;
    const next = d.multiple
      ? mine.includes(optionId) ? mine.filter((x) => x !== optionId) : [...mine, optionId]
      : mine[0] === optionId ? [] : [optionId];
    setBusy(true);
    setError("");
    try {
      await store.vote(el.id, next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Vote failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-el={el.id} ref={ref} className="wb-card" style={{ ...pos(d), height: "auto" }}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="wb-eyebrow">{d.multiple ? "Poll · multiple choice" : "Poll · single choice"}</span>
        {d.closed && <span className="wb-pill">Closed</span>}
      </div>
      <p className="mb-3 text-[15px] font-semibold leading-snug text-white">{d.question || "Untitled poll"}</p>
      <ul className="flex flex-col gap-1.5">
        {d.options.map((o) => {
          const count = summary.counts[o.id] ?? 0;
          const pct = totalChoices ? Math.round((count / totalChoices) * 100) : 0;
          const chosen = summary.mine.includes(o.id);
          return (
            <li key={o.id}>
              <button
                type="button"
                disabled={d.closed || busy}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => void vote(o.id)}
                className={cx("wb-poll-option", chosen && "wb-poll-chosen")}
                aria-pressed={chosen}
              >
                <span className="wb-poll-bar" style={{ width: `${pct}%` }} aria-hidden />
                <span className={cx("wb-poll-mark", d.multiple ? "rounded-[5px]" : "rounded-full")} aria-hidden>
                  {chosen && <Check size={12} strokeWidth={3} />}
                </span>
                <span className="relative flex-1 truncate text-left">{o.text || "Untitled option"}</span>
                <span className="relative font-mono text-xs text-white/70">{count} · {pct}%</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2.5 text-xs text-white/55">
        {summary.total} {summary.total === 1 ? "person" : "people"} voted{summary.mine.length ? " · tap your choice again to undo" : ""}
      </p>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

/* ---- comment ------------------------------------------------------------------------------ */

const timeAgo = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString();
};

function CommentView({ el }: { el: CommentEl }) {
  const { store, patch, openCommentId, setOpenCommentId, viewerName } = useWB();
  const d = el.data;
  const open = openCommentId === el.id;
  const replies = d.replies ?? [];
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const isNew = !d.text;
  const author = el.author || viewerName;
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const submit = async () => {
    const text = draft.trim();
    if (!text) return;
    setError("");
    if (isNew) {
      patch([el.id], { text: text.slice(0, 2000) });
      setDraft("");
      return;
    }
    setSending(true);
    try {
      await store.reply(el.id, text);
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send");
    } finally {
      setSending(false);
    }
  };

  return (
    <div data-el={el.id} style={{ position: "absolute", left: d.x, top: d.y, width: COMMENT_PIN, height: COMMENT_PIN }}>
      <button
        type="button"
        aria-label={`Comment by ${author}`}
        onClick={() => setOpenCommentId(open ? null : el.id)}
        className={cx("wb-comment-pin", d.resolved && "opacity-50")}
      >
        {d.resolved ? <CheckCircle2 size={16} /> : (author[0] ?? "?").toUpperCase()}
        {replies.length > 0 && <span className="wb-comment-count">{replies.length}</span>}
      </button>
      {open && (
        <div className="glass wb-comment-pop" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
            <MessageSquare size={15} className="text-primary" />
            <span className="text-[13px] font-semibold text-white">{isNew ? "New comment" : "Comment"}</span>
            <div className="ml-auto flex gap-1">
              {!isNew && (
                <button type="button" className="glass-btn size-7" title={d.resolved ? "Reopen" : "Resolve"}
                  aria-label={d.resolved ? "Reopen comment" : "Resolve comment"} onClick={() => patch([el.id], { resolved: !d.resolved })}>
                  {d.resolved ? <RotateCcw size={14} /> : <Check size={14} />}
                </button>
              )}
              <button type="button" className="glass-btn size-7 hover:text-danger" title="Delete" aria-label="Delete comment"
                onClick={() => {
                  setOpenCommentId(null);
                  store.remove([el.id]);
                }}>
                <Trash2 size={14} />
              </button>
            </div>
          </div>
          <div className="max-h-72 overflow-y-auto px-4 py-3">
            {!isNew && (
              <Entry author={author} text={d.text} />
            )}
            {replies.map((r) => (
              <Entry key={r.id} author={r.author} text={r.text} at={r.at} />
            ))}
            {d.resolved && <p className="text-xs text-success">Resolved</p>}
          </div>
          <form
            className="flex items-end gap-2 border-t border-white/10 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <textarea
              ref={inputRef}
              value={draft}
              rows={2}
              maxLength={2000}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void submit();
                }
                if (e.key === "Escape") setOpenCommentId(null);
              }}
              placeholder={isNew ? "Add a comment…" : "Reply…"}
              className="glass-input min-h-9 flex-1 resize-none py-2"
            />
            <button type="submit" disabled={!draft.trim() || sending} className="glass-btn glass-btn-primary size-9" aria-label={isNew ? "Post comment" : "Send reply"}>
              <Send size={15} />
            </button>
          </form>
          {error && <p className="px-4 pb-3 text-xs text-danger">{error}</p>}
        </div>
      )}
    </div>
  );
}

function Entry({ author, text, at }: { author: string; text: string; at?: string }) {
  return (
    <div className="mb-3 last:mb-0">
      <div className="flex items-baseline gap-2">
        <span className="text-[13px] font-semibold text-white">{author}</span>
        {at && <span className="text-[11px] text-white/45">{timeAgo(at)}</span>}
      </div>
      <p className="mt-0.5 whitespace-pre-wrap text-[13px] leading-relaxed text-white/80">{text}</p>
    </div>
  );
}

/* ---- draw.io diagram ---------------------------------------------------------------------- */

function DiagramView({ el }: { el: DiagramEl }) {
  const d = el.data;
  const safe = typeof d.svg === "string" && d.svg.startsWith("data:image/svg+xml");
  return (
    <div data-el={el.id} className="wb-diagram" style={pos(d)}>
      {safe ? <img src={d.svg} alt="draw.io diagram" draggable={false} className="size-full object-contain" /> : <span className="text-xs text-black/50">Empty diagram, double-click to edit</span>}
    </div>
  );
}
