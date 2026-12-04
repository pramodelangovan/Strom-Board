import DOMPurify from "dompurify";
import katex from "katex";
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Italic, ListChecks, MessageSquarePlus, Minus, Plus, RemoveFormatting,
  Sigma, StickyNote, Strikethrough, Trash2, Type, Underline,
} from "lucide-react";
import { useMemo, useState } from "react";
import { cx } from "../hud/cx";
import { textTargets } from "./actions";
import { newComment, newPoll, newSticky, newText, useWB } from "./context";
import { Field, GButton, Section, Segmented, Swatches } from "./glass";
import { textToHtml } from "./RichText";
import type { Align, CommentEl, El, PollEl, TextStyle } from "./types";
import { DEFAULT_TEXT, FONT_SIZES, FONTS, genId, INK, STICKY } from "./util";

const keepFocus = (e: React.MouseEvent) => e.preventDefault();

export function ContentPanel() {
  const wb = useWB();
  const { store, selection, editingId } = wb;
  const selected = selection.map((id) => store.get(id)).filter((x): x is El => !!x);
  const targets = textTargets(editingId ? selected.filter((el) => el.id === editingId) : selected);
  const sticky = selected.filter((el) => el.kind === "sticky");
  const poll = selected.length === 1 && selected[0].kind === "poll" ? (selected[0] as PollEl) : null;

  const insert = (make: "text" | "sticky" | "comment" | "poll") => {
    const at = wb.viewCenter();
    if (make === "text") wb.add(newText(store, at), { edit: true });
    else if (make === "sticky") wb.add(newSticky(store, at), { edit: true });
    else if (make === "comment") wb.add(newComment(store, at));
    else wb.add(newPoll(store, at));
  };

  return (
    <div className="flex w-[296px] min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2 px-4 pb-1 pt-4">
        <h2 className="text-[15px] font-semibold text-white">Content</h2>
        <span className="ml-auto text-[11px] text-white/40">{selected.length ? `${selected.length} selected` : ""}</span>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Section title="Insert">
          <div className="grid grid-cols-4 gap-2">
            <InsertTile label="Text" shortcut="T" onClick={() => insert("text")} icon={<Type size={20} />} />
            <InsertTile label="Sticky" shortcut="N" onClick={() => insert("sticky")} icon={<StickyNote size={20} />} />
            <InsertTile label="Comment" shortcut="C" onClick={() => insert("comment")} icon={<MessageSquarePlus size={20} />} />
            <InsertTile label="Poll" shortcut="O" onClick={() => insert("poll")} icon={<ListChecks size={20} />} />
          </div>
        </Section>

        <TextFormat targets={targets} />
        <Formula targets={targets} />

        {sticky.length > 0 && (
          <Section title="Sticky colour">
            <Swatches label="Sticky colour" colors={STICKY} value={(sticky[0].data as { fill?: string }).fill ?? ""}
              onChange={(fill) => wb.patch(sticky.map((s) => s.id), { fill })} />
          </Section>
        )}

        {poll && <PollEditor key={poll.id} el={poll} />}
        <CommentList />
      </div>
    </div>
  );
}

function InsertTile({ label, icon, onClick, shortcut }: { label: string; icon: React.ReactNode; onClick: () => void; shortcut: string }) {
  return (
    <button type="button" onClick={onClick} title={`${label} (${shortcut})`}
      className="glass-btn flex h-[62px] flex-col gap-1 bg-white/[0.05] text-[11px] font-medium">
      {icon}
      {label}
    </button>
  );
}

/* ---- text formatting ---------------------------------------------------------------------- */

const exec = (cmd: string, value?: string) => document.execCommand(cmd, false, value);
const stripFormatting = (html: string) => DOMPurify.sanitize(html, { ALLOWED_TAGS: ["br", "div", "p"], ALLOWED_ATTR: [] }) as string;

function TextFormat({ targets }: { targets: El[] }) {
  const { patch, editingId } = useWB();
  const [, force] = useState(0);
  const first = targets[0]?.data as (TextStyle & { html?: string; text?: string }) | undefined;
  const style: TextStyle = first ? { ...DEFAULT_TEXT, ...first } : DEFAULT_TEXT;
  const ids = targets.map((t) => t.id);
  const disabled = !targets.length;
  const editing = !!editingId && ids.includes(editingId);

  const setStyle = (p: Partial<TextStyle>) => !disabled && patch(ids, p);
  const toggle = (flag: "bold" | "italic" | "underline" | "strike", cmd: string) => {
    if (editing && hasSelection()) {
      exec(cmd);
      force((n) => n + 1);
    } else setStyle({ [flag]: !style[flag] });
  };
  const isOn = (flag: "bold" | "italic" | "underline" | "strike", cmd: string) =>
    editing && hasSelection() ? document.queryCommandState(cmd) : !!style[flag];
  const size = (dir: 1 | -1) => {
    const i = FONT_SIZES.findIndex((s) => s >= style.fontSize);
    const next = FONT_SIZES[Math.max(0, Math.min(FONT_SIZES.length - 1, (i < 0 ? FONT_SIZES.length - 1 : i) + dir))];
    setStyle({ fontSize: next });
  };
  const color = (c: string) => {
    if (editing && hasSelection()) exec("foreColor", c);
    else setStyle({ color: c });
  };
  const clear = () => {
    if (editing) exec("removeFormat");
    patch(ids, (el) => ({
      fontFamily: DEFAULT_TEXT.fontFamily, bold: false, italic: false, underline: false, strike: false,
      ...(el.kind === "shape" ? { text: stripFormatting((el.data as { text: string }).text) } : editing ? {} : { html: stripFormatting((el.data as { html: string }).html) }),
    }));
  };

  return (
    <Section title={disabled ? "Text format · select a text, note or shape" : editing ? "Text format · editing" : `Text format · ${targets.length} item${targets.length > 1 ? "s" : ""}`}>
      <fieldset disabled={disabled} className={cx("flex flex-col gap-3", disabled && "opacity-40")}>
        <div className="flex gap-2">
          <select className="glass-input min-w-0 flex-1" aria-label="Font" value={FONTS.find((f) => f.value === style.fontFamily)?.value ?? FONTS[0].value}
            onChange={(e) => setStyle({ fontFamily: e.target.value })}>
            {FONTS.map((f) => <option key={f.label} value={f.value}>{f.label}</option>)}
          </select>
          <div className="flex items-center rounded-[9px] bg-black/25">
            <GButton label="Smaller text" className="size-8" onClick={() => size(-1)}><Minus size={14} /></GButton>
            <select className="h-8 w-12 appearance-none bg-transparent text-center font-mono text-xs text-white outline-none" aria-label="Font size"
              value={style.fontSize} onChange={(e) => setStyle({ fontSize: Number(e.target.value) })}>
              {[...new Set([...FONT_SIZES, style.fontSize])].sort((a, b) => a - b).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <GButton label="Larger text" className="size-8" onClick={() => size(1)}><Plus size={14} /></GButton>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <GButton label="Bold" shortcut="Ctrl+B" active={isOn("bold", "bold")} onClick={() => toggle("bold", "bold")}><Bold size={16} /></GButton>
          <GButton label="Italic" shortcut="Ctrl+I" active={isOn("italic", "italic")} onClick={() => toggle("italic", "italic")}><Italic size={16} /></GButton>
          <GButton label="Underline" shortcut="Ctrl+U" active={isOn("underline", "underline")} onClick={() => toggle("underline", "underline")}><Underline size={16} /></GButton>
          <GButton label="Strikethrough" active={isOn("strike", "strikeThrough")} onClick={() => toggle("strike", "strikeThrough")}><Strikethrough size={16} /></GButton>
          <span className="mx-1 h-5 w-px bg-white/10" />
          <GButton label="Clear formatting" onClick={clear}><RemoveFormatting size={16} /></GButton>
        </div>
        <Segmented<Align> label="Alignment" value={style.align} onChange={(align) => setStyle({ align })} options={[
          { value: "left", label: "Align left", icon: <AlignLeft size={15} /> },
          { value: "center", label: "Align centre", icon: <AlignCenter size={15} /> },
          { value: "right", label: "Align right", icon: <AlignRight size={15} /> },
        ]} />
        <Swatches label="Text colour" colors={INK} value={style.color} onChange={color} />
        {editing && <p className="text-[11px] leading-relaxed text-white/45">Select words to format just them; otherwise the whole box changes.</p>}
      </fieldset>
    </Section>
  );
}

function hasSelection() {
  const sel = window.getSelection();
  return !!sel && !sel.isCollapsed && !!(sel.anchorNode && (sel.anchorNode.parentElement?.closest("[contenteditable=true]")));
}

/* ---- formulas ----------------------------------------------------------------------------- */

const SNIPPETS: { label: string; tex: string }[] = [
  { label: "a/b", tex: "\\frac{a}{b}" },
  { label: "√x", tex: "\\sqrt{x}" },
  { label: "xⁿ", tex: "x^{n}" },
  { label: "xᵢ", tex: "x_{i}" },
  { label: "Σ", tex: "\\sum_{i=1}^{n} x_i" },
  { label: "∫", tex: "\\int_{a}^{b} f(x)\\,dx" },
  { label: "lim", tex: "\\lim_{x \\to \\infty}" },
  { label: "α β γ", tex: "\\alpha \\beta \\gamma" },
  { label: "≤ ≥ ≠", tex: "\\le \\ge \\ne" },
  { label: "→", tex: "\\rightarrow" },
  { label: "matrix", tex: "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}" },
  { label: "±", tex: "\\pm" },
];

function Formula({ targets }: { targets: El[] }) {
  const wb = useWB();
  const [tex, setTex] = useState("E = mc^2");
  const [display, setDisplay] = useState(true);
  const preview = useMemo(() => {
    try {
      return { html: katex.renderToString(tex || "\\;", { displayMode: display, throwOnError: true, strict: "ignore" }), error: "" };
    } catch (err) {
      return { html: "", error: err instanceof Error ? err.message.replace(/^KaTeX parse error: /, "") : "Invalid formula" };
    }
  }, [tex, display]);
  const target = targets.length === 1 ? targets[0] : null;

  const insert = () => {
    if (!tex.trim() || preview.error) return;
    const snippet = textToHtml(display ? `$$${tex}$$` : `$${tex}$`);
    if (target) {
      const key = target.kind === "shape" ? "text" : "html";
      const cur = (target.data as unknown as Record<string, string>)[key] ?? "";
      wb.patch([target.id], { [key]: cur ? `${cur}${display ? "<br>" : " "}${snippet}` : snippet });
    } else {
      const el = newText(wb.store, wb.viewCenter(), snippet);
      el.data.fontSize = 24;
      wb.add(el);
    }
  };

  return (
    <Section title="Formula" collapsible defaultOpen={false} action={<Sigma size={14} className="text-white/40" />}>
      <div className="flex flex-col gap-2.5">
        <textarea className="glass-input resize-y py-2 font-mono text-xs" rows={2} value={tex} spellCheck={false}
          aria-label="LaTeX formula" onChange={(e) => setTex(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
        <div className="flex flex-wrap gap-1">
          {SNIPPETS.map((s) => (
            <button key={s.label} type="button" onMouseDown={keepFocus} onClick={() => setTex((t) => (t ? `${t} ${s.tex}` : s.tex))}
              className="glass-btn h-7 bg-white/[0.05] px-2 text-[11px]" title={s.tex}>{s.label}</button>
          ))}
        </div>
        <div className="flex min-h-14 items-center justify-center overflow-x-auto rounded-[10px] bg-black/25 px-3 py-2 text-white">
          {preview.error ? <span className="text-[11px] text-danger">{preview.error}</span> : <span dangerouslySetInnerHTML={{ __html: preview.html }} />}
        </div>
        <div className="flex items-center gap-2">
          <Segmented<"block" | "inline"> label="Formula layout" value={display ? "block" : "inline"} onChange={(v) => setDisplay(v === "block")}
            options={[{ value: "block", label: "Block" }, { value: "inline", label: "Inline" }]} />
          <button type="button" onClick={insert} disabled={!!preview.error || !tex.trim()} className="glass-btn glass-btn-primary h-8 shrink-0 px-3 text-xs font-semibold">
            {target ? "Add to selection" : "Insert"}
          </button>
        </div>
        <p className="text-[11px] leading-relaxed text-white/45">You can also type <code className="text-white/70">$…$</code> or <code className="text-white/70">$$…$$</code> in any text box or note.</p>
      </div>
    </Section>
  );
}

/* ---- poll editor -------------------------------------------------------------------------- */

function PollEditor({ el }: { el: PollEl }) {
  const { patch } = useWB();
  const d = el.data;
  const setOptions = (options: typeof d.options) => patch([el.id], { options });
  return (
    <Section title="Poll">
      <div className="flex flex-col gap-3">
        <Field label="Question">
          <input key={`q:${d.question}`} className="glass-input" defaultValue={d.question} maxLength={300}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); }}
            onBlur={(e) => e.target.value !== d.question && patch([el.id], { question: e.target.value })} />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="glass-label">Options</span>
          {d.options.map((o, i) => (
            <div key={o.id} className="flex items-center gap-1.5">
              <input key={`${o.id}:${o.text}`} className="glass-input min-w-0 flex-1" defaultValue={o.text} maxLength={120} aria-label={`Option ${i + 1}`}
                onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); }}
                onBlur={(e) => e.target.value !== o.text && setOptions(d.options.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)))} />
              <GButton label={`Remove option ${i + 1}`} className="size-8 hover:!text-danger" disabled={d.options.length <= 2}
                onClick={() => setOptions(d.options.filter((x) => x.id !== o.id))}><Trash2 size={14} /></GButton>
            </div>
          ))}
          <button type="button" disabled={d.options.length >= 12} onClick={() => setOptions([...d.options, { id: genId(), text: `Option ${d.options.length + 1}` }])}
            className="glass-btn h-8 justify-start bg-white/[0.04] px-3 text-xs">
            <Plus size={14} /> Add option
          </button>
        </div>
        <Toggle label="Allow multiple choices" checked={d.multiple} onChange={(multiple) => patch([el.id], { multiple })} />
        <Toggle label="Close voting" checked={!!d.closed} onChange={(closed) => patch([el.id], { closed })} />
        <p className="text-[11px] text-white/45">{el.poll?.total ?? 0} voted so far. Votes are kept per person.</p>
      </div>
    </Section>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className="flex items-center justify-between text-left text-[13px] text-white/85">
      {label}
      <span className={cx("relative h-[22px] w-[38px] rounded-full transition-colors", checked ? "bg-success" : "bg-white/15")}>
        <span className={cx("absolute top-[2px] size-[18px] rounded-full bg-white shadow transition-[left]", checked ? "left-[18px]" : "left-[2px]")} />
      </span>
    </button>
  );
}

/* ---- comments list ------------------------------------------------------------------------ */

function CommentList() {
  const { store, focusOn, setOpenCommentId, setSelection } = useWB();
  const [showResolved, setShowResolved] = useState(false);
  const comments = store.list().filter((el): el is CommentEl => el.kind === "comment" && !!el.data.text);
  const shown = comments.filter((c) => showResolved || !c.data.resolved);
  return (
    <Section title={`Comments · ${comments.filter((c) => !c.data.resolved).length} open`} collapsible
      action={<button type="button" className="text-[11px] text-white/50 hover:text-white" onClick={() => setShowResolved(!showResolved)}>{showResolved ? "Hide resolved" : "Show resolved"}</button>}>
      {shown.length === 0 ? (
        <p className="text-xs text-white/45">No comments yet. Add one from Insert, then click it to reply.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {shown.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => { focusOn(c.id); setSelection([c.id]); setOpenCommentId(c.id); }}
                className={cx("glass-btn w-full flex-col items-start gap-0.5 px-2.5 py-2 text-left", c.data.resolved && "opacity-50")}>
                <span className="flex w-full items-center gap-2 text-[12px] font-semibold text-white">
                  {c.author}
                  {!!c.data.replies?.length && <span className="ml-auto text-[11px] font-normal text-white/45">{c.data.replies.length} repl{c.data.replies.length === 1 ? "y" : "ies"}</span>}
                </span>
                <span className="line-clamp-2 text-[12px] font-normal text-white/70">{c.data.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
