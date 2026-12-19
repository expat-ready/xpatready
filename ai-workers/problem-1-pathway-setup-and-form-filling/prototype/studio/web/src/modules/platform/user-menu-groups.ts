// UI-3a (UI-SHELL-POLISH concept §2.1 "Fewer entries", §2.2 "user menu", §8 row UI-3; UXL-06, UXL-08, challenge m7): the
// user menu's entries, from the My account group of account-sections.ts (one source; visibleSections keeps the key rules),
// in four groups, then Sign out set apart (the frame draws it). And the collapsible side-menu groups' rules: which group
// is open, kept per browser. Relative imports only, so a test reads it in Node (tests/check_ui3a_user_menu_rules.ts).
import { ACCOUNT_SECTIONS, visibleSections, type AccountSection, type NavGroupId } from "./account-sections.ts";

/** The user menu's groups, in order, each naming its entries by address (concept §2.2). An address not listed in any group
 *  but in the My account group still shows, in a last group "More", so a later row's entry is never lost. */
export const USER_MENU_GROUPS: readonly { id: string; label: string; paths: readonly string[] }[] = [
  { id: "profile", label: "Your profile and hours", paths: ["/account", "/account/licence", "/account/availability"] },
  { id: "connections", label: "Connections", paths: ["/account/video", "/account/calendar", "/account/email"] },
  { id: "notifications", label: "Notifications", paths: ["/account/notifications"] },
  { id: "help", label: "Help and support", paths: ["/platform/support"] },
];

export type UserMenuGroup = { id: string; label: string; entries: AccountSection[] };

/** The user menu this person sees: My account's entries they may open, grouped; an empty group is left out. */
export function userMenuGroups(keys: readonly string[], sections: readonly AccountSection[] = ACCOUNT_SECTIONS): UserMenuGroup[] {
  const mine = visibleSections(sections.filter((s) => s.group === "account"), keys);
  const byPath = new Map(mine.map((s) => [s.path, s]));
  const listed = new Set(USER_MENU_GROUPS.flatMap((g) => g.paths));
  const groups: UserMenuGroup[] = USER_MENU_GROUPS.map((g) => ({ id: g.id, label: g.label, entries: g.paths.map((p) => byPath.get(p)).filter((s): s is AccountSection => !!s) }));
  groups.push({ id: "more", label: "More", entries: mine.filter((s) => !listed.has(s.path)) });
  return groups.filter((g) => g.entries.length > 0);
}

/** The avatar's letters: the first letters of the first and last words of the person's name ("Owner" → "OW": a one-word
 *  name gives its first two letters), in capitals; "" when there are no letters. */
export function avatarLetters(name: string): string {
  const words = name.split(/\s+/).map((w) => [...w].filter((c) => /\p{L}/u.test(c)).join("")).filter(Boolean);
  if (!words.length) return "";
  const pick = words.length === 1 ? [...words[0]!].slice(0, 2).join("") : `${[...words[0]!][0]}${[...words[words.length - 1]!][0]}`;
  return pick.toLocaleUpperCase();
}

// Collapsible groups (concept §2.1; §8 row UI-3 "groups collapse by mouse and keyboard (aria-expanded) and remember").
/** localStorage key: the groups this browser has opened or closed, { [group]: true | false }. */
export const NAV_OPEN_KEY = "xr-nav-groups";
/** Open until the person closes them; Reports and Corporate start closed. */
export const DEFAULT_OPEN: Readonly<Record<string, boolean>> = { work: true, clients: true, firm: true, reports: false, corporate: false };

/** The stored choices, read safely: anything but an object of booleans is ignored. */
export function readOpen(raw: string | null): Record<string, boolean> {
  try {
    const v: unknown = raw ? JSON.parse(raw) : null;
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, b]) => typeof b === "boolean")) as Record<string, boolean>;
  } catch { return {}; }
}

/** Is this group open? The group of the current page always is; else this browser's choice; else the default (open
 *  unless named closed). */
export function groupOpen(group: NavGroupId | string, stored: Readonly<Record<string, boolean>>, current: string | null): boolean {
  if (group === current) return true;
  return stored[group] ?? DEFAULT_OPEN[group] ?? true;
}

/** The choices after the person opens or closes a group. */
export const toggled = (stored: Readonly<Record<string, boolean>>, group: string, open: boolean): Record<string, boolean> => ({ ...stored, [group]: open });
