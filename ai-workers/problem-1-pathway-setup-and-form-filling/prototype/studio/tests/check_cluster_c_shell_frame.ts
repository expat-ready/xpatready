// CL-C (bug cluster C, the Shell frame; R1.80; brief night/briefs/2026-12-18-2.md): one line per row in scope tonight.
// The shared frame (components/frame.tsx) is held by UI-1b, then UI-4b (P-1078: one lane per file), so tonight builds the
// helpers its wiring will call and the help page's grouping; the frame's wiring is a patch note in the PR body.
//   QA-1314  pageTitle(): a firm page's tab names the page ("Home · ExpatReady"), never "ExpatReady" alone
//   QA-1303  one on-screen name for the set-up area: "Content" (PRODUCT §4, P-926; "Pathway Configurator" is internal only)
//   QA-1331, QA-426  shortName(): a person's name reads "Alex S." in a narrow header; a role-name stays whole, no two alike
//   QA-1427  <SkipLink />: "Skip to main content" to #main-content; in the browser, with the app's CSS: out of sight until focused, then
//            fixed in view, and Enter moves focus to <main>
//   QA-1128  /help: topics in named groups of at most 7, every entry once and in the list's order, headings h1 > h2 > h3,
//            at 1440 and 390 px (no sideways scroll), axe (WCAG 2.2 A/AA) 0 on the whole page; /help#<id> still focuses
// Each line fails on main (the helpers are missing there; /help is one flat list of every topic). Sample only; US$0, no model
// call, live AI off. The browser part needs an isolated copy (never :4400). From prototype/:
//   zsh studio/tools/isolated.sh cl_c 4491 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cluster_c_shell_frame.ts 4491
// run-suites.sh runs every tsx suite with the api tsconfig, so the check runs itself again under the web one, which has the
// web files' "@/" path (help-page.tsx imports the frame by it), as check_bulk_minor_messages_f_panel.ts does.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";
import * as React from "react";
import { chromium, type Page } from "playwright";
import { HELP } from "../web/src/modules/platform/help/help-entries.ts";
import { PEOPLE } from "../web/src/lib/simulated-people.ts";
import { ROLE_WORDS } from "../web/src/modules/platform/staff/contract.ts";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

if (process.env.CLC_WEB !== "1") {
  const studio = join(import.meta.dirname, "..");
  const r = spawnSync(join(studio, "node_modules", ".bin", "tsx"), ["--tsconfig", join(studio, "web", "tsconfig.json"), import.meta.filename, ...process.argv.slice(2)], { stdio: "inherit", env: { ...process.env, CLC_WEB: "1" } });
  process.exit(r.status ?? 1);
}
(globalThis as unknown as { React: typeof React }).React = React;   // the web files are compiled for the browser's JSX runtime

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const { renderToStaticMarkup } = await import("react-dom/server");
const { ok, summary } = recorder();
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
/** A module that is missing (main) or fails to load gives every line that needs it a FAIL, not a crash. */
const load = async <T,>(path: string): Promise<T | null> => { try { return await import(path) as T; } catch (e) { console.log(`(cannot load ${path}: ${String(e).split("\n")[0]})`); return null; } };

// ------------------------------------------------------------------------------------------------ helpers (no server)
type Titles = typeof import("../web/src/lib/page-title.ts");
const t = await load<Titles>("../web/src/lib/page-title.ts");
const title = (page: string, area?: Parameters<Titles["pageTitle"]>[1]) => t ? t.pageTitle(page, area) : null;
ok("QA-1314 (helper; on screen after the frame wiring): a firm page's tab names the page: Home → \"Home · ExpatReady\", Tasks → \"Tasks · ExpatReady\"", title("Home") === "Home · ExpatReady" && title("Tasks") === "Tasks · ExpatReady", [title("Home"), title("Tasks")]);
ok("QA-1314 (helper; on screen after the frame wiring): an area's page keeps the area: \"Clients · ExpatReady · Cases\", \"Forms · ExpatReady · Content\"", title("Clients", "cases") === "Clients · ExpatReady · Cases" && title("Forms", "studio") === "Forms · ExpatReady · Content", [title("Clients", "cases"), title("Forms", "studio")]);
ok("QA-1314 (helper; on screen after the frame wiring): the area's own first page, an empty page name or the app's name read the app's title alone (no \"· ·\")", title("Content", "studio") === "ExpatReady · Content" && title("  ") === "ExpatReady" && title("ExpatReady") === "ExpatReady", [title("Content", "studio"), title("  "), title("ExpatReady")]);

const shown = t ? Object.values(t.AREA_NAMES).filter(Boolean) : [];
ok("QA-1303 (helper; on screen after the frame wiring): the set-up area has one on-screen name, \"Content\", and no area reads \"Pathway Configurator\" or \"Immigration programs\" (PRODUCT §4, P-926)", t?.AREA_NAMES.studio === "Content" && shown.length > 0 && !shown.some((n) => /pathway configurator|immigration programs|product studio/i.test(String(n))), shown);

const short = (s: string) => t ? t.shortName(s) : null;
const short2 = (s: string, kind: "name" | "role") => t ? t.shortName(s, kind) : null;
ok("QA-1331 (helper; on screen after the frame wiring): a person's name reads short in a narrow header: \"Alex Sample\" → \"Alex S.\", \"Jordan Example\" → \"Jordan E.\"", short("Alex Sample") === "Alex S." && short("Jordan Example") === "Jordan E." && short("  Ana  ") === "Ana", [short("Alex Sample"), short("Jordan Example"), short("  Ana  ")]);
const picked = PEOPLE.map((p) => short(p.name));
ok("QA-426 (helper; on screen after the frame wiring): the person picker's simulated people stay whole and distinct in their short form (\"Configuration author\", \"Case officer\" never become \"C…\")", t !== null && new Set(picked).size === PEOPLE.length && PEOPLE.every((p) => short(p.name) === p.name), picked);

// Typed here, not by `typeof import(...)`: the api typecheck, which reads tests/, has no JSX setting for a .tsx file.
const roles = Object.values(ROLE_WORDS).map((r) => r.label);
ok("QA-1331 (helper; on screen after the frame wiring): a role's label standing in for a name stays whole (\"Case Manager\", \"Case Officer\", never \"Case M.\")", t !== null && roles.length > 0 && roles.every((r) => short2(r, "role") === r) && short2("Case Manager", "role") === "Case Manager", roles.map((r) => short2(r, "role")));
const sk = await load<{ SkipLink: React.ComponentType; MAIN_ID: string }>("../web/src/components/skip-link.tsx");
const html = sk ? renderToStaticMarkup(React.createElement(sk.SkipLink)) : "";
ok("QA-1427 (helper; on screen after the frame wiring): <SkipLink /> is a link \"Skip to main content\" to #main-content", sk?.MAIN_ID === "main-content" && /^<a [^>]*href="#main-content"/.test(html) && html.includes(">Skip to main content</a>"), html.slice(0, 160));

// Typed here, not by `typeof import(...)`: the api typecheck, which reads tests/, has no "@/" path for help-page's imports.
type HelpGroup = { name: string; id: string; entries: { id: string }[] };
type HelpPage = { helpGroups: (list?: readonly (typeof HELP)[number][]) => HelpGroup[]; MORE_TOPICS: string };
const hp = await load<HelpPage>("../web/src/modules/platform/help/help-page.tsx");
const groups = hp?.helpGroups ? hp.helpGroups() : [];
const flat = groups.flatMap((g) => g.entries.map((e) => e.id));
ok("QA-1128: /help's topics come in named groups of at most 7 (UXL-06), every entry once, in the list's order, none left in \"More topics\"", groups.length >= 2 && groups.every((g) => g.entries.length >= 1 && g.entries.length <= 7) && JSON.stringify(flat) === JSON.stringify(HELP.map((e) => e.id)) && !groups.some((g) => g.name.startsWith(hp?.MORE_TOPICS ?? "More topics")) && new Set(groups.map((g) => g.name)).size === groups.length, groups.map((g) => `${g.name}: ${g.entries.length}`));
ok("QA-1128 (mutation): a list of 9 entries of one group splits into 7 and 2, numbered, nothing dropped", (() => { if (!hp?.helpGroups) return false; const nine = Array.from({ length: 9 }, (_, i) => ({ ...HELP[0], id: `x${i}` })); const g = hp.helpGroups(nine); return g.length === 2 && g[0].entries.length === 7 && g[1].entries.length === 2 && g[1].name === `${g[0].name} (2)`; })());

if (process.argv[2] === undefined) { console.log("(no port given: the browser part is skipped)"); process.exit(summary()); }
const PORT = Number(process.argv[2]);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;

// ------------------------------------------------------------------------------------------------ browser: /help at 1440 and 390 px
const browser = await chromium.launch(launchLib.launchOptions());
try {
  for (const width of [1440, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const p: Page = await ctx.newPage();
    await p.goto(`${BASE}/help`);
    await p.locator("[data-help-centre]").waitFor({ timeout: 20_000 });
    const nav = await p.locator('nav[aria-label="Help topics"]').evaluate((n) => {
      const lists = [...n.querySelectorAll("ul")];
      return { lists: lists.map((u) => ({ label: u.getAttribute("aria-labelledby") ? document.getElementById(u.getAttribute("aria-labelledby")!)?.textContent ?? "" : "", links: u.querySelectorAll("a").length })), links: n.querySelectorAll("a").length };
    });
    ok(`QA-1128 @${width}: the Help topics block is groups of at most 7 links, each list named, every topic once`, nav.lists.length >= 2 && nav.lists.every((l) => l.label && l.links >= 1 && l.links <= 7) && nav.links === HELP.length, nav);
    const listed = await p.locator("[data-help-entry]").evaluateAll((els) => els.map((x) => x.getAttribute("data-help-entry")));
    const outline = await p.locator("[data-help-centre]").evaluate((c) => [...c.querySelectorAll("h1,h2,h3,h4")].map((h) => h.tagName));
    const order = outline.every((h, i) => i === 0 ? h === "H1" : Number(h[1]) <= Number(outline[i - 1][1]) + 1);
    ok(`QA-1128 @${width}: the entries follow the groups in the list's order, under one h1, group h2s and entry h3s (no skipped level)`, JSON.stringify(listed) === JSON.stringify(HELP.map((e) => e.id)) && order && outline.filter((h) => h === "H2").length >= 2 && outline.filter((h) => h === "H3").length === HELP.length, { listed: listed.length, outline: outline.join(" ") });
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`QA-1128 @${width}: no sideways scroll`, wide <= 0, wide);
    const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
    ok(`QA-1128 @${width}: axe (WCAG 2.2 A/AA) finds 0 problems on /help`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined);
    // QA-1427 by behaviour, with the app's own CSS (fresh review Nit 3): the skip link's markup put first in this page's body
    // is out of sight until focused, then fixed inside the viewport; Enter puts focus on <main id="main-content">.
    const skip = html ? await p.evaluate(async (markup) => {
      const box = document.createElement("div"); box.innerHTML = markup; const a = box.firstElementChild as HTMLAnchorElement; document.body.prepend(a);
      // As wiring step 2 sets it: <main id="main-content" tabIndex={-1}>. The markup has no React handler, so this tests the
      // plain fragment link a person gets before scripts run; the handler adds the same focus with no scroll jump.
      const main = document.querySelector("main"); if (main) { main.id = "main-content"; main.tabIndex = -1; }
      const r0 = a.getBoundingClientRect(); a.focus(); await new Promise((r) => setTimeout(r, 50));
      const r1 = a.getBoundingClientRect(), pos = getComputedStyle(a).position;
      return { hiddenBefore: r0.bottom <= 0, pos, inView: r1.top >= 0 && r1.left >= 0 && r1.bottom <= innerHeight && r1.right <= innerWidth, height: Math.round(r1.height) };
    }, html) : null;
    let mainFocused = false;
    if (skip) { await p.keyboard.press("Enter"); mainFocused = await p.evaluate(() => document.activeElement?.id === "main-content"); }
    ok(`QA-1427 @${width}: the skip link is out of sight until focused, then fixed in view (at least 44 px), and Enter puts focus on <main>`, !!skip && skip.hiddenBefore && skip.pos === "fixed" && skip.inView && skip.height >= 44 && mainFocused, { ...skip, mainFocused });
    await p.goto(`${BASE}/help#retainer-check`);
    const focused = await p.waitForFunction(() => document.activeElement?.id === "retainer-check-h", undefined, { timeout: 10_000 }).then(() => true, () => false);
    ok(`QA-1128 @${width}: /help#<id> still focuses that entry's heading inside its group`, focused, await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
    await ctx.close();
  }
} finally { await browser.close(); }
process.exit(summary());
