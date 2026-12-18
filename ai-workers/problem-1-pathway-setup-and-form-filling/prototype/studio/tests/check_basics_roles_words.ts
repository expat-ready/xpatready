// BASICS-SWEEP-ROLES (qa, 17 Dec; product/qa/basics-sweep/BASICS-SWEEP-ROLES.md, findings R-4, R-5, R-6): a staff page's
// lead-in never names the wrong place. Found walking the Sample firm as each starter role on an isolated copy: Advanced said
// "In My account: Advanced." (it is in Settings › Firm details), Help & support said "In Settings: Help & support." (it is
// in My account since QA-1315), Offices said "In Settings: Advanced → Offices." (it is in Firm details). The rule, for every
// page under web/src/modules/platform: a lead-in "In <Settings | My account>: [<group> → ]<page>." names the page's real
// place, read from the one menu config (account-sections.ts, settings/hub-sections.ts), never copied here. Pure: reads
// source files, no server, no database; US$0.
//   tsx studio/tests/check_basics_roles_words.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { recorder } from "./runtime/api.ts";
import { ACCOUNT_SECTIONS } from "../web/src/modules/platform/account-sections.ts";
import { HUB_GROUPS } from "../web/src/modules/platform/settings/hub-sections.ts";

const { ok, summary } = recorder();
const PLATFORM = join(import.meta.dirname, "..", "web", "src", "modules", "platform");
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : n.endsWith(".tsx") ? [p] : []; });

/** Where a page really is, by its menu label: "Settings" (a hub entry, with its hub group) or "My account" (its group). */
function placeOf(label: string): { area: string; group: string | null } | null {
  const s = ACCOUNT_SECTIONS.find((x) => x.label === label);
  if (!s) return null;
  const hub = HUB_GROUPS.find((g) => g.paths.includes(s.path));
  if (hub) return { area: "Settings", group: hub.label };
  return s.group === "account" ? { area: "My account", group: null } : null;
}
/** The wrong lead-ins in a text: each "In X: [G → ]Label." whose X or G is not the page's real place. */
function wrongLeadIns(text: string): string[] {
  return [...text.matchAll(/\bIn (Settings|My account): ([^.<]+?)\./g)].filter((m) => {
    const parts = m[2].split(/\s*→\s*/), label = parts[parts.length - 1], group = parts.length > 1 ? parts[parts.length - 2] : null;
    const real = placeOf(label);
    return !real || real.area !== m[1] || (group !== null && group !== real.group);
  }).map((m) => m[0]);
}

ok("R-4/R-5/R-6 fail: the check catches each lead-in the walk found (the words main had on 17 Dec)",
  wrongLeadIns("In My account: Advanced.").length === 1 && wrongLeadIns("In Settings: Help and support.").length === 1 && wrongLeadIns("In Settings: Advanced → Offices.").length === 1);   // copy audit C-1 row 1: the menu label is "Help and support"
ok("R-4/R-5/R-6 pass: the check accepts a lead-in that names the real place",
  wrongLeadIns("In Settings: Advanced.").length === 0 && wrongLeadIns("In My account: Help and support.").length === 0 && wrongLeadIns("In Settings: Firm details → Offices.").length === 0);

const found = walk(PLATFORM).flatMap((f) => wrongLeadIns(readFileSync(f, "utf8")).map((w) => `${f.slice(PLATFORM.length + 1)}: ${w}`));
ok("R-4, R-5, R-6: no staff page under modules/platform names the wrong place in its lead-in", found.length === 0, found);

for (const [file, words] of [["settings/advanced-page.tsx", "In My account: Advanced."], ["settings/support-page.tsx", "In Settings: Help & support."], ["settings/offices-page.tsx", "In Settings: Advanced → Offices."]] as const)
  ok(`R-4/R-5/R-6: ${file} no longer says "${words}"`, !readFileSync(join(PLATFORM, file), "utf8").includes(words));

process.exit(summary() ? 1 : 0);
