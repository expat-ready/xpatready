// J-95 (map row 95, R1.95: custom fields and saved views), written by the third qa lane (30 Nov) BEFORE the row's parts
// merge, so item-proof.yml walks it on main when the part carrying `Completes: R1.95` merges (part 5, PF-22s's Views
// menu). It walks firm A's Owner (the Admin persona: holds agent/custom-field:manage and agent/prospect:configure-pipeline),
// a Case Manager (the Agent persona: neither key) and a Case Officer, by screens where they will exist, with the API and
// database underneath, on an isolated copy (its own database and port, never :4400).
// Done when (CAPABILITIES R1.95), word for word as the steps; the walk is the PF-22s concept draft's §1 acceptance walk
// (#3862, screens/PF-22s/concept-draft.md; boards in design/):
//   "An Admin adds a field (type, required)"  W1: Settings › Custom fields (/platform/custom-fields): the Owner adds the
//                                   required "Choose one" field "Referral partner" (Maple Law, Northgate Legal) to prospects;
//                                   an Agent is refused (screen words and 403).
//   "shown on the record"           W2: the Agent fills it on a prospect's page (the record panel, Edit fields); left
//                                   blank, the save is not blocked: "Saved. 1 required field is still empty." and the field
//                                   marked "Required, not filled in" (warn, Lead 14 on #3862); a wrong value is still refused.
//   "and in filters"                W3: the Agent filters the Pipeline List by it (More filters › Referral partner is
//                                   Maple Law): only that prospect; underneath GET …/prospects?cf.referral_partner=…
//   "a saved view keeps its filters per person"  W4: the Agent saves the filter as a view; it reopens with its filter
//                                   applied; a colleague does not see it; W5: the Owner shares a view with the firm, the
//                                   Agent may not share (403, "Sharing with the firm needs an Owner or Admin.").
//   "a field in use is not removed without a confirm"  W6: the Owner archives the field: without a confirm 409
//                                   FIELD_IN_USE naming the count; the screen's confirm names "1 prospect"; "Keep the field"
//                                   changes nothing; "Archive field" archives it, the value kept.
//   Gate A ends at the next step a person takes (P-348): W7: the archived field leaves the record panel and More
//                                   filters, and the Agent's view opens with "1 filter part no longer applies" and the
//                                   rest of the list shown.
// Parts (BACKLOG PF-22a, PF-22v, PF-22s; the builder's split): part 1 #3639 (the tables, ready), part 2 #3860 (PF-22a's
// routes, draft), part 3 #3861 (PF-22v's views and the cf.* filter, draft), parts 4-5 PF-22s (Settings and the record
// panel; the Views menu; concept #3862 not yet approved, no PR). Each failing step names its part (P-606). Screen copy
// and paths are the concept draft's (§4, §5); where the approved concept changes them, this journey follows the concept.
// Where a screen is missing, the step's data is made through the part's route instead (said as "stand-in"), so each
// later step is scored on its own part. Sample values only (a run tag in every name); US$0, no model call, no live mail.
// Field types and the limit of 50 are Sample (PF-22a question 8). Run from prototype/ (HEADED=1 opens a visible browser):
//   zsh studio/tools/isolated.sh j95 4495 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j95 4495 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_95.ts j95 4495
import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { platformAuditWorkspaceId } from "../../api/src/platform/audit/audit-event.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../../api/src/platform/settings.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const [NAME, PORT] = [process.argv[2] ?? "j95", Number(process.argv[3] ?? 4495)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n").map((l) => l.trim()).find((l) => l && !/^(BEGIN|COMMIT|ROLLBACK|INSERT \d+ \d+|UPDATE \d+|DELETE \d+)$/.test(l)) ?? "";
const run = `${Date.now().toString(36)}${randomUUID().slice(0, 4)}`;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other journeys
const api = async (t: string, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${t}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = null; try { b = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: b, text };
};
const CF = "/platform/custom-fields", SV = "/platform/saved-views", LIST = "fo.pipeline.individual";
const P1 = "part 1 #3639", P2 = "part 2 #3860 (PF-22a routes)", P3 = "part 3 #3861 (PF-22v views, cf.* filter)", P4 = "part 4 (PF-22s Settings and record panel; concept #3862, no PR)", P5 = "part 5 (PF-22s Views menu; no PR; Completes: R1.95)";
const note = (s: string) => console.log(`  note: stand-in: ${s}`);
const text = async (p: Page, ms = 1500) => { await p.waitForTimeout(ms); return (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " "); };
const hasTable = (t: string) => sql(`select count(*) from information_schema.tables where table_schema = current_schema() and table_name = '${t}'`) === "1";
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));

try {
  // ------------------------------------------------------------------------------------------------ setup (Sample)
  await seedSampleFirms(db);
  const fo = await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "system:test", workspaceId: await platformAuditWorkspaceId(db as never) });
  const staff = (actor: string) => { const [id, email] = sql(`select id || '|' || email from platform_staff where actor_id = '${actor}'`).split("|"); return { id, email }; };
  const R = staff("user-R"), T = staff("user-T"), O = staff("user-O");   // Owner (Admin persona); Case Manager (Agent); Case Officer
  const signIn = async (email: string) => {
    const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
    const b = (await r.json()) as { token?: string; detail?: string }; if (b.token) return b.token;
    console.error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`); process.exit(2);
  };
  const tok = { R: await signIn(R.email), T: await signIn(T.email), O: await signIn(O.email) };
  const prospect = (given: string, owner: string) => {
    const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', '${given}${run}', 'Sample', 'j95.${given.toLowerCase()}.${run}@example.com', 'seed:J-95', now()) returning id`);
    sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${A}', '${pid}', 'MANUAL', 'WEBSITE', '${owner}', 'ENGAGED', now(), 'seed:J-95', 'seed:J-95', now())`);
    const id = sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
      select gen_random_uuid(), '${A}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${A}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${pid}', '${pid}', '${owner}', 'seed:J-95', now() from fo_lead l where l.person_id = '${pid}' returning id`);
    sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'seed:J-95' from fo_prospect where id = '${id}'`);
    return { id, name: `${given}${run} Sample`, given: `${given}${run}` };
  };
  const ana = prospect("Ana", T.id), bo = prospect("Bo", T.id);
  ok("J-95 setup: the Sample firm, its Owner, a Case Manager and a Case Officer signed in, two prospects of the Case Manager", !!A && fo.failed.length === 0 && !!ana.id && !!bo.id);
  ok(`J-95 setup (${P1}): the three tables a firm's fields, values and views live in exist`, hasTable("plat_custom_field") && hasTable("plat_custom_value") && hasTable("plat_saved_view"));
  const pageAs = async (t: string): Promise<Page> => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
    await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), t);
    return ctx.newPage();
  };
  const owner = await pageAs(tok.R), agent = await pageAs(tok.T);
  const LABEL = `Referral partner ${run}`;
  const tables = hasTable("plat_custom_field") && hasTable("plat_custom_value");
  const fieldRow = () => !tables ? "" : sql(`select coalesce((select id::text || '|' || key || '|' || type::text || '|' || required::text || '|' || coalesce(archived_at::text, '') || '|' || coalesce(options::text, '') from plat_custom_field where firm_id = '${A}' and label = '${LABEL}'), '')`);

  // ------------------------------------------------------------------------- W1: the Owner adds a required field (Settings)
  await owner.goto(`${BASE}/platform/custom-fields`);
  await text(owner);
  const add = owner.getByRole("button", { name: /^Add( a)? (custom )?field/i }).first();
  if (await add.count()) {
    await add.click();
    const panel = owner.getByRole("dialog").last();
    await panel.getByLabel(/^(Label|Name)/i).first().fill(LABEL);
    const type = panel.getByLabel(/^Type/i).first();
    await type.selectOption({ label: "Choose one" }).catch(() => panel.getByRole("radio", { name: "Choose one" }).check().catch(() => undefined));
    // One input per choice on the board ("Choice 1", "+ Add a choice"); a single choices box as a fallback.
    const c1 = panel.getByLabel(/^Choice 1/i).first();
    if (await c1.count()) {
      await c1.fill("Maple Law");
      if (!(await panel.getByLabel(/^Choice 2/i).count())) await panel.getByRole("button", { name: /Add a choice/i }).first().click().catch(() => undefined);
      await panel.getByLabel(/^Choice 2/i).first().fill("Northgate Legal").catch(() => undefined);
    } else await panel.getByLabel(/Choices?/i).first().fill("Maple Law\nNorthgate Legal").catch(() => undefined);
    await panel.getByLabel(/Required/i).first().check().catch(() => undefined);
    await panel.getByRole("button", { name: /^(Add|Save)( field)?$/i }).last().click().catch(() => undefined);
    await owner.waitForTimeout(1500);
  }
  const listed = (await text(owner, 300)).includes(LABEL);
  ok(`J-95 W1 pass (screen, ${P4}): on Settings › Custom fields the Owner adds the required "Choose one" field ${LABEL} (Maple Law, Northgate Legal) to prospects; the list shows it`,
    listed && /\|SELECT\|true\|\|.*Maple Law.*Northgate Legal/.test(fieldRow()), fieldRow() || "no field");
  if (!fieldRow()) {
    const r = await api(tok.R, "POST", CF, { kind: "fo_prospect", label: LABEL, type: "SELECT", required: true, options: ["Maple Law", "Northgate Legal"] });
    note(`the field added through ${P2}'s route (POST /api/platform/custom-fields answered ${r.status})`);
  }
  const [FID, KEY] = fieldRow().split("|");
  const live = () => fieldRow().split("|")[4] === "";   // not archived
  ok(`J-95 W1 pass (${P2}, underneath): the field is stored for prospects, type SELECT, required, with its two choices`, !!FID && /\|SELECT\|true\|\|.*Maple Law.*Northgate Legal/.test(fieldRow()), fieldRow() || "no field");
  const byAgent = await api(tok.T, "POST", CF, { kind: "fo_prospect", label: `Budget ${run}`, type: "NUMBER" });
  await agent.goto(`${BASE}/platform/custom-fields`);
  const agentSees = await text(agent);
  ok(`J-95 W1 fail (${P2}): the Case Manager (no agent/custom-field:manage) is refused adding a field (403)`, byAgent.status === 403, [byAgent.status, byAgent.text.slice(0, 120)]);
  ok(`J-95 W1 fail (screen, ${P4}): on Settings › Custom fields the Case Manager reads "Only an Owner or Admin…" and is offered no Add`,
    /Only an Owner or Admin/i.test(agentSees) && (await agent.getByRole("button", { name: /^Add( a)? (custom )?field/i }).count()) === 0, agentSees.slice(0, 160));

  // ------------------------------------------------------------------------- W2: the Agent fills it on the record
  // Warn, don't block (Lead 14 on #3862, 4 Dec; Lead 15 on #4876: W2 changes with the behaviour, in PF-22s part 4's PR): a
  // required field left blank is saved as blank and marked; a wrong value is still refused with its words.
  await agent.goto(`${BASE}/front-office/prospects/${ana.id}`);
  await text(agent);
  const editF = agent.getByRole("button", { name: /Edit (custom )?fields/i }).first();
  let blankWarned = false, filled = false;
  if (await editF.count()) {
    await editF.click();
    const panel = agent.getByRole("dialog").last();
    await panel.getByRole("button", { name: /^Save/ }).last().click().catch(() => undefined);
    await agent.waitForTimeout(1500);
    const t = await text(agent, 300);
    blankWarned = t.includes("Saved. 1 required field is still empty.") && t.includes("Required, not filled in") && (await agent.getByRole("dialog").count()) === 0;
    await editF.click().catch(() => undefined);
    const again = agent.getByRole("dialog").last();
    const f = again.getByLabel(new RegExp(LABEL)).first();
    await f.selectOption({ label: "Maple Law" }).catch(() => again.getByRole("radio", { name: "Maple Law" }).check().catch(() => undefined));
    await again.getByRole("button", { name: /^Save/ }).last().click().catch(() => undefined);
    await agent.waitForTimeout(1500);
    filled = (await text(agent, 300)).includes("Maple Law");
  }
  const stored = () => FID && tables ? sql(`select coalesce((select value #>> '{}' from plat_custom_value where firm_id = '${A}' and field_id = '${FID}' and entity_id = '${ana.id}'), '')`) : "";
  ok(`J-95 W2 pass (screen, ${P4}): on Ana's prospect page, Edit fields saved with ${LABEL} blank is not blocked: the panel closes, the line says "Saved. 1 required field is still empty." and the field is marked "Required, not filled in"`, blankWarned);
  ok(`J-95 W2 pass (screen, ${P4}): the Case Manager picks Maple Law and saves; the prospect's Custom fields section shows it`, filled && stored() === "Maple Law", stored());
  if (KEY) {
    const v = await api(tok.T, "GET", `${CF}/values/fo_prospect/${bo.id}`);
    const blank = await api(tok.T, "PUT", `${CF}/values/fo_prospect/${bo.id}`, { version: v.body?.version, values: { [KEY]: null } });
    const wrong = await api(tok.T, "PUT", `${CF}/values/fo_prospect/${bo.id}`, { version: blank.body?.version ?? v.body?.version, values: { [KEY]: "Someone else" } });
    ok(`J-95 W2 pass (${P2}, underneath): a save leaving the required field blank on Bo is 200, with \`missing\` naming the field`, blank.status === 200 && Array.isArray(blank.body?.missing) && blank.body.missing.includes(KEY), [blank.status, blank.text.slice(0, 160)]);
    ok(`J-95 W2 fail (${P2}, underneath): a wrong value (a choice not listed) is still refused, 422 naming the field with its words`, wrong.status === 422 && /listed choices/.test(wrong.body?.fields?.[KEY] ?? ""), [wrong.status, wrong.text.slice(0, 160)]);
  }
  if (stored() !== "Maple Law" && KEY) {
    const v = await api(tok.T, "GET", `${CF}/values/fo_prospect/${ana.id}`);
    const put = await api(tok.T, "PUT", `${CF}/values/fo_prospect/${ana.id}`, { version: v.body?.version, values: { [KEY]: "Maple Law" } });
    note(`the value written through ${P2}'s route (PUT …/values/fo_prospect/:id answered ${put.status})`);
  }
  ok(`J-95 W2 pass (${P2}, underneath): Ana's value is stored as Maple Law`, stored() === "Maple Law", stored() || "no value");

  // ------------------------------------------------------------------------- W3: filtered by it
  const viaApi = KEY ? await api(tok.T, "GET", `/front-office/prospects?cf.${KEY}=${encodeURIComponent("Maple Law")}`) : null;
  const ids = JSON.stringify(viaApi?.body ?? "");
  ok(`J-95 W3 pass (${P3}, underneath): the pipeline list filtered by cf.${KEY || "?"}=Maple Law has Ana and not Bo`, viaApi?.status === 200 && ids.includes(ana.id) && !ids.includes(bo.id), viaApi ? viaApi.status : "no field");
  await agent.goto(`${BASE}/front-office/pipeline`);
  await text(agent);
  const more = agent.getByRole("button", { name: /More filters/i }).first();
  let filtered = false;
  if (await more.count()) {
    await more.click();
    const fieldSel = agent.getByLabel(/^Field/i).first();
    if (await fieldSel.count()) await fieldSel.selectOption({ label: LABEL }).catch(() => undefined);
    else await agent.getByRole("menuitem", { name: new RegExp(LABEL) }).or(agent.getByRole("button", { name: new RegExp(LABEL) })).first().click().catch(() => undefined);
    await agent.getByRole("checkbox", { name: "Maple Law" }).first().check().catch(() => undefined);
    await agent.getByRole("button", { name: /^Apply( filter)?$/ }).first().click().catch(() => undefined);
    const t = await text(agent);
    filtered = t.includes(ana.given) && !t.includes(bo.given);
  }
  ok(`J-95 W3 pass (screen, ${P5}): on the Pipeline the Case Manager adds More filters › ${LABEL} is Maple Law as a chip; the list shows Ana and not Bo`, filtered);

  // ------------------------------------------------------------------------- W4: a saved view keeps its filters, per person
  const views = (t: string) => api(t, "GET", `${SV}?list=${LIST}`);
  const VIEW = `My referrals ${run}`;
  const viewsBtn = agent.getByRole("button", { name: /^\W*Views\b/ }).first();
  let saved = false;
  if (filtered && await viewsBtn.count()) {
    await viewsBtn.click();
    await agent.getByRole("menuitem", { name: /Save current filters as a view/i }).or(agent.getByRole("button", { name: /Save current filters as a view/i })).first().click().catch(() => undefined);
    await agent.getByLabel(/^Name/i).last().fill(VIEW).catch(() => undefined);
    await agent.getByRole("button", { name: /^Save( view)?$/ }).last().click().catch(() => undefined);
    await agent.waitForTimeout(1200);
    saved = JSON.stringify((await views(tok.T)).body?.personal ?? []).includes(VIEW);
  }
  ok(`J-95 W4 pass (screen, ${P5}): Views › Save current filters as a view… named "${VIEW}" lists under Your views`, saved);
  let mine = JSON.stringify((await views(tok.T)).body?.personal ?? []);
  if (!mine.includes(VIEW) && KEY) {
    const s = await api(tok.T, "POST", SV, { requestId: randomUUID(), list: LIST, name: VIEW, filter: { [`cf.${KEY}`]: "Maple Law" } });
    note(`the view saved through ${P3}'s route (POST /api/platform/saved-views answered ${s.status})`);
    mine = JSON.stringify((await views(tok.T)).body?.personal ?? []);
  }
  const theirs = await views(tok.O);
  ok(`J-95 W4 pass (${P3}, underneath): the view is the Case Manager's own, with its filter; the Case Officer does not see it`,
    mine.includes(VIEW) && mine.includes(`cf.${KEY}`) && theirs.status === 200 && !JSON.stringify(theirs.body ?? "").includes(VIEW), [mine.slice(0, 160), theirs.status]);
  let reopened = false;
  await agent.goto(`${BASE}/front-office/pipeline`);
  await text(agent);
  if (await viewsBtn.count()) {
    await viewsBtn.click();
    await agent.getByRole("menuitem", { name: new RegExp(VIEW) }).or(agent.getByRole("button", { name: new RegExp(VIEW) })).first().click().catch(() => undefined);
    const t = await text(agent);
    reopened = new RegExp(`Views?: ${VIEW}`).test(t) && t.includes(ana.given) && !t.includes(bo.given);
  }
  ok(`J-95 W4 pass (screen, ${P5}): after a reload the Case Manager opens "${VIEW}" from Views; the chip says "Views: ${VIEW}" and the list is filtered again`, reopened);

  // ------------------------------------------------------------------------- W5: sharing (Owner yes, Agent no)
  const shareNo = await api(tok.T, "POST", SV, { requestId: randomUUID(), list: LIST, name: `Agent shared ${run}`, filter: {}, shared: true });
  const shareYes = await api(tok.R, "POST", SV, { requestId: randomUUID(), list: LIST, name: `All open ${run}`, filter: {}, shared: true });
  const agentList = JSON.stringify((await views(tok.T)).body?.shared ?? []);
  ok(`J-95 W5 fail (${P3}): the Case Manager may not share a view with the firm (403 SHARE_NOT_ALLOWED)`, shareNo.status === 403, [shareNo.status, shareNo.text.slice(0, 120)]);
  ok(`J-95 W5 pass (${P3}): the Owner's view shared with the firm lists under Shared with the firm for the Case Manager`, [200, 201].includes(shareYes.status) && agentList.includes(`All open ${run}`), shareYes.status);
  let offWithReason = false;
  if (await viewsBtn.count()) {
    await viewsBtn.click();
    await agent.getByRole("menuitem", { name: /Save current filters as a view/i }).or(agent.getByRole("button", { name: /Save current filters as a view/i })).first().click().catch(() => undefined);
    offWithReason = /Sharing with the firm needs an Owner or Admin/i.test(await agent.locator("body").innerText());
    await agent.keyboard.press("Escape").catch(() => undefined);
  }
  ok(`J-95 W5 fail (screen, ${P5}): in the Case Manager's save panel "Everyone in the firm" is off with the reason "Sharing with the firm needs an Owner or Admin."`, offWithReason);

  // ------------------------------------------------------------------------- W6: a field in use is not removed without a confirm
  const noConfirm = FID ? await api(tok.R, "PATCH", `${CF}/${FID}`, { archived: true }) : null;
  ok(`J-95 W6 fail (${P2}): archiving the field without a confirm is refused, 409 FIELD_IN_USE naming 1 record, and the field stays`,
    noConfirm?.status === 409 && /FIELD_IN_USE/.test(noConfirm.text) && noConfirm.body?.count === 1 && live(), noConfirm ? [noConfirm.status, noConfirm.text.slice(0, 200)] : "no field");
  await owner.goto(`${BASE}/platform/custom-fields`);
  await text(owner);
  let confirmNamed = false, kept = false, archivedOnScreen = false;
  // On the board, Archive sits in the row's Edit panel ("Archive this field").
  const row = owner.getByRole("row").filter({ hasText: LABEL }).first();
  const openArchive = async () => {
    const direct = row.getByRole("button", { name: /^Archive/ }).first();
    if (await direct.count()) return direct.click().then(() => true, () => false);
    await row.getByRole("button", { name: /^Edit/ }).first().click().catch(() => undefined);
    const inPanel = owner.getByRole("dialog").last().getByRole("button", { name: /^Archive( this field)?$/ }).first();
    return (await inPanel.count()) ? inPanel.click().then(() => true, () => false) : false;
  };
  if (await row.count() && await openArchive()) {
    const dlg = owner.getByRole("alertdialog").or(owner.getByRole("dialog")).last();
    confirmNamed = /1 prospect has a value in this field/i.test(await dlg.innerText().catch(() => ""));
    await dlg.getByRole("button", { name: "Keep the field" }).click().catch(() => undefined);
    kept = live();
    await openArchive();
    await owner.getByRole("button", { name: "Archive field" }).click().catch(() => undefined);
    await owner.waitForTimeout(1500);
    archivedOnScreen = fieldRow() !== "" && !live();
  }
  ok(`J-95 W6 pass (screen, ${P4}): Archive opens the confirm "Archive “${LABEL}”?" naming "1 prospect has a value in this field"; Keep the field changes nothing; Archive field archives it`, confirmNamed && kept && archivedOnScreen, { confirmNamed, kept, archivedOnScreen });
  if (FID && live()) {
    const r = await api(tok.R, "PATCH", `${CF}/${FID}`, { archived: true, confirm: true });
    note(`the field archived through ${P2}'s route with confirm (PATCH answered ${r.status})`);
  }
  ok(`J-95 W6 pass (${P2}, underneath): with the confirm the field is archived, never deleted, and Ana's value is kept`, !!FID && !live() && stored() === "Maple Law", [fieldRow(), stored()]);

  // ------------------------------------------------------------------------- W7: the next step: the field leaves the panel and the filter; the view says so
  const read = await api(tok.T, "GET", `${SV}?list=${LIST}`);
  const v = ((read.body?.personal ?? []) as { name: string; droppedLine?: string; dropped?: unknown[] }[]).find((x) => x.name === VIEW);
  ok(`J-95 W7 pass (${P3}, underneath): the Case Manager's view now reads with its custom-field part dropped: "1 filter part no longer applies"`, read.status === 200 && v?.droppedLine === "1 filter part no longer applies", v ?? read.status);
  await agent.goto(`${BASE}/front-office/prospects/${ana.id}`);
  const panelNow = await text(agent);
  let viewLine = false;
  await agent.goto(`${BASE}/front-office/pipeline`);
  await text(agent);
  if (await viewsBtn.count()) {
    await viewsBtn.click();
    await agent.getByRole("menuitem", { name: new RegExp(VIEW) }).or(agent.getByRole("button", { name: new RegExp(VIEW) })).first().click().catch(() => undefined);
    const t = await text(agent);
    viewLine = /1 filter part no longer applies/.test(t) && t.includes(ana.given) && t.includes(bo.given);
  }
  ok(`J-95 W7 pass (screen, ${P4} + ${P5}): ${LABEL} is gone from Ana's page, and opening "${VIEW}" says "1 filter part no longer applies" and shows the rest of the list (Ana and Bo)`,
    !panelNow.includes(LABEL) && viewLine, { onPanel: panelNow.includes(LABEL), viewLine });
} finally {
  await browser.close().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
}
process.exit(summary() ? 1 : 0);
