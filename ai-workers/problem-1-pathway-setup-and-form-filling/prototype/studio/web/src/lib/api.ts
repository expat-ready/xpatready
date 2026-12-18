// Calls to the studio API. The simulated persona travels as x-actor on every request; the server decides what that
// persona may do (duties) and refuses the rest with a plain reason, which screens show as feedback.
import { QueryClient, useMutation, useQuery, useQueryClient, type UseQueryOptions } from "@tanstack/react-query";
import * as React from "react";
import type { SessionView } from "../../../contracts/programs";
import { installMaintenanceWatch } from "./maintenance";
// QA-896 (R1.3): a signed-in staff member's session travels beside the simulated person on case calls (below). An import
// cycle (session.ts imports queryClient from here): safe because each side uses the other's export only inside a function,
// never while the module loads; keep it that way.
import { endSession, staffHandle, staffToken } from "../modules/platform/session";
// CL-A (QA-1330): an explicit Sign out (drafts.tsx onForget) ends every kept person at once (below). drafts.tsx imports
// session.ts, which imports this file: a cycle, so onForget is called only inside a function, never while modules load
// (CI part 13 on #7792: a suite that loads session.ts first met drafts.tsx's listener set before it was made).
import { onForget } from "./sync/drafts";

// PF-113 part 2 (concept BR-11): one observer notices the guard's 503 MAINTENANCE_MODE for every call the app makes.
if (typeof window !== "undefined") installMaintenanceWatch(window as unknown as Parameters<typeof installMaintenanceWatch>[0]);

// BK-4a (concept §3, P-484): `actor` is the one "current person" of the app. Only setActor changes it; the frame's notice
// names every change ("Now: <name> (simulated)"). A browser with no stored person acts as the Configuration author, as
// before BK-4 (P-484 (3): the sign-in page is a page, not a gate); `chosen` tells that apart from a person picked on purpose.
const stored = (() => { try { return localStorage.getItem("xr-actor"); } catch { return null; } })();
let actor = stored ?? "user-A";
let chosen = stored !== null;
const listeners = new Set<() => void>();
// QA-1302: on the firm's own pages (modules/platform/frame.tsx PlatformFrame, the case area's frame once signed in) the
// current person is the signed-in staff member, never the simulated one: the frame names them with actAsSession while a
// live session is in this browser, and only for that session's token (a newer sign-in, sign-out or an expired token gives
// the simulated person back at once). The server already runs every case call as the session (IJ-1); this keeps the page's
// own choices (officer or client view, the x-actor of other calls) the same person. The simulated picker and xr-actor
// stay the local copy's, untouched.
// Each mounted firm frame holds its own entry (two can be mounted at once); the newest holder counts, and one frame leaving
// never takes the person from another. A keeping holder (a case or client page, PlatformFrame keepsPage, QA-1302 option 1)
// also counts once its session ended under the page and while a new sign-in is being checked, until its frame puts the
// next holder in or unmounts (an explicit Sign out leaves the area): the page stays that person's in every render.
const holders: { token: string; id: string; keeps: boolean }[] = [];
const live = () => {
  const h = holders[holders.length - 1]; if (!h) return null;
  // `h.token` is the session's handle (PlatformFrame passes useStaffToken's), so it is compared with the handle, never the
  // current token: a refresh changes the token, not the handle, and the person stays (fresh review r1 Nit 1).
  return staffHandle() === h.token || h.keeps ? h : null;
};
const current = () => live()?.id ?? actor;
const viewers = new Set<() => void>();
/** QA-1302: act as the signed-in staff member (their case-side id, GET /api/platform/me actorId) on the firm's pages;
 *  returns the way to stop. Not a change of simulated person: no "Now:" notice, nothing stored. */
export function actAsSession(token: string, id: string, keeps = false): () => void {
  const mine = { token, id, keeps };
  if (!releaseHooked) { releaseHooked = true; onForget(releaseKept); }   // CL-A: never at module load (the cycle above)
  holders.push(mine);
  viewers.forEach((l) => l());
  return () => { const i = holders.indexOf(mine); if (i >= 0) { holders.splice(i, 1); viewers.forEach((l) => l()); } };
}
/** CL-A (QA-1330, bug cluster A): an explicit Sign out ends the kept person too, at once. A keeping holder (a case or
 *  client page whose session ended under it) stayed the current person until its frame unmounted, so the front door the
 *  Sign out opens (`/`, IR-12 BR-1, read in the same render) still found a "chosen" person and handed the signed-out
 *  visitor on to the simulated case area, whose case page then read "Your sign-in is no longer valid" with no way to
 *  sign in. Registered with the first holder (actAsSession), never at module load. The order among onForget's
 *  listeners does not matter: they all run in one task, and the front door is drawn in the render after them. A session
 *  that ends by itself (no Sign out) keeps its page as before (QA-1302 option 1). */
function releaseKept() {
  let changed = false;
  for (const h of holders) if (h.keeps) { h.keeps = false; changed = true; }
  if (changed) viewers.forEach((l) => l());
}
let releaseHooked = false;   // registered with the first holder (actAsSession): until then there is nobody to release
/** QA-1302: the signed-in staff member the firm's pages act as, or null (the simulated person). */
export const sessionPersonId = () => live()?.id ?? null;
/** QA-1302 (breaker B1): is this id the signed-in staff member the firm's pages act as? Staff a firm invited have no
 *  simulated id (their case-side id is their staff id), so every "is this firm staff / a known person" check on the case
 *  side asks this beside the simulated people list. */
export const isSessionPerson = (id: string | null | undefined) => !!id && id === sessionPersonId();
export const getActor = () => current();
/** QA-896: the headers of a case-side file fetch that does not go through api(): the simulated person, and the staff session
 *  when signed in (off a local copy the case door refuses a case route without one). */
export const caseHeaders = (): Record<string, string> => { const t = staffToken(); return t ? { "x-actor": current(), "x-staff-session": t } : { "x-actor": current() }; };
/** QA-1341 (FILM-MAJORS-FIX, BK-384 N4): the simulated person picked on purpose in this browser (sign-in page, header picker,
 *  hand-off), or null; never the signed-in staff member a firm frame acts as (getActor), so a page kept in a hidden
 *  workspace tab does not change its mind when another tab's firm frame starts acting as the session. */
export const pickedPerson = () => (chosen ? actor : null);
/** Was the current person chosen (signed in, picked, handed over), not the default of a browser with no stored person? */
export const personChosen = () => chosen || !!live();
/** QA-401 (P-456, P-484: a change of person by the picker or a hand-off is a login): every open page re-reads what it
 *  shows with the new person's rights. Answers read as the previous person are dropped at once (never shown, so a stale
 *  "Approve" cannot be pressed) and the pages on screen read again; a page whose key names the person was already safe. */
export function setActor(a: string) {
  const changed = a !== actor;
  actor = a; chosen = true; try { localStorage.setItem("xr-actor", a); } catch { /* private window */ }
  if (changed) void queryClient.resetQueries();
  listeners.forEach((l) => l());
}
/** BK-4a: hear every change of person (the frame's one notice); returns the way to stop listening. */
export function onActorChange(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
export function useActorId() { const [, force] = React.useState(0); React.useEffect(() => { const l = () => force((n) => n + 1); listeners.add(l); viewers.add(l); return () => { listeners.delete(l); viewers.delete(l); }; }, []); return current(); }

/** A refused request, from the server's Problem Details: a plain reason, and field errors to show on their fields. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly problem: { title?: string; errors?: { field: string; message: string }[]; existing?: any; existingId?: string } = {}) { super(message); }
  field(name: string) { return this.problem.errors?.find((e) => e.field === name)?.message ?? null; }
}
export async function api<T = any>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { "x-actor": current(), ...(init.headers as any) };
  // QA-896 (R1.3): on case calls (/runtime/*) a signed-in staff member's session goes too, as x-staff-session (never
  // Authorization, which is a link session's): the server then refuses a simulated person or case of another firm.
  // IJ-3: also the two case reads outside /runtime (the releases Open a case lists, the activity feed; api core.ts CASE_SIDE).
  const signedIn = path.startsWith("/runtime/") || /^\/(releases|activity)(\?|$)/.test(path) ? staffToken() : null;
  if (signedIn) headers["x-staff-session"] = signedIn;
  let body = init.body;
  if (init.json !== undefined) { headers["content-type"] = "application/json"; body = JSON.stringify(init.json); }
  const res = await fetch(`/api${path}`, { ...init, headers, body });
  const text = await res.text();
  const data = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  // IJ-3 (review r1 I1): the case door refuses a session it no longer knows (deactivated, signed out everywhere, or a
  // local copy restarted with a new signing key) with 401 SESSION_ENDED. The session ends here, as staffApi does, so the
  // next call goes as a signed-out person instead of failing again for the rest of the token's hour.
  if (res.status === 401 && signedIn && data?.code === "SESSION_ENDED" && staffToken() === signedIn) endSession("SESSION_ENDED");
  if (!res.ok) throw new ApiError(typeof data === "object" && (data?.detail || data?.message) ? (data.detail ?? (Array.isArray(data.message) ? data.message.join("; ") : data.message)) : `${res.status} ${res.statusText}`, res.status, typeof data === "object" && data ? data : {});
  return data as T;
}

/** A call refused by maintenance mode (the guard's 503 MAINTENANCE_MODE), from any of the app's error shapes. */
export const isMaintenanceError = (e: unknown) => { const x = e as { status?: number; problem?: { code?: unknown } } | null; return !!x && x.status === 503 && x.problem?.code === "MAINTENANCE_MODE"; };
export const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 2_000, refetchOnWindowFocus: false } } });
export function useApi<T = any>(key: unknown[], path: string | null, opts: Partial<UseQueryOptions<T>> = {}) {
  return useQuery<T>({ queryKey: key, queryFn: () => api<T>(path!), enabled: !!path, ...opts });
}
/** DEMO-MENU (Lead 43, follow-up to DEMO-OFF #5551): is the demo scaffolding served here? Off a local copy every
 *  /api/demo/* route is a bare 404, so the Demo menus and their buttons would only fail: they show only once
 *  GET /api/demo/status has answered (any answer but 404). While it is still asking, or when the request fails, they stay
 *  hidden, so a production page never flashes them. Asked once per page load. */
// IR-1 (CI on #5863): kept outside the query cache. The answer is the server's, not the person's, and setActor's
// resetQueries (QA-401) dropped it on every change of person, so the picker and the stand-in sign-in it now gates
// vanished until it was asked again (a page that read them at once saw none).
let demoOnAnswer: boolean | undefined;
let demoStatusLocal: boolean | undefined;   // STRAY-SIGNIN-GATE (review I1): the gate's reading of the same answer (useLocalCopy)
let demoOnAsking = false;
const demoOnSubs = new Set<() => void>();
const demoOnSubscribe = (f: () => void) => { demoOnSubs.add(f); return () => { demoOnSubs.delete(f); }; };
export function useDemoOn(): boolean {
  React.useEffect(() => {
    if (demoOnAnswer !== undefined || demoOnAsking) return;
    demoOnAsking = true;
    // CL-A (QA-1351): the server answers this to any known person, a case person too (main.ts DemoController, CaseRead);
    // it refused them 403 (not a configuration reader), one console error on every page a case person opened.
    void fetch("/api/demo/status", { headers: { "x-actor": actor } }).then((r) => [r.status !== 404, r.status !== 404 && r.status < 500 && r.status !== 204 && /json/i.test(r.headers.get("content-type") ?? "")], () => [false, false])
      .then(([on, local]) => { demoStatusLocal = local; demoOnAnswer = on; demoOnSubs.forEach((f) => f()); });
  }, []);
  return React.useSyncExternalStore(demoOnSubscribe, () => demoOnAnswer === true, () => false);
}
/** STRAY-SIGNIN-GATE (QA-1340, QA-1341): is this a local copy, for a gate? False for a 404 (off a local copy every /api/demo
 *  path is a bare 404, mounted before any guard: DEMO-OFF), for any 5xx and for a failed request (review I1: a 503 while the
 *  server warms up or is in maintenance, a 502 from a proxy: the safe side), and for an answer that is not our API's JSON
 *  (break m1, review N3: a firewall's 403 or a rate limiter's 429 in front of the server, an HTML page, an empty answer);
 *  true for our API's own JSON answer (200, or a local copy's own guard refusing the stored person, e.g. a case officer:
 *  G5); undefined while it is asked: a gate draws nothing. */
export function useLocalCopy(): boolean | undefined {
  useDemoOn();   // asks, once per page load
  return React.useSyncExternalStore(demoOnSubscribe, () => demoStatusLocal, () => undefined);
}
/** Who the simulated person is, for pages that show author-only things (QA-22; break m1, m3): `known` once the session
 *  answered or failed, or after 4 s without an answer, so a hung request never hides the page; `failed` when it is known
 *  but there is no person (an error or an empty answer), so pages use neutral words, not the non-author's. */
export function useSessionView() {
  const actorId = useActorId();
  const session = useApi<SessionView>(["session", actorId], "/session");
  const [late, setLate] = React.useState(false);
  React.useEffect(() => { setLate(false); const t = setTimeout(() => setLate(true), 4000); return () => clearTimeout(t); }, [actorId]);
  const known = session.isError || !session.isPending || late;
  const failed = known && !session.data?.actor;
  return { session, known, failed, canAuthor: (session.data?.actor?.duties ?? []).includes("author") };
}
/** `errorsInPlace` (MINOR-BATCH-R2, QA-286, QA-297): the screen shows the refusal where the person acted (under its field,
 *  or in its dialog), so no toast repeats it, and none is left beside the success toast after a retry succeeds. */
export function useAction<V = any, R = any>(fn: (v: V) => Promise<R>, opts: { success?: string | ((r: R) => string); invalidate?: unknown[][]; onDone?: (r: R) => void; errorsInPlace?: boolean } = {}) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation<R, Error, V>({
    mutationFn: fn,
    // PL-19 (breaker M1): a change to a combination's draft also refreshes its summary, which holds the one count of what
    // blocks release (tab badge, setup strip, Overview tile, Review and release) and the next step.
    onSuccess: (r) => { for (const k of opts.invalidate ?? [[]]) { void qc.invalidateQueries({ queryKey: k }); if ((k[0] === "combination" || k[0] === "config") && typeof k[1] === "string") void qc.invalidateQueries({ queryKey: ["combination-summary", k[1]] }); } if (opts.success) toast.push({ tone: "ok", text: typeof opts.success === "function" ? opts.success(r) : opts.success }); opts.onDone?.(r); },
    // PF-113 part 2 (BR-10, challenge m1): the maintenance page says it; no toast under it or after the return.
    onError: (e) => { if (isMaintenanceError(e) || opts.errorsInPlace) return; toast.push({ tone: "danger", text: e.message }); },
  });
}

// ------------------------------------------------------------------ toasts
type Toast = { id: number; tone: "ok" | "danger" | "info"; text: string; path: string };
const ToastCtx = React.createContext<{ push: (t: Omit<Toast, "id" | "path">) => void; list: Toast[]; drop: (id: number) => void } | null>(null);
const here = () => (typeof window === "undefined" ? "" : window.location.pathname);
/** QA-385 (WCAG 2.4.11): a refusal toast belongs to the page it was said on and to the try it refused. It closes when a
 *  success follows on that page (the corrected try), and it is not shown on another page, where it would cover that
 *  page's buttons for its 9 s with words about something else. `list` is read at render, against the page shown then. */
export const toastsShown = (all: Toast[], path: string) => all.filter((t) => t.tone !== "danger" || t.path === path);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [all, setAll] = React.useState<Toast[]>([]);
  const drop = React.useCallback((id: number) => setAll((l) => l.filter((t) => t.id !== id)), []);
  const push = React.useCallback((t: Omit<Toast, "id" | "path">) => {
    const id = Date.now() + Math.random(), path = here();
    // Review N3: a refusal said on another page is no longer shown, so it is dropped here and never takes a place in the four.
    setAll((l) => [...l.filter((x) => x.tone !== "danger" || (x.path === path && t.tone !== "ok")).slice(-3), { ...t, id, path }]);
    setTimeout(() => drop(id), t.tone === "danger" ? 9000 : 4500);
  }, [drop]);
  const value = React.useMemo(() => ({ push, drop, get list() { return toastsShown(all, here()); } }), [push, drop, all]);
  return React.createElement(ToastCtx.Provider, { value }, children);
}
export const useToast = () => React.useContext(ToastCtx)!;
