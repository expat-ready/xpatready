// PF-17 part 4 PR B (R1.93; concept r2 §4a, BR-2): our console's own session, apart from the firm staff's
// (modules/platform/session.ts). The token from PF-4s's sign-in is kept for this tab only, sessionStorage
// "xr-system-session" {token, expiresAt} (the firm side's shape under its own key, j_93's), with an in-memory copy when
// storage is refused. It ends at its expiry or on any 401, and the sign-in card says why. Two planes, two helpers:
// `systemApi` sends only this token and only to /api/system; the firm side's `staffApi` never reads this key, so neither
// token reaches the other's routes (PF-4s's wall refuses them on the server too). Every console answer is a ["sys", …]
// query, dropped whenever the session changes.
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/api";
import { problemOf, type Problem } from "@/modules/front-office/sales/contract";
import { SESSION_KEY, SystemMe } from "./contract";

type Stored = { token: string; expiresAt: number };
let memory: Stored | null = null, memoryOnly = false;
/** Why the last session ended: the 401's code (TOKEN_EXPIRED, SESSION_REVOKED, …), or null (signed out, or never in). */
let ended: string | null = null, endedDetail: string | null = null;
const listeners = new Set<() => void>();
const changed = () => { for (const l of listeners) l(); };

function read(): Stored | null {
  let s: Stored | null = memory;
  if (!memoryOnly) try { const kept = sessionStorage.getItem(SESSION_KEY); if (kept !== null) s = JSON.parse(kept) as Stored | null; } catch { /* storage refused: memory only */ }
  return s && typeof s.token === "string" && typeof s.expiresAt === "number" && s.expiresAt > Date.now() ? s : null;
}

/** What the key holds besides a live session: nothing, a session past its time, or something unreadable. */
function stored(): "none" | "expired" | "junk" {
  let raw: string | null = null;
  try { raw = sessionStorage.getItem(SESSION_KEY); } catch { /* storage refused */ }
  const s = memory ?? (() => { try { return raw === null ? null : JSON.parse(raw) as Stored; } catch { return undefined; } })();
  if (s === null) return "none";
  return s && typeof s.token === "string" && typeof s.expiresAt === "number" ? "expired" : "junk";
}

export function setSystemToken(token: string | null, expiresInSeconds = 3600) {
  memory = token ? { token, expiresAt: Date.now() + expiresInSeconds * 1000 } : null;
  if (token) { ended = null; endedDetail = null; }
  try { if (memory) sessionStorage.setItem(SESSION_KEY, JSON.stringify(memory)); else sessionStorage.removeItem(SESSION_KEY); }
  catch { memoryOnly = true; }
  queryClient.removeQueries({ queryKey: ["sys"] });   // a new person (or none) never sees the last one's rows
  changed();
}
/** Ends the session here and says why (null: signed out on purpose), with the server's words for a code we do not name. */
export function endSystemSession(because: string | null, detail: string | null = null) { ended = because; endedDetail = detail; setSystemToken(null); }
export const systemToken = () => read()?.token ?? null;

function useChanges() {
  const [, force] = React.useState(0);
  React.useEffect(() => { const l = () => force((n) => n + 1); listeners.add(l); return () => { listeners.delete(l); }; }, []);
}
/** The token, or null; the session ends at its expiry even when nothing is clicked. */
export function useSystemToken() {
  useChanges();
  const s = read();
  React.useEffect(() => {
    // A kept session past its time ended by itself (say so); anything else kept under the key (unreadable) is just cleared.
    if (!s) { const kept = stored(); if (kept === "expired") endSystemSession("TOKEN_EXPIRED"); else if (kept === "junk") endSystemSession(null); return; }
    const t = setTimeout(() => endSystemSession("TOKEN_EXPIRED"), Math.min(s.expiresAt - Date.now(), 2_147_000_000));
    return () => clearTimeout(t);
  }, [s?.token, s?.expiresAt]);   // eslint-disable-line react-hooks/exhaustive-deps -- keyed on the stored session
  return s?.token ?? null;
}
/** Why the last session ended: its code and the server's words, until a new sign-in. */
export function useSystemSessionEnd() { useChanges(); return { code: ended, detail: endedDetail }; }

export class SystemApiError extends Error {
  constructor(readonly status: number, readonly problem: Problem) { super(problem.detail ?? problem.title ?? `${status}`); }
}
/** One call to /api/system with our token only. A 401 ends the session here (the card shows again). */
/** PF-116 part 2: `background: true` marks the console's own reads (x-xr-background: 1, a GET only: part 1 counts no change as
 *  background), so an open tab's polling never counts as the person's activity; `signal` lets a caller give up on a read. */
export async function systemApi<T>(path: string, init: { method?: string; json?: unknown; headers?: Record<string, string>; background?: boolean; signal?: AbortSignal } = {}): Promise<T> {
  const token = systemToken();
  // PF-21rs A1 (challenge m3): a create's own header (Idempotency-Key); never the authorization, which is this session's.
  const headers: Record<string, string> = { ...Object.fromEntries(Object.entries(init.headers ?? {}).filter(([k]) => k.toLowerCase() !== "authorization")), accept: "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  if (init.json !== undefined) headers["content-type"] = "application/json";
  if (init.background && (init.method ?? "GET") === "GET") headers["x-xr-background"] = "1";
  const res = await fetch(`/api/system${path}`, { method: init.method ?? "GET", headers, body: init.json === undefined ? undefined : JSON.stringify(init.json), signal: init.signal });
  const text = await res.text();
  const data: unknown = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (!res.ok) {
    const problem = problemOf(data, res.status);
    // A late answer for a session already replaced leaves the new one alone.
    // PF-115 part 2 (concept §8 M1): a step-up refusal keeps the session (it is fine; only this change needs a fresh sign-in).
    if (res.status === 401 && problem.code !== "STEP_UP_REQUIRED" && systemToken() === token && token) endSystemSession(problem.code ?? "NOT_SIGNED_IN", problem.detail ?? null);
    throw new SystemApiError(res.status, problem);
  }
  return data as T;
}

/** Who is signed in to the console (`GET /api/system/me`): name, roles and system/* keys. */
export function useSystemMe() {
  const token = useSystemToken();
  return useQuery({ queryKey: ["sys", "me", token], enabled: !!token, retry: false, queryFn: async () => SystemMe.parse(await systemApi("/me")) });
}
/** PF-4s's local stand-in sign-in (the server refuses it unless PLATFORM_SYSTEM_IDENTITY=local, local only). */
export async function systemSignIn(email: string) {
  const r = await systemApi<{ token: string; expiresIn: number }>("/session/local", { method: "POST", json: { email, secondStep: true } });
  const kept = await stayToken(r.token);
  setSystemToken(kept?.token ?? r.token, kept?.expiresIn ?? r.expiresIn);
}

/** SA7-AUTH-STG1: which sign-in this server offers our staff (GET /api/system/session/door, no session needed). */
export function useSystemDoor() {
  // CI pr-suites (check_pf116_staff_timeout_browser): a door asked while the network is gone stays an error until asked
  // again, so while it is one it is asked again every 3 s (and the card's Retry stays); a known door is never re-asked
  return useQuery({ queryKey: ["sys-door"], retry: 1, staleTime: Infinity, refetchInterval: (q) => (q.state.status === "error" ? 3_000 : false), queryFn: async () => {
    const res = await fetch("/api/system/session/door", { headers: { accept: "application/json" } });
    const b = res.ok ? await res.json() as { door?: unknown } : null;
    if (b?.door !== "cognito" && b?.door !== "stand-in" && b?.door !== "none") throw new Error("door unknown");
    return b.door as "cognito" | "stand-in" | "none";
  } });
}
/** SA7-AUTH-STG1: keeps the token of a Cognito sign-in (password, then code) as the console's session. */
export async function systemSignedIn(token: string, expiresIn = 3600) {
  const kept = await stayToken(token);   // Cognito: the server gives none, so this token is kept
  setSystemToken(kept?.token ?? token, kept?.expiresIn ?? expiresIn);
}

/** PF-116 part 2 (concept §8 B1, §9): the door's token lasts an hour (PF-4s); part 1's "stay" gives one for the same session
 *  that runs past the longest absolute end, so the policy, not the token, ends a working session. Asked once, right after a
 *  sign-in, before the token is kept (so no second swap); null when the server gives none (Cognito). A failed call refuses
 *  the sign-in in words (round 3 challenge m5), never keeps the one-hour token silently. */
async function stayToken(token: string): Promise<{ token: string; expiresIn: number } | null> {
  type Stay = { token?: unknown; expiresIn?: unknown };
  const b = await fetch("/api/system/session/stay", { method: "POST", headers: { accept: "application/json", authorization: `Bearer ${token}` } })
    .then(async (res) => (res.ok ? await res.json() as Stay : null), () => null);
  if (!b) throw new Error("Could not sign in. Please try again.");
  return typeof b.token === "string" && typeof b.expiresIn === "number" ? { token: b.token, expiresIn: b.expiresIn } : null;
}

/** PF-116 part 2 (SR-1, M7): "Stay signed in" and the input ping. The person's own request, so the server resets the idle
 *  clock; the token is never swapped (B1). A 401 ends the session through systemApi (the card says why). */
export const staySignedIn = () => systemApi<unknown>("/session/stay", { method: "POST" });

/** PF-115 part 2 (concept §8 M1, "Confirm it's you"): signs the same staff member in again on the stand-in and swaps the token
 *  without dropping the page (no query is removed; who is signed in is carried to the new token). A different person's
 *  sign-in is refused and nothing changes (challenge round 2 on M1). */
export async function systemStepUp(email: string, staffId: string) {
  const r = await systemApi<{ token: string; expiresIn: number }>("/session/local", { method: "POST", json: { email, secondStep: true } });
  const res = await fetch("/api/system/me", { headers: { accept: "application/json", authorization: `Bearer ${r.token}` } });
  const me = SystemMe.safeParse(res.ok ? await res.json() : null);
  if (!me.success) throw new Error("Could not sign in again. Please try again.");
  if (me.data.staffId !== staffId) throw new Error("That is a different staff account. Nothing was sent.");
  const kept = await stayToken(r.token);   // PF-116 part 2: the stepped-up session's long token, else it ends at one hour
  const token = kept?.token ?? r.token, expiresIn = kept?.expiresIn ?? r.expiresIn;
  queryClient.setQueryData(["sys", "me", token], me.data);
  memory = { token, expiresAt: Date.now() + expiresIn * 1000 };
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(memory)); } catch { memoryOnly = true; }
  changed();
}
