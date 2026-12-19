// qa capability R1.82 READINESS-STATE (founder P-1095 (2); the team's rule AG07-D51: "Readiness is a state, never a
// percentage: Not ready, Attention or Ready, with what is blocking it"), merged in #7787. A person's walk on the Sample
// family case (the "configured" sample), signed in as the firm's Owner, at 1440 and 390 px:
//   R1  the Cases list: no readiness figure with "%" on any row (text, title or aria-label);
//   R2  the case's Overview: the Readiness card shows a state chip and what blocks it ("Blocking: …" / "Needs attention: …"
//       / "Nothing stands before Ready to file"), the done count, "How this is worked out", and no "%" seen or heard;
//   R3  every tab of the case (Overview, People, Documents, Forms, Review, Submission and fees, Steps, Notes): no
//       "Readiness NN%" or "NN% ready" anywhere a person sees or hears;
//   R4  "How this is worked out" reaches the rule's words, which explain the states, not a figure;
//   R5  underneath, GET /prepare still carries each figure's score/done/countable (no contract break) while the screen
//       never shows the score.
// The three states each with their reason, on planted cases, are #7787's own check (check_r182_readiness_state_browser.ts),
// run with SHOTS in the same round and its pictures looked at. Live AI off, US$0, never :4400.
//   zsh studio/tools/isolated.sh qa_r182 4479 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && npx tsx studio/tests/qa/walk_capability_r182.ts 4479 <out dir>
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]);
const OUT = process.argv[3] ?? "/tmp/qa-r182";
if (!PORT || PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${cond ? "" : ` · ${JSON.stringify(detail)}`}`); };
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
const PCT = /\d+\s?%/;

const caseId: string = await (async () => {
  const ctx = await browser.newContext(); const p = await ctx.newPage();
  const get = async (path: string, method = "GET", data?: unknown, actor = "user-O") => { const r = await p.request.fetch(`${BASE}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, ...(data ? { data } : {}), timeout: 600_000 }); try { return await r.json(); } catch { return null; } };
  if (!(await get("/runtime/cases"))?.cases?.length) await get("/demo/load", "POST", { sample: "configured" }, "user-A");
  const id: string = (await get("/runtime/cases"))?.cases?.[0]?.id ?? "";
  const prep = await get(`/runtime/cases/${id}/prepare`);
  const figs = (prep?.figures ?? []) as { state: string; score: number; done: number; countable: number }[];
  ok(`R5 underneath: GET /prepare keeps each figure's score, done and countable (${figs.length} figures; states ${figs.map((f) => f.state).join(", ")})`, figs.length > 0 && figs.every((f) => typeof f.score === "number" && typeof f.done === "number" && typeof f.countable === "number"), figs[0]);
  await ctx.close();
  return id;
})();

/** All a person sees or hears in a part of the page: its text, and every aria-label and title inside it. */
const heard = (p: Page, sel: string) => p.locator(sel).evaluateAll((els) => els.map((e) => [(e as HTMLElement).innerText, ...[e, ...e.querySelectorAll("*")].flatMap((x) => [x.getAttribute("aria-label") ?? "", x.getAttribute("title") ?? ""])].join(" ")).join(" "));

for (const w of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w > 500 ? 900 : 844 } });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(`${w}: ${e.message}`));
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });

  // R1 the Cases list.
  await p.goto(`${BASE}/cases`, { waitUntil: "networkidle" }); await p.locator("[data-case-number]").first().waitFor({ timeout: 30_000 }).catch(() => undefined); await p.waitForTimeout(800);
  const list = await heard(p, "main");
  ok(`R1 (${w}) the Cases list shows no readiness percentage (text, title or aria-label)`, !PCT.test(list), list.match(PCT)?.[0]);
  await p.screenshot({ path: `${OUT}/${w}-cases.png` });

  // R2 the Overview's Readiness card.
  await p.goto(`${BASE}/cases/${caseId}`, { waitUntil: "networkidle" });
  await p.locator("[data-overview-readiness]:not([data-overview-readiness=loading])").first().waitFor({ timeout: 30_000 }).catch(() => undefined); await p.waitForTimeout(600);
  const card = p.locator("[data-overview-readiness]").first();
  const state = await card.getAttribute("data-overview-readiness");
  const cardHeard = await heard(p, "[data-overview-readiness]");
  ok(`R2 (${w}) Overview: the Readiness card shows a state chip (${state}) with what blocks it`, ["not_ready", "attention", "ready"].includes(state ?? "") && /(Not ready|Attention|Ready)/.test(cardHeard) && /(Blocking: |Needs attention: |Nothing stands before Ready to file)/.test(cardHeard), cardHeard.slice(0, 300));
  ok(`R2 (${w}) Overview: the card says the count and "How this is worked out", and no "%" seen or heard`, /\d+ (not ready|of \d+|ready|need)/i.test(cardHeard) && /How this is worked out/.test(cardHeard) && !PCT.test(cardHeard), cardHeard.slice(0, 300));
  ok(`R2 (${w}) Overview: no drawn readiness ring (svg circle) in the card`, (await p.locator("[data-overview-readiness] svg circle").count()) === 0, "");
  await card.scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/${w}-overview.png` });

  // R3 every tab of the case.
  const tabNames = ["Overview", "People", "Documents", "Forms", "Review", "Submission and fees", "Steps", "Notes"];
  const seen: Record<string, string> = {}, visited: string[] = [];
  for (const t of tabNames) {
    const tab = p.getByRole("tab", { name: t, exact: true }).or(p.getByRole("link", { name: t, exact: true })).first();
    if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(900); visited.push(t); }
    for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, 3000); await p.waitForTimeout(250); }
    const all = await heard(p, "main");
    const hit = all.match(/Readiness\s*\d+\s?%|\d+\s?%\s*(ready|done)|ready[^.]{0,20}\d+\s?%/i)?.[0];
    if (hit) seen[t] = hit;
  }
  ok(`R3 (${w}) no tab of the case (${visited.length} visited: ${visited.join(", ")}) shows or says a readiness percentage`, visited.length >= 6 && Object.keys(seen).length === 0, { seen, visited });

  // Ready to file (Submission and fees / Prepare): each filing row has its state and reason, no "%".
  const figs = await p.locator("[data-figure]").evaluateAll((els) => els.map((e) => ({ state: (e as HTMLElement).innerText.split("\n")[0].trim(), reason: e.querySelector("[data-figure-reason]")?.textContent?.trim() ?? "", text: (e as HTMLElement).innerText })));
  if (figs.length) {
    ok(`R2 (${w}) Ready to file: ${figs.length} filing rows, each with a state and its reason (${[...new Set(figs.map((f) => f.state))].join(", ")})`, figs.every((f) => /Not ready|Attention|Ready/.test(f.state) && f.reason.length > 0), figs.slice(0, 2));
    ok(`R2 (${w}) Ready to file: no "%" in any filing row`, figs.every((f) => !PCT.test(f.text)), figs.map((f) => f.text.slice(0, 100)));
    await p.locator("[data-figure]").first().scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/${w}-ready-to-file.png` });
  } else console.log(`note (${w}): no Ready to file rows were on the page after the tabs`);

  // R4 How this is worked out.
  await p.goto(`${BASE}/cases/${caseId}`, { waitUntil: "networkidle" });
  const how = p.locator("[data-overview-how]").first();
  if (await how.waitFor({ timeout: 20_000 }).then(() => true, () => false)) {
    await how.click(); await p.waitForTimeout(1200);
    const focused = await p.evaluate(() => document.activeElement?.id ?? "");
    ok(`R4 (${w}) the card's "How this is worked out" takes the person to Ready to file (focus on its heading: #${focused})`, focused === "readiness-h", focused);
    await p.locator("[data-figure] [data-figure-how] summary").first().click().catch(() => undefined); await p.waitForTimeout(400);
    const rule = await p.locator("[data-figure-rule]").first().innerText({ timeout: 10_000 }).catch(() => "");
    ok(`R4 (${w}) "How this is worked out" reaches the rule, which explains the states, not a figure ("${rule.slice(0, 120)}")`, rule.length > 20 && /Not ready|Attention|Ready/.test(rule) && !PCT.test(rule), rule.slice(0, 300));
  } else ok(`R4 (${w}) the card's "How this is worked out" link`, false, "missing");
  if (w === 390) ok(`(390) the case page has no sideways scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= 391), "");
  await ctx.close();
}
ok("no page error in any browser", errors.length === 0, errors);
await browser.close();
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
