// PF-4ps (b2) (R1.62; concept BR-2, BR-6; P-584 (4)): the client's own session, a plane apart from the firm's staff and our
// own staff. The portal's token is kept under its own key (`xr-portal-session`), sent only by `portalApi` and only to
// /api/portal/*; it never touches `staffApi`, `lib/api.ts` or `xr-staff-session`, and staff pages never read it. Every
// portal answer lives under ["portal", …] and is dropped on sign-in, sign-out, any 401 and a change of firm key.
// Gap, named in the PR (Lead 36 on #5333, Q1): the token sits in sessionStorage (per tab) like the staff's, so page script can
// read it; CP-1-91 asks for a cookie page script cannot read. Row PF-4ps-ck moves it to an HttpOnly, Secure, SameSite cookie.
import * as React from "react";
import { queryClient } from "@/lib/api";
import { KEEPS_SESSION, problemOf, type Problem } from "./contract";

const KEY = "xr-portal-session";
type Stored = { token: string; expiresAt: number; firmKey: string };
let memory: Stored | null = null;   // kept too, so a browser that refuses storage keeps the session until the page reloads
let memoryOnly = false;
/** Why the last session ended (the server's code, or SIGNED_OUT, and its sentence), until a new sign-in. */
export type Ended = { code: string; detail?: string };
let ended: Ended | null = null;

function read(): Stored | null {
  let s: Stored | null = memory;
  if (!memoryOnly) try { const kept = sessionStorage.getItem(KEY); if (kept !== null) s = JSON.parse(kept) as Stored | null; } catch { /* storage refused */ }
  const fits = s && typeof s.token === "string" && typeof s.firmKey === "string" && typeof s.expiresAt === "number";
  if (fits && s!.expiresAt <= Date.now()) {   // expired while the page was closed: forget it and say so (review b2 Nit 3)
    memory = null; try { sessionStorage.removeItem(KEY); } catch { /* storage refused */ }
    ended = { code: "TOKEN_EXPIRED" };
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

/** A new session (sign-in, activation) or none. Either way no earlier answer survives. */
export function setPortalSession(s: { token: string; expiresIn: number; firmKey: string } | null) {
  memory = s ? { token: s.token, firmKey: s.firmKey, expiresAt: Date.now() + s.expiresIn * 1000 } : null;
  if (s) ended = null;
  try { if (memory) sessionStorage.setItem(KEY, JSON.stringify(memory)); else sessionStorage.removeItem(KEY); } catch { memoryOnly = true; }
  dropPortalAnswers();
  changed();
}
/** Ends the session here and keeps why, for the page to say. */
export function endPortalSession(code: string, detail?: string) { setPortalSession(null); ended = { code, detail }; changed(); }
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
    const t = setTimeout(() => endPortalSession("TOKEN_EXPIRED"), Math.min(s.expiresAt - Date.now(), 2_147_000_000));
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
    if (token && res.status === 401 && read()?.token === token && !KEEPS_SESSION.has(p.code ?? "")) endPortalSession(p.code ?? "NOT_SIGNED_IN", p.detail);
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
