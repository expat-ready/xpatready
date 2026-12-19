// DEMO-LINK, BK-384: every address the staff left menu's Work list links to (web/src/modules/platform/home/
// release-one-menu.ts, where the staff Home's box was) is a route the app has (a module's routes.tsx or App.tsx's
// APP_ROUTES), so the menu never sends the founder to "page not found"; the Studio's menu links to /home; the Home page has
// no "Release 1 screens" box; the web app shows none of the old names (the row's grep). Pure: reads the
// source files, no server, no database; US$0.
//   tsx studio/tests/check_demo_link.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const WEB = join(import.meta.dirname, "..", "web", "src"), MODS = join(WEB, "modules");
const read = (p: string) => readFileSync(p, "utf8");

/** The routes files that answer the list's addresses, named one by one (not a folder walk, so a change to any other web
 *  page does not pick this suite: select-suites.mjs treats a suite that lists web/src as reading all of it). A list address
 *  outside these files and APP_ROUTES fails the "none invented" line below, which names it. */
const routeFiles = ["front-office/routes.tsx", "platform/routes.tsx", "platform/complaints/routes.tsx"].map((f) => join(MODS, f));
// Routes are read by regex (`path: "…"` literals): a route built from a variable or a template shows as missing here,
// never as a false pass.
const modulePaths = routeFiles.flatMap((f) => [...read(f).matchAll(/\bpath:\s*"([^"]+)"/g)].map((m) => m[1]));
const appBlock = read(join(WEB, "modules.tsx")).match(/APP_ROUTES = \[([\s\S]*?)\] as const/)?.[1] ?? "";
const appPaths = [...appBlock.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const routes = [...modulePaths, ...appPaths];

/** An address answered by a route: same segments, ":param" any one segment, "/*" the path and below. */
const answers = (route: string, address: string) => {
  const star = route.endsWith("/*"), r = (star ? route.slice(0, -2) : route).split("/").filter(Boolean), a = address.split("/").filter(Boolean);
  if (star ? a.length < r.length : a.length !== r.length) return false;
  return r.every((s, i) => s.startsWith(":") || s.toLowerCase() === a[i].toLowerCase());
};

const menu = read(join(MODS, "platform", "home", "release-one-menu.ts"));
const links = [...menu.matchAll(/\bto:\s*"([^"]+)"/g)].map((m) => m[1]);
const missing = links.filter((l) => !routes.some((r) => answers(r, l)));
// BK-384: the box's other entries (Team, Licences, Security, Terms, Profile, Availability) are My account's own sections.
const sections = read(join(MODS, "platform", "account-sections.ts"));
ok("DEMO-LINK, BK-384: the staff menu's Work list links to at least Leads, Pipeline, Bookings, the public booking page, Clients, Cases, Reports, Complaints, Web form and (Demo) Pricing",
  ["/front-office/leads", "/front-office/pipeline", "/front-office/bookings", "/book/sample-firm", "/clients", "/cases", "/platform/reports", "/platform/complaints", "/front-office/settings/web-form", "/pricing"].every((p) => links.includes(p)), { links });
ok("BK-384 review I2 fail: the staff menu has no link to Content (\"/\"): firm staff are refused there", !links.includes("/"), { links });
ok("BK-384: the box's settings and account entries are My account sections", ["/platform/team", "/platform/licences", "/platform/security", "/platform/terms", "/account", "/account/availability"].every((p) => sections.includes(`path: "${p}"`)));
ok("DEMO-LINK: every address in the Work list is a route the app has (none invented)", links.length > 0 && missing.length === 0, { missing, routes: routes.length });
ok("DEMO-LINK: the route check itself refuses an address no route answers", !routes.some((r) => answers(r, "/front-office/no-such-page")));
const frame = read(join(MODS, "platform", "frame.tsx")), home = read(join(MODS, "platform", "home", "home-page.tsx"));
// ADOPT-05 (the tech lead on #6626, Q1 (A)): AccountMenu draws its groups from the one nav config, which reads the Work
// list and names a "Work" group; the Demo group is still the frame's own. UI-3a: each group's <nav> takes its label as a
// parameter (the wide side menu passes s.group.label, the phone drawer "<group> sections").
const nav = read(join(MODS, "platform", "nav-config.ts"));
ok("BK-384: the staff menu draws the Work list (PlatformFrame's AccountMenu, through nav-config.ts)", /navSections\(/.test(frame) && (/aria-label=\{s\.group\.label\}/.test(frame) || (/aria-label=\{label\}/.test(frame) && /group\(s, i, s\.group\.label\)/.test(frame))) && /WORK_MENU\b/.test(nav) && /label: "Work"/.test(nav) && /DEMO_MENU\.map\(/.test(frame) && /aria-label="Demo"/.test(frame));
ok("BK-384 fail: the staff Home has no \"Release 1 screens\" box (no ReleaseOneMenu, nothing imported from release-one-menu; UI-5: the page header's own intro= is not that box)", !/ReleaseOneMenu|release-one-menu|Release 1 screens/.test(home) && !/data-release-one-menu|<nav/.test(menu));
ok("DEMO-LINK, BK-384: the Studio's menu links to the staff Home (from http://localhost:4400/ by clicks only)", /<NavItem to="\/home" label="Home"/.test(read(join(WEB, "App.tsx"))));

// BK-384 (the row's grep, P-926): no on-screen "Product Studio", "Pathway Configurator" or "Release 1 screens" in the web
// app; comments may keep the internal names (TS/TSX comments are stripped before the search; web/index.html has no HTML
// comments, so a word in one there counts as on screen: the check fails closed, never a false pass).
const { readdirSync, statSync } = await import("node:fs");
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|html)$/.test(n) ? [p] : []; });
const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const OLD = /Product Studio|Pathway Configurator|Release 1 screens/;
const hits = [...walk(WEB), join(WEB, "..", "index.html")].filter((f) => OLD.test(strip(read(f)))).map((f) => f.slice(WEB.length - 7));
ok("BK-384 pass: the web app's code (comments aside) has no \"Product Studio\", \"Pathway Configurator\" or \"Release 1 screens\"", hits.length === 0, hits);
ok("BK-384 fail: the search finds the words when they are on screen", OLD.test(strip('<p>Product Studio</p> // a comment')) && !OLD.test(strip("// Product Studio")));
process.exit(summary() ? 1 : 0);
