import { ArrowRight, Check, Settings2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../components/layout/PageHeader";
import { CopyField, HudAlert, HudButton, HudCard, HudInput, HudSwitch, HudTextarea, UserPicker } from "../components/hud";
import { api, ApiError, type BoardDetail, type UserRef } from "../lib/api";

function Created({ board }: { board: BoardDetail }) {
  return (
    <>
      <PageHeader label="Board created" title={board.name} description="Share the board ID and passkey with anyone who should join without an account." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <HudCard title="Access details" className="xl:col-span-7"
          footer={<>
            <Link to={`/boards/${board.id}/settings`}><HudButton icon={<Settings2 size={16} strokeWidth={1.5} />}>Settings</HudButton></Link>
            <Link to={`/b/${board.id}`}><HudButton variant="primary" icon={<ArrowRight size={16} strokeWidth={1.5} />}>Open board</HudButton></Link>
          </>}>
          <div className="grid gap-5 md:grid-cols-2">
            <CopyField label="Board ID" value={board.code} />
            <CopyField label="Passkey" value={board.passkey ?? ""} secret />
          </div>
          <p className="mt-5 text-xs text-muted">
            {board.allow_code_login
              ? board.allow_anonymous
                ? "Guests can join with their name and email, or anonymously."
                : "Guests join with their name and email."
              : "ID + passkey login is off. Only members can open this board."}{" "}
            You can view the passkey again in the board's settings.
          </p>
        </HudCard>
        <HudCard title="Members" className="xl:col-span-5">
          <ul className="flex flex-col">
            {board.members.map((m) => (
              <li key={m.user.id} className="flex h-11 items-center justify-between border-b border-line/60 last:border-0">
                <span className="truncate text-sm text-active">{m.user.name}</span>
                <span className="hud-label">{m.role}</span>
              </li>
            ))}
          </ul>
        </HudCard>
      </div>
    </>
  );
}

export function CreateBoardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [members, setMembers] = useState<UserRef[]>([]);
  const [allowCode, setAllowCode] = useState(true);
  const [allowAnon, setAllowAnon] = useState(false);
  const [passkey, setPasskey] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<BoardDetail | null>(null);

  if (created) return <Created board={created} />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      const body: Record<string, unknown> = {
        name,
        description,
        member_ids: members.map((m) => m.id),
        allow_code_login: allowCode,
        allow_anonymous: allowCode && allowAnon,
      };
      if (passkey.trim()) body.passkey = passkey.trim();
      setCreated(await api<BoardDetail>("/boards/", { method: "POST", body }));
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields).length) setErrors(err.fields);
      else setError(err instanceof Error ? err.message : "Could not create the board.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader label="Workspace" title="New board" description="Name the board, add people, and choose how others can get in." />
      <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="flex flex-col gap-6 xl:col-span-8">
          {error && <HudAlert type="danger">{error}</HudAlert>}
          <HudCard title="Details">
            <div className="grid gap-5">
              <HudInput label="Board name" required autoFocus maxLength={120} value={name} onChange={(e) => setName(e.target.value)} error={errors.name?.[0]} />
              <HudTextarea label="Description" maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} hint="Optional. Shown on the board card and in the board's side panel." />
            </div>
          </HudCard>
          <HudCard title="Members" description="Registered users who can open the board from their Boards list.">
            <UserPicker label="Add members" selected={members} onChange={setMembers} exclude={user ? [user.id] : []} />
            <p className="mt-3 text-xs text-muted">You're added automatically as the owner.</p>
          </HudCard>
        </div>

        <div className="flex flex-col gap-6 xl:col-span-4">
          <HudCard title="Access">
            <div className="flex flex-col gap-4">
              <HudSwitch label="Board ID + passkey login" description="Anyone with the ID and passkey can join as a guest." checked={allowCode} onChange={setAllowCode} />
              <HudSwitch label="Allow anonymous guests" description="Guests may skip entering their name and email." checked={allowCode && allowAnon} onChange={setAllowAnon} disabled={!allowCode} />
              <HudInput label="Passkey" placeholder="Generate automatically" autoComplete="off" minLength={4} maxLength={32}
                value={passkey} onChange={(e) => setPasskey(e.target.value)} error={errors.passkey?.[0]}
                hint="4–32 characters, not case-sensitive. Leave empty to generate one." className="[&_input]:font-mono [&_input]:uppercase" />
            </div>
          </HudCard>
          <div className="flex justify-end gap-3">
            <HudButton type="button" variant="ghost" onClick={() => navigate("/")}>Cancel</HudButton>
            <HudButton type="submit" variant="primary" loading={busy} disabled={!name.trim()} icon={<Check size={16} strokeWidth={1.5} />}>Create board</HudButton>
          </div>
        </div>
      </form>
    </>
  );
}
