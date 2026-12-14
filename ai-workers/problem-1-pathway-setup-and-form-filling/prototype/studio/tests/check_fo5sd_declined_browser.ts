// FO-5sd (R1.55 W3; map row 55 "a decline kept with its reason"): the retainer page and the prospect card read Declined
// with the client's reason and date, in a real browser against the real routes (no fake API). Each line a pass and a fail:
// after a client's decline through FO-6's public door (`POST /api/public/sign/:token/decline`, the call FO-6cs's page
// makes) the page shows the panel with the reason word for word and the date, and the card its line; a decline with no
// reason says "No reason given."; a retainer that is not declined never shows either; firm B sees nothing (404, no words);
// Edit and resend stays the next step; axe-core (WCAG 2.2 AA) on the page and the card at 375 and 1440. Seeds the Sample
// firms itself. Sample values; US$0, no model call, no vendor call, no live mail. Arguments: the isolated copy's port and
// database, both required:
//   zsh studio/tools/isolated.sh screens_fo5sd 4578 start PLATFORM_IDENTITY=local && tsx studio/tests/check_fo5sd_declined_browser.ts 4578 xr_studio_screens_fo5sd
import "reflect-metadata";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { readSetting, TIME_ZONE } from "../api/src/platform/settings.ts";
import { dateWords } from "../web/src/lib/format.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const SHOTS = join(import.meta.dirname, "..", "..", "..", "product", "screens", "fo-5sd-declined", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const SIGN_LINK = /https?:\/\/[^\s)>"]+\/sign\/([0-9a-f]{32}\.[A-Za-z0-9_-]{43})/;

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const [ownerId, ownerEmail] = sql(`select id || '|' || email from platform_staff where actor_id = 'user-R'`).split("|");
const bEmail = sql(`select s.email from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = 'sample-solo' and s.actor_id is not null order by s.created_at limit 1`);
async function signIn(firmKey: string, email: string): Promise<string> {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string }; if (b.token) return b.token;
  console.error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`); process.exit(2);
}
if (!A || !bEmail || fo.failed.length) { console.error("STOP  setup: the Sample firms are missing"); process.exit(2); }
const roEmail = `fo5sd-reader-${run}@sample-firm.example.com`;
const roId = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${A}', '${roEmail}', 'Sample reader ${run}', 'fo5sd-reader-${run}', now()) returning id`);
sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${A}', '${roId}', 'READ_ONLY', 'seed:FO-5sd-test')`);
sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${A}', 'platform.everyone_sees_all', 'true', 'system:test') on conflict (firm_id, key) do update set value = 'true' returning key`);   // the reader sees the owner's prospects
const tok = { R: await signIn("sample-firm", ownerEmail), B: await signIn("sample-solo", bEmail), RO: await signIn("sample-firm", roEmail) };
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
async function call(t: string | null, method: string, path: string, body?: unknown): Promise<Ans> {
  const form = body instanceof FormData;
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { ...(t ? { authorization: `Bearer ${t}` } : {}), ...(body && !form ? { "content-type": "application/json" } : {}) }, body: form ? body : body ? JSON.stringify(body) : undefined });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ } return { status: r.status, body: b, text };
}
const inbox = async (address: string) => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).json().catch(() => ({}))) as { messages?: { body: string }[] }).messages ?? [];
sql(`update fo_retainer_template set active = false where firm_id = '${A}'`);   // re-runnable: one active template
const starter = await fetch(`${BASE}/api/front-office/retainer-templates/starter`, { headers: { authorization: `Bearer ${tok.R}` } });
const up = new FormData(); up.set("name", `Standard retainer ${run}`); up.set("file", new Blob([await starter.arrayBuffer()]), "starter.docx");
const tpl = await call(tok.R, "POST", "/front-office/retainer-templates", up);
ok("FO-5sd setup: the Sample starter template is uploaded", starter.ok && tpl.status === 201, tpl.text.slice(0, 160));
let n = 0;
/** A sent retainer (version 1) for a new prospect, and the client's emailed signing token. */
async function sent(given: string) {
  const email = `fo5sd.${++n}.${run}@example.com`;
  const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', '${given}${run}', 'Sample', '${email}', 'test', now()) returning id`);
  sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${A}', '${pid}', 'MANUAL', 'WEBSITE', '${ownerId}', 'ENGAGED', now(), 'test', 'test', now())`);
  const prId = sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    select gen_random_uuid(), '${A}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${A}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${pid}', '${pid}', '${ownerId}', 'test', now() from fo_lead l where l.person_id = '${pid}' returning id`);
  sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'test' from fo_prospect where id = '${prId}'`);
  await call(tok.R, "POST", "/front-office/conflict-checks", { requestId: crypto.randomUUID(), prospectId: prId, result: "NO_CONFLICT" });
  const d = await call(tok.R, "POST", `/front-office/prospects/${prId}/retainers`, { templateId: tpl.body?.id, fees: [{ label: "Deposit on signing", amountMinor: 150000, when: "ON_SIGNING" }] });
  const s = await call(tok.R, "POST", `/front-office/retainers/${d.body?.id}/send`, { expectedVersion: 1 });
  let token = "";
  await until(async () => { token = (await inbox(email)).map((m) => m.body.match(SIGN_LINK)?.[1]).find(Boolean) ?? ""; return !!token; }, 15_000);
  return { prId, id: String(d.body?.id ?? ""), sent: s.status === 200, token, name: `${given}${run} Sample` };
}
const decline = (token: string, reason?: string) => call(null, "POST", `/public/sign/${token}/decline`, reason === undefined ? {} : { reason });

const browser = await chromium.launch(launchLib.chromiumOptions());
const errors: string[] = [];
const pageAs = async (t: string, width = 1440): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 40 * 86_400_000 })), t);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p;
};
const status = (p: Page) => p.locator("[data-retainer-status]").first();
const openRetainer = async (p: Page, id: string) => { await p.goto(`${BASE}/front-office/retainers/${id}`); await status(p).waitFor({ timeout: 30_000 }); };
const openCard = async (p: Page, prId: string) => { await p.goto(`${BASE}/front-office/prospects/${prId}`); await p.locator("[data-retainer-card] [data-retainer-status], [data-retainer-card] [data-no-retainer]").first().waitFor({ timeout: 30_000 }); };
const axe = async (p: Page, where: string) => {
  const r = await new AxeBuilder({ page: p }).withTags(TAGS).include("main").analyze(), bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`R1.55 FO-5sd axe-core (WCAG 2.2 AA): no serious or critical finding — ${where}`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(", ")}`));
};

try {
  const D = await sent("Declines"), S = await sent("Waits"), Q = await sent("Quiet");
  ok("FO-5sd setup: three retainers sent with their signing links", D.sent && S.sent && Q.sent && !!D.token && !!Q.token);
  const REASON = `The fee is more than we agreed on the call — «Sample» ${run}`;
  const dd = await decline(D.token, REASON), dq = await decline(Q.token);
  ok("FO-5sd setup: the clients decline through FO-6's door (one with a reason, one without)", dd.status === 200 && dq.status === 200, [dd.text.slice(0, 120), dq.text.slice(0, 120)]);

  const r = await pageAs(tok.R);
  // ---------------------------------------------------------------------------------------------- the retainer page
  await openRetainer(r, D.id); await r.locator("[data-declined-panel] [data-decline-reason]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  const panel = (await r.locator("[data-declined-panel]").innerText().catch(() => "")).replace(/\s+/g, " ");
  // ONE-FORMATTER (QA-613): the decline's date reads in the firm's zone through the one formatter ("13 Dec 2026, 19:53").
  const date = dateWords(new Date().toISOString(), await readSetting<string>(db, A, TIME_ZONE.key));
  ok("R1.55 J-55 W3 / FO-5sd pass: after the client's decline the retainer page reads Declined with the client's reason word for word and the date",
    (await status(r).innerText()) === "Declined" && (await r.locator("[data-decline-reason]").innerText({ timeout: 2_000 }).catch(() => "(none shown)")) === REASON && panel.includes(`${D.name} declined version 1 on ${date}`), panel.slice(0, 260));
  ok("R1.55 FO-5sd: the panel's sentence ends with one full stop (never \"a.m..\")", !/\.\.(\s|$)/.test(panel), panel.slice(0, 120));
  ok("R1.55 FO-5sd pass: Edit and resend stays the next step (Edit offered; the panel says version 2 comes next)", (await r.getByRole("button", { name: "Edit", exact: true }).count()) === 1 && panel.includes("Edit and resend makes version 2"));
  await r.screenshot({ path: join(SHOTS, "declined-page-1440.png"), fullPage: true });
  await axe(r, "the declined retainer page at 1440");
  await openRetainer(r, Q.id); await r.locator("[data-declined-panel] [data-no-reason]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("R1.55 FO-5sd pass: a decline with no reason reads \"No reason given.\" with the date", (await r.locator("[data-no-reason]").innerText().catch(() => "")) === "No reason given." && (await r.locator("[data-declined-panel]").innerText()).includes(`declined version 1 on ${date}`));
  await openRetainer(r, S.id);
  ok("R1.55 FO-5sd fail: a retainer that is not declined (Sent) never shows the declined panel or a reason", (await r.locator("[data-declined-panel], [data-decline-reason]").count()) === 0 && (await status(r).innerText()) !== "Declined");

  // ---------------------------------------------------------------------------------------------- the prospect card
  await openCard(r, D.prId); await r.locator("[data-retainer-card] [data-declined-line]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  const line = (await r.locator("[data-retainer-card]").innerText()).replace(/\s+/g, " ");
  ok("R1.55 FO-5sd pass: the prospect's card reads Declined with the date and the reason word for word", line.includes("Declined") && line.includes(`Declined on ${date}`) && line.includes(REASON), line.slice(0, 260));
  await r.screenshot({ path: join(SHOTS, "declined-card-1440.png"), fullPage: true });
  await axe(r, "the prospect page with the declined card at 1440");
  await openCard(r, S.prId);
  ok("R1.55 FO-5sd fail: a Sent retainer's card shows no declined line", (await r.locator("[data-retainer-card] [data-declined-line]").count()) === 0 && (await r.locator("[data-retainer-card]").innerText()).includes("Waiting for"));
  await r.context().close();
  const m = await pageAs(tok.R, 375);
  await openRetainer(m, D.id); await m.locator("[data-decline-reason]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  await m.screenshot({ path: join(SHOTS, "declined-page-375.png"), fullPage: true });
  await axe(m, "the declined retainer page at 375");
  ok("R1.55 FO-5sd: no sideways scroll at 375 on the declined retainer page", !(await m.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)));
  await m.context().close();

  // ---------------------------------------------------------------------------------------------- review I1: the next step only to who may edit
  const ro = await pageAs(tok.RO);
  await openRetainer(ro, D.id); await ro.locator("[data-declined-panel] [data-decline-reason]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("R1.55 FO-5sd review I1 pass: a read-only person sees the decline, its reason and date", (await ro.locator("[data-decline-reason]").innerText({ timeout: 2_000 }).catch(() => "")) === REASON);
  ok("R1.55 FO-5sd review I1 fail: a read-only person is not told to edit and resend (no next-step line, no Edit button)", (await ro.locator("[data-next-step]").count()) === 0 && (await ro.getByRole("button", { name: "Edit", exact: true }).count()) === 0);
  await ro.context().close();

  // ---------------------------------------------------------------------------------------------- firm B sees nothing
  const bApi = await call(tok.B, "GET", `/front-office/retainers/${D.id}/signing`), aApi = await call(tok.R, "GET", `/front-office/retainers/${D.id}/signing`);
  ok("R1.55 FO-5sd fail: firm B asking for firm A's declined retainer's signing state gets the one 404, no reason", bApi.status === 404 && !bApi.text.includes(REASON), bApi.status);
  ok("R1.55 FO-5sd pass: firm A's owner gets it, with the reason", aApi.status === 200 && aApi.text.includes(REASON), aApi.status);
  const b = await pageAs(tok.B);
  await b.goto(`${BASE}/front-office/retainers/${D.id}`); await b.waitForLoadState("networkidle").catch(() => undefined); await b.waitForTimeout(800);
  ok("R1.55 FO-5sd fail: firm B opening firm A's retainer page sees no Declined panel, no reason and no client name", (await b.locator("[data-declined-panel], [data-decline-reason]").count()) === 0 && !(await b.locator("body").innerText()).includes(REASON) && !(await b.locator("body").innerText()).includes(D.name));
  await b.context().close();
  ok("FO-5sd: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} finally {
  sql(`delete from platform_firm_setting where firm_id = '${A}' and key = 'platform.everyone_sees_all' returning key`);
  await browser.close();
}
process.exit(summary() ? 1 : 0);
