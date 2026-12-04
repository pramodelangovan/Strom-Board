import DOMPurify from "dompurify";
import renderMathInElement from "katex/contrib/auto-render";
import "katex/dist/katex.min.css";
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";

/**
 * Board text is HTML written by other people, so it is always sanitised before it touches
 * the DOM: basic inline formatting only, no styles, links, images or event handlers.
 */
const PURIFY = {
  ALLOWED_TAGS: ["b", "strong", "i", "em", "u", "s", "strike", "del", "span", "div", "p", "br", "ul", "ol", "li", "font", "sub", "sup", "code"],
  ALLOWED_ATTR: ["color", "face"],
};

export const sanitize = (html: string) => DOMPurify.sanitize(html ?? "", PURIFY) as string;

export const MATH_DELIMITERS = [
  { left: "$$", right: "$$", display: true },
  { left: "\\[", right: "\\]", display: true },
  { left: "$", right: "$", display: false },
  { left: "\\(", right: "\\)", display: false },
];

export function renderMath(el: HTMLElement) {
  renderMathInElement(el, { delimiters: MATH_DELIMITERS, throwOnError: false, trust: false, strict: "ignore" });
}

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Plain text (e.g. a formula) as safe HTML. */
export const textToHtml = (s: string) => escapeHtml(s).replace(/\n/g, "<br>");

interface Props {
  html: string;
  editing: boolean;
  style?: CSSProperties;
  className?: string;
  placeholder?: string;
  onCommit: (html: string) => void;
}

/** Shows formatted text with formulas; becomes a contentEditable while editing. */
export function RichText({ html, editing, style, className, placeholder, onCommit }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const committed = useRef(false);
  const wasEditing = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // while editing, never replace what the person is typing with an incoming copy
    if (editing && wasEditing.current) return;
    wasEditing.current = editing;
    el.innerHTML = sanitize(html);
    if (!editing) renderMath(el);
  }, [html, editing]);

  useEffect(() => {
    const el = ref.current;
    if (!editing || !el) return;
    committed.current = false;
    el.focus();
    document.execCommand("styleWithCSS", false, "false");
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, [editing]);

  const commit = () => {
    if (committed.current || !ref.current) return;
    committed.current = true;
    const next = sanitize(ref.current.innerHTML);
    onCommit(next === "<br>" ? "" : next);
  };

  const empty = !html && !editing;
  return (
    <div
      ref={ref}
      className={className}
      style={{ ...style, outline: "none", whiteSpace: "pre-wrap", overflowWrap: "anywhere", cursor: editing ? "text" : undefined }}
      contentEditable={editing}
      suppressContentEditableWarning
      data-placeholder={empty ? placeholder : undefined}
      onBlur={editing ? commit : undefined}
      onKeyDown={(e) => {
        if (e.key === "Escape") (e.currentTarget as HTMLDivElement).blur();
        e.stopPropagation();
      }}
      onPaste={(e) => {
        // paste as plain text so foreign styles and images never get in
        e.preventDefault();
        document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
      }}
    />
  );
}
