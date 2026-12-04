import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { cx } from "../hud/cx";
import { Navbar } from "./Navbar";
import { Sidebar } from "./Sidebar";

const SIDEBAR_KEY = "strom.sidebar";

/** design.md §6: fixed navbar + sidebar, scrollable content area. */
export function AppShell() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "collapsed");
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "expanded"), [collapsed]);
  useEffect(() => setMobileOpen(false), [pathname]);

  return (
    <div className="hud-grid-bg min-h-full">
      <Navbar onMenu={() => setMobileOpen(true)} />
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onNavigate={() => setMobileOpen(false)}
      />
      {mobileOpen && (
        <div className="fixed inset-0 z-20 bg-black/60 md:hidden" onClick={() => setMobileOpen(false)} aria-hidden />
      )}
      <main
        className={cx(
          "pt-[var(--navbar-h)] transition-[padding] duration-200",
          collapsed ? "md:pl-[var(--sidebar-w-collapsed)]" : "md:pl-[var(--sidebar-w)]",
        )}
      >
        <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
