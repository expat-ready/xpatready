// AG1-LEAVER (R1.75; AG-1-48, AG-1-49, AG-1-50, AG-4-54, AG-4-55): the Deactivate dialog hands all of a leaver's open work
// over in one screen, walked in a browser on an isolated copy (its own database and port, never :4400), keyboard only,
// with the database read underneath. Each check has a pass and a fail.
//   AG1D-1  AG-1-48: a leaver with tasks, leads, cases and bookings → the dialog lists each kind with its count and notes
//           ("Only host" for a type they host alone), the picker pre-selected with the colleague on most of their open
//           cases and why; fail: the leaver and a colleague whose keys do not cover all of it are not offered (AG-1-49).
//   AG1D-2  keyboard only: reason typed, "Hand over and deactivate" by Enter → toast "<name> is deactivated. N open items
//           moved to <colleague>." with what still needs a person; tasks, leads, cases and the free booking are the
//           colleague's; fail: the sole-host type is named as needing a person, nothing cancelled.
//   AG1D-3  AG-1-50 skip: "Deactivate and leave them unassigned" by keyboard → toast "… moved to the Unassigned lists.";
//           Unassigned tasks, Unassigned cases and Unassigned leads show "From <name>"; fail: an item that was never the
//           leaver's carries no tag.
//   AG1D-5  break F2 / review I3: a deactivated person with a booking no one was free for → their panel says what is
//           still with them, and "Hand over their work" (keyboard) moves it once the colleague is free; fail: before
//           that it stays with them, never cancelled, and once handed over the panel no longer lists it.
//   AG1D-4  access: axe 0 serious with the dialog open at 1440, 1024 and 375 px, no sideways scroll; no page error.
// Usage (from prototype/):
//   zsh studio/tools/isolated.sh rt_ag1d 4436 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ag1_leaver_dialog_browser.ts 4436 xr_studio_rt_ag1d
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh rt_ag1d 4436 stop)
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4436), process.argv[3] ?? "xr_studio_rt_ag1d"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n").filter((l) => l.trim() && !/^(SET|INSERT|UPDATE)\b/.test(l))[0]?.trim() ?? "";
const signIn = async (actorId: string): Promise<string> => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId, secondStep: true }) });
  const j = await r.json() as { token?: string; detail?: string };
  if (j.token) return j.token;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${j.detail}`); process.exit(2);
};

// ------------------------------------------------------------------------------------------------ the copy: Sample people and work
const FA = sql("select id from platform_firm where key = 'sample-firm'");
const R = sql("select id from platform_staff where actor_id = 'user-R'");
const W = sql("select id from workspace order by id limit 1");
rawSql(`insert into fo_sales_setup (firm_id) values ('${FA}') on conflict do nothing`);
const tag = randomUUID().slice(0, 4);
let n = 0;
const person = (key: string, role: string, licensed = false) => {
  const id = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), '${FA}', '${key}-${tag}@ag1d.example.com', 'Sample ${key} ${tag}', 'ag1d-${key}-${tag}', 'ACTIVE', now()) returning id`);
  rawSql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${FA}', '${id}', '${role}', 'seed:ag1d')`);
  if (licensed) rawSql(`insert into platform_staff_credential (id, firm_id, staff_id, representative_type, licensing_body, licence_number, updated_by, updated_at) values (gen_random_uuid(), '${FA}', '${id}', 'RCIC', 'CICC', 'R8${tag.replace(/[^0-9]/g, "1").padEnd(4, "1").slice(0, 4)}${++n}', 'seed:ag1d', now())`);
  return { id, name: `Sample ${key} ${tag}`, actor: `ag1d-${key}-${tag}` };
};
const task = (assignee: string, title: string) => sql(`insert into plat_task (firm_id, host_type, title, assignee_staff_id, assigned_by, priority, status, created_by) values ('${FA}', 'firm', '${title}', '${assignee}', 'staff:${R}', 'MEDIUM', 'OPEN', 'staff:${R}') returning id`);
const lead = (owner: string | null) => {
  const p = sql(`insert into fo_person (firm_id, given_names, family_name, language, created_by, updated_at) values ('${FA}', 'Lead${++n}${tag}', 'Sample', 'en', 'seed:ag1d', now()) returning id`);
  return sql(`insert into fo_lead (firm_id, person_id, door, source, owner_staff_id, created_by, updated_at) values ('${FA}', '${p}', 'MANUAL', 'Sample', ${owner ? `'${owner}'` : "null"}, 'seed:ag1d', now()) returning id`);
};
const numberOf = (leadId: string) => sql(`select number from fo_lead where id = '${leadId}'`);
const caseWith = (team: [string, "OFFICER" | "LEAD_REPRESENTATIVE"][]) => {
  const k = ++n, fp = randomUUID(), cl = randomUUID(), cs = randomUUID(), num = `C-2026-8${tag.replace(/[^0-9]/g, "2").slice(0, 2)}${String(k).padStart(2, "0")}`;
  rawSql(`set session_replication_role = replica;
    insert into fo_person (id, firm_id, given_names, family_name, language, created_by, updated_at) values ('${fp}', '${FA}', 'Client${k}', 'Sample', 'en', 'seed:ag1d', now());
    insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ('${cl}', '${W}', 'sample-firm', '${FA}', ${8000 + Math.floor(Math.random() * 900) * 10 + k}, 'Client ${k} Sample', 'PERSON', '${fp}', 'seed:ag1d');
    insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id, client_id) values ('${cs}', '${W}', gen_random_uuid(), 'user-P', 'user-O', '${num}', 'sample-firm', '${FA}', '${cl}');
    ${team.map(([who, role]) => `insert into case_team_member (id, firm_id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), '${FA}', '${W}', '${cs}', '${who}', '${role}', 'seed:ag1d');`).join("\n")}
    set session_replication_role = origin;`);
  return { id: cs, number: num };
};
const type = (slug: string, hosts: string[]) => sql(`insert into fo_consultation_type (id, firm_id, slug, name, modes, host_staff_ids, minutes, updated_at) values (gen_random_uuid(), '${FA}', '${slug}', 'Sample ${slug}', '{PHONE}', array[${hosts.map((h) => `'${h}'`).join(",")}]::uuid[], 30, now()) returning id`);
const hoursAllWeek = (staffId: string) => { for (let d = 0; d < 7; d++) rawSql(`insert into fo_availability (id, firm_id, staff_id, weekday, start_minute, end_minute, time_zone) values (gen_random_uuid(), '${FA}', '${staffId}', ${d}, 0, 1440, 'UTC')`); };
const booking = (typeId: string, host: string, hoursAhead: number) => sql(`insert into fo_booking (id, firm_id, type_id, staff_id, mode, starts_at, ends_at, visitor_time_zone, updated_at)
  values (gen_random_uuid(), '${FA}', '${typeId}', '${host}', 'PHONE', date_trunc('hour', now()) + interval '${hoursAhead} hours', date_trunc('hour', now()) + interval '${hoursAhead} hours 30 minutes', 'UTC', now()) returning id`);
const statusOf = (staff: string) => sql(`select status from platform_staff where id = '${staff}'`);

// AG1D-1/2: a leaver on every kind; the colleague shares both their cases (the suggestion), is licensed and free.
const L = person("leaver", "CASE_MANAGER", true), C = person("colleague", "CASE_MANAGER", true), BF = person("billing", "BILLING_FINANCE");
const lTasks = [task(L.id, `Leaver work 1 ${tag}`), task(L.id, `Leaver work 2 ${tag}`)], lLeads = [lead(L.id), lead(L.id)];
const lCases = [caseWith([[L.actor, "OFFICER"], [L.actor, "LEAD_REPRESENTATIVE"], [C.actor, "OFFICER"]]), caseWith([[L.actor, "OFFICER"], [C.actor, "OFFICER"]])];
hoursAllWeek(C.id);
const shared = type(`ag1d-shared-${tag}`, [L.id, C.id]), alone = type(`ag1d-alone-${tag}`, [L.id]);
const lBooking = booking(shared, L.id, 50);
// AG1D-3: a second leaver skips; a lead nobody owned before stays untagged.
const S = person("skipper", "CASE_OFFICER");
const sTask = task(S.id, `Skipped work ${tag}`), sLead = lead(S.id), sCase = caseWith([[S.actor, "OFFICER"]]), never = lead(null);
// AG1D-5: the colleague is busy at the booking's time when the person leaves.
const M = person("later", "CASE_MANAGER");
const shared2 = type(`ag1d-shared2-${tag}`, [M.id, C.id]);
const mBooking = booking(shared2, M.id, 60), cBusy = booking(shared2, C.id, 60);
const tR = await signIn("user-R");

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (width = 1440): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((tk) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tk, expiresAt: Date.now() + 3_600_000 })); }, tR);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const deactivate = async (p: Page, who: { id: string }) => {
  await p.goto(`${BASE}/platform/team?person=${who.id}`); await p.locator("[data-deactivate]").focus({ timeout: 60_000 }); await p.keyboard.press("Enter");
  await p.locator("[data-handover-count], [data-act-confirm]:not([disabled])").first().waitFor({ timeout: 30_000 });
};
/** Tabs from where the cursor is until the element with the attribute has it (keyboard only), at most 20 presses. */
const tabTo = async (p: Page, attr: string) => { for (let i = 0; i < 20; i++) { if (await p.evaluate((a) => document.activeElement?.hasAttribute(a) ?? false, attr)) return true; await p.keyboard.press("Tab"); } return false; };
const toastText = async (p: Page, starts: string) => { const t = p.locator("[data-toaster]", { hasText: starts }).first();
  return t.waitFor({ timeout: 20_000 }).then(async () => (await t.textContent())?.slice((await t.textContent())!.indexOf(starts)) ?? null, () => null); };
const axe = async (p: Page, where: string) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze())
  .violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${where}: ${v.id} ${v.nodes[0]?.target?.join(" ")}`);

try {
  // ---------------------------------------------------------------- AG1D-1 the lists, the picker and the suggestion
  const p = await tab(); await deactivate(p, L);
  const kinds = await p.locator("[data-handover-kind]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-handover-kind")}:${e.getAttribute("data-count")}`));
  const notes = (await p.locator("[data-handover-notes] li").allTextContents()).join(" | ");
  const offered = await p.locator("[data-handover-to] option").allTextContents();
  const chosen = await p.locator("[data-handover-to]").inputValue();
  const hint = await p.locator("text=Suggested:").first().textContent().catch(() => null);
  ok("AG1D-1 AG-1-48/49: tasks, leads, cases and bookings listed with counts and the \"Only host\" note; the picker pre-selects the colleague on most open cases, with why; fail: the leaver and a colleague whose keys do not cover the work are not offered",
    ["tasks:2", "leads:2", "cases:2", "bookings:1"].every((k) => kinds.includes(k)) && notes.includes("Only host") && chosen === C.id
      && !!hint?.includes("already on 2 of") && offered.includes(C.name) && !offered.includes(L.name) && !offered.includes(BF.name),
    { kinds, notes, chosen: chosen === C.id ? "colleague" : chosen, hint, offeredLeaver: offered.includes(L.name), offeredBilling: offered.includes(BF.name) });

  // ---------------------------------------------------------------- AG1D-4 access with the dialog open (this one has every kind)
  const bad: string[] = [], wide: string[] = [];
  for (const w of [1440, 1024, 375]) {
    const pw = w === 1440 ? p : await tab(w); if (w !== 1440) await deactivate(pw, L);
    bad.push(...await axe(pw, `${w}px`));
    if (await pw.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) wide.push(`${w}px`);
    if (w !== 1440) await pw.context().close();
  }

  // ---------------------------------------------------------------- AG1D-2 keyboard only: hand over
  await p.locator("[data-handover-to]").focus();
  const reach = await tabTo(p, "data-act-reason"); await p.keyboard.type("Leaving the firm (Sample)");
  const reach2 = await tabTo(p, "data-handover-confirm"); await p.keyboard.press("Enter");
  const said = await toastText(p, `${L.name} is deactivated.`);
  const after = {
    status: statusOf(L.id),
    tasks: sql(`select string_agg(distinct coalesce(assignee_staff_id::text, 'none'), ',') from plat_task where id in ('${lTasks.join("','")}')`),
    leads: sql(`select string_agg(distinct coalesce(owner_staff_id::text, 'none'), ',') from fo_lead where id in ('${lLeads.join("','")}')`),
    officers: sql(`select count(*) from case_team_member where case_id in ('${lCases.map((c) => c.id).join("','")}') and ended_at is null and user_id = '${C.actor}' and role = 'OFFICER'`),
    leftWithLeaver: sql(`select count(*) from case_team_member where case_id in ('${lCases.map((c) => c.id).join("','")}') and ended_at is null and user_id = '${L.actor}'`),
    booking: sql(`select staff_id::text || ':' || status from fo_booking where id = '${lBooking}'`),
    cancelled: sql(`select count(*) from fo_booking where staff_id in ('${L.id}', '${C.id}') and status = 'CANCELLED' and type_id in ('${shared}', '${alone}')`),
  };
  ok("AG1D-2 keyboard only: reason, then \"Hand over and deactivate\" by Enter → toast names how many moved to the colleague and that the sole-host type still needs a person; tasks, leads, case officer slots and the free booking are the colleague's; fail: nothing is left with the leaver, nothing cancelled",
    reach && reach2 && !!said && said.includes(`moved to ${C.name}.`) && /\d+ open items? moved/.test(said) && said.includes("still need") && said.includes("Only host")
      && after.status === "DEACTIVATED" && after.tasks === C.id && after.leads === C.id && after.officers === "2" && after.leftWithLeaver === "0"
      && after.booking.startsWith(`${C.id}:`) && after.cancelled === "0",
    { reach, reach2, said, after: { ...after, tasks: after.tasks === C.id, leads: after.leads === C.id, booking: after.booking.startsWith(`${C.id}:`) } });

  // ---------------------------------------------------------------- AG1D-3 skip: the Unassigned lists say whose it was
  await deactivate(p, S);
  await p.locator("[data-handover-to]").focus();
  const reach3 = await tabTo(p, "data-act-reason"); await p.keyboard.type("Leaving (Sample)");
  await p.locator("[data-act-reason]").focus();
  // Shift+Tab back to "Deactivate and leave them unassigned" (it sits before the confirm button).
  let reach4 = false; for (let i = 0; i < 20 && !reach4; i++) { await p.keyboard.press("Tab"); reach4 = await p.evaluate(() => document.activeElement?.hasAttribute("data-handover-unassign") ?? false); }
  await p.keyboard.press("Enter");
  const said3 = await toastText(p, `${S.name} is deactivated.`);
  const from = `From ${S.name}`;
  await p.goto(`${BASE}/tasks?tab=unassigned`);
  const taskRow = p.locator(`[data-task-row="${sTask}"]`);
  const taskTag = await taskRow.locator("[data-handed-from]").textContent({ timeout: 30_000 }).catch(() => null);
  await p.goto(`${BASE}/tasks?tab=cases`);
  const caseTag = await p.locator(`[data-case-row="${sCase.id}"] [data-handed-from]`).textContent({ timeout: 30_000 }).catch(() => null);
  await p.goto(`${BASE}/front-office/leads?view=unassigned`);
  const leadTag = await p.locator(`[data-lead-row="${numberOf(sLead)}"] [data-handed-from]`).textContent({ timeout: 30_000 }).catch(() => null);
  const neverTag = await p.locator(`[data-lead-row="${numberOf(never)}"]`).waitFor({ timeout: 10_000 }).then(() => p.locator(`[data-lead-row="${numberOf(never)}"] [data-handed-from]`).count(), () => -1);
  ok("AG1D-3 AG-1-50: \"Deactivate and leave them unassigned\" by keyboard → toast \"… moved to the Unassigned lists.\"; Unassigned tasks, cases and leads show \"From <name>\"; fail: a lead that was never theirs has no tag",
    reach3 && reach4 && !!said3 && said3.includes("moved to the Unassigned lists.") && statusOf(S.id) === "DEACTIVATED"
      && taskTag === from && caseTag === from && leadTag === from && neverTag === 0,
    { reach3, reach4, said3, taskTag, caseTag, leadTag, neverTag });

  // ---------------------------------------------------------------- AG1D-5 what is still with them, handed over later
  const dm = await fetch(`${BASE}/api/platform/staff/${M.id}/deactivate`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${tR}` }, body: JSON.stringify({ reason: "Leaving (Sample)", work: { to: C.id } }) });
  const stayed = { status: dm.status, host: sql(`select staff_id::text || ':' || status from fo_booking where id = '${mBooking}'`) };
  rawSql(`update fo_booking set status = 'CANCELLED', cancel_reason = 'Sample: freed for the check' where id = '${cBusy}'`);   // the colleague is free now
  await p.goto(`${BASE}/platform/team?person=${M.id}`);
  const left = await p.locator("[data-left-kind]").first().waitFor({ timeout: 30_000 }).then(() => p.locator("[data-left-kind]").allTextContents(), () => [] as string[]);
  await p.locator("[data-left-handover]").focus({ timeout: 30_000 }).catch(() => undefined); await p.keyboard.press("Enter");
  await p.locator("[data-handover-to]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  const title = (await p.getByRole("dialog", { name: `Hand over ${M.name}'s open work` }).count()) === 1 ? `Hand over ${M.name}'s open work` : null, reasonShown = await p.locator("[data-act-reason]").count();
  await p.locator("[data-handover-to]").focus(); await p.keyboard.press("Tab").catch(() => undefined);
  const reach5 = await tabTo(p, "data-handover-confirm"); await p.locator("[data-handover-to]").selectOption(C.id); await p.locator("[data-handover-confirm]").focus(); await p.keyboard.press("Enter");
  const said5 = await toastText(p, `${M.name}'s work:`);
  const moved5 = sql(`select staff_id::text from fo_booking where id = '${mBooking}'`);
  const gone = await p.locator("[data-left-work]").waitFor({ state: "detached", timeout: 15_000 }).then(() => true, () => false);
  ok("AG1D-5 break F2 / review I3: the panel lists what is still with a deactivated person; \"Hand over their work\" (keyboard, no reason asked) moves the booking once the colleague is free; fail: before that it stayed with them, not cancelled, and afterwards the panel no longer lists it",
    stayed.status === 200 && stayed.host.startsWith(`${M.id}:`) && !stayed.host.endsWith("CANCELLED") && left.some((x) => x.startsWith("Future bookings: 1"))
      && title === `Hand over ${M.name}'s open work` && reasonShown === 0 && reach5 && !!said5 && said5.includes(`1 open item moved to ${C.name}.`) && moved5 === C.id && gone,
    { stayed: { status: stayed.status, withLeaver: stayed.host.startsWith(`${M.id}:`) }, left, title, reasonShown, reach5, said5, movedToColleague: moved5 === C.id, gone });

  ok("AG1D-4 access: axe 0 serious with the hand-over dialog open at 1440, 1024 and 375 px, no sideways scroll", !bad.length && !wide.length, { bad, wide });
  ok("AG1D: no page error", !errs.length, errs);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
