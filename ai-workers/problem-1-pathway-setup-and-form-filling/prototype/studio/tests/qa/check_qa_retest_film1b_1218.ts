// QA-RETEST-FILM1-B (qa, 18 Dec; item R1.80): the Film 1 bugs already fixed on main, walked by screens as a person, at
// 1440 and 390 px, with a screenshot at each decision point. Rows: QA-433, QA-284, QA-313 (People and filings, the
// configured checkpoint, the picker's Case officer) and QA-922, QA-1365 (Terms and Team, the golden Sample firm's Owner).
// Each line is the row's own Expected. Sample data, live AI off, US$0. An isolated copy only, never :4400.
//   part "case" (the configured checkpoint; the check loads it when the copy has no released Family sponsorship):
//     zsh tools/isolated.sh qa_rb1 4472 start --ttl 60 AI_LIVE=off && npx tsx tests/qa/check_qa_retest_film1b_1218.ts 4472 case <shots dir>
//   part "firm" (a golden copy, PLATFORM_IDENTITY=local … then tools/demo-golden.sh <port>):
//     npx tsx tests/qa/check_qa_retest_film1b_1218.ts 4473 firm <shots dir>
import { request } from "node:http";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = process.argv[2] ?? "4472", PART = process.argv[3] ?? "case", SHOTS = process.argv[4] ?? "/tmp/qa-retest-shots";
const BASE = `http://localhost:${PORT}`, OFFICER = "user-O", OWNER = "representative@sample-firm.example.com", T = { timeout: 30000 };
mkdirSync(SHOTS, { recursive: true });
const results: boolean[] = [];
const ok = (name: string, pass: boolean, detail: unknown = "") => { results.push(pass); console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail === "" ? "" : ` — ${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 300)}`}`); };
const call = (method: string, path: string, body?: unknown, actor = OFFICER) => new Promise<{ status: number; body: unknown }>((done) => {
  const data = body === undefined ? "" : JSON.stringify(body);
  const rq = request({ host: "localhost", port: PORT, path: `/api${path}`, method, headers: { "x-actor": actor, "content-type": "application/json", "content-length": Buffer.byteLength(data) } }, (r) => {
    let t = ""; r.setEncoding("utf8"); r.on("data", (c) => (t += c)); r.on("end", () => { let b = null; try { b = JSON.parse(t); } catch { /* not JSON */ } done({ status: r.statusCode ?? 0, body: b }); });
  });
  rq.on("error", (e) => done({ status: 0, body: { detail: e.message } })); if (data) rq.write(data); rq.end();
});
const run = Date.now().toString(36);
const shot = (p: Page, name: string) => p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false });

async function openCase(p: Page, which: RegExp, ref: string): Promise<void> {
  await p.goto(`${BASE}/cases`);
  await p.getByRole("button", { name: "Open a case" }).click(T);
  const dlg = p.getByRole("dialog");
  const select = dlg.getByLabel("Program", { exact: true });
  await select.waitFor(T);
  const options = await select.locator("option").evaluateAll((os) => os.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent ?? "" })));
  const opt = options.find((o) => which.test(o.text));
  if (!opt) throw new Error(`no released combination ${which}: ${options.map((o) => o.text).join(" | ")}`);
  await select.selectOption(opt.value);
  await dlg.getByLabel("Your reference (optional)").fill(ref);
  await dlg.getByLabel("Principal applicant's name").fill("Sample Client A");
  await dlg.getByRole("button", { name: "Open the case" }).click();
  await p.waitForURL(/\/cases\/[0-9a-f-]{36}$/, T);
  await p.getByRole("heading", { name: "People and filings" }).waitFor(T);
}

async function addByScreen(p: Page, button: RegExp | string, dialog: RegExp | string, name: string) {
  await p.getByRole("button", { name: button, exact: typeof button === "string" }).click(T);
  const dlg = p.getByRole("dialog", { name: dialog });
  await dlg.waitFor(T);
  await dlg.getByLabel("Name", { exact: true }).fill(name);
  await dlg.getByRole("button", { name: "Add", exact: true }).click();
  await dlg.waitFor({ state: "hidden", ...T });
}

async function filingChange(p: Page, who: string, item: RegExp, reason: string, verb: string) {
  await p.getByRole("button", { name: `Actions for ${who}` }).click(T);
  await p.getByRole("menuitem", { name: item }).click(T);
  const dlg = p.getByRole("dialog");
  await dlg.locator("[data-change-reason-input]").waitFor(T);
  await dlg.locator("[data-change-reason-input]").fill(reason);
  await dlg.getByRole("button", { name: verb, exact: true }).click();
  await dlg.waitFor({ state: "hidden", ...T });
}

async function casePart(browser: import("playwright").Browser) {
  const released = async () => (((await call("GET", "/runtime/openable")).body ?? []) as { combination: string; startable: boolean }[]).some((r) => r.combination === "Spouse or common-law partner" && r.startable);
  if (!(await released())) {
    await call("POST", "/demo/reset", { confirm: "RESET" }, "user-A");
    const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A");
    if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); }
  }
  for (const width of [1440, 390]) {
    const W = `${width} px`;
    const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } });
    await ctx.addInitScript(() => { localStorage.setItem("xr-actor", "user-O"); });
    const p = await ctx.newPage();
    const errors: string[] = []; p.on("pageerror", (e) => errors.push(e.message));
    try {
      // QA-433: Visitor visa; add the one spouse by the screen; the Add button must then be disabled with the limit's words.
      await openCase(p, /^Visitor visa · Release/, `RB1-${run}-${width}`);
      const spouse = `Sample Spouse ${width}`;
      await addByScreen(p, /^Add spouse or partner/, /^Add a spouse or partner/, spouse);
      const full = p.locator("[data-add-full]").getByText(/at most 1 spouse or partner/);
      await full.waitFor({ timeout: 15000 }).catch(() => undefined);
      const btn = p.getByRole("button", { name: /^Add spouse or partner/ });
      await btn.scrollIntoViewIfNeeded();
      await shot(p, `qa433-full-spouse-${width}`);
      ok(`QA-433 (${W}): with its one spouse, "Add spouse or partner (travelling)" is not offered as working and says why before any click`,
        (await btn.isDisabled()) && (await full.count()) > 0, (await full.count()) ? await full.first().innerText() : "no limit words");

      // QA-313: Remove filing… then Add filing back… by the row's menu; the row must show the add-back reason.
      await filingChange(p, spouse, /Remove filing…/, "Stays home", "Remove filing");
      await filingChange(p, spouse, /Add filing back…/, `Travelling after all ${width}`, "Add filing back");
      const row = p.locator("section[aria-labelledby=people] tr", { hasText: spouse });
      const reason = row.locator("[data-change-reason]");
      await reason.first().waitFor({ timeout: 15000 }).catch(() => undefined);
      const words = (await reason.count()) ? await reason.first().innerText() : "";
      await row.scrollIntoViewIfNeeded(); await shot(p, `qa313-added-back-row-${width}`);
      ok(`QA-313 (${W}): after Add filing back, the person's row shows the add-back and its reason`, /^Added back .*Travelling after all \d+/.test(words), words || "no reason on the row");
      await p.reload(); await row.waitFor(T);
      const after = (await row.locator("[data-change-reason]").count()) ? await row.locator("[data-change-reason]").first().innerText() : "";
      ok(`QA-313 (${W}): the reason is still on the row after a reload`, /Travelling after all \d+/.test(after), after);

      // QA-284: Family sponsorship; add the one sponsor by the screen; Add sponsor must then be disabled with its limit.
      await openCase(p, /^Spouse or common-law partner · Release/, `RB1F-${run}-${width}`);
      await addByScreen(p, "Add sponsor", "Add a sponsor", `Sample Sponsor ${width}`);
      const sfull = p.locator("[data-add-full]").getByText(/at most 1 sponsor/);
      await sfull.waitFor({ timeout: 15000 }).catch(() => undefined);
      const sbtn = p.getByRole("button", { name: "Add sponsor", exact: true });
      await sbtn.scrollIntoViewIfNeeded(); await shot(p, `qa284-full-sponsor-${width}`);
      ok(`QA-284 (${W}): with its one sponsor, Add sponsor is not offered as working and says the limit before any click`,
        (await sbtn.isDisabled()) && (await sfull.count()) > 0, (await sfull.count()) ? await sfull.first().innerText() : "no limit words");
      ok(`(${W}) no sideways scroll on the case page`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
    } catch (e) {
      await shot(p, `case-journey-stopped-${width}`).catch(() => undefined);
      ok(`(${W}) the case journey ran to the end`, false, String((e as Error)?.message ?? e));
    }
    ok(`(${W}) no page error`, errors.length === 0, errors);
    await ctx.close();
  }
}

// The row's Expected: a date in words, the firm's zone named ("8 Dec 2026, 20:34"), never "12/8/2026, 1:34:57 AM".
const NUMERIC = /\b\d{1,2}\/\d{1,2}\/\d{4}\b/, WORDS = /\b\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}\b/;
async function firmPart(browser: import("playwright").Browser) {
  for (const width of [1440, 390]) {
    const W = `${width} px`;
    const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 } });
    const p = await ctx.newPage();
    const errors: string[] = []; p.on("pageerror", (e) => errors.push(e.message));
    try {
      await p.goto(`${BASE}/account?recording=off`, { waitUntil: "networkidle" });
      await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
      await p.getByRole("button", { name: "Sign in", exact: true }).click();
      await p.getByLabel("Firm key").waitFor({ state: "detached", ...T });
      // QA-922: Settings › Terms, Accepted.
      await p.goto(`${BASE}/platform/terms`, { waitUntil: "networkidle" });
      const cells = p.locator("table time");
      await cells.first().waitFor(T);
      const terms = await cells.allInnerTexts();
      const page922 = await p.locator("main").innerText();
      await shot(p, `qa922-terms-${width}`);
      ok(`QA-922 (${W}): Terms writes each Accepted time in words, never all-number`, terms.length > 0 && terms.every((t) => WORDS.test(t) && !NUMERIC.test(t)), terms.slice(0, 3));
      ok(`QA-922 (${W}): the page names the firm's zone`, /Toronto time|UTC/.test(page922), page922.match(/Times? in [^.\n]*/)?.[0] ?? "no zone named");
      // QA-1365: Team › Last sign-in.
      await p.goto(`${BASE}/platform/team`, { waitUntil: "networkidle" });
      const table = p.getByRole("table").first();
      await table.waitFor(T);
      const rows = await table.locator("tbody tr").evaluateAll((trs) => trs.map((tr) => { const td = tr.querySelectorAll("td"); return td[td.length - 1]?.textContent ?? ""; }));
      const page1365 = await p.locator("main").innerText();
      await shot(p, `qa1365-team-${width}`);
      const signedIn = rows.filter((t) => /\d/.test(t));
      ok(`QA-1365 (${W}): Team's Last sign-in is in words, never all-number (the Owner just signed in, so one row has a time)`, signedIn.length > 0 && rows.every((t) => !NUMERIC.test(t)) && signedIn.every((t) => WORDS.test(t)), rows.slice(0, 4));
      ok(`QA-1365 (${W}): the page names the firm's zone`, /Toronto time|UTC/.test(page1365), page1365.match(/Times? in [^.\n]*/)?.[0] ?? "no zone named");
    } catch (e) {
      await shot(p, `firm-journey-stopped-${width}`).catch(() => undefined);
      ok(`(${W}) the firm journey ran to the end`, false, String((e as Error)?.message ?? e));
    }
    ok(`(${W}) no page error`, errors.length === 0, errors);
    await ctx.close();
  }
}

(async () => {
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  if (PART === "case") await casePart(browser); else await firmPart(browser);
  await browser.close();
  const failed = results.filter((x) => !x).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
