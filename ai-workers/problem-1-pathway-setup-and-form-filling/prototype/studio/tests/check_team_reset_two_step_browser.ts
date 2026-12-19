// TEAM-RESET-TWO-STEP (R1.5; brief product/night/briefs/2026-12-19-17.md): an Owner or Admin resets a colleague's
// two-step sign-in from the Team page, walked in a browser on an isolated copy (its own database and port, never :4400),
// with the door and the database read underneath. A pass and a fail for each:
//   RT1  the Owner opens an active colleague who has set up two-step (otplib's code, as pipe9) → "Reset two-step" → the
//        dialog says their sessions end, they set up a new second step at the next sign-in, and to check who is asking
//        first; fail: the confirm without the tick says "Tick that you checked who they are first." and sends nothing;
//   RT2  the same step-up as the other Team changes: the first send is refused for an old sign-in ("Confirm it's you",
//        one stubbed answer, as check_pf117_staff_browser.ts) → Sign in again → the reset is sent once more and done:
//        the toast's words, the colleague's token refused at once (401), one platform.staff.two_step_reset line, one
//        transactional mail; fail: before the sign-in again nothing changed (no audit line, the token still works);
//   RT3  the colleague's next sign-in, on the sign-in page by email and password, asks to set up two-step again (the key
//        and "Finish set-up"), where before the reset it asked for a code;
//   RT4  permissions: a Case Officer sees no button (Team itself is refused to them) and the door refuses them (403); an Admin sees
//        no button on an Owner's panel and nobody on their own; the door refuses the Admin on an Owner (403);
//   RT3b a code-step attempt begun before the reset is refused after it (401 ATTEMPT_EXPIRED; break m1);
//   RT3c finishing set-up again clears the reset: the sign-in after it asks for a code only (review Nit 1);
//   RT6  three clicks in one instant send one reset (break m3);
//   RT5  axe-core WCAG 2.2 A/AA: no serious or critical violation with the dialog open at 1440 and 375; no page error.
// The check fails with the button removed (RT1 cannot find [data-reset-two-step]: run in the PR body).
// Sample firm and Sample people only. US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh trst 4733 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_team_reset_two_step_browser.ts 4733 xr_studio_trst
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh trst 4733 stop)
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { chromium, type Browser, type Page } from "playwright";
import { generate } from "otplib";
import { client, recorder } from "./runtime/api.ts";
import { LOCAL_SAMPLE_PASSWORD } from "../api/src/platform/identity/session/sign-in.ts";
import { RESET_TWO_STEP } from "../web/src/modules/platform/staff/contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4733), process.argv[3] ?? "xr_studio_trst"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n").filter((l) => l.trim() && !/^(SET|INSERT|UPDATE)\b/.test(l))[0]?.trim() ?? "";
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const local = async (actorId: string): Promise<string> => {
  const r = await api(null, "/platform/session/local", "POST", { firmKey: "sample-firm", actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.body?.detail}`); process.exit(2);
};
const now = () => Math.floor(Date.now() / 1000);
/** Waits until at least 8 seconds are left in the current 30-second step, so a code made now is still good on arrival. */
let lastStep = -1;
/** otplib's code for `key` in a 30-second step after the last one this run used (the stand-in takes each step once), with room left in it. */
const freshCode = async (key: string) => {
  while (Math.floor(now() / 30) <= lastStep || 30 - (now() % 30) < 8) await new Promise((r) => setTimeout(r, 1000));   // Flaky-reason: TOTP steps are 30 seconds: waits for the clock, not for a retry
  lastStep = Math.floor(now() / 30);
  return generate({ secret: key, epoch: now() });
};
const roomInStep = async () => { const left = 30 - (now() % 30); if (left < 8) await new Promise((r) => setTimeout(r, (left + 1) * 1000)); };   // Flaky-reason: TOTP codes live in 30-second steps: wait out the end of a step

// ------------------------------------------------------------------------------------------------ the copy: Sample people
const FA = sql("select id from platform_firm where key = 'sample-firm'");
const tag = randomUUID().slice(0, 4);
const person = (key: string, role: string) => {
  const email = `${key}-${tag}@trst.example.com`;
  const id = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), '${FA}', '${email}', 'Sample ${key} ${tag}', 'trst-${key}-${tag}', 'ACTIVE', now()) returning id`);
  rawSql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${FA}', '${id}', '${role}', 'seed:trst')`);
  return { id, email, name: `Sample ${key} ${tag}`, actor: `trst-${key}-${tag}` };
};
const X = person("colleague", "CASE_OFFICER"), Y = person("other", "CASE_OFFICER"), Z = person("thrice", "CASE_OFFICER");
const idOf = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${FA}'`);
const OWNER = idOf("user-R"), ADMIN = idOf("user-F"), OFFICER = idOf("user-O");
const audits = (id: string) => Number(sql(`select count(*) from audit_event where action = 'platform.staff.two_step_reset' and entity_key = '${id}'`));
const mails = (id: string, since: string) => Number(sql(`select count(*) from msg_outbox where subject_kind = 'STAFF' and subject_id = '${id}' and class = 'TRANSACTIONAL' and created_at >= '${since}'`));
ok("setup: the Sample firm, its Owner, Admin and Case Officer, and two new Sample colleagues", !!FA && !!OWNER && !!ADMIN && !!OFFICER && !!X.id && !!Y.id, { FA, OWNER, ADMIN, OFFICER });

// The colleague sets up two-step through the real doors (otplib's code from the key shown), so the reset has something to reset.
const setUp = await api(null, "/platform/session/sign-in", "POST", { email: X.email, password: LOCAL_SAMPLE_PASSWORD });
await roomInStep();
const first = await api(null, "/platform/session/sign-in/code", "POST", { attempt: setUp.body?.attempt, code: await freshCode(setUp.body?.key) });
const xToken = first.body?.token as string | undefined;
const before = await api(null, "/platform/session/sign-in", "POST", { email: X.email, password: LOCAL_SAMPLE_PASSWORD });
ok("setup: the colleague set up two-step (otplib's code signs in) and their next sign-in asks for a code only",
  setUp.body?.step === "set-up" && typeof xToken === "string" && before.body?.step === "code", { setUp: setUp.body?.step, first: first.status, before: before.body?.step });

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string | null, width = 1440): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  if (token) await ctx.addInitScript((tk) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tk, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
/** Opens a person's panel on the Team page and waits for its Access section. */
const panel = async (p: Page, id: string) => { await p.goto(`${BASE}/platform/team?person=${id}`); await p.locator("[data-person-access], [data-team-refused]").first().waitFor({ timeout: 60_000 })
  .catch(async (e) => { throw new Error(`the panel of ${id} did not show at ${p.url()}: ${(await p.locator("main").innerText().catch(() => "")).slice(0, 300)} (${String(e).slice(0, 80)})`); }); };
const toast = (p: Page, text: string) => p.locator("[data-toaster]", { hasText: text }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
const axe = async (p: Page, where: string) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze())
  .violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${where}: ${v.id} ${v.nodes[0]?.target?.join(" ")}`);
const stepUpOnce = async (p: Page, path: RegExp) => {
  let used = false;
  await p.route(path, async (r) => {
    if (used || r.request().method() === "GET") return r.continue();
    used = true;
    await r.fulfill({ status: 401, contentType: "application/problem+json", body: JSON.stringify({ status: 401, title: "Confirm it's you", detail: "This change needs a fresh sign-in: sign in again to continue.", code: "STEP_UP_REQUIRED" }) });
  });
};

try {
  const tOwner = await local("user-R");
  // RT1: the button and the dialog's words; the tick first
  const p = await tab(tOwner); await panel(p, X.id);
  await p.locator("[data-reset-two-step]").click({ timeout: 15_000 });
  const dialog = p.getByRole("dialog");
  await dialog.waitFor();
  const said = await dialog.innerText();
  const sent: string[] = []; p.on("request", (r) => { if (r.method() === "POST" && /reset-two-step$/.test(r.url())) sent.push(r.url()); });
  await p.locator("[data-act-confirm]").click(); await p.locator("[data-act-error]").waitFor();   // the refusal shows in the same handler that would send: no request can follow it
  const untick = { error: await p.locator("[data-act-error]").textContent().catch(() => null), sent: sent.length, audits: audits(X.id) };
  ok("RT1 (R1.5): the Owner opens an active colleague → \"Reset two-step\" → the dialog says their sessions end, they set up again at the next sign-in, and to check who is asking first; fail: the confirm without the tick says so and sends nothing",
    said.includes(RESET_TWO_STEP.title(X.name)) && said.includes(RESET_TWO_STEP.words(X.name)) && said.includes(RESET_TWO_STEP.verified)
      && untick.error === RESET_TWO_STEP.tickFirst && untick.sent === 0 && untick.audits === 0, { said, untick });
  const shot1440 = await axe(p, "the reset dialog at 1440");

  // RT2: step-up first, then done
  await stepUpOnce(p, /\/api\/platform\/staff\/[^/]+\/reset-two-step$/);
  await p.locator("[data-act-verified]").check();
  const since = sql("select now()");
  await p.locator("[data-act-confirm]").click();
  await p.locator("[data-sign-in-again]").waitFor({ timeout: 15_000 });
  const stepWords = await p.getByRole("dialog").innerText();
  const meanwhile = { audits: audits(X.id), token: (await api(xToken!, "/platform/me")).status };
  await p.locator("[data-sign-in-again]").click();
  const done = await toast(p, RESET_TWO_STEP.done(X.name));
  const after = { audits: audits(X.id), token: (await api(xToken!, "/platform/me")).status };
  let mailed = 0; for (let i = 0; i < 20 && !(mailed = mails(X.id, since)); i++) await new Promise((r) => setTimeout(r, 500));   // Flaky-reason: a bounded poll for a condition (the notice row is written after the answer), stops as soon as it is there
  ok("RT2 (R1.5, the same step-up as the other Team changes): the first send is refused for an old sign-in → \"Confirm it's you\" names the reset → Sign in again → done: the toast, the colleague's token refused at once, one audit line, one mail; fail: before the sign-in again nothing changed",
    /Confirm it's you/.test(stepWords) && stepWords.includes(RESET_TWO_STEP.need) && meanwhile.audits === 0 && meanwhile.token === 200
      && done && after.audits === 1 && after.token === 401 && mailed === 1, { stepWords: stepWords.slice(0, 300), meanwhile, done, after, mailed });

  // RT3: the colleague's next sign-in, on the sign-in page, asks to set up two-step again
  const s = await tab(null); await s.goto(`${BASE}/platform`);
  await s.locator("[data-password-sign-in][data-step=password] input").first().fill(X.email);
  await s.locator("[data-password-field]").fill(LOCAL_SAMPLE_PASSWORD);
  await s.locator("[data-password-sign-in][data-step=password] button[type=submit]").click();
  const step = await s.locator("[data-password-sign-in][data-step=set-up], [data-password-sign-in][data-step=code], [data-sign-in-error]").first().waitFor({ timeout: 20_000 })
    .then(async () => s.locator("[data-password-sign-in]").first().getAttribute("data-step"), () => null);
  const setUpShown = { step, key: await s.locator("[data-set-up-key]").count(), finish: await s.getByRole("button", { name: "Finish set-up" }).count() };
  ok("RT3 (R1.5): the colleague's next sign-in on the sign-in page asks to set up two-step again (the key and Finish set-up); before the reset it asked for a code only",
    before.body?.step === "code" && setUpShown.step === "set-up" && setUpShown.key === 1 && setUpShown.finish === 1, setUpShown);
  // RT3b (break m1): the code-step attempt begun before the reset (`before`) ends with it, old key or not
  const late = await api(null, "/platform/session/sign-in/code", "POST", { attempt: before.body?.attempt, code: await freshCode(setUp.body?.key) });
  ok("RT3b (break m1): a sign-in begun before the reset cannot finish after it with the old authenticator (401 ATTEMPT_EXPIRED, no token)", late.status === 401 && late.body?.code === "ATTEMPT_EXPIRED" && !late.body?.token, late);
  // RT3c (review Nit 1): finishing set-up again clears the reset: the sign-in after it asks for a code only
  const again = await api(null, "/platform/session/sign-in", "POST", { email: X.email, password: LOCAL_SAMPLE_PASSWORD });
  const done2 = await api(null, "/platform/session/sign-in/code", "POST", { attempt: again.body?.attempt, code: await freshCode(again.body?.key) });
  const next = await api(null, "/platform/session/sign-in", "POST", { email: X.email, password: LOCAL_SAMPLE_PASSWORD });
  ok("RT3c (R1.5): finishing set-up again signs in, and the sign-in after it asks for a code only (the reset is cleared, never set-up forever)",
    again.body?.step === "set-up" && typeof done2.body?.token === "string" && next.body?.step === "code", { again: again.body?.step, done2: done2.status, next: next.body?.step });

  // RT4: permissions
  const tOfficer = await local("user-O"), tAdmin = await local("user-F");
  const o = await tab(tOfficer); await panel(o, Y.id);
  const officer = { refused: await o.locator("[data-team-refused]").count(), button: await o.locator("[data-reset-two-step]").count(), door: (await api(tOfficer, `/platform/staff/${Y.id}/reset-two-step`, "POST", {})).status };
  const a = await tab(tAdmin); await panel(a, OWNER);
  const adminOnOwner = { button: await a.locator("[data-reset-two-step]").count(), door: (await api(tAdmin, `/platform/staff/${OWNER}/reset-two-step`, "POST", {})).status };
  await panel(a, ADMIN); const adminOwn = await a.locator("[data-reset-two-step]").count();
  await panel(a, Y.id); const adminOnOfficer = await a.locator("[data-reset-two-step]").count();
  ok("RT4 (R1.5): a Case Officer sees no \"Reset two-step\" (Team is refused to them) and the door refuses them (403); an Admin sees none on an Owner (403 at the door) or on their own panel, and sees it on a Case Officer's; Y's audit stays empty",
    officer.refused >= 1 && officer.button === 0 && officer.door === 403 && adminOnOwner.button === 0 && adminOnOwner.door === 403 && adminOwn === 0 && adminOnOfficer === 1 && audits(Y.id) === 0 && audits(OWNER) === 0,
    { officer, adminOnOwner, adminOwn, adminOnOfficer });

  // RT5: axe at 375 too
  // RT2's Sign in again ended the first Owner session (one session at a time): a fresh one.
  const m = await tab(await local("user-R"), 375); await panel(m, Y.id); await m.locator("[data-reset-two-step]").click(); await m.getByRole("dialog").waitFor();
  const v = [...shot1440, ...await axe(m, "the reset dialog at 375")];
  ok("RT5 (WCAG 2.2): axe-core finds no serious or critical violation with the dialog open at 1440 and 375; no page error", v.length === 0 && errs.length === 0, { v, errs });

  // RT6 (break m3): three clicks in the same instant send one reset (one audit line), not three
  const q = await tab(await local("user-R")); await panel(q, Z.id); await q.locator("[data-reset-two-step]").click(); await q.getByRole("dialog").waitFor();
  await q.locator("[data-act-verified]").check();
  const posts: string[] = []; q.on("request", (r) => { if (r.method() === "POST" && /reset-two-step$/.test(r.url())) posts.push(r.url()); });
  await q.evaluate(() => { const b = document.querySelector<HTMLButtonElement>("[data-act-confirm]")!; b.click(); b.click(); b.click(); });
  const thrice = await toast(q, RESET_TWO_STEP.done(Z.name));
  ok("RT6 (break m3): three clicks in one instant send one reset: one request, one audit line", thrice && posts.length === 1 && audits(Z.id) === 1, { thrice, posts: posts.length, audits: audits(Z.id) });
} catch (e) {
  ok(`the walk ran to the end (${String(e).slice(0, 300)})`, false);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);   // summary() is the number of failures
