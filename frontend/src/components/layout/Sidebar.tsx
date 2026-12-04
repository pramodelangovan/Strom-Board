import { ChevronsLeft, ChevronsRight, ExternalLink, ShieldCheck } from "lucide-react";
import { NavLink, useLocation } from "react-router";
import { useAuth } from "../../auth/AuthContext";
import { cx } from "../hud/cx";
import { isItemActive, NAV } from "./nav";

interface Props {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onNavigate: () => void;
}

const itemBase =
  "group relative flex h-9 items-center gap-3 px-5 text-[11px] font-medium uppercase tracking-[0.2em] transition-colors duration-150";

export function Sidebar({ collapsed, onToggle, mobileOpen, onNavigate }: Props) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const narrow = collapsed && !mobileOpen;

  return (
    <aside
      aria-label="Main navigation"
      className={cx(
        "fixed bottom-0 left-0 top-[var(--navbar-h)] z-30 flex flex-col border-r border-line bg-[#090c13]/95 backdrop-blur-md transition-[width,transform] duration-200",
        narrow ? "w-[var(--sidebar-w-collapsed)]" : "w-[var(--sidebar-w)]",
        mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
      )}
    >
      <nav className="flex-1 overflow-y-auto py-5">
        {NAV.map((group) => (
          <div key={group.label} className="mb-6">
            {narrow ? (
              <div className="mx-auto mb-2 h-px w-6 bg-line" />
            ) : (
              <div className="mb-2 flex items-center gap-3 px-5">
                <span className="text-[10px] uppercase tracking-[0.24em] text-muted">{group.label}</span>
                <span className="h-px flex-1 bg-line" />
              </div>
            )}
            <ul>
              {group.items.map((item) => {
                const { to, label, icon: Icon } = item;
                const active = isItemActive(item, pathname);
                return (
                <li key={to}>
                  <NavLink
                    to={to}
                    end
                    title={narrow ? label : undefined}
                    aria-current={active ? "page" : undefined}
                    onClick={onNavigate}
                    className={() =>
                      cx(
                        itemBase,
                        narrow && "justify-center px-0",
                        active
                          ? "bg-primary/[0.08] text-primary [text-shadow:0_0_8px_var(--primary-glow)] before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-primary before:shadow-[0_0_8px_var(--primary-glow)]"
                          : "text-body hover:bg-white/[0.04] hover:text-active",
                      )
                    }
                  >
                    <Icon size={18} strokeWidth={1.5} aria-hidden className="shrink-0" />
                    {!narrow && <span className="truncate">{label}</span>}
                  </NavLink>
                </li>
                );
              })}
            </ul>
          </div>
        ))}

        {user?.is_staff && (
          <div className="mb-6">
            {!narrow && (
              <div className="mb-2 flex items-center gap-3 px-5">
                <span className="text-[10px] uppercase tracking-[0.24em] text-muted">System</span>
                <span className="h-px flex-1 bg-line" />
              </div>
            )}
            <a
              href="/admin/"
              target="_blank"
              rel="noreferrer"
              title={narrow ? "Admin" : undefined}
              className={cx(itemBase, narrow && "justify-center px-0", "text-body hover:bg-white/[0.04] hover:text-active")}
            >
              <ShieldCheck size={18} strokeWidth={1.5} aria-hidden className="shrink-0" />
              {!narrow && (
                <>
                  <span className="flex-1 truncate">Admin</span>
                  <ExternalLink size={14} strokeWidth={1.5} aria-hidden className="text-muted" />
                </>
              )}
            </a>
          </div>
        )}
      </nav>

      <div className="hidden border-t border-line md:block">
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={cx(itemBase, "h-11 w-full text-muted hover:text-active", narrow && "justify-center px-0")}
        >
          {collapsed ? <ChevronsRight size={18} strokeWidth={1.5} /> : <ChevronsLeft size={18} strokeWidth={1.5} />}
          {!narrow && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
}
