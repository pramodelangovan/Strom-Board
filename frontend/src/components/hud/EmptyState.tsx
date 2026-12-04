import type { ReactNode } from "react";

/** design.md §7 empty state: dashed box, line icon, tracked label, one sentence, one action. */
export function EmptyState({ icon, label, text, action }: { icon: ReactNode; label: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 border border-dashed border-line bg-black/20 px-6 py-20 text-center">
      <div className="flex size-14 items-center justify-center border border-primary/40 text-primary shadow-[0_0_14px_var(--primary-glow)]">
        {icon}
      </div>
      <h2 className="text-xs font-medium uppercase tracking-[0.2em] text-active">{label}</h2>
      <p className="max-w-[52ch] text-sm text-muted">{text}</p>
      {action}
    </div>
  );
}
