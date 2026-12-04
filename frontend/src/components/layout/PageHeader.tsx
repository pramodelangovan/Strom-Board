import { useEffect, type ReactNode } from "react";

interface Props {
  label: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}

/** Top of every shell page; also sets the browser title (design.md §9.9). */
export function PageHeader({ label, title, description, actions }: Props) {
  useEffect(() => {
    document.title = title === "Boards" ? "Boards" : `${title} · Boards`;
  }, [title]);

  return (
    <div className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <div className="mb-2 flex items-center gap-2">
          <span className="size-1.5 rounded-full border border-primary" aria-hidden />
          <span className="hud-label text-primary">{label}</span>
        </div>
        <h1 className="text-xl font-semibold tracking-wide text-active">{title}</h1>
        {description && <p className="mt-1.5 max-w-[72ch] text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
    </div>
  );
}
