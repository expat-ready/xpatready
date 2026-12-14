// qa milestone golden journeys, GJ re-walk 14 Dec (a): GJ13 "Staff off-boarding", walked by SCREENS as the Sample firm's
// Owner, with the leaver's own browser open and the colleague's, on an isolated copy (never :4400), live AI off, US$0.
// The builder checks prove the parts (check_ag1_leaver_handover, check_ag1_leaver_dialog_browser, check_ag11_deact,
// check_ij2/ij3, qa's check_qa_6409 (d)); this proves the journey as one person sees it, by mouse clicks:
//   o1 Team › the leaver's row › Deactivate: the dialog lists their open work (tasks, leads, cases) and pre-selects the
//      colleague on their cases, with why; a person who cannot take it is not offered;
//   o2 fail: "Hand over and deactivate" with no reason is refused in words in the dialog, and nothing changes underneath;
//   o3 with a reason, a DOUBLE click on "Hand over and deactivate": the toast names what moved; underneath the leaver is
//      DEACTIVATED once (one audit line), tasks, the lead and the case officer slot are the colleague's;
//   o4 the leaver's own open tab: their next click (Cases) is refused in plain words and no runtime read answers 200;
//      their platform session answers 401;
//   o5 the colleague's browser: My tasks lists both handed tasks, and the case opens (200);
//   o6 never given work again: Team › Inactive lists the leaver; deactivating another person does not offer the leaver;
//   o7 the Team page with the leaver's panel: no sideways scroll at 1024 and 1440 px, axe 0 serious; no page error;
//   o8 the walk ends at the next capability's first step (R1.5 staff, a replacement): "Invite people" opens its panel.
// Run from prototype/:
//   zsh studio/tools/isolated.sh qa_gj13 4475 start --ttl 30 PLATFORM_IDENTITY=local AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa_gj13 4475 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_gj13_offboarding_screens.ts qa_gj13 4475
import "reflect-metadata";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME, PORT] = [process.argv[2] ?? "qa_gj13", Number(process.argv[3] ?? 4475)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.QA_SHOTS ?? "/tmp";
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n").filter((l) => l.trim() && !/^(SET|INSERT|UPDATE)\b/.test(l))[0]?.trim() ?? "";
const signIn = async (actorId: string): Promise<string> => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId, secondStep: true }) });
  const j = await r.json() as { token?: string; detail?: string };
  if (j.token) return j.token;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${j.detail}`); process.exit(2);
};

// ------------------------------------------------------------------ Sample people and work (SQL, the parts not under test)
const FA = sql("select id from platform_firm where key = 'sample-firm'");
const R = sql("select id from platform_staff where actor_id = 'user-R'");
const W = sql("select id from workspace order by id limit 1");
rawSql(`insert into fo_sales_setup (firm_id) values ('${FA}') on conflict do nothing`);
const tag = randomUUID().slice(0, 4);
let n = 0;
const person = (key: string, role: string) => {
  const id = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), '${FA}', '${key}-${tag}@gj13.example.com', 'Sample ${key} ${tag}', 'gj13-${key}-${tag}', 'ACTIVE', now()) returning id`);
  rawSql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${FA}', '${id}', '${role}', 'seed:gj13')`);
  return { id, name: `Sample ${key} ${tag}`, actor: `gj13-${key}-${tag}` };
};
const task = (assignee: string, title: string) => sql(`insert into plat_task (firm_id, host_type, title, assignee_staff_id, assigned_by, priority, status, created_by) values ('${FA}', 'firm', '${title}', '${assignee}', 'staff:${R}', 'MEDIUM', 'OPEN', 'staff:${R}') returning id`);
const lead = (owner: string) => {
  const p = sql(`insert into fo_person (firm_id, given_names, family_name, language, created_by, updated_at) values ('${FA}', 'Lead${++n}${tag}', 'Sample', 'en', 'seed:gj13', now()) returning id`);
  return sql(`insert into fo_lead (firm_id, person_id, door, source, owner_staff_id, created_by, updated_at) values ('${FA}', '${p}', 'MANUAL', 'Sample', '${owner}', 'seed:gj13', now()) returning id`);
};
// A real case (released Visitor visa, opened by the Owner through the API: case opening is not under test here), with the
// leaver and the colleague put on its team by SQL.
const STUDIO = join(import.meta.dirname, "..", "..");
const openable = async (tok: string) => ((await (await fetch(`${BASE}/api/runtime/openable`, { headers: { "x-staff-session": tok } })).json()) as { combination: string; combination_id?: string; startable: boolean }[] ?? []).find((r) => /Visitor visa/.test(r.combination) && r.startable);
const caseWith = async (tok: string, team: [string, "OFFICER" | "LEAD_REPRESENTATIVE"][]) => {
  let vv = await openable(tok);
  if (!vv) { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), String(PORT), DBNAME], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 }); vv = await openable(tok); }
  const r = await fetch(`${BASE}/api/runtime/cases`, { method: "POST", headers: { "content-type": "application/json", "x-staff-session": tok }, body: JSON.stringify({ combinationId: vv?.combination_id, reference: `QA-GJ13-${tag}`, clientActor: "user-P", principal: { displayName: "Sample Client GJ13" } }) });
  const id = ((await r.json()) as { id?: string }).id ?? "";
  if (!id) { console.error(`STOP  the Sample case could not be opened (${r.status})`); process.exit(2); }
  rawSql(team.map(([who, role]) => `insert into case_team_member (id, firm_id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), '${FA}', '${W}', '${id}', '${who}', '${role}', 'seed:gj13');`).join("\n"));
  return { id };
};
const statusOf = (staff: string) => sql(`select status from platform_staff where id = '${staff}'`);

const L = person("leaver", "CASE_MANAGER"), C = person("colleague", "CASE_MANAGER"), BF = person("billing", "BILLING_FINANCE");
const O = person("other", "CASE_MANAGER");
const lTasks = [task(L.id, `GJ13 leaver task 1 ${tag}`), task(L.id, `GJ13 leaver task 2 ${tag}`)], lLead = lead(L.id);
task(O.id, `GJ13 other task ${tag}`);
const [tR, tL, tC] = [await signIn("user-R"), await signIn(L.actor), await signIn(C.actor)];
const lCase = await caseWith(tR, [[L.actor, "OFFICER"], [C.actor, "OFFICER"]]);

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width = 1440): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((tk) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tk, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const settle = async (p: Page) => { await p.waitForLoadState("networkidle").catch(() => undefined); await p.waitForTimeout(500); };
const body = async (p: Page) => (await p.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ");
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `qa-gj13-${name}.png`), fullPage: true }).catch(() => undefined);
const openPerson = async (p: Page, who: { name: string }, view = "") => {
  await p.goto(`${BASE}/platform/team${view}`); await settle(p);
  await p.getByText(who.name).first().click(); await settle(p);
};

try {
  // The leaver is at work: their own tab on My tasks.
  const pl = await tab(tL); await pl.goto(`${BASE}/tasks`); await settle(pl);
  const leaverSees = (await body(pl)).includes(`GJ13 leaver task 1 ${tag}`);

  // ---------------------------------------------------------------- o1 the Owner opens the leaver and Deactivate
  const p = await tab(tR);
  await openPerson(p, L);
  await p.locator("[data-deactivate]").click();
  await p.locator("[data-handover-count]").waitFor({ timeout: 30_000 });
  const kinds = await p.locator("[data-handover-kind]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-handover-kind")}:${e.getAttribute("data-count")}`));
  const offered = await p.locator("[data-handover-to] option").allTextContents();
  const chosen = await p.locator("[data-handover-to]").inputValue();
  const hint = await p.getByText("Suggested:").first().textContent().catch(() => null);
  const chosenOnCase = sql(`select count(*) from case_team_member m join platform_staff s on s.actor_id = m.user_id where m.case_id = '${lCase.id}' and m.ended_at is null and s.id = '${chosen || "00000000-0000-0000-0000-000000000000"}'`) === "1";
  await shot(p, "o1-dialog");
  ok("o1 pass: Team › the leaver › Deactivate lists their open work (tasks 2, leads 1, cases 1), a colleague on their case pre-selected with why; fail: the leaver and the billing person are not offered",
    leaverSees && ["tasks:2", "leads:1", "cases:1"].every((k) => kinds.includes(k)) && chosenOnCase && chosen !== L.id && !!hint && offered.includes(C.name) && !offered.includes(L.name) && !offered.includes(BF.name),
    { leaverSees, kinds, chosenOnCase, hint, offered });
  // The Owner chooses the colleague themselves (two people share the case; the suggestion may be either).
  await p.locator("[data-handover-to]").selectOption(C.id);

  // ---------------------------------------------------------------- o2 no reason
  await p.locator("[data-handover-confirm]").click(); await settle(p);
  const e2 = (await p.locator("[data-act-error]").textContent({ timeout: 10_000 }).catch(() => "")) ?? "";
  await shot(p, "o2-no-reason");
  ok("o2 fail: \"Hand over and deactivate\" with no reason is refused in words in the dialog; the leaver stays active and keeps the tasks",
    e2.length > 5 && /reason/i.test(e2) && statusOf(L.id) === "ACTIVE" && sql(`select count(*) from plat_task where assignee_staff_id = '${L.id}'`) === "2", { e2, status: statusOf(L.id) });

  // ---------------------------------------------------------------- o3 reason, then a double click
  await p.locator("[data-act-reason]").fill("Leaving the firm (Sample, qa GJ13)");
  await p.locator("[data-handover-confirm]").dblclick();
  const toast = await p.locator("[data-toaster]", { hasText: `${L.name} is deactivated.` }).first().textContent({ timeout: 20_000 }).catch(() => null);
  await settle(p); await shot(p, "o3-done");
  const under = {
    status: statusOf(L.id),
    deactLines: sql(`select count(*) from audit_event where action = 'platform.staff.deactivated' and entity_key = '${L.id}'`),
    tasks: sql(`select string_agg(distinct coalesce(assignee_staff_id::text, 'none'), ',') from plat_task where id in ('${lTasks.join("','")}')`),
    lead: sql(`select coalesce(owner_staff_id::text, 'none') from fo_lead where id = '${lLead}'`),
    leaverSlots: sql(`select count(*) from case_team_member where case_id = '${lCase.id}' and ended_at is null and user_id = '${L.actor}'`),
    colleagueSlots: sql(`select count(*) from case_team_member where case_id = '${lCase.id}' and ended_at is null and user_id = '${C.actor}'`),
  };
  ok("o3 pass: a double click on \"Hand over and deactivate\" → the toast names what moved to the colleague; DEACTIVATED with ONE audit line; tasks and the lead are the colleague's; nothing is left with the leaver on the case",
    !!toast && toast.includes(`moved to ${C.name}`) && under.status === "DEACTIVATED" && under.deactLines === "1" && under.tasks === C.id && under.lead === C.id
      && under.leaverSlots === "0" && Number(under.colleagueSlots) >= 1,
    { toast, ...under, tasks: under.tasks === C.id, lead: under.lead === C.id });

  // ---------------------------------------------------------------- o4 the leaver's next click
  const sent: { path: string; status: number }[] = [];
  pl.on("response", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/")) sent.push({ path: `${r.request().method()} ${u.pathname}`, status: r.status() }); });
  await pl.getByRole("link", { name: /^Cases/ }).first().click(); await settle(pl); await pl.waitForTimeout(1500);
  const w4 = await body(pl);
  const runtime = sent.filter((s) => s.path.includes("/api/runtime/"));
  const me = await fetch(`${BASE}/api/platform/me`, { headers: { authorization: `Bearer ${tL}` } });
  await shot(pl, "o4-leaver-refused");
  ok("o4 fail: the leaver's next click (Cases) is refused in plain words, no runtime read answers 200, and their platform session answers 401",
    runtime.length > 0 && runtime.every((s) => s.status !== 200) && runtime.some((s) => s.status === 401) && /sign-in is no longer valid/i.test(w4) && me.status === 401,
    { runtime: runtime.slice(0, 6), words: w4.slice(0, 200), me: me.status });

  // ---------------------------------------------------------------- o5 the colleague
  const pc = await tab(tC); await pc.goto(`${BASE}/tasks`); await settle(pc);
  const w5 = await body(pc);
  let caseStatus = 200, caseN = 0; const caseCalls: string[] = [];
  pc.on("response", (r) => { const u = new URL(r.url()).pathname; if (u.startsWith("/api/runtime/cases")) caseCalls.push(`${u.replace(/[0-9a-f-]{36}/g, ":id")} ${r.status()}`); if (u.startsWith(`/api/runtime/cases/${lCase.id}`)) { caseN++; if (r.status() !== 200) caseStatus = r.status(); } });
  await pc.goto(`${BASE}/cases/${lCase.id}`); await settle(pc); await pc.waitForTimeout(1000);
  const opened = !/could not be opened/i.test(await body(pc));
  await shot(pc, "o5-colleague");
  ok("o5 pass: the colleague's My tasks lists both handed tasks, and the leaver's case opens for them (every case call 200, no \"could not be opened\")",
    w5.includes(`GJ13 leaver task 1 ${tag}`) && w5.includes(`GJ13 leaver task 2 ${tag}`) && caseN > 0 && caseStatus === 200 && opened, { opened, caseN, t1: w5.includes(`GJ13 leaver task 1 ${tag}`), t2: w5.includes(`GJ13 leaver task 2 ${tag}`), caseStatus, caseCalls: caseCalls.slice(0, 6) });

  // ---------------------------------------------------------------- o6 never given work again
  await p.goto(`${BASE}/platform/team`); await settle(p);
  const inactiveChip = p.getByRole("button", { name: /^Inactive/ }).or(p.getByRole("tab", { name: /^Inactive/ })).or(p.getByRole("link", { name: /^Inactive/ })).first();
  await inactiveChip.click().catch(() => undefined); await settle(p);
  const w6 = await body(p);
  await shot(p, "o6-inactive");
  await openPerson(p, O);
  await p.locator("[data-deactivate]").click();
  await p.locator("[data-handover-count]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  const offered6 = await p.locator("[data-handover-to] option").allTextContents();
  await p.getByRole("button", { name: "Cancel" }).click(); await settle(p);
  ok("o6 fail: Team › Inactive lists the leaver; deactivating another person does not offer the leaver; that person stays active after Cancel",
    w6.includes(L.name) && offered6.length > 1 && !offered6.includes(L.name) && statusOf(O.id) === "ACTIVE", { inInactive: w6.includes(L.name), offered6, other: statusOf(O.id) });

  // ---------------------------------------------------------------- o7 sizes and access
  for (const width of [1024, 1440]) {
    const pw = await tab(tR, width); await openPerson(pw, L, "?view=inactive");
    const wide = await pw.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const serious = (await new AxeBuilder({ page: pw }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ${v.nodes[0]?.target?.join(" ")}`);
    ok(`o7 pass: the Team page at ${width} px, no sideways scroll, axe 0 serious`, wide <= 1 && serious.length === 0, { wide, serious });
    await pw.context().close();
  }

  // ---------------------------------------------------------------- o8 the next capability's first step
  await p.goto(`${BASE}/platform/team`); await settle(p);
  await p.locator("[data-invite-open]").click(); await settle(p);
  const invite = (await p.getByLabel(/email/i).count()) > 0;
  await shot(p, "o8-invite");
  ok("o8 pass: the walk ends at R1.5's first step: \"Invite people\" opens its panel with an email field", invite);
  ok("no page error during the walk", errs.length === 0, errs.slice(0, 5));
} catch (e) {
  ok("the walk ran to its end", false, String(e).slice(0, 500));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
