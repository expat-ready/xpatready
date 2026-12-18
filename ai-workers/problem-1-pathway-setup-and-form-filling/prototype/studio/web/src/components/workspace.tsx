// PF-31 (EXPERIENCE §2.13, the founder's choice of 23 Nov: tabs drawn inside the app, the console pattern of Salesforce's
// Service Console, Dynamics 365's multisession workspace and Zendesk's agent workspace): the workspace tab strip.
//  * Each open item is an app tab with its own router: its own address, scroll and form state. Only the active tab is shown;
//    the others stay mounted, so nothing typed is lost, but out of the document (each tab renders through a portal into its
//    own box, and only the active box is attached): the page has one main, one heading and one set of page tabs (Lead 13 on
//    #3193: hidden copies broke every page check that reads `main`, `h1` or a tab list). The address bar shows the active tab's address, so links,
//    refresh and Back still work.
//  * A left-menu link or a record link (`data-workspace-open`) opens its item in a tab, or focuses the tab that already shows
//    it: the same record never opens twice. SETTINGS-NO-TAB (F11): a menu's settings or My account link opens no tab: it
//    replaces the view, in the one view tab the strip never draws on such a page. Ctrl/Cmd-click or middle-click on any link opens a tab in the background. Any
//    other link moves the current tab, unless another tab already shows that item, which is then focused.
//  * Open tabs come back after a reload (sessionStorage, per browser tab); at most 12, with a message at the limit. A tab
//    closes with its ×, a middle-click, Delete on the focused tab or Alt+Shift+W; a tab with unsaved changes shows a dot and
//    asks before it closes. Alt+PageDown / Alt+PageUp move between tabs (browsers keep Ctrl+W, Ctrl+Tab and Ctrl+PageDown).
//  * The strip shows once two or more items are open. It is navigation between addresses, so it is `nav "Open items"` with `aria-current="page"` on the shown item, not
//    ARIA tabs (APG: tabs switch panels inside one page; a second tablist also collided with every page's own tabs). Arrow
//    keys, Home and End move along it; below 768 px it folds into an "Open items" menu.
import * as React from "react";
import { createPortal } from "react-dom";
import { createPath, NavigationType, parsePath, Router, type To } from "react-router-dom";
import { isSettingsPage, itemOf, joinKept, offRow, onceEach, TAB_CAP, type Tab } from "./workspace-tabs";
export { isSettingsPage, itemOf, joinKept, offRow, TAB_CAP, type Tab };
import { X } from "lucide-react";
import { FoldArrow } from "@/components/fold-out";
import { anyDraft, discardDraft, draftsAt, onForget, useDraftTick } from "@/lib/sync/drafts";
import { onStaffChange, sessionEndReason, staffScope } from "@/modules/platform/session";
import { cn } from "@/lib/utils";
import { queryClient } from "@/lib/api";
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

type Ws = { tabs: Tab[]; active: string; notice: string | null; activate: (id: string) => void; close: (id: string) => void; dirty: Set<string>; mounted: Set<string> };
const WsCtx = React.createContext<Ws | null>(null);
type TabApi = { id: string; active: boolean; leave: (path: string) => void; setTitle: (t: string | null, page: boolean) => void; setDirty: (owner: string, d: boolean, discard?: () => void) => void };
const TabCtx = React.createContext<TabApi | null>(null);
/** Inside a workspace tab: whether it is the one shown (dialogs and panels of a hidden tab stay closed). True outside one. */
export const useTabActive = () => React.useContext(TabCtx)?.active ?? true;
/** A record's tab is done (its panel closed or saved): go to `path`. When another tab already shows it (the list the record
 *  was opened from), this tab closes and that one comes forward; otherwise this tab moves there (review M2). */
export function useLeaveTab(): ((path: string) => void) | null { return React.useContext(TabCtx)?.leave ?? null; }
/** Focus the tab of `id` in the shown strip (after a close or a keyboard move, review S4). */
const focusTab = (id: string) => requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-ws-panel="${id}"] [data-ws-tab="${id}"]`)?.focus());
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
/** A kept tab's flags, each only when true: `view` (the hidden view tab) and `asked` (review N2 on #7572: a tab the person
 *  opened with Ctrl/Cmd- or middle-click, which a menu's settings link never takes over as the view tab). */
const keptFlags = (t: unknown) => { const x = t as { view?: unknown; asked?: unknown }; return { ...(x.view === true ? { view: true } : {}), ...(x.asked === true ? { asked: true } : {}) }; };
/** One owner's kept tabs (well formed only, each id once). */
function keptTabsOf(owner: string): Tab[] {
  try {
    const s = JSON.parse(sessionStorage.getItem(storeOf(owner)) ?? "null") as { tabs?: unknown } | null;
    return Array.isArray(s?.tabs) ? onceEach(s.tabs.filter(keptTab)).slice(0, TAB_CAP).map((t) => ({ id: t.id, path: t.path, title: t.title.slice(0, 200), nav: 0, type: NavigationType.Pop, scroll: 0, ...keptFlags(t) })) : [];
  } catch { return []; }
}
/** The tabs kept in this browser tab, only when they are this session's (break B1: never the last person's). */
function load(): { tabs: Tab[]; active: string; dropped: boolean } {
  let tabs: Tab[] = [], keptActive: unknown = null;
  try {
    const s = JSON.parse(sessionStorage.getItem(storeOf(ownerNow())) ?? "null") as { tabs?: unknown } | null;
    keptActive = (s as { active?: unknown } | null)?.active ?? null;
    if (s && Array.isArray(s.tabs))
      tabs = onceEach(s.tabs.filter(keptTab)).slice(0, TAB_CAP).map((t) => ({ id: t.id, path: t.path, title: t.title.slice(0, 200), nav: 0, type: NavigationType.Pop, scroll: 0, ...keptFlags(t) }));
  } catch { /* none kept */ }
  const cur = here(), same = tabs.find((t) => itemOf(t.path) === itemOf(cur)), usr = (window.history.state as { usr?: unknown } | null)?.usr ?? null;   // a reload keeps the entry's router state
  if (same) { same.path = cur; same.state = usr; return { tabs, active: same.id, dropped: false }; }
  // Lead 13: an address typed or opened in this browser tab moves the shown tab there, as a browser does (it never stacks a
  // new tab on every page load); a shown tab holding a draft is kept and the address gets a tab of its own.
  const act = tabs.find((t) => t.id === keptActive);
  // FO-6cs (review round 2 nit): a client's signing link never takes over the shown tab (that tab stays kept; the link's own tab is never stored).
  // IR-12 (break m4): nor does the front door when it shows the landing (a signed-in person's `/` hands over in that tab).
  if (act && !draftsAt(itemOf(act.path)).length && !SIGN_LINK.test(itemOf(cur)) && !(isFrontDoor(itemOf(cur)) && rootTargetNow() === null)) { act.path = cur; act.title = guess(cur); act.state = usr; act.view = !!act.view && isSettingsPage(cur); return { tabs, active: act.id, dropped: false }; }
  const t: Tab = { id: newId(), path: cur, title: guess(cur), nav: 0, type: NavigationType.Pop, scroll: 0, state: usr };
  let dropped = false;
  if (tabs.length >= TAB_CAP) {   // break M2: at the cap, a tab without unsaved changes makes room, and the person is told
    const free = tabs.map((x, i) => [x, i] as const).reverse().find(([x]) => !draftsAt(itemOf(x.path)).length);
    tabs.splice(free ? free[1] : tabs.length - 1, 1); dropped = true;
  }
  return { tabs: [...tabs, t], active: t.id, dropped };
}

/** Replaces BrowserRouter: one router per open tab; `children` (the app's routes) render once in each. */
export function WorkspaceRouter({ children }: { children: React.ReactNode }) {
  const [{ tabs, active, dropped }, setWs] = React.useState<{ tabs: Tab[]; active: string; dropped?: boolean }>(load);
  const [notice, setNotice] = React.useState<string | null>(dropped ? `${TAB_CAP} items were open, the most at once, so one was closed to show this page.` : null);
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
    if (shownOwner.current !== NOBODY) try { sessionStorage.setItem(storeOf(shownOwner.current), JSON.stringify({ tabs: kept.map(({ id, path, title, view, asked }) => ({ id, path: PUBLIC.test(itemOf(path)) ? path.split("#")[0] : path, title, ...(view ? { view } : {}), ...(asked ? { asked } : {}) })), active })); } catch { /* not kept */ }
  }, [tabs, active]);
  React.useEffect(() => { setMounted((m) => (m.has(active) ? m : new Set(m).add(active))); }, [active]);
  // A tab coming forward reads its stale answers again, as a page did when it mounted before PF-31 (the app's staleTime,
  // 2 s; it keeps refetch-on-focus off): what was typed and the scroll stay, only the server's data is fresh (Lead 13: a
  // Terms tab opened earlier came back with its first page of acceptances from before).
  const firstShow = React.useRef(true);
  React.useEffect(() => { if (firstShow.current) { firstShow.current = false; return; } void queryClient.refetchQueries({ type: "active", stale: true }); }, [active]);
  React.useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(null), 6000); return () => clearTimeout(t); }, [notice]);

  // Each history entry keeps its router state ({ ws, usr }, as BrowserRouter keeps `usr`): Back and a reload give a page the
  // state it stamped (Lead 13: the activity log's owner stamp, BR-13, was lost and Back after another sign-in kept filters).
  const show = React.useCallback((id: string, path?: string, how: "push" | "replace" = "push", state?: unknown) => {
    const { tabs: ts, active: a } = now.current;
    const to = ts.find((t) => t.id === id); if (!to) return;
    const next = path ?? to.path, scroll = window.scrollY;
    setWs((s) => ({ active: id, tabs: s.tabs.map((t) => (t.id === a && t.id !== id ? { ...t, scroll } : t.id === id ? { ...t, path: next, ...(path ? { state: state ?? null } : {}), nav: t.nav + (path ? 1 : 0), type: path ? NavigationType.Push : t.type } : t)) }));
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
  const open = React.useCallback((path: string, focus: boolean, menu = false) => {
    const ts = now.current.tabs, has = ts.find((t) => itemOf(t.path) === itemOf(path));
    if (has) { if (focus) show(has.id, path); return; }
    // SETTINGS-NO-TAB (F11; P-1063): a menu's settings or My account link replaces the view and makes no tab. It shows in the
    // one view tab, which the row never draws on such a page: the view tab while it shows one, else the shown tab when it is on a
    // settings page with nothing unsaved and not opened by the person's own Ctrl-click (review N2), else a new one. A record's
    // own link (an office's Edit) and Ctrl-click keep their tab.
    if (focus && menu && isSettingsPage(path)) {
      const a = ts.find((t) => t.id === now.current.active);
      const view = ts.find(offRow) ?? (a && !a.asked && isSettingsPage(a.path) && !draftsAt(itemOf(a.path)).length && !dirtyOwners.current.get(a.id)?.size ? a : undefined);
      if (view) {
        if (view.view && !mayDiscard(view, "This page has unsaved changes. Leave it and discard them?")) return;   // review N1
        if (!view.view) { const vs = ts.map((t) => (t.id === view.id ? { ...t, view: true } : t)); now.current = { ...now.current, tabs: vs }; setWs((s) => ({ ...s, tabs: s.tabs.map((t) => (t.id === view.id ? { ...t, view: true } : t)) })); }
        show(view.id, path); return;
      }
      if (ts.length >= TAB_CAP) { setNotice(`${TAB_CAP} items are open, the most at once. Close one to open another.`); return; }   // review N2
      const v: Tab = { id: newId(), path, title: guess(path), nav: 0, type: NavigationType.Push, scroll: 0, view: true };
      setWs((s) => ({ ...s, tabs: [...s.tabs, v] }));
      setMounted((m) => new Set(m).add(v.id));
      now.current = { ...now.current, tabs: [...ts, v] }; show(v.id); return;
    }
    if (ts.length >= TAB_CAP) { setNotice(`${TAB_CAP} items are open, the most at once. Close one to open another.`); return; }
    const t: Tab = { id: newId(), path, title: guess(path), nav: 0, type: NavigationType.Push, scroll: 0, ...(focus ? {} : { asked: true }) };
    setWs((s) => ({ ...s, tabs: [...s.tabs, t] }));
    setMounted((m) => new Set(m).add(t.id));
    if (focus) { now.current = { ...now.current, tabs: [...ts, t] }; show(t.id); }
  }, [show, mayDiscard]);
  const close = React.useCallback((id: string) => {
    const { tabs: ts, active: a } = now.current;
    if (ts.length < 2) return;
    const tab = ts.find((t) => t.id === id);
    if (tab && !mayDiscard(tab, "This tab has unsaved changes. Close it and discard them?")) return;
    const i = ts.findIndex((t) => t.id === id), rest = ts.filter((t) => t.id !== id);
    // Review N1: the tab that comes forward is the nearest one the row draws (right, then left); the hidden view tab only when
    // no other is left, so closing a record never brings back a settings page out of sight.
    if (id === a) { const n = rest.slice(i).find((t) => !offRow(t)) ?? rest.slice(0, i).reverse().find((t) => !offRow(t)) ?? rest[Math.min(i, rest.length - 1)]; now.current = { tabs: rest, active: n.id }; setWs({ tabs: rest, active: n.id }); window.history.pushState({ ws: n.id, usr: n.state ?? null }, "", n.path); requestAnimationFrame(() => window.scrollTo(0, n.scroll)); focusTab(n.id); }
    else { setWs((s) => ({ ...s, tabs: s.tabs.filter((t) => t.id !== id) })); focusTab(a); }   // round 2 Should 2: focus stays on the strip
    setMounted((m) => { const c = new Set(m); c.delete(id); return c; });
  }, [mayDiscard]);
  /** A move inside a tab: another tab that shows the item is focused instead (the same record never opens twice). */
  const move = React.useCallback((id: string, to: To, how: "push" | "replace", state?: unknown) => {
    const path = typeof to === "string" ? to : createPath(to), { tabs: ts } = now.current;
    const other = ts.find((t) => t.id !== id && itemOf(t.path) === itemOf(path));
    if (other) { show(other.id, path, how, state); return; }
    // ADOPT-04 (review r1 I2): a move to another page is a transition, so a page whose chunk is still loading keeps the current
    // page and its frame on screen. A change of query or hash on the same page stays immediate: a filter or box that reads the
    // address must show its new value at once (check_pf117_staff_browser: Show deactivated).
    const update = () => setWs((s) => ({ ...s, tabs: s.tabs.map((t) => (t.id === id ? { ...t, path, state, nav: t.nav + 1, type: how === "push" ? NavigationType.Push : NavigationType.Replace, view: !!t.view && isSettingsPage(path) } : t)) }));   // SETTINGS-NO-TAB: a view tab that leaves the settings pages is an ordinary tab
    const samePage = ts.find((t) => t.id === id)?.path.split(/[?#]/)[0] === path.split(/[?#]/)[0];
    if (samePage) update(); else React.startTransition(update);
    if (id === now.current.active) window.history[how === "push" ? "pushState" : "replaceState"]({ ws: id, usr: state ?? null }, "", path);
  }, [show]);
  const leave = React.useCallback((id: string, path: string) => {
    const other = now.current.tabs.find((t) => t.id !== id && itemOf(t.path) === itemOf(path));
    if (!other) { move(id, path, "replace"); return; }
    // This tab goes and the other comes forward in one step (no neighbour flashes in between).
    const scroll = other.scroll, rest = now.current.tabs.filter((t) => t.id !== id);
    now.current = { tabs: rest, active: other.id };
    setWs((s) => ({ active: other.id, tabs: s.tabs.filter((t) => t.id !== id).map((t) => (t.id === other.id ? { ...t, path, state: null, nav: t.nav + 1, type: NavigationType.Push } : t)) }));
    setMounted((m) => { const c = new Set(m); c.delete(id); return c; });
    window.history.pushState({ ws: other.id, usr: null }, "", path);
    requestAnimationFrame(() => window.scrollTo(0, scroll));
    focusTab(other.id);   // round 2 Should 1: the closed panel's focus goes to the tab that comes forward, not to <body>
  }, [move]);

  // Back and Forward: the tab that shows the address comes forward, else the tab the entry was made in (review I1: one view
  // tab holds every settings page, so an older settings entry has no tab of its own and must not move a record's tab),
  // else the active tab follows it.
  React.useEffect(() => {
    const pop = () => {
      const cur = here(), { tabs: ts, active: a } = now.current, made = (window.history.state as { ws?: unknown } | null)?.ws;
      const t = ts.find((x) => itemOf(x.path) === itemOf(cur)) ?? ts.find((x) => x.id === made) ?? ts.find((x) => x.id === a)!;
      setWs((s) => ({ active: t.id, tabs: s.tabs.map((x) => (x.id === t.id ? { ...x, path: cur, state: (window.history.state as { usr?: unknown } | null)?.usr ?? null, nav: x.nav + 1, type: NavigationType.Pop, view: !!x.view && isSettingsPage(cur) } : x)) }));
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  // Links: inside a workspace frame, Ctrl/Cmd/middle-click opens a background tab; a menu or record link opens or focuses one.
  React.useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || !a.closest("[data-workspace]") || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.origin !== window.location.origin || /^\/api\//.test(a.pathname)) return;   // a file or API link is not an app page
      const path = a.pathname + a.search + a.hash;
      if (personAreaOf(path) !== personAreaOf(here())) return;   // another area runs as another person: the browser's own way (Lead 13)
      const background = e.type === "auxclick" ? e.button === 1 : e.button === 0 && (e.ctrlKey || e.metaKey) && !e.shiftKey;
      const opens = e.type === "click" && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && !!a.closest("[data-workspace-open]");
      if (!background && !opens) return;
      e.preventDefault(); e.stopPropagation();
      open(path, opens, opens && !!a.closest('[data-workspace-open="menu"]'));
    };
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || !document.querySelector("[data-workspace]")) return;
      const { tabs: all, active: a } = now.current, ts = all.filter((t) => !offRow(t) || t.id === a), i = ts.findIndex((t) => t.id === a);   // review N2: the row's tabs only
      if (e.key === "PageDown" || e.key === "PageUp") { e.preventDefault(); const n = ts[(i + (e.key === "PageDown" ? 1 : ts.length - 1)) % ts.length].id; show(n); focusTab(n); }
      else if (e.shiftKey && e.code === "KeyW") { e.preventDefault(); close(a); }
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
        const tabs = joinKept(now.current.tabs, new Set([...mountedNow.current, now.current.active]), keptTabsOf(owner));
        if (tabs) { now.current = { ...now.current, tabs }; setWs((st) => ({ ...st, tabs })); }
        return;
      }
      if (owner === "local" && sessionEndReason()) return;   // ended by itself: the screen stays as it is
      if (owner === "local" && was !== "local") try { sessionStorage.removeItem(storeOf(was)); } catch { /* none kept */ }   // signed out on purpose: their tabs go
      shownOwner.current = owner;
      if (owner !== "local") try { for (const k of Object.keys(sessionStorage)) if (k.startsWith(`${STORE}:`) && k !== storeOf(owner) && k !== storeOf("local")) sessionStorage.removeItem(k); } catch { /* none kept */ }
      const next = load();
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
  const ws: Ws = { tabs, active, notice, activate: show, close: (id) => close(id), dirty: dirtyAll, mounted };
  return (
    <WsCtx.Provider value={ws}>
      <div ref={slot} className="contents" data-ws-slot />
      {tabs.filter((t) => mounted.has(t.id)).map((t) => <TabHost key={t.id} tab={t} active={t.id === active} slot={slot} move={move} leave={leave} setDirty={setDirty}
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

function TabHost({ tab, active, slot, move, leave, setDirty, setTitle, children }: { tab: Tab; active: boolean; slot: React.RefObject<HTMLDivElement | null>; move: (id: string, to: To, how: "push" | "replace", state?: unknown) => void; leave: (id: string, path: string) => void;
  setDirty: (id: string, owner: string, d: boolean, discard?: () => void) => void; setTitle: (t: string) => void; children: React.ReactNode }) {
  const p = parsePath(tab.path);
  const location = React.useMemo(() => ({ pathname: p.pathname || "/", search: p.search ?? "", hash: p.hash ?? "", state: tab.state ?? null, key: `${tab.id}-${tab.nav}` }), [tab.path, tab.nav, tab.state]);   // eslint-disable-line react-hooks/exhaustive-deps -- the parsed path is tab.path
  const set = React.useRef(setTitle); set.current = setTitle;
  const names = React.useRef<{ page: string | null; frame: string | null }>({ page: null, frame: null });
  const navigator = React.useMemo(() => ({
    createHref: (to: To) => (typeof to === "string" ? to : createPath(to)),
    push: (to: To, state?: unknown) => move(tab.id, to, "push", state),
    replace: (to: To, state?: unknown) => move(tab.id, to, "replace", state),
    go: (n: number) => window.history.go(n),
  }), [tab.id, move]);
  const api = React.useMemo<TabApi>(() => ({ id: tab.id, active, leave: (path) => leave(tab.id, path), setTitle: (t, page) => { names.current[page ? "page" : "frame"] = t; const n = names.current.page ?? names.current.frame; if (n) set.current(n); }, setDirty: (o, d, discard) => setDirty(tab.id, o, d, discard) }), [tab.id, active, setDirty, leave]);
  // The tab's own box: React keeps everything in it while the tab is hidden, but only the shown tab's box is in the document.
  const [box] = React.useState(() => { const d = document.createElement("div"); d.dataset.wsPanel = tab.id; return d; });
  React.useLayoutEffect(() => {
    const host = slot.current;
    if (!active || !host) return;
    host.appendChild(box);
    return () => { box.remove(); };
  }, [active, box, slot]);
  return createPortal(<TabCtx.Provider value={api}><Router location={location} navigationType={tab.type} navigator={navigator}><TabBoundary at={tab.path}>{children}</TabBoundary></Router></TabCtx.Provider>, box);
}

/** The strip under the header (drawn by Frame for staff areas). Below 768 px: an "Open items" menu. */
export function WorkspaceStrip() {
  const ws = React.useContext(WsCtx), me = React.useContext(TabCtx);
  const [menu, setMenu] = React.useState(false);
  const refs = React.useRef(new Map<string, HTMLButtonElement>());
  // SETTINGS-NO-TAB (F11): the row draws every tab but the view tab on a settings page; with that view shown, one record's tab
  // is enough for a row (the way back to it).
  const row = ws ? ws.tabs.filter((t) => !offRow(t)) : [], onView = !!ws && row.every((t) => t.id !== ws.active);
  const box = React.useRef<HTMLDivElement>(null), shownHere = !!me?.active, drawn = row.length > 1 || (onView && row.length > 0);
  // Side panels start below the strip (controls.tsx Panel reads --ws-top), so a record's panel never hides the open items.
  React.useLayoutEffect(() => {
    const el = box.current, root = document.documentElement;
    if (!el || !shownHere || !drawn) return;
    // UI-1a (CI on #7631): the strip's real foot, not 56 + its height: at the page's top a Sample ribbon (--sample-ribbon-h)
    // sits above it and the strip only sticks at 56 px once the ribbon has scrolled away, so a panel's backdrop at a fixed
    // 56 + height covered the tabs' lower part (made reachable by UI-1a's taller scroll padding, which leaves the page at 0).
    const put = () => root.style.setProperty("--ws-top", `${Math.max(56 + el.offsetHeight, Math.round(el.getBoundingClientRect().bottom))}px`);
    put(); const ro = new ResizeObserver(put); ro.observe(el); window.addEventListener("scroll", put, { passive: true });
    return () => { ro.disconnect(); window.removeEventListener("scroll", put); root.style.removeProperty("--ws-top"); };
  }, [shownHere, drawn]);
  // Breaker M3 on 2fd5352aa: the strip appearing (a second item opened, often by Ctrl-click in a list) or going away must not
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
  // Lead 13: one open item needs no strip (its one tab could not even close), so a page alone looks as it did before PF-31:
  // the "where am I" line stays at the top on a phone and nothing sits over the page's own controls. A second item brings it.
  if (!ws || !me || !drawn) return null;
  const { active } = ws, tabs = row, all = ws.tabs.length;
  const go = (i: number) => { const t = tabs[(i + tabs.length) % tabs.length]; ws.activate(t.id); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-ws-panel="${t.id}"] [data-ws-tab="${t.id}"]`)?.focus()); };
  const onKey = (e: React.KeyboardEvent, i: number, id: string) => {
    if (e.key === "ArrowRight") go(i + 1); else if (e.key === "ArrowLeft") go(i - 1); else if (e.key === "Home") go(0); else if (e.key === "End") go(tabs.length - 1);
    else if (e.key === "Delete" && all > 1) ws.close(id); else return;   // close() focuses the next tab
    e.preventDefault();
  };
  const name = (t: Tab) => `${t.title}${ws.dirty.has(t.id) ? " (unsaved changes)" : ""}`;
  return (
    <div ref={box} className="pointer-events-auto sticky top-14 z-20 border-b border-border bg-surface" data-workspace-strip>
      {/* Break M3: each tab is `relative`, so its absolutely placed sr-only text stays inside the strip's own scroll and never widens the page. */}
      <nav aria-label="Open items" className="hidden min-w-0 items-end gap-1 overflow-x-auto px-3 pt-1.5 md:flex" data-ws-strip>
        {/* REVIEW-7572 (EXPERIENCE §M12, roving tabindex): with the hidden view tab shown no drawn tab is active, so the first
            one is the row's Tab stop; without it, Tab never reached the way back to the record. */}
        {tabs.map((t, i) => {
          const on = t.id === active;
          return (
            <button key={t.id} ref={(el) => { if (el) refs.current.set(t.id, el); }} type="button" aria-current={on ? "page" : undefined} tabIndex={on || (onView && i === 0) ? 0 : -1} title={t.path}
              aria-keyshortcuts={all > 1 ? "Delete" : undefined} data-ws-tab={t.id} data-ws-path={t.path}
              onClick={() => { ws.activate(t.id); focusTab(t.id); }} onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); ws.close(t.id); } }} onKeyDown={(e) => onKey(e, i, t.id)}
              className={cn("group relative flex h-9 max-w-56 min-w-24 shrink-0 items-center gap-1.5 rounded-t-lg border border-b-0 px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                on ? "border-border bg-surface-raised font-medium text-text" : "border-transparent text-text-muted hover:bg-text/5")}>
              {ws.dirty.has(t.id) ? <span aria-hidden data-ws-dirty className="size-2 shrink-0 rounded-full bg-primary" /> : null}
              <span className="truncate">{t.title}</span>
              <span className="sr-only">{ws.dirty.has(t.id) ? ", unsaved changes" : ""}</span>
              {all > 1 ? <span aria-hidden data-ws-close title="Close (Delete)" onClick={(e) => { e.stopPropagation(); ws.close(t.id); }}
                className="ml-auto grid size-6 shrink-0 place-items-center rounded hover:bg-text/10"><X className="size-3.5" /></span> : null}
            </button>
          );
        })}
      </nav>
      <div className="flex items-center gap-2 px-4 py-1.5 md:hidden">
        <button type="button" aria-expanded={menu} onClick={() => setMenu((m) => !m)} data-ws-menu className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium"><FoldArrow open={menu} />Open items ({tabs.length})</button>
        <span className="min-w-0 truncate text-sm text-text-muted">{ws.tabs.find((t) => t.id === active)?.title}</span>
      </div>
      {menu ? <ul className="flex flex-col gap-1 border-t border-border px-4 py-2 md:hidden" aria-label="Open items">
        {tabs.map((t) => <li key={t.id} className="flex items-center gap-2">
          <button type="button" aria-current={t.id === active ? "page" : undefined} onClick={() => { setMenu(false); ws.activate(t.id); }} className="min-h-11 min-w-0 flex-1 truncate rounded-lg px-2 text-left text-sm hover:bg-text/5">{name(t)}</button>
          {all > 1 ? <button type="button" aria-label={`Close ${t.title}`} onClick={() => ws.close(t.id)} className="grid size-11 place-items-center rounded-lg hover:bg-text/5"><X className="size-4" aria-hidden /></button> : null}
        </li>)}
      </ul> : null}
      {/* Breaker N3 on 30ab3cde2: the notice floats just under the strip, so the strip never grows and the page never moves under the pointer. */}
      {ws.notice ? <p role="status" data-ws-notice className="absolute inset-x-0 top-full border-b border-border bg-surface px-4 py-1 text-sm text-warning-foreground shadow-sm">{ws.notice}</p> : null}
    </div>
  );
}
