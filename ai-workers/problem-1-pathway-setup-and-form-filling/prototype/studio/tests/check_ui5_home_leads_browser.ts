// UI-5 (UI-SHELL-POLISH, R1.80; concept product/screens/UI-SHELL-POLISH/concept.md §2.3 Home and Leads, §8 Done-when,
// §12 Q1, §13 G2/G12/G18; P-1078): Home and Leads on the page pattern, walked as the Sample firm's Owner with recording on
// (the film's view), on an isolated copy (never :4400). Done-when, word for word as the checks below:
//   H1 "shots match design/mockups/home-*": the page header (24 px title, purpose line) with "Add a lead" and the primary
//      "Open a case" at the right, primary last; the work (Needs you, Bookings today, My Tasks) in a left column about twice
//      as wide as "Get your firm ready" on the right; each card 24 px inside with an 18 px / 600 title; no new count;
//   H2 at 390: one column, the actions full width, primary first; nothing runs past the screen at 390 and 320;
//   L1 "shots match design/mockups/leads-*": the header's "Message many" and primary "Add a lead"; one white surface holds
//      the view switch (a joined segmented group), search and one "Filters" button, then the rows (44 px) or the empty
//      state; Source, Owner and Arrived sit under Filters, shut on arrival and opened by it (aria-expanded);
//   L2 "empty states teach the first action": in an empty view the surface shows a 40 px icon in a blue tint, a 16 px / 600
//      line, a sentence, and one secondary action, "Set up your web form", to the web form's settings;
//   P  "one filled button per page" on Home and Leads at 1440 and 390, with the panel shut;
//   A  axe-core (WCAG 2.0/2.1/2.2 A and AA): 0 serious or critical on Home and Leads (empty and filled) at 1440 and 390.
// Each judge is also run on a planted fault (fail side) so a judge that always passes is caught.
// Sample firm and Sample staff only; US$0, no model call, live AI off. Shots (deviceScaleFactor 1) to SHOTS if set.
//   zsh studio/tools/isolated.sh screens_ui5 4461 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ui5_home_leads_browser.ts 4461
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4461);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
const { ok, summary } = recorder();
const SHOTS = process.env.SHOTS;

async function signedIn(b: Browser, width: number) {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, deviceScaleFactor: 1 });
  const p = await c.newPage();
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" });
  return { c, p };
}
async function open(p: Page, path: string) {
  await p.goto(BASE + path, { waitUntil: "networkidle" });
  await p.locator("[data-page-scaffold] h1").waitFor({ timeout: 20_000 });
  await p.waitForTimeout(300);   // the sections' own reads settle (each draws once its answer is in)
}
const shot = async (p: Page, name: string) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png` }); };

/** The filled buttons in the page column (the panel shut): the scaffold's primary and any other bg-primary button. */
const filled = (p: Page) => p.evaluate(() => {
  const main = document.querySelector("main")!;
  return [...main.querySelectorAll<HTMLElement>("button, a")].filter((e) => {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false;
    const bg = getComputedStyle(e).backgroundColor, probe = document.createElement("span"); probe.style.color = "var(--color-primary)"; document.body.append(probe);
    const primary = getComputedStyle(probe).color; probe.remove();
    return bg === primary;
  }).map((e) => e.innerText.trim());
});
/** The header's actions, in screen order, with their place and whether each is filled. */
const actions = (p: Page) => p.evaluate(() => {
  const head = document.querySelector("[data-page-scaffold]")!, box = head.getBoundingClientRect();
  const probe = document.createElement("span"); probe.style.color = "var(--color-primary)"; document.body.append(probe); const primary = getComputedStyle(probe).color; probe.remove();
  return { left: box.left, right: box.right, acts: [...head.querySelectorAll<HTMLElement>("[data-page-actions] > *")].map((e) => { const r = e.getBoundingClientRect(); return { text: e.innerText.trim(), x: r.left, y: r.top, right: r.right, w: r.width, h: r.height, filled: getComputedStyle(e).backgroundColor === primary }; }) };
});
type Acts = Awaited<ReturnType<typeof actions>>;
const primaryLastAtRight = (a: Acts) => a.acts.length >= 2 && a.acts.at(-1)!.filled && a.acts.slice(0, -1).every((x) => !x.filled && x.x < a.acts.at(-1)!.x) && Math.abs(a.acts.at(-1)!.right - a.right) <= 1;
/** In screen order (top to bottom: the scaffold reverses the row on a phone, so the DOM order is not what a person sees). */
const stackedPrimaryFirst = (a: Acts) => { const on = [...a.acts].sort((x, y) => x.y - y.y);
  return on.length >= 2 && on.every((x, i) => Math.abs(x.w - (a.right - a.left)) <= 1 && x.h >= 44 && (i === 0 || x.y > on[i - 1].y)) && on[0].filled; };
const topOf = (a: Acts) => [...a.acts].sort((x, y) => x.y - y.y)[0]?.text;
const cards = (p: Page, sel: string) => p.evaluate((s) => [...document.querySelectorAll<HTMLElement>(s)].map((e) => {
  const cs = getComputedStyle(e), h = e.querySelector("h2"), hs = h ? getComputedStyle(h) : null, r = e.getBoundingClientRect();
  return { pad: cs.paddingTop, x: r.left, w: r.width, title: hs ? `${hs.fontSize}/${hs.fontWeight}` : null };
}), sel);
const reflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth);
const axe = async (p: Page, what: string) => {
  const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`UI-5 A: ${what}: axe finds 0 serious or critical`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.length} ${v.nodes[0]?.target?.join(" ")}`));
};

const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  // ------------------------------------------------------------------------------------------------------ 1440
  {
    const { c, p } = await signedIn(b, 1440);
    // Home
    await open(p, "/home");
    await p.locator("[data-firm-ready]").waitFor({ timeout: 20_000 });
    const h = await p.evaluate(() => { const t = document.querySelector("[data-page-scaffold] h1")!, cs = getComputedStyle(t), pur = document.querySelector("[data-page-scaffold] [data-page-purpose]");
      return { title: `${cs.fontSize}/${cs.fontWeight}`, purpose: pur?.textContent ?? "" }; });
    ok("UI-5 H1: Home at 1440: the page header is the scaffold's (24 px / 600 title) with its one line of purpose", h.title === "24px/600" && /what is left to set up your firm/.test(h.purpose), h);
    const a = await actions(p);
    ok("UI-5 H1: Home at 1440: \"Add a lead\" then the primary \"Open a case\", primary last, at the right edge", primaryLastAtRight(a) && a.acts.map((x) => x.text).join("|") === "Add a lead|Open a case", a.acts);
    const planted = { ...a, acts: [...a.acts].reverse() };
    ok("UI-5 H1 fail: the same judge refuses a primary placed first", !primaryLastAtRight(planted));
    const main = (await cards(p, "[data-home-main]"))[0], side = (await cards(p, "[data-home-side]"))[0];
    ok("UI-5 H1: Home at 1440: the work on the left about twice as wide as \"Get your firm ready\" on the right", side.x > main.x && main.w / side.w > 1.8 && main.w / side.w < 2.2, { main, side });
    const homeCards = await cards(p, "[data-home-grid] section");
    ok("UI-5 H1: Home at 1440: every card is 24 px inside with an 18 px / 600 title", homeCards.length >= 3 && homeCards.every((x) => x.pad === "24px" && x.title === "18px/600"), homeCards);
    ok("UI-5 H1 fail: the judge refuses a 16 px card", !(homeCards.map((x) => ({ ...x, pad: "16px" })).every((x) => x.pad === "24px")));
    ok("UI-5 H1: Home has no new count (row UI-COUNTS): no figure outside the role's own section", await p.locator("[data-home-figure]").evaluateAll((els) => els.every((e) => e.closest("[data-home-role]"))));
    ok("UI-5 P: Home at 1440: one filled button, \"Open a case\"", JSON.stringify(await filled(p)) === JSON.stringify(["Open a case"]), await filled(p));
    await axe(p, "Home at 1440"); await shot(p, "after-home-1440");
    // "Add a lead" opens Leads' panel here; Escape shuts it and focus is back on the button.
    await p.locator("[data-home-add-lead]").click(); await p.getByLabel("First name", { exact: true }).waitFor({ timeout: 10_000 });
    ok("UI-5 H1: Home's \"Add a lead\" opens the Add a lead panel", await p.getByRole("dialog", { name: "Add a lead" }).count() === 1);
    await p.keyboard.press("Escape"); await p.getByRole("dialog", { name: "Add a lead" }).waitFor({ state: "detached", timeout: 10_000 });
    await p.waitForFunction(() => document.activeElement?.hasAttribute("data-home-add-lead"), null, { timeout: 5_000 });
    ok("UI-5 H1: closing the panel returns focus to Home's \"Add a lead\"", true);
    ok("UI-5 H1: Home's \"Open a case\" goes to Cases", await p.locator("[data-home-open-case]").getAttribute("href") === "/cases");

    // Leads, empty (the Sample firm has no lead nobody owns)
    await open(p, "/front-office/leads");
    await p.locator("[data-leads-surface] [data-empty]").waitFor({ timeout: 20_000 });
    const la = await actions(p);
    ok("UI-5 L1: Leads at 1440: \"Message many\" then the primary \"Add a lead\", primary last, at the right edge", primaryLastAtRight(la) && la.acts.map((x) => x.text).join("|") === "Message many|Add a lead", la.acts);
    const surface = await p.evaluate(() => { const s = document.querySelector("[data-leads-surface]")!, cs = getComputedStyle(s), g = s.querySelector("[data-leads-views]")!;
      const btns = [...g.querySelectorAll("button")].map((x) => x.getBoundingClientRect());
      return { radius: cs.borderTopLeftRadius, bg: cs.backgroundColor, bar: !!s.querySelector("[data-leads-bar] input[type=search]") && !!s.querySelector("[data-lead-filters-toggle]"),
        joined: btns.every((r, i) => i === 0 || Math.abs(r.left - btns[i - 1].right) <= 1), empty: !!s.querySelector("[data-empty]") };
    });
    ok("UI-5 L1: one white surface (12 px corners) holds the joined view switch, search and Filters, then the empty state", surface.radius === "12px" && surface.bar && surface.joined && surface.empty, surface);
    const tog = p.locator("[data-lead-filters-toggle]");
    ok("UI-5 L1: Filters is shut on arrival (aria-expanded false) and Source, Owner and Arrived are not on the page", await tog.getAttribute("aria-expanded") === "false" && await p.locator("[data-lead-filters], [data-source-toggle]").count() === 0 && await p.getByLabel("Arrived from").count() === 0);
    await tog.click();
    ok("UI-5 L1: Filters opens them (aria-expanded true): Source and Arrived from/to", await tog.getAttribute("aria-expanded") === "true" && await p.locator("[data-lead-filters] [data-source-toggle]").count() === 1 && await p.getByLabel("Arrived from").count() === 1);
    await tog.click();
    ok("UI-5 L1: pressed again, Filters shuts them", await tog.getAttribute("aria-expanded") === "false" && await p.locator("[data-lead-filters]").count() === 0);
    const e = await p.evaluate(() => { const s = document.querySelector("[data-leads-surface] [data-empty]")!, icon = s.querySelector("[data-slot=empty-state-icon] > span")!, t = s.querySelector("[data-slot=empty-state-title]")!;
      const ir = icon.getBoundingClientRect(), ts = getComputedStyle(t), probe = document.createElement("span"); probe.style.backgroundColor = "var(--color-tint-info)"; document.body.append(probe);
      const tint = getComputedStyle(probe).backgroundColor; probe.remove();
      return { icon: `${ir.width}x${ir.height}`, tinted: getComputedStyle(icon).backgroundColor === tint, title: `${ts.fontSize}/${ts.fontWeight}`, text: t.textContent, line: s.querySelector("[data-slot=empty-state-description]")?.textContent ?? "",
        acts: [...s.querySelectorAll("a, button")].map((x) => ({ text: (x as HTMLElement).innerText.trim(), href: x.getAttribute("href") })) };
    });
    ok("UI-5 L2: the empty view shows a 40 px icon in the blue tint, a 16 px / 600 line and a sentence", e.icon === "40x40" && e.tinted && e.title === "16px/600" && e.text === "No unassigned leads" && /land here until someone takes them/.test(e.line), e);
    ok("UI-5 L2: one action, the secondary \"Set up your web form\", to the web form's settings", e.acts.length === 1 && e.acts[0].text === "Set up your web form" && e.acts[0].href === "/front-office/settings/web-form", e.acts);
    ok("UI-5 P: Leads (empty) at 1440: one filled button, \"Add a lead\"", JSON.stringify(await filled(p)) === JSON.stringify(["Add a lead"]), await filled(p));
    await axe(p, "Leads, empty, at 1440"); await shot(p, "after-leads-empty-1440");

    // A narrowed list arrives with its filters open (nothing that narrows the list is hidden on arrival).
    const day = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    await open(p, `/front-office/leads?view=all&from=${day}`);
    ok("UI-5 L1: a list narrowed in the address (?from=) arrives with Filters open", await p.locator("[data-lead-filters-toggle]").getAttribute("aria-expanded") === "true" && await p.getByLabel("Arrived from").inputValue() === day);
    // Review r1 I1: shutting Filters on a narrowed list never hides what narrows it (TEAM-PATTERNS FilterLayout).
    const shutNames = async (word: string) => {
      const t = p.locator("[data-lead-filters-toggle]"); if (await t.getAttribute("aria-expanded") === "true") await t.click();
      const on = p.locator("[data-leads-surface] [data-lead-filters-on]"), said = await on.count() ? (await on.innerText()).trim() : "";
      return { said, named: said.includes(word), describes: await t.getAttribute("aria-describedby") === "lead-filters-on" && await on.getAttribute("id").catch(() => null) === "lead-filters-on", controls: await t.getAttribute("aria-controls") };
    };
    const fromShut = await shutNames(`arrived from ${day}`);
    ok("UI-5 L1: Filters shut on a list narrowed by date still says so (\"arrived from ...\"), tied to Filters, which controls nothing hidden", fromShut.named && fromShut.describes && fromShut.controls === null, fromShut);
    ok("UI-5 L1 (fail case): the judge refuses a bar that names no filter", !(await shutNames("from Nowhere")).named);

    // Leads, filled: two leads added by screens, as a person does, then All open.
    for (const [given, email] of [["Client D", "client-d@ui5.example.org"], ["Client E", "client-e@ui5.example.org"]]) {
      await open(p, "/front-office/leads?view=all");
      if (await p.locator(`[data-lead-row]`, { hasText: given }).count()) continue;   // a second run on the same copy
      await p.locator("[data-add-lead-open]").click(); await p.getByLabel("First name", { exact: true }).fill(given);
      await p.getByLabel("Email").fill(email);
      await p.getByLabel("Source").fill(given === "Client D" ? "Web form" : "Phone");
      await p.getByRole("dialog", { name: "Add a lead" }).getByRole("button", { name: "Save lead" }).click();
      const asNew = p.getByRole("button", { name: "Add as new" });   // a person on file with the same email (an earlier run): add as new
      await Promise.race([asNew.waitFor({ timeout: 8_000 }).then(() => asNew.click()), p.getByRole("dialog", { name: "Add a lead" }).waitFor({ state: "detached", timeout: 8_000 })]).catch(() => undefined);
      await p.getByRole("dialog", { name: "Add a lead" }).waitFor({ state: "detached", timeout: 20_000 });
    }
    await open(p, "/front-office/leads?view=all");
    await p.locator("[data-leads-surface] tr[data-lead-row]").first().waitFor({ timeout: 20_000 });
    const rows = await p.locator("[data-leads-surface] tr[data-lead-row]").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    ok("UI-5 L1: the rows stand in the same surface, each at least 44 px", rows.length >= 2 && rows.every((x) => x >= 44), rows);
    ok("UI-5 L1: the table has no border of its own inside the surface", await p.locator("[data-leads-surface] [role=region]").evaluate((x) => getComputedStyle(x).borderTopWidth === "0px"));
    await open(p, "/front-office/leads?view=all&source=Phone");
    await p.locator("[data-leads-surface] tr[data-lead-row]").first().waitFor({ timeout: 20_000 });
    const srcShut = await shutNames("from Phone"), phoneRows = await p.locator("[data-leads-surface] tr[data-lead-row]").count();
    ok("UI-5 L1: Filters shut on ?source=Phone still names Phone above the narrowed rows", srcShut.named && srcShut.describes && phoneRows >= 1, { ...srcShut, phoneRows });
    await open(p, "/front-office/leads?view=all");
    ok("UI-5 L1: the whole list names no filter", await p.locator("[data-lead-filters-on]").count() === 0);
    ok("UI-5 P: Leads (filled) at 1440: one filled button, \"Add a lead\"", JSON.stringify(await filled(p)) === JSON.stringify(["Add a lead"]), await filled(p));
    await axe(p, "Leads, filled, at 1440"); await shot(p, "after-leads-1440");
    await c.close();
  }
  // ------------------------------------------------------------------------------------------------------ 390, 320
  {
    const { c, p } = await signedIn(b, 390);
    await open(p, "/home");
    const a = await actions(p);
    ok("UI-5 H2: Home at 390: each action full width and 44 px, the primary \"Open a case\" first", stackedPrimaryFirst(a) && topOf(a) === "Open a case", a.acts);
    ok("UI-5 H2 fail: the same judge refuses the secondary filled on top", !stackedPrimaryFirst({ ...a, acts: a.acts.map((x) => ({ ...x, filled: !x.filled })) }));
    const main = (await cards(p, "[data-home-main]"))[0], side = (await cards(p, "[data-home-side]"))[0];
    ok("UI-5 H2: Home at 390: one column, the checklist under the work", Math.abs(main.x - side.x) <= 1 && Math.abs(main.w - side.w) <= 1, { main, side });
    ok("UI-5 H2: Home at 390: no sideways scroll", await reflow(p) === 390, await reflow(p));
    ok("UI-5 P: Home at 390: one filled button", (await filled(p)).length === 1, await filled(p));
    await axe(p, "Home at 390"); await shot(p, "after-home-390");
    await open(p, "/front-office/leads?view=all");
    await p.locator("[data-leads-surface] tr[data-lead-row]").first().waitFor({ timeout: 20_000 });
    const la = await actions(p);
    ok("UI-5 L1: Leads at 390: each action full width and 44 px, the primary \"Add a lead\" first", stackedPrimaryFirst(la) && topOf(la) === "Add a lead", la.acts);
    ok("UI-5 L1: Leads at 390: no sideways page scroll (the table scrolls inside its surface)", await reflow(p) === 390, await reflow(p));
    const names = await p.locator("[data-leads-surface] tr[data-lead-row] td:first-child a").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    ok("UI-5 L1: Leads at 390: each lead's name stays on one line (the table scrolls inside its surface, never breaks a word)", names.length >= 2 && names.every((h) => h <= 24), names);
    ok("UI-5 L1 fail: the judge refuses a name broken onto two lines", !([...names, 40].every((h) => h <= 24)));
    ok("UI-5 P: Leads at 390: one filled button", (await filled(p)).length === 1, await filled(p));
    await axe(p, "Leads, filled, at 390"); await shot(p, "after-leads-390");
    await open(p, "/front-office/leads");
    await p.locator("[data-leads-surface] [data-empty]").waitFor({ timeout: 20_000 });
    await axe(p, "Leads, empty, at 390"); await shot(p, "after-leads-empty-390");
    await p.setViewportSize({ width: 320, height: 800 });
    for (const path of ["/home", "/front-office/leads"]) { await open(p, path); ok(`UI-5 H2: ${path} at 320: no sideways scroll`, await reflow(p) === 320, await reflow(p)); }
    ok("UI-5 H2 fail: the judge catches a planted 400 px box", await p.evaluate(() => { const d = document.createElement("div"); d.style.width = "400px"; d.style.height = "1px"; document.querySelector("main")!.append(d); const w = document.documentElement.scrollWidth; d.remove(); return w !== 320; }));
    await c.close();
  }
} finally { await b.close(); }
process.exit(summary() ? 1 : 0);
