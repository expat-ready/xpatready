// PF-31's workspace tabs, the parts with no React (QA-1078): a tab's shape, its item, and joinKept, so a plain check can
// test them (tests/check_qa1078_join_kept.ts) and workspace.tsx re-exports them as before.
import { parsePath, type NavigationType } from "react-router-dom";

export const TAB_CAP = 12;
export type Tab = { id: string; path: string; title: string; nav: number; type: NavigationType; scroll: number; state?: unknown };
/** The item a tab shows: its address without query or hash ("/platform/offices/abc"). Two tabs never share one. */
export const itemOf = (path: string) => { const p = parsePath(path).pathname || "/"; return p.length > 1 ? p.replace(/\/+$/, "") : p; };
/** Each id once, the first kept (QA-1078: a list saved with one id twice is read as the first of them). */
export const onceEach = <T extends { id: string }>(ts: T[]) => { const seen = new Set<string>(); return ts.filter((t) => !seen.has(t.id) && !!seen.add(t.id)); };
/** QA-1078: the tabs once a person's kept tabs join a page built before their session came back (null: nothing changes).
 *  A full load builds its tabs from the "local" list, and that list holds the ids of this person's tabs (both are saved
 *  from the same page), so a tab here may already carry a kept tab's id. The shown one (`on`) was moved to the typed
 *  address by load(): it wins, and its kept copy never joins again (two tabs with one id drew the old address over the new
 *  one: /account after /cases showed the case list). Any other tab with a kept id is a copy from the last full load: the
 *  person's kept copy, moved since, wins (review r1). Every address is settled together (Copilot on #6520: one tab may move
 *  into another's old address while that one moves away): the shown tab's first, then each kept copy's, then the rest keep
 *  theirs; a tab whose address another tab now shows is dropped. None but the shown tab is mounted yet, so nothing on
 *  screen changes and nothing is lost (drafts are kept by address). Then the kept tabs not here join, each id and address once. */
export function joinKept(shown: Tab[], on: string, kept: Tab[]): Tab[] | null {
  const byId = new Map(kept.map((t) => [t.id, t]));
  const used = new Set(shown.filter((t) => t.id === on).map((t) => itemOf(t.path)));
  const settled = new Map<string, Tab>();
  for (const t of shown) { const k = t.id === on ? undefined : byId.get(t.id); if (k && !used.has(itemOf(k.path))) { used.add(itemOf(k.path)); settled.set(t.id, k.path === t.path ? t : { ...t, path: k.path, title: k.title, nav: t.nav + 1 }); } }
  for (const t of shown) if (t.id !== on && !settled.has(t.id) && !used.has(itemOf(t.path))) { used.add(itemOf(t.path)); settled.set(t.id, t); }
  const newer = shown.flatMap((t) => (t.id === on ? [t] : settled.has(t.id) ? [settled.get(t.id)!] : []));
  const ids = new Set(newer.map((t) => t.id));
  const joining = onceEach(kept).filter((t) => !used.has(itemOf(t.path)) && !ids.has(t.id) && !!used.add(itemOf(t.path)));
  return joining.length || newer.length !== shown.length || newer.some((t, i) => t !== shown[i]) ? [...newer, ...joining].slice(0, TAB_CAP) : null;
}
