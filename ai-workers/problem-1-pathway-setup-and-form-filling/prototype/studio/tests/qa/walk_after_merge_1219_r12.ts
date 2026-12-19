// qa after-merge 19 Dec, round 12 (Lead 21): a person's walk of the "Done when" of #7809 and #7810, at 1440 and 390 px,
// plus one screen per side-menu group.
//   #7809 (CL-L): on the Sample family case, Prepare application names each filing by the person's name ("Add a form to
//          Priya Raman's filing"), never "Client A", "this's filing" or "A person"; Submission to IRCC likewise.
//   #7810 (cluster K): the case's timeline "Case opened" line says the pack's "Release N", the same words as the case
//          header's release pill, never the combination's own counter ("released version N"). (The Open a case panel's
//          "place" is API-only in this PR: its own check covers it; the panel wiring is a patch note.)
//   Frame: Tasks, Clients, Employers, Settings and Profile open with the menu and their own title, no page error.
// Live AI off, US$0. Never :4400.
//   zsh studio/tools/isolated.sh qa_walk12 4475 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && npx tsx studio/tests/qa/walk_after_merge_1219_r12.ts 4475 <out dir>
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]);
const OUT = process.argv[3] ?? "/tmp/qa-walk12";
if (!PORT || PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${cond ? "" : ` · ${JSON.stringify(detail)}`}`); };
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
const BAD = /Client A\b|this['’]s filing|\bA person\b|the unnamed person/;
async function signIn(p: Page) {
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
}
const shot = (p: Page, w: number, n: string) => p.screenshot({ path: `${OUT}/${w}-${n}.png` });
const open = async (p: Page, a: string) => { await p.goto(`${BASE}${a}`, { waitUntil: "networkidle" }); await p.locator("main h1").first().waitFor({ timeout: 20_000 }).catch(() => undefined); await p.waitForTimeout(400); };

// Setup: a fresh copy has no case; load the "configured" sample (the Sample family case), as #7809's own check does.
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
  await open(p, "/cases");
  const fam = await p.locator("main a[href^='/cases/']", { hasText: "C-2026-00001" }).first().getAttribute("href").catch(() => null);
  ok(`setup (${w}): the Sample family case C-2026-00001 is listed`, !!fam, fam);
  if (fam) {
    // #7809: Prepare application and Submission to IRCC name each filing by the person's name.
    await open(p, fam);
    await p.getByRole("heading", { name: "Prepare application", exact: true }).first().scrollIntoViewIfNeeded({ timeout: 30_000 }).catch(() => undefined);
    for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 3000); await p.waitForTimeout(300); }
    await p.waitForLoadState("networkidle").catch(() => undefined);
    const adds = await p.getByRole("button", { name: /^Add a form to .*['’]s filing$/ }).allInnerTexts();
    ok(`CL-L (${w}) Prepare application: every "Add a form to …'s filing" names a person of the case (${adds.length}: ${adds.map((a) => a.replace(/^Add a form to /, "")).join(", ")})`,
      adds.length > 0 && adds.every((t) => /^Add a form to [A-Z][\w-]+(?: [A-Z][\w-]+)+['’]s filing$/.test(t.trim()) && !BAD.test(t)), adds);
    const prep = await p.locator("main").innerText();
    ok(`CL-L (${w}) the case's Prepare application and Submission to IRCC never say "Client A's filing", "this's filing" or "A person"`, !/this['’]s filing|\bA person\b|Client A['’]s filing/.test(prep), prep.match(/this['’]s filing|\bA person\b|Client A['’]s filing/)?.[0]);
    ok(`CL-L (${w}) the family's names are on the page (Priya Raman, Arjun Nair, Meera Raman, Kiran Raman)`, ["Priya Raman", "Arjun Nair", "Meera Raman", "Kiran Raman"].every((n) => prep.includes(n)), "");
    const add = p.getByRole("button", { name: /^Add a form to .*['’]s filing$/ }).first();
    if (await add.count()) { await add.scrollIntoViewIfNeeded().catch(() => undefined); await p.waitForTimeout(200); }
    await shot(p, w, "cll-prepare");
    const sub = p.locator('[data-case-section="submission"]').first();
    if (await sub.count()) { await sub.scrollIntoViewIfNeeded().catch(() => undefined); await p.waitForTimeout(300); await shot(p, w, "cll-submission"); }
    if (w === 390) ok(`CL-L (390) the case page has no sideways scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= 391), "");

    // #7810: a case opened through Open a case (Visitor visa), as a person does; its timeline's "Case opened" line says
    // the header pill's "Release N". (The sample's family case is loaded, not opened, so it has no such line.)
    await open(p, "/cases");
    await p.getByRole("button", { name: /^Open a case$/ }).first().click();
    const dlg = p.getByRole("dialog"); await dlg.waitFor(); await p.waitForTimeout(1500);
    const sel = dlg.getByLabel("Program", { exact: true });
    const vv = (await sel.locator("option").allInnerTexts()).find((o) => /Visitor visa/.test(o));
    ok(`K (${w}) Open a case offers Visitor visa ("${vv}")`, !!vv, "");
    if (vv) {
      await sel.selectOption({ label: vv });
      await dlg.getByLabel("Your reference (optional)").fill(`QA-W12-${w}-${Date.now().toString(36)}`); await dlg.getByLabel("Principal applicant's name").fill("Sample Principal W");
      await dlg.getByRole("button", { name: /^Open the case$/ }).click(); await p.waitForURL(/\/cases\/[0-9a-f-]{36}$/, { timeout: 60_000 }); await p.waitForLoadState("networkidle");
    }
    const pill = ((await p.locator("[data-case-release]").first().textContent({ timeout: 30_000 }).catch(() => "")) ?? "").trim();
    const release = pill.match(/Release \d+/)?.[0] ?? "";
    ok(`K (${w}) the case header's release pill says the pack's "Release N" ("${pill}")`, !!release, pill);
    for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 3000); await p.waitForTimeout(300); }
    const opener = p.locator('[data-case-notes] li[data-timeline-type="case:opened"]').first();
    const has = await opener.waitFor({ timeout: 30_000 }).then(() => true, () => false);
    ok(`K (${w}) the case's timeline has its "Case opened" line`, has, "");
    if (has) {
      await opener.scrollIntoViewIfNeeded();
      await opener.locator("summary").first().click().catch(() => undefined); await p.waitForTimeout(300);
      const line = (await opener.innerText()).replace(/\s+/g, " ");
      ok(`K (${w}) the "Case opened" line says the same "${release}" as the header`, !!release && /Case opened/.test(line) && line.includes(`, ${release} (`), line.slice(0, 300));
      ok(`K (${w}) the line never says the combination's own counter ("released version N")`, !/released version \d/.test(line), line.slice(0, 300));
      ok(`K (${w}) the line names the combination by its place (name · trail), not its last level only`, /on "Visitor visa · [^"]*›[^"]*"/.test(line), line.slice(0, 300));
      console.log(`note (${w}): ${line.slice(0, 260)}`);
      await shot(p, w, "k-case-opened");
    }
  }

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
