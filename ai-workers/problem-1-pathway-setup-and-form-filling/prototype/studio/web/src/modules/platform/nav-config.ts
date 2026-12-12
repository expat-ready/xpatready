// ADOPT-05 (CR-870, R1.80 anchor; concept screens/adopt-05-nav-shell, the tech lead's answers on #6626): the one staff menu
// config. Both menus (the narrow rows above the page and the wide side column, modules/platform/frame.tsx) and the crumb
// trail's first word read it, so a later row (ADOPT-13's settings hub, PL-22's header crumbs) has one source. The entries
// stay in their two lists (ACCOUNT_SECTIONS, WORK_MENU), each naming its group; key rules are visibleSections, unchanged.
// Relative imports only, so a Node check reads it (tests/check_adopt05_nav_shell_browser.ts).
import { ACCOUNT_SECTIONS, visibleSections, type AccountSection, type NavGroupId } from "./account-sections.ts";
import { WORK_MENU, type WorkLink } from "./home/release-one-menu.ts";

export type NavGroup = { id: NavGroupId; label: string;
  /** The group's own first page: the crumb trail's first crumb links here; null: plain words (no Firm settings page until ADOPT-13). */ home: string | null;
  /** Inside the group, which list's entries come first; each list keeps its own order (challenge M1). */ first: "account" | "work" };

/** The four groups, in menu order (the Demo group is the frame's own, unchanged). */
export const NAV_GROUPS: readonly NavGroup[] = [
  { id: "work", label: "Work", home: "/home", first: "account" },
  { id: "clients", label: "Clients and cases", home: "/clients", first: "work" },
  { id: "firm", label: "Firm settings", home: null, first: "account" },
  { id: "account", label: "My account", home: "/account", first: "account" },
];

/** One menu entry: from My account's list (`account`, drawn with data-account-section and its count) or the Work list (`work`). */
export type NavEntry = { label: string; to: string; group: NavGroupId; source: "account" | "work"; count?: AccountSection["count"]; hint?: string };
export type NavSection = { group: NavGroup; entries: NavEntry[] };

const fromAccount = (s: AccountSection): NavEntry => ({ label: s.label, to: s.path, group: s.group, source: "account", count: s.count });
const fromWork = (l: WorkLink): NavEntry => ({ label: l.label, to: l.to, group: l.group, source: "work", hint: l.hint });

/** The groups this person sees, in order: My account's entries filtered by visibleSections (BR-2, unchanged), the Work
 *  list's entries for every signed-in staff member (as before; each page checks its own keys); a group with no entry is
 *  left out (BR-3). The lists are parameters so a check can plant its own. */
export function navSections(keys: readonly string[], account: readonly AccountSection[] = ACCOUNT_SECTIONS, work: readonly WorkLink[] = WORK_MENU): NavSection[] {
  const a = visibleSections(account, keys).map(fromAccount), w = work.map(fromWork);
  return NAV_GROUPS.map((group) => {
    const mine = (list: NavEntry[]) => list.filter((e) => e.group === group.id);
    return { group, entries: group.first === "account" ? [...mine(a), ...mine(w)] : [...mine(w), ...mine(a)] };
  }).filter((s) => s.entries.length > 0);
}

/** The group of the page at this address: its own entry, else the entry whose address it sits under (/platform/offices/x
 *  is Offices); null when no entry matches. */
export function groupOf(pathname: string, account: readonly AccountSection[] = ACCOUNT_SECTIONS, work: readonly WorkLink[] = WORK_MENU): NavGroup | null {
  const all = [...account.map(fromAccount), ...work.map(fromWork)];
  const hit = all.find((e) => e.to === pathname) ?? all.filter((e) => pathname.startsWith(`${e.to}/`)).sort((x, y) => y.to.length - x.to.length)[0];
  return hit ? NAV_GROUPS.find((g) => g.id === hit.group) ?? null : null;
}

/** Q2 (the tech lead on #6626): the crumb trail's first crumb names the page's group ("Firm settings › Team"); a staff page
 *  no entry matches keeps "My account", as before. */
export function placeCrumb(pathname: string): { label: string; to?: string } {
  const g = groupOf(pathname);
  if (!g) return { label: "My account", to: "/account" };
  return g.home ? { label: g.label, to: g.home } : { label: g.label };
}
