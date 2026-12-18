// ADOPT-05 (CR-870, R1.80 anchor; concept screens/adopt-05-nav-shell, the tech lead's answers on #6626): the one staff menu
// config. Both menus (the narrow rows above the page and the wide side column, modules/platform/frame.tsx) and the crumb
// trail's first word read it, so a later row (ADOPT-13's settings hub, PL-22's header crumbs) has one source. The entries
// stay in their two lists (ACCOUNT_SECTIONS, WORK_MENU), each naming its group; key rules are visibleSections, unchanged.
// Relative imports only, so a Node check reads it (tests/check_adopt05_nav_shell_browser.ts).
import { ACCOUNT_SECTIONS, visibleSections, type AccountSection, type NavGroupId } from "./account-sections.ts";
import { CORPORATE_MENU, WORK_MENU, type WorkLink } from "./home/release-one-menu.ts";
import { hubPaths, hubSectionOf, normPath, SETTINGS_PATH, underSettings } from "./settings/hub-sections.ts";   // ADOPT-13

export type NavGroup = { id: NavGroupId; label: string;
  /** The group's own first page: the crumb trail's first crumb links here; null: plain words. */ home: string | null;
  /** Inside the group, which list's entries come first; each list keeps its own order (challenge M1). */ first: "account" | "work" };

/** The groups, in menu order (the Demo group is the frame's own, unchanged). */
export const NAV_GROUPS: readonly NavGroup[] = [
  { id: "work", label: "Work", home: "/home", first: "account" },
  { id: "clients", label: "Clients and cases", home: "/clients", first: "work" },
  // CORP-NAV (P-1040): the optional corporate module's section; it has an entry only when the firm's plan includes it
  // (the frame passes workMenu(true)), and a group with no entry is left out (BR-3).
  { id: "corporate", label: "Corporate", home: "/corporate/employers", first: "work" },
  // QA-1315 (Lead 3, 15 Dec; amends ADOPT-13 Q3): the group is "Firm", so the side menu never shows a "Settings" group
  // holding one "Settings" entry; the entry, the hub's heading and the crumb keep the one name "Settings".
  { id: "firm", label: "Firm", home: SETTINGS_PATH, first: "account" },
  { id: "account", label: "My account", home: "/account", first: "account" },
];

/** UI-2 (UI-SHELL-POLISH concept §2.1, §7: data, no rule): each entry's 16 px icon, named here and drawn by the frame from
 *  lucide-react (already a dependency), so this file stays readable by a Node check. An address with no icon draws none. */
export type NavIconName = "home" | "tasks" | "leads" | "prospects" | "bookings" | "reports" | "complaints" | "clients" | "cases" | "unmatched"
  | "employers" | "settings" | "web-form" | "profile" | "licence" | "availability" | "video" | "calendar" | "email" | "notifications" | "help";
export const NAV_ICONS: Readonly<Record<string, NavIconName>> = {
  "/home": "home", "/tasks": "tasks", "/front-office/leads": "leads", "/front-office/pipeline": "prospects", "/front-office/bookings": "bookings",
  "/platform/reports": "reports", "/platform/complaints": "complaints", "/clients": "clients", "/cases": "cases", "/platform/unmatched": "unmatched",
  "/corporate/employers": "employers", [SETTINGS_PATH]: "settings", "/front-office/settings/web-form": "web-form",
  "/account": "profile", "/account/licence": "licence", "/account/availability": "availability", "/account/video": "video", "/account/calendar": "calendar",
  "/account/email": "email", "/account/notifications": "notifications", "/platform/support": "help",
};

/** One menu entry: from My account's list (`account`, drawn with data-account-section and its count) or the Work list (`work`). */
/** UI-2: the selected tint of the side menu's and the settings hub's current entry: UI-1a's --color-selected (primary-50,
 *  a 12 % primary mix in the dark sheet); until that sheet is on main, a 10 % primary mix on the surface, which reads in both themes. */
export const SELECTED_BG = "bg-[var(--color-selected,color-mix(in_srgb,var(--color-primary)_10%,var(--color-surface-raised)))]";
export type NavEntry = { label: string; to: string; group: NavGroupId; source: "account" | "work"; count?: AccountSection["count"]; hint?: string; icon?: NavIconName };
export type NavSection = { group: NavGroup; entries: NavEntry[] };

const fromAccount = (s: AccountSection): NavEntry => ({ label: s.label, to: s.path, group: s.group, source: "account", count: s.count, icon: NAV_ICONS[s.path] });
const fromWork = (l: WorkLink): NavEntry => ({ label: l.label, to: l.to, group: l.group, source: "work", hint: l.hint, icon: NAV_ICONS[l.to] });

/** The groups this person sees, in order: My account's entries filtered by visibleSections (BR-2, unchanged), the Work
 *  list's entries for every signed-in staff member but one that names a key the person lacks (BASICS-SWEEP-ROLES R-1; each
 *  page still checks its own keys); a group with no entry is left out (BR-3). The lists are parameters so a check can plant its own. */
export function navSections(keys: readonly string[], account: readonly AccountSection[] = ACCOUNT_SECTIONS, work: readonly WorkLink[] = WORK_MENU): NavSection[] {
  // ADOPT-13 BR-4: a firm entry that sits in the settings hub is not in the side menu (the one "Settings" entry opens the hub);
  // My account's own entries (Notifications, Help & support) are in My account only, never also in the hub (QA-1315).
  const inHub = new Set(hubPaths());
  const a = visibleSections(account, keys).filter((s) => !(s.group === "firm" && inHub.has(s.path))).map(fromAccount), w = work.filter((l) => !l.key || keys.includes(l.key)).map(fromWork);
  return NAV_GROUPS.map((group) => {
    const mine = (list: NavEntry[]) => list.filter((e) => e.group === group.id);
    return { group, entries: group.first === "account" ? [...mine(a), ...mine(w)] : [...mine(w), ...mine(a)] };
  }).filter((s) => s.entries.length > 0);
}

/** The group of the page at this address: its own entry, else the entry whose address it sits under (/platform/offices/x
 *  is Offices); null when no entry matches. */
export function groupOf(pathname: string, account: readonly AccountSection[] = ACCOUNT_SECTIONS, work: readonly WorkLink[] = [...WORK_MENU, ...CORPORATE_MENU]): NavGroup | null {
  const all = [...account.map(fromAccount), ...work.map(fromWork)];
  const hit = all.find((e) => e.to === pathname) ?? all.filter((e) => pathname.startsWith(`${e.to}/`)).sort((x, y) => y.to.length - x.to.length)[0];
  return hit ? NAV_GROUPS.find((g) => g.id === hit.group) ?? null : null;
}

/** Q2 (the tech lead on #6626): the crumb trail's first crumb names the page's group ("Settings › Team", ADOPT-13); a staff page
 *  no entry matches keeps "My account", as before. */
export function placeCrumb(pathname: string): { label: string; to?: string } {
  // ADOPT-13 (challenge M4): the hub page's trail is "Settings" alone; a firm section of the hub, its sub-addresses and the
  // Activity log start "Settings", linking to the hub.
  if (normPath(pathname) === SETTINGS_PATH) return { label: "Settings" };
  if (underSettings(pathname) && hubSectionOf(pathname)) return { label: "Settings", to: SETTINGS_PATH };
  const g = groupOf(pathname);
  if (!g) return { label: "My account", to: "/account" };
  if (g.id === "firm") return { label: "Settings", to: SETTINGS_PATH };   // QA-1315: the crumb keeps "Settings" (Web form too), the hub's one name
  return g.home ? { label: g.label, to: g.home } : { label: g.label };
}

/** BASICS-SWEEP-NAV (qa basics sweep, 17 Dec): the crumb that names the page itself when the page gives none of its own and
 *  its address is a menu entry whose words differ from the group's first crumb (/clients: "Clients and cases › Clients",
 *  /cases: "Clients and cases › Cases"). Without it both pages' trails, and so their workspace tabs, read "Clients and
 *  cases", and the trail's last item did not match the page's heading (ADOPT-05 BR-5). null: no crumb to add (an address
 *  no entry names exactly, or an entry named as its group's crumb, as the Settings hub is). */
export function pageCrumb(pathname: string, account: readonly AccountSection[] = ACCOUNT_SECTIONS, work: readonly WorkLink[] = [...WORK_MENU, ...CORPORATE_MENU]): { label: string } | null {
  const p = normPath(pathname);
  const hit = [...account.map(fromAccount), ...work.map(fromWork)].find((e) => e.to === p);
  return hit && hit.label !== placeCrumb(p).label ? { label: hit.label } : null;
}
