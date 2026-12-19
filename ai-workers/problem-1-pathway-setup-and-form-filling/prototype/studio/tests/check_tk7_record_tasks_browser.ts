// PF-29f part p5 (concept screens/tk-tasks/concept.md r2.1 BR-9, BR-8's Edit…, BR-3; R1.75): the Tasks panel on the lead,
// prospect, client and case pages and Add a task, walked in a browser on an isolated copy (its own database and port, never
// :4400), with the API and the database read underneath. A pass and a fail for each:
//   TK7-P1  pure: a due date typed "22 Nov", "2026-11-22", "22/11/2026" or "Nov 22 2026" reads as that day (no year: the
//           next one); "31 Feb", "13/13/2026" and "tomorrowish" are refused;
//   TK7-1   BR-9 lead: Add a task (title, typed due date and time, High, given to the Case Officer) → in the panel, in the
//           database on the person with the lead as context and the zone named, and in the officer's My Tasks; fail: a
//           201-character title is stopped on its field (focus there, nothing sent), and one the server refuses ("①") too;
//   TK7-2   BR-9 prospect: lists every task on its person (the lead-time one names its lead); fail: another person's task is
//           not listed;
//   TK7-3   BR-9 client and case pages: the panel lists the record's task and Add a task puts one on it; fail: with no
//           firm staff sign-in the case page offers it inline and lists nothing;
//   TK7-4   BR-8 Edit… (title, due, priority) from the panel saves with the version; fail: a person without :edit has no
//           Edit…, and Read-only has no Add a task;
//   TK7-5   GET /api/platform/tasks/on: a record the reader cannot see is 404, another firm's too, a bad id 422;
//   TK7-6   keyboard and access: Add a task reached and sent by keyboard, focus back on the new task's title; axe 0 serious on
//           the lead page with the dialog open and on the panel at 375 and 1440 px, no sideways scroll; p4's /tasks and its
//           Unassigned cases with record tasks and a real case listed: axe 0 serious, every row action on screen.
// Sample firms and Sample people only. US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh tk7 4805 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_tk7_record_tasks_browser.ts 4805 xr_studio_tk7
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh tk7 4805 stop)
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { call, openCase, yearsAgo } from "../acceptance/lib/m3.ts";
import { parseDay, parseTime } from "../web/src/modules/platform/tasks/contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4805), process.argv[3] ?? "xr_studio_tk7"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n").filter((l) => l.trim() && !/^(SET|INSERT)\b/.test(l))[0]?.trim() ?? "";
type Ans = { status: number; body: Record<string, unknown> | null; text: string };
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: Record<string, unknown> | null = null; try { j = JSON.parse(text) as Record<string, unknown>; } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (who: { actorId?: string; email?: string }, firmKey = "sample-firm"): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, ...who, secondStep: true });
  if (typeof r.body?.token === "string") return r.body.token;
  console.error(`STOP  local sign-in refused for ${JSON.stringify(who)} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};

// ------------------------------------------------------------------------------------------------ pure (Node)
{
  const t = "2026-12-03";
  const got = ["22 Nov", "2026-11-22", "22/11/2026", "Nov 22 2026", "5 Dec", "22 November 2026", "22-11-2026", "2026/11/22"].map((s) => parseDay(s, t));
  const bad = ["31 Feb 2026", "13/13/2026", "tomorrowish", "2026-02-30", "1 Jan 1999", "22 Mayonnaise"].map((s) => parseDay(s, t));
  const times = ["9:30", "09:30", "17:30", "0930"].map(parseTime), badTimes = ["24:00", "9:60", "noon"].map(parseTime);
  ok("TK7-P1 UXL-13: \"22 Nov\" (no year: the next one), \"2026-11-22\", \"22/11/2026\", \"Nov 22 2026\" read as days; fail: \"31 Feb\", \"13/13/2026\", words and years outside 2000-2100 are refused",
    got.join() === "2027-11-22,2026-11-22,2026-11-22,2026-11-22,2026-12-05,2026-11-22,2026-11-22,2026-11-22" && bad.every((b) => b === null)
      && times.join() === "09:30,09:30,17:30,09:30" && badTimes.every((b) => b === null), { got, bad, times, badTimes });
}

// ------------------------------------------------------------------------------------------------ the copy: Sample records
const FA = sql("select id from platform_firm where key = 'sample-firm'");
const staffId = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}'`);
const [R, O] = [staffId("user-R"), staffId("user-O")];
const roEmail = `reader-${randomUUID().slice(0, 6)}@tk7.example.com`;
sql(`with p as (insert into platform_staff (id, firm_id, email, display_name, status, updated_at) values (gen_random_uuid(), '${FA}', '${roEmail}', 'Sample reader', 'ACTIVE', now()) returning id)
     insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) select gen_random_uuid(), '${FA}', id, 'READ_ONLY', 'seed:tk7' from p returning staff_id`);
const [tR, tO, tRO, tS] = [await signIn({ actorId: "user-R" }), await signIn({ actorId: "user-O" }), await signIn({ email: roEmail }), await signIn({ actorId: "user-S" }, "sample-solo")];
const tag = randomUUID().slice(0, 4);
const person = (given: string) => sql(`insert into fo_person (id, firm_id, given_names, family_name, created_by, updated_at) values (gen_random_uuid(), '${FA}', '${given}', 'Sample', 'seed:tk7', now()) returning id`);
const lead = (p: string, state = "OPEN") => sql(`insert into fo_lead (id, firm_id, number, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${FA}', 'L-' || floor(random() * 90000 + 10000)::text, '${p}', 'MANUAL', 'Phone call', '${R}', '${state}', ${state === "ENGAGED" ? `now(), 'staff:${R}'` : "null, null"}, 'seed:tk7', now()) returning id`);
const P1 = person(`Ana${tag}`), L1 = lead(P1);
const P2 = person(`Ben${tag}`), L2 = lead(P2, "ENGAGED"), stage = sql(`select id from fo_stage where firm_id = '${FA}' and pipeline = 'INDIVIDUAL' and kind = 'ACTIVE' order by sort_order limit 1`);
const PR = sql(`insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at) values (gen_random_uuid(), '${FA}', 'P-' || floor(random() * 90000 + 10000)::text, '${L2}', 'INDIVIDUAL', '${stage}', '${P2}', '${P2}', '${R}', 'seed:tk7', now()) returning id`);
// A real case (and its client) opened through the API, as check_a24_2_case_list_browser.ts does.
const comboId = () => sql("select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id)");
if (!comboId()) { const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A"); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const opened = await openCase(comboId(), [{ role: "principal", name: `Sample Tasks ${tag}`, dob: yearsAgo(40) }], { representative: null, caseOfficers: ["user-O"] });
const KASE = opened.id, CL = sql(`select client_id from runtime_case where id = '${KASE}'`);
const task = async (t: string, host: Record<string, unknown>, title: string, extra: Record<string, unknown> = {}) => {
  const r = await api(t, "POST", "/platform/tasks", { host, title, ...extra });
  if (r.status !== 201) { console.error(`STOP  could not add a task: ${r.status} ${r.text.slice(0, 300)}`); process.exit(2); }
  return r.body as { id: string; version: number };
};

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string | null, width = 1440, actor?: string): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript(([tk, a]) => {
    if (tk && !sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tk, expiresAt: Date.now() + 3_600_000 }));
    if (a) localStorage.setItem("xr-actor", a);
  }, [token, actor ?? null] as const);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const panelAt = async (p: Page, path: string) => { await p.goto(`${BASE}${path}`); await p.locator("[data-record-tasks]").waitFor({ timeout: 60_000 }); await p.locator("[data-record-tasks] [data-record-tasks-count], [data-record-tasks-no-session], [data-record-tasks] [role=alert]").first().waitFor({ timeout: 60_000 }); };
const said = (p: Page) => p.locator("[data-record-tasks-said]").first().textContent({ timeout: 15_000 });
const axe = async (p: Page, where: string) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze())
  .violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${where}: ${v.id}`);

try {
  // TK7-1 BR-9 on a lead
  const pl = await tab(tR); await panelAt(pl, `/front-office/leads/${L1}`);
  await pl.locator("[data-record-task-add]").click(); await pl.locator("[data-add-task]").waitFor();
  await pl.locator("[data-add-task-title]").fill("x".repeat(201));
  let posts = 0; pl.on("request", (r) => { if (r.method() === "POST" && r.url().endsWith("/api/platform/tasks")) posts++; });
  await pl.locator("[data-add-task-save]").click(); await pl.waitForTimeout(300);
  const longErr = await pl.getByText("Write what needs doing (up to 200 characters)").count(), longFocus = await pl.evaluate(() => document.activeElement?.hasAttribute("data-add-task-title"));
  await pl.locator("[data-add-task-title]").fill("①");
  await pl.locator("[data-add-task-save]").click(); await pl.waitForTimeout(1200);
  const serverErr = await pl.locator("[data-add-task] [role=alert]").first().textContent().catch(() => null), postsAfterServer = posts;
  const title = `Call about the job offer ${tag}`;
  await pl.locator("[data-add-task-title]").fill(title);
  await pl.locator("[data-add-task-day]").fill("22 Nov 2030"); await pl.locator("[data-add-task-time]").fill("17:30");
  await pl.locator("[data-add-task-priority]").selectOption("HIGH"); await pl.locator("[data-add-task-to]").selectOption(O);
  const dayHint = await pl.locator("[data-add-task]").getByText(/Fri,? 22 Nov 2030/).count();
  await pl.locator("[data-add-task-save]").click();
  const added = await said(pl), row = sql(`select host_type || '|' || host_id || '|' || context_type || '|' || context_id || '|' || priority || '|' || assignee_staff_id || '|' || (due_zone is not null) from plat_task where title = '${title}'`);
  // The panel says "Task added." at once and then reads its list again: wait for the new task there (a fixed count raced
  // the re-read on a loaded runner, merge-queue run 47464241272: inPanel 0 with the task saved), then count it once.
  const shownInPanel = await pl.locator("[data-record-task]", { hasText: title }).first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const inPanel = shownInPanel ? await pl.locator("[data-record-task]", { hasText: title }).count() : 0, focusOnNew = await pl.waitForFunction((t) => document.activeElement?.textContent === t, title, { timeout: 5_000 }).then(() => true, () => false);
  const po = await tab(tO); await po.goto(`${BASE}/tasks`); await po.locator("[data-tasks-page] table").waitFor({ timeout: 60_000 });
  const inMine = await po.locator("[data-task-row]", { hasText: title }).waitFor({ timeout: 15_000 }).then(() => 1, () => 0);
  ok("TK7-1 BR-9: Add a task on a lead (typed \"22 Nov 2030\", 17:30, High, given to the Case Officer) → in the panel with focus on it, on the person with the lead as context and a zone, and in the officer's My Tasks; fail: a 201-character title and a refused \"①\" are stopped on the field, nothing saved",
    longErr >= 1 && longFocus === true && postsAfterServer === 1 && !!serverErr && dayHint === 1 && added === "Task added." && row === `fo_person|${P1}|LEAD|${L1}|HIGH|${O}|true` && inPanel === 1 && focusOnNew && inMine === 1
      && sql(`select count(*) from plat_task where title in ('${"x".repeat(201)}', '①')`) === "0", { inPanel, focusOnNew, inMine, longErr, longFocus, postsAfterServer, dayHint, added, row });

  // TK7-2 BR-9 on a prospect: every task on its person
  const leadTime = await task(tR, { type: "fo_person", id: P2, contextType: "LEAD", contextId: L2 }, `Lead-time call ${tag}`);
  const prTime = await task(tR, { type: "fo_person", id: P2, contextType: "PROSPECT", contextId: PR }, `Send the proposal ${tag}`);
  const other = await task(tR, { type: "fo_person", id: P1, contextType: "LEAD", contextId: L1 }, `Not this person ${tag}`);
  const pp = await tab(tR); await panelAt(pp, `/front-office/prospects/${PR}`);
  const prRows = await pp.locator("[data-record-task]").evaluateAll((els) => els.map((e) => e.getAttribute("data-record-task")));
  const leadCtx = await pp.locator(`[data-record-task="${leadTime.id}"] [data-record-task-context]`).textContent().catch(() => null);
  // p5a review r1 I1: a duplicate merge moves the lead to the surviving person; the task stays on the merged person's id.
  const P3 = person(`Cy${tag}`), L3 = lead(P3), P4 = person(`Cyrus${tag}`), merged = await task(tR, { type: "fo_person", id: P3, contextType: "LEAD", contextId: L3 }, `Before the merge ${tag}`);
  sql(`update fo_person set merged_into_id = '${P4}', merged_at = now() where id = '${P3}'; update fo_lead set person_id = '${P4}' where id = '${L3}' returning id`);
  await panelAt(pp, `/front-office/leads/${L3}`);
  const afterMerge = await pp.locator(`[data-record-task="${merged.id}"]`).count();
  ok("TK7-2 BR-9: the prospect's panel lists every task on its person, the lead-time one naming its lead; a lead whose person was merged into another still lists its task; fail: another person's task is not listed",
    prRows.includes(leadTime.id) && prRows.includes(prTime.id) && !prRows.includes(other.id) && /Lead L-\d+/.test(leadCtx ?? "") && afterMerge === 1, { prRows, leadCtx, afterMerge });

  // TK7-3 BR-9 on the client and case pages
  const onCase = await task(tR, { type: "case", id: KASE }, `File the forms ${tag}`), onClient = await task(tR, { type: "case_client", id: CL }, `Ask for the passport ${tag}`);
  const pc = await tab(tR); await panelAt(pc, `/clients/${CL}`);
  const clientRows = await pc.locator("[data-record-task]").evaluateAll((els) => els.map((e) => e.getAttribute("data-record-task")));
  await pc.locator("[data-record-task-add]").click(); await pc.locator("[data-add-task-title]").fill(`Book the call ${tag}`); await pc.keyboard.press("Enter");
  const clientAdded = await said(pc);
  // UI-9: the case's tasks are on Submission and fees.
  const pk = await tab(tR, 1440, "user-O"); await panelAt(pk, `/cases/${KASE}/submission`);
  const caseRows = await pk.locator("[data-record-task]").evaluateAll((els) => els.map((e) => e.getAttribute("data-record-task")));
  const pn = await tab(null, 1440, "user-O"); await panelAt(pn, `/cases/${KASE}/submission`);
  const noSession = await pn.locator("[data-record-tasks-no-session]").count(), noRows = await pn.locator("[data-record-task]").count();
  ok("TK7-3 BR-9: the client page lists its task and Add a task (sent with Enter) puts one on the client; the case page lists the case's task; fail: with no firm staff sign-in the case page offers it inline and lists nothing",
    clientRows.includes(onClient.id) && !clientRows.includes(onCase.id) && clientAdded === "Task added." && sql(`select count(*) from plat_task where host_type = 'case_client' and host_id = '${CL}' and title = 'Book the call ${tag}'`) === "1"
      && caseRows.includes(onCase.id) && !caseRows.includes(onClient.id) && noSession === 1 && noRows === 0, { clientRows, clientAdded, caseRows, noSession, noRows });

  // TK7-4 Edit… (BR-8)
  await pl.locator(`[data-record-task="${prTime.id}"]`).count();
  const mine = sql(`select id from plat_task where title = '${title}'`);
  await pl.locator(`[data-record-task="${mine}"] [data-record-task-open]`).click(); await pl.locator("[data-task-panel-edit]").click(); await pl.locator("[data-add-task]").waitFor();
  const kept = await pl.locator("[data-add-task-day]").inputValue(), keptTime = await pl.locator("[data-add-task-time]").inputValue();
  await pl.locator("[data-add-task-title]").fill(`${title} (moved)`); await pl.locator("[data-add-task-day]").fill("2030-11-25"); await pl.locator("[data-add-task-priority]").selectOption("URGENT");
  await pl.locator("[data-add-task-save]").click();
  const edited = await pl.locator("[data-record-tasks-said]", { hasText: "Task changed." }).textContent({ timeout: 15_000 }).catch(async () => `not saved: ${await pl.locator("[data-add-task] [role=alert], [data-add-task-error]").allTextContents()}`), after = sql(`select title || '|' || priority || '|' || version || '|' || to_char(due_at at time zone due_zone, 'YYYY-MM-DD HH24:MI') from plat_task where id = '${mine}'`);
  const pro = await tab(tRO); await panelAt(pro, `/front-office/leads/${L1}`).catch(() => undefined);
  const roAdd = await pro.locator("[data-record-task-add]").count();
  const roOpen = await pro.locator("[data-record-task-open]").first().click().then(() => pro.locator("[data-task-panel]").waitFor({ timeout: 10_000 })).then(() => true, () => false);
  const roEdit = await pro.locator("[data-task-panel-edit]").count();
  // p5a review r1 nit 1 and I2: Save with nothing changed sends nothing (no new version); the calendar fills the typed field.
  await pl.locator(`[data-record-task="${mine}"] [data-record-task-open]`).click(); await pl.locator("[data-task-panel-edit]").click(); await pl.locator("[data-add-task]").waitFor();
  await pl.locator("[data-add-task-pick]").fill("2030-12-01");
  const picked = await pl.locator("[data-add-task-day]").inputValue(), pickedHint = await pl.locator("[data-add-task]").getByText(/Sun,? 1 Dec 2030/).count();
  await pl.locator("[data-add-task-day]").fill("2030-11-25");
  let patches = 0; pl.on("request", (r) => { if (r.method() === "PATCH") patches++; });
  await pl.locator("[data-add-task-save]").click(); await pl.locator("[data-add-task]").waitFor({ state: "detached" }); await pl.waitForTimeout(500);
  const versionAfterNoop = sql(`select version from plat_task where id = '${mine}'`);
  ok("TK7-4 BR-8: Edit… opens the task as it is (22 Nov 2030, 17:30) and saves title, due and priority with its version; the calendar fills the typed date; Save with nothing changed sends nothing; fail: Read-only has no Add a task and no Edit…",
    kept === "2030-11-22" && keptTime === "17:30" && edited === "Task changed." && after === `${title} (moved)|URGENT|2|2030-11-25 17:30` && roAdd === 0 && roEdit === 0
      && picked === "2030-12-01" && pickedHint === 1 && patches === 0 && versionAfterNoop === "2", { kept, keptTime, edited, after, roAdd, roOpen, roEdit, picked, pickedHint, patches, versionAfterNoop });

  // TK7-5 the route's refusals
  const hidden = await api(tO, "GET", `/platform/tasks/on?type=fo_person&id=${P1}&contextType=LEAD&contextId=${randomUUID()}`);
  const otherFirm = await api(tS, "GET", `/platform/tasks/on?type=case_client&id=${CL}`), badId = await api(tR, "GET", "/platform/tasks/on?type=case&id=nope");
  const firmType = await api(tR, "GET", `/platform/tasks/on?type=firm&id=${FA}`), seen = await api(tR, "GET", `/platform/tasks/on?type=case&id=${KASE}`);
  ok("TK7-5 GET /platform/tasks/on: a seen record lists its tasks (with its label); fail: a lead that is not this person's 404, another firm's client 404, a bad id and the firm type 422",
    seen.status === 200 && Array.isArray(seen.body?.items) && hidden.status === 404 && otherFirm.status === 404 && badId.status === 422 && firmType.status === 422,
    { seen: seen.status, hidden: hidden.status, otherFirm: otherFirm.status, badId: badId.status, firmType: firmType.status });

  // TK7-6 keyboard and access
  const serious: string[] = [], wide: string[] = [];
  for (const w of [375, 1440]) {
    const p = await tab(tR, w); await panelAt(p, `/front-office/leads/${L1}`);
    serious.push(...await axe(p, `${w} panel`));
    if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) wide.push(`${w}`);
    // p4's /tasks with record tasks and a real case listed (links in the folded line; the case queue's Take it on screen).
    for (const q of ["", "?tab=cases"]) {
      await p.goto(`${BASE}/tasks${q}`); await p.locator("[data-tasks-page] table, [data-tasks-empty], [data-cases-empty]").first().waitFor({ timeout: 60_000 });
      serious.push(...await axe(p, `${w} /tasks${q}`));
      const out = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-task-done], [data-task-take], [data-case-take]")].filter((b) => b.getBoundingClientRect().right > window.innerWidth + 1).length);
      if (out || await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) wide.push(`${w} /tasks${q}: ${out}`);
    }
    await p.goto(`${BASE}/front-office/leads/${L1}`); await p.locator("[data-record-tasks-count]").waitFor({ timeout: 60_000 });
    await p.locator("[data-record-task-add]").focus(); await p.keyboard.press("Enter"); await p.locator("[data-add-task]").waitFor();
    serious.push(...await axe(p, `${w} dialog`));
    const t = `By keyboard ${w} ${tag}`;
    await p.keyboard.type(t); await p.keyboard.press("Enter");
    await p.locator("[data-record-tasks-said]").waitFor({ timeout: 15_000 }); await p.waitForTimeout(600);
    const at = await p.evaluate(() => document.activeElement?.textContent ?? "");
    if (at !== t) serious.push(`${w} focus after add: ${at.slice(0, 40)}`);
    await p.context().close();
  }
  ok("TK7-6 keyboard and access: Add a task opened and sent by keyboard (focus starts on the title, ends on the new task); axe 0 serious on the panel and the dialog at 375 and 1440 px, no sideways scroll",
    !serious.length && !wide.length, { serious, wide });
  // TK7-7 break p5a r1 M2, M3: Edit… after someone else's change says so and Reload reads it again, then Save works; after
  // Done the task folds away and focus goes to the panel's heading.
  const racing = await task(tR, { type: "fo_person", id: P1, contextType: "LEAD", contextId: L1 }, `Raced edit ${tag}`);
  const px = await tab(tR); await panelAt(px, `/front-office/leads/${L1}`);
  await px.locator(`[data-record-task="${racing.id}"] [data-record-task-open]`).click(); await px.locator("[data-task-panel-edit]").click(); await px.locator("[data-add-task]").waitFor();
  await api(tR, "PATCH", `/platform/tasks/${racing.id}`, { version: racing.version, priority: "LOW" });
  await px.locator("[data-add-task-title]").fill(`Raced edit ${tag} (mine)`); await px.locator("[data-add-task-save]").click();
  const conflict = await px.locator("[data-add-task-error]").textContent({ timeout: 15_000 }).catch(() => null), reloadOffered = await px.locator("[data-add-task-reload]").count();
  // Break p5a r1 re-check R1: Reload only reads (no PATCH re-sent) and says so.
  let reloadPatches = 0; px.on("request", (r) => { if (r.method() === "PATCH") reloadPatches++; });
  if (reloadOffered) { await px.locator("[data-add-task-reload]").click(); await px.locator("[data-add-task-error]", { hasText: "Reloaded" }).waitFor({ timeout: 15_000 }).catch(() => undefined); await px.waitForTimeout(800); }
  const reloadSaid = await px.locator("[data-add-task-error]").textContent().catch(() => null), patchesOnReload = reloadPatches;
  const reloadedPriority = await px.locator("[data-add-task-priority]").inputValue();
  await px.locator("[data-add-task-title]").fill(`Raced edit ${tag} (mine)`); await px.locator("[data-add-task-save]").click();
  const savedAfter = await px.locator("[data-record-tasks-said]", { hasText: "Task changed." }).count().then(async (n) => n || await px.locator("[data-record-tasks-said]", { hasText: "Task changed." }).waitFor({ timeout: 15_000 }).then(() => 1, () => 0));
  const raced = sql(`select title || '|' || priority || '|' || version from plat_task where id = '${racing.id}'`);
  await px.waitForTimeout(800);
  await px.locator(`[data-record-task="${racing.id}"] [data-record-task-done]`).click({ timeout: 15_000 }).catch(() => undefined);
  await px.locator("[data-record-tasks-said]", { hasText: "Task done." }).waitFor({ timeout: 15_000 }).catch(() => undefined); await px.waitForTimeout(800);
  const focusAfterDone = await px.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName ?? "none");
  ok("TK7-7 break p5a r1 M2, M3, re-check R1: Edit… over someone else's change says \"This task changed\" with Reload; Reload reads it (Low), sends no change and says \"Reloaded\"; the next Save keeps both changes; after Done the task folds away and focus is on the panel's heading; fail: no second 409, focus never on the page body",
    /changed/i.test(conflict ?? "") && reloadOffered === 1 && reloadedPriority === "LOW" && patchesOnReload === 0 && /^Reloaded/.test(reloadSaid ?? "") && savedAfter === 1 && raced === `Raced edit ${tag} (mine)|LOW|3` && focusAfterDone === "record-tasks-h",
    { conflict, reloadOffered, reloadedPriority, patchesOnReload, reloadSaid, savedAfter, raced, focusAfterDone });

  // TK7-8 break p5a r1 re-check R2, R3: tasks a reader may not read never push out the ones they may (the cap counts
  // readable rows, read in batches); the calendar beside the typed date is not a keyboard stop.
  const oRoles = rawSql(`select string_agg(quote_literal(role), ',') from platform_role_grant where staff_id = '${O}'`)?.split("\n").map((l) => l.trim()).find((l) => l.startsWith("'")) ?? "''";
  const held = (rawSql(`select role || '|' || permission_key from platform_role_permission where role in (${oRoles}) and permission_key in ('agent/task:view.all', 'agent/task:assign')`) ?? "").split("\n").map((l) => l.trim()).filter((l) => /\|agent\//.test(l));
  let crowd: { mine: boolean; more: unknown; n: number } = { mine: false, more: null, n: -1 };
  try {
    rawSql(`delete from platform_role_permission where role in (${oRoles}) and permission_key in ('agent/task:view.all', 'agent/task:assign')`);
    rawSql(`insert into plat_task (id, firm_id, host_type, host_id, title, status, priority, assignee_staff_id, assigned_by, created_by, due_at, due_zone, version, created_at, updated_at)
      select gen_random_uuid(), '${FA}', 'case', '${KASE}', 'Crowd ${tag} ' || g, 'OPEN', 'MEDIUM', '${R}', 'staff:${R}', 'staff:${R}', timestamp '2029-01-01' + g * interval '1 minute', 'UTC', 1, now(), now() from generate_series(1, 205) g`);
    const oMine = await task(tR, { type: "case", id: KASE }, `O's own ${tag}`, { assigneeStaffId: O, due: { date: "2031-01-01", time: null, zone: "UTC" } });
    const r = await api(tO, "GET", `/platform/tasks/on?type=case&id=${KASE}`);
    const items = (r.body?.items ?? []) as { id: string }[];
    crowd = { mine: items.some((x) => x.id === oMine.id), more: r.body?.more, n: items.length };
  } finally {
    for (const h of held) { const [role, key] = h.split("|"); rawSql(`insert into platform_role_permission (role, permission_key) values ('${role}', '${key}') on conflict do nothing`); }
    rawSql(`update plat_task set status = 'CANCELLED', cancel_reason = 'tk7 crowd seed', version = version + 1 where host_type = 'case' and host_id = '${KASE}' and title like 'Crowd ${tag} %'`);
  }
  const pk2 = await tab(tR); await panelAt(pk2, `/front-office/leads/${L1}`);
  await pk2.locator("[data-record-task-add]").click(); await pk2.locator("[data-add-task]").waitFor();
  await pk2.locator("[data-add-task-day]").focus(); await pk2.keyboard.press("Tab");
  const afterDay = await pk2.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute("data-add-task-time") !== null ? "time" : document.activeElement?.outerHTML.slice(0, 60) ?? "none");
  await pk2.context().close();
  ok("TK7-8 break p5a r1 re-check R2, R3: without view.all, 205 sooner tasks the Case Officer cannot read do not push out the one assigned to them (listed); Tab from the typed date goes to the time; fail: their task missing, or the calendar a keyboard stop",
    crowd.mine && held.length > 0 && afterDay === "time", { crowd, held, afterDay });
  // TK7-9 Copilot on #4799 and review p5a r3 nits: after Take it on a case the cursor is on the next case's Take it (or the
  // notice), never lost; a Reload that fails keeps the task panel open and says so; Read-only reads "You can view these tasks".
  const officerless = () => {
    const W = randomUUID(), cl = randomUUID(), k = randomUUID();
    sql(`insert into workspace (id, key, label) values ('${W}', 'tk7-${W.slice(0, 8)}', 'TK7 (Sample)') returning id`);
    sql(`set session_replication_role = replica; insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ('${cl}', '${W}', 'sample-firm', '${FA}', ${60000 + Math.floor(Math.random() * 9999)}, 'Client TK7 (Sample)', 'PERSON', gen_random_uuid(), 'seed:tk7');
       insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id, client_id, status, created_at) values ('${k}', '${W}', gen_random_uuid(), 'user-P', 'user-O', 'C-2026-${String(60000 + Math.floor(Math.random() * 9999))}', 'sample-firm', '${FA}', '${cl}', 'OPEN', '2019-01-01T00:00:00Z') returning id`);
    return k;
  };
  const K1 = officerless(); officerless();
  const pq = await tab(tR); await pq.goto(`${BASE}/tasks?tab=cases`); await pq.locator(`[data-case-row="${K1}"] [data-case-take]`).click({ timeout: 60_000 });
  await pq.locator("[data-case-said]").waitFor({ timeout: 15_000 });
  const caseFocus = await pq.waitForFunction(() => { const a = document.activeElement; return !!a && (a.hasAttribute("data-case-take") || !!a.querySelector("[data-case-said]")); }, null, { timeout: 5_000 }).then(() => true, () => false);
  const mineT = await task(tR, { type: "case", id: KASE }, `Reload ${tag}`, { assigneeStaffId: R });
  await pq.goto(`${BASE}/tasks`); await pq.locator(`[data-task-row="${mineT.id}"] [data-task-open]`).click({ timeout: 60_000 }); await pq.locator(`[data-task-panel="${mineT.id}"]`).waitFor();
  await pq.route(`**/api/platform/tasks/${mineT.id}/complete`, (r) => r.fulfill({ status: 409, contentType: "application/problem+json", body: JSON.stringify({ status: 409, title: "Changed", detail: "Someone changed this task since you opened it.", code: "STALE" }) }), { times: 1 });
  await pq.locator("[data-task-panel-done]").click(); await pq.locator("[data-task-panel-reload]").waitFor({ timeout: 10_000 });
  await pq.route(`**/api/platform/tasks/${mineT.id}`, (r) => r.request().method() === "GET" ? r.fulfill({ status: 500, contentType: "application/problem+json", body: JSON.stringify({ status: 500, title: "Server error", detail: "Could not read the task." }) }) : r.fallback(), { times: 1 });
  await pq.locator("[data-task-panel-reload]").click(); await pq.waitForTimeout(800);
  const reloadFail = { panel: await pq.locator(`[data-task-panel="${mineT.id}"]`).count(), words: await pq.locator("[data-task-panel-error]").textContent().catch(() => null) };
  await pq.context().close();
  const pro9 = await tab(tRO); await panelAt(pro9, `/front-office/leads/${L1}`);
  const viewOnly = await pro9.locator("[data-record-tasks-view-only]").count();
  const pown9 = await tab(tR); await panelAt(pown9, `/front-office/leads/${L1}`);
  const viewOnlyR = await pown9.locator("[data-record-tasks-view-only]").count();
  await pro9.context().close(); await pown9.context().close();
  ok("TK7-9 Copilot #4799, review p5a r3: after Take it on a case the cursor is on the next Take it or the notice; a Reload that fails keeps the panel open with the server's words; Read-only reads \"You can view these tasks\" on the record; fail: the Owner, who can act, does not",
    caseFocus && reloadFail.panel === 1 && (reloadFail.words ?? "").includes("Could not read the task.") && viewOnly === 1 && viewOnlyR === 0, { caseFocus, reloadFail, viewOnly, viewOnlyR });
  ok("TK7: no page error", !errs.length, errs);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
