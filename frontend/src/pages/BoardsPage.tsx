import { ArrowRight, KeyRound, LayoutGrid, Plus, Settings2, Users } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { PageHeader } from "../components/layout/PageHeader";
import { BoardCodeInput, EmptyState, HudAlert, HudButton, HudCard, HudInput, HudStatusBadge } from "../components/hud";
import { api, formatDate, isCompleteBoardCode, type Board } from "../lib/api";

function JoinByCode({ onCancel }: { onCancel: () => void }) {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [passkey, setPasskey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const board = await api<Board>("/boards/join/member", { method: "POST", body: { code, passkey } });
      navigate(`/b/${board.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join the board.");
      setBusy(false);
    }
  }

  return (
    <HudCard title="Join a board" description="Enter the board ID and passkey you were given. You'll be added as a member." className="mb-8">
      <form onSubmit={submit} className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <BoardCodeInput value={code} onChange={setCode} autoFocus />
        <HudInput label="Passkey" autoComplete="off" value={passkey} onChange={(e) => setPasskey(e.target.value)} className="[&_input]:font-mono [&_input]:uppercase" />
        <div className="flex gap-2 md:pt-[22px]">
          <HudButton type="button" variant="ghost" onClick={onCancel}>Cancel</HudButton>
          <HudButton type="submit" variant="primary" loading={busy} disabled={!isCompleteBoardCode(code) || passkey.length < 4}
            icon={<ArrowRight size={16} strokeWidth={1.5} />}>Join</HudButton>
        </div>
        {error && <HudAlert type="danger" className="md:col-span-3">{error}</HudAlert>}
      </form>
    </HudCard>
  );
}

function BoardCard({ board }: { board: Board }) {
  return (
    <article className="hud-card group flex flex-col transition-colors hover:border-primary/50">
      <Link to={`/b/${board.id}`} className="flex flex-1 flex-col gap-3 p-5 outline-offset-[-2px]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="truncate text-sm font-semibold tracking-wide text-active group-hover:text-primary">{board.name}</h2>
          {board.role === "owner" ? <HudStatusBadge type="info" dot={false}>Owner</HudStatusBadge> : <HudStatusBadge type="muted" dot={false}>Member</HudStatusBadge>}
        </div>
        <p className="line-clamp-2 min-h-10 text-sm text-muted">{board.description || "No description."}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <span className="font-mono text-xs tracking-[0.12em] text-primary">{board.code}</span>
          <span className="flex items-center gap-1.5 font-mono text-xs text-muted">
            <Users size={14} strokeWidth={1.5} aria-hidden /> {board.member_count}
          </span>
        </div>
      </Link>
      <footer className="flex h-10 items-center justify-between border-t border-line px-5">
        <span className="font-mono text-[11px] text-muted">Updated {formatDate(board.updated_at, false)}</span>
        <div className="flex items-center gap-3">
          {!board.allow_code_login && <span className="text-[10px] uppercase tracking-[0.16em] text-muted">ID login off</span>}
          <Link to={`/boards/${board.id}/settings`} aria-label={`${board.name} settings`} title="Settings" className="text-muted hover:text-active">
            <Settings2 size={16} strokeWidth={1.5} />
          </Link>
        </div>
      </footer>
    </article>
  );
}

export function BoardsPage() {
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    api<Board[]>("/boards/").then(setBoards).catch((e) => setError(e instanceof Error ? e.message : "Could not load boards."));
  }, []);

  const shown = (boards ?? []).filter(
    (b) => !search || b.name.toLowerCase().includes(search.toLowerCase()) || b.code.replace(/-/g, "").includes(search.replace(/\D/g, "") || "~"),
  );

  return (
    <>
      <PageHeader
        label="Workspace"
        title="Boards"
        description="Boards you own or have been added to."
        actions={
          <>
            <HudButton icon={<KeyRound size={16} strokeWidth={1.5} />} onClick={() => setJoining((j) => !j)}>Join with ID</HudButton>
            <Link to="/boards/new"><HudButton variant="primary" icon={<Plus size={16} strokeWidth={1.5} />}>New board</HudButton></Link>
          </>
        }
      />

      {joining && <JoinByCode onCancel={() => setJoining(false)} />}
      {error && <HudAlert type="danger" className="mb-6">{error}</HudAlert>}

      {boards === null ? (
        <p className="hud-label">Loading…</p>
      ) : boards.length === 0 ? (
        <EmptyState
          icon={<LayoutGrid size={24} strokeWidth={1.5} />}
          label="No boards yet"
          text="Create a board, or join one with the board ID and passkey someone shared with you."
          action={<Link to="/boards/new"><HudButton variant="primary" icon={<Plus size={16} strokeWidth={1.5} />}>New board</HudButton></Link>}
        />
      ) : (
        <>
          <div className="mb-5 flex items-end justify-between gap-4">
            <span className="hud-label pb-2">{shown.length} of {boards.length} boards</span>
            <HudInput label="Filter" placeholder="Name or board ID" value={search} onChange={(e) => setSearch(e.target.value)} className="w-72" />
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {shown.map((b) => <BoardCard key={b.id} board={b} />)}
          </div>
        </>
      )}
    </>
  );
}
