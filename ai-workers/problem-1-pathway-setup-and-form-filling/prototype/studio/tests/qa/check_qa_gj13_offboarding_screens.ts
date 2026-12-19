// qa golden journey GJ13 "Staff off-boarding", walked by SCREENS only (P-1100; row GJ-RESCORE-SCREENS, R1.80, 19 Dec):
// the Sample firm's Owner, the leaver's own browser and the colleague's, and a second firm's Owner, on an isolated copy
// (never :4400), live AI off, US$0. No raw SQL write, no triggers-off SQL and no direct API write anywhere in this file,
// its set-up included: every person, task, lead and case below is made by clicks. Reading back by SELECT is the only
// database use. Demo identities (the Sample firm's Owner, sample-solo's Owner, the Content side's Configuration author)
// are the starting point. Things are found by data-* hooks, roles and labels, never by position.
// Set-up, by screens (the journey's preconditions: "the leaver and the colleague are staff", "the leaver has open work"):
//   U0 a released Visitor visa: when the copy has none, Content (signed out, acting as Configuration author) › Demo ›
//      Load the configured checkpoint (ExpatReady's side; a firm cannot release a program, so this is its precondition);
//   U1 the Owner signs in on the sign-in card;
//   U2 three free seats: the Sample plan is full (4 of 4) and a local copy cannot change plan (no Stripe key), so the Owner
//      deactivates three demo people who are not in this walk (Team › person › Deactivate, with a reason; the demo work
//      one of them holds on the checkpoint's cases goes to the dialog's own suggestion, before the leaver exists);
//   U3 Team › Invite people: the leaver and the colleague (Case Manager each) and a Billing and finance person, with
//      names; each accepts from the local inbox in their own browser, as tests/journeys/j_5.ts W1 does;
//   U4 the leaver's lead: Leads › Add lead, then the lead's Assign → the leaver;
//   U5 the leaver's two tasks: the lead's Tasks › Add task, "Who has it" → the leaver, twice;
//   U6 the case: Cases › Open a case (the released Visitor visa), then the case's Case team › Assign a case officer:
//      the leaver, then the colleague.
// The journey (the step names of qa/reports/2026-12-19-qa-gj-rescore-a-1219.md § GJ13):
//   o1 (S1) Team › the leaver › Deactivate: the dialog lists their open work (tasks 2, leads 1, cases 1) and pre-selects
//      a colleague on their case, with why; the leaver and a person who cannot take it all are not offered;
//   o2 (S2) "Hand over and deactivate" with no reason is refused in words in the dialog; nothing changes underneath;
//   o3 (S3) with a reason, a DOUBLE click: the toast names what moved; underneath the leaver is DEACTIVATED once (one audit
//      line); tasks, the lead and the case officer slot are the colleague's;
//   o4 (S4, S7 leaver side) the leaver's own open tab: their next click (Cases) is refused in plain words and no runtime
//      read answers 200 (the responses the browser itself got; no probe is sent);
//   o5 (S6) the colleague's browser: My tasks lists both handed tasks, and the case opens;
//   o6 (S7) never given work again: Team › Inactive lists the leaver; deactivating the colleague (Cancel) does not offer
//      the leaver;
//   o7 the Team page with the leaver's panel: no sideways scroll at 1024 and 1440 px, axe 0 serious;
//   o8 the walk ends at the next capability's first step (R1.5 staff, a replacement): "Invite people" opens its panel;
//   o9 (S7 between firms) a second firm's signed-in Owner opens the first firm's case address: refused in words, nothing
//      of the case shows, and every case read their browser made answered other than 200.
// Needs staging, not claimed here: S5 (signing in again with password and authenticator is refused). API refusal probes
// (the leaver's token on /api/platform/me answering 401; another firm's token on the case routes) are outside this
// journey's evidence: tests/journeys/j_5.ts DW1, tests/journeys/j_3.ts W3.
// Run from prototype/ (the configured checkpoint load takes about 2 minutes on a fresh copy):
//   zsh studio/tools/isolated.sh qa_gj13 4475 start --ttl 30 PLATFORM_IDENTITY=local AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa_gj13 4475 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_gj13_offboarding_screens.ts qa_gj13 4475
// BREAK=<step> (u3, u5, u6, o1, o3, o5, o9) makes that step group check the wrong thing on purpose, to show it can fail.
import "reflect-metadata";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { chromium, type Browser, type Page, type Response } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import shell from "../lib/shell.cjs";   // the shell's moving parts, read in one place
const { staffMenuLink } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME, PORT] = [process.argv[2] ?? "qa_gj13", Number(process.argv[3] ?? 4475)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.QA_SHOTS ?? "/tmp";
const BREAK = process.env.BREAK ?? "";
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
/** Read back only: one SELECT, first value. */
const sql = (q: string) => { if (!/^\s*select\b/i.test(q)) throw new Error("this check reads by SELECT only"); return (rawSql(q) ?? "").split("\n")[0]?.trim() ?? ""; };
const lit = (s: string) => s.replace(/'/g, "''");

const tag = randomUUID().slice(0, 4);
const FIRM_A = { key: "sample-firm", owner: sql("select email from platform_staff where actor_id = 'user-R'") };
const FIRM_B = { key: "sample-solo", owner: sql("select email from platform_staff where actor_id = 'user-S'") };
// Three demo people not in this walk, deactivated by the Owner to free the three seats the invites need (U2).
const FREE = ["user-O", "user-T", "user-F"].map((a) => ({ email: sql(`select email from platform_staff where actor_id = '${a}'`) }));
const L = { name: `Sample Leaver ${tag}`, email: `gj13-leaver-${tag}@sample-firm.example.com`, id: "" };
const C = { name: `Sample Colleague ${tag}`, email: `gj13-colleague-${tag}@sample-firm.example.com`, id: "" };
// Someone active who may not take the leaver's work: invited with Billing and finance only.
const BF = { name: `Sample Billing ${tag}`, email: `gj13-billing-${tag}@sample-firm.example.com`, id: "" };
const LEAD = { first: `Gjlead${tag}`, last: "Sample", email: `gj13-lead-${tag}@example.com`, id: "" };
const TASKS = [`GJ13 leaver task 1 ${tag}`, `GJ13 leaver task 2 ${tag}`];
const REF = `QA-GJ13-${tag}`, PRINCIPAL = `Sample Client GJ13 ${tag}`;
const staffId = (email: string) => sql(`select coalesce((select id::text from platform_staff where email = '${lit(email)}'), '')`);
const statusOf = (id: string) => sql(`select coalesce((select status::text from platform_staff where id = '${id}'), '')`);
const until = async (f: () => boolean, ms = 20_000) => { const end = Date.now() + ms; while (Date.now() < end) { if (f()) return true; await new Promise((r) => setTimeout(r, 200)); } return f(); };

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 200 : 0 }));
const errs: string[] = [];
const fresh = async (width = 1440): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const settle = async (p: Page) => { await p.waitForLoadState("networkidle").catch(() => undefined); await p.waitForTimeout(500); };
const body = async (p: Page) => (await p.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ");
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `qa-gj13-${name}.png`), fullPage: true }).catch(() => undefined);
/** The sign-in card, by keyboard: firm key, work email, Enter (j_5's signInOnCard). */
const signInOnCard = async (p: Page, firmKey: string, email: string) => {
  await p.goto(`${BASE}/account`);
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 30_000 });
  await p.getByLabel("Firm key").fill(firmKey); await p.getByLabel("Work email").fill(email); await p.keyboard.press("Enter");
  await p.locator("[data-staff-name]").waitFor({ timeout: 30_000 });
};
const openPerson = async (p: Page, email: string, view = "") => {
  await p.goto(`${BASE}/platform/team${view}`); await p.locator("[data-seat-line]").waitFor({ timeout: 30_000 });
  await p.locator(`[data-team-row="${email}"] button`).first().click(); await settle(p);
};
/** Team › person › Deactivate with a reason; their work (if any) goes to the dialog's own choice. */
const deactivate = async (p: Page, email: string, reason: string) => {
  await openPerson(p, email);
  await p.locator("[data-deactivate]").click();
  await p.locator("[data-act-reason]").waitFor({ timeout: 30_000 });
  await p.locator("[data-act-reason]").fill(reason);
  const go = p.locator("[data-handover-confirm], [data-act-confirm]").first();
  await go.click();
  const id = staffId(email);
  return until(() => statusOf(id) === "DEACTIVATED");
};
const runtimeWatch = (p: Page, filter: (path: string) => boolean) => {
  const seen: { path: string; status: number }[] = [];
  p.on("response", (r: Response) => { const u = new URL(r.url()); if (filter(u.pathname)) seen.push({ path: `${r.request().method()} ${u.pathname.replace(/[0-9a-f-]{36}/g, ":id")}`, status: r.status() }); });
  return seen;
};

let caseId = "";
try {
  // ---------------------------------------------------------------- U0 a released Visitor visa (ExpatReady's side)
  const released = () => sql("select count(*) from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id)") !== "0";
  if (!released()) {
    const pa = await fresh();
    await pa.goto(`${BASE}/content`); await settle(pa);
    await pa.getByRole("button", { name: /^Demo/ }).click();
    await pa.getByRole("menuitem", { name: /Load the configured checkpoint/ }).click();
    await pa.getByRole("dialog").getByRole("button", { name: "Load the configured checkpoint" }).click();
    await pa.getByRole("dialog", { name: "Configured checkpoint loaded" }).waitFor({ timeout: 600_000 });
    await pa.context().close();
  }
  ok("U0 set-up: a released Visitor visa (Content › Demo › Load the configured checkpoint, by clicks, when the copy had none)", released());

  // ---------------------------------------------------------------- U1, U2 the Owner signs in; three seats freed
  const p = await fresh();
  await signInOnCard(p, FIRM_A.key, FIRM_A.owner);
  const freed = [];
  for (const f of FREE) freed.push(await deactivate(p, f.email, "Frees a seat for the GJ13 walk (Sample)"));
  ok("U1-U2 set-up: the Owner signs in on the card; Team › Deactivate frees three seats (three demo people not in this walk; any demo work goes to the dialog's suggestion)", freed.every(Boolean), { freed });

  // ---------------------------------------------------------------- U3 invite the leaver and the colleague; each accepts
  await p.goto(`${BASE}/platform/team`); await p.locator("[data-seat-line]").waitFor({ timeout: 30_000 });
  await p.locator("[data-invite-open]").click();
  await p.locator("[data-add-row]").click(); await p.locator("[data-add-row]").click();
  for (const [i, [who, role]] of ([[L, "CASE_MANAGER"], [C, "CASE_MANAGER"], [BF, "BILLING_FINANCE"]] as const).entries()) {
    const row = p.locator(`[data-invite-row="${i + 1}"]`);
    await p.getByLabel(`Email, person ${i + 1}`).fill(who.email);
    await row.locator("[data-invite-name]").fill(who.name);
    for (const box of await row.locator("[data-role]:checked").all()) await box.uncheck();
    await row.locator(`[data-role="${role}"]`).check();
  }
  await p.locator("[data-send-invites]").click();
  const inbox = async (address: string) => {
    for (let i = 0; i < 150; i++) {
      const r = await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`);   // the local inbox, read
      const mails = r.status === 200 ? ((await r.json()) as { messages: { body: string }[] }).messages : [];
      const link = /\/invitation#t=[A-Za-z0-9_-]{43}/.exec(mails.map((m) => m.body).join("\n"))?.[0];
      if (link) return link;
      await new Promise((res) => setTimeout(res, 200));
    }
    return "";
  };
  const accept = async (who: typeof L) => {
    const link = await inbox(who.email); if (!link) return { page: null as Page | null, link };
    const b = await fresh(); await b.goto(`${BASE}${link}`);
    await b.locator("[data-accept-continue]").click();
    await b.waitForURL(/\/home$/, { timeout: 30_000 }); await b.locator("[data-staff-name]").waitFor({ timeout: 30_000 });
    return { page: b, link };
  };
  const aL = await accept(L), aC = await accept(C), aB = await accept(BF);
  for (const who of [L, C, BF]) who.id = staffId(who.email);
  const joined = { leaver: !!aL.page && statusOf(L.id) === "ACTIVE", colleague: !!aC.page && statusOf(C.id) === "ACTIVE", billing: !!aB.page && statusOf(BF.id) === "ACTIVE",
    roles: sql(`select string_agg(g.role::text || ':' || s.email, ',' order by s.email) from platform_role_grant g join platform_staff s on s.id = g.staff_id where s.id in ('${L.id || randomUUID()}', '${C.id || randomUUID()}', '${BF.id || randomUUID()}') and g.ended_at is null`) };
  ok("U3 set-up: Team › Invite people (three rows with names: the leaver and the colleague Case Manager, a Billing and finance person) → each opens the email's link from the local inbox in their own browser → Accept → signed in",
    joined.leaver && joined.colleague && joined.billing && joined.roles === (BREAK === "u3" ? "OWNER" : [`BILLING_FINANCE:${BF.email}`, `CASE_MANAGER:${C.email}`, `CASE_MANAGER:${L.email}`].sort().join(",")), joined);
  await aB.page?.context().close();
  if (!aL.page || !aC.page) throw new Error("STOP: the invitees could not join, nothing below can run");
  const pl = aL.page, pc = aC.page;
  await shot(pl, "u3-leaver-joined");

  // ---------------------------------------------------------------- U4 the leaver's lead: Add lead, then Assign
  await p.goto(`${BASE}/front-office/leads`);
  await p.locator("[data-add-lead-open]").click({ timeout: 30_000 });
  await p.getByLabel("First name").fill(LEAD.first); await p.getByLabel("Last name (optional)").fill(LEAD.last);
  await p.getByLabel("Email").fill(LEAD.email);
  const src = p.getByLabel("Source"); await src.fill("Referral"); await src.press("Tab").catch(() => undefined);
  await p.getByRole("button", { name: "Save lead" }).click();
  const leadOf = () => sql(`select coalesce((select l.id::text from fo_lead l join fo_person x on x.id = l.person_id where x.email = '${lit(LEAD.email)}'), '')`);
  await until(() => !!leadOf()); LEAD.id = leadOf();
  await p.goto(`${BASE}/front-office/leads/${LEAD.id}`); await settle(p);
  await p.locator("[data-assign-open]").click();
  await p.locator("[data-assign-choices]").getByLabel(L.name).check();
  await p.getByRole("dialog", { name: /^(Assign|Reassign) lead$/ }).getByRole("button", { name: /^(Assign|Reassign)$/ }).click();
  await until(() => sql(`select coalesce(owner_staff_id::text, '') from fo_lead where id = '${LEAD.id}'`) === L.id);
  ok("U4 set-up: Leads › Add lead, then the lead's Assign → the leaver; underneath the lead is the leaver's",
    !!LEAD.id && sql(`select coalesce(owner_staff_id::text, '') from fo_lead where id = '${LEAD.id}'`) === L.id, { lead: LEAD.id });

  // ---------------------------------------------------------------- U5 two tasks for the leaver, by Add task
  for (const title of TASKS) {
    await p.locator("[data-record-task-add]").click(); await p.locator("[data-add-task]").waitFor();
    await p.locator("[data-add-task-title]").fill(title);
    await p.locator("[data-add-task-to]").selectOption({ label: L.name });
    await p.locator("[data-add-task-save]").click(); await p.locator("[data-add-task]").waitFor({ state: "detached", timeout: 15_000 });
  }
  const taskIds = () => sql(`select coalesce(string_agg(id::text, ',' order by title), '') from plat_task where title in ('${TASKS.map(lit).join("','")}')`);
  await until(() => taskIds().split(",").filter(Boolean).length === 2);
  const lTasks = taskIds().split(",").filter(Boolean);
  const tasksOwner = () => sql(`select coalesce(string_agg(distinct coalesce(assignee_staff_id::text, 'none'), ','), '') from plat_task where title in ('${TASKS.map(lit).join("','")}')`);
  ok("U5 set-up: the lead's Tasks › Add task, \"Who has it\" → the leaver, twice; underneath both tasks are the leaver's and open",
    lTasks.length === 2 && tasksOwner() === (BREAK === "u5" ? C.id : L.id), { lTasks, owner: tasksOwner() });

  // ---------------------------------------------------------------- U6 the case: Open a case, then Case team
  await p.goto(`${BASE}/cases`); await settle(p);
  await p.getByRole("button", { name: "Open a case" }).first().click();
  const panel = p.locator("[data-open-case-panel]"); await panel.waitFor({ timeout: 30_000 });
  const program = panel.locator('[data-open-case-group="program"]').getByLabel("Program");
  await program.locator("option", { hasText: /Visitor visa/ }).first().waitFor({ state: "attached", timeout: 30_000 }).catch(() => undefined);
  const vvOption = (await program.locator("option").allTextContents()).find((t) => /Visitor visa/.test(t));
  if (vvOption) await program.selectOption({ label: vvOption });
  await panel.getByLabel("Principal applicant's name").fill(PRINCIPAL);
  await panel.getByLabel(/Your reference/).fill(REF);
  await shot(p, "u6-open-case");
  await p.locator("[data-open-case-submit]").click();
  const caseOf = () => sql(`select coalesce((select id::text from runtime_case where reference = '${lit(REF)}'), '')`);
  await until(() => !!caseOf(), 30_000); caseId = caseOf();
  await p.goto(`${BASE}/cases/${caseId}`); await settle(p); await shot(p, "u6-case");
  // The case page may show its sections as tabs (#7732): the Case team button is opened from where it is visible.
  const teamOpen = p.locator("[data-case-team-open]");
  // It sits in the case's Details fold-out ("IDs, client, team, …"), or under a tab once the page has tabs.
  if (!(await teamOpen.isVisible().catch(() => false))) { const fold = p.locator('[data-case-details="closed"] summary'); if (await fold.count()) await fold.first().click(); }
  for (const name of [/team/i, /details/i]) {
    if (await teamOpen.isVisible().catch(() => false)) break;
    const tab = p.getByRole("tab", { name }); if (await tab.count() === 1) await tab.click();
  }
  await teamOpen.click();
  const dlg = p.getByRole("dialog", { name: "Case team" }); await dlg.waitFor({ timeout: 30_000 });
  const slots = (who: typeof L) => sql(`select count(*) from case_team_member m join platform_staff s on m.user_id in (coalesce(s.actor_id, ''), s.id::text, 'staff:' || s.id::text) where m.case_id = '${caseId}' and m.ended_at is null and s.id = '${who.id}'`);
  for (const who of [L, C]) {
    await dlg.getByLabel("Assign a case officer").waitFor({ timeout: 30_000 });
    await dlg.getByLabel("Assign a case officer").selectOption({ label: who.name });
    await dlg.getByRole("button", { name: "Assign" }).click();
    await until(() => slots(who) === "1");
  }
  await shot(p, "u6-case-team");
  await p.keyboard.press("Escape"); await dlg.waitFor({ state: "detached", timeout: 15_000 });
  const onCombo = sql(`select coalesce((select c.combination_key from runtime_case k join combination c on c.id = k.combination_id where k.id = '${caseId || randomUUID()}'), '')`);
  ok("U6 set-up: Cases › Open a case on the released Visitor visa, then the case's Case team › Assign a case officer: the leaver, then the colleague; underneath one open slot each",
    !!vvOption && !!caseId && onCombo === "vv.single" && slots(L) === "1" && slots(C) === (BREAK === "u6" ? "2" : "1"), { vvOption, onCombo, caseId, leaver: slots(L), colleague: slots(C) });

  // The leaver is at work: their own tab on My tasks.
  await pl.goto(`${BASE}/tasks`); await settle(pl);
  const w0 = await body(pl);
  const leaverSees = TASKS.every((t) => w0.includes(t));

  // ---------------------------------------------------------------- o1 the Owner opens the leaver and Deactivate
  await openPerson(p, L.email);
  await p.locator("[data-deactivate]").click();
  await p.locator("[data-handover-count]").waitFor({ timeout: 30_000 });
  const kinds = await p.locator("[data-handover-kind]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-handover-kind")}:${e.getAttribute("data-count")}`));
  const offered = await p.locator("[data-handover-to] option").allTextContents();
  const chosen = await p.locator("[data-handover-to]").inputValue();
  const hint = await p.getByText("Suggested:").first().textContent().catch(() => null);
  const chosenOnCase = sql(`select count(*) from case_team_member m join platform_staff s on m.user_id in (coalesce(s.actor_id, ''), s.id::text, 'staff:' || s.id::text) where m.case_id = '${caseId}' and m.ended_at is null and s.id = '${chosen || randomUUID()}'`) !== "0";   // the Owner may hold two slots (representative and officer)
  await shot(p, "o1-dialog");
  ok("o1 (S1) pass: Team › the leaver › Deactivate lists their open work (tasks 2, leads 1, cases 1), a colleague on their case pre-selected with why; fail: the leaver and a person who may not take it all (the Billing and finance person) are not offered",
    leaverSees && ["tasks:2", "leads:1", "cases:1"].every((k) => kinds.includes(k)) && chosenOnCase && chosen !== L.id && !!hint && offered.includes(C.name) && !offered.includes(L.name)
      && !offered.includes(BREAK === "o1" ? C.name : BF.name),
    { leaverSees, kinds, chosenOnCase, hint, offered });
  await p.locator("[data-handover-to]").selectOption(C.id);

  // ---------------------------------------------------------------- o2 no reason
  await p.locator("[data-handover-confirm]").click(); await settle(p);
  const e2 = (await p.locator("[data-act-error]").textContent({ timeout: 10_000 }).catch(() => "")) ?? "";
  await shot(p, "o2-no-reason");
  ok("o2 (S2) fail: \"Hand over and deactivate\" with no reason is refused in words in the dialog; the leaver stays active and keeps the tasks",
    e2.length > 5 && /reason/i.test(e2) && statusOf(L.id) === "ACTIVE" && tasksOwner() === L.id, { e2, status: statusOf(L.id) });

  // ---------------------------------------------------------------- o3 reason, then a double click
  await p.locator("[data-act-reason]").fill("Leaving the firm (Sample, qa GJ13)");
  await p.locator("[data-handover-confirm]").dblclick();
  const toast = await p.locator("[data-toaster]", { hasText: `${L.name} is deactivated.` }).first().textContent({ timeout: 20_000 }).catch(() => null);
  await settle(p); await shot(p, "o3-done");
  const under = {
    status: statusOf(L.id),
    deactLines: sql(`select count(*) from audit_event where action = 'platform.staff.deactivated' and entity_key = '${L.id}'`),
    tasks: tasksOwner(),
    lead: sql(`select coalesce(owner_staff_id::text, 'none') from fo_lead where id = '${LEAD.id}'`),
    leaverSlots: slots(L), colleagueSlots: slots(C),
  };
  ok("o3 (S3) pass: a double click on \"Hand over and deactivate\" → the toast names what moved to the colleague; DEACTIVATED with ONE audit line; tasks and the lead are the colleague's; nothing is left with the leaver on the case and the colleague keeps exactly one slot (no second one added)",
    !!toast && toast.includes(`moved to ${C.name}`) && under.status === "DEACTIVATED" && under.deactLines === (BREAK === "o3" ? "2" : "1") && under.tasks === C.id && under.lead === C.id
      && under.leaverSlots === "0" && under.colleagueSlots === "1",
    { toast, ...under, tasks: under.tasks === C.id, lead: under.lead === C.id });

  // ---------------------------------------------------------------- o4 the leaver's next click
  const sent = runtimeWatch(pl, (path) => path.startsWith("/api/"));
  await staffMenuLink(pl, "/cases").click(); await settle(pl); await pl.waitForTimeout(1500);
  const w4 = await body(pl);
  const runtime = sent.filter((s) => s.path.includes("/api/runtime/"));
  await shot(pl, "o4-leaver-refused");
  ok("o4 (S4) fail: the leaver's next click (Cases) is refused in plain words, and no runtime read their browser made answered 200 (401 among them)",
    runtime.length > 0 && runtime.every((s) => s.status !== 200) && runtime.some((s) => s.status === 401) && /sign-in is no longer valid/i.test(w4),
    { runtime: runtime.slice(0, 6), words: w4.slice(0, 200) });

  // ---------------------------------------------------------------- o5 the colleague
  await pc.goto(`${BASE}/tasks`); await settle(pc);
  const w5 = await body(pc);
  const caseCalls = runtimeWatch(pc, (path) => path.startsWith(`/api/runtime/cases/${caseId}`));
  await pc.goto(`${BASE}/cases/${caseId}`); await settle(pc); await pc.waitForTimeout(1000);
  const w5c = await body(pc);
  const opened = !/could not be opened|can.t find that case|page not found/i.test(w5c) && w5c.includes(BREAK === "o5" ? `${PRINCIPAL} (not)` : PRINCIPAL);
  await shot(pc, "o5-colleague");
  ok("o5 (S6) pass: the colleague's My tasks lists both handed tasks, and the leaver's case opens for them (its principal shows; every case call 200)",
    TASKS.every((t) => w5.includes(t)) && caseCalls.length > 0 && caseCalls.every((c) => c.status === 200) && opened, { opened, t: TASKS.map((t) => w5.includes(t)), caseCalls: caseCalls.slice(0, 6) });

  // ---------------------------------------------------------------- o6 never given work again
  await p.goto(`${BASE}/platform/team`); await settle(p);
  const inactiveChip = p.getByRole("button", { name: /^Inactive/ }).or(p.getByRole("tab", { name: /^Inactive/ })).or(p.getByRole("link", { name: /^Inactive/ })).first();
  await inactiveChip.click().catch(() => undefined); await settle(p);
  const w6 = await body(p);
  await shot(p, "o6-inactive");
  await openPerson(p, C.email);
  await p.locator("[data-deactivate]").click();
  await p.locator("[data-handover-count]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  const offered6 = await p.locator("[data-handover-to] option").allTextContents();
  await p.getByRole("button", { name: "Cancel" }).click(); await settle(p);
  ok("o6 (S7) fail: Team › Inactive lists the leaver; deactivating the colleague (who now holds the work) offers someone but never the leaver; the colleague stays active after Cancel",
    w6.includes(L.name) && offered6.length >= 1 && !offered6.includes(L.name) && statusOf(C.id) === "ACTIVE", { inInactive: w6.includes(L.name), offered6, colleague: statusOf(C.id) });

  // ---------------------------------------------------------------- o7 sizes and access
  for (const width of [1024, 1440]) {
    await p.setViewportSize({ width, height: 900 });   // the Owner's own tab, made narrower and wider
    await openPerson(p, L.email, "?view=inactive");
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const serious = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ${v.nodes[0]?.target?.join(" ")}`);
    await shot(p, `o7-${width}`);
    ok(`o7 pass: the Team page with the leaver's panel at ${width} px, no sideways scroll, axe 0 serious`, wide <= 1 && serious.length === 0, { wide, serious });
  }

  // ---------------------------------------------------------------- o8 the next capability's first step
  await p.goto(`${BASE}/platform/team`); await settle(p);
  await p.locator("[data-invite-open]").click(); await settle(p);
  const invite = (await p.getByLabel(/email/i).count()) > 0;
  await shot(p, "o8-invite");
  ok("o8 pass: the walk ends at R1.5's first step: \"Invite people\" opens its panel with an email field", invite);

  // ---------------------------------------------------------------- o9 between firms
  const pb = await fresh();
  await signInOnCard(pb, FIRM_B.key, FIRM_B.owner);
  const bCalls = runtimeWatch(pb, (path) => path.startsWith(`/api/runtime/cases/${caseId}`));
  await pb.goto(`${BASE}/cases/${caseId}`); await settle(pb); await pb.waitForTimeout(1500);
  const w9 = await body(pb);
  const leaked = [PRINCIPAL, REF, L.name, C.name].filter((s) => w9.includes(s));
  const notFound9 = await pb.locator("[data-not-found]").isVisible().catch(() => false);
  const nfWords = notFound9 ? (await pb.locator("[data-not-found]").innerText()).replace(/\s+/g, " ") : w9.slice(0, 300);
  await shot(pb, "o9-other-firm");
  ok("o9 (S7 between firms) fail: sample-solo's Owner, signed in on the card, opens the Sample firm's case address: the not-found page, nothing of the case shows, every case read their browser made answered other than 200",
    leaked.length === (BREAK === "o9" ? 1 : 0) && notFound9 && bCalls.length > 0 && bCalls.every((c) => c.status !== 200),
    { leaked, notFound9, words: nfWords, calls: bCalls.slice(0, 6) });
  ok("no page error during the walk", errs.length === 0, errs.slice(0, 5));
} catch (e) {
  ok("the walk ran to its end", false, String(e).slice(0, 500));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
