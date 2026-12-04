import { Check, Copy, KeyRound, LogOut, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../components/layout/PageHeader";
import { HudAlert, HudButton, HudCard, HudInput, HudMetric, HudStatusBadge } from "../components/hud";
import { api, ApiError, formatDate, type ApiToken, type ApiTokenCreated, type User } from "../lib/api";
import { ChangePasswordForm } from "./ChangePasswordPage";

function DetailsForm({ user }: { user: User }) {
  const { setUser } = useAuth();
  const [form, setForm] = useState({ first_name: user.first_name, last_name: user.last_name, email: user.email });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const dirty =
    form.first_name !== user.first_name || form.last_name !== user.last_name || form.email !== user.email;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setStatus("saving");
    setErrors({});
    setError(null);
    try {
      const updated = await api<User>("/auth/me", { method: "PATCH", body: form });
      setUser(updated);
      setStatus("saved");
    } catch (err) {
      setStatus("idle");
      if (err instanceof ApiError) {
        setErrors(err.fields);
        if (!Object.keys(err.fields).length) setError(err.message);
      } else setError("Could not save your details.");
    }
  }

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setStatus("idle");
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      {error && <HudAlert type="danger">{error}</HudAlert>}
      <div className="grid gap-5 md:grid-cols-2">
        <HudInput label="First name" autoComplete="given-name" value={form.first_name} onChange={set("first_name")} error={errors.first_name?.[0]} />
        <HudInput label="Last name" autoComplete="family-name" value={form.last_name} onChange={set("last_name")} error={errors.last_name?.[0]} />
        <HudInput label="Email" type="email" autoComplete="email" value={form.email} onChange={set("email")} error={errors.email?.[0]} />
        <HudInput label="Username" value={user.username} readOnly hint="Only an administrator can change it." />
      </div>
      <div className="flex items-center justify-end gap-4">
        {status === "saved" && (
          <span className="flex items-center gap-1.5 text-xs text-success">
            <Check size={14} strokeWidth={1.5} /> Saved
          </span>
        )}
        <HudButton type="submit" variant="primary" loading={status === "saving"} disabled={!dirty}>
          Save details
        </HudButton>
      </div>
    </form>
  );
}

function KeyReveal({ token, onClose }: { token: ApiTokenCreated; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mb-5 border border-primary/50 bg-primary/[0.06] p-4 shadow-[0_0_14px_var(--primary-glow)]">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="hud-label text-primary">New key · {token.name}</span>
        <button type="button" onClick={onClose} className="text-[10px] uppercase tracking-[0.2em] text-muted hover:text-active">
          Dismiss
        </button>
      </div>
      <div className="flex gap-2">
        <input readOnly value={token.token} onFocus={(e) => e.target.select()} aria-label="API key"
          className="h-9 min-w-0 flex-1 border border-line bg-black/50 px-3 font-mono text-sm text-active outline-none" />
        <HudButton
          type="button"
          icon={copied ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
          onClick={() => navigator.clipboard.writeText(token.token).then(() => setCopied(true))}
        >
          {copied ? "Copied" : "Copy"}
        </HudButton>
      </div>
      <p className="mt-2 text-xs text-muted">
        Copy it now. Use it as <code className="font-mono text-body">Authorization: Bearer &lt;key&gt;</code>.
      </p>
    </div>
  );
}

function TokensCard({ onCount }: { onCount: (n: number) => void }) {
  const [tokens, setTokens] = useState<ApiToken[] | null>(null);
  const [name, setName] = useState("");
  const [days, setDays] = useState("");
  const [created, setCreated] = useState<ApiTokenCreated | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const list = await api<ApiToken[]>("/auth/tokens?kind=api");
    setTokens(list);
    onCount(list.length);
  }, [onCount]);

  useEffect(() => {
    load().catch((e) => setError(e instanceof Error ? e.message : "Could not load tokens."));
  }, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const body: Record<string, unknown> = { name: name.trim() || "api" };
      if (days) body.expires_in_days = Number(days);
      setCreated(await api<ApiTokenCreated>("/auth/tokens", { method: "POST", body }));
      setName("");
      setDays("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the token.");
    } finally {
      setBusy(false);
    }
  }

  async function regenerate(t: ApiToken) {
    if (!confirm(`Regenerate "${t.name}"? The current key stops working immediately.`)) return;
    try {
      setCreated(await api<ApiTokenCreated>(`/auth/tokens/${t.id}/regenerate`, { method: "POST" }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not regenerate the token.");
    }
  }

  async function revoke(t: ApiToken) {
    if (!confirm(`Revoke "${t.name}"? Anything using it will lose access.`)) return;
    try {
      await api(`/auth/tokens/${t.id}`, { method: "DELETE" });
      if (created?.id === t.id) setCreated(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke the token.");
    }
  }

  const expired = (t: ApiToken) => t.expires_at !== null && new Date(t.expires_at) < new Date();

  return (
    <HudCard title="API tokens" description="Long-lived keys for scripts and integrations. Keys act as you." bodyClassName="p-0">
      <div className="p-5 pb-0">
        {created && <KeyReveal token={created} onClose={() => setCreated(null)} />}
        {error && <HudAlert type="danger" className="mb-5">{error}</HudAlert>}
        <form onSubmit={create} className="mb-5 grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_160px_auto]">
          <HudInput label="Token name" placeholder="e.g. ci-pipeline" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
          <HudInput label="Expires in (days)" type="number" min={1} placeholder="Never" value={days} onChange={(e) => setDays(e.target.value)} />
          <HudButton type="submit" variant="primary" loading={busy} icon={<Plus size={16} strokeWidth={1.5} />}>
            Create token
          </HudButton>
        </form>
      </div>
      <div className="overflow-x-auto border-t border-line">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="h-10 border-b border-line bg-white/[0.02]">
              {["Name", "Key", "Status", "Created", "Expires", "Last used", ""].map((h) => (
                <th key={h} scope="col" className="hud-label px-5 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tokens === null ? (
              <tr><td colSpan={7} className="h-16 px-5 text-muted">Loading…</td></tr>
            ) : tokens.length === 0 ? (
              <tr><td colSpan={7} className="h-16 px-5 text-muted">No API tokens yet.</td></tr>
            ) : (
              tokens.map((t) => (
                <tr key={t.id} className="h-10 border-b border-line/60 last:border-0 hover:bg-white/[0.02]">
                  <td className="px-5 text-active">{t.name}</td>
                  <td className="px-5 font-mono text-xs text-body">{t.prefix}…</td>
                  <td className="px-5">
                    {expired(t) ? <HudStatusBadge type="danger">Expired</HudStatusBadge> : <HudStatusBadge type="success">Active</HudStatusBadge>}
                  </td>
                  <td className="px-5 font-mono text-xs">{formatDate(t.created_at, false)}</td>
                  <td className="px-5 font-mono text-xs">{t.expires_at ? formatDate(t.expires_at, false) : "Never"}</td>
                  <td className="px-5 font-mono text-xs">{formatDate(t.last_used_at)}</td>
                  <td className="px-5">
                    <div className="flex justify-end gap-1">
                      <HudButton size="sm" variant="ghost" aria-label={`Regenerate ${t.name}`} title="Regenerate key" onClick={() => regenerate(t)} icon={<RefreshCw size={14} strokeWidth={1.5} />} />
                      <HudButton size="sm" variant="ghost" aria-label={`Revoke ${t.name}`} title="Revoke" onClick={() => revoke(t)} className="hover:text-danger" icon={<Trash2 size={14} strokeWidth={1.5} />} />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </HudCard>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line/60 py-2.5 last:border-0">
      <dt className="hud-label">{label}</dt>
      <dd className="truncate text-right font-mono text-xs text-active">{children}</dd>
    </div>
  );
}

export function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tokenCount, setTokenCount] = useState<number | null>(null);
  if (!user) return null;

  const role = user.is_superuser ? "Superuser" : user.is_staff ? "Staff" : "Member";
  const fullName = [user.first_name, user.last_name].filter(Boolean).join(" ");

  return (
    <>
      <PageHeader
        label="Account"
        title="Profile"
        description="Your personal details, password and API access."
        actions={
          <HudButton
            variant="danger"
            icon={<LogOut size={16} strokeWidth={1.5} />}
            onClick={async () => {
              await logout();
              navigate("/login");
            }}
          >
            Log out
          </HudButton>
        }
      />

      <div className="grid grid-cols-2 gap-6 xl:grid-cols-4">
        <HudMetric label="User" value={user.username} variant="primary" sub={fullName || "No name set"} />
        <HudMetric label="Role" value={role} sub={user.is_active ? "Account active" : "Account inactive"} />
        <HudMetric label="Groups" value={user.groups.length} sub={user.groups.map((g) => g.name).join(", ") || "None"} />
        <HudMetric label="API tokens" value={tokenCount ?? "—"} variant={tokenCount ? "success" : "neutral"} sub="Active keys" />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="flex flex-col gap-6 xl:col-span-8">
          <HudCard title="Personal details" description="Shown to other members of your workspace.">
            <DetailsForm user={user} />
          </HudCard>
          <HudCard title="Password" description="Changing it signs out your other browser sessions. API tokens keep working.">
            <ChangePasswordForm compact />
          </HudCard>
        </div>

        <div className="flex flex-col gap-6 xl:col-span-4">
          <HudCard title="Account">
            <dl>
              <Row label="Status">
                {user.is_active ? <HudStatusBadge type="success">Active</HudStatusBadge> : <HudStatusBadge type="danger">Inactive</HudStatusBadge>}
              </Row>
              <Row label="Role">{role}</Row>
              <Row label="Member since">{formatDate(user.date_joined, false)}</Row>
              <Row label="Last sign-in">{formatDate(user.last_login)}</Row>
              <Row label="Password set">{formatDate(user.password_changed_at)}</Row>
              <Row label="User ID">#{user.id}</Row>
            </dl>
          </HudCard>
          <HudCard title="Groups" description="Groups decide what you can access.">
            {user.groups.length ? (
              <ul className="flex flex-wrap gap-2">
                {user.groups.map((g) => (
                  <li key={g.id}><HudStatusBadge type="info">{g.name}</HudStatusBadge></li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">You aren't in any groups yet. An administrator can add you.</p>
            )}
          </HudCard>
        </div>

        <div className="xl:col-span-12">
          <TokensCard onCount={setTokenCount} />
        </div>
      </div>

      <p className="mt-8 flex items-center gap-2 text-xs text-muted">
        <KeyRound size={14} strokeWidth={1.5} /> Keys created here can also be viewed and managed by administrators.
      </p>
    </>
  );
}
