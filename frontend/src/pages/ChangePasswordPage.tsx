import { ShieldAlert } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { HudAlert, HudButton, HudInput } from "../components/hud";
import { api, ApiError } from "../lib/api";

/** Shared form used by the forced-change screen and the profile page. */
export function ChangePasswordForm({ onDone, compact = false }: { onDone?: () => void; compact?: boolean }) {
  const { refresh } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const mismatch = confirm.length > 0 && next !== confirm;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (mismatch) return;
    setError(null);
    setSuccess(false);
    setBusy(true);
    try {
      await api("/auth/change-password", {
        method: "POST",
        body: { old_password: current, new_password: next, revoke_other_tokens: true },
      });
      setCurrent("");
      setNext("");
      setConfirm("");
      setSuccess(true);
      await refresh();
      onDone?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not change the password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      {error && <HudAlert type="danger">{error}</HudAlert>}
      {success && <HudAlert type="success">Password changed. Other sign-in sessions were signed out.</HudAlert>}
      <div className={compact ? "grid gap-5 md:grid-cols-3" : "flex flex-col gap-5"}>
        <HudInput
          label="Current password"
          type="password"
          autoComplete="current-password"
          required
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
        <HudInput
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          hint="At least 8 characters; not too common or similar to your name."
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
        <HudInput
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          required
          error={mismatch ? "Passwords don't match." : undefined}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </div>
      <div className="flex justify-end">
        <HudButton type="submit" variant="primary" loading={busy} disabled={!current || !next || !confirm || mismatch}>
          Update password
        </HudButton>
      </div>
    </form>
  );
}

export function ChangePasswordPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Change password · Boards";
  }, []);

  return (
    <div className="hud-grid-bg flex min-h-full items-center justify-center px-6 py-12">
      <div className="hud-card w-full max-w-[440px] p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center border border-warning/60 text-warning shadow-[0_0_12px_var(--warning-glow)]">
            <ShieldAlert size={18} strokeWidth={1.5} />
          </span>
          <div>
            <span className="hud-label text-warning">Action required</span>
            <h1 className="text-lg font-semibold tracking-wide text-active">Set a new password</h1>
          </div>
        </div>
        <p className="mb-6 text-sm text-muted">
          {user?.username ? <span className="font-mono text-body">{user.username}</span> : "Your account"} must change its
          password before continuing.
        </p>
        <ChangePasswordForm onDone={() => navigate("/", { replace: true })} />
        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate("/login");
          }}
          className="mt-6 w-full border-t border-line pt-4 text-[11px] uppercase tracking-[0.2em] text-muted hover:text-active"
        >
          Sign out instead
        </button>
      </div>
    </div>
  );
}
