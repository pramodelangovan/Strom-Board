import { useEffect, useMemo, useSyncExternalStore } from "react";
import { api } from "../../lib/api";
import type { El } from "./types";

interface ElementsResponse {
  cursor: number;
  elements: (El & { deleted: boolean })[];
}

type Snapshot = Map<string, El | null>;
interface HistoryEntry {
  before: Snapshot;
  after: Snapshot;
}

export type SyncStatus = "loading" | "saved" | "saving" | "offline";

const POLL_MS = 1500;
const FLUSH_MS = 250;

/**
 * Client copy of a board's canvas. Edits apply locally at once, are queued, and flushed
 * in batches; other people's changes arrive by polling `?since=<cursor>`. A pending or
 * in-flight local edit always wins over an incoming copy of the same element.
 */
export class BoardStore {
  els = new Map<string, El>();
  status: SyncStatus = "loading";
  private version = 0;
  private listeners = new Set<() => void>();
  private cursor = 0;
  private pendingUp = new Map<string, El>();
  private pendingDel = new Set<string>();
  private inflight = new Set<string>();
  private seenRev = new Map<string, number>();
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private flushTimer: number | undefined;
  private pollTimer: number | undefined;
  private flushing = false;
  private retryDelay = 1000;
  private stopped = false;
  private sorted: El[] | null = null;

  constructor(private boardId: number, private token?: string) {}

  /* ---- subscription ------------------------------------------------------------------ */

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getVersion = () => this.version;
  private emit() {
    this.version++;
    this.sorted = null;
    this.listeners.forEach((fn) => fn());
  }

  /** Elements in paint order (z, then id). */
  list(): El[] {
    if (!this.sorted) this.sorted = [...this.els.values()].sort((a, b) => a.z - b.z || (a.id < b.id ? -1 : 1));
    return this.sorted;
  }
  get(id: string) {
    return this.els.get(id);
  }
  maxZ() {
    let z = 0;
    for (const el of this.els.values()) z = Math.max(z, el.z);
    return z;
  }
  minZ() {
    let z = 0;
    for (const el of this.els.values()) z = Math.min(z, el.z);
    return z;
  }
  get canUndo() {
    return this.undoStack.length > 0;
  }
  get canRedo() {
    return this.redoStack.length > 0;
  }

  /* ---- server ------------------------------------------------------------------------ */

  private path(tail = "") {
    return `/boards/${this.boardId}/elements${tail}`;
  }

  async start() {
    this.stopped = false;
    try {
      const res = await api<ElementsResponse>(this.path(), { token: this.token });
      this.cursor = res.cursor;
      for (const el of res.elements) this.accept(el);
      this.status = "saved";
    } catch {
      this.status = "offline";
    }
    this.emit();
    this.schedulePoll();
  }

  stop() {
    this.stopped = true;
    window.clearTimeout(this.pollTimer);
    if (this.pendingUp.size || this.pendingDel.size) void this.flush();
  }

  private schedulePoll() {
    if (this.stopped) return;
    window.clearTimeout(this.pollTimer);
    this.pollTimer = window.setTimeout(() => void this.poll(), POLL_MS);
  }

  private async poll() {
    if (document.hidden) return this.schedulePoll();
    try {
      const res = await api<ElementsResponse>(this.path(`?since=${this.cursor}`), { token: this.token });
      let changed = false;
      for (const el of res.elements) changed = this.accept(el) || changed;
      this.cursor = Math.max(this.cursor, res.cursor);
      if (this.status === "offline" && !this.pendingUp.size && !this.pendingDel.size) {
        this.status = "saved";
        changed = true;
      }
      if (changed) this.emit();
    } catch {
      /* keep polling; flush() reports offline */
    }
    this.schedulePoll();
  }

  /** Apply an element from the server unless a local edit of it is pending. */
  private accept(el: El & { deleted?: boolean }): boolean {
    const id = el.id;
    if (this.pendingUp.has(id) || this.pendingDel.has(id) || this.inflight.has(id)) return false;
    if ((this.seenRev.get(id) ?? -1) >= (el.rev ?? 0) && this.els.has(id) === !el.deleted) return false;
    this.seenRev.set(id, el.rev ?? 0);
    if (el.deleted) return this.els.delete(id);
    const { deleted: _d, ...rest } = el;
    this.els.set(id, rest as El);
    return true;
  }

  private scheduleFlush() {
    if (this.status !== "offline") this.status = "saving";
    window.clearTimeout(this.flushTimer);
    this.flushTimer = window.setTimeout(() => void this.flush(), FLUSH_MS);
  }

  async flush() {
    if (this.flushing || (!this.pendingUp.size && !this.pendingDel.size)) return;
    this.flushing = true;
    const upserts = [...this.pendingUp.values()].map(({ id, kind, data, z }) => ({ id, kind, data, z }));
    const deletes = [...this.pendingDel];
    this.pendingUp.clear();
    this.pendingDel.clear();
    upserts.forEach((u) => this.inflight.add(u.id));
    deletes.forEach((id) => this.inflight.add(id));
    try {
      const res = await api<ElementsResponse>(this.path(), { method: "POST", body: { upserts, deletes }, token: this.token });
      for (const el of res.elements) {
        this.seenRev.set(el.id, el.rev ?? 0);
        const local = this.els.get(el.id);
        // keep server-owned fields (author, poll results, replies) fresh on our copy
        if (local && !el.deleted && !this.pendingUp.has(el.id)) {
          this.els.set(el.id, { ...local, rev: el.rev, author: el.author, poll: el.poll, data: { ...local.data, ...pickServer(el) } } as El);
        }
      }
      this.retryDelay = 1000;
      this.status = this.pendingUp.size || this.pendingDel.size ? "saving" : "saved";
    } catch {
      // put the batch back (unless newer edits replaced it) and retry with backoff
      for (const u of upserts) {
        const cur = this.els.get(u.id);
        if (cur && !this.pendingUp.has(u.id)) this.pendingUp.set(u.id, cur);
      }
      for (const id of deletes) if (!this.els.has(id)) this.pendingDel.add(id);
      this.status = "offline";
      window.setTimeout(() => void this.flush(), this.retryDelay);
      this.retryDelay = Math.min(this.retryDelay * 2, 15000);
    } finally {
      upserts.forEach((u) => this.inflight.delete(u.id));
      deletes.forEach((id) => this.inflight.delete(id));
      this.flushing = false;
      this.emit();
      if (this.status === "saving") this.scheduleFlush();
    }
  }

  /* ---- local edits ------------------------------------------------------------------- */

  /** Show changes without saving or recording them (drag in progress). */
  preview(els: El[]) {
    for (const el of els) this.els.set(el.id, el);
    this.emit();
  }

  private write(id: string, el: El | null) {
    if (el) {
      this.els.set(id, el);
      this.pendingUp.set(id, el);
      this.pendingDel.delete(id);
    } else {
      this.els.delete(id);
      this.pendingUp.delete(id);
      this.pendingDel.add(id);
    }
  }

  /** Save elements (create or update) and record one undo step. */
  put(els: El[], before?: Snapshot) {
    if (!els.length) return;
    const b: Snapshot = before ?? new Map(els.map((e) => [e.id, this.els.get(e.id) ?? null]));
    const a: Snapshot = new Map();
    for (const el of els) {
      this.write(el.id, el);
      a.set(el.id, el);
    }
    this.record(b, a);
  }

  /** Save without an undo step (e.g. a measured height). */
  putSilently(els: El[]) {
    for (const el of els) this.write(el.id, el);
    this.scheduleFlush();
    this.emit();
  }

  remove(ids: string[]) {
    const b: Snapshot = new Map();
    const a: Snapshot = new Map();
    for (const id of ids) {
      const cur = this.els.get(id);
      if (!cur) continue;
      b.set(id, cur);
      a.set(id, null);
      this.write(id, null);
    }
    if (b.size) this.record(b, a);
  }

  /** Snapshot of ids as they are now, to pass to put() after a preview. */
  snapshot(ids: Iterable<string>): Snapshot {
    return new Map([...ids].map((id) => [id, this.els.get(id) ?? null]));
  }

  private record(before: Snapshot, after: Snapshot) {
    this.undoStack.push({ before, after });
    if (this.undoStack.length > 200) this.undoStack.shift();
    this.redoStack = [];
    this.scheduleFlush();
    this.emit();
  }

  private apply(snap: Snapshot) {
    for (const [id, el] of snap) this.write(id, el);
    this.scheduleFlush();
    this.emit();
  }

  undo(): string[] {
    const entry = this.undoStack.pop();
    if (!entry) return [];
    this.redoStack.push(entry);
    this.apply(entry.before);
    return [...entry.before.entries()].filter(([, v]) => v).map(([k]) => k);
  }

  redo(): string[] {
    const entry = this.redoStack.pop();
    if (!entry) return [];
    this.undoStack.push(entry);
    this.apply(entry.after);
    return [...entry.after.entries()].filter(([, v]) => v).map(([k]) => k);
  }

  /* ---- server-owned actions ---------------------------------------------------------- */

  private async serverAction(id: string, tail: string, body: Record<string, unknown>) {
    await this.flush(); // the element must exist on the server first
    const el = await api<El & { deleted: boolean }>(this.path(`/${id}/${tail}`), { method: "POST", body, token: this.token });
    this.seenRev.set(el.id, el.rev ?? 0);
    const local = this.els.get(el.id);
    const { deleted: _d, ...rest } = el;
    this.els.set(el.id, (local && this.pendingUp.has(el.id) ? { ...local, poll: el.poll, data: { ...local.data, ...pickServer(el) } } : rest) as El);
    this.emit();
  }

  vote(id: string, choices: string[]) {
    return this.serverAction(id, "vote", { choices });
  }

  reply(id: string, text: string) {
    return this.serverAction(id, "replies", { text });
  }
}

function pickServer(el: El): Record<string, unknown> {
  return el.kind === "comment" && el.data.replies ? { replies: el.data.replies } : {};
}

export function useBoardStore(boardId: number, token?: string) {
  const store = useMemo(() => new BoardStore(boardId, token), [boardId, token]);
  useEffect(() => {
    void store.start();
    const onLeave = () => void store.flush();
    window.addEventListener("pagehide", onLeave);
    return () => {
      window.removeEventListener("pagehide", onLeave);
      store.stop();
    };
  }, [store]);
  useSyncExternalStore(store.subscribe, store.getVersion);
  return store;
}
