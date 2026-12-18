// PF-4ps (b2) (R1.62; concept BR-2, BR-6; P-584 (4)): the client's own session, a plane apart from the firm's staff and our
// own staff. The portal's token is kept under its own key (`xr-portal-session`), sent only by `portalApi` and only to
// /api/portal/*; it never touches `staffApi`, `lib/api.ts` or `xr-staff-session`, and staff pages never read it. Every
// portal answer lives under ["portal", …] and is dropped on sign-in, sign-out, any 401 and a change of firm key.
// Gap, named in the PR (Lead 36 on #5333, Q1): the token sits in sessionStorage (per tab) like the staff's, so page script can
// read it; CP-1-91 asks for a cookie page script cannot read. Row PF-4ps-ck moves it to an HttpOnly, Secure, SameSite cookie.
// QA-1421 (WCAG 2.2 SC 2.2.1 Timing Adjustable): 2 minutes before the session ends the signed-in pages warn (session-warning.tsx);
// "Stay signed in" swaps the token for a new one of the same session (stayPortalSession) without dropping any answer, so the page
// and what was typed stay. When the time runs out, the page the client was on is kept (this tab only) and Sign in returns there.
import * as React from "react";
import { queryClient } from "@/lib/api";
import { KEEPS_SESSION, problemOf, Session, type Problem } from "./contract";

const KEY = "xr-portal-session";
/** lengthS: the session's length as the server gave it (expiresIn), for the warning's lead and the run-out's words (QA-1421). */
type Stored = { token: string; expiresAt: number; firmKey: string; lengthS?: number };
let memory: Stored | null = null;   // kept too, so a browser that refuses storage keeps the session until the page reloads
let memoryOnly = false;
/** Why the last session ended (the server's code, or SIGNED_OUT, and its sentence), until a new sign-in. */
export type Ended = { code: string; detail?: string; /** TOKEN_EXPIRED: the session's length in whole minutes (QA-1421). */ minutes?: number };
let ended: Ended | null = null;

function read(): Stored | null {
  let s: Stored | null = memory;
  if (!memoryOnly) try { const kept = sessionStorage.getItem(KEY); if (kept !== null) s = JSON.parse(kept) as Stored | null; } catch { /* storage refused */ }
  const fits = s && typeof s.token === "string" && typeof s.firmKey === "string" && typeof s.expiresAt === "number";
  if (fits && s!.expiresAt <= Date.now()) {   // expired while the page was closed: forget it and say so (review b2 Nit 3)
    memory = null; try { sessionStorage.removeItem(KEY); } catch { /* storage refused */ }
    rememberReturn(s!);
    ended = { code: "TOKEN_EXPIRED", minutes: minutesOf(s!) };
    return null;
  }
  return fits ? s : null;
}
const listeners = new Set<() => void>();
const changed = () => { for (const l of listeners) l(); };
/** Drops every portal answer (BR-2). */
export const dropPortalAnswers = () => queryClient.removeQueries({ queryKey: ["portal"] });
// How many portal answers this tab holds (entries with data; a disabled read holds none), on the page's root as a count, never a
// value, so the browser check can prove sign-out empties ["portal"] (concept §6, BR-2).
if (typeof document !== "undefined") queryClient.getQueryCache().subscribe(() => {
  document.documentElement.dataset.portalAnswers = String(queryClient.getQueryCache().findAll({ queryKey: ["portal"] }).filter((q) => q.state.data !== undefined).length);
});

/** QA-1421: the tokens this session held before "Stay signed in"; a new session (or none) forgets them. */
const renewedFrom = new Set<string>();
/** A read's placeholderData (QA-1421): a read keyed on a token that "Stay signed in" replaced keeps its answer while the new key
 *  loads, so the page is never swapped for a skeleton and nothing typed is lost; any other change of key starts empty. */
export function keepAcrossStay<T>(prev: T | undefined, prevQuery?: { queryKey: readonly unknown[] }): T | undefined {
  return prevQuery && renewedFrom.has(String(prevQuery.queryKey[prevQuery.queryKey.length - 1])) ? prev : undefined;
}
const minutesOf = (s: Stored) => Math.max(1, Math.round((s.lengthS ?? 3600) / 60));
/** The warning's lead (QA-1421): 2 minutes before the end (WCAG asks at least 20 seconds); half a test copy's shorter session. */
export const warnLeadMs = (lengthS: number | undefined) => Math.min(120, (lengthS ?? 3600) / 2) * 1000;

// QA-1421: the page a timed-out client was on, for this tab's next sign-in as the same account to the same firm.
const RETURN_KEY = "xr-portal-return";
type Return = { firmKey: string; path: string; sub: string };
/** The account a token names (its `sub`), read without checking it: only to match a return with the client who left it. */
function subOf(token: string): string | null {
  try { const p = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { sub?: unknown }; return typeof p.sub === "string" ? p.sub : null; } catch { return null; }
}
const portalBase = (firmKey: string) => `/portal/${encodeURIComponent(firmKey)}`;
/** A path under this firm's signed-in pages (never sign-in, set-up or reset, never another firm's, never another origin). */
function returnable(firmKey: string, path: string): boolean {
  const base = portalBase(firmKey);
  if (typeof path !== "string" || path.startsWith("//") || /[\\\s]/.test(path)) return false;
  // No dot segment, plain or encoded, and no encoded slash: the browser resolves them on navigation (breaker S1).
  if (/%2e|%2f|%5c/i.test(path) || /(^|\/)\.{1,2}(\/|\?|$)/.test(path)) return false;
  if (path !== base && !path.startsWith(`${base}/`) && !path.startsWith(`${base}?`)) return false;
  return !/^\/(sign-in|forgot-password|reset|activate)(\/|\?|$)/.test(path.slice(base.length));
}
function rememberReturn(s: Stored) {
  if (typeof location === "undefined") return;
  const path = location.pathname + location.search, sub = subOf(s.token);
  if (!sub || !returnable(s.firmKey, path)) return;
  try { sessionStorage.setItem(RETURN_KEY, JSON.stringify({ firmKey: s.firmKey, path, sub } satisfies Return)); } catch { /* storage refused: Sign in goes Home */ }
}
/** Where Sign in goes after a time-out: the kept page when this sign-in is the same account to the same firm, else null (Home).
 *  The kept page is used once, whoever signs in. */
export function takePortalReturn(firmKey: string, token: string): string | null {
  let r: Return | null;
  try { r = JSON.parse(sessionStorage.getItem(RETURN_KEY) ?? "null") as Return | null; sessionStorage.removeItem(RETURN_KEY); } catch { return null; }
  return r && r.firmKey === firmKey && r.sub === subOf(token) && returnable(firmKey, r.path) ? r.path : null;
}
/** The time ran out (QA-1421): keep the page, end the session, and say after how long. */
function expire(s: Stored) { rememberReturn(s); endPortalSession("TOKEN_EXPIRED", undefined, minutesOf(s)); }

/** A new session (sign-in, activation) or none. Either way no earlier answer survives. */
export function setPortalSession(s: { token: string; expiresIn: number; firmKey: string } | null) {
  memory = s ? { token: s.token, firmKey: s.firmKey, expiresAt: Date.now() + s.expiresIn * 1000, lengthS: s.expiresIn } : null;
  renewedFrom.clear();
  if (s) ended = null;
  try { if (memory) sessionStorage.setItem(KEY, JSON.stringify(memory)); else sessionStorage.removeItem(KEY); } catch { memoryOnly = true; }
  dropPortalAnswers();
  changed();
}
/** Ends the session here and keeps why, for the page to say. */
export function endPortalSession(code: string, detail?: string, minutes?: number) { setPortalSession(null); ended = { code, detail, minutes }; changed(); }

/** "Stay signed in" (QA-1421): the server gives this session a new token of its full length (no password); the answers, the page
 *  and what was typed stay. Throws the server's Problem (a 401 ends the session, as any call); a session ended or replaced
 *  meanwhile is left as it is. */
export async function stayPortalSession(token: string): Promise<void> {
  const next = Session.parse(await portalApi("/session/stay", { method: "POST", token }));
  const now = read();
  if (!now || now.token !== token || next.firmKey !== now.firmKey) return;
  renewedFrom.add(token);
  memory = { token: next.token, firmKey: now.firmKey, expiresAt: Date.now() + next.expiresIn * 1000, lengthS: next.expiresIn };
  try { if (!memoryOnly) sessionStorage.setItem(KEY, JSON.stringify(memory)); } catch { memoryOnly = true; }
  changed();
}
/** The current session's end and length (QA-1421), for the warning. */
export function usePortalExpiry(): { expiresAt: number; lengthS: number | undefined } | null {
  useChanges();
  const s = read();
  return s ? { expiresAt: s.expiresAt, lengthS: s.lengthS } : null;
}
/** The token for this firm's pages: a session of another firm is ended, never sent (BR-2: a firm-key change drops all). */
export function portalTokenFor(firmKey: string): string | null {
  const s = read();
  // Firm keys are compared as the server stores them (exact; breaker N2). Leaving the firm also ends the session on the
  // server, not only in this tab (breaker N3).
  if (s && s.firmKey !== firmKey) { queueMicrotask(() => { if (read()?.token !== s.token) return; setPortalSession(null); void portalApi("/session/end", { method: "POST", token: s.token }).catch(() => undefined); }); return null; }
  return s?.token ?? null;
}
function useChanges() {
  const [, force] = React.useState(0);
  React.useEffect(() => { const l = () => force((n) => n + 1); listeners.add(l); return () => { listeners.delete(l); }; }, []);
}
/** The token for this page's firm; the session ends at its expiry even when nothing is clicked. */
export function usePortalToken(firmKey: string) {
  useChanges();
  const token = portalTokenFor(firmKey), s = read();
  React.useEffect(() => {
    if (!s) return;
    const t = setTimeout(() => expire(s), Math.min(s.expiresAt - Date.now(), 2_147_000_000));
    return () => clearTimeout(t);
  }, [s?.token, s?.expiresAt]);   // eslint-disable-line react-hooks/exhaustive-deps -- keyed on the stored session
  return token;
}
/** Why the last session ended, or null. */
export function usePortalEnded() { useChanges(); return ended; }

/** One call to /api/portal/* (and its public doors). A refused call throws its Problem; a 401 with this page's token ends the
 *  session, except a paused account or a portal switched off, which keep it (KEEPS_SESSION) so a restore can be seen. */
export async function portalApi<T>(path: string, init: { method?: string; json?: unknown; token?: string | null } = {}): Promise<T> {
  const token = init.token ?? null;
  const headers: Record<string, string> = { accept: "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  if (init.json !== undefined) headers["content-type"] = "application/json";
  let res: Response;
  try { res = await fetch(`/api/portal${path}`, { method: init.method ?? "GET", headers, credentials: "omit", cache: "no-store", body: init.json === undefined ? undefined : JSON.stringify(init.json) }); }
  catch { throw { status: 0 } satisfies Problem; }
  const text = await res.text();
  let data: unknown; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const p = problemOf(data, res.status);
    const s = token && res.status === 401 ? read() : null;
    if (s && s.token === token && !KEEPS_SESSION.has(p.code ?? "")) { if (p.code === "TOKEN_EXPIRED") expire(s); else { if (p.code === "SESSION_MAX_AGE") rememberReturn(s); endPortalSession(p.code ?? "NOT_SIGNED_IN", p.detail); } }
    throw p;
  }
  return data as T;
}

/** Sign out: the server ends every session of the account (PF-4p part 1), then this tab forgets it. */
export async function signOutPortal(token: string | null) {
  let everywhere = false;
  try { if (token) { await portalApi("/session/end", { method: "POST", token }); everywhere = true; } } catch { /* ended here either way */ }
  // "On all your devices" only when the server ended them (review b2 I1); else this tab only, said as such.
  endPortalSession(everywhere ? "SIGNED_OUT" : "SIGNED_OUT_HERE");
}
