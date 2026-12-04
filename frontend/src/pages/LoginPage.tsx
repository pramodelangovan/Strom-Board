import { ArrowRight, KeyRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { BootScreen } from "../auth/RequireAuth";
import { useAuth } from "../auth/AuthContext";
import { HudAlert, HudButton, HudDimensionLine, HudInput, HudStatusBadge } from "../components/hud";
import { ApiError } from "../lib/api";

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = "Sign in · Boards";
  }, []);

  if (loading) return <BootScreen />;
  if (user) return <Navigate to={user.must_change_password ? "/change-password" : from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const u = await login(username.trim(), password);
      navigate(u.must_change_password ? "/change-password" : from, { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 429
          ? "Too many attempts. Wait a minute and try again."
          : err instanceof Error
            ? err.message
            : "Sign-in failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hud-grid-bg grid min-h-full lg:grid-cols-[minmax(0,1.15fr)_minmax(420px,0.85fr)]">
      {/* Left: brand / telemetry panel */}
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-line p-12 lg:flex">
        <div className="flex items-center gap-3">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
            <rect x="3.5" y="3.5" width="25" height="25" fill="none" stroke="var(--primary)" strokeWidth="1.5" />
            <rect x="9" y="9" width="6" height="14" fill="none" stroke="var(--primary)" strokeWidth="1.5" />
            <rect x="17" y="9" width="6" height="8" fill="none" stroke="var(--primary)" strokeWidth="1.5" />
          </svg>
          <span className="text-xs font-semibold uppercase tracking-[0.28em] text-active">Strom Board</span>
        </div>

        <div className="max-w-xl">
          <span className="hud-label text-primary">Workspace console</span>
          <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-wide text-active">
            Boards
          </h1>
          <p className="mt-4 max-w-[56ch] text-sm leading-relaxed text-muted">
            Plan, track and review work across every board in one technical overview. Sign in with the account your
            administrator created for you.
          </p>
          <div className="mt-10 max-w-md">
            <HudDimensionLine label="Secure session" />
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <HudStatusBadge type="info">Token auth</HudStatusBadge>
            <HudStatusBadge type="success">Encrypted keys</HudStatusBadge>
            <HudStatusBadge type="muted">Audit logged</HudStatusBadge>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
          <span className="size-1.5 rounded-full border border-current" />
          <span className="size-1.5 rounded-full border border-current" />
          <span className="size-1.5 rounded-full border border-primary" />
          <span className="ml-2">Strom Board · v0.1</span>
        </div>
      </section>

      {/* Right: form */}
      <section className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="hud-card w-full max-w-[400px] p-8" noValidate>
          <div className="mb-8 flex items-center gap-3">
            <span className="flex size-10 items-center justify-center border border-primary/50 text-primary shadow-[0_0_12px_var(--primary-glow)]">
              <KeyRound size={18} strokeWidth={1.5} />
            </span>
            <div>
              <span className="hud-label">Authentication</span>
              <h2 className="text-lg font-semibold tracking-wide text-active">Sign in</h2>
            </div>
          </div>

          <div className="flex flex-col gap-5">
            {error && <HudAlert type="danger">{error}</HudAlert>}
            <HudInput
              label="Username"
              name="username"
              autoComplete="username"
              autoFocus
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <HudInput
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <HudButton
              type="submit"
              variant="primary"
              loading={busy}
              disabled={!username || !password}
              className="mt-2 w-full"
              icon={<ArrowRight size={16} strokeWidth={1.5} />}
            >
              Sign in
            </HudButton>
          </div>

          <div className="mt-8 flex flex-col gap-3 border-t border-line pt-5">
            <Link to="/join" className="flex items-center justify-between border border-line px-4 py-3 text-sm text-body hover:border-primary/60 hover:text-primary">
              <span>
                <span className="block text-[11px] uppercase tracking-[0.2em]">Have a board ID?</span>
                <span className="text-xs text-muted">Join a board with its ID and passkey</span>
              </span>
              <ArrowRight size={16} strokeWidth={1.5} />
            </Link>
            <p className="text-xs text-muted">Forgot your password? Ask an administrator to reset it.</p>
          </div>
        </form>
      </section>
    </div>
  );
}
