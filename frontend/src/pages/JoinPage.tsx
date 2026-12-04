import { ArrowLeft, ArrowRight, DoorOpen, Ghost, UserRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { BoardCodeInput, HudAlert, HudButton, HudDimensionLine, HudInput } from "../components/hud";
import { api, ApiError, formatBoardCode, guestStore, isCompleteBoardCode, type Board, type JoinCheck, type JoinResult } from "../lib/api";

/** Public page: board ID + passkey, then name & email or anonymous (if allowed). */
export function JoinPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [code, setCode] = useState(formatBoardCode(params.get("code") ?? ""));
  const [passkey, setPasskey] = useState("");
  const [check, setCheck] = useState<JoinCheck | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"check" | "join" | "anon" | null>(null);
  const signedIn = !!user && !user.must_change_password;

  useEffect(() => {
    document.title = "Join a board · Boards";
  }, []);

  async function verify(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("check");
    try {
      if (signedIn) {
        const board = await api<Board>("/boards/join/member", { method: "POST", body: { code, passkey } });
        navigate(`/b/${board.id}`);
        return;
      }
      setCheck(await api<JoinCheck>("/boards/join/check", { method: "POST", body: { code, passkey }, auth: false }));
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429 ? "Too many attempts. Wait a minute and try again." : err instanceof Error ? err.message : "Could not verify.");
    } finally {
      setBusy(null);
    }
  }

  async function join(anonymous: boolean) {
    setError(null);
    setErrors({});
    setBusy(anonymous ? "anon" : "join");
    try {
      const res = await api<JoinResult>("/boards/join", {
        method: "POST",
        auth: false,
        body: anonymous ? { code, passkey, anonymous: true } : { code, passkey, name, email },
      });
      guestStore.set(res.board_id, res.token, res.expires_at);
      navigate(`/b/${res.board_id}`);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields).length) setErrors(err.fields);
      else setError(err instanceof Error ? err.message : "Could not join.");
      setBusy(null);
    }
  }

  return (
    <div className="hud-grid-bg flex min-h-full items-center justify-center px-6 py-12">
      <div className="w-full max-w-[460px]">
        <div className="mb-6 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-[0.28em] text-active">Strom Board</span>
          <Link to={signedIn ? "/" : "/login"} className="text-[11px] uppercase tracking-[0.2em] text-muted hover:text-active">
            {signedIn ? "My boards" : "Sign in instead"}
          </Link>
        </div>

        <div className="hud-card p-8">
          <div className="mb-6 flex items-center gap-3">
            <span className="flex size-10 items-center justify-center border border-primary/50 text-primary shadow-[0_0_12px_var(--primary-glow)]">
              <DoorOpen size={18} strokeWidth={1.5} />
            </span>
            <div className="min-w-0">
              <span className="hud-label">{check ? "Step 2 of 2 · Who's joining" : signedIn ? `Joining as ${user!.username}` : "Step 1 of 2 · Board access"}</span>
              <h1 className="truncate text-lg font-semibold tracking-wide text-active">{check ? check.name : "Join a board"}</h1>
            </div>
          </div>

          {error && <HudAlert type="danger" className="mb-5">{error}</HudAlert>}

          {!check ? (
            <form onSubmit={verify} className="flex flex-col gap-5" noValidate>
              <BoardCodeInput value={code} onChange={setCode} autoFocus />
              <HudInput label="Passkey" autoComplete="off" value={passkey} onChange={(e) => setPasskey(e.target.value)} className="[&_input]:font-mono [&_input]:uppercase" />
              <HudButton type="submit" variant="primary" className="mt-1 w-full" loading={busy === "check"}
                disabled={!isCompleteBoardCode(code) || passkey.trim().length < 4} icon={<ArrowRight size={16} strokeWidth={1.5} />}>
                {signedIn ? "Join board" : "Continue"}
              </HudButton>
            </form>
          ) : (
            <div className="flex flex-col gap-5">
              <HudDimensionLine label={code} />
              <form onSubmit={(e) => { e.preventDefault(); join(false); }} className="flex flex-col gap-5" noValidate>
                <HudInput label="Your name" autoComplete="name" autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} error={errors.name?.[0]} />
                <HudInput label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email?.[0]} />
                <HudButton type="submit" variant="primary" className="w-full" loading={busy === "join"} disabled={!name.trim() || !email.trim()}
                  icon={<UserRound size={16} strokeWidth={1.5} />}>Enter board</HudButton>
              </form>
              {check.allow_anonymous && (
                <>
                  <div className="flex items-center gap-3"><span className="h-px flex-1 bg-line" /><span className="hud-label">or</span><span className="h-px flex-1 bg-line" /></div>
                  <HudButton type="button" className="w-full" loading={busy === "anon"} onClick={() => join(true)} icon={<Ghost size={16} strokeWidth={1.5} />}>
                    Join anonymously
                  </HudButton>
                </>
              )}
              <button type="button" onClick={() => { setCheck(null); setError(null); }}
                className="flex items-center justify-center gap-2 text-[11px] uppercase tracking-[0.2em] text-muted hover:text-active">
                <ArrowLeft size={14} strokeWidth={1.5} /> Different board
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
