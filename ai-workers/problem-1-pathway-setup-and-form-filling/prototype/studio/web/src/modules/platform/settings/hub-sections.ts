// ADOPT-13 (CR-878, R1.92; concept screens/adopt-13-settings-hub §8, §9): the settings hub's six groups, as paths into
// ACCOUNT_SECTIONS (labels and keys are read from there, never copied: the key rule stays visibleSections), and which hub
// section an address belongs to. Pure, with relative imports only, so a Node check reads it
// (tests/check_adopt13_settings_hub_browser.ts). The hub page (hub-page.tsx) and PlatformFrame's hub menu (frame.tsx) draw it.
import { ACCOUNT_SECTIONS, visibleSections, type AccountSection } from "../account-sections.ts";

/** The hub's own address; the side menu's one "Settings" entry (ACCOUNT_SECTIONS) opens it. */
export const SETTINGS_PATH = "/platform/settings";

export type HubGroup = { id: string; label: string; paths: readonly string[] };

/** The row's six groups and their order (BR-1). */
export const HUB_GROUPS: readonly HubGroup[] = [
  // QA-1315 round 3 (Lead 4 on Question 4): the side menu's group is "Firm"; this group is named by what it holds.
  { id: "firm", label: "Firm details", paths: ["/platform/firm-profile", "/platform/offices", "/platform/branding", "/platform/terms", "/platform/advanced"] },
  { id: "people", label: "People", paths: ["/platform/team", "/platform/licences", "/platform/security"] },
  // QA-1315 (Lead 3, 15 Dec; amends ADOPT-13 Q4): one place per setting: Notifications and Help & support are each
  // person's own and stay in My account only, so the hub lists neither.
  { id: "messages", label: "Messages", paths: ["/platform/templates", "/platform/automatic-messages", "/platform/connections"] },
  { id: "data", label: "Data", paths: ["/platform/import", "/platform/custom-fields", "/platform/your-data"] },
  { id: "billing", label: "Billing", paths: ["/settings/billing"] },
  { id: "help", label: "Help", paths: ["/platform/trust"] },
];

/** Addresses that sit outside their section's own path but belong to it: the Activity log is reached from Your data (AUD-4s C5). Every other sub-address is found by its section's path prefix (/platform/offices/<id> is Offices). */
const ALSO: Readonly<Record<string, string>> = { "/platform/activity-log": "/platform/your-data" };

/** An address as the router matches it (break B3, B4): decoded, any case, no trailing slash. */
export function normPath(pathname: string): string {
  let p = pathname; try { p = decodeURI(p); } catch { /* keep it as given */ }
  p = p.toLowerCase();
  return p.length > 1 ? p.replace(/\/+$/, "") : p;
}

export const hubPaths = (groups: readonly HubGroup[] = HUB_GROUPS) => groups.flatMap((g) => g.paths);

export type HubSectionGroup = { group: HubGroup; sections: AccountSection[] };

/** The groups this person sees, in order, each with its visible sections in the row's order: a section only for a person
 *  holding its key (visibleSections, BR-2); a group with no visible section is left out. A path that is not an
 *  ACCOUNT_SECTIONS entry is never shown. */
export function hubGroups(keys: readonly string[], groups: readonly HubGroup[] = HUB_GROUPS, sections: readonly AccountSection[] = ACCOUNT_SECTIONS): HubSectionGroup[] {
  const mine = visibleSections(sections, keys);
  return groups.map((group) => ({ group, sections: group.paths.map((p) => mine.find((s) => s.path === p)).filter((s): s is AccountSection => !!s) }))
    .filter((g) => g.sections.length > 0);
}

/** The hub section an address belongs to (its own path, a path under it, or an ALSO address), or null. The hub page itself
 *  is no section. */
export function hubSectionOf(pathname: string, groups: readonly HubGroup[] = HUB_GROUPS): string | null {
  const p = normPath(pathname);
  const all = hubPaths(groups);
  if (all.includes(p)) return p;
  if (ALSO[p] && all.includes(ALSO[p])) return ALSO[p];
  return all.filter((s) => p.startsWith(`${s}/`)).sort((x, y) => y.length - x.length)[0] ?? null;
}

/** A hub address the side menu's "Settings" entry stands for: the hub page, or a section whose ACCOUNT_SECTIONS entry is in
 *  the firm group (Notifications and Help & support stay My account's, concept Q4). */
export function underSettings(pathname: string, sections: readonly AccountSection[] = ACCOUNT_SECTIONS): boolean {
  if (normPath(pathname) === SETTINGS_PATH) return true;
  const s = hubSectionOf(pathname);
  return !!s && sections.find((e) => e.path === s)?.group === "firm";
}
