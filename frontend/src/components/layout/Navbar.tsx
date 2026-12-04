import { LogOut, Menu, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../auth/AuthContext";
import { api } from "../../lib/api";
import { HudStatusBadge } from "../hud";
import { titleFor } from "./nav";

function initials(first: string, last: string, username: string) {
  const s = `${first?.[0] ?? ""}${last?.[0] ?? ""}`.trim();
  return (s || username.slice(0, 2)).toUpperCase();
}

function useApiStatus() {
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    const check = () =>
      api("/health", { auth: false })
        .then(() => alive && setOnline(true))
        .catch(() => alive && setOnline(false));
    check();
    const id = window.setInterval(check, 30_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  return online;
}

export function Navbar({ onMenu }: { onMenu: () => void }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const online = useApiStatus();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (!user) return null;
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || user.username;

  return (
    <header className="fixed inset-x-0 top-0 z-40 flex h-[var(--navbar-h)] items-center border-b border-line bg-[#07090e]/85 backdrop-blur-md">
      <button
        type="button"
        onClick={onMenu}
        aria-label="Open navigation"
        className="flex h-full w-14 items-center justify-center text-body hover:text-active md:hidden"
      >
        <Menu size={20} strokeWidth={1.5} />
      </button>

      <Link to="/" className="flex h-full items-center gap-3 px-5 md:w-[var(--sidebar-w)] md:border-r md:border-line">
        <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden>
          <rect x="3.5" y="3.5" width="25" height="25" fill="none" stroke="var(--primary)" strokeWidth="1.5" />
          <rect x="9" y="9" width="6" height="14" fill="none" stroke="var(--primary)" strokeWidth="1.5" />
          <rect x="17" y="9" width="6" height="8" fill="none" stroke="var(--primary)" strokeWidth="1.5" />
        </svg>
        <span className="text-xs font-semibold uppercase tracking-[0.28em] text-active">Strom Board</span>
      </Link>

      <div className="hidden min-w-0 flex-1 items-center gap-3 px-6 sm:flex">
        <span className="text-[10px] uppercase tracking-[0.24em] text-muted">/</span>
        <span className="truncate text-xs font-medium uppercase tracking-[0.2em] text-body">{titleFor(pathname)}</span>
      </div>

      <div className="ml-auto flex items-center gap-4 pr-4 md:pr-6">
        <span className="hidden sm:inline-flex">
          {online === null ? (
            <HudStatusBadge type="muted">API …</HudStatusBadge>
          ) : online ? (
            <HudStatusBadge type="success">API online</HudStatusBadge>
          ) : (
            <HudStatusBadge type="danger">API offline</HudStatusBadge>
          )}
        </span>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label="Account menu"
            className="flex items-center gap-3 border border-transparent py-1 pl-1 pr-2 hover:border-line"
          >
            <span className="flex size-8 items-center justify-center border border-primary/60 font-mono text-xs font-bold text-primary">
              {initials(user.first_name, user.last_name, user.username)}
            </span>
            <span className="hidden max-w-40 flex-col items-start leading-tight lg:flex">
              <span className="truncate text-xs text-active">{name}</span>
              <span className="text-[10px] uppercase tracking-[0.16em] text-muted">
                {user.is_superuser ? "Superuser" : user.is_staff ? "Staff" : "Member"}
              </span>
            </span>
          </button>

          {open && (
            <div role="menu" className="hud-card absolute right-0 top-[calc(100%+8px)] w-56 bg-[#0b0f17]/95 py-1">
              <div className="border-b border-line px-4 py-3">
                <div className="truncate text-sm text-active">{name}</div>
                <div className="truncate font-mono text-[11px] text-muted">{user.email || user.username}</div>
              </div>
              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate("/profile");
                }}
                className="flex h-9 w-full items-center gap-3 px-4 text-[11px] uppercase tracking-[0.2em] text-body hover:bg-white/[0.04] hover:text-active"
              >
                <UserRound size={16} strokeWidth={1.5} /> Profile
              </button>
              <button
                role="menuitem"
                type="button"
                onClick={async () => {
                  setOpen(false);
                  await logout();
                  navigate("/login");
                }}
                className="flex h-9 w-full items-center gap-3 px-4 text-[11px] uppercase tracking-[0.2em] text-danger hover:bg-danger/10"
              >
                <LogOut size={16} strokeWidth={1.5} /> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
