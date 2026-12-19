// PF-31's workspace tabs, the parts with no React (QA-1078): a tab's shape, its item, and joinKept, so a plain check can
// test them (tests/check_qa1078_join_kept.ts) and workspace.tsx re-exports them as before.
import { parsePath, type NavigationType } from "react-router-dom";

/** UI-10 (P-1063): at most 12 record tabs; the view (below) is not counted. */
export const TAB_CAP = 12;
/** UI-10 (concept UI-SHELL-POLISH §11.4, P-1063, superseding PF-31's "menu links open or focus a tab"): only records (a case,
 *  a client, a lead) open as tabs. Every other page (Home, a list, Tasks, settings, My account) shows in the one view: a tab
 *  the row never draws, whose page a menu click replaces. `pinned`: kept first and never closed to make room. `used`: when
 *  it was last shown (the least recently used unpinned tab makes room for a 13th). */
export type Tab = { id: string; path: string; title: string; nav: number; type: NavigationType; scroll: number; state?: unknown; pinned?: boolean; used?: number };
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

/** UI-10: the record an address belongs to, or null for any other page. A case with all its pages (/cases/<id>/review),
 *  a client (/clients/<id>, and a client's cases /cases/clients/<login>) and a lead (/front-office/leads/<id>). */
const RECORDS: readonly [RegExp, RecordKind][] = [
  [/^\/cases\/clients\/[^/]+/i, "client"],
  [/^\/cases\/(?!clients(?:\/|$))[^/]+/i, "case"],
  [/^\/clients\/(?!lmia-files(?:\/|$))[^/]+/i, "client"],   // breaker S3: an LMIA file (/clients/lmia-files/<id>) is no client
  [/^\/front-office\/leads\/[^/]+/i, "lead"],
];
export type RecordKind = "case" | "client" | "lead";
export function recordOf(path: string): { key: string; kind: RecordKind } | null {
  const p = itemOf(path);
  for (const [re, kind] of RECORDS) { const m = p.match(re); if (m) return { key: m[0].toLowerCase(), kind }; }
  return null;
}
export const isRecord = (path: string) => recordOf(path) !== null;
/** The same record (any of its pages), or else the same page. */
export const sameItem = (a: string, b: string) => { const ra = recordOf(a), rb = recordOf(b); return ra || rb ? !!ra && !!rb && ra.key === rb.key : itemOf(a) === itemOf(b); };
/** A tab the row leaves out: the view (any tab not on a record). */
export const offRow = (t: Tab) => !isRecord(t.path);
/** Where a record's tab goes when it closes and nothing else is open: its list. */
export const listOf = (path: string) => { const r = recordOf(path); return r?.kind === "lead" ? "/front-office/leads" : r && /^\/clients\//i.test(itemOf(path)) ? "/clients" : "/cases"; };
/** The row's order: pinned tabs first, each group in the order opened. */
export const rowOf = (ts: Tab[]) => { const r = ts.filter((t) => !offRow(t)); return [...r.filter((t) => t.pinned), ...r.filter((t) => !t.pinned)]; };
/** One view at most: every record tab stays, and of the other tabs those in `keep` (mounted ones), else the first. */
export function oneView(ts: Tab[], keep: ReadonlySet<string> = new Set()): Tab[] {
  const views = ts.filter(offRow), kept = views.filter((t) => keep.has(t.id)), stay = new Set((kept.length ? kept : views.slice(0, 1)).map((t) => t.id));
  return ts.filter((t) => !offRow(t) || stay.has(t.id));
}
/** The tab that makes room for a 13th: the least recently used record tab that is not pinned, not shown and has no unsaved
 *  changes (null: none may go). */
export function roomFrom(ts: Tab[], active: string, unsaved: (t: Tab) => boolean): Tab | null {
  const can = ts.map((t, i) => [t, i] as const).filter(([t]) => !offRow(t) && !t.pinned && t.id !== active && !unsaved(t));
  can.sort(([a, i], [b, j]) => (a.used ?? -1) - (b.used ?? -1) || i - j);
  return can[0]?.[0] ?? null;
}
/** A record tab's label (P-1063): "Client · case number" for a case once its client is known, "Lead · name" for a lead;
 *  any other tab keeps the name its page gives. */
export function recordTitle(path: string, title: string | null, caseClient?: { client: string; number: string } | null): string | null {
  const r = recordOf(path);
  if (r?.kind === "case" && caseClient?.client && caseClient.number) return `${caseClient.client} · ${caseClient.number}`;
  if (r?.kind === "lead" && title && title !== "Lead" && !title.startsWith("Lead · ")) return `Lead · ${title}`;
  return title;
}
/** How many of the row's tabs fit (the rest fold into "+N"): widths in row order, the room, the "+N" button's width. */
export function fitCount(widths: number[], room: number, more: number, gap = 4): number {
  const total = widths.reduce((a, w) => a + w + gap, 0);
  if (total <= room) return widths.length;
  let used = 0, n = 0;
  for (const w of widths) { if (used + w + gap > room - more) break; used += w + gap; n++; }
  return Math.max(1, n);
}
