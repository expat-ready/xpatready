// PF-29f part p4 (concept screens/tk-tasks/concept.md r2.1 §6, shape p4; R1.75): the Tasks page, the menu's Tasks entry and
// its badge, and Home's "My Tasks", walked in a browser on an isolated copy (its own database and port, never :4400), with the
// API and the database read underneath. A pass and a fail for each rule p4 draws (BR-1 to BR-8, BR-10 to BR-12):
//   TK6-P*  pure: the tabs and actions each key set gets (BR-4, BR-7, BR-8), the badge words (BR-12), due times and zones
//           (BR-2), the menu entry (UXL-08);
//   TK6-1   BR-1   a task the Owner gave the Case Officer is in the officer's My Tasks and under the Owner's "Assigned by me",
//                  not the Owner's "Assigned to me";
//   TK6-2   BR-11  Home's "My Tasks" count equals My Tasks with "Due today or overdue" on, and "see all" opens that list;
//                  fail: a person with nothing due sees no task row, only the empty line (PL-18, Lead 60 Q2: was no section);
//   TK6-3   BR-5   two browsers on Unassigned tasks: the first Take it wins, the second reads "<name> already has this task";
//   TK6-4   BR-6   bulk: 3 ticked → Assign → all 3 moved in the database; fail: a refusal (stood in) → "Nothing changed", none moved;
//   TK6-5   BR-7   Unassigned cases: a case with no officer is listed, Take it makes me its officer, a second Take it names me;
//                  fail: Read-only (no case keys) has no Unassigned cases tab;
//   TK6-6   BR-8   Read-only on Unassigned tasks reads "You can view these tasks" and has no Take it; the Case Officer has Take it;
//   TK6-7   BR-10  a title opens its side panel with the details; Cancel task… with no reason is stopped on the field, with one
//                  the task is cancelled;
//   TK6-8   BR-12  the Case Manager's Tasks entry names unassigned tasks and cases; the Case Officer's has no count;
//   TK6-9   BR-3   a Restricted task (stood in) shows "Restricted", no link and no Cancel; its assignee still has Done;
//   TK6-11  round 2 (review r1 I1, I5; break r1 B1, M1, M2, m2): ticks a filter hides are dropped (no bulk bar, nothing
//           sent); a ticked task someone took meanwhile is caught before bulk (nothing moved); the On filter; focus after Take it;
//           an unknown filter in the address is ignored; fail: each against the database;
//   TK6-10  states: a failed list says so with Try again; axe-core (WCAG 2.2 A/AA) 0 serious on each tab and Home at 375,
//           1024 and 1440 px with no sideways scroll; the tabs move with the arrow keys;
//   TK6-12  fresh review: axe 0 serious with the bulk bar and with the side panel open (every control named); the "By" column
//           names who gave the task, "Assigned to" under Assigned by me; GET /platform/tasks/people gives a Case Manager the
//           firm's active colleagues who see tasks (no suspended, deactivated or other-firm person); fail: a Case Officer
//           (no :assign) is refused 403;
//   TK6-13  fresh review I2: a list over 100 shows 100, says "Showing 100 of N", and Show more reads the rest by the cursor
//           (focus on the first row it added); fail: before Show more, row 101 is not listed.
// Sample firms and Sample people only. US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh tk6 4801 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_tk6_tasks_browser.ts 4801 xr_studio_tk6
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh tk6 4801 stop)
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { ACCOUNT_SECTIONS, visibleSections } from "../web/src/modules/platform/account-sections.ts";
import { actionsFor, badgeWords, dueWords, KEYS, tabsFor } from "../web/src/modules/platform/tasks/contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { accountSection } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4801), process.argv[3] ?? "xr_studio_tk6"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0]!.trim();
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (who: { actorId?: string; email?: string }): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", ...who, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${JSON.stringify(who)} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};

// ------------------------------------------------------------------------------------------------ pure (Node)
{
  const RO = [KEYS.own, KEYS.all, KEYS.caseShow], CO = [KEYS.own, KEYS.all, KEYS.create, KEYS.edit, KEYS.caseShow, KEYS.caseEdit], CM = [...CO, KEYS.assign, KEYS.bulk, KEYS.caseAssign];
  ok("TK6-P1 BR-4, BR-7: Read-only sees My Tasks and Unassigned tasks; the Case Officer also Unassigned cases; fail: view.own alone sees My Tasks only",
    tabsFor(RO).join() === "mine,unassigned" && tabsFor(CO).join() === "mine,unassigned,cases" && tabsFor([KEYS.own]).join() === "mine");
  const open = { assignee: null, status: "OPEN", host: { label: "Firm", url: "/tasks", typeLabel: null } } as const;
  const mineR = { assignee: { id: "me", name: "Me", status: "ACTIVE" }, status: "OPEN", host: "RESTRICTED" } as const;
  ok("TK6-P2 BR-8: the Case Officer may Take it (view.all with :edit), Read-only may do nothing; fail: a Restricted task gives its assignee Done only",
    actionsFor(CO, "me", open).take && actionsFor(RO, "me", open).none && !actionsFor(RO, "me", open).take
      && actionsFor(CM, "me", mineR).done && !actionsFor(CM, "me", mineR).cancel && !actionsFor(CM, "me", mineR).reassign && !actionsFor(CM, "me", mineR).none);
  ok("TK6-P3 BR-12: the badge names both numbers in words; fail: no count for someone who cannot reassign, and none at zero",
    badgeWords({ tasks: 2, cases: 1 })?.words === "2 unassigned tasks · 1 unassigned case" && badgeWords({ tasks: 2, cases: 1 })?.count === 3
      && badgeWords({ tasks: null, cases: null }) === null && badgeWords({ tasks: 0, cases: null }) === null && badgeWords({ tasks: 1, cases: null })?.words === "1 unassigned task");
  ok("TK6-P4 BR-2: a time in my zone carries no zone name; a task in another zone is named in its own (\"Kolkata time\", a zone with no clock change)",
    dueWords("2026-11-23T04:30:00.000Z", "America/Toronto", "America/Toronto") === "22 Nov, 23:30"
      && dueWords("2026-11-22T18:00:00.000Z", "Asia/Kolkata", "America/Toronto") === "22 Nov, 23:30 Kolkata time" && dueWords(null, null, "UTC") === "No due date");
  const vis = visibleSections(ACCOUNT_SECTIONS, [KEYS.own]);
  ok("TK6-P5 UXL-08: the menu's second entry is Tasks (view.own, with the badge); fail: without view.own there is no Tasks entry",
    vis[1]?.path === "/tasks" && vis[1]?.count === "tasks-badge" && !visibleSections(ACCOUNT_SECTIONS, []).some((s) => s.path === "/tasks"));
}

// ------------------------------------------------------------------------------------------------ the copy
const staffId = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}'`);
const FA = sql("select id from platform_firm where key = 'sample-firm'");
const [T, O] = [staffId("user-T"), staffId("user-O")];
const nameO = sql(`select display_name from platform_staff where id = '${O}'`);
// A Read-only colleague (no case keys, no task changes), as check_cst1_queue.ts adds one.
const roEmail = `reader-${randomUUID().slice(0, 6)}@tk6.example.com`;
sql(`with p as (insert into platform_staff (id, firm_id, email, display_name, status, updated_at) values (gen_random_uuid(), '${FA}', '${roEmail}', 'Sample reader', 'ACTIVE', now()) returning id)
     insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) select gen_random_uuid(), '${FA}', id, 'READ_ONLY', 'seed:tk6' from p returning staff_id`);
const [tR, tT, tO, tRO] = [await signIn({ actorId: "user-R" }), await signIn({ actorId: "user-T" }), await signIn({ actorId: "user-O" }), await signIn({ email: roEmail })];
const yesterday = new Date(Date.now() - 36 * 3600_000).toISOString().slice(0, 10);
const task = async (t: string, title: string, extra: Record<string, unknown> = {}) => {
  const r = await api(t, "POST", "/platform/tasks", { host: { type: "firm" }, title, ...extra });
  if (r.status !== 201) { console.error(`STOP  could not add a task: ${r.status} ${r.text.slice(0, 300)}`); process.exit(2); }
  return r.body as { id: string; version: number };
};

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width = 1440): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((tk) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tk, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const COPY_LOAD_FAILED = "Could not load the tasks.";
const SETTLED = "[data-tasks-page] table, [data-tasks-empty], [data-cases-empty], [data-tasks-page] [role=alert]";
const tasksAt = async (p: Page, query = "") => { await p.goto(`${BASE}/tasks${query}`); await p.locator(SETTLED).first().waitFor({ timeout: 60_000 }); };
const said = (p: Page) => p.locator("[data-tasks-said], [data-case-said], [data-task-panel-error]").first().textContent({ timeout: 15_000 });

try {
  // TK6-1 BR-1
  const given = await task(tR, `Call about the job offer ${randomUUID().slice(0, 4)}`, { assigneeStaffId: O, due: { date: yesterday, time: "09:00" }, priority: "HIGH" });
  const po = await tab(tO); await tasksAt(po);
  const pr = await tab(tR); await tasksAt(pr, "?who=by");
  const inBy = await pr.locator(`[data-task-row="${given.id}"]`).count();
  await tasksAt(pr); const inTo = await pr.locator(`[data-task-row="${given.id}"]`).count();
  ok("TK6-1 BR-1: the task is in the officer's My Tasks (Overdue, in words) and under the Owner's \"Assigned by me\"; fail: not under the Owner's \"Assigned to me\"",
    (await po.locator(`[data-task-row="${given.id}"] [data-task-due]`).textContent())?.startsWith("Overdue") && inBy === 1 && inTo === 0, { inBy, inTo });

  // TK6-2 BR-11
  await po.goto(`${BASE}/home`); await po.locator("[data-home-tasks-count]").waitFor({ timeout: 60_000 });
  const homeN = Number((await po.locator("[data-home-tasks-count]").textContent())?.split(" ")[0]);
  const listN = (await api(tO, "GET", "/platform/tasks/mine?window=OVERDUE,TODAY")).body?.total;
  await po.locator("[data-home-tasks-all]").click(); await po.locator(SETTLED).first().waitFor();
  const shownN = Number(await po.locator("[data-tasks-matching]").getAttribute("data-tasks-matching"));
  const pro = await tab(tRO); await pro.goto(`${BASE}/home`); await pro.locator("[data-needs-you]").waitFor({ timeout: 60_000 }); await pro.locator("[data-home-tasks-empty], [data-home-tasks-count]").first().waitFor({ timeout: 60_000 });
  ok("TK6-2 BR-11: Home's count equals My Tasks with \"Due today or overdue\" on, and \"see all\" opens that list with the same number; fail: nothing due → no task row, the empty line (PL-18, Lead 60 Q2)",
    homeN >= 1 && homeN === listN && shownN === homeN && po.url().endsWith("/tasks?due=today") && (await po.locator("[data-tasks-due-today]").isChecked()) && (await pro.locator("[data-home-task]").count()) === 0 && (await pro.locator("[data-home-tasks-empty]").count()) === 1,
    { homeN, listN, shownN, url: po.url() });

  // TK6-3 BR-5
  const loose = await task(tR, `Unassigned follow-up ${randomUUID().slice(0, 4)}`);
  const pt = await tab(tT); await tasksAt(pt, "?tab=unassigned"); await tasksAt(po, "?tab=unassigned");
  await po.locator(`[data-task-row="${loose.id}"] [data-task-take]`).click(); const first = await said(po);
  await po.waitForTimeout(800);
  const focusAfterTake = await po.evaluate(() => { const a = document.activeElement; return a?.hasAttribute("data-task-open") ? "row" : a?.tagName === "H1" ? "h1" : a?.tagName ?? "none"; });
  await pt.locator(`[data-task-row="${loose.id}"] [data-task-take]`).click(); const second = await said(pt);
  const gone = await pt.locator(`[data-task-row="${loose.id}"]`).waitFor({ state: "detached", timeout: 15_000 }).then(() => true, () => false);
  const holder = sql(`select assignee_staff_id from plat_task where id = '${loose.id}'`);
  ok("TK6-3 BR-5: the first Take it wins; fail: the second reads \"<name> already has this task\", the row leaves the list and the database keeps the first",
    first === "You have this task now." && second === `${nameO} already has this task` && holder === O && gone, { first, second, holder, gone });

  // TK6-4 BR-6
  const three = [await task(tR, "Bulk one (Sample)"), await task(tR, "Bulk two (Sample)"), await task(tR, "Bulk three (Sample)")];
  await tasksAt(pr, "?tab=unassigned");
  for (const t of three) await pr.locator(`[data-task-row="${t.id}"] [data-task-pick]`).check();
  const count = await pr.locator("[data-task-bulk-count]").textContent();
  await pr.locator("[data-task-bulk-to]").selectOption(T); await pr.locator("[data-task-bulk-assign]").click(); const bulkSaid = await said(pr);
  const moved = Number(sql(`select count(*) from plat_task where id in (${three.map((t) => `'${t.id}'`).join()}) and assignee_staff_id = '${T}'`));
  const again = [await task(tR, "Bulk four (Sample)"), await task(tR, "Bulk five (Sample)")];
  await pr.route("**/api/platform/tasks/bulk", (r) => r.fulfill({ status: 404, contentType: "application/problem+json", body: JSON.stringify({ title: "Nothing changed", status: 404, detail: "1 task is not one you can change. Nothing changed." }) }));
  await tasksAt(pr, "?tab=unassigned");
  for (const t of again) await pr.locator(`[data-task-row="${t.id}"] [data-task-pick]`).check();
  await pr.locator("[data-task-bulk-done]").click(); const refused = await said(pr);
  await pr.unroute("**/api/platform/tasks/bulk");
  ok("TK6-4 BR-6: 3 ticked → \"3 selected\" → Assign → all 3 are the Case Manager's; fail: a refusal says \"Nothing changed\" in its words and none moved",
    count === "3 selected" && bulkSaid === "Assigned (3 tasks)." && moved === 3 && refused?.includes("Nothing changed") && (await pr.locator('[role="status"]:has-text("Nothing changed")').count()) >= 1
      && Number(sql(`select count(*) from plat_task where id in (${again.map((t) => `'${t.id}'`).join()}) and status = 'OPEN'`)) === 2, { count, bulkSaid, moved, refused });

  // TK6-11 round 2
  const low = await task(tR, `Low and hidden ${randomUUID().slice(0, 4)}`, { priority: "LOW" }), urgent = await task(tR, `Urgent and shown ${randomUUID().slice(0, 4)}`, { priority: "URGENT" });
  await tasksAt(pr, "?tab=unassigned");
  await pr.locator(`[data-task-row="${low.id}"] [data-task-pick]`).check();
  await pr.locator("[data-tasks-priority]").selectOption("URGENT"); await pr.locator(`[data-task-row="${urgent.id}"]`).waitFor();
  const barAfterFilter = await pr.locator("[data-task-bulk]").count();
  await pr.locator(`[data-task-row="${urgent.id}"] [data-task-pick]`).check();
  const countAfter = await pr.locator("[data-task-bulk-count]").textContent();
  await pr.locator("[data-task-bulk-done]").click(); await said(pr);
  const lowStill = sql(`select status from plat_task where id = '${low.id}'`), urgentDone = sql(`select status from plat_task where id = '${urgent.id}'`);
  const raced = await task(tR, `Taken meanwhile ${randomUUID().slice(0, 4)}`);
  await tasksAt(pr, "?tab=unassigned");
  await pr.locator(`[data-task-row="${raced.id}"] [data-task-pick]`).check();
  const tookIt = await api(tO, "POST", `/platform/tasks/${raced.id}/take`);
  await pr.locator("[data-task-bulk-to]").selectOption(T); await pr.locator("[data-task-bulk-assign]").click(); const caught = await said(pr);
  await pr.waitForTimeout(800);
  const focusAfterBulk = await pr.evaluate(() => { const a = document.activeElement; return a?.hasAttribute("data-task-open") ? "row" : a?.tagName === "H1" ? "h1" : a?.tagName ?? "none"; });   // break r2 M2
  const racedHolder = sql(`select assignee_staff_id from plat_task where id = '${raced.id}'`);
  await tasksAt(pr, "?who=by&on=firm"); const firmRows = await pr.locator(`[data-task-row="${given.id}"]`).count();
  // On = Cases lists none of this check's firm tasks (another suite's case tasks on a shared copy may be listed).
  await tasksAt(pr, "?who=by&on=case"); const caseRows = await pr.locator(`[data-task-row="${given.id}"]`).count();
  await pr.goto(`${BASE}/tasks?priority=FOO&status=BAR&on=nowhere`); await pr.locator(SETTLED).first().waitFor({ timeout: 60_000 });
  const badAddress = await pr.getByText(COPY_LOAD_FAILED).count() + await pr.locator("[data-tasks-matching]").count();   // review r2 nit: no "match these filters" either
  ok("TK6-11 review r1 I1/I5, break r1 B1/M1/M2/m2: a tick the filter hid is dropped (no bar, \"1 selected\", only the shown task done); a task taken meanwhile is caught and stays with its taker; On = Firm lists the firm task and On = Cases none of them; focus after Take it stays in the list; an unknown filter in the address is ignored; fail: the hidden Low task stays open",
    barAfterFilter === 0 && countAfter === "1 selected" && lowStill === "OPEN" && urgentDone === "COMPLETED" && tookIt.status === 200 && /changed since you ticked/.test(caught ?? "") && racedHolder === O
      && firmRows === 1 && caseRows === 0 && badAddress === 0 && (focusAfterTake === "row" || focusAfterTake === "h1") && (focusAfterBulk === "row" || focusAfterBulk === "h1"),
    { barAfterFilter, countAfter, lowStill, urgentDone, caught, racedHolder, firmRows, caseRows, badAddress, focusAfterTake, focusAfterBulk });

  // TK6-5 BR-7
  const W = randomUUID(), cl = randomUUID(), kase = randomUUID(), num = `C-2026-${String(80000 + Math.floor(Math.random() * 9999)).padStart(5, "0")}`;
  sql(`insert into workspace (id, key, label) values ('${W}', 'tk6-${W.slice(0, 8)}', 'TK6 (Sample)') returning id`);
  sql(`set session_replication_role = replica; insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ('${cl}', '${W}', 'sample-firm', '${FA}', ${70000 + Math.floor(Math.random() * 999)}, 'Client TK6 (Sample)', 'PERSON', gen_random_uuid(), 'seed:tk6');
       insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id, client_id, status, created_at) values ('${kase}', '${W}', gen_random_uuid(), 'user-P', 'user-O', '${num}', 'sample-firm', '${FA}', '${cl}', 'OPEN', '2020-01-01T00:00:00Z') returning id`);
  await tasksAt(po, "?tab=cases"); await tasksAt(pt, "?tab=cases");
  const listed = await po.locator(`[data-case-row="${kase}"]`).count();
  await po.locator(`[data-case-row="${kase}"] [data-case-take]`).click(); const took = await said(po);
  await pt.locator(`[data-case-row="${kase}"] [data-case-take]`).click(); const lost = await said(pt);
  await tasksAt(pro);
  ok("TK6-5 BR-7: a case with no officer is listed; Take it makes me its officer; the second Take it names me; fail: Read-only has no Unassigned cases tab",
    listed === 1 && took === `You are now the case officer on ${num}.` && lost === `${nameO} already has this case`
      && sql(`select user_id from case_team_member where case_id = '${kase}' and role = 'OFFICER' and ended_at is null`) === "user-O" && (await pro.locator('[data-tasks-tab="cases"]').count()) === 0, { listed, took, lost });

  // TK6-6 BR-8
  const another = await task(tR, `Waiting for someone ${randomUUID().slice(0, 4)}`);
  await tasksAt(pro, "?tab=unassigned"); await tasksAt(po, "?tab=unassigned");
  ok("TK6-6 BR-8: Read-only reads \"You can view these tasks\" with no Take it; fail: the Case Officer (view.all with :edit) has Take it",
    (await pro.locator("[data-task-view-only]").count()) === 1 && (await pro.locator(`[data-task-row="${another.id}"] [data-task-take]`).count()) === 0
      && (await po.locator(`[data-task-row="${another.id}"] [data-task-take]`).count()) === 1);

  // TK6-7 BR-10
  await tasksAt(pr, "?tab=unassigned");
  await pr.locator(`[data-task-row="${another.id}"] [data-task-open]`).click(); await pr.locator(`[data-task-panel="${another.id}"]`).waitFor();
  const details = await pr.locator(`[data-task-panel="${another.id}"]`).textContent();
  await pr.locator("[data-task-panel-cancel]").click(); await pr.locator("[data-task-panel-cancel-send]").click();
  const stopped = await pr.getByText("Give a reason for cancelling").count();
  // Review r1 I3: the server's field refusal (stood in) is said on the reason, not in a top notice.
  await pr.route(`**/api/platform/tasks/${another.id}/cancel`, (r) => r.fulfill({ status: 422, contentType: "application/problem+json", body: JSON.stringify({ title: "Check the details", status: 422, detail: "Please check the highlighted details.", fields: { reason: "Up to 500 characters" } }) }));
  await pr.locator("[data-task-panel-why]").fill("x"); await pr.locator("[data-task-panel-cancel-send]").click();
  await pr.getByText("Up to 500 characters").waitFor({ timeout: 10_000 }).catch(() => undefined);
  const onField = await pr.getByText("Up to 500 characters").count();
  const topNotice = await pr.locator("[data-task-panel-error]").count(), maxLen = await pr.locator("[data-task-panel-why]").getAttribute("maxlength");
  await pr.unroute(`**/api/platform/tasks/${another.id}/cancel`);
  await pr.locator("[data-task-panel-why]").fill("Done by phone (Sample)"); await pr.locator("[data-task-panel-cancel-send]").click(); await said(pr);
  const ownerName = sql(`select display_name from platform_staff where actor_id = 'user-R'`);
  ok("TK6-7 BR-10: the title opens its side panel with On, Due, Priority, who has it and who made it; fail: Cancel with no reason, or a reason the server refuses, is stopped on the field (500 at most); with one, the task is cancelled with it",
    /On.*Due.*Priority.*Assigned to.*Unassigned/.test(details ?? "") && (details ?? "").includes(`Createdby ${ownerName}, `) && stopped === 1 && onField === 1 && topNotice === 0 && maxLen === "500" && sql(`select status || '|' || cancel_reason from plat_task where id = '${another.id}'`) === "CANCELLED|Done by phone (Sample)", { details, onField, topNotice, maxLen });

  // TK6-8 BR-12
  await task(tR, `Badge count ${randomUUID().slice(0, 4)}`);
  await pt.goto(`${BASE}/home`); await pt.locator("[data-tasks-badge]").first().waitFor({ timeout: 60_000 });
  const words = await pt.locator("[data-tasks-badge]").first().getAttribute("data-tasks-badge");
  await po.goto(`${BASE}/home`); await accountSection(po, "/tasks").waitFor(); await po.waitForTimeout(800);
  ok("TK6-8 BR-12: the Case Manager's Tasks entry names unassigned tasks and cases in words; fail: the Case Officer (no :assign) has no count",
    /^\d+\+? unassigned tasks?( · \d+ unassigned cases?)?$/.test(words ?? "") && (await po.locator("[data-tasks-badge]").count()) === 0, { words });

  // TK6-9 BR-3 (stood in: the server's Restricted rule is check_tk3_task_queues.ts's and check_tk4_task_hosts.ts's)
  const rid = randomUUID();
  const restricted = { id: rid, version: 1, title: "Restricted one (Sample)", description: null, category: null, dueAt: null, dueZone: null, priority: "MEDIUM", status: "OPEN", cancelReason: null,
    assignee: { id: O, name: nameO, status: "ACTIVE" }, createdBy: "staff:x", createdAt: new Date().toISOString(), hostType: "case", host: "RESTRICTED", context: null, window: "NONE", windowWord: "No due date" };
  await po.route("**/api/platform/tasks/mine**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ items: [restricted], total: 1, next: null, zone: "America/Toronto" }) }));
  await tasksAt(po);
  const cell = po.locator(`[data-task-row="${rid}"] td.lg\\:table-cell [data-task-restricted]`);
  const rowText = await po.locator(`[data-task-row="${rid}"]`).textContent(), links = await po.locator(`[data-task-row="${rid}"] a`).count();
  await po.locator(`[data-task-row="${rid}"] [data-task-open]`).click(); await po.locator(`[data-task-panel="${rid}"]`).waitFor();
  const panelDone = await po.locator("[data-task-panel-done]").count(), panelCancel = await po.locator("[data-task-panel-cancel]").count();
  await po.keyboard.press("Escape"); await po.unroute("**/api/platform/tasks/mine**");
  ok("TK6-9 BR-3: a Restricted task shows \"Restricted\" with its tooltip, no link and no record name; fail: its assignee has Done and no Cancel",
    (await cell.textContent()) === "Restricted" && (await cell.getAttribute("title")) === "You cannot open the record this task is on" && links === 0 && !/C-20\d\d|Firm/.test(rowText ?? "") && panelDone === 1 && panelCancel === 0, { rowText, links });

  // TK6-10 states, axe, widths, keys
  await po.route("**/api/platform/tasks/mine**", (r) => r.fulfill({ status: 500, contentType: "application/problem+json", body: JSON.stringify({ title: "Server error", status: 500 }) }));
  await tasksAt(po); const failed = await po.getByText("Could not load the tasks.").count(), retry = await po.getByRole("button", { name: "Try again" }).count();
  await po.unroute("**/api/platform/tasks/mine**");
  const serious: string[] = [], wide: string[] = [], offscreen: string[] = [];
  for (const w of [375, 820, 1024, 1440]) {   // 820: break r2 M1 (200 % zoom on a laptop, the menu beside the table)
    const p = await tab(tR, w);
    for (const q of ["", "?tab=unassigned", "?tab=cases"]) {
      await tasksAt(p, q);
      const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      serious.push(...r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${w}${q}: ${v.id}`));
      if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) wide.push(`${w}${q}`);
      // Review r1 I2, break r1 M4 (S7): every row's Done or Take it is inside the screen, no sideways scroll of the table.
      const out = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-task-done], [data-task-take], [data-case-take]")].filter((b) => { const r = b.getBoundingClientRect(); return r.right > window.innerWidth + 1 || r.height < (window.innerWidth < 1024 ? 43 : 0); }).length);
      if (out) offscreen.push(`${w}${q}: ${out}`);
    }
    await p.goto(`${BASE}/home`); await p.locator("[data-needs-you]").waitFor({ timeout: 60_000 }); await p.waitForTimeout(500);
    const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    serious.push(...r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${w} home: ${v.id}`));
    if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) wide.push(`${w} home`);
    await p.context().close();
  }
  await tasksAt(pr); await pr.locator('[data-tasks-tab="mine"]').focus(); await pr.keyboard.press("ArrowRight");
  const moved2 = await pr.evaluate(() => document.activeElement?.getAttribute("data-tasks-tab"));
  ok("TK6-10 states and access: a failed list says so with Try again; axe 0 serious on each tab and Home at 375, 820, 1024 and 1440 px with no sideways scroll and every row's action inside the screen (44 px tall below 1024); the arrow key moves to the next tab",
    failed === 1 && retry >= 1 && !serious.length && !wide.length && !offscreen.length && moved2 === "unassigned" && pr.url().includes("tab=unassigned"), { serious, wide, offscreen, moved2 });

  // TK6-12 fresh review I1, I3, I4
  const spare = await task(tR, `Loose end ${randomUUID().slice(0, 4)}`);
  const pa = await tab(tR); await tasksAt(pa, "?tab=unassigned");
  await pa.locator(`[data-task-row="${spare.id}"] [data-task-pick]`).check(); await pa.locator("[data-task-bulk]").waitFor();
  const axeOf = async (p: Page, where: string) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze())
    .violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${where}: ${v.id}`);
  const barNames = await pa.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-task-bulk] select, [data-task-bulk] input")].map((e) => (e as HTMLSelectElement).labels?.[0]?.textContent ?? ""));
  const withBar = await axeOf(pa, "bulk bar");
  const byHead = await pa.locator("thead th").allTextContents(), byCell = await pa.locator(`[data-task-row="${spare.id}"] td`).nth(5).textContent();
  await pa.locator(`[data-task-row="${spare.id}"] [data-task-open]`).click(); await pa.locator(`[data-task-panel="${spare.id}"]`).waitFor();
  const withPanel = await axeOf(pa, "panel");
  await pa.context().close();
  const pb = await tab(tR); await tasksAt(pb, "?who=by"); const byMeHead = await pb.locator("thead th").allTextContents(); await pb.context().close();
  const extra = (name: string, status: string) => sql(`with p as (insert into platform_staff (id, firm_id, email, display_name, status, updated_at) values (gen_random_uuid(), '${FA}', 'x-${randomUUID().slice(0, 6)}@tk6.example.com', '${name}', '${status}', now()) returning id)
     insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) select gen_random_uuid(), '${FA}', id, 'CASE_OFFICER', 'seed:tk6' from p returning staff_id`);
  const [sus, departed, other] = [extra("Sample suspended officer", "SUSPENDED"), extra("Sample departed officer", "DEACTIVATED"), staffId("user-S")];
  const asCM = await api(tT, "GET", "/platform/tasks/people"), asCO = await api(tO, "GET", "/platform/tasks/people");
  const ids = ((asCM.body as { people?: { id: string }[] } | null)?.people ?? []).map((x) => x.id);
  const activeSeeing = Number(sql(`select count(*) from platform_staff s where s.firm_id = '${FA}' and s.status = 'ACTIVE' and exists (select 1 from platform_role_grant g join platform_role_permission rp on rp.role = g.role where g.staff_id = s.id and g.firm_id = s.firm_id and g.ended_at is null and rp.permission_key = 'agent/task:view.own')`));
  ok("TK6-12 fresh review: axe 0 serious with the bulk bar and with the side panel open, each bulk control named by its label; \"By\" names who gave the task, \"Assigned to\" under Assigned by me; GET /platform/tasks/people gives a Case Manager the active colleagues who see tasks, no suspended, deactivated or other-firm person; fail: the Case Officer is refused 403",
    !withBar.length && !withPanel.length && barNames.join("|") === "Assign to|Priority|Due date" && byHead.includes("By") && byCell === ownerName && byMeHead.includes("Assigned to") && !byMeHead.includes("By")
      && asCM.status === 200 && ids.includes(T) && ids.includes(O) && ids.length === activeSeeing && !ids.includes(sus) && !ids.includes(departed) && !!other && !ids.includes(other) && asCO.status === 403,
    { withBar, withPanel, barNames, byHead, byCell, byMeHead, cm: asCM.status, n: ids.length, activeSeeing, co: asCO.status });

  // TK6-13 fresh review I2: more than one page
  const manyEmail = `many-${randomUUID().slice(0, 6)}@tk6.example.com`;
  const many = sql(`with p as (insert into platform_staff (id, firm_id, email, display_name, status, updated_at) values (gen_random_uuid(), '${FA}', '${manyEmail}', 'Sample busy officer', 'ACTIVE', now()) returning id)
     insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) select gen_random_uuid(), '${FA}', id, 'CASE_OFFICER', 'seed:tk6' from p returning staff_id`);
  for (let i = 0; i < 101; i += 10) await Promise.all(Array.from({ length: Math.min(10, 101 - i) }, (_, k) => task(tR, `Batch item ${String(i + k + 1).padStart(3, "0")}`, { assigneeStaffId: many, priority: "LOW" })));
  const pm = await tab(await signIn({ email: manyEmail })); await tasksAt(pm);
  const before = await pm.locator("[data-task-row]").count(), showing = (await pm.locator("[data-tasks-showing]").count()) ? await pm.locator("[data-tasks-showing]").textContent() : null;
  if (await pm.locator("[data-tasks-more]").count()) { await pm.locator("[data-tasks-more]").click(); await pm.locator("[data-task-row]").nth(100).waitFor({ timeout: 15_000 }).catch(() => undefined); }
  const after = await pm.locator("[data-task-row]").count(), still = await pm.locator("[data-tasks-more]").count();
  await pm.waitForTimeout(300);
  const focusRow = await pm.evaluate(() => [...document.querySelectorAll("[data-task-row] [data-task-open]")].indexOf(document.activeElement as Element));
  await pm.context().close();
  ok("TK6-13 fresh review I2: a list of 101 shows 100 and says \"Showing 100 of 101\"; Show more reads the rest by the cursor, the button goes and focus is on row 101; fail: before Show more row 101 is not listed",
    before === 100 && (showing ?? "").startsWith("Showing 100 of 101") && after === 101 && still === 0 && focusRow === 100, { before, showing, after, still, focusRow });
  ok("TK6: no page error", !errs.length, errs);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
