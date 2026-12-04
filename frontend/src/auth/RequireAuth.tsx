import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useAuth } from "./AuthContext";

export function BootScreen() {
  return (
    <div className="hud-grid-bg flex h-full items-center justify-center">
      <span className="hud-label text-primary hud-glow-text">Initialising…</span>
    </div>
  );
}

/** Gate for authenticated routes; also enforces the forced password change. */
export function RequireAuth({ children, allowPasswordChange = false }: { children: ReactNode; allowPasswordChange?: boolean }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <BootScreen />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.must_change_password && !allowPasswordChange) return <Navigate to="/change-password" replace />;
  return <>{children}</>;
}
