import { ArrowRight, LogOut, RefreshCw, Trash2, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../components/layout/PageHeader";
import {
  CopyField, HudAlert, HudButton, HudCard, HudInput, HudStatusBadge, HudSwitch, HudTextarea, UserPicker,
} from "../components/hud";
import { api, formatDate, type BoardDetail, type BoardGuest, type UserRef } from "../lib/api";

function DetailsCard({ board, onSaved }: { board: BoardDetail; onSaved: (b: BoardDetail) => void }) {
  const [name, setName] = useState(board.name);
  const [description, setDescription] = useState(board.description);
  const [allowCode, setAllowCode] = useState(board.allow_code_login);
  const [allowAnon, setAllowAnon] = useState(board.allow_anonymous);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "success" | "danger"; text: string } | null>(null);
  const dirty = name !== board.name || description !== board.description || allowCode !== board.allow_code_login || allowAnon !== board.allow_anonymous;

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      onSaved(await api<BoardDetail>(`/boards/${board.id}`, {
        method: "PATCH",
        body: { name, description, allow_code_login: allowCode, allow_anonymous: allowCode && allowAnon },
      }));
      setMsg({ type: "success", text: "Saved." });
    } catch (err) {
      setMsg({ type: "danger", text: err instanceof Error ? err.message : "Could not save." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <HudCard title="Board">
      <form onSubmit={save} className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <HudInput label="Board name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
          <HudTextarea label="Description" rows={4} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="flex flex-col gap-4">
          <span className="hud-label">Access</span>
          <HudSwitch label="Board ID + passkey login" description="Turning this off signs out every guest immediately." checked={allowCode} onChange={setAllowCode} />
          <HudSwitch label="Allow anonymous guests" description="Turning this off signs out anonymous guests immediately." checked={allowCode && allowAnon} onChange={setAllowAnon} disabled={!allowCode} />
        </div>
        <div className="flex items-center justify-end gap-4 border-t border-line pt-4 lg:col-span-2">
          {msg && <span className={msg.type === "success" ? "text-xs text-success" : "text-xs text-danger"}>{msg.text}</span>}
          <HudButton type="submit" variant="primary" loading={busy} disabled={!dirty || !name.trim()}>Save changes</HudButton>
        </div>
      </form>
    </HudCard>
  );
}

function CredentialsCard({ board, onChanged }: { board: BoardDetail; onChanged: (passkey: string) => void }) {
  const [custom, setCustom] = useState("");
  const [revoke, setRevoke] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(generate: boolean) {
    if (!confirm(generate ? "Generate a new passkey? The current one stops working." : "Set this passkey? The current one stops working.")) return;
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, unknown> = { revoke_guests: revoke };
      if (!generate) body.passkey = custom.trim();
      const res = await api<{ passkey: string }>(`/boards/${board.id}/passkey`, { method: "POST", body });
      setCustom("");
      onChanged(res.passkey);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change the passkey.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <HudCard title="Board ID & passkey" description="Share these with people who should join without an account.">
      <div className="flex flex-col gap-5">
        <CopyField label="Board ID" value={board.code} />
        <CopyField label="Passkey" value={board.passkey ?? "Unavailable: set a new one"} secret={!!board.passkey} />
        {error && <HudAlert type="danger">{error}</HudAlert>}
        <div className="flex flex-col gap-4 border-t border-line pt-5">
          <HudInput label="New passkey" placeholder="Type one, or generate" autoComplete="off" maxLength={32} value={custom}
            onChange={(e) => setCustom(e.target.value)} className="[&_input]:font-mono [&_input]:uppercase" />
          <HudSwitch label="Sign out current guests" description="Otherwise guests who already joined keep access." checked={revoke} onChange={setRevoke} />
          <div className="flex flex-wrap justify-end gap-3">
            <HudButton type="button" loading={busy} onClick={() => change(true)} icon={<RefreshCw size={16} strokeWidth={1.5} />}>Generate</HudButton>
            <HudButton type="button" variant="primary" loading={busy} disabled={custom.trim().length < 4} onClick={() => change(false)}>Set passkey</HudButton>
          </div>
        </div>
      </div>
    </HudCard>
  );
}

function MembersCard({ board, onChanged }: { board: BoardDetail; onChanged: (b: BoardDetail) => void }) {
  const [adding, setAdding] = useState<UserRef[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    setError(null);
    try {
      onChanged(await api<BoardDetail>(`/boards/${board.id}/members`, { method: "POST", body: { user_ids: adding.map((u) => u.id) } }));
      setAdding([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add members.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(u: UserRef) {
    if (!confirm(`Remove ${u.name} from this board?`)) return;
    try {
      await api(`/boards/${board.id}/members/${u.id}`, { method: "DELETE" });
      onChanged({ ...board, members: board.members.filter((m) => m.user.id !== u.id), member_count: board.member_count - 1 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the member.");
    }
  }

  return (
    <HudCard title={`Members · ${board.members.length}`} bodyClassName="p-0">
      <div className="border-b border-line p-5">
        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
          <UserPicker label="Add members" selected={adding} onChange={setAdding} exclude={board.members.map((m) => m.user.id)} />
          <HudButton className="md:mt-[22px]" variant="primary" loading={busy} disabled={!adding.length} onClick={add} icon={<UserPlus size={16} strokeWidth={1.5} />}>Add</HudButton>
        </div>
        {error && <HudAlert type="danger" className="mt-4">{error}</HudAlert>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="h-10 border-b border-line bg-white/[0.02]">
              {["Name", "Username", "Email", "Role", "Added", ""].map((h) => <th key={h} scope="col" className="hud-label px-5 font-normal">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {board.members.map((m) => (
              <tr key={m.user.id} className="h-10 border-b border-line/60 last:border-0 hover:bg-white/[0.02]">
                <td className="px-5 text-active">{m.user.name}</td>
                <td className="px-5 font-mono text-xs">{m.user.username}</td>
                <td className="px-5 text-xs">{m.user.email || "—"}</td>
                <td className="px-5">{m.role === "owner" ? <HudStatusBadge type="info" dot={false}>Owner</HudStatusBadge> : <span className="hud-label">Member</span>}</td>
                <td className="px-5 font-mono text-xs">{formatDate(m.added_at, false)}</td>
                <td className="px-5 text-right">
                  {m.role !== "owner" && (
                    <HudButton size="sm" variant="ghost" aria-label={`Remove ${m.user.name}`} title="Remove" className="hover:text-danger"
                      onClick={() => remove(m.user)} icon={<Trash2 size={14} strokeWidth={1.5} />} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </HudCard>
  );
}

function GuestsCard({ boardId, refreshKey }: { boardId: number; refreshKey: string }) {
  const [guests, setGuests] = useState<BoardGuest[] | null>(null);
  const load = useCallback(() => api<BoardGuest[]>(`/boards/${boardId}/guests`).then(setGuests), [boardId]);
  useEffect(() => { load().catch(() => setGuests([])); }, [load, refreshKey]);

  async function remove(g: BoardGuest) {
    if (!confirm(`Sign out ${g.display_name}?`)) return;
    await api(`/boards/${boardId}/guests/${g.id}`, { method: "DELETE" });
    await load();
  }

  return (
    <HudCard title={`Guests · ${guests?.length ?? "…"}`} description="People who joined with the board ID and passkey." bodyClassName="p-0">
      {!guests ? <p className="p-5 text-sm text-muted">Loading…</p> : guests.length === 0 ? <p className="p-5 text-sm text-muted">No guests have joined.</p> : (
        <ul>
          {guests.map((g) => (
            <li key={g.id} className="flex h-14 items-center justify-between gap-3 border-b border-line/60 px-5 last:border-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 truncate text-sm text-active">
                  {g.display_name} {g.is_anonymous && <HudStatusBadge type="muted" dot={false}>Anon</HudStatusBadge>}
                </div>
                <div className="truncate font-mono text-[11px] text-muted">{g.email || "no email"} · seen {formatDate(g.last_seen_at)}</div>
              </div>
              <HudButton size="sm" variant="ghost" aria-label={`Sign out ${g.display_name}`} title="Sign out" className="hover:text-danger"
                onClick={() => remove(g)} icon={<LogOut size={14} strokeWidth={1.5} />} />
            </li>
          ))}
        </ul>
      )}
    </HudCard>
  );
}

export function BoardSettingsPage() {
  const { boardId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [board, setBoard] = useState<BoardDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<BoardDetail>(`/boards/${boardId}`).then(setBoard).catch((e) => setError(e instanceof Error ? e.message : "Board not found."));
  }, [boardId]);

  if (error) return <><PageHeader label="Board" title="Settings" /><HudAlert type="danger">{error}</HudAlert></>;
  if (!board || !user) return <p className="hud-label">Loading…</p>;

  const isOwner = board.role === "owner";
  const open = <Link to={`/b/${board.id}`}><HudButton variant="primary" icon={<ArrowRight size={16} strokeWidth={1.5} />}>Open board</HudButton></Link>;

  if (!isOwner) {
    return (
      <>
        <PageHeader label="Board" title={board.name} description={board.description || undefined} actions={open} />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <HudCard title="About" className="xl:col-span-5">
            <dl className="flex flex-col gap-3 text-sm">
              <div className="flex justify-between"><dt className="hud-label">Board ID</dt><dd className="font-mono text-primary">{board.code}</dd></div>
              <div className="flex justify-between"><dt className="hud-label">Owner</dt><dd className="text-active">{board.owner.name}</dd></div>
              <div className="flex justify-between"><dt className="hud-label">Members</dt><dd className="font-mono">{board.member_count}</dd></div>
              <div className="flex justify-between"><dt className="hud-label">Your role</dt><dd>Member</dd></div>
            </dl>
          </HudCard>
          <HudCard title="Leave board" className="xl:col-span-7">
            <p className="mb-5 text-sm text-muted">You'll lose access until the owner adds you again, or you rejoin with the board ID and passkey.</p>
            <HudButton variant="danger" icon={<LogOut size={16} strokeWidth={1.5} />} onClick={async () => {
              if (!confirm(`Leave "${board.name}"?`)) return;
              await api(`/boards/${board.id}/members/${user.id}`, { method: "DELETE" });
              navigate("/");
            }}>Leave board</HudButton>
          </HudCard>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader label="Board settings" title={board.name} description={`Created ${formatDate(board.created_at, false)} · ${board.member_count} members · ${board.guest_count} guests`} actions={open} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="flex flex-col gap-6 xl:col-span-8">
          <DetailsCard board={board} onSaved={setBoard} />
          <MembersCard board={board} onChanged={setBoard} />
        </div>
        <div className="flex flex-col gap-6 xl:col-span-4">
          <CredentialsCard board={board} onChanged={(passkey) => setBoard({ ...board, passkey })} />
          <GuestsCard boardId={board.id} refreshKey={`${board.passkey}-${board.allow_code_login}-${board.allow_anonymous}`} />
          <HudCard title="Danger zone" className="border-danger/40">
            <p className="mb-4 text-sm text-muted">Deleting removes the board, its members and guests. This can't be undone.</p>
            <HudButton variant="danger" icon={<Trash2 size={16} strokeWidth={1.5} />} onClick={async () => {
              if (!confirm(`Delete "${board.name}" permanently?`)) return;
              await api(`/boards/${board.id}`, { method: "DELETE" });
              navigate("/");
            }}>Delete board</HudButton>
          </HudCard>
        </div>
      </div>
    </>
  );
}
