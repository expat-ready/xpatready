// J-75 (map row 75, R1.75: "My Tasks, Unassigned and handover on screen and API"; shape screens/tk-tasks/shape-r175.md,
// "Journey j_75"; concept r2.1 BR-1 to BR-13). Personas: the Sample firm's Case Officer (user-O), Case Manager (user-T)
// and Owner (user-R), each signed in as firm staff, walking by screens at 1440 px on an isolated copy of the running app
// (its own database and port, never :4400), with the database read under each step.
//   W1 the Case Officer opens a lead → Add a task "Call about the job offer", due today, to themself → it is on the lead;
//   W2 from the staff pages, Tasks in the menu → My Tasks lists it in the Today window (its day, end of day);
//   W3 Home → "My Tasks" says the same number as My Tasks with "Due today or overdue" on (see all opens that list);
//   W4 Done → it leaves the list (the database says COMPLETED);
//   W5 the Case Manager adds a task with no owner on a prospect → the Tasks entry's count names unassigned tasks in words;
//   W6 Unassigned tasks → the Case Officer takes it; the Case Manager's later Take it reads "<name> already has this task";
//   W7 Unassigned cases → the Case Officer takes a case that has no officer and is its officer now;
//   W8 the Owner opens a colleague with 3 open tasks → Deactivate → "Hand all open work to" the Case Manager → Hand over
//      and deactivate → the toast "… 3 open items moved to <Case Manager>" → the Case Manager's My Tasks lists the 3;
//   W9 axe on My Tasks and the hand-over dialog; no page error; the walk ends at R1.76's first step: the Case Officer is
//      on the same lead's page (its notes are R1.76's).
// Sample people and records only (made for this walk, labelled Sample); US$0, no model call, live AI off.
// Run from prototype/ (HEADED=1 opens a visible browser, slowed):
//   zsh studio/tools/isolated.sh j75 4475 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j75 4475 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_75.ts j75 4475
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import shell from "../lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { accountSection, openAccountSection } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME, PORT] = [process.argv[2] ?? "j75", Number(process.argv[3] ?? 4475)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "J-75", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const HEADED = process.env.HEADED === "1";
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n").filter((l) => l.trim() && !/^(SET|INSERT|UPDATE)\b/.test(l))[0]?.trim() ?? "";
const signIn = async (actorId: string): Promise<string> => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId, secondStep: true }) });
  const j = await r.json() as { token?: string; detail?: string };
  if (j.token) return j.token;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with the header's PLATFORM_IDENTITY=local): ${j.detail}`); process.exit(2);
};
const api = async (t: string, path: string) => (await fetch(`${BASE}/api${path}`, { headers: { authorization: `Bearer ${t}` } })).json() as Promise<Record<string, unknown>>;

// ------------------------------------------------------------------------------------------------ setup (Sample)
const FA = sql("select id from platform_firm where key = 'sample-firm'");
const staff = (actor: string) => sql(`select id || '|' || display_name from platform_staff where actor_id = '${actor}'`).split("|");
const [[R], [T, T_NAME], [O, O_NAME]] = [staff("user-R"), staff("user-T"), staff("user-O")];
ok("J-75 setup: the Sample firm, its Owner, Case Manager and Case Officer are seeded", !!FA && !!R && !!T && !!O);
const tag = randomUUID().slice(0, 4);
const person = (given: string) => sql(`insert into fo_person (id, firm_id, given_names, family_name, created_by, updated_at) values (gen_random_uuid(), '${FA}', '${given}', 'Sample', 'seed:j75', now()) returning id`);
const lead = (p: string, state = "OPEN") => sql(`insert into fo_lead (id, firm_id, number, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${FA}', 'L-' || floor(random() * 90000 + 10000)::text, '${p}', 'MANUAL', 'Phone call', '${O}', '${state}', ${state === "ENGAGED" ? `now(), 'staff:${O}'` : "null, null"}, 'seed:j75', now()) returning id`);
const LEAD = lead(person(`Ana ${tag}`));
const P2 = person(`Ben ${tag}`), L2 = lead(P2, "ENGAGED"), stage = sql(`select id from fo_stage where firm_id = '${FA}' and pipeline = 'INDIVIDUAL' and kind = 'ACTIVE' order by sort_order limit 1`);
const PROSPECT = sql(`insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at) values (gen_random_uuid(), '${FA}', 'P-' || floor(random() * 90000 + 10000)::text, '${L2}', 'INDIVIDUAL', '${stage}', '${P2}', '${P2}', '${T}', 'seed:j75', now()) returning id`);
// A case with no case officer (as check_tk6's TK6-5 makes one).
const W = randomUUID(), CL = randomUUID(), KASE = randomUUID(), NUM = `C-2026-${String(50000 + Math.floor(Math.random() * 9999))}`;
sql(`insert into workspace (id, key, label) values ('${W}', 'j75-${W.slice(0, 8)}', 'J-75 (Sample)') returning id`);
sql(`set session_replication_role = replica; insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ('${CL}', '${W}', 'sample-firm', '${FA}', ${50000 + Math.floor(Math.random() * 9999)}, 'Client J-75 (Sample)', 'PERSON', gen_random_uuid(), 'seed:j75');
     insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id, client_id, status, created_at) values ('${KASE}', '${W}', gen_random_uuid(), 'user-P', 'user-O', '${NUM}', 'sample-firm', '${FA}', '${CL}', 'OPEN', '2019-01-01T00:00:00Z') returning id`);
// The colleague who leaves, with 3 open tasks (W8).
const LEAVER = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), '${FA}', 'leaver-${tag}@j75.example.com', 'Sample leaver ${tag}', 'j75-leaver-${tag}', 'ACTIVE', now()) returning id`);
rawSql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${FA}', '${LEAVER}', 'CASE_OFFICER', 'seed:j75')`);
for (const n of [1, 2, 3]) sql(`insert into plat_task (firm_id, host_type, title, assignee_staff_id, assigned_by, priority, status, created_by) values ('${FA}', 'firm', 'Hand-over ${n} ${tag} (Sample)', '${LEAVER}', 'staff:${R}', 'MEDIUM', 'OPEN', 'staff:${R}') returning id`);
const [tO, tT, tR] = [await signIn("user-O"), await signIn("user-T"), await signIn("user-R")];
const zone = String((await api(tO, "/platform/tasks/mine?limit=1")).zone ?? "America/Toronto");
const today = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED, slowMo: HEADED ? 250 : 0 }));
const errors: string[] = [];
const as = async (token: string): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((tk) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tk, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p;
};
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze())
  .violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
const panel = async (p: Page, path: string) => { await p.goto(`${BASE}${path}`); await p.locator("[data-record-task-add]").waitFor({ timeout: 60_000 }); };
const tasksPage = async (p: Page) => p.locator("[data-tasks-page] table, [data-tasks-page] [data-tasks-empty]").first().waitFor({ timeout: 60_000 });
const TITLE = `Call about the job offer ${tag} (Sample)`, UTITLE = `Send the document list ${tag} (Sample)`;

try {
  // W1 the Case Officer adds a task on the lead, due today, to themself
  const o = await as(tO); await panel(o, `/front-office/leads/${LEAD}`);
  await o.locator("[data-record-task-add]").click(); await o.locator("[data-add-task-title]").fill(TITLE);
  await o.locator("[data-add-task-day]").fill(today);
  const toMe = await o.locator("[data-add-task-to]").inputValue();
  await o.locator("[data-add-task-save]").click();
  await o.locator("[data-record-task]", { hasText: TITLE }).waitFor({ timeout: 15_000 });
  const row1 = sql(`select id || '|' || assignee_staff_id || '|' || host_type || '|' || coalesce(context_type, '') from plat_task where title = '${TITLE}'`).split("|");
  await shot(o, "W1-lead-task-added");
  ok("J-75 W1: on the lead, Add a task (due today, \"Me\") puts the task on the lead's person with the lead as context, given to the Case Officer", row1[1] === O && row1[2] === "fo_person" && row1[3] === "LEAD" && toMe === O, row1);

  // W2 Tasks in the menu → My Tasks, Today
  await o.goto(`${BASE}/home`); await openAccountSection(o, "/tasks", { timeout: 60_000 }); await tasksPage(o);
  const mineRow = o.locator(`[data-task-row="${row1[0]}"]`);
  const win = await mineRow.getAttribute("data-task-window", { timeout: 15_000 }).catch(() => null), words = await mineRow.textContent().catch(() => "");
  await shot(o, "W2-my-tasks");
  ok("J-75 W2: Tasks in the menu opens My Tasks, which lists the task in the Today window, with its due day and time", win === "TODAY" && /\d{1,2} [A-Z][a-z]{2}, 23:59/.test(words ?? ""), { win, words });

  // W3 Home: the same number as My Tasks with "Due today or overdue" on
  await o.goto(`${BASE}/home`); await o.locator("[data-home-tasks]").waitFor({ timeout: 60_000 });
  const homeN = Number((await o.locator("[data-home-tasks-count]").textContent())?.match(/\d+/)?.[0] ?? -1);
  await o.locator("[data-home-tasks-all]").click(); await tasksPage(o);
  const listN = await o.locator("[data-task-row]").count();
  await shot(o, "W3-home-see-all");
  ok("J-75 W3: Home's My Tasks names the same number as My Tasks with \"Due today or overdue\" on, and see all opens that list with the task", homeN >= 1 && homeN === listN && o.url().includes("due=today") && (await o.locator(`[data-task-row="${row1[0]}"]`).count()) === 1, { homeN, listN, url: o.url() });

  // W4 Done → it leaves the list
  await o.locator(`[data-task-row="${row1[0]}"] [data-task-done]`).click();
  await o.locator(`[data-task-row="${row1[0]}"]`).waitFor({ state: "detached", timeout: 15_000 }).catch(() => null);
  ok("J-75 W4: Done takes it off the list and the task is done in the database", (await o.locator(`[data-task-row="${row1[0]}"]`).count()) === 0 && sql(`select status from plat_task where id = '${row1[0]}'`) === "COMPLETED");

  // W5 the Case Manager adds a task with no owner on the prospect → the count in words
  const t = await as(tT); await panel(t, `/front-office/prospects/${PROSPECT}`);
  await t.locator("[data-record-task-add]").click(); await t.locator("[data-add-task-title]").fill(UTITLE);
  await t.locator("[data-add-task-to]").selectOption(""); await t.locator("[data-add-task-save]").click();
  await t.locator("[data-record-task]", { hasText: UTITLE }).waitFor({ timeout: 15_000 });
  const U = sql(`select id || '|' || coalesce(assignee_staff_id::text, 'none') from plat_task where title = '${UTITLE}'`).split("|");
  await t.goto(`${BASE}/tasks?tab=unassigned`); await tasksPage(t);
  const badge = await accountSection(t, "/tasks").textContent();
  await shot(t, "W5-unassigned-count");
  ok("J-75 W5: the Case Manager's task on the prospect has no owner, and the Tasks entry names the unassigned tasks in words", U[1] === "none" && /unassigned task/.test(badge ?? ""), { U, badge });

  // W6 the Case Officer takes it; the Case Manager's later Take it names the winner
  await o.goto(`${BASE}/tasks?tab=unassigned`); await tasksPage(o);
  await o.locator(`[data-task-row="${U[0]}"] [data-task-take]`).click();
  const oSaid = await o.locator("[data-tasks-said]").first().textContent({ timeout: 15_000 });
  await t.locator(`[data-task-row="${U[0]}"] [data-task-take]`).click();
  const tSaid = await t.locator("[data-tasks-said]").first().textContent({ timeout: 15_000 });
  ok("J-75 W6: the Case Officer takes the unassigned task (\"You have this task now.\"); the Case Manager's Take it then reads \"<name> already has this task\" and the officer keeps it",
    oSaid === "You have this task now." && tSaid === `${O_NAME} already has this task` && sql(`select assignee_staff_id from plat_task where id = '${U[0]}'`) === O, { oSaid, tSaid });

  // W7 Unassigned cases → Take it
  await o.goto(`${BASE}/tasks?tab=cases`); await o.locator(`[data-case-row="${KASE}"] [data-case-take]`).click({ timeout: 60_000 });
  const cSaid = await o.locator("[data-case-said]").textContent({ timeout: 15_000 });
  await shot(o, "W7-case-taken");
  ok("J-75 W7: on Unassigned cases the Case Officer takes the case with no officer and is its officer now",
    cSaid === `You are now the case officer on ${NUM}.` && sql(`select user_id from case_team_member where case_id = '${KASE}' and role = 'OFFICER' and ended_at is null`) === "user-O", { cSaid });

  // W8 the Owner deactivates a colleague with 3 open tasks, giving them to the Case Manager
  const r = await as(tR); await r.goto(`${BASE}/platform/team?person=${LEAVER}`);
  await r.locator("[data-deactivate]").click({ timeout: 60_000 }); await r.locator("[data-handover-count]").waitFor({ timeout: 30_000 });
  const count = await r.locator("[data-handover-count]").textContent();
  await r.locator("[data-handover-to]").selectOption(T); await r.locator("[data-act-reason]").fill("Leaving the firm (Sample)");
  const dialogAxe = await axe(r); await shot(r, "W8-handover-dialog");
  await r.locator("[data-handover-confirm]").click();
  const toast = await r.locator("[data-toaster]", { hasText: "open items moved" }).textContent({ timeout: 15_000 }).catch(() => null);
  await t.goto(`${BASE}/tasks`); await tasksPage(t);
  const tHas = await t.locator("[data-task-row]", { hasText: `${tag} (Sample)` }).filter({ hasText: "Hand-over" }).count();
  await shot(t, "W8-case-manager-my-tasks");
  ok("J-75 W8: Deactivate shows \"has 3 open items\" (AG1-LEAVER: all open work, here 3 tasks); Hand over and deactivate to the Case Manager says \"3 open items moved to <Case Manager>\"; the Case Manager's My Tasks lists the 3; the colleague is deactivated",
    (count ?? "").includes("has 3 open items") && (toast ?? "").includes(`3 open items moved to ${T_NAME}.`) && tHas === 3 && sql(`select status from platform_staff where id = '${LEAVER}'`) === "DEACTIVATED", { count, toast, tHas });

  // W9 access, and the next capability's first step
  const listAxe = await axe(t);
  ok("J-75 W9: axe 0 serious on My Tasks and on the hand-over dialog (1440 px)", !listAxe.length && !dialogAxe.length, { listAxe, dialogAxe });
  await panel(o, `/front-office/leads/${LEAD}`);
  ok("J-75 W9 end: the Case Officer is back on the lead's page, where R1.76's notes start (next capability's first step)", (await o.locator("[data-record-task-add]").count()) === 1);
  ok("J-75: no page error", !errors.length, errors);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
