// PF-20s (R1.36; concept screens/R1.36-PF-20s; AG-16-50, AG-16-51): My account › Automatic messages and Advanced › Timings,
// walked in a browser on an isolated copy (its own database and port, never :4400), keyboard only, with the API and the
// database read underneath. Each journey has a pass and a fail:
//   J1 every registered automatic message shows, grouped by module, with its timing in one plain sentence and the three
//      labels; fail: a Case Officer (no agent/template:configure) gets no menu entry, the refusal, and no Timings link;
//   J2 Off with a person in it: the dialog names "1 person" first; Cancel changes nothing (fail); Switch off ends the run
//      and cancels its two queued messages (the server's counts said back; check_pf20_engine DW4 underneath);
//   J3 Send automatically on an off message sets it on with every step AUTO; fail-path: a step set to ASK through the
//      API shows "Set per message" with nothing pressed, and Send automatically sets it AUTO;
//   J4 Timings: "people added from now on" is said; a wait changed to 3 days is saved and the row's sentence follows;
//      fail: 400 days and a wait shorter than the message before it are refused on the field and nothing is saved, and
//      the server refuses 400 days itself;
//   J5 keyboard only throughout; an arrow key on the choices sends no request; axe-core (WCAG 2.2 A/AA) clean at 375,
//      1024 and 1440 px on both pages, with the Off dialog open and with a field error; no sideways scroll; none of
//      AG-16-50's banned words on either page;
//   J6 Ask me first cannot be chosen: click, Enter and Space send no request; fail-path: a message set to ASK through the
//      API shows it pressed, and Send automatically leaves it.
// Sample rows only; US$0, no model call; live AI and live sending off. Screenshots (deviceScaleFactor 1) in
// product/screens/R1.36-PF-20s/screenshots/. Run from prototype/:
//   zsh studio/tools/isolated.sh pf20s 4671 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pf20s_automatic_messages_browser.ts 4671 xr_studio_pf20s
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import { timingSentence } from "../web/src/modules/platform/automation/contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { sectionMenuHas } from "./lib/settings-hub.ts";   // ADOPT-13: the firm entries sit in the settings hub
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { accountSection } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4671), process.argv[3] ?? "xr_studio_pf20s"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "R1.36-PF-20s", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const run = Date.now().toString(36);
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (actorId: string, firmKey = "sample-firm"): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const R = "/front-office/automation/recipes";
type Rec = { key: string; module: string; label: string; on: boolean; running: number; registered: boolean; steps: { position: number; delayMinutes: number; mode: string; subject: string }[] };

// ------------------------------------------------------------------------------------------------ setup (Sample)
const TR = await signIn("user-R"), TO = await signIn("user-O");   // the Owner and a Case Officer
const recipes = async (): Promise<Rec[]> => (await api(TR, "GET", R)).body as Rec[];
const one = async (key: string) => (await recipes()).find((r) => r.key === key)!;
const setMode = (key: string, position: number, mode: string) => api(TR, "PATCH", `${R}/${key}/steps/${position}`, { mode });
const setWait = (key: string, position: number, delayMinutes: number) => api(TR, "PATCH", `${R}/${key}/steps/${position}`, { delayMinutes });
// A re-used copy is put back to the library's state first: the three follow-ups off, every step AUTO, the library's waits.
for (const k of ["fo.no_show", "fo.going_cold", "fo.post_consult"]) { await api(TR, "POST", `${R}/${k}/off`, {}); for (const s of (await one(k)).steps) await setMode(k, s.position, "AUTO"); }
  await api(TR, "POST", `${R}/fo.new_lead/on`, {}); for (const s of (await one("fo.new_lead")).steps) await setMode("fo.new_lead", s.position, "AUTO");
await setWait("fo.no_show", 1, 60); await setWait("fo.no_show", 2, 2 * 1440); await setWait("fo.going_cold", 3, 7 * 1440);
const START = await recipes();
ok("PF-20s setup: the Owner reads the registered automatic messages (the front office's four), the three follow-ups off and every step AUTO",
  START.length >= 4 && ["fo.new_lead", "fo.no_show", "fo.going_cold", "fo.post_consult"].every((k) => START.some((r) => r.key === k))
    // AG11-DOCCHASE: the case side's two fixed document messages are on from the start; only the front office's follow-ups start off.
    && START.filter((r) => r.module === "fo" && r.key !== "fo.new_lead").every((r) => !r.on && r.steps.every((s) => s.mode === "AUTO")), START.map((r) => `${r.key}:${r.on}`));

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 200 : 0 }));
const errs: string[] = [], writes: string[] = [];
const tab = async (token: string, actor: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x.token, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", x.actor); }, { token, actor });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  p.on("request", (q) => { if (q.method() !== "GET" && q.url().includes("/api/front-office/automation/")) writes.push(`${q.method()} ${new URL(q.url()).pathname}`); });
  return p;
};
const axe = async (p: Page, what: string, include: string) => { const v = (await new AxeBuilder({ page: p }).include(include).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations; ok(`PF-20s J5 axe: ${what}: no WCAG 2.2 A/AA violation`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes[0]?.target}`)); };
const reach = async (p: Page, target: Locator, max = 300) => {
  for (let i = 0; i < max; i++) { if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return; await p.keyboard.press("Tab"); }
  throw new Error("not reached by Tab");
};
const press = async (p: Page, target: Locator, key = "Enter") => { await reach(p, target); await p.keyboard.press(key); };
const BANNED = /violation|breach of regulation|non-compliant/i;
/** At 375, 1024 and 1440 px: axe on the page (main), no sideways scroll, and none of AG-16-50's banned words. */
const fits = async (p: Page, what: string, shot: string) => {
  const r: boolean[] = [];
  for (const width of [375, 1024, 1440]) { await p.setViewportSize({ width, height: 900 }); await p.waitForTimeout(200); r.push(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); await axe(p, `${what} at ${width} px`, "main"); await p.screenshot({ path: join(SHOTS, `pf20s-${shot}-${width}.png`), fullPage: true }); }
  ok(`PF-20s J5: ${what}: no sideways page scroll at 375, 1024 and 1440 px`, r.every(Boolean), r);
  ok(`PF-20s J5 (AG-16-50): ${what}: no "violation", "breach of regulation" or "non-compliant"`, !BANNED.test(await p.locator("main").innerText()));
};
const row = (p: Page, key: string) => p.locator(`[data-auto-row="${key}"]`);
const choice = (p: Page, key: string, c: string) => row(p, key).locator(`[data-auto-choice="${c}"]`);
const pressed = async (p: Page, key: string) => (await row(p, key).locator('[data-auto-choice][aria-pressed="true"]').allInnerTexts()).join("|");
const open = async (p: Page, path = "/platform/automatic-messages") => { await p.goto(`${BASE}${path}`); await p.locator("[data-auto-row], [data-auto-error], [data-auto-refused], [data-timings-message], [data-timings-error], [data-timings-refused]").first().waitFor({ timeout: 60_000 }); };
const settle = (p: Page, key: string) => p.waitForFunction((k) => !document.querySelector(`[data-auto-row="${k}"] [aria-busy="true"]`), key, { timeout: 15_000 });

let failed = 0;
try {
  // ---------------------------------------------------------------------------------------------- J1 the list
  const owner = await tab(TR, "user-R");
  await open(owner);
  const rows = await owner.locator("[data-auto-row]").evaluateAll((els) => els.map((e) => e.getAttribute("data-auto-row")));
  const sentences: string[] = [];
  for (const r of START) sentences.push(await row(owner, r.key).locator("[data-auto-timing]").innerText());
  ok("PF-20s J1 pass (AG-16-50, AG-16-51): one row per registered automatic message, under \"Leads and prospects\", each with the three labels and its timing in one plain sentence, read-only, with Change timings",
    rows.length === START.length && START.every((r) => rows.includes(r.key)) && (await owner.locator('[data-auto-module="fo"] h2').innerText()) === "Leads and prospects"
      && START.every((r, i) => sentences[i] === `${timingSentence(r.steps)} Change timings`)
      && (await row(owner, "fo.no_show").locator("[data-auto-choice]").allInnerTexts()).join("|") === "Send automatically|Ask me first|Off"
      && await owner.locator("[data-auto-row] input, [data-auto-row] select").count() === 0, { rows, sentences });
  ok("PF-20s J1 pass: the sentences read as a person would (no-show: \"Sent 1 hour after the start, then 2 days after the start.\"; new lead: \"Sent at once.\")",
    sentences[START.findIndex((r) => r.key === "fo.no_show")] === "Sent 1 hour after the start, then 2 days after the start. Change timings" && sentences[START.findIndex((r) => r.key === "fo.new_lead")] === "Sent at once. Change timings", sentences);
  ok("PF-20s J1 pass: the state shown is the stored one: new lead Send automatically, the three follow-ups Off",
    await pressed(owner, "fo.new_lead") === "Send automatically" && await pressed(owner, "fo.no_show") === "Off" && await pressed(owner, "fo.going_cold") === "Off");
  ok("PF-20s J1 pass: the Owner has the menu entry", await sectionMenuHas(owner, "/platform/automatic-messages") === 1);   // ADOPT-13: the hub's menu beside the page
  await fits(owner, "Automatic messages (Owner)", "list");
  await owner.setViewportSize({ width: 375, height: 900 }); await owner.waitForTimeout(200);
  const choiceH = await owner.locator("[data-auto-choice]").evaluateAll((els) => Math.min(...els.map((e) => e.getBoundingClientRect().height)));
  ok("PF-20s J5 (UXL-09, P-795): at 375 px every choice button is at least 44 px tall", choiceH >= 44, choiceH);
  await owner.setViewportSize({ width: 1440, height: 900 });

  const officer = await tab(TO, "user-O");
  await open(officer); await accountSection(officer, "/home").waitFor({ timeout: 30_000 });
  const refused = await api(TO, "GET", R);
  ok("PF-20s J1 fail (BR-10): a Case Officer has no menu entry, the page shows the shared not-allowed state (QA-1180) and no row, and the API answers 403",
    await sectionMenuHas(officer, "/platform/automatic-messages") === 0 && await officer.locator("[data-auto-refused][data-no-access]").count() === 1 && await officer.locator("[data-auto-row]").count() === 0 && refused.status === 403, refused.status);
  await officer.goto(`${BASE}/platform/advanced`); await officer.locator("[data-firm-switch]").first().waitFor({ timeout: 60_000 });
  const ownerAdv = await tab(TR, "user-R"); await ownerAdv.goto(`${BASE}/platform/advanced`); await ownerAdv.locator("[data-firm-switch]").first().waitFor({ timeout: 60_000 });
  ok("PF-20s J1 (challenge m5): Advanced shows the Timings link to the Owner and not to a Case Officer",
    await ownerAdv.locator("[data-advanced-timings] a").count() === 1 && await officer.locator("[data-advanced-timings]").count() === 0);
  await ownerAdv.close();

  // ---------------------------------------------------------------------------------------------- J3 Send automatically
  await press(owner, choice(owner, "fo.post_consult", "AUTO")); await settle(owner, "fo.post_consult");
  await row(owner, "fo.post_consult").locator("[data-auto-said]").waitFor({ timeout: 15_000 });
  const pc = await one("fo.post_consult");
  ok("PF-20s J3 pass (BR-4): Send automatically by keyboard switches post-consult on with every step AUTO, and the row shows it pressed",
    pc.on && pc.steps.every((s) => s.mode === "AUTO") && await pressed(owner, "fo.post_consult") === "Send automatically", pc);
  // Break MA-4: a Send automatically that fails part-way says what it changed (no-show off, both steps ASK, step 2's save fails).
  await setMode("fo.no_show", 1, "ASK"); await setMode("fo.no_show", 2, "ASK");
  await open(owner);
  await owner.route("**/api/front-office/automation/recipes/fo.no_show/steps/2", (rt) => rt.request().method() === "PATCH" ? rt.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : rt.continue());
  await press(owner, choice(owner, "fo.no_show", "AUTO")); await settle(owner, "fo.no_show");
  await row(owner, "fo.no_show").locator("[data-auto-problem]").waitFor({ timeout: 15_000 });
  const partly = await row(owner, "fo.no_show").locator("[data-auto-problem]").innerText(), half = await one("fo.no_show");
  ok("PF-20s J3 fail (break MA-4): step 2's save fails: the row says message 1 was set and the rest not, never \"Not changed\", and the words not doubled (review r2 Nit 10); the message stays off",
    partly === "Partly changed: message 1 set to send automatically; the rest is not changed. Try again." && !half.on && half.steps.map((x) => x.mode).join() === "AUTO,ASK", { partly, half: half.steps });
  await owner.unroute("**/api/front-office/automation/recipes/fo.no_show/steps/2");
  await setMode("fo.no_show", 2, "ASK"); await api(TR, "POST", `${R}/fo.no_show/on`, {});
  await open(owner);
  ok("PF-20s J3 fail-path (BR-2): no-show on with one step ASK (set through the API) shows nothing pressed and \"Set per message\"",
    await pressed(owner, "fo.no_show") === "" && (await row(owner, "fo.no_show").locator("[data-auto-running]").innerText()).includes("Set per message"));
  await press(owner, choice(owner, "fo.no_show", "AUTO")); await settle(owner, "fo.no_show");
  await owner.waitForFunction(() => document.querySelector('[data-auto-row="fo.no_show"] [data-auto-choice="AUTO"]')?.getAttribute("aria-pressed") === "true", null, { timeout: 15_000 });
  const ns = await one("fo.no_show");
  ok("PF-20s J3 pass: Send automatically sets that step AUTO; the message stays on", ns.on && ns.steps.every((s) => s.mode === "AUTO"), ns.steps);

  // ---------------------------------------------------------------------------------------------- J6 Ask me first
  writes.length = 0;
  const ask = choice(owner, "fo.no_show", "ASK");
  await ask.click({ force: true }); await press(owner, ask, "Enter"); await owner.keyboard.press("Space"); await owner.waitForTimeout(600);
  ok("PF-20s J6 pass (Lead 26 on #5118): Ask me first is shown, aria-disabled, with its reason; click, Enter and Space send no request and change nothing",
    writes.length === 0 && await ask.getAttribute("aria-disabled") === "true" && (await owner.locator("[data-auto-ask-note]").innerText()).includes("Coming soon: messages can't be held for approval yet")
      && await pressed(owner, "fo.no_show") === "Send automatically", writes);
  for (const s of (await one("fo.going_cold")).steps) await setMode("fo.going_cold", s.position, "ASK");
  await api(TR, "POST", `${R}/fo.going_cold/on`, {});
  await open(owner);
  ok("PF-20s J6 fail-path: going cold set to ASK through the API shows Ask me first pressed", await pressed(owner, "fo.going_cold") === "Ask me first");
  await press(owner, choice(owner, "fo.going_cold", "AUTO")); await settle(owner, "fo.going_cold");
  await owner.waitForFunction(() => document.querySelector('[data-auto-row="fo.going_cold"] [data-auto-choice="AUTO"]')?.getAttribute("aria-pressed") === "true", null, { timeout: 15_000 });
  ok("PF-20s J6: from Ask me first, Send automatically sets every step AUTO", (await one("fo.going_cold")).steps.every((s) => s.mode === "AUTO"));

  // ---------------------------------------------------------------------------------------------- J5 an arrow key sends nothing
  writes.length = 0;
  await reach(owner, choice(owner, "fo.no_show", "AUTO"));
  for (const k of ["ArrowRight", "ArrowRight", "ArrowDown", "ArrowLeft", "End"]) await owner.keyboard.press(k);
  await owner.waitForTimeout(600);
  ok("PF-20s J5 (challenge M2): arrow keys on the choices send no request; no-show stays on, Send automatically", writes.length === 0 && (await one("fo.no_show")).on && await pressed(owner, "fo.no_show") === "Send automatically", writes);

  // ---------------------------------------------------------------------------------------------- J2 Off with a person in it
  await open(owner);
  ok("PF-20s J2 setup: the page is open with no one in No-show recovery", (await row(owner, "fo.no_show").locator("[data-auto-running]").innerText()).startsWith("0 people in it now"));
  const lead = await api(TR, "POST", "/front-office/leads", { requestId: randomUUID(), source: "Phone call", givenNames: `Pf20s${run}`, familyName: "Sample", email: `pf20s.${run}@example.org`, confirmedNew: true });
  const added = await api(TR, "POST", `/front-office/automation/leads/${lead.body?.id}/follow-up`, { recipeKey: "fo.no_show" });
  const runs = async () => ((await api(TR, "GET", `/front-office/automation/leads/${lead.body?.id}`)).body?.enrolledIn ?? []) as { recipeKey: string; state: string; exitReason: string | null; steps: { state: string; reason: string | null }[] }[];
  const before = (await runs()).find((x) => x.recipeKey === "fo.no_show");
  ok("PF-20s J2 setup: a Sample lead with an email is added to No-show recovery: one run, two queued messages",
    lead.status === 201 && added.status === 201 && before?.state === "RUNNING" && before.steps.length === 2 && before.steps.every((s) => s.state === "QUEUED"), { lead: lead.text.slice(0, 200), added: added.text.slice(0, 200), before });
  ok("PF-20s J2 (review r1 I3): the open page still says 0 people (it was loaded before the lead was added)", (await row(owner, "fo.no_show").locator("[data-auto-running]").innerText()).startsWith("0 people in it now"));
  writes.length = 0;
  await press(owner, choice(owner, "fo.no_show", "OFF"));
  const dlg = owner.getByRole("dialog");
  await dlg.waitFor({ timeout: 10_000 });
  const cancelFocused = await owner.locator("[data-auto-off-cancel]").evaluate((el) => el === document.activeElement);
  ok("PF-20s J2 pass (BR-3, review r1 I3): Off reads the people in it now, so the page loaded with 0 still opens the dialog first, naming the person, what happens to their messages and that switching on again does not restart them; Cancel has the focus; nothing was sent yet",
    (await dlg.locator("h2").innerText()) === "Switch off No-show recovery?" && (await owner.locator("[data-auto-off-words]").innerText()) === "1 person is in it now. Their waiting messages will not be sent. Switching on again does not restart them."
      && cancelFocused && writes.length === 0, { cancelFocused, writes });
  await axe(owner, "the Off dialog (open)", "[role=dialog]");
  await owner.keyboard.press("Enter");   // Cancel
  await dlg.waitFor({ state: "detached", timeout: 10_000 });
  const kept = (await runs()).find((x) => x.recipeKey === "fo.no_show");
  ok("PF-20s J2 fail: Cancel changes nothing: no request, the message stays on, the run and its two queued messages stay, and the focus is back on Off",
    writes.length === 0 && (await one("fo.no_show")).on && kept?.state === "RUNNING" && kept.steps.every((s) => s.state === "QUEUED")
      && await choice(owner, "fo.no_show", "OFF").evaluate((el) => el === document.activeElement) && (await row(owner, "fo.no_show").locator("[data-auto-running]").innerText()).startsWith("1 person in it now"), { writes, kept });
  await owner.keyboard.press("Enter");   // Off again, from the focus Cancel returned
  await dlg.waitFor({ timeout: 10_000 });
  await press(owner, owner.locator("[data-auto-off-confirm]"));
  await row(owner, "fo.no_show").locator("[data-auto-said]").waitFor({ timeout: 15_000 });
  const ended = (await runs()).find((x) => x.recipeKey === "fo.no_show");
  ok("PF-20s J2 pass (DW4 underneath): Switch off by keyboard: the message is off, the run ended \"recipe switched off\", both queued messages cancelled, and the row says the server's count",
    !(await one("fo.no_show")).on && ended?.state !== "RUNNING" && ended?.exitReason === "recipe switched off" && !!ended?.steps.every((s) => s.state === "CANCELLED")
      && (await row(owner, "fo.no_show").locator("[data-auto-said]").innerText()) === "Switched off: 2 queued messages cancelled." && await pressed(owner, "fo.no_show") === "Off", ended);
  await owner.screenshot({ path: join(SHOTS, "pf20s-switched-off-1440.png"), fullPage: true });

  // ---------------------------------------------------------------------------------------------- J4 Timings
  await open(owner);
  await press(owner, row(owner, "fo.no_show").locator("[data-auto-timings-link]"));
  await owner.locator('[data-timings-message="fo.no_show"]').waitFor({ timeout: 30_000 });
  const landed = await owner.locator('[data-timings-message="fo.no_show"]').evaluate((el) => el === document.activeElement);
  const legends = await owner.locator('[data-timings-message="fo.no_show"] legend').allInnerTexts();
  ok("PF-20s J4 pass (AG-16-51, challenge M1, m6): Change timings by keyboard lands on No-show recovery's timings; \"people added from now on\" is said; messages in send order named by subject",
    owner.url().endsWith("/platform/advanced/timings#fo.no_show") && landed && (await owner.locator("[data-timings-now-on]").innerText()) === "Changes apply to people added from now on. People already in an automatic message keep their times."
      && legends.join("|") === "Message 1: We missed you today (Sample)|Message 2: Still interested in talking? (Sample)", { landed, legends });
  const sec = owner.locator('[data-timings-message="fo.no_show"]');
  const amount = (i: number) => sec.locator("[data-timings-step]").nth(i).locator("[data-timings-amount]");
  const unit = (i: number) => sec.locator("[data-timings-step]").nth(i).locator("[data-timings-unit]");
  const save = sec.locator("[data-timings-save]");
  // fail first: 400 days, then a wait before the message ahead of it; nothing saved either time
  writes.length = 0;
  await reach(owner, amount(1)); await owner.keyboard.press("ControlOrMeta+a"); await owner.keyboard.type("400");
  await press(owner, save);
  await sec.getByText("At most 365 days.").waitFor({ timeout: 10_000 });
  await fits(owner, "Timings with a field error", "timings-error");
  ok("PF-20s J4 fail (BR-8): 400 days is refused on the field and nothing is sent or saved", writes.length === 0 && (await one("fo.no_show")).steps[1].delayMinutes === 2 * 1440, writes);
  await reach(owner, amount(1)); await owner.keyboard.press("ControlOrMeta+a"); await owner.keyboard.type("30");
  await reach(owner, unit(1)); await unit(1).selectOption("minutes");
  await press(owner, save);
  await sec.getByText("Must be at least the wait of message 1 (1 hour).").waitFor({ timeout: 10_000 });
  ok("PF-20s J4 fail (challenge M4): 30 minutes for message 2, before message 1's hour, is refused on the field and nothing is saved",
    writes.length === 0 && (await one("fo.no_show")).steps.map((s) => s.delayMinutes).join() === `60,${2 * 1440}`, writes);
  const server = await setWait("fo.no_show", 2, 400 * 1440);
  ok("PF-20s J4 fail: the server refuses 400 days itself (422), and nothing changes", server.status === 422 && (await one("fo.no_show")).steps[1].delayMinutes === 2 * 1440, server.status);
  await reach(owner, amount(1)); await owner.keyboard.press("ControlOrMeta+a"); await owner.keyboard.type("3");
  await reach(owner, unit(1)); await unit(1).selectOption("days");
  await press(owner, save);
  await sec.locator("[data-timings-said]").waitFor({ timeout: 15_000 });
  ok("PF-20s J4 pass: 3 days for message 2 is saved by keyboard (\"Saved.\"; the server stores 4320 minutes)",
    (await sec.locator("[data-timings-said]").innerText()) === "Saved." && (await one("fo.no_show")).steps[1].delayMinutes === 3 * 1440);
  await fits(owner, "Timings (Owner)", "timings");
  await owner.setViewportSize({ width: 375, height: 900 }); await owner.waitForTimeout(200);
  const saveH = await sec.locator("[data-timings-save]").evaluate((el) => el.getBoundingClientRect().height);
  ok("PF-20s J5 (UXL-09, P-795): at 375 px the Save button is at least 44 px tall", saveH >= 44, saveH);
  await open(owner);
  ok("PF-20s J4 pass: back on Automatic messages, the row's sentence follows: \"Sent 1 hour after the start, then 3 days after the start.\"",
    (await row(owner, "fo.no_show").locator("[data-auto-timing]").innerText()) === "Sent 1 hour after the start, then 3 days after the start. Change timings");
  // Review r1 I1 (break MA-1): another Owner's change is never undone by a field this page did not touch.
  await open(owner, "/platform/advanced/timings");
  const secOf = (k: string) => owner.locator(`[data-timings-message="${k}"]`);
  const field = (k: string, i: number) => secOf(k).locator("[data-timings-step]").nth(i).locator("[data-timings-amount]");
  const typeIn = async (loc: Locator, text: string) => { await reach(owner, loc); await owner.keyboard.press("ControlOrMeta+a"); await owner.keyboard.type(text); };
  await setWait("fo.no_show", 1, 180);   // another Owner, in another tab: message 1 to 3 hours
  await typeIn(field("fo.going_cold", 2), "8"); await press(owner, secOf("fo.going_cold").locator("[data-timings-save]"));
  await secOf("fo.going_cold").locator("[data-timings-said]").waitFor({ timeout: 15_000 });   // this save re-reads the page's data
  await typeIn(field("fo.no_show", 1), "4"); await press(owner, secOf("fo.no_show").locator("[data-timings-save]"));
  await secOf("fo.no_show").locator("[data-timings-said]").waitFor({ timeout: 15_000 });
  const both = (await one("fo.no_show")).steps.map((x) => x.delayMinutes).join();
  ok("PF-20s J4 fail (review r1 I1): after another Owner set message 1 to 3 hours and this page saved another message, changing only message 2 keeps their 3 hours",
    both === `180,${4 * 1440}` && (await one("fo.going_cold")).steps[2].delayMinutes === 8 * 1440, both);
  // Review r1 I2 (break MA-2) with round 2's finding 9: the round-1 input (both waits lengthened, message 2's save fails).
  // Position order would store message 1 first (3 days, 2 days: out of order); the plan saves message 2 first, so its
  // failure leaves both as they were.
  await setWait("fo.no_show", 1, 60); await setWait("fo.no_show", 2, 2 * 1440);
  await open(owner, "/platform/advanced/timings");
  const fail2 = (rt: import("playwright").Route) => rt.request().method() === "PATCH" ? rt.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : rt.continue();
  await owner.route("**/api/front-office/automation/recipes/fo.no_show/steps/2", fail2);
  const unitOf = (k: string, i: number) => secOf(k).locator("[data-timings-step]").nth(i).locator("[data-timings-unit]");
  await typeIn(field("fo.no_show", 0), "3"); await reach(owner, unitOf("fo.no_show", 0)); await unitOf("fo.no_show", 0).selectOption("days");
  await typeIn(field("fo.no_show", 1), "5");
  await press(owner, secOf("fo.no_show").locator("[data-timings-save]"));
  await secOf("fo.no_show").getByText("Not saved. Try again.").waitFor({ timeout: 15_000 });
  const kept2 = (await one("fo.no_show")).steps.map((x) => x.delayMinutes);
  ok("PF-20s J4 fail (review r1 I2, r2 finding 9): 3 days and 5 days with message 2's save failing: message 2 is tried first, so nothing is stored out of order (still 1 hour, 2 days) and no \"Saved\" is said",
    kept2.join() === `60,${2 * 1440}` && await secOf("fo.no_show").locator("[data-timings-said]").count() === 0, kept2);
  // ... and a part that did save is named: message 1 shortened to 30 minutes is saved first, message 2's longer wait fails.
  await open(owner, "/platform/advanced/timings");
  await typeIn(field("fo.no_show", 0), "30"); await reach(owner, unitOf("fo.no_show", 0)); await unitOf("fo.no_show", 0).selectOption("minutes");
  await typeIn(field("fo.no_show", 1), "6");
  await press(owner, secOf("fo.no_show").locator("[data-timings-save]"));
  await secOf("fo.no_show").getByText("Not saved. Try again.").waitFor({ timeout: 15_000 });
  const after = (await one("fo.no_show")).steps.map((x) => x.delayMinutes);
  ok("PF-20s J4 fail (review r1 I2): message 1 shortened to 30 minutes is saved first, message 2's save fails: stored 30 minutes then 2 days (in send order), and the page says message 1 only was saved",
    after.join() === `30,${2 * 1440}` && (await secOf("fo.no_show").locator("[data-timings-said]").innerText()) === "Saved message 1 only; the rest is not saved.", after);
  await owner.unroute("**/api/front-office/automation/recipes/fo.no_show/steps/2");
  // Break round 2 NEW-1: a page loaded before another Owner lengthened message 1 checks order against what is stored now.
  await setWait("fo.no_show", 1, 60);
  await open(owner, "/platform/advanced/timings");
  await setWait("fo.no_show", 1, 5 * 1440);   // another Owner: message 1 to 5 days
  await typeIn(field("fo.no_show", 1), "3");
  await press(owner, secOf("fo.no_show").locator("[data-timings-save]"));
  await secOf("fo.no_show").getByText("Must be at least the wait of message 1 (5 days).").waitFor({ timeout: 15_000 });
  const stale = (await one("fo.no_show")).steps.map((x) => x.delayMinutes);
  ok("PF-20s J4 fail (break r2 NEW-1): a page loaded before another Owner set message 1 to 5 days refuses message 2 at 3 days, shows their 5 days, and stores nothing",
    stale.join() === `${5 * 1440},${2 * 1440}` && await field("fo.no_show", 0).inputValue() === "5" && await secOf("fo.no_show").locator("[data-timings-said]").count() === 0, stale);
  await setWait("fo.no_show", 1, 60);
  // Break round 2 NEW-3: the fresh read before Off fails: the row says so, the page keeps its rows, nothing is switched off.
  await open(owner);
  await owner.route("**/api/front-office/automation/recipes", (rt) => rt.request().method() === "GET" ? rt.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : rt.continue());
  await press(owner, choice(owner, "fo.new_lead", "OFF"));
  await row(owner, "fo.new_lead").locator("[data-auto-problem]").waitFor({ timeout: 15_000 });
  ok("PF-20s J2 fail (break r2 NEW-3): when the read before Off fails, only that row says so; every row stays and the message stays on",
    await owner.locator("[data-auto-row]").count() === START.length && await owner.locator("[data-auto-error]").count() === 0 && (await one("fo.new_lead")).on);
  await owner.unroute("**/api/front-office/automation/recipes");
  // Break MI-3: a malformed address fragment is ignored, the page still shows.
  await owner.goto(`${BASE}/platform/advanced/timings#%E0%A4%A`); await owner.locator("[data-timings-message]").first().waitFor({ timeout: 30_000 });
  ok("PF-20s J4 (break MI-3): Timings with a malformed address fragment still shows its messages", await owner.locator("[data-timings-message]").count() >= 4);
  ok("PF-20s J5: no page error in the walk", errs.length === 0, errs);
} catch (e) {
  failed++; console.error("FAIL  the walk stopped:", e);
} finally {
  // Back as found (a copy can be shared by later checks): the follow-ups off, every step AUTO, the library's waits.
  for (const k of ["fo.no_show", "fo.going_cold", "fo.post_consult"]) { await api(TR, "POST", `${R}/${k}/off`, {}); for (const s of (await one(k)).steps) await setMode(k, s.position, "AUTO"); }
  await api(TR, "POST", `${R}/fo.new_lead/on`, {}); for (const s of (await one("fo.new_lead")).steps) await setMode("fo.new_lead", s.position, "AUTO");
  await setWait("fo.no_show", 1, 60); await setWait("fo.no_show", 2, 2 * 1440); await setWait("fo.going_cold", 3, 7 * 1440);
  await browser.close();
}
const f = summary();
process.exit(f || failed ? 1 : 0);
