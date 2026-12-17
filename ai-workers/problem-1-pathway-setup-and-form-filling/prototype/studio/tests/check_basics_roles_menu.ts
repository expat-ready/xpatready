// BASICS-SWEEP-ROLES (qa, 17 Dec; product/qa/basics-sweep/BASICS-SWEEP-ROLES.md, finding R-1): the staff menu shows a Work
// list entry only to a person who may open its page. Found walking the Sample firm as each starter role on an isolated
// copy: a Case manager (user-T) and a Case officer (user-O) saw "Web form" in the Firm group, and the page answered
// "Owners and Admins only" (web-form-settings-page.tsx asks agent/prospect:configure-form). An entry that names a key is
// left out for a person without it; an entry with no key is everyone's, as before. Pure: reads the menu config, no
// server, no database; US$0. The keys below are the four Sample people's own (GET /api/platform/me on the walk), cut to
// the ones that decide here.
//   tsx studio/tests/check_basics_roles_menu.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { recorder } from "./runtime/api.ts";
import { WORK_MENU, workMenu } from "../web/src/modules/platform/home/release-one-menu.ts";
import { navSections } from "../web/src/modules/platform/nav-config.ts";

const { ok, summary } = recorder();
const WEB_FORM = "/front-office/settings/web-form", KEY = "agent/prospect:configure-form";
const BASE = ["agent/task:view.own", "agent/settings:list", "agent/notification:manage-preferences", "agent/support-ticket:list", "agent/template:list"];
const PEOPLE = {
  Owner: [...BASE, KEY, "agent/settings:edit", "agent/staff:manage"],
  "Admin + Billing / Finance": [...BASE, KEY, "agent/settings:edit", "agent/subscription-invoice:view"],
  "Case manager": [...BASE],
  "Case officer": [...BASE],
} as const;
const hrefs = (keys: readonly string[]) => navSections(keys, undefined, workMenu(true)).flatMap((s) => s.entries.map((e) => e.to));

// The page's own gate and the menu's key are one key (the page is the source: read, never copied by hand).
const page = readFileSync(join(import.meta.dirname, "..", "web", "src", "modules", "front-office", "sales", "web-form-settings-page.tsx"), "utf8");
const pageKey = /const KEY = "([^"]+)"/.exec(page)?.[1];
const entry = WORK_MENU.find((l) => l.to === WEB_FORM) as { key?: string } | undefined;
ok("R-1: the Web form entry names the key its page asks (web-form-settings-page.tsx's KEY)", !!entry && pageKey === KEY && entry.key === pageKey, { entryKey: entry?.key, pageKey });

for (const who of ["Owner", "Admin + Billing / Finance"] as const)
  ok(`R-1 pass: the ${who} (holds ${KEY}) sees Web form in the menu, once`, hrefs(PEOPLE[who]).filter((h) => h === WEB_FORM).length === 1, hrefs(PEOPLE[who]));
for (const who of ["Case manager", "Case officer"] as const)
  ok(`R-1 fail: the ${who} (no ${KEY}) does not see Web form: the page would refuse them`, !hrefs(PEOPLE[who]).includes(WEB_FORM), hrefs(PEOPLE[who]));

// Entries with no key are unchanged: everyone keeps Leads, Prospects, Bookings, Reports, Complaints, Clients, Cases.
const open = WORK_MENU.filter((l) => !("key" in l) || (l as { key?: string }).key === undefined).map((l) => l.to);
ok("R-1: an entry with no key is still shown to every role (the Case officer keeps every one)", open.length >= 7 && open.every((h) => hrefs(PEOPLE["Case officer"]).includes(h)), open);
ok("R-1: a role with no key-holding entry still gets a Firm group (Settings is everyone's)", navSections(PEOPLE["Case officer"]).some((s) => s.group.id === "firm"));

process.exit(summary() ? 1 : 0);
