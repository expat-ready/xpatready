// qa after-merge 19 Dec, round 11 (Lead 21): a person's walk of the "Done when" of #7785, #7800, #7787, #7808 and #7788, at 1440 and
// 390 px, plus one screen per side-menu group (the shell PRs meet on one frame).
//   #7785 (UI-1b): a case page shows Back and "Cases" above its title, never the title's own words; Back opens Cases; a
//          client page shows "Clients"; Home shows no trail; no where-line band above the page.
//   #7800 (UI-8b): Add a lead saved empty and Business address with a bad postal code: a right panel (560 px / full width),
//          bordered groups with legends, "(optional)" in words, Cancel left of the one filled button, "There is a problem"
//          at the top with focus on it, its line a link that focuses the field.
//   #7787 (R1.82): the case's Readiness card and Ready to file show a state (Not ready / Attention / Ready) with what blocks
//          it, and no "%" anywhere in them.
//   #7788 (ELIG-OFF-CASE): the case page names no eligibility, case check or score; /cases/:id/eligibility lands on the case.
//   #7808 (CL-C): /help shows its topics in named groups of at most 7, and every topic is listed.
//   Frame: Tasks, Clients, Employers, Settings and Profile open with the menu and their own title, no page error.
// Live AI off, US$0. Never :4400.
//   zsh studio/tools/isolated.sh qa_walk11 4475 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/qa/walk_after_merge_1219_r11.ts 4475 <out dir>
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]);
const OUT = process.argv[3] ?? "/tmp/qa-walk11";
if (!PORT || PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${cond ? "" : ` · ${JSON.stringify(detail)}`}`); };
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
async function signIn(p: Page) {
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
}
const shot = (p: Page, w: number, n: string) => p.screenshot({ path: `${OUT}/${w}-${n}.png` });
const open = async (p: Page, a: string) => { await p.goto(`${BASE}${a}`, { waitUntil: "networkidle" }); await p.locator("main h1").first().waitFor({ timeout: 20_000 }).catch(() => undefined); await p.waitForTimeout(400); };
const crumbs = (p: Page) => p.evaluate(() => {
  const row = [...document.querySelectorAll<HTMLElement>("[data-page-crumbs]")].find((e) => e.offsetParent !== null);
  const h1 = document.querySelector<HTMLElement>("main h1");
  if (!row) return { row: false, h1: h1?.innerText.trim() ?? "" } as const;
  const r = row.getBoundingClientRect(), t = h1?.getBoundingClientRect();
  return { row: true, back: !!row.querySelector("[data-where-back]"), links: [...row.querySelectorAll("nav a")].map((a) => (a.textContent ?? "").trim()),
    h1: h1?.innerText.trim() ?? "", above: !!t && r.bottom <= t.top + 1, gap: t ? Math.round(t.top - r.bottom) : null,
    bandBg: getComputedStyle(row).backgroundColor, bandBorder: getComputedStyle(row).borderBottomWidth, sw: document.documentElement.scrollWidth };
});

// Setup: a fresh copy has no case; load the "configured" sample, as #7785's own check does (no model call).
{
  const ctx = await browser.newContext(); const p = await ctx.newPage();
  const get = async (path: string, method = "GET", data?: unknown, actor = "user-O") => { const r = await p.request.fetch(`${BASE}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, ...(data ? { data } : {}), timeout: 600_000 }); try { return await r.json(); } catch { return null; } };
  if (!(await get("/runtime/cases"))?.cases?.length) await get("/demo/load", "POST", { sample: "configured" }, "user-A");
  console.log(`note: the copy has ${(await get("/runtime/cases"))?.cases?.length ?? 0} cases`);
  await ctx.close();
}

for (const w of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w > 500 ? 900 : 844 } });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(`${w}: ${e.message}`));
  await signIn(p);

  // #7785: Home (top level) has no trail; a case page has Back and Cases above its title; Back opens Cases.
  await open(p, "/home");
  const home = await crumbs(p);
  ok(`UI-1b (${w}): Home draws no crumb trail`, !home.row || (home as { links: string[] }).links.length === 0, home);
  await open(p, "/cases");
  const caseHref = await p.locator("main a[href^='/cases/']").first().getAttribute("href").catch(() => null);
  ok(`UI-1b (${w}): the Cases list has a case to open`, !!caseHref, caseHref);
  if (caseHref) {
    await open(p, caseHref);
    const c = await crumbs(p);
    ok(`UI-1b (${w}) case page: Back and "Cases" above the title ("${c.h1}")`, c.row && !!c.back && c.links.includes("Cases") && !!c.above, c);
    ok(`UI-1b (${w}) case page: the trail never ends with the title's own words`, c.row && !c.links.some((l) => l === c.h1), c);
    ok(`UI-1b (${w}) case page: no where-line band (no fill or border of its own), crumbs 12 px over the title`, c.row && /rgba\(0, 0, 0, 0\)|transparent/.test(c.bandBg ?? "") && c.bandBorder === "0px" && c.gap !== null && c.gap >= 8 && c.gap <= 16, c);
    if (w === 390) ok(`UI-1b (390) case page: no sideways scroll`, c.row && (c.sw ?? 0) <= 390, c);
    await shot(p, w, "ui1b-case");

    // #7787: the Readiness card shows a state and what blocks it, no percentage.
    const rd = await p.evaluate(() => {
      const card = document.querySelector<HTMLElement>("[data-overview-readiness]");
      return { state: card?.getAttribute("data-overview-readiness") ?? null, text: card?.closest("section, [data-case-section], div")?.textContent ?? card?.textContent ?? "", all: document.querySelector("main")?.innerText ?? "" };
    });
    const card = rd.text ?? "";
    // The sample's case has no filing yet, so the card says so ("none"); the three states with reasons are #7787's own check
    // (planted cases), run twice in this round. Here: the card is in a known state and never a figure.
    ok(`R1.82 (${w}) Overview: the Readiness card is in a named state (${rd.state}), never a figure`, !!rd.state && ["not_ready", "attention", "ready", "none", "all-submitted"].includes(rd.state), rd.state);
    ok(`R1.82 (${w}) Overview: no "%" in the Readiness card, and no "Readiness NN%" anywhere on the page`, !/%/.test(card) && !/Readiness\s*\d+\s*%/.test(rd.all), card.slice(0, 200));
    await shot(p, w, "r182-overview");
    // #7788 (ELIG-OFF-CASE): no eligibility word, case check or score on the case page; the old address lands on the case.
    for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, 4000); await p.waitForTimeout(300); }
    await p.waitForLoadState("networkidle").catch(() => undefined);
    const caseText = await p.evaluate(() => (document.querySelector("main")?.innerText ?? "") + " " + [...document.querySelectorAll("main a")].map((a) => a.getAttribute("href") ?? "").join(" "));
    const hit = caseText.match(/eligib|case check|\bqualif|can't tell yet|\bscores?\b|pass mark/i);
    ok(`ELIG-OFF (${w}) case page: no eligibility word, case check, link or score`, !hit, hit?.[0]);
    await p.goto(`${BASE}${caseHref.replace(/\/$/, "")}/eligibility`, { waitUntil: "networkidle" });
    await p.locator("main h1").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
    const landed = await p.evaluate(() => ({ path: location.pathname, text: document.querySelector("main")?.innerText.slice(0, 400) ?? "" }));
    ok(`ELIG-OFF (${w}) the old /eligibility address lands on the case (${landed.path}), never an error or not-found page`, landed.path.replace(/\/$/, "") === caseHref.replace(/\/$/, "") && !/not found|went wrong|error/i.test(landed.text), landed);
    await open(p, caseHref);
    await p.locator("[data-where-back]").first().click();
    await p.waitForURL(/\/cases(\?|$)/, { timeout: 20_000 }).catch(() => undefined);
    ok(`UI-1b (${w}): Back opens Cases`, new URL(p.url()).pathname === "/cases", p.url());

    // Ready to file: the figure rows.
    await open(p, `${caseHref.replace(/\/$/, "")}/prepare`);
    const fig = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-figure]")].map((e) => ({ state: e.querySelector("[data-figure-state]")?.textContent?.trim() ?? "", reason: e.querySelector("[data-figure-reason]")?.textContent?.trim() ?? "", text: e.innerText })));
    if (fig.length) {
      ok(`R1.82 (${w}) Ready to file: each filing shows a state with its reason (${fig.map((f) => f.state).join(", ")})`, fig.every((f) => /Not ready|Attention|Ready/.test(f.state) && f.reason.length > 0), fig);
      ok(`R1.82 (${w}) Ready to file: no "%" in any filing row`, fig.every((f) => !/%/.test(f.text)), fig.map((f) => f.text.slice(0, 120)));
      await shot(p, w, "r182-ready-to-file");
    } else console.log(`note (${w}): ${caseHref}/prepare shows no figure rows on this copy`);
  }
  await open(p, "/clients");
  const clientHref = await p.locator("main a[href^='/clients/']").first().getAttribute("href").catch(() => null);
  if (clientHref) {
    await open(p, clientHref);
    const c = await crumbs(p);
    ok(`UI-1b (${w}) client page: "Clients" above the title ("${c.h1}"), not the title itself`, c.row && c.links.includes("Clients") && !c.links.includes(c.h1) && !!c.above, c);
    await shot(p, w, "ui1b-client");
  } else ok(`UI-1b (${w}): the Clients list has a client to open`, false, null);

  // #7800: Add a lead saved empty, and Business address with a bad postal code.
  const dialog = () => p.getByRole("dialog").last();
  const readPanel = () => dialog().evaluate((el) => {
    const r = el.getBoundingClientRect();
    const btns = [...el.querySelectorAll<HTMLElement>("button")].filter((b) => b.offsetParent !== null);
    const save = btns.find((b) => /^Save (lead|address)$/.test((b.textContent ?? "").trim()));
    const primary = save ? getComputedStyle(save).backgroundColor : "none";   // the act's own button; any other with its fill is a second primary
    const filled = btns.filter((b) => getComputedStyle(b).backgroundColor === primary && !/rgba\(0, 0, 0, 0\)/.test(primary));
    const cancel = btns.find((b) => (b.textContent ?? "").trim() === "Cancel");
    const sum = el.querySelector<HTMLElement>("[data-error-summary]");
    return { left: r.left, right: r.right, width: r.width, vw: document.documentElement.clientWidth,
      groups: [...el.querySelectorAll("fieldset[data-panel-group]")].map((f) => f.querySelector(":scope > legend")?.textContent?.trim() ?? ""),
      optional: /\(optional\)|optional/i.test(el.textContent ?? ""), close: btns.some((b) => (b.textContent ?? "").trim() === "Close"),
      filled: filled.map((b) => (b.textContent ?? "").trim()), cancelLeft: !!cancel && filled.length === 1 && cancel.getBoundingClientRect().left < filled[0].getBoundingClientRect().left,
      summary: sum?.innerText ?? null, focusInSummary: !!sum && (sum === document.activeElement || sum.contains(document.activeElement)), links: sum ? sum.querySelectorAll("[data-error-summary-link]").length : 0 };
  });
  const panelChecks = async (name: string) => {
    const s = await readPanel();
    ok(`UI-8b (${w}) ${name}: a right panel, ${w > 600 ? "560 px" : "the full width"}, at the right edge`, Math.abs(s.right - s.vw) <= 1 && (w > 600 ? Math.abs(s.width - 560) <= 1 : s.left <= 0.5), s);
    ok(`UI-8b (${w}) ${name}: bordered groups with legends (${s.groups.join(" | ")}), "(optional)" in words`, s.groups.length >= 2 && s.groups.every((g) => g.length > 0) && s.optional, s.groups);
    ok(`UI-8b (${w}) ${name}: Cancel (no Close) left of the one filled button (${s.filled.join(",")})`, !s.close && s.cancelLeft, s);
    ok(`UI-8b (${w}) ${name}: "There is a problem" at the top, focus on it, with a linked line per field (${s.links})`, /There is a problem/.test(s.summary ?? "") && s.focusInSummary && s.links >= 1, s.summary);
    return s;
  };
  await open(p, "/front-office/leads");
  await p.locator("[data-add-lead-open]").first().click();
  await dialog().getByRole("heading", { name: "Add a lead" }).waitFor({ timeout: 20_000 });
  await dialog().getByRole("button", { name: "Save lead" }).click();
  await dialog().locator("[data-error-summary]").waitFor({ timeout: 10_000 }).catch(() => undefined);
  await p.waitForTimeout(300);
  await panelChecks("Add a lead, saved empty");
  await shot(p, w, "ui8b-add-lead");
  const link = dialog().locator("[data-error-summary-link]").first();
  const target = await link.getAttribute("href");
  await link.click(); await p.waitForTimeout(200);
  const focused = await p.evaluate(() => ({ id: document.activeElement?.id ?? "", tag: document.activeElement?.tagName ?? "" }));
  ok(`UI-8b (${w}) Add a lead: following the summary's first line focuses its field (${target} → #${focused.id})`, !!target && target.replace(/^#/, "") === focused.id && /INPUT|SELECT|TEXTAREA|BUTTON/.test(focused.tag), { target, focused });
  await dialog().getByRole("button", { name: "Cancel" }).click();
  await dialog().waitFor({ state: "detached", timeout: 10_000 }).catch(() => undefined);

  await open(p, "/settings/billing");
  await p.locator("[data-address-edit]").first().click();
  await dialog().getByRole("heading", { name: "Business address" }).waitFor({ timeout: 20_000 });
  const d = dialog(), fill = (k: string, v: string) => d.locator(`[data-address-field=${k}]`).fill(v);
  await fill("street_number", "12"); await fill("street_name", "Sample Street"); await fill("city", "Toronto");
  await d.locator("[data-address-field=province_state]").selectOption("ON"); await fill("postal_code", "12345");
  await d.locator("[data-address-save]").click();
  await d.locator("[data-error-summary]").waitFor({ timeout: 10_000 }).catch(() => undefined);
  await p.waitForTimeout(300);
  const a = await panelChecks("Business address, postal code 12345");
  ok(`UI-8b (${w}) Business address: the summary names the postal code`, /postal/i.test(a.summary ?? ""), a.summary);
  await shot(p, w, "ui8b-address");
  p.once("dialog", (x) => void x.accept());   // the browser's own confirm on a dirty Cancel (noted in #7800 as not done)
  await d.getByRole("button", { name: "Cancel" }).click();
  await p.waitForTimeout(400);

  // #7808: /help in named groups of at most 7; every topic listed.
  await open(p, "/help");
  const help = await p.evaluate(() => ({
    groups: [...document.querySelectorAll<HTMLElement>("[data-help-topic-group]")].map((g) => ({ name: g.getAttribute("data-help-topic-group") ?? "", label: g.querySelector("ul")?.getAttribute("aria-labelledby") ?? "", n: g.querySelectorAll("a").length })),
    entries: document.querySelectorAll("[data-help-entry]").length, sw: document.documentElement.scrollWidth }));
  const topics = help.groups.reduce((s, g) => s + g.n, 0);
  ok(`CL-C (${w}) /help: topics in named groups of at most 7 (${help.groups.map((g) => `${g.name} ${g.n}`).join(", ")})`, help.groups.length >= 2 && help.groups.every((g) => g.name.length > 0 && g.n >= 1 && g.n <= 7), help.groups);
  ok(`CL-C (${w}) /help: every entry below has its topic link (${topics} links, ${help.entries} entries)`, topics > 0 && topics === help.entries, help);
  if (w === 390) ok(`CL-C (390) /help: no sideways scroll`, help.sw <= 390, help.sw);
  await shot(p, w, "clc-help");

  // The frame: one screen per side-menu group.
  for (const [group, at] of [["Work", "/tasks"], ["Clients and cases", "/clients"], ["Corporate", "/corporate/employers"], ["Firm", "/platform/settings"], ["My account", "/account"]] as const) {
    await open(p, at);
    const h1 = await p.locator("main h1").first().innerText().catch(() => "");
    const menu = w >= 768 ? await p.locator("[data-staff-menu]").first().isVisible() : await p.locator("[data-staff-menu-small]").first().isVisible();
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(`Frame (${w}) ${group} › ${at}: the menu and a title ("${h1}")${w === 390 ? ", no sideways scroll" : ""}`, menu && h1.length > 0 && (w > 500 || sw <= 390), { menu, h1, sw });
    await shot(p, w, `frame${at.replace(/\//g, "_")}`);
  }
  await ctx.close();
}
ok("no page error in any browser", errors.length === 0, errors);
await browser.close();
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
