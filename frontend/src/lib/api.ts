// The only module that talks to the backend (design.md §9.8).

const TOKEN_KEY = "strom.token";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export type AuthEvent = "unauthorized" | "password_change_required";
type Listener = (event: AuthEvent) => void;
const listeners = new Set<Listener>();

/** Subscribe to auth failures coming back from any API call. */
export function onAuthEvent(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export class ApiError extends Error {
  status: number;
  code?: string;
  fields: Record<string, string[]>;

  constructor(status: number, message: string, code?: string, fields: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

type Body = Record<string, unknown> | unknown[] | undefined;

/** Turn the backend's error shapes (string, Django dict, pydantic list) into one message. */
function parseError(status: number, data: unknown): ApiError {
  const payload = (data ?? {}) as { detail?: unknown; code?: string };
  const detail = payload.detail;
  if (typeof detail === "string") return new ApiError(status, detail, payload.code);
  if (Array.isArray(detail)) {
    const fields: Record<string, string[]> = {};
    for (const item of detail as { loc?: unknown[]; msg?: string }[]) {
      const field = String(item.loc?.[item.loc.length - 1] ?? "__all__");
      (fields[field] ??= []).push(item.msg ?? "Invalid value");
    }
    return new ApiError(status, Object.values(fields).flat()[0] ?? "Invalid request", undefined, fields);
  }
  if (detail && typeof detail === "object") {
    const fields = detail as Record<string, string[]>;
    return new ApiError(status, Object.values(fields).flat()[0] ?? "Invalid request", undefined, fields);
  }
  return new ApiError(status, status >= 500 ? "Server error. Try again shortly." : `Request failed (${status})`);
}

export interface ApiOptions {
  method?: string;
  body?: Body;
  /** false: send no token. */
  auth?: boolean;
  /** Use this token instead of the signed-in user's (e.g. a board guest token). */
  token?: string;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = "GET", body, auth = true } = options;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = options.token ?? tokenStore.get();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "omit", // token auth only; avoids Django session/CSRF coupling
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection.");
  }

  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (response.ok) return data as T;

  const error = parseError(response.status, data);
  // guest-token calls must not sign the user out
  if (auth && !options.token && response.status === 401) listeners.forEach((fn) => fn("unauthorized"));
  if (error.code === "password_change_required") listeners.forEach((fn) => fn("password_change_required"));
  throw error;
}

// ---- types mirroring the APIBase schemas ---------------------------------------------

export interface GroupRef {
  id: number;
  name: string;
}

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  must_change_password: boolean;
  last_login: string | null;
  date_joined: string;
  password_changed_at: string | null;
  groups: GroupRef[];
}

export interface LoginResponse {
  token: string;
  expires_at: string | null;
  must_change_password: boolean;
  user: User;
}

export interface ApiToken {
  id: number;
  name: string;
  kind: "login" | "api";
  prefix: string;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
}

export interface ApiTokenCreated extends ApiToken {
  token: string;
}

export function formatDate(value: string | null, withTime = true): string {
  if (!value) return "—";
  const d = new Date(value);
  return withTime
    ? d.toLocaleString(undefined, { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" });
}

// ---- boards ----------------------------------------------------------------------------

export interface UserRef {
  id: number;
  username: string;
  name: string;
  email: string;
}

export type BoardRole = "owner" | "member";

export interface Board {
  id: number;
  name: string;
  description: string;
  code: string; // 000-0000-000
  owner: UserRef;
  role: BoardRole | null;
  member_count: number;
  allow_code_login: boolean;
  allow_anonymous: boolean;
  created_at: string;
  updated_at: string;
}

export interface BoardMember {
  user: UserRef;
  role: BoardRole;
  added_at: string;
}

export interface BoardDetail extends Board {
  members: BoardMember[];
  passkey: string | null; // owner only
  guest_count: number;
}

export interface BoardGuest {
  id: number;
  display_name: string;
  email: string;
  is_anonymous: boolean;
  created_at: string;
  last_seen_at: string | null;
}

export interface JoinCheck {
  board_id: number;
  name: string;
  allow_anonymous: boolean;
}

export interface JoinResult {
  token: string;
  expires_at: string;
  board_id: number;
  board_name: string;
  guest: BoardGuest;
}

export interface BoardView {
  id: number;
  name: string;
  description: string;
  code: string;
  viewer: { kind: "member" | "guest"; name: string; role: BoardRole | null; is_anonymous: boolean };
  member_count: number;
  guest_count: number;
}

/** Guest tokens are per board: strom.guest.<boardId> */
export const guestStore = {
  get(boardId: number | string): string | null {
    const raw = localStorage.getItem(`strom.guest.${boardId}`);
    if (!raw) return null;
    try {
      const { token, expires_at } = JSON.parse(raw) as { token: string; expires_at: string };
      if (new Date(expires_at) <= new Date()) {
        localStorage.removeItem(`strom.guest.${boardId}`);
        return null;
      }
      return token;
    } catch {
      return null;
    }
  },
  set(boardId: number, token: string, expires_at: string) {
    localStorage.setItem(`strom.guest.${boardId}`, JSON.stringify({ token, expires_at }));
  },
  clear(boardId: number | string) {
    localStorage.removeItem(`strom.guest.${boardId}`);
  },
};

/** Keep only digits and format as 000-0000-000 while typing. */
export function formatBoardCode(input: string): string {
  const d = input.replace(/\D/g, "").slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}

export const isCompleteBoardCode = (code: string) => /^\d{3}-\d{4}-\d{3}$/.test(code);
