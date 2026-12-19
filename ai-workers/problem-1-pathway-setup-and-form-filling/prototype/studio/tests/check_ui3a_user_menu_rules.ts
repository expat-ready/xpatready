// UI-3a (UI-SHELL-POLISH, R1.80; concept product/screens/UI-SHELL-POLISH/concept.md §2.1, §2.2, §8 row UI-3): the user menu's
// and the collapsible groups' rules (web/src/modules/platform/user-menu-groups.ts), each with a failing case:
//   U1 the user menu holds every My account entry the person may open, in the concept's four groups and order, and no
//      entry of another group; an entry a role lacks the key for is left out (and its empty group); a new My account
//      entry no group names still shows, under "More";
//   U2 the avatar's letters;
//   G1 collapsible groups: defaults (Reports and Corporate closed), the stored choice wins, the current page's group is
//      always open, and a stored value that is not a boolean, or not JSON, is ignored.
// Reads files only: no server, no model call (US$0).
//   tsx studio/tests/check_ui3a_user_menu_rules.ts
import { recorder } from "./runtime/api.ts";
import { ACCOUNT_SECTIONS, type AccountSection } from "../web/src/modules/platform/account-sections.ts";
import { avatarLetters, DEFAULT_OPEN, groupOpen, readOpen, toggled, USER_MENU_GROUPS, userMenuGroups } from "../web/src/modules/platform/user-menu-groups.ts";

const { ok, summary } = recorder();
const ALL_KEYS = [...new Set(ACCOUNT_SECTIONS.flatMap((s) => (s.key === null ? [] : typeof s.key === "string" ? [s.key] : [...s.key])))];

// U1
const owner = userMenuGroups(ALL_KEYS);
const paths = owner.flatMap((g) => g.entries.map((e) => e.path));
const accountPaths = ACCOUNT_SECTIONS.filter((s) => s.group === "account").map((s) => s.path);
ok("U1 every My account entry is in the user menu once", accountPaths.every((p) => paths.filter((x) => x === p).length === 1), { paths, accountPaths });
ok("U1 no entry of another group (Home, Tasks, Settings …)", paths.every((p) => accountPaths.includes(p)), paths);
ok("U1 the four groups in the concept's order", owner.map((g) => g.label).join(" | ") === USER_MENU_GROUPS.map((g) => g.label).join(" | "), owner.map((g) => g.label));
ok("U1 Your profile and hours: Profile, My licence, Availability", owner[0]?.entries.map((e) => e.label).join(", ") === "Profile, My licence, Availability", owner[0]?.entries.map((e) => e.label));
ok("U1 Connections: Video, Calendar, Email", owner[1]?.entries.map((e) => e.label).join(", ") === "Video, Calendar, Email", owner[1]?.entries.map((e) => e.label));
const none = userMenuGroups([]);
ok("U1 fail case: without the keys, Notifications and Help and support are left out, and their groups", !none.some((g) => g.id === "notifications" || g.id === "help") && none.flatMap((g) => g.entries).every((e) => e.key === null), none.map((g) => g.id));
const planted: AccountSection[] = [...ACCOUNT_SECTIONS, { label: "Signature", path: "/account/signature", key: null, group: "account" }];
const more = userMenuGroups(ALL_KEYS, planted);
ok("U1 a new My account entry no group names shows under More", more.at(-1)?.id === "more" && more.at(-1)?.entries[0]?.path === "/account/signature", more.map((g) => g.id));

// U2
const letters: [string, string][] = [["Owner", "OW"], ["Case officer", "CO"], ["Ana María López", "AL"], ["ève", "ÈV"], ["123", ""], ["", ""]];
for (const [n, want] of letters) ok(`U2 avatar letters of ${JSON.stringify(n)} = ${JSON.stringify(want)}`, avatarLetters(n) === want, avatarLetters(n));

// G1
ok("G1 defaults: Work, Clients and cases, Firm open; Reports, Corporate closed", ["work", "clients", "firm"].every((g) => groupOpen(g, {}, null)) && !groupOpen("reports", {}, null) && !groupOpen("corporate", {}, null), DEFAULT_OPEN);
ok("G1 a group no default names is open", groupOpen("account", {}, null));
ok("G1 the stored choice wins", !groupOpen("work", { work: false }, null) && groupOpen("corporate", { corporate: true }, null));
ok("G1 fail case: the current page's group is open even when closed by the person", groupOpen("work", { work: false }, "work") && !groupOpen("work", { work: false }, "clients"));
ok("G1 toggled keeps the others", JSON.stringify(toggled({ work: false }, "firm", false)) === JSON.stringify({ work: false, firm: false }));
ok("G1 readOpen ignores rubbish", JSON.stringify(readOpen("{bad")) === "{}" && JSON.stringify(readOpen("[true]")) === "{}" && JSON.stringify(readOpen('{"work":"no","firm":false}')) === '{"firm":false}' && JSON.stringify(readOpen(null)) === "{}");

process.exit(summary() ? 1 : 0);
