// PF-31's workspace tabs, the parts with no React (QA-1078): a tab's shape, its item, and joinKept, so a plain check can
// test them (tests/check_qa1078_join_kept.ts) and workspace.tsx re-exports them as before.
import { parsePath, type NavigationType } from "react-router-dom";

export const TAB_CAP = 12;
/** `view` (SETTINGS-NO-TAB, UI-SHELL-POLISH F11, P-1063): the one tab a menu's settings or My account link shows its page in;
 *  the tab row never draws it while it shows such a page, so those pages replace the view and make no tab. */
export type Tab = { id: string; path: string; title: string; nav: number; type: NavigationType; scroll: number; state?: unknown; view?: boolean;
  /** Review N2 on #7572: opened by the person's own Ctrl/Cmd- or middle-click; never taken over as the view tab. */ asked?: boolean };
/** The item a tab shows: its address without query or hash ("/platform/offices/abc"). Two tabs never share one. */
export const itemOf = (path: string) => { const p = parsePath(path).pathname || "/"; return p.length > 1 ? p.replace(/\/+$/, "") : p; };
/** Each id once, the first kept (QA-1078: a list saved with one id twice is read as the first of them). */
export const onceEach = <T extends { id: string }>(ts: T[]) => { const seen = new Set<string>(); return ts.filter((t) => !seen.has(t.id) && !!seen.add(t.id)); };
/** QA-1078: the tabs once a person's kept tabs join a page built before their session came back (null: nothing changes).
 *  A full load builds its tabs from the "local" list, and that list holds the ids of this person's tabs (both are saved
 *  from the same page), so a tab here may already carry a kept tab's id. A tab in `held` (the shown one, and any other
 *  already mounted: Lead 22's sign-in in place keeps its page and dialog) keeps its address: the shown one was moved to
 *  the typed address by load(), and its kept copy never joins again (two tabs with one id drew the old address over the
 *  new one: /account after /cases showed the case list). Any other tab with a kept id is a copy from the last full load:
 *  the person's kept copy, moved since, wins (review r1). Every address is settled together (Copilot on #6520: one tab may
 *  move into another's old address while that one moves away): the held tabs' first, then each kept copy's, then the rest
 *  keep theirs; a tab whose address another tab now shows is dropped. Only unmounted tabs move or go, so nothing on screen
 *  changes and nothing typed is lost (drafts are kept by address; fresh review r4 n1). Then the kept tabs not here join,
 *  each id and address once. */
export function joinKept(shown: Tab[], held: ReadonlySet<string>, kept: Tab[]): Tab[] | null {
  const byId = new Map(kept.map((t) => [t.id, t]));
  const used = new Set(shown.filter((t) => held.has(t.id)).map((t) => itemOf(t.path)));
  const settled = new Map<string, Tab>();
  for (const t of shown) { const k = held.has(t.id) ? undefined : byId.get(t.id); if (k && !used.has(itemOf(k.path))) { used.add(itemOf(k.path)); settled.set(t.id, k.path === t.path ? t : { ...t, path: k.path, title: k.title, nav: t.nav + 1 }); } }
  for (const t of shown) if (!held.has(t.id) && !settled.has(t.id) && !used.has(itemOf(t.path))) { used.add(itemOf(t.path)); settled.set(t.id, t); }
  const newer = shown.flatMap((t) => (held.has(t.id) ? [t] : settled.has(t.id) ? [settled.get(t.id)!] : []));
  const ids = new Set(newer.map((t) => t.id));
  const joining = onceEach(kept).filter((t) => !used.has(itemOf(t.path)) && !ids.has(t.id) && !!used.add(itemOf(t.path)));
  return joining.length || newer.length !== shown.length || newer.some((t, i) => t !== shown[i]) ? [...newer, ...joining].slice(0, TAB_CAP) : null;
}

/** SETTINGS-NO-TAB (F11; concept UI-SHELL-POLISH §11.4, P-1063 records-only tab row): the addresses of settings and My
 *  account pages, each with every address under it. Written out here, not read from hub-sections.ts or account-sections.ts:
 *  this file is in the first load (index.html), and importing those would pull them into it (check_adopt04_chunks.ts FAIL 3,
 *  review I1 on #7572). tests/check_tab_row.ts S0 fails when a My account or firm entry of ACCOUNT_SECTIONS, or a hub section
 *  (hubPaths), is missing here. */
export const SETTINGS_PREFIXES: readonly string[] = [
  "/account", "/settings", "/front-office/settings", "/money/settings",
  // the settings hub's sections (settings/hub-sections.ts HUB_GROUPS) and the Activity log, reached from Your data
  "/platform/firm-profile", "/platform/offices", "/platform/branding", "/platform/terms", "/platform/advanced",
  "/platform/team", "/platform/licences", "/platform/security",
  "/platform/templates", "/platform/automatic-messages", "/platform/connections",
  "/platform/import", "/platform/custom-fields", "/platform/your-data",
  "/platform/trust",
];
/** Settings pages matched alone, not with the addresses under them: the hub, Help & support (a ticket, /platform/support/<id>,
 *  is a record and makes a tab) and the Activity log (hub-sections.ts ALSO). */
export const SETTINGS_EXACT: readonly string[] = ["/platform/settings", "/platform/support", "/platform/activity-log"];
/** An address as the router matches it: decoded, any case, no trailing slash (as hub-sections.ts normPath). */
const norm = (path: string) => { let p = itemOf(path); try { p = decodeURI(p); } catch { /* keep it as given */ } p = p.toLowerCase(); return p.length > 1 ? p.replace(/\/+$/, "") : p; };
/** A settings or My account page: My account (/account, Calendar, Email, Licence, …), the settings hub and every hub section
 *  with its sub-pages, Plan and billing, Help & support, and the front office's and money's own settings pages. */
export function isSettingsPage(path: string): boolean {
  const p = norm(path);
  return SETTINGS_EXACT.includes(p) || SETTINGS_PREFIXES.some((s) => p === s || p.startsWith(`${s}/`));
}
/** A tab the row leaves out: the view tab while it shows a settings or My account page. */
export const offRow = (t: Tab) => !!t.view && isSettingsPage(t.path);
