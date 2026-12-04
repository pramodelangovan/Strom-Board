import type { ReactNode } from "react";
import { cx } from "./cx";

interface Props {
  title?: string;
  description?: string;
  actions?: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

/** design.md Prompt 3 <HudCard>: translucent, 1px border, sharp corners, corner tick, tracked header. */
export function HudCard({ title, description, actions, footer, className, bodyClassName, children }: Props) {
  return (
    <section className={cx("hud-card flex flex-col", className)}>
      {(title || actions) && (
        <header className="flex min-h-12 items-center justify-between gap-4 border-b border-line px-5 py-3">
          <div className="min-w-0">
            {title && <h2 className="text-xs font-medium uppercase tracking-[0.2em] text-active">{title}</h2>}
            {description && <p className="mt-1 text-xs text-muted">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cx("flex-1 p-5", bodyClassName)}>{children}</div>
      {footer && <footer className="flex items-center justify-end gap-3 border-t border-line px-5 py-3">{footer}</footer>}
    </section>
  );
}
