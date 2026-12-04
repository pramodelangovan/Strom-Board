import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { BootScreen } from "../auth/RequireAuth";
import { BoardFloatingControls, BoardNavbar, BoardSidebar } from "../components/board/BoardChrome";
import { useFullscreen } from "../components/board/useFullscreen";
import { Whiteboard } from "../components/whiteboard/Whiteboard";
import { api, ApiError, guestStore, type BoardView } from "../lib/api";

type Access = { board: BoardView; guestToken?: string };

/**
 * The board itself: a full-viewport whiteboard (design.md §11). Navbar + sidebar start hidden and
 * toggle with the corner button or "M"; "F" toggles browser full screen
 * (design.md §10). Works for members (user token) and guests (board guest token).
 */
export function BoardRoomPage() {
  const { boardId = "" } = useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const fullscreen = useFullscreen();
  const [access, setAccess] = useState<Access | null>(null);
  const [denied, setDenied] = useState(false);
  const [chrome, setChrome] = useState(false);

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    (async () => {
      if (user && !user.must_change_password) {
        try {
          const board = await api<BoardView>(`/boards/${boardId}/view`);
          if (!cancelled) setAccess({ board });
          return;
        } catch {
          /* not a member: fall through to a guest session */
        }
      }
      const token = guestStore.get(boardId);
      if (token) {
        try {
          const board = await api<BoardView>(`/boards/${boardId}/view`, { token });
          if (!cancelled) setAccess({ board, guestToken: token });
          return;
        } catch (err) {
          if (err instanceof ApiError && (err.status === 401 || err.status === 404)) guestStore.clear(boardId);
        }
      }
      if (!cancelled) setDenied(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [boardId, user, loading]);

  useEffect(() => {
    if (access) document.title = `${access.board.name} · Boards`;
  }, [access]);

  const leave = useCallback(async () => {
    if (access?.guestToken) {
      await api("/boards/leave", { method: "POST", token: access.guestToken }).catch(() => undefined);
      guestStore.clear(boardId);
    }
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
    navigate("/join");
  }, [access, boardId, navigate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return;
      if (e.key === "m" || e.key === "M" || e.key === "\\") {
        e.preventDefault();
        setChrome((c) => !c);
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        fullscreen.toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  if (denied) return <Navigate to="/join" replace />;
  if (!access) return <BootScreen />;

  const { board } = access;
  return (
    <div className="fixed inset-0 overflow-hidden bg-bg">
      <BoardFloatingControls chrome={chrome} onToggleChrome={() => setChrome(true)} fullscreen={fullscreen} />
      {chrome && (
        <>
          <BoardNavbar board={board} chrome={chrome} onToggleChrome={() => setChrome(false)} fullscreen={fullscreen} onLeave={leave} />
          <BoardSidebar board={board} onLeave={leave} />
        </>
      )}
      <main aria-label={`${board.name} board`} className="absolute inset-0">
        <Whiteboard boardId={board.id} token={access.guestToken} viewerName={board.viewer.name} chrome={chrome} />
      </main>
    </div>
  );
}
