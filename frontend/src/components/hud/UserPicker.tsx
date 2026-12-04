import { Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { api, type UserRef } from "../../lib/api";

interface Props {
  label: string;
  selected: UserRef[];
  onChange: (users: UserRef[]) => void;
  /** user ids that can't be picked (e.g. you, existing members) */
  exclude?: number[];
}

/** Search active users and pick several; selections show as removable chips. */
export function UserPicker({ label, selected, onChange, exclude = [] }: Props) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserRef[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const hidden = new Set([...exclude, ...selected.map((u) => u.id)]);
  const options = results.filter((u) => !hidden.has(u.id));

  useEffect(() => {
    const t = window.setTimeout(() => {
      api<UserRef[]>(`/boards/users?limit=20${query ? `&search=${encodeURIComponent(query)}` : ""}`)
        .then(setResults)
        .catch(() => setResults([]));
    }, 200);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const pick = (u: UserRef) => {
    onChange([...selected, u]);
    setQuery("");
    setActive(0);
  };

  return (
    <div className="flex flex-col gap-1.5" ref={box}>
      <label htmlFor={id} className="hud-label">{label}</label>
      <div className="relative">
        <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          autoComplete="off"
          placeholder="Search by name, username or email"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, options.length - 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            if (e.key === "Enter" && open && options[active]) { e.preventDefault(); pick(options[active]); }
            if (e.key === "Escape") setOpen(false);
          }}
          className="h-9 w-full border border-line bg-black/40 pl-9 pr-3 text-sm text-active outline-none placeholder:text-muted/70 hover:border-white/25 focus:border-primary focus:shadow-[0_0_0_1px_var(--primary),0_0_10px_var(--primary-glow)] focus-visible:outline-none"
        />
        {open && (
          <ul id={`${id}-list`} role="listbox" className="hud-card absolute inset-x-0 top-[calc(100%+4px)] z-20 max-h-64 overflow-y-auto bg-[#0b0f17]/95 py-1">
            {options.length === 0 ? (
              <li className="px-4 py-3 text-xs text-muted">No matching users.</li>
            ) : (
              options.map((u, i) => (
                <li
                  key={u.id}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => { e.preventDefault(); pick(u); }}
                  onMouseEnter={() => setActive(i)}
                  className={`flex h-11 cursor-pointer items-center gap-3 px-4 ${i === active ? "bg-primary/[0.08]" : ""}`}
                >
                  <span className="flex size-7 shrink-0 items-center justify-center border border-line font-mono text-[10px] text-primary">
                    {u.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-active">{u.name}</span>
                    <span className="block truncate font-mono text-[11px] text-muted">{u.username}{u.email && ` · ${u.email}`}</span>
                  </span>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      {selected.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-2">
          {selected.map((u) => (
            <li key={u.id} className="inline-flex h-7 items-center gap-2 border border-primary/50 bg-primary/[0.06] pl-2.5 pr-1 text-xs text-active">
              {u.name}
              <button type="button" aria-label={`Remove ${u.name}`} onClick={() => onChange(selected.filter((s) => s.id !== u.id))}
                className="flex size-5 items-center justify-center text-muted hover:text-danger">
                <X size={14} strokeWidth={1.5} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
