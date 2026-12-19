// PF-31 (EXPERIENCE §2.13, the founder's choice of 23 Nov: tabs drawn inside the app, the console pattern of Salesforce's
// Service Console, Dynamics 365's multisession workspace and Zendesk's agent workspace): the workspace tab strip.
//  * Each open item is an app tab with its own router: its own address, scroll and form state. Only the active tab is shown;
//    the others stay mounted, so nothing typed is lost, but out of the document (each tab renders through a portal into its
//    own box, and only the active box is attached): the page has one main, one heading and one set of page tabs (Lead 13 on
//    #3193: hidden copies broke every page check that reads `main`, `h1` or a tab list). The address bar shows the active tab's address, so links,
//    refresh and Back still work.
//  * UI-10 (concept UI-SHELL-POLISH §11.4, P-1063, superseding "a menu link opens or focuses a tab"): only records open as
//    tabs: a case (with all its pages), a client and a lead (workspace-tabs.ts recordOf). A menu click, or any link to
//    another page (Home, a list, Tasks, settings, My account: F11), replaces the page: it shows in the one view, a tab the
//    row never draws. A link to a record opens its tab, or focuses the tab that already shows it: the same record never
//    opens twice. Ctrl/Cmd-click or middle-click on a record's link opens its tab in the background; on any other link the
//    browser keeps its own way (a browser tab).
//  * Open tabs come back after a reload (sessionStorage, per browser tab). At most 12 record tabs: opening a 13th closes the
//    least recently used unpinned one, with "Undo" in a message. A tab closes with its × (24 px), a middle-click, Delete on
//    the focused tab or Alt+Shift+W; its menu (right-click, Shift+F10) has Close, Close others, Close to the right, Close all,
//    Pin tab and Copy link; "Close all" is also a button from 3 tabs. A pinned tab stays first with a pin icon. A tab with
//    unsaved changes shows a dot and asks before it closes. Alt+PageDown / Alt+PageUp move between tabs (browsers keep
//    Ctrl+W, Ctrl+Tab and Ctrl+PageDown).
//  * The row shows while a record is open, at every width; tabs that do not fit fold into "+N" (a list). It is navigation
//    between addresses, so it is `nav "Open items"` with `aria-current="page"` on the shown item, not ARIA tabs (APG: tabs
//    switch panels inside one page; a second tablist also collided with every page's own tabs). Arrow keys, Home and End
//    move along it.
import * as React from "react";
import { createPortal } from "react-dom";
import { createPath, NavigationType, parsePath, Router, type To } from "react-router-dom";
import { fitCount, isRecord, isSettingsPage, itemOf, joinKept, listOf, offRow, onceEach, oneView, recordOf, recordTitle, roomFrom, rowOf, sameItem, TAB_CAP, type Tab } from "./workspace-tabs";
export { isRecord, isSettingsPage, itemOf, joinKept, offRow, recordOf, TAB_CAP, type Tab };
import { Pin, X } from "lucide-react";
import { TabMenu, type TabMenuItem } from "./workspace-tab-menu";
import { anyDraft, discardDraft, draftsAt, onForget, useDraftTick } from "@/lib/sync/drafts";
import { onStaffChange, sessionEndReason, staffScope } from "@/modules/platform/session";
import { cn } from "@/lib/utils";
import { queryClient, useActorId } from "@/lib/api";
import { ErrorPage } from "@/components/error-page";   // IR-12 BR-7
import { rootTargetNow } from "@/modules/front-door/target";
import { homePageHref, isFrontDoor } from "@/modules/front-door/root";   // IR-12 BR-1: "Go to your home"

const STORE = "xr.workspace.v1";
/** Whose tabs these are (break B1): the staff member (staffScope()), or "local" where no staff session applies (Product
 *  Studio and the case area run on simulated people). Each owner keeps its own list (`xr.workspace.v1:<owner>`), so signing
 *  out never overwrites the person's tabs, and the same person signing in again gets them back. */
const ownerNow = () => staffScope() ?? "local";
const storeOf = (owner: string) => `${STORE}:${owner}`;
/** After Sign out on purpose and until the next sign-in: no tab list is kept (not even a signed-out one, so no staff page's
 *  address lands in the "local" list of the areas without a staff session). */
const NOBODY = "\u0000signed-out";
/** Who a page runs as (BR-1): the case area with its client pages acts as the simulated case person (its links set it),
 *  so a link into or out of it changes the person, and the workspace never opens it as an in-app tab (a background tab
 *  would change who you are); Ctrl-click opens a browser tab, as before PF-31. Sign-in, the link page and the demo inbox
 *  are each their own. Every other page (the Studio, every firm staff page: /platform, /front-office, /home, /account,
 *  /settings, …) is one area (review on 2fd5352aa: naming only /platform and /front-office as staff cut My account's links
 *  out of open-or-focus). */
const personAreaOf = (path: string) => { const p = itemOf(path); return /^\/(cases|clients)(\/|$)/.test(p) ? "cases" : PUBLIC.test(p) || isFrontDoor(p) ? p : "app"; };   // IR-12 BR-3: the front door `/` is public
/** Pages for people outside the firm, or before anyone is signed in (breaker N1 on 30ab3cde2): never an in-app tab of a
 *  staff or Studio workspace; a link to one keeps the browser's way. */
const STAFF = /^\/(platform|front-office|home|account|settings)(\/|$)/;
const PUBLIC = /^\/(sign-in|sign-up|sign|link|inbox|pricing|book|invitation|front-office\/web-form|money\/pay|trust)(\/|$)/;   // FO-6cs: /sign/<token>, the client's signing page; FO-7s2 part 2: /money/pay/<token>, the client's pay page
/** A client's link whose address holds its token (FO-6cs signing, FO-7s2 part 2 paying): never stored in a tab list, never takes over the shown tab. */
const SIGN_LINK = /^\/(sign|money\/pay)(\/|$)/;
const here = () => window.location.pathname + window.location.search + window.location.hash;
const newId = () => Math.random().toString(36).slice(2, 10);
/** Until a page names itself: the address's last part in words. ROUTE-ERROR-RESIDUALS (ADOPT-03 break M3): a part that does
 *  not decode (`/c/%E0%A4%A`) reads as "Page", as where.ts reads it raw, so the page draws its own not-found state. */
const guess = (path: string) => {
  const last = itemOf(path).split("/").filter(Boolean).pop();
  if (!last) return "Home";
  let words: string; try { words = decodeURIComponent(last); } catch { return "Page"; }
  return words.replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase());
};

/** A message under the row; `undo` (UI-10): the tab a 13th closed, and the one that opened it. */
type Notice = { text: string; undo?: { tab: Tab; at: number; opened: string; was: string } };
type Ws = { tabs: Tab[]; active: string; notice: Notice | null; activate: (id: string) => void; close: (id: string) => void; closeMany: (ids: string[]) => void; pin: (id: string, on: boolean) => void; undo: () => void; say: (text: string) => void; dismiss: () => void; dirty: Set<string>; mounted: Set<string> };
const WsCtx = React.createContext<Ws | null>(null);
type TabApi = { id: string; active: boolean; leave: (path: string) => void; setTitle: (t: string | null, page: boolean) => void; setDirty: (owner: string, d: boolean, discard?: () => void) => void };
const TabCtx = React.createContext<TabApi | null>(null);
/** Inside a workspace tab: whether it is the one shown (dialogs and panels of a hidden tab stay closed). True outside one. */
export const useTabActive = () => React.useContext(TabCtx)?.active ?? true;
/** A record's tab is done (its panel closed or saved): go to `path`. When another tab already shows it (the list the record
 *  was opened from), this tab closes and that one comes forward; otherwise this tab moves there (review M2). */
export function useLeaveTab(): ((path: string) => void) | null { return React.useContext(TabCtx)?.leave ?? null; }
/** Focus the tab of `id` in the shown strip (after a close or a keyboard move, review S4). Only the shown tab's box is in the
 *  document, so the one strip found is the shown one (UI-10: with the view shown, a record's tab sits in the view's strip). */
const focusTab = (id: string) => requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-workspace-strip] [data-ws-tab="${id}"]`)?.focus({ preventScroll: true }));   // the page keeps the tab's own scroll place (the row may have scrolled away: a case page)
/** A page names its tab ("Office: Calgary"); without one the frame's place line names it (`fromFrame`). */
export function useTabTitle(title: string | null, fromFrame = false) {
  const t = React.useContext(TabCtx);
  React.useEffect(() => { if (!t) return; t.setTitle(title, !fromFrame); return () => { if (!fromFrame) t.setTitle(null, true); }; }, [t, title, fromFrame]);
}
/** A form marks its tab as holding unsaved changes; `discard` runs when the person closes the tab anyway. */
export function useTabDirty(dirty: boolean, discard: () => void) {
  const t = React.useContext(TabCtx), owner = React.useId(), d = React.useRef(discard);
  d.current = discard;
  React.useEffect(() => { t?.setDirty(owner, dirty, () => d.current()); return () => t?.setDirty(owner, false); }, [t, owner, dirty]);
}

/** A kept tab is used only when well formed (break m1: a bad title blanked the app) and an app address (not "//host"). */
const keptTab = (t: unknown): t is { id: string; path: string; title: string } => {
  const x = t as { id?: unknown; path?: unknown; title?: unknown } | null;
  return !!x && typeof x.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(x.id) && typeof x.path === "string" && x.path.startsWith("/") && !x.path.startsWith("//") && x.path.length <= 2000 && typeof x.title === "string";
};
/** A kept tab's flag, only when true: `pinned` (UI-10). */
const keptFlags = (t: unknown) => { const { pinned, used } = t as { pinned?: unknown; used?: unknown }; return { ...(pinned === true ? { pinned: true } : {}), ...(typeof used === "number" && Number.isFinite(used) ? { used } : {}) }; };   // breaker S2: a reload keeps the order tabs were used in
/** UI-10: a full load (or a list kept before UI-10, with a tab per page) keeps every record tab and one view. */
const records = (ts: Tab[]) => ts.filter((t) => !offRow(t)).length;
const FULL = `${TAB_CAP} tabs are open, the most at once, and each is pinned or has unsaved changes. Close one to open another.`;
/** One owner's kept tabs (well formed only, each id once). */
function keptTabsOf(owner: string): Tab[] {
  try {
    const s = JSON.parse(sessionStorage.getItem(storeOf(owner)) ?? "null") as { tabs?: unknown } | null;
    return Array.isArray(s?.tabs) ? onceEach(s.tabs.filter(keptTab)).slice(0, TAB_CAP + 1).map((t) => ({ id: t.id, path: t.path, title: t.title.slice(0, 200), nav: 0, type: NavigationType.Pop, scroll: 0, ...keptFlags(t) })) : [];
  } catch { return []; }
}
/** The tabs kept in this browser tab, only when they are this session's (break B1: never the last person's). */
type Load = { tabs: Tab[]; active: string; dropped: boolean | "full" };
function load(): Load {
  let tabs: Tab[] = [], keptActive: unknown = null;
  try {
    const s = JSON.parse(sessionStorage.getItem(storeOf(ownerNow())) ?? "null") as { tabs?: unknown } | null;
    keptActive = (s as { active?: unknown } | null)?.active ?? null;
    if (s && Array.isArray(s.tabs))
      tabs = onceEach(s.tabs.filter(keptTab)).slice(0, TAB_CAP + 1).map((t) => ({ id: t.id, path: t.path, title: t.title.slice(0, 200), nav: 0, type: NavigationType.Pop, scroll: 0, ...keptFlags(t) }));
  } catch { /* none kept */ }
  tabs = oneView(tabs, new Set(typeof keptActive === "string" ? [keptActive] : []));   // UI-10: a list kept before UI-10 had a tab per page
  const top = Math.max(0, ...tabs.map((t) => t.used ?? 0));
  tabs.forEach((t, i) => { t.used = t.id === keptActive ? top + tabs.length + 1 : t.used ?? i; });   // breaker S2: kept order first; a list kept before it, by position
  const cur = here(), same = tabs.find((t) => sameItem(t.path, cur)), usr = (window.history.state as { usr?: unknown } | null)?.usr ?? null;   // a reload keeps the entry's router state
  if (same) { same.path = cur; same.state = usr; same.used = top + tabs.length + 2; return { tabs, active: same.id, dropped: false }; }   // review r2 I1: the tab a load shows is the most recent
  // Lead 13: an address typed or opened in this browser tab shows there, as a browser does (it never stacks a new tab on
  // every page load). UI-10: a page that is not a record replaces the view's page; a record gets its own tab.
  if (!isRecord(cur)) {
    // FO-6cs (review round 2 nit): a client's signing link never takes over the kept view (its own tab is never stored);
    // IR-12 (break m4): nor does the front door while it shows the landing (a signed-in person's `/` hands over in that tab).
    const view = SIGN_LINK.test(itemOf(cur)) || (isFrontDoor(itemOf(cur)) && rootTargetNow() === null) ? undefined : tabs.find(offRow);
    if (view) { view.path = cur; view.title = guess(cur); view.state = usr; return { tabs, active: view.id, dropped: false }; }
    const v: Tab = { id: newId(), path: cur, title: guess(cur), nav: 0, type: NavigationType.Pop, scroll: 0, state: usr };
    return { tabs: [...tabs, v], active: v.id, dropped: false };
  }
  const t: Tab = { id: newId(), path: cur, title: guess(cur), nav: 0, type: NavigationType.Pop, scroll: 0, state: usr, used: top + tabs.length + 2 };
  let dropped: Load["dropped"] = false;
  if (records(tabs) >= TAB_CAP) {   // break M2: at the cap, a tab without unsaved changes makes room, and the person is told
    const free = roomFrom(tabs, "", (x) => !!draftsAt(itemOf(x.path)).length);   // breaker M3: never a pinned tab, never one with unsaved changes
    if (!free) {   // every one is pinned or unsaved: the record's list shows in the view instead, and the person is told
      const list = listOf(cur), view = tabs.find(offRow);
      window.history.replaceState({ ...(window.history.state ?? {}), usr: null }, "", list);
      if (view) { view.path = list; view.title = guess(list); view.state = null; return { tabs, active: view.id, dropped: "full" }; }
      const v: Tab = { id: newId(), path: list, title: guess(list), nav: 0, type: NavigationType.Pop, scroll: 0 };
      return { tabs: [...tabs, v], active: v.id, dropped: "full" };
    }
    tabs.splice(tabs.indexOf(free), 1); dropped = true;
  }
  return { tabs: [...tabs, t], active: t.id, dropped };
}

/** Replaces BrowserRouter: one router per open tab; `children` (the app's routes) render once in each. */
export function WorkspaceRouter({ children }: { children: React.ReactNode }) {
  const [{ tabs, active, dropped }, setWs] = React.useState<{ tabs: Tab[]; active: string; dropped?: Load["dropped"] }>(load);
  const [notice, setNotice] = React.useState<Notice | null>(dropped === "full" ? { text: FULL } : dropped ? { text: `${TAB_CAP} tabs were open, the most at once, so one was closed to show this page.` } : null);
  const usedNow = React.useRef(Math.max(TAB_CAP + 2, ...tabs.map((t) => t.used ?? 0)) + 1);   // UI-10: the order tabs were last shown in (least recently used makes room)
  const [mounted, setMounted] = React.useState(() => new Set([active]));
  const mountedNow = React.useRef(mounted);   // QA-1078: mounted tabs keep their page when kept tabs join
  React.useEffect(() => { mountedNow.current = mounted; }, [mounted]);
  const dirtyOwners = React.useRef(new Map<string, Map<string, () => void>>());
  const slot = React.useRef<HTMLDivElement>(null);   // where the shown tab's box is attached
  const shownOwner = React.useRef(ownerNow());        // whose tabs these are (kept under their key)
  const [dirty, setDirtySet] = React.useState(new Set<string>());
  const now = React.useRef({ tabs, active });
  now.current = { tabs, active };

  React.useEffect(() => {
    // The signed-out list ("local": the Studio and the case area) never keeps a staff page's address (breaker m1 on 30ab3cde2:
    // a reload after Sign out wrote it there).
    // FO-6cs (review I1): the client's signing page is never kept in any list: its address holds the link's token.
    const kept = (shownOwner.current === "local" ? tabs.filter((t) => !STAFF.test(itemOf(t.path))) : tabs).filter((t) => !SIGN_LINK.test(itemOf(t.path)) && !isFrontDoor(itemOf(t.path)));   // IR-12 (break m4): the front door is never a kept tab
    // PF-4bs3b (d): a public page's "#…" is a link's secret (/sign-in/callback#code=, /invitation#t=): kept without it.
    if (shownOwner.current !== NOBODY) try { sessionStorage.setItem(storeOf(shownOwner.current), JSON.stringify({ tabs: kept.map(({ id, path, title, pinned, used }) => ({ id, path: PUBLIC.test(itemOf(path)) ? path.split("#")[0] : path, title, ...(pinned ? { pinned } : {}), ...(used ? { used } : {}) })), active })); } catch { /* not kept */ }
  }, [tabs, active]);
  React.useEffect(() => { setMounted((m) => (m.has(active) ? m : new Set(m).add(active))); }, [active]);
  // A tab coming forward reads its stale answers again, as a page did when it mounted before PF-31 (the app's staleTime,
  // 2 s; it keeps refetch-on-focus off): what was typed and the scroll stay, only the server's data is fresh (Lead 13: a
  // Terms tab opened earlier came back with its first page of acceptances from before).
  const firstShow = React.useRef(true);
  React.useEffect(() => { if (firstShow.current) { firstShow.current = false; return; } void queryClient.refetchQueries({ type: "active", stale: true }); }, [active]);
  React.useEffect(() => { if (!notice || notice.undo) return; const t = setTimeout(() => setNotice(null), 6000); return () => clearTimeout(t); }, [notice]);   // breaker m3 (WCAG 2.2.1): a message with Undo stays until the next one

  // Each history entry keeps its router state ({ ws, usr }, as BrowserRouter keeps `usr`): Back and a reload give a page the
  // state it stamped (Lead 13: the activity log's owner stamp, BR-13, was lost and Back after another sign-in kept filters).
  const show = React.useCallback((id: string, path?: string, how: "push" | "replace" = "push", state?: unknown) => {
    const { tabs: ts, active: a } = now.current;
    const to = ts.find((t) => t.id === id); if (!to) return;
    const next = path ?? to.path, scroll = window.scrollY;
    const used = ++usedNow.current;
    setWs((s) => ({ active: id, tabs: s.tabs.map((t) => (t.id === a && t.id !== id ? { ...t, scroll } : t.id === id ? { ...t, used, path: next, ...(path ? { state: state ?? null } : {}), nav: t.nav + (path ? 1 : 0), type: path ? NavigationType.Push : t.type } : t)) }));
    now.current = { tabs: ts.map((t) => (t.id === id ? { ...t, path: next, used } : t)), active: id };   // UI-10: a close right after (a record's redirect) reads who is shown now
    if (next !== here() || path) window.history[how === "push" && next !== here() ? "pushState" : "replaceState"]({ ws: id, usr: (path ? state : to.state) ?? null }, "", next);
    if (id !== a) requestAnimationFrame(() => window.scrollTo(0, to.scroll));
  }, []);
  /** A tab may leave what it shows: nothing unsaved, or the person agrees to discard it (then it is discarded). Break M2: a
   *  tab not mounted since a reload still has its stored draft. */
  const mayDiscard = React.useCallback((tab: Tab, ask: string) => {
    const owners = dirtyOwners.current.get(tab.id), kept = draftsAt(itemOf(tab.path));
    if (!owners?.size && !kept.length) return true;
    if (!window.confirm(ask)) return false;
    for (const discard of owners?.values() ?? []) discard();
    for (const k of kept) discardDraft(k);
    return true;
  }, []);
  /** Whether a tab holds unsaved changes (mounted, or a stored draft at its address: break M2). */
  const unsaved = React.useCallback((t: Tab) => !!dirtyOwners.current.get(t.id)?.size || !!draftsAt(itemOf(t.path)).length, []);
  /** Adds a tab (a record's, or the view) and shows it unless `background`. UI-10: a 13th record tab closes the least
   *  recently used unpinned one, with "Undo" in the message; when every tab is pinned, shown or unsaved, nothing opens. */
  const add = React.useCallback((path: string, background: boolean, state?: unknown) => {
    const { tabs: ts, active: a } = now.current;
    let rest = ts, undo: Notice["undo"] | undefined;
    if (isRecord(path) && records(ts) >= TAB_CAP) {
      const out = roomFrom(ts, a, unsaved);
      if (!out) { setNotice({ text: FULL }); return null; }
      rest = ts.filter((t) => t.id !== out.id); undo = { tab: out, at: ts.indexOf(out), opened: "", was: a };
      setMounted((m) => { const c = new Set(m); c.delete(out.id); return c; });
    }
    const t: Tab = { id: newId(), path, title: guess(path), nav: 0, type: NavigationType.Push, scroll: 0, state: state ?? null, used: ++usedNow.current };   // breaker S1: a tab opened in the background is not the next to go
    now.current = { ...now.current, tabs: [...rest, t] };
    setWs((s) => ({ ...s, tabs: [...rest, t] }));
    setMounted((m) => new Set(m).add(t.id));
    if (undo) setNotice({ text: `At most ${TAB_CAP} tabs: “${undo.tab.title}” was closed.`, undo: { ...undo, opened: t.id } });
    if (!background) show(t.id);
    return t;
  }, [show, unsaved]);
  /** UI-10: a page that is not a record replaces the view: a new view takes the old one's place (its own router, as a new
   *  tab had before UI-10, so the old page never lingers while the new one's code loads: ADOPT-03, QA-860). The same page
   *  only moves (its filters in the address). Unsaved changes on the page being replaced are asked about first. */
  const toView = React.useCallback((path: string, how: "push" | "replace" = "push", state?: unknown) => {
    const { tabs: ts, active: a } = now.current, view = ts.find((t) => t.id === a && offRow(t)) ?? ts.find(offRow);   // the shown page's own tab first
    if (!view) { add(path, false, state); return; }
    if (sameItem(view.path, path)) { show(view.id, path, how, state); return; }
    if (!mayDiscard(view, "This page has unsaved changes. Leave it and discard them?")) return;
    const v: Tab = { id: newId(), path, title: guess(path), nav: 0, type: NavigationType.Push, scroll: 0, state: state ?? null, used: ++usedNow.current }, scroll = window.scrollY;
    now.current = { tabs: ts.map((t) => (t.id === view.id ? v : t)), active: v.id };
    setWs((s) => ({ active: v.id, tabs: s.tabs.map((t) => (t.id === view.id ? v : t.id === a ? { ...t, scroll } : t)) }));
    setMounted((m) => { const c = new Set(m); c.delete(view.id); return c.add(v.id); });
    window.history[how === "push" ? "pushState" : "replaceState"]({ ws: v.id, usr: state ?? null }, "", path);
    requestAnimationFrame(() => window.scrollTo(0, 0));
  }, [add, show, mayDiscard]);
  const open = React.useCallback((path: string, focus: boolean) => {
    const has = now.current.tabs.find((t) => !offRow(t) && sameItem(t.path, path));
    if (has) { if (focus) show(has.id, path); return; }
    if (isRecord(path)) { add(path, !focus); return; }
    if (focus) toView(path);
  }, [show, add, toView]);
  /** Which tab comes forward when `gone` close: the nearest one the row draws (right, then left), else the view, else a new
   *  view on the closed record's list (review N1 on #7572: never a page out of sight). */
  const after = (ts: Tab[], gone: Set<string>, from: Tab) => {
    const row = rowOf(ts), i = row.findIndex((t) => t.id === from.id), left = row.filter((t) => !gone.has(t.id));
    const near = row.slice(i + 1).find((t) => !gone.has(t.id)) ?? row.slice(0, Math.max(0, i)).reverse().find((t) => !gone.has(t.id)) ?? left[0];
    return near ?? ts.find((t) => offRow(t) && !gone.has(t.id)) ?? null;
  };
  /** Closes tabs (one asked about at a time is enough: one question for all with unsaved changes). */
  const closeMany = React.useCallback((ids: string[], ask?: string) => {
    const { tabs: ts, active: a } = now.current;
    const going = ts.filter((t) => ids.includes(t.id) && !offRow(t));
    if (!going.length) return;
    const unsavedOnes = going.filter(unsaved);
    if (unsavedOnes.length) {
      if (!window.confirm(ask ?? (unsavedOnes.length === 1 ? (going.length === 1 ? "This tab has unsaved changes. Close it and discard them?" : `“${unsavedOnes[0].title}” has unsaved changes. Close it and discard them?`) : `${unsavedOnes.length} tabs have unsaved changes. Close them and discard the changes?`))) return;
      for (const t of unsavedOnes) { for (const discard of dirtyOwners.current.get(t.id)?.values() ?? []) discard(); for (const k of draftsAt(itemOf(t.path))) discardDraft(k); }
    }
    const gone = new Set(going.map((t) => t.id)), rest = ts.filter((t) => !gone.has(t.id));
    setNotice((n) => (n?.undo && gone.has(n.undo.opened) ? null : n));   // review r2 I2: an Undo whose new tab is closed has nothing to undo
    setMounted((m) => { const c = new Set(m); for (const id of gone) c.delete(id); return c; });
    if (!gone.has(a)) { now.current = { ...now.current, tabs: rest }; setWs((s) => ({ ...s, tabs: s.tabs.filter((t) => !gone.has(t.id)) })); focusTab(a); return; }   // round 2 Should 2: focus stays on the strip
    const from = ts.find((t) => t.id === a)!, n = after(ts, gone, from);
    if (!n) { const v: Tab = { id: newId(), path: listOf(from.path), title: guess(listOf(from.path)), nav: 0, type: NavigationType.Push, scroll: 0, used: ++usedNow.current }; now.current = { tabs: [...rest, v], active: v.id }; setWs({ tabs: [...rest, v], active: v.id }); setMounted((m) => new Set(m).add(v.id)); window.history.pushState({ ws: v.id, usr: null }, "", v.path); window.scrollTo(0, 0); return; }
    const used = ++usedNow.current, shown = rest.map((t) => (t.id === n.id ? { ...t, used } : t));
    now.current = { tabs: shown, active: n.id }; setWs({ tabs: shown, active: n.id });
    window.history.pushState({ ws: n.id, usr: n.state ?? null }, "", n.path); requestAnimationFrame(() => window.scrollTo(0, n.scroll)); if (!offRow(n)) focusTab(n.id);
  }, [unsaved]);
  const close = React.useCallback((id: string) => closeMany([id]), [closeMany]);
  const pin = React.useCallback((id: string, on: boolean) => { const ts = now.current.tabs.map((t) => (t.id === id ? { ...t, pinned: on || undefined } : t)); now.current = { ...now.current, tabs: ts }; setWs((s) => ({ ...s, tabs: ts })); focusTab(id); }, []);
  /** "Undo" after a 13th tab: the closed tab comes back where it was, and the tab that closed it goes (when it has nothing unsaved). */
  const undo = React.useCallback(() => {
    const u = notice?.undo; setNotice(null); if (!u) return;
    const { tabs: ts } = now.current, opened = ts.find((t) => t.id === u.opened);
    if (!opened) return;   // review r3 I1: Undo is live only while the tab that made room is open
    if (opened && unsaved(opened)) { setNotice({ text: "The new tab has unsaved changes, so it stays open. Close a tab to bring the other back." }); return; }
    const rest = ts.filter((t) => t.id !== u.opened), back = [...rest.slice(0, u.at), u.tab, ...rest.slice(u.at)];
    if (back.some((t) => t !== u.tab && sameItem(t.path, u.tab.path))) { setNotice({ text: `“${u.tab.title}” is open already.` }); return; }
    if (records(rest) >= TAB_CAP) { setNotice({ text: `${TAB_CAP} tabs are open again, so “${u.tab.title}” cannot come back. Close a tab, then open it again.` }); return; }   // breaker M2: Undo never makes a 13th
    now.current = { ...now.current, tabs: back }; setWs((s) => ({ ...s, tabs: back }));
    setMounted((m) => { const c = new Set(m); c.delete(u.opened); return c; });
    show(u.tab.id);
  }, [notice, unsaved, show]);
  /** A move inside a tab: another tab that shows the item is focused instead (the same record never opens twice). UI-10: in
   *  the shown tab, a link to a record opens that record's tab, and a record's link to any other page shows it in the view
   *  (a redirect, `replace`, also closes the record's tab: the record sent the person away). */
  const move = React.useCallback((id: string, to: To, how: "push" | "replace", state?: unknown) => {
    const path = typeof to === "string" ? to : createPath(to), { tabs: ts, active: a } = now.current;
    const other = ts.find((t) => t.id !== id && (sameItem(t.path, path) && (!offRow(t) || !isRecord(path))));
    if (other) { show(other.id, path, how, state); return; }
    const self = ts.find((t) => t.id === id);
    if (self && id === a && !sameItem(self.path, path) && (isRecord(path) || !offRow(self))) {
      if (isRecord(path)) { add(path, false, state); return; }
      if (how === "replace") { toView(path, "push", state); closeMany([id]); return; }
      toView(path, "push", state); return;
    }
    // ADOPT-04 (review r1 I2): a move to another page is a transition, so a page whose chunk is still loading keeps the current
    // page and its frame on screen. A change of query or hash on the same page stays immediate: a filter or box that reads the
    // address must show its new value at once (check_pf117_staff_browser: Show deactivated).
    const update = () => setWs((s) => ({ ...s, tabs: s.tabs.map((t) => (t.id === id ? { ...t, path, state, nav: t.nav + 1, type: how === "push" ? NavigationType.Push : NavigationType.Replace } : t)) }));
    const samePage = ts.find((t) => t.id === id)?.path.split(/[?#]/)[0] === path.split(/[?#]/)[0];
    if (samePage) update(); else React.startTransition(update);
    if (id === now.current.active) window.history[how === "push" ? "pushState" : "replaceState"]({ ws: id, usr: state ?? null }, "", path);
  }, [show, add, closeMany, toView]);
  const leave = React.useCallback((id: string, path: string) => {
    const other = now.current.tabs.find((t) => t.id !== id && sameItem(t.path, path));
    const self = now.current.tabs.find((t) => t.id === id);
    if (!other && self && !offRow(self) && !isRecord(path)) { toView(path); closeMany([id]); return; }   // UI-10: a record's tab is done; the page shows in the view
    if (!other) { move(id, path, "replace"); return; }
    // This tab goes and the other comes forward in one step (no neighbour flashes in between).
    const scroll = other.scroll, rest = now.current.tabs.filter((t) => t.id !== id);
    now.current = { tabs: rest, active: other.id };
    setWs((s) => ({ active: other.id, tabs: s.tabs.filter((t) => t.id !== id).map((t) => (t.id === other.id ? { ...t, path, state: null, nav: t.nav + 1, type: NavigationType.Push } : t)) }));
    setMounted((m) => { const c = new Set(m); c.delete(id); return c; });
    window.history.pushState({ ws: other.id, usr: null }, "", path);
    requestAnimationFrame(() => window.scrollTo(0, scroll));
    focusTab(other.id);   // round 2 Should 1: the closed panel's focus goes to the tab that comes forward, not to <body>
  }, [move, closeMany, toView]);

  // Back and Forward: the record's tab comes forward for a record's address (opened again if it was closed), the view for
  // any other page (review I1 on #7572: an older page's entry never moves a record's tab).
  React.useEffect(() => {
    const pop = () => {
      const cur = here(), { tabs: ts, active: a } = now.current, usr = (window.history.state as { usr?: unknown } | null)?.usr ?? null;
      const t = isRecord(cur) ? ts.find((x) => !offRow(x) && sameItem(x.path, cur)) : ts.find((x) => x.id === a && offRow(x)) ?? ts.find(offRow);
      if (!t) {
        let rest = ts;
        if (isRecord(cur) && records(ts) >= TAB_CAP) {   // breaker M1: Back to a closed record never makes a 13th tab
          const out = roomFrom(ts, a, unsaved), back = ts.find((x) => x.id === a);
          if (!out) { setNotice({ text: FULL }); if (back) window.history.pushState({ ws: back.id, usr: back.state ?? null }, "", back.path); return; }
          rest = ts.filter((x) => x.id !== out.id); setMounted((m) => { const c = new Set(m); c.delete(out.id); return c; });
        }
        const n: Tab = { id: newId(), path: cur, title: guess(cur), nav: 0, type: NavigationType.Pop, scroll: 0, state: usr, used: ++usedNow.current };
        const out = ts.find((x) => !rest.includes(x));
        if (out) setNotice({ text: `At most ${TAB_CAP} tabs: “${out.title}” was closed.`, undo: { tab: out, at: ts.indexOf(out), opened: n.id, was: a } });   // review r2 N2: with Undo
        now.current = { tabs: [...rest, n], active: n.id }; setWs({ tabs: [...rest, n], active: n.id }); setMounted((m) => new Set(m).add(n.id)); return;
      }
      const used = ++usedNow.current;
      setWs((s) => ({ active: t.id, tabs: s.tabs.map((x) => (x.id === t.id ? { ...x, used, path: cur, state: usr, nav: x.nav + 1, type: NavigationType.Pop } : x)) }));
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [unsaved]);
  // Links: inside a workspace frame, Ctrl/Cmd/middle-click opens a background tab; a menu or record link opens or focuses one.
  React.useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || !a.closest("[data-workspace]") || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.origin !== window.location.origin || /^\/api\//.test(a.pathname)) return;   // a file or API link is not an app page
      const path = a.pathname + a.search + a.hash;
      if (personAreaOf(path) !== personAreaOf(here())) return;   // another area runs as another person: the browser's own way (Lead 13)
      const background = (e.type === "auxclick" ? e.button === 1 : e.button === 0 && (e.ctrlKey || e.metaKey) && !e.shiftKey) && isRecord(path);   // UI-10: only a record opens a tab; any other page keeps the browser's way
      const opens = e.type === "click" && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && !!a.closest("[data-workspace-open]");
      if (!background && !opens) return;
      e.preventDefault(); e.stopPropagation();
      open(path, opens);
    };
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || !document.querySelector("[data-workspace]")) return;
      const { tabs: all, active: a } = now.current, ts = rowOf(all), i = ts.findIndex((t) => t.id === a);   // review N2: the row's tabs only
      if ((e.key === "PageDown" || e.key === "PageUp") && ts.length) { e.preventDefault(); const n = ts[(Math.max(i, e.key === "PageDown" ? -1 : 0) + (e.key === "PageDown" ? 1 : ts.length - 1)) % ts.length].id; show(n); focusTab(n); }
      else if (e.shiftKey && e.code === "KeyW" && i >= 0) { e.preventDefault(); close(a); }   // the view is not a tab: nothing to close
    };
    const leave = (e: BeforeUnloadEvent) => { if (anyDraft()) { e.preventDefault(); e.returnValue = ""; } };
    document.addEventListener("click", onClick, true); document.addEventListener("auxclick", onClick, true);
    document.addEventListener("keydown", onKey); window.addEventListener("beforeunload", leave);
    return () => { document.removeEventListener("click", onClick, true); document.removeEventListener("auxclick", onClick, true); document.removeEventListener("keydown", onKey); window.removeEventListener("beforeunload", leave); };
  }, [open, close, show]);

  const setDirty = React.useCallback((id: string, owner: string, d: boolean, discard?: () => void) => {
    const m = dirtyOwners.current.get(id) ?? new Map<string, () => void>();
    if (d && discard) m.set(owner, discard); else m.delete(owner);
    dirtyOwners.current.set(id, m);
    setDirtySet((s) => { if (s.has(id) === m.size > 0) return s; const c = new Set(s); if (m.size) c.add(id); else c.delete(id); return c; });
  }, []);
  // Break B1: a change of person shows that owner's own tabs (none: this page alone); signing in as someone else also drops
  // every other staff member's kept tabs in this browser tab. Round 3: the same person after an expiry gets theirs back.
  // Lead 13: a session that ends by itself changes nothing on the screen (each page says the session was lost, in place);
  // the tabs stay that person's, and the next sign-in decides: the same person carries on, anyone else starts afresh.
  // SIGNIN-LANDING (R1.80, P-1073): `at`: Sign out on purpose opens the front door `/` in place of the page (replacing its
  // history entry), so no page of the last person stays on screen for whoever signs in next.
  const startAlone = React.useCallback((at?: string) => {
    const path = at ?? here();
    const t: Tab = { id: newId(), path, title: guess(path), nav: 0, type: NavigationType.Pop, scroll: 0 };
    if (at) window.history.replaceState({ ws: t.id, usr: null }, "", at);
    now.current = { tabs: [t], active: t.id };
    dirtyOwners.current.clear(); setDirtySet(new Set()); setMounted(new Set([t.id])); setWs({ tabs: [t], active: t.id });
    setNotice(null);   // review r3 I1: no message (a closed record's name, its Undo) outlives the person
  }, []);
  const lastScope = React.useRef(staffScope());
  React.useEffect(() => onStaffChange(() => {
      const scope = staffScope();
      if (scope === lastScope.current) return;   // not a change of session (e.g. "Sign in again here" only clears the end reason)
      lastScope.current = scope;
      const owner = ownerNow(), was = shownOwner.current;
      if (owner === was) return;
      if (was === NOBODY && owner === "local") { startAlone(homePageHref()); return; }   // the Sign out this tab just made: the front door alone, nothing kept
      if (was === "local" && owner !== "local") {
        // Signing in where no staff session was (a sign-in card inside a page, e.g. a case's file details; Lead 22,
        // check_csd6_reads_browser): the page stays as it is, open dialog and all; this person's own kept tabs join it and
        // every other staff member's kept list goes. A change from one person to another still starts afresh (below).
        shownOwner.current = owner;
        try { for (const k of Object.keys(sessionStorage)) if (k.startsWith(`${STORE}:`) && k !== storeOf(owner) && k !== storeOf("local")) sessionStorage.removeItem(k); } catch { /* none kept */ }
        const held = new Set([...mountedNow.current, now.current.active]), joined = joinKept(now.current.tabs, held, keptTabsOf(owner)), tabs = joined && oneView(joined, held);   // UI-10: one view
        if (tabs) { now.current = { ...now.current, tabs }; setWs((st) => ({ ...st, tabs })); }
        setNotice(null);
        return;
      }
      if (owner === "local" && sessionEndReason()) return;   // ended by itself: the screen stays as it is
      if (owner === "local" && was !== "local") try { sessionStorage.removeItem(storeOf(was)); } catch { /* none kept */ }   // signed out on purpose: their tabs go
      shownOwner.current = owner;
      if (owner !== "local") try { for (const k of Object.keys(sessionStorage)) if (k.startsWith(`${STORE}:`) && k !== storeOf(owner) && k !== storeOf("local")) sessionStorage.removeItem(k); } catch { /* none kept */ }
      const next = load();
      setNotice(null);   // review r3 I1: the last person's message goes with their tabs
      now.current = { tabs: next.tabs, active: next.active };
      dirtyOwners.current.clear(); setDirtySet(new Set()); setMounted(new Set([next.active])); setWs({ tabs: next.tabs, active: next.active });
    }), []);
  // Sign out on purpose (round 5): nothing is kept from now, whatever the server answers (a 401 too); the page is left alone
  // once the session has ended (Lead 19: resetting at once remounted the pages while the old token was still in place, and
  // the remounted bell read its count with it, check_pf6a DW5).
  // SIGNIN-LANDING: a Sign out after the session had already ended by itself (a kept case page) changes no session, so the
  // front door opens at once.
  React.useEffect(() => onForget(() => {
    const was = shownOwner.current; shownOwner.current = NOBODY;
    if (staffScope() === null && was !== "local" && was !== NOBODY) startAlone(homePageHref());   // a window with no staff page stays
  }), [startAlone]);
  // Break M2: a tab with a stored draft shows its dot even when it is not mounted.
  const tick = useDraftTick();
  const dirtyAll = React.useMemo(() => new Set([...dirty, ...tabs.filter((t) => draftsAt(itemOf(t.path)).length).map((t) => t.id)]), [dirty, tabs, tick]);   // eslint-disable-line react-hooks/exhaustive-deps -- tick: any draft change
  const ws: Ws = { tabs, active, notice, activate: show, close, closeMany: (ids) => closeMany(ids), pin, undo, say: (text) => setNotice({ text }), dismiss: () => setNotice(null), dirty: dirtyAll, mounted };
  return (
    <WsCtx.Provider value={ws}>
      <div ref={slot} className="contents" data-ws-slot />
      {tabs.filter((t) => mounted.has(t.id)).map((t) => <TabHost key={t.id} tab={t} active={t.id === active} unsaved={dirtyAll.has(t.id)} slot={slot} move={move} leave={leave} setDirty={setDirty}
        setTitle={(title) => setWs((s) => (s.tabs.find((x) => x.id === t.id)?.title === title ? s : { ...s, tabs: s.tabs.map((x) => (x.id === t.id ? { ...x, title } : x)) }))}>{children}</TabHost>)}
    </WsCtx.Provider>
  );
}

/** One tab's page failing stays in that tab (breaker F1 on 13621c493: one page's crash blanked the whole app and every tab's
 *  typing): the tab says so, in words, and the others carry on. A move to another address in the tab starts it again. */
class TabBoundary extends React.Component<{ at: string; children: React.ReactNode }, { failed: string | null }> {
  state = { failed: null as string | null };
  static getDerivedStateFromError() { return { failed: "" }; }
  componentDidCatch(e: unknown) { this.setState({ failed: this.props.at }); console.error(e); }
  componentDidUpdate(prev: { at: string }) { if (this.state.failed !== null && prev.at !== this.props.at) this.setState({ failed: null }); }
  render() {
    if (this.state.failed === null) return this.props.children;
    return <ErrorPage at={this.state.failed || this.props.at} home={rootTargetNow()} />;   // IR-12 BR-7: one error page, app-wide
  }
}

const onCache = (cb: () => void) => queryClient.getQueryCache().subscribe(cb);
/** A case's client and number from the case's own answer in the cache ("" until the page has read it). */
function caseClientOf(caseId: string): string {
  for (const q of queryClient.getQueryCache().findAll({ queryKey: ["runtime", "view", caseId] })) {
    // The client's record name, else the principal applicant's (`case.client` is the client's sign-in id, not a name).
    const c = (q.state.data as { case?: { case_number?: unknown; client_record?: { display_name?: unknown } | null; people?: { role?: unknown; label?: unknown; client?: unknown }[] } } | undefined)?.case;
    const who = c?.client_record?.display_name ?? c?.people?.find((x) => x.client === true)?.label ?? c?.people?.find((x) => x.role === "principal")?.label;
    if (c && typeof who === "string" && who && typeof c.case_number === "string") return `${who}\u0000${c.case_number}`;
  }
  return "";
}

function TabHost({ tab, active, unsaved, slot, move, leave, setDirty, setTitle, children }: { tab: Tab; active: boolean; unsaved: boolean; slot: React.RefObject<HTMLDivElement | null>; move: (id: string, to: To, how: "push" | "replace", state?: unknown) => void; leave: (id: string, path: string) => void;
  setDirty: (id: string, owner: string, d: boolean, discard?: () => void) => void; setTitle: (t: string) => void; children: React.ReactNode }) {
  const p = parsePath(tab.path);
  const location = React.useMemo(() => ({ pathname: p.pathname || "/", search: p.search ?? "", hash: p.hash ?? "", state: tab.state ?? null, key: `${tab.id}-${tab.nav}` }), [tab.path, tab.nav, tab.state]);   // eslint-disable-line react-hooks/exhaustive-deps -- the parsed path is tab.path
  const set = React.useRef(setTitle); set.current = setTitle;
  const names = React.useRef<{ page: string | null; frame: string | null }>({ page: null, frame: null });
  // UI-10 (P-1063): a case's tab reads "Client · case number". The case page already reads the case (its questionnaire view,
  // with `case.client` and `case.case_number`); the label takes them from that same answer, so it asks the server nothing.
  const caseId = recordOf(tab.path)?.kind === "case" ? itemOf(tab.path).split("/")[2] : null;
  const client = React.useSyncExternalStore(onCache, () => (caseId ? caseClientOf(caseId) : ""));
  const [name, setName] = React.useState<string | null>(null);
  React.useEffect(() => { const [c, n] = client ? client.split("\u0000") : []; const t = recordTitle(tab.path, name, c ? { client: c, number: n } : null); if (t) set.current(t); }, [tab.path, name, client]);
  const navigator = React.useMemo(() => ({
    createHref: (to: To) => (typeof to === "string" ? to : createPath(to)),
    push: (to: To, state?: unknown) => move(tab.id, to, "push", state),
    replace: (to: To, state?: unknown) => move(tab.id, to, "replace", state),
    go: (n: number) => window.history.go(n),
  }), [tab.id, move]);
  const api = React.useMemo<TabApi>(() => ({ id: tab.id, active, leave: (path) => leave(tab.id, path), setTitle: (t, page) => { names.current[page ? "page" : "frame"] = t; setName(names.current.page ?? names.current.frame); }, setDirty: (o, d, discard) => setDirty(tab.id, o, d, discard) }), [tab.id, active, setDirty, leave]);
  // The tab's own box: React keeps everything in it while the tab is hidden, but only the shown tab's box is in the document.
  const [box] = React.useState(() => { const d = document.createElement("div"); d.dataset.wsPanel = tab.id; return d; });
  React.useLayoutEffect(() => {
    const host = slot.current;
    if (!active || !host) return;
    host.appendChild(box);
    return () => { box.remove(); };
  }, [active, box, slot]);
  // UI-10 (queue run on #7779, BK-4a BR-8): a page decides who it runs as when it mounts. Before UI-10 a record's link to
  // another page replaced it, so Back mounted it again; now the record stays in its tab. So a tab shown again after the
  // person changed (the case's release pill opens the Studio as the Configuration author) mounts its page afresh, as Back
  // did. Never while it holds unsaved work: that stays as it was.
  const actor = useActorId();
  const [life, setLife] = React.useState({ shown: active, actor, changed: false, epoch: 0 });
  if (actor !== life.actor || active !== life.shown) {
    const changed = life.changed || actor !== life.actor, again = active && !life.shown;
    setLife({ shown: active, actor, changed: again ? false : changed, epoch: life.epoch + (again && changed && !unsaved ? 1 : 0) });
  }
  return createPortal(<TabCtx.Provider value={api}><Router location={location} navigationType={tab.type} navigator={navigator}><TabBoundary key={life.epoch} at={tab.path}>{children}</TabBoundary></Router></TabCtx.Provider>, box);
}

/** Below Tailwind's md (48rem, the phone edge find-box.tsx uses), as a store so the row follows a turned phone. */
const PHONE = "(max-width: 47.99rem)";
const onPhoneChange = (f: () => void) => { const m = window.matchMedia(PHONE); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };
const phoneNow = () => window.matchMedia(PHONE).matches;
/** The row under the header (drawn by Frame for staff areas): the open records, at every width (UI-10; mockups tabs-1440 and
 *  tabs-390). It shows while a record is open; the view (any other page) is never drawn in it. On a phone it shows once it
 *  is a way somewhere: two records, or a record behind the view (queue run on #7779: UI-6 D1 keeps a case's own tabs in the
 *  first screen at 375 × 812, and one tab that is the page shown leads nowhere; main's rule before UI-10). */
export function WorkspaceStrip() {
  const ws = React.useContext(WsCtx), me = React.useContext(TabCtx);
  const row = ws ? rowOf(ws.tabs) : [], phone = React.useSyncExternalStore(onPhoneChange, phoneNow, () => false);
  const onView = !!ws && row.every((t) => t.id !== ws.active);
  const box = React.useRef<HTMLDivElement>(null), nav = React.useRef<HTMLElement>(null), shownHere = !!me?.active, drawn = row.length > 1 || (row.length > 0 && (onView || !phone));
  // Side panels start below the strip (controls.tsx Panel reads --ws-top), so a record's panel never hides the open items.
  React.useLayoutEffect(() => {
    const el = box.current, root = document.documentElement;
    if (!el || !shownHere || !drawn) return;
    // UI-1a (CI on #7631): the strip's real foot, not 56 + its height: at the page's top a Sample ribbon (--sample-ribbon-h)
    // sits above it and the strip only sticks at 56 px once the ribbon has scrolled away, so a panel's backdrop at a fixed
    // 56 + height covered the tabs' lower part (made reachable by UI-1a's taller scroll padding, which leaves the page at 0).
    // UI-10: on a case page the row scrolls away (not sticky), so there the panels start at the header or the row's foot.
    const put = () => root.style.setProperty("--ws-top", `${Math.max(getComputedStyle(el).position === "sticky" ? 56 + el.offsetHeight : 56, Math.round(el.getBoundingClientRect().bottom))}px`);
    put(); const ro = new ResizeObserver(put); ro.observe(el); window.addEventListener("scroll", put, { passive: true });
    return () => { ro.disconnect(); window.removeEventListener("scroll", put); root.style.removeProperty("--ws-top"); };
  }, [shownHere, drawn]);
  // Breaker M3 on 2fd5352aa: the strip appearing (a record opened, often by Ctrl-click in a list) or going away must not
  // move the page under the pointer. Where the page's main sat is read just before the strip changes (in render, before the
  // DOM does); after it, the shown tab scrolls by exactly how far main moved, which is nothing where the browser already
  // anchored the scroll (review on 30ab3cde2: Chrome does, so a fixed scroll by the strip's height moved it twice). A page
  // too short to scroll gets the room at its foot while the strip shows.
  const wasDrawn = React.useRef(drawn), mainTop = React.useRef<number | null>(null);
  if (shownHere && wasDrawn.current !== drawn && mainTop.current === null) mainTop.current = document.querySelector("main")?.getBoundingClientRect().top ?? null;
  React.useLayoutEffect(() => {
    const before = wasDrawn.current, at = mainTop.current; wasDrawn.current = drawn; mainTop.current = null;
    if (!drawn) document.querySelector("[data-ws-room]")?.remove();
    if (!shownHere || before === drawn || at === null) return;
    const now = document.querySelector("main")?.getBoundingClientRect().top, moved = now === undefined ? 0 : now - at;
    if (!moved) return;
    const root = document.documentElement;
    if (moved > 0 && !document.querySelector("[data-ws-room]") && root.scrollHeight - window.innerHeight - window.scrollY < moved) {
      const room = document.createElement("div"); room.dataset.wsRoom = ""; room.setAttribute("aria-hidden", "true"); room.style.height = `${Math.ceil(moved)}px`; document.body.appendChild(room);
    }
    window.scrollBy(0, moved);
  }, [drawn, shownHere]);
  React.useLayoutEffect(() => () => { if (shownHere) document.querySelector("[data-ws-room]")?.remove(); }, [shownHere]);   // the strip gone any other way (a session ended): no room left behind
  // UI-10 "+N": the tabs that fit are measured each time the row or its width changes (all drawn once, before paint, then
  // the rest folded); the shown tab always stays in sight.
  const [fit, setFit] = React.useState(Infinity);
  const widths = React.useRef(new Map<string, number>());
  const key = `${row.map((t) => `${t.id}:${t.title}:${t.pinned ? 1 : 0}:${ws?.dirty.has(t.id) ? 1 : 0}`).join("|")}|${ws?.active}`;
  const [fitFor, setFitFor] = React.useState(key);
  if (fitFor !== key) { setFitFor(key); setFit(Infinity); }   // a new row is measured again (React's "adjust state on a change" pattern)
  React.useLayoutEffect(() => {
    const el = nav.current; if (fit !== Infinity || !el) return;
    for (const b of el.querySelectorAll<HTMLElement>("[data-ws-tab]")) widths.current.set(b.dataset.wsTab ?? "", b.offsetWidth);
    setFit(fitCount(row.map((t) => widths.current.get(t.id) ?? 160), el.clientWidth - 24, 56));
  }, [fit, key]);   // eslint-disable-line react-hooks/exhaustive-deps -- key names the row
  React.useLayoutEffect(() => {
    const el = nav.current; if (!el || !drawn || !shownHere) return;
    let w = el.clientWidth; const ro = new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; setFit(Infinity); } }); ro.observe(el);
    return () => ro.disconnect();
  }, [drawn, shownHere]);
  const [menu, setMenu] = React.useState<{ id: string; at: { x: number; y: number } } | null>(null);
  const [more, setMore] = React.useState(false);
  const moreBox = React.useRef<HTMLDivElement>(null), moreList = React.useRef<HTMLUListElement>(null);
  React.useEffect(() => {
    if (!more) return;
    const away = (e: Event) => { if (!moreBox.current?.contains(e.target as Node) && !moreList.current?.contains(e.target as Node)) setMore(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setMore(false); document.querySelector<HTMLButtonElement>("[data-workspace]:not([hidden]) [data-ws-more]")?.focus(); } };
    document.addEventListener("pointerdown", away, true); document.addEventListener("keydown", esc);
    moreList.current?.querySelector<HTMLButtonElement>("[data-ws-more-item]")?.focus();   // review N2: the list opens on its first item
    return () => { document.removeEventListener("pointerdown", away, true); document.removeEventListener("keydown", esc); };
  }, [more]);
  const closeMenu = React.useCallback((refocus: boolean) => { setMenu((m) => { if (m && refocus) focusTab(m.id); return null; }); }, []);
  if (!ws || !me || !drawn) return null;
  const { active } = ws, ai = row.findIndex((t) => t.id === active);
  const shown = fit >= row.length ? row : ai >= fit ? [...row.slice(0, Math.max(0, fit - 1)), row[ai]] : row.slice(0, fit);
  const folded = row.filter((t) => !shown.includes(t)), loose = (ts: Tab[]) => ts.filter((t) => !t.pinned).map((t) => t.id);
  const go = (i: number) => { const t = row[(i + row.length) % row.length]; ws.activate(t.id); focusTab(t.id); };
  const openMenu = (id: string, at: { x: number; y: number }) => { setMore(false); setMenu({ id, at }); };
  const onKey = (e: React.KeyboardEvent<HTMLButtonElement>, id: string) => {
    const i = row.findIndex((t) => t.id === id);
    if (e.key === "ArrowRight") go(i + 1); else if (e.key === "ArrowLeft") go(i - 1); else if (e.key === "Home") go(0); else if (e.key === "End") go(row.length - 1);
    else if (e.key === "Delete") ws.close(id);   // close() focuses the next tab
    else if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) { const r = e.currentTarget.getBoundingClientRect(); openMenu(id, { x: r.left, y: r.bottom + 2 }); }
    else return;
    e.preventDefault();
  };
  const items = (t: Tab): TabMenuItem[] => {
    const i = row.indexOf(t), others = loose(row.filter((x) => x !== t)), right = loose(row.slice(i + 1));
    return [
      { key: "close", label: "Close", hint: "Alt+Shift+W", run: () => ws.close(t.id) },
      { key: "close-others", label: "Close others", disabled: !others.length, run: () => ws.closeMany(others) },
      { key: "close-right", label: "Close to the right", disabled: !right.length, run: () => ws.closeMany(right) },
      { key: "close-all", label: "Close all", disabled: !loose(row).length, run: () => ws.closeMany(loose(row)) },
      { key: "pin", label: t.pinned ? "Unpin tab" : "Pin tab", rule: true, run: () => ws.pin(t.id, !t.pinned) },
      { key: "copy", label: "Copy link", run: () => { void navigator.clipboard?.writeText(new URL(t.path, window.location.origin).href).then(() => ws.say("Link copied."), () => ws.say("The link could not be copied.")); } },
    ];
  };
  const pinnedNote = row.some((t) => t.pinned) ? " (pinned tabs stay)" : "";
  const menuTab = menu ? row.find((t) => t.id === menu.id) : undefined;
  return (
    // UI-10 (r1c axe target-size; IR-6 BR-6 on CI): a record now shows the row even alone, and the case page's sticky "On this
    // page" index sits at top-14 too, with its jump math built on that place (case-index.tsx). So while that index is in
    // the document (only the shown tab's page is), the row scrolls away with the page instead of being covered by it.
    <div ref={box} className="pointer-events-auto sticky top-14 z-20 border-b border-border bg-surface [body:has([data-case-index])_&]:relative [body:has([data-case-index])_&]:top-0" data-workspace-strip>
      <div className="flex min-w-0 items-end">
        {/* Break M3: each tab is `relative`, so its absolutely placed sr-only text stays inside the strip and never widens the page. */}
        <nav aria-label="Open items" ref={nav} className="flex min-w-0 flex-1 items-end gap-1 overflow-hidden px-3 pt-2" data-ws-strip>
          {shown.map((t) => {
            const on = t.id === active, dirty = ws.dirty.has(t.id);
            return (
              // REVIEW-7572 (EXPERIENCE §M12, roving tabindex): with the view shown no drawn tab is active, so the first one is the row's Tab stop.
              <button key={t.id} type="button" aria-current={on ? "page" : undefined} tabIndex={on || (ai < 0 && t === shown[0]) ? 0 : -1} title={t.path}
                aria-keyshortcuts="Delete Shift+F10" data-ws-tab={t.id} data-ws-path={t.path} data-ws-pinned={t.pinned ? "" : undefined}
                onClick={() => { ws.activate(t.id); focusTab(t.id); }} onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); ws.close(t.id); } }}
                onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }} onKeyDown={(e) => onKey(e, t.id)}
                onContextMenu={(e) => { e.preventDefault(); openMenu(t.id, { x: e.clientX, y: e.clientY }); }}
                className={cn("group relative flex h-9 max-w-60 min-w-24 shrink-0 items-center gap-2 rounded-t-lg border border-b-0 px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  on ? "border-border bg-surface-raised font-medium text-text" : "border-transparent text-text-muted hover:bg-text/5")}>
                {t.pinned ? <Pin aria-hidden data-ws-pin className="size-3.5 shrink-0" /> : null}
                {dirty ? <span aria-hidden data-ws-dirty className="size-2 shrink-0 rounded-full bg-primary" /> : null}
                <span className="truncate">{t.title}</span>
                <span className="sr-only">{t.pinned ? ", pinned" : ""}{dirty ? ", unsaved changes" : ""}</span>
                {/* §13 G6: a 24 × 24 px close target (WCAG 2.5.8); a pinned tab closes from its menu, Delete or a middle-click. */}
                {t.pinned ? null : <span aria-hidden data-ws-close title="Close (Alt+Shift+W)" onClick={(e) => { e.stopPropagation(); ws.close(t.id); }}
                  className="-mr-2 ml-auto grid size-6 shrink-0 place-items-center rounded hover:bg-text/10"><X className="size-3.5" /></span>}
              </button>
            );
          })}
          {folded.length ? <div ref={moreBox} className="relative mb-1 shrink-0 self-center">
            <button type="button" aria-expanded={more} aria-label={`${folded.length} more open ${folded.length === 1 ? "item" : "items"}`} data-ws-more onClick={() => setMore((m) => !m)}
              className="h-7 min-w-11 rounded-full border border-border bg-surface-raised px-3 text-xs font-semibold text-text outline-none hover:bg-text/5 focus-visible:ring-[3px] focus-visible:ring-ring/50">+{folded.length}</button>
          </div> : null}
        </nav>
        {row.length >= 3 ? <button type="button" data-ws-close-all title={`Close all${pinnedNote}`} onClick={() => ws.closeMany(loose(row))} disabled={!loose(row).length}
          className="mr-3 mb-1 h-7 shrink-0 self-center rounded-lg px-3 text-xs font-semibold text-primary outline-none hover:bg-primary/10 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:text-text-muted">Close all</button> : null}
      </div>
      {more && folded.length ? <ul ref={moreList} aria-label="More open items" data-ws-more-list className="absolute right-3 top-full z-30 mt-1 max-h-96 w-72 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-lg border border-border bg-surface-raised p-1 shadow-lg">
        {folded.map((t) => <li key={t.id} className="flex items-center gap-1">
          <button type="button" data-ws-more-item={t.id} data-ws-path={t.path} onClick={() => { setMore(false); ws.activate(t.id); focusTab(t.id); }}
            className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded px-2 text-left text-sm hover:bg-text/5">
            {ws.dirty.has(t.id) ? <span aria-hidden className="size-2 shrink-0 rounded-full bg-primary" /> : null}<span className="truncate">{t.title}</span><span className="sr-only">{ws.dirty.has(t.id) ? ", unsaved changes" : ""}</span></button>
          {t.pinned ? null : <button type="button" aria-label={`Close ${t.title}`} onClick={() => ws.close(t.id)} className="grid size-8 shrink-0 place-items-center rounded hover:bg-text/10"><X className="size-3.5" aria-hidden /></button>}
        </li>)}
      </ul> : null}
      {menu && menuTab ? <TabMenu at={menu.at} items={items(menuTab)} label={`${menuTab.title}: tab actions`} onClose={closeMenu} /> : null}
      {/* Breaker N3 on 30ab3cde2: the notice floats just under the strip, so the strip never grows and the page never moves under the pointer. */}
      {ws.notice && (!ws.notice.undo || ws.tabs.some((t) => t.id === ws.notice?.undo?.opened)) ? <p role="status" data-ws-notice className="absolute inset-x-0 top-full flex flex-wrap items-center gap-x-3 border-b border-border bg-surface px-4 py-1 text-sm text-warning-foreground shadow-sm">
        <span>{ws.notice.text}</span>{ws.notice.undo ? <button type="button" data-ws-undo onClick={ws.undo} className="font-semibold text-primary underline underline-offset-2">Undo</button> : null}
        {ws.notice.undo ? <button type="button" aria-label="Dismiss message" data-ws-notice-dismiss onClick={() => { ws.dismiss(); const back = ws.tabs.find((t) => t.id === ws.active && !offRow(t)) ?? rowOf(ws.tabs)[0]; if (back) focusTab(back.id); }} className="ml-auto grid size-6 place-items-center rounded hover:bg-text/10"><X className="size-3.5" aria-hidden /></button> : null}</p> : null}
    </div>
  );
}
