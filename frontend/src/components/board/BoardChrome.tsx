import { ArrowLeft, LogOut, Maximize, Minimize, PanelLeftClose, PanelLeftOpen, Settings2, UserRound } from "lucide-react";
import { Link } from "react-router";
import type { BoardView } from "../../lib/api";
import { CopyField, HudStatusBadge } from "../hud";
import { cx } from "../hud/cx";

const iconBtn =
  "flex size-9 items-center justify-center border border-line bg-[#07090e]/80 text-body backdrop-blur-md transition-[color,border-color,box-shadow] hover:border-primary/60 hover:text-primary hover:shadow-[0_0_10px_var(--primary-glow)]";

interface Props {
  board: BoardView;
  chrome: boolean;
  onToggleChrome: () => void;
  fullscreen: { active: boolean; toggle: () => void; supported: boolean };
  onLeave: () => void;
}

/** Floating controls shown while the navbar/sidebar are hidden. */
export function BoardFloatingControls({ chrome, onToggleChrome, fullscreen }: Pick<Props, "chrome" | "onToggleChrome" | "fullscreen">) {
  if (chrome) return null;
  return (
    <>
      <button type="button" onClick={onToggleChrome} aria-label="Show navigation (M)" title="Show navigation (M)"
        className={cx(iconBtn, "fixed left-4 top-4 z-40 opacity-60 hover:opacity-100 focus-visible:opacity-100")}>
        <PanelLeftOpen size={18} strokeWidth={1.5} />
      </button>
      {fullscreen.supported && (
        <button type="button" onClick={fullscreen.toggle} aria-label={fullscreen.active ? "Exit full screen (F)" : "Full screen (F)"}
          title={fullscreen.active ? "Exit full screen (F)" : "Full screen (F)"}
          className={cx(iconBtn, "fixed right-4 top-4 z-40 opacity-60 hover:opacity-100 focus-visible:opacity-100")}>
          {fullscreen.active ? <Minimize size={18} strokeWidth={1.5} /> : <Maximize size={18} strokeWidth={1.5} />}
        </button>
      )}
    </>
  );
}

export function BoardNavbar({ board, onToggleChrome, fullscreen, onLeave }: Props) {
  const guest = board.viewer.kind === "guest";
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex h-[var(--navbar-h)] items-center gap-4 border-b border-line bg-[#07090e]/90 pr-4 backdrop-blur-md md:pr-6">
      <button type="button" onClick={onToggleChrome} aria-label="Hide navigation (M)" title="Hide navigation (M)"
        className="flex h-full w-14 shrink-0 items-center justify-center border-r border-line text-body hover:text-primary">
        <PanelLeftClose size={18} strokeWidth={1.5} />
      </button>
      <div className="flex min-w-0 items-center gap-3">
        <span className="size-1.5 shrink-0 rounded-full border border-primary" aria-hidden />
        <h1 className="truncate text-sm font-semibold tracking-wide text-active">{board.name}</h1>
        <span className="hidden font-mono text-xs tracking-[0.12em] text-primary sm:inline">{board.code}</span>
      </div>
      <div className="ml-auto flex items-center gap-3">
        <span className="hidden md:inline-flex">
          {guest ? (
            <HudStatusBadge type={board.viewer.is_anonymous ? "muted" : "warning"}>Guest · {board.viewer.name}</HudStatusBadge>
          ) : (
            <HudStatusBadge type="info">{board.viewer.role === "owner" ? "Owner" : "Member"} · {board.viewer.name}</HudStatusBadge>
          )}
        </span>
        {fullscreen.supported && (
          <button type="button" onClick={fullscreen.toggle} aria-label={fullscreen.active ? "Exit full screen (F)" : "Full screen (F)"}
            title={fullscreen.active ? "Exit full screen (F)" : "Full screen (F)"} className={iconBtn}>
            {fullscreen.active ? <Minimize size={16} strokeWidth={1.5} /> : <Maximize size={16} strokeWidth={1.5} />}
          </button>
        )}
        {guest ? (
          <button type="button" onClick={onLeave} className="flex h-9 items-center gap-2 border border-danger/60 px-3 text-[11px] uppercase tracking-[0.16em] text-danger hover:bg-danger/10">
            <LogOut size={16} strokeWidth={1.5} /> Leave
          </button>
        ) : (
          <Link to="/" className="flex h-9 items-center gap-2 border border-line px-3 text-[11px] uppercase tracking-[0.16em] text-body hover:border-white/30 hover:text-active">
            <ArrowLeft size={16} strokeWidth={1.5} /> Boards
          </Link>
        )}
      </div>
    </header>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between py-2">
      <span className="hud-label">{label}</span>
      <span className="font-mono text-sm text-active">{value}</span>
    </div>
  );
}

const linkCls = "flex h-9 items-center gap-3 px-5 text-[11px] font-medium uppercase tracking-[0.2em] text-body hover:bg-white/[0.04] hover:text-active";

export function BoardSidebar({ board, onLeave }: Pick<Props, "board" | "onLeave">) {
  const guest = board.viewer.kind === "guest";
  return (
    <aside aria-label="Board panel"
      className="fixed bottom-0 left-0 top-[var(--navbar-h)] z-30 flex w-[var(--sidebar-w)] flex-col overflow-y-auto border-r border-line bg-[#090c13]/95 backdrop-blur-md">
      <section className="border-b border-line p-5">
        <span className="hud-label">Board</span>
        <p className="mt-2 text-sm text-active">{board.name}</p>
        {board.description && <p className="mt-1.5 text-xs leading-relaxed text-muted">{board.description}</p>}
        <div className="mt-4"><CopyField label="Board ID" value={board.code} /></div>
      </section>
      <section className="border-b border-line px-5 py-3">
        <Stat label="Members" value={board.member_count} />
        <Stat label="Guests" value={board.guest_count} />
        <Stat label="You" value={guest ? (board.viewer.is_anonymous ? "Anonymous" : "Guest") : board.viewer.role === "owner" ? "Owner" : "Member"} />
      </section>
      <nav className="flex-1 py-3">
        {guest ? (
          <button type="button" onClick={onLeave} className={cx(linkCls, "w-full text-danger hover:text-danger")}>
            <LogOut size={18} strokeWidth={1.5} /> Leave board
          </button>
        ) : (
          <>
            <Link to="/" className={linkCls}><ArrowLeft size={18} strokeWidth={1.5} /> All boards</Link>
            <Link to={`/boards/${board.id}/settings`} className={linkCls}>
              <Settings2 size={18} strokeWidth={1.5} /> {board.viewer.role === "owner" ? "Board settings" : "Board info"}
            </Link>
            <Link to="/profile" className={linkCls}><UserRound size={18} strokeWidth={1.5} /> Profile</Link>
          </>
        )}
      </nav>
      <section className="border-t border-line p-5">
        <span className="hud-label">Shortcuts</span>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
          <dt><kbd className="border border-line px-1.5 font-mono text-primary">M</kbd></dt><dd className="text-muted">Show / hide panels</dd>
          <dt><kbd className="border border-line px-1.5 font-mono text-primary">F</kbd></dt><dd className="text-muted">Full screen</dd>
          <dt><kbd className="border border-line px-1.5 font-mono text-primary">Esc</kbd></dt><dd className="text-muted">Exit full screen</dd>
        </dl>
      </section>
    </aside>
  );
}
