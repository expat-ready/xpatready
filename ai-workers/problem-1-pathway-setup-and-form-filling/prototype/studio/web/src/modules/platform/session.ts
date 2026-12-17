// PF-6 part 1 (brief lead-b-briefs/PF-6.md; was FO-4 part 1's sales/session.ts, moved here unchanged in behaviour): the
// firm staff member's session. The platform and front-office routes take a bearer token (PF-4's guard), not the Studio's
// simulated person, so firm-staff pages call them through `staffApi`, never `api`. New here: why the session ended
// (`useSessionEnd`, AG-1-55's "Signed in elsewhere").
// PF-4br part 2 (R1.5; AG-1-56 as AG1-D20 (2) rules it: "no short idle timeout and no maximum session length; after 28 days
// unused, sign in again"; AG1-D20 (6): tokens not readable by page script). The access token lives in this page's memory
// only, never in sessionStorage or localStorage. A session started on the sign-in page (password and code, which also sets
// part 1's HttpOnly cookie xr_staff_refresh) stays signed in through that cookie:
//   * before the access token ends (REFRESH_LEAD_MS early) it is refreshed (POST /api/platform/session/refresh with
//     X-Requested-With), but only when the person used this page since the token was issued (a key, a click, a touch, the
//     tab coming back into view): a tab left open and unattended is not "use", so it never keeps a session alive by itself.
//     An unattended token is left to run out ("dormant"): the page stays as it was, calls send nothing, and the person's
//     next key or click refreshes it first;
//   * a new tab (or a reload) asks for a fresh token at its first load, so it opens signed in without the password. Only a
//     browser that signed in here tries (a "signed in here" mark in localStorage: the word "1", never a token);
//   * a 401 SIGN_IN_AGAIN (unused for more than 28 days, the session ended elsewhere, the person deactivated) ends the
//     session with that reason: the sign-in card says "Please sign in again";
//   * signing out clears the mark; a sign-out whose access token has already run out ends the session with the cookie
//     alone (POST /api/platform/session/end).
// The local stand-in's door (/platform/session/local; Sample, refused unless PLATFORM_IDENTITY=local, so never on Cognito)
// sets no cookie: its session is kept for this tab as before (sessionStorage, with an in-memory fallback; break M3) and ends
// with its token. The checks hand a stand-in session to a page the same way.
// Pages get a stable session handle from `useStaffToken` (the first token of the session: a refresh changes no query key,
// so nothing reloads every hour); every request reads the live token with `staffToken()`.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getActor, queryClient } from "@/lib/api";
import { Me, problemOf, type Problem } from "@/modules/front-office/sales/contract";
/** This browser signed in on the sign-in page and holds a refresh cookie (the mark is "1": never a token). */
const MARK = "xr-staff-signed-in";
/** The local stand-in's per-tab copy (never a remembered session's). */
const KEY = "xr-staff-session";
/** A token is refreshed this long before it ends. */
export const REFRESH_LEAD_MS = 60_000;
type Session = { token: string; expiresAt: number; issuedAt: number; handle: string; remembered: boolean };
/** The session: in this page's memory only (AG1-D20 (6)). */
let memory: Session | null = null;
/** Set once a write to storage is refused (a full quota, a blocked origin): from then on the memory copy is the only one, so a
 *  stale stored stand-in session never shadows a newer sign-in or a sign-out (break M3). */
let memoryOnly = false;
/** Why the last session ended: the 401's code (SIGNED_IN_ELSEWHERE, SESSION_REVOKED, TOKEN_EXPIRED, SIGN_IN_AGAIN, …), or null. */
let ended: string | null = null;
/** SIGNIN-LANDING (R1.80, P-1073): the person last signed in in this page (their scope), kept when a session ends by itself
 *  (expired, signed in elsewhere) and forgotten at an explicit sign-out; and the sign-in whose landing is still to be
 *  decided (frame.tsx useSignInLanding): "same" (that person again: the page stays), "deep-link" (nobody was signed in
 *  here since the page was opened or the last sign-out: the address is the person's own ask), "other-person" (someone
 *  else's page was on screen: never inherited). Page memory only, so it is never taken from another tab's session. */
let lastPerson: string | null = null;
export type Arrival = "same" | "deep-link" | "other-person";
let arrival: Arrival | null = null;
function arrived(token: string) { const who = scopeOf(token); arrival = lastPerson === null ? "deep-link" : lastPerson === who ? "same" : "other-person"; lastPerson = who; }
/** The sign-in whose landing is still to be decided, or null. */
export const pendingArrival = () => arrival;
/** The landing is decided (or made elsewhere: the person picker goes to the person's own home itself). */
export function settleArrival() { arrival = null; }
/** True while a new tab asks for its session (the frame says "Checking who is signed in…", not the sign-in card). */
let restoring = false;
/** The person's last key, click, touch or return to the tab (ms). */
let usedAt = Date.now();
let timer: ReturnType<typeof setTimeout> | null = null;
let inflight: Promise<boolean> | null = null;
/** Break r2 m5: when the last refresh could not be answered (503, no network): no new try before RETRY_MS. */
let failedAt = -Infinity;
const RETRY_MS = 30_000;
// Fresh break M1, m1, m2: the mark names WHOSE cookie the browser holds (a one-way hash of the person, as staffScope; never a
// token), so a tab of another person never signs out, clears or revokes with it.
const setMark = (v: string | null) => { try { if (v) localStorage.setItem(MARK, v); else localStorage.removeItem(MARK); } catch { /* storage refused: no new-tab restore */ } };
const markValue = () => { try { return localStorage.getItem(MARK) || null; } catch { return null; } };
/** IR-12 BR-1 (M1): this browser signed in on the sign-in page and keeps its refresh cookie, so `/` hands over to `/home`
 *  before the token is back from its refresh. Reads only the mark ("1"-like hash, never a token). */
export const signedInMarkHeld = () => !!markValue();
/** The browser's cookie is this session's person's (by the mark). */
const cookieIsOf = (s: Session | null) => !!s?.remembered && markValue() === scopeOf(s.token);
const live = (s: Session | null) => !!s && s.expiresAt > Date.now();
function read(): Session | null {
  // A remembered session past its expiry stays (dormant) until the person's next use refreshes it or the refresh is refused.
  if (memory?.remembered) return memory;
  let s = memory;
  if (!memoryOnly) try {
    const kept = sessionStorage.getItem(KEY), k = kept === null ? null : JSON.parse(kept) as { token?: unknown; expiresAt?: unknown } | null;
    if (kept !== null) s = k && typeof k.token === "string" && typeof k.expiresAt === "number" ? (s?.token === k.token ? s : { token: k.token, expiresAt: k.expiresAt, issuedAt: 0, handle: k.token, remembered: false }) : null;
  } catch { /* storage refused or unreadable: memory only */ }
  return live(s) ? s : null;
}
const listeners = new Set<() => void>();
function changed() { for (const l of listeners) l(); }
/** Every answer a staff page keeps: front office ["fo", …] and platform ["pf", …]. */
const STAFF_KEYS = [["fo"], ["pf"]] as const;
function schedule() {
  if (timer) { clearTimeout(timer); timer = null; }
  const s = memory;
  if (!s?.remembered) return;   // a stand-in session ends at its expiry (useStaffToken)
  timer = setTimeout(() => { if (memory === s && usedAt > s.issuedAt) void refreshStaffToken(); }, Math.min(Math.max(s.expiresAt - REFRESH_LEAD_MS - Date.now(), 0), 2_147_000_000));
}
/** A remembered session whose access token has run out with no use since: nothing a page sends now carries a token. */
const dormant = () => !!memory?.remembered && !live(memory);
/** A new session (or none). `remembered`: it came from the sign-in page's code step, which set the refresh cookie.
 *  Review r1 I2: "none" for a dormant session refreshes it instead (a page's own fetch sent while it was dormant went with
 *  no token, so its 401 says nothing about the session; the refresh ends it if the cookie is refused). */
export function setStaffToken(token: string | null, expiresInSeconds = 3600, opts: { remembered?: boolean } = {}) {
  if (!token && dormant()) { void refreshStaffToken(); return; }
  // Break r2 m4: a page's "none" when this tab holds no session (it ended already) leaves the browser's mark alone: it may
  // be another person's, signed in in another tab. Sign-out clears it itself (signOutStaff).
  put(token, expiresInSeconds, { ...opts, keepMark: !token && !memory });
}
function put(token: string | null, expiresInSeconds = 3600, opts: { remembered?: boolean; keepMark?: boolean } = {}) {
  const now = Date.now(), prev = memory;
  memory = token ? { token, expiresAt: now + expiresInSeconds * 1000, issuedAt: now, handle: token, remembered: !!opts.remembered } : null;
  if (token) ended = null;   // a new sign-in clears the last end reason
  if (token && (!prev || scopeOf(prev.token) !== scopeOf(token))) arrived(token);   // SIGNIN-LANDING: a new sign-in here
  // A remembered sign-in marks the cookie as its person's; an end clears the mark only when the cookie was this person's.
  if (memory?.remembered) setMark(scopeOf(memory.token));
  else if (!memory && !opts.keepMark && cookieIsOf(prev)) setMark(null);
  try {   // only a stand-in session is kept for the tab; a remembered one lives in memory alone (AG1-D20 (6))
    if (memory && !memory.remembered) sessionStorage.setItem(KEY, JSON.stringify({ token: memory.token, expiresAt: memory.expiresAt }));
    else sessionStorage.removeItem(KEY);
  } catch { memoryOnly = true; /* storage refused: the stand-in session lasts in memory until the page reloads */ }
  // A new person (or none) never sees the last person's rows (break S2): every staff answer is dropped.
  for (const queryKey of STAFF_KEYS) queryClient.removeQueries({ queryKey });
  schedule();
  changed();
}
/** Ends the session here and says why (null: no reason to show, e.g. the person signed out or chose to sign in again). */
export function endSession(because: string | null) {
  // Review r1 I2: a reason (a refused call) while dormant refreshes instead, as setStaffToken(null); a sign-out (null) ends it.
  if (because !== null && dormant()) { void refreshStaffToken(); return; }
  drop(because);
}
function drop(because: string | null, keepMark = false) {
  if (because === null) { lastPerson = null; arrival = null; }   // SIGNIN-LANDING: signed out on purpose: no page and no person kept
  ended = because; put(null, 3600, { keepMark });
}
/** The person a token names (issuer and subject), or the token itself when it is not a JWT. */
function personOf(t: string): string {
  try { const p = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { iss?: unknown; sub?: unknown }; if (typeof p.sub === "string" && p.sub) return `${String(p.iss ?? "")}|${p.sub}`; } catch { /* not a JWT */ }
  return t;
}
/** Forgets the end reason (the "Sign in again here" button opens the sign-in card). */
export function clearSessionEnd() { if (ended !== null) { ended = null; changed(); } }
/** Asks for a fresh access token with the refresh cookie (one at a time). True: a token is in memory now. A refusal (401)
 *  ends the session as "SIGN_IN_AGAIN"; a server that cannot answer leaves the session as it is (tried again on next use). */
export function refreshStaffToken(): Promise<boolean> {
  if (!inflight && Date.now() - failedAt < RETRY_MS) return Promise.resolve(live(memory));
  inflight ??= (async () => {
    const before = memory;
    try {
      const res = await fetch("/api/platform/session/refresh", { method: "POST", credentials: "same-origin", headers: { accept: "application/json", "x-requested-with": "XMLHttpRequest" } });
      const text = await res.text();
      const data: unknown = text ? (() => { try { return JSON.parse(text); } catch { return null; } })() : null;
      if (memory !== before) return !!memory;   // signed out or in again meanwhile: that wins
      const body = data as { token?: unknown; expiresIn?: unknown } | null;
      if (res.ok && typeof body?.token === "string") {
        // Review r1 I1: the browser holds one refresh cookie, the last person to sign in on the sign-in page. A tab of
        // someone else never turns into them: its session ends here ("Please sign in again"), the other person's mark kept.
        failedAt = -Infinity;
        if (before && personOf(body.token) !== personOf(before.token)) { drop("SIGN_IN_AGAIN", true); return false; }
        const now = Date.now(), expiresIn = typeof body.expiresIn === "number" ? body.expiresIn : 3600;
        // The same session: its handle, and every page's answers, stay (a new person always comes through setStaffToken).
        memory = { token: body.token, expiresAt: now + expiresIn * 1000, issuedAt: now, handle: before?.handle ?? body.token, remembered: true };
        if (!before) { ended = null; arrived(body.token); for (const queryKey of STAFF_KEYS) queryClient.removeQueries({ queryKey }); }
        setMark(scopeOf(body.token)); schedule(); changed();
        return true;
      }
      if (res.status !== 401) failedAt = Date.now();
      if (res.status === 401) { const code = problemOf(data, 401).code; setMark(null); /* the server cleared the cookie */ drop(before || code === "SIGN_IN_AGAIN" ? "SIGN_IN_AGAIN" : null); return false; }
      return live(memory);   // break M2: a server that cannot answer leaves a run-out session dormant, not usable
    } catch { failedAt = Date.now(); return live(memory); }
    finally { inflight = null; }
  })();
  return inflight;
}
/** A new tab's first load: a browser that signed in here asks for its session with the refresh cookie. */
function restore() {
  // Not over a session the tab holds already (a stand-in handed in through storage included: break r1 m2).
  if (read() || !markValue() || typeof window === "undefined") return;
  restoring = true; changed();
  void refreshStaffToken().finally(() => { restoring = false; changed(); });
}
if (typeof window !== "undefined") {
  const used = () => { usedAt = Date.now(); const s = memory; if (s?.remembered && (!live(s) || s.expiresAt - REFRESH_LEAD_MS <= usedAt)) void refreshStaffToken(); };
  for (const e of ["keydown", "pointerdown", "touchstart"] as const) window.addEventListener(e, used, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") used(); });
  // Fresh break m3: a tab on the sign-in card takes up a sign-in made in another tab of this browser.
  window.addEventListener("storage", (e) => { if (e.key === MARK && e.newValue && !read()) restore(); });
  restore();
}
/** The token, or null when signed out or expired. */
export const staffToken = () => {
  const s = read(), t = s && live(s) ? s.token : null;
  // SE-2 round 3 (reviewer I1 on #6896): a session the person picker made belongs to the person it was made for. Any other
  // current person (a hand-off button, "Continue as", the picker, a reload after another tab chose someone) never carries
  // it: it is not sent, and it ends (after this call, so no page is updated while another renders).
  if (t && pickerOwnerOf(t) !== null && pickerOwnerOf(t) !== getActor()) { queueMicrotask(endPickerSession); return null; }
  return t;
};
/** The session's handle outside React, the same value `useStaffToken` gives (its first token: stable while it is refreshed,
 *  kept while a remembered session is dormant), or null when signed out. QA-1302: who a page acts as compares handles. */
export const staffHandle = () => read()?.handle ?? null;
/** PF-31 break B1 (round 3: the person, not the session): who this tab's shared drafts and workspace tabs belong to: a
 *  one-way hash of the token's issuer and subject (the staff member), never the token itself, or null when signed out. The
 *  same person signing in again after an expiry or "signed in elsewhere" gets their drafts and tabs back; anyone else never. */
export function staffScope(): string | null {
  const t = read()?.token;
  return t ? scopeOf(t) : null;
}
/** A one-way hash of the person a token names (never the token). */
function scopeOf(t: string): string {
  const who = personOf(t);   // not a JWT: the token itself (a new session is then a new owner)
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < who.length; i++) { const c = who.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 15); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
/** Why the last session ended, outside React (null: signed out on purpose, or never signed in). PF-31: a session that ended
 *  by itself (expiry, signed in elsewhere) keeps the person's drafts and tabs for them; Sign out drops them. */
export const sessionEndReason = () => ended;
/** Runs on every change of the session (sign-in, sign-out, end); `staffScope()` says who it is now. */
export function onStaffChange(l: () => void): () => void { listeners.add(l); return () => { listeners.delete(l); }; }
function useChanges() {
  const [, force] = React.useState(0);
  React.useEffect(() => { const l = () => force((n) => n + 1); listeners.add(l); return () => { listeners.delete(l); }; }, []);
}
/** The session's handle (stable while it is refreshed; for query keys and "signed in or not"), or null when signed out.
 *  A request sends `staffToken()`, never this. */
export function useStaffToken() {
  useChanges();
  const s = read();
  // A stand-in session ends at its expiry even when nothing is clicked (break S1): the sign-in card shows then.
  React.useEffect(() => {
    if (!s || s.remembered) return;
    const t = setTimeout(() => endSession("TOKEN_EXPIRED"), Math.min(s.expiresAt - Date.now(), 2_147_000_000));
    return () => clearTimeout(t);
  }, [s?.token, s?.expiresAt, s?.remembered]);   // eslint-disable-line react-hooks/exhaustive-deps -- keyed on the session
  return s?.handle ?? null;
}
/** True while a new tab asks for its session with the refresh cookie. */
export function useRestoringSession() { useChanges(); return restoring; }
/** Why the last session ended (the 401's code), until a new sign-in or `clearSessionEnd`. */
export function useSessionEnd() { useChanges(); return ended; }
/** Signs out here and at the server: the bearer sign-out (it clears the refresh cookie); when the access token has run out
 *  (or the server refused it), the cookie alone ends the session (POST /api/platform/session/end). The session ends here
 *  whatever the server answers; a 401 keeps its reason. */
export async function signOutStaff() {
  lastPerson = null; arrival = null;   // SIGNIN-LANDING: whatever the server answers, the next sign-in starts afresh
  const s = read();   // the stand-in's per-tab copy too, which may not be in memory yet
  // Fresh break M1/m1: the browser's cookie may be another person's (signed in in another tab): then it is neither sent with
  // the sign-out (credentials omitted, so the server cannot clear it) nor used to end a session, and its mark stays.
  const mineCookie = cookieIsOf(s);
  let viaCookie = !staffToken() && mineCookie;
  if (staffToken()) {
    try { await staffApi("/platform/session/sign-out", { method: "POST", credentials: mineCookie ? "same-origin" : "omit" }); }
    catch (e) { viaCookie = mineCookie; if (!(e instanceof StaffApiError && e.status === 401)) drop(null, !mineCookie); }
  }
  if (viaCookie) { try { await fetch("/api/platform/session/end", { method: "POST", credentials: "same-origin", headers: { accept: "application/json", "x-requested-with": "XMLHttpRequest" } }); } catch { /* the cookie dies with its idle limit */ } }
  if (mineCookie) setMark(null);
  // Ended here unless a 401 ended it already (with its reason) or another session replaced it meanwhile.
  const now = read();
  if (now && now.handle === s?.handle) drop(null, !mineCookie);
}
/** A refused call: the server's plain reason (Problem Details `detail`), its code and field errors. */
export class StaffApiError extends Error {
  constructor(readonly status: number, readonly problem: Problem) { super(problem.detail ?? problem.title ?? `${status}`); }
  field(name: string) { return this.problem.fields?.[name] ?? null; }
}
/** One call to a staff route with the bearer token. A 401 ends the session here (the sign-in card shows again).
 *  `headers` (PF-21i): extra request headers, passed through as given (e.g. a create's Idempotency-Key). */
export async function staffApi<T>(path: string, init: { method?: string; json?: unknown; /** PF-18s part 2: a multipart body (the browser sets its type). */ form?: FormData; /** PF-10s: a CSV file sent as itself (Content-Type text/csv). */ csv?: Blob; headers?: Record<string, string>; /** PF-4br part 2: "omit" sends no cookie (a sign-out with another person's cookie in the browser). */ credentials?: RequestCredentials } = {}): Promise<T> {
  // PF-4br part 2: a remembered session whose token has run out (dormant) is refreshed first when the person has used the
  // page since; with no use since (a poll in an unattended tab) nothing is sent and the session stays as it is.
  const s = memory;
  if (s?.remembered && !live(s)) {
    if (usedAt <= s.issuedAt) throw new StaffApiError(401, { title: "Not sent", detail: "Waiting for you to come back to this page.", code: "SESSION_DORMANT" });
    // Break M2: a refresh the server could not answer (503, no network) leaves the token run out: nothing is sent without
    // it (a call with no token would only be refused); the page says to try again.
    if (!await refreshStaffToken()) {
      if (dormant()) throw new StaffApiError(503, { title: "Try again", detail: "Signing in could not be checked just now. Try again in a minute.", code: "SIGN_IN_PROVIDER_BUSY" });
      // Break r2 m4: the refresh ended the session here (refused, or another person's cookie): nothing more is sent.
      if (!memory) throw new StaffApiError(401, { title: "Sign in again", detail: "Please sign in again.", code: ended ?? "SIGN_IN_AGAIN" });
    }
  }
  return send<T>(path, init, true);
}
async function send<T>(path: string, init: Parameters<typeof staffApi>[1] = {}, retry: boolean): Promise<T> {
  const token = staffToken();
  const headers: Record<string, string> = { ...init.headers, accept: "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  if (init.json !== undefined) headers["content-type"] = "application/json";
  if (init.csv !== undefined) headers["content-type"] = "text/csv";
  const res = await fetch(`/api${path}`, { method: init.method ?? "GET", headers, ...(init.credentials ? { credentials: init.credentials } : {}), body: init.form ?? init.csv ?? (init.json === undefined ? undefined : JSON.stringify(init.json)) });
  const text = await res.text();
  const data: unknown = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (!res.ok) {
    const problem = problemOf(data, res.status);
    // Any 401 ends the session here, also one whose token expired before this call (break S1); a session that was
    // sent keeps the server's reason (AG-1-55: "You signed in on another device").
    // A late answer for a session already replaced (signed out, then someone signed in) leaves the new one alone (break m2).
    // PF-4br part 2: a remembered token that ran out just before the server read it is refreshed once and sent again.
    if (res.status === 401 && retry && token && problem.code === "TOKEN_EXPIRED" && memory?.remembered && staffToken() === token && await refreshStaffToken() && staffToken() !== token) return send<T>(path, init, false);
    if (res.status === 401 && staffToken() === token) { if (token) endSession(problem.code ?? "NOT_SIGNED_IN"); else setStaffToken(null); }
    throw new StaffApiError(res.status, problem);
  }
  return data as T;
}
/** Who is signed in: roles, permission keys and duties (`GET /api/platform/me`). */
export function useMe() {
  const token = useStaffToken();
  return useQuery({ queryKey: ["fo", "me", token], enabled: !!token, retry: false, queryFn: async () => Me.parse(await staffApi("/platform/me")) });
}
/** SE-2 (reviewer I3 on #6896): the person picker's staff sign-in for a staff-pages person (simulated-people.ts staffPages),
 *  by firm key and actor id through PF-4's local stand-in. Refused anywhere but PLATFORM_IDENTITY=local: the staff Home
 *  then shows the sign-in card, so the choice still lands on a page the person can use. */
export async function signInSimulatedStaff(firmKey: string, actorId: string): Promise<boolean> {
  try {
    const r = await staffApi<{ token: string; expiresIn: number }>("/platform/session/local", { method: "POST", json: { firmKey, actorId, secondStep: true } });
    // SE-2 round 3 (reviewer Nit 2): the person may have moved on while the sign-in was answered; the session is then dropped.
    if (getActor() !== actorId) return false;
    picker = { token: r.token, actorId };
    try { sessionStorage.setItem(PICKER_KEY, JSON.stringify(picker)); } catch { /* storage refused: the memory copy holds it */ }
    setStaffToken(r.token, r.expiresIn);
    settleArrival();   // SIGNIN-LANDING: the picker opens the person's own home itself (sign-in.tsx)
    return true;
  } catch { return false; }   // the local stand-in is off, or the person is not in this firm: the sign-in card says what to do
}
/** SE-2 round 2/3 (reviewer I1, breaker M1 on #6896): the token the person picker made and the person it was made for, kept
 *  for the tab. staffToken() withholds and ends that session whenever the current person is anyone else. A session made any
 *  other way (the staff sign-in card, a password) is not the picker's token and is kept whoever the person is. */
const PICKER_KEY = "xr-staff-by-picker";
let picker: { token: string; actorId: string } | null = null;
function pickerNow(): { token: string; actorId: string } | null {
  try { const kept = sessionStorage.getItem(PICKER_KEY); if (kept) { const k = JSON.parse(kept) as { token?: unknown; actorId?: unknown }; if (typeof k.token === "string" && typeof k.actorId === "string") return { token: k.token, actorId: k.actorId }; } } catch { /* memory copy only */ }
  return picker;
}
/** The person a picker-made token belongs to, or null when the token is not the picker's. */
function pickerOwnerOf(token: string): string | null { const p = pickerNow(); return p && p.token === token ? p.actorId : null; }
/** QA-1302 x SE-2: is this session handle the one the person picker made (local scaffolding for a simulated staff-pages
 *  person), never a firm sign-in? The case and client areas then keep the simulated frame and its picker (useFirmFrame). */
export const pickerMade = (handle: string | null) => !!handle && pickerOwnerOf(handle) !== null;
/** Ends the tab's session when, and only when, it is the one the picker made; forgets the picker's token either way. */
export function endPickerSession() {
  const made = pickerNow();
  try { sessionStorage.removeItem(PICKER_KEY); } catch { /* memory copy only */ }
  picker = null;
  const s = read(), now = s && live(s) ? s.token : null;
  if (made && now === made.token) endSession(null);
}
/** PF-4's local stand-in sign-in (the server refuses it unless PLATFORM_IDENTITY=local). */
export function useLocalSignIn() {
  const qc = useQueryClient();
  return async (firmKey: string, email: string) => {
    const r = await staffApi<{ token: string; expiresIn: number }>("/platform/session/local", { method: "POST", json: { firmKey, email, secondStep: true } });
    setStaffToken(r.token, r.expiresIn);
    for (const queryKey of STAFF_KEYS) await qc.invalidateQueries({ queryKey });
  };
}
