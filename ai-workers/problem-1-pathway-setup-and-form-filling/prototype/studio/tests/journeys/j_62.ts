// J-62 (map row 62, R1.62: "A client signs in and sees only their own cases and the progress stream with 'last update';
// another client's case by URL refused"; PF-4ps (b3), concept screens/R1.62/concept.md §1, shape.md §J-62). It walks the
// firm's staff and a client (Sample) on an isolated copy of the running app (its own database and port, never :4400), by
// screens, with the API and the database read underneath:
//   W1 the Owner opens the client's record (/clients/:id) → Portal access → Invite; the panel reads "Invited, waiting for the
//      client"; the email lands in the demo inbox (/inbox), with "Open your link";
//   W2 in a second browser the client opens that link → Set up your portal (a password) → Home: the firm's name, their own
//      case with the stage's client name, "Updates from <firm>" and "No updates from <firm> yet.";
//   W3 the Case Manager sends "Tell the client" (FO-14's API: the staff box is not in this row) "Your biometrics letter
//      arrived" → the client reloads Home: the line is first and "Last update: <today>";
//   W4 the client types Client B's case address → "We can't find that case"; the API answered 404; Client B's case number
//      appears in no answer and on no page;
//   W5 the Case Manager → Suspend (a reason) on the panel → the client's next load shows "Your access is paused"; Restore →
//      the client's next load shows "Please sign in again." → sign in → Home.
//   DW1 planes never mix: a staff session on /portal/<firm> sees the portal's Sign in; the client's session on /clients sees
//      the staff sign-in; a staff token on /api/portal/me and the client's token on /api/platform/me are 401;
//   DW2 a refused "Tell the client" (a suppressed address) does not move "Last update"; a sign-in never does.
// Fixture (challenge m6): Clients A and B are made through the app's own path: a Sample lead on a service, engaged,
// conflict-checked and converted (the client appears by itself, the app's poll), then the Owner's "Open the case" on the
// client's record. Stand-ins, said: the lead row and its person are written by SQL (the public web form is another row's);
// the suppressed address is a msg_suppression row. Sample values only; US$0, no model call, live AI off, no live mail.
// Run from prototype/:
//   zsh studio/tools/isolated.sh j62 4462 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500 && trap 'zsh studio/tools/isolated.sh j62 4462 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_62.ts j62 4462
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const [NAME, PORT] = [process.argv[2] ?? "j62", Number(process.argv[3] ?? 4462)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other journeys
const api = async (t: string | null, method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (fn: () => Promise<boolean> | boolean, ms = 30_000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await wait(250); } return false; };

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`), FIRM = sql(`select operating_name from platform_firm where key = 'sample-firm'`);
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id)`);
if (!vv()) await api(null, "POST", "/demo/load", { sample: "configured" }, { "x-actor": "user-A" });
const VV = vv();
const service = sql(`select id from fo_service where firm_id = '${A}' and combination_id = '${VV}'`)
  || sql(`insert into fo_service (firm_id, label, combination_id, sort_order, created_by) values ('${A}', 'Sample service', '${VV}', 900, 'seed:j62') returning id`);
sql(`insert into msg_firm (firm_id) values ('${A}') on conflict do nothing`);
const signIn = async (actorId: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const OWNER = await signIn("user-R"), CM = await signIn("user-T");   // the Owner, and a Case Manager (Sample duties "represent")
const R = sql(`select id from platform_staff where actor_id = 'user-R'`);
ok("J-62 setup: the Sample firm, its front office, a released Visitor visa and a service on it are on the copy", !!A && fo.failed.length === 0 && !!VV && !!service && !!FIRM, fo.failed);
/** A won client: a Sample lead engaged, conflict-checked and converted; the client appears by itself (the app's poll). */
const wonClient = async (given: string) => {
  const email = `j62.${given.toLowerCase()}.${run}@example.org`;
  const p = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', '${given}', 'Sample', '${email}', 'seed:j62', now()) returning id`);
  const lead = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, interested_in_service_id, created_by, updated_at) values (gen_random_uuid(), '${A}', '${p}', 'MANUAL', 'Phone call', '${R}', '${service}', 'seed:j62', now()) returning id`);
  const prospectId = (await api(OWNER, "POST", `/front-office/leads/${lead}/engage`)).body?.id as string;
  const cc = await api(OWNER, "POST", "/front-office/conflict-checks", { prospectId, requestId: crypto.randomUUID(), result: "NO_CONFLICT" });
  const cv = await api(OWNER, "POST", `/front-office/prospects/${prospectId}/convert`, {});
  if (cc.status !== 201 || cv.status !== 200) throw new Error(`win ${given}: ${cc.status} ${cv.status} ${cv.text.slice(0, 200)}`);
  let id = "";
  await until(() => !!(id = sql(`select id from case_client where prospect_id = '${prospectId}'`)), 20_000);
  if (!id) throw new Error(`no client for ${given}`);
  return { person: p, client: id, email, name: `${given} Sample` };
};

// ------------------------------------------------------------------------------------------------ the browser
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 150 : 0 }));
const errs: string[] = [];
const staffTab = async (token: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const heading = (p: Page, name: string, ms = 20_000) => p.getByRole("heading", { level: 1, name }).waitFor({ timeout: ms }).then(() => true, () => false);
const panel = (p: Page) => p.locator("[data-portal-access]");
const panelState = (p: Page, s: string) => p.waitForFunction((x) => document.querySelector("[data-portal-access]")?.getAttribute("data-portal-access") === x, s, { timeout: 20_000 }).then(() => true, () => false);
const openRecord = async (p: Page, id: string) => { await p.goto(`${BASE}/clients/${id}`); await p.locator("[data-client-page]").waitFor({ timeout: 60_000 }); };
/** "Open a case?" → "Open the case" on the client's record (FO-8, CS-K1s): the app's own path to a case. */
const openCase = async (p: Page, c: { client: string }) => {
  await openRecord(p, c.client);
  await p.locator("[data-offer-card]").waitFor({ timeout: 30_000 });
  await p.locator("[data-open-case]").click();
  await until(() => sql(`select count(*) from runtime_case where client_id = '${c.client}'`) === "1", 30_000);
  return { id: sql(`select id from runtime_case where client_id = '${c.client}'`), number: sql(`select case_number from runtime_case where client_id = '${c.client}'`) };
};
const settledHome = (p: Page) => p.waitForFunction(() => ["data-portal-cases", "data-portal-stream"].every((a) => { const v = document.querySelector(`[${a}]`)?.getAttribute(a); return !!v && v !== "loading"; }), undefined, { timeout: 20_000 }).then(() => true, () => false);
const today = () => { const d = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Toronto", day: "numeric", month: "short", year: "numeric" }).format(new Date()); return d.replace("Sept", "Sep"); };   // the Sample firm's zone
const PW = "a sample twelve chars";

try {
  const owner = await staffTab(OWNER);
  const ca = await wonClient("Avery"), cb = await wonClient("Blake");
  const caseA = await openCase(owner, ca), caseB = await openCase(owner, cb);
  ok("J-62 setup: Clients A and B are won prospects made clients by the app, each with a case opened on screen (\"Open the case\")",
    /^C-\d{4}-\d{5,}$/.test(caseA.number) && /^C-\d{4}-\d{5,}$/.test(caseB.number) && caseA.id !== caseB.id, [caseA, caseB]);
  const stage = sql(`select client_name from case_stage where case_id = '${caseA.id}' and state = 'CURRENT'`);

  // W1: Invite on the client's record; the email in the demo inbox
  await openRecord(owner, ca.client);
  await panel(owner).waitFor({ timeout: 30_000 }); await panelState(owner, "NOT_INVITED");
  await panel(owner).locator('[data-action="invite"]').click();
  ok("J-62 W1: the Owner invites Client A from Portal access on the client's record: \"Invited, waiting for the client\"",
    await panelState(owner, "PENDING_ACTIVATION") && (await panel(owner).locator("[data-status]").innerText()) === "Invited, waiting for the client"
    && sql(`select status from platform_client_account where person_id = '${ca.person}'`) === "PENDING_ACTIVATION");
  const inbox = await staffTab(OWNER);
  await inbox.goto(`${BASE}/inbox?address=${encodeURIComponent(ca.email)}`);
  const link = inbox.getByRole("link", { name: "Open your link" }).first();
  const linked = await link.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const href = linked ? await link.getAttribute("href") : null;
  ok("J-62 W1: the invitation lands in the demo inbox with \"Open your link\" to /portal/sample-firm/activate/<token>", !!href && /^\/portal\/sample-firm\/activate\/[A-Za-z0-9_-]{20,}$/.test(href), href);

  // W2: a second browser: Set up your portal → Home
  const cctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  const c = await cctx.newPage(); c.on("pageerror", (e) => errs.push(e.message));
  const seen: string[] = [];
  c.on("response", async (r) => { if (new URL(r.url()).pathname.startsWith("/api/")) seen.push(await r.text().catch(() => "")); });
  await c.goto(`${BASE}${href}`);
  ok("J-62 W2: the client opens the link: \"Set up your portal\" with one password field", await heading(c, "Set up your portal") && (await c.locator("[data-password-field]").count()) === 1);
  await c.locator("[data-password-field]").fill(PW); await c.locator("[data-portal-submit]").click();
  const home = await heading(c, `Welcome, ${ca.name}`) && await settledHome(c);
  const cards = await c.locator("[data-portal-case]").evaluateAll((e) => e.map((x) => x.getAttribute("data-portal-case")));
  ok("J-62 W2: Home: the firm's name, Client A's own case (its number) and only it", home && (await c.locator("[data-firm-name]").innerText()) === FIRM && cards.join() === caseA.number, { cards, caseA });
  ok("J-62 W2: the case card shows the stage's client name (or \"not shown yet\" when the case has no current stage)",
    (await c.locator("[data-case-stage]").innerText()) === (stage ? `Stage: ${stage}` : "Stage: not shown yet"), { stage });
  ok("J-62 W2: \"Updates from <firm>\" says \"No updates from <firm> yet.\", with no \"Last update\" line",
    (await c.getByRole("heading", { level: 2, name: `Updates from ${FIRM}` }).count()) === 1 && (await c.locator("[data-portal-no-updates]").innerText()) === `No updates from ${FIRM} yet.` && (await c.locator("[data-portal-last-update]").count()) === 0);

  // DW2 (sign-in): a sign-in moves nothing; W3: "Tell the client"
  await api(null, "POST", "/portal/session/sign-in", { firmKey: "sample-firm", email: ca.email, password: PW });
  await c.reload(); await settledHome(c);
  ok("J-62 DW2: a sign-in does not give a \"Last update\"", (await c.locator("[data-portal-last-update]").count()) === 0);
  let k = 0;
  const tell = (text: string) => api(CM, "POST", `/front-office/people/${ca.person}/updates`, { text }, { "idempotency-key": `j62-${run}-${++k}` });
  const sent = await tell("Your biometrics letter arrived");
  const delivered = await until(async () => sql(`select o.state from fo_client_update u join msg_outbox o on o.id = u.outbox_id where u.id = '${sent.body?.id}'`) === "DELIVERED", 60_000);
  await c.reload(); await settledHome(c);
  ok("J-62 W3: the Case Manager tells the client; on reload the line is first on Home and \"Last update: <today>\"",
    sent.status === 201 && delivered && (await c.locator("[data-update-text]").first().innerText()) === "Your biometrics letter arrived" && (await c.locator("[data-portal-last-update]").innerText()) === `Last update: ${today()}`,
    { sent: sent.body, last: await c.locator("[data-portal-last-update]").innerText().catch(() => null), today: today() });
  // DW2 (refused): a suppressed address
  const lastBefore = await c.locator("[data-portal-last-update]").innerText();
  sql(`insert into msg_suppression (id, firm_id, channel, address, reason, created_by) values (gen_random_uuid(), '${A}', 'EMAIL', '${ca.email}', 'HARD_BOUNCE', 'seed:j62')`);
  const refused = await tell("Words that were never sent");
  sql(`alter table msg_suppression disable trigger user; delete from msg_suppression where firm_id = '${A}' and address = '${ca.email}'; alter table msg_suppression enable trigger user`);
  await c.reload(); await settledHome(c);
  ok("J-62 DW2: a refused \"Tell the client\" (a suppressed address) does not move \"Last update\" nor show",
    refused.body?.state === "NOT_SENT" && (await c.locator("[data-portal-last-update]").innerText()) === lastBefore && (await c.locator("[data-portal-update]").count()) === 1, refused.body);

  // W4: Client B's case by its address
  const b404 = c.waitForResponse((r) => r.url().includes(`/api/portal/cases/${caseB.id}`));
  await c.goto(`${BASE}/portal/sample-firm/cases/${caseB.id}`);
  ok("J-62 W4: Client B's case address draws \"We can't find that case\"; the API answered 404", await heading(c, "We can't find that case") && (await b404).status() === 404);
  ok("J-62 W4: Client B's case number appears in no answer the client's browser received and on no page",
    seen.length > 3 && !seen.some((t) => t.includes(caseB.number)) && !(await c.locator("body").innerText()).includes(caseB.number));
  await c.locator("[data-portal-go-cases]").click();
  await c.locator(`[data-portal-case="${caseA.number}"]`).click();
  ok("J-62 W4: their own case opens from Home (the Case page: its program and number)", await heading(c, sql(`select label from combination where id = '${VV}'`)) && (await c.locator("[data-case-number]").innerText()) === caseA.number);

  // W5: Suspend → Paused; Restore → Please sign in again → sign in → Home
  const cm = await staffTab(CM);
  await openRecord(cm, ca.client); await panel(cm).waitFor({ timeout: 30_000 }); await panelState(cm, "ACTIVE");
  await panel(cm).locator('[data-action="suspend"]').click();
  const drawer = cm.getByRole("dialog", { name: "Suspend portal access" }); await drawer.waitFor({ timeout: 15_000 });
  await drawer.locator("[data-reason]").fill("Sample: paperwork check"); await drawer.locator("[data-confirm]").click();
  const paused = await panelState(cm, "SUSPENDED");
  await c.goto(`${BASE}/portal/sample-firm`);
  ok("J-62 W5: the Case Manager suspends with a reason; the client's next load shows \"Your access is paused\"", paused && await heading(c, "Your access is paused"));
  await panel(cm).locator('[data-action="unsuspend"]').click();
  const restored = await panelState(cm, "ACTIVE");
  await c.reload();
  ok("J-62 W5: Restore; the client's next load shows Sign in with \"Please sign in again.\"", restored && await heading(c, "Sign in to your portal") && (await c.locator("[data-portal-ended]").innerText()) === "Please sign in again.");
  await c.locator("[data-portal-email]").fill(ca.email); await c.locator("[data-password-field]").fill(PW); await c.locator("[data-portal-submit]").click();
  ok("J-62 W5: the client signs in again and reaches Home with their case and the update", await heading(c, `Welcome, ${ca.name}`) && await settledHome(c)
    && (await c.locator("[data-portal-case]").count()) === 1 && (await c.locator("[data-update-text]").first().innerText()) === "Your biometrics letter arrived");

  // DW1: planes never mix
  const clientToken = JSON.parse(await c.evaluate(() => sessionStorage.getItem("xr-portal-session") ?? "{}")).token as string;
  const staffOnPortal = await staffTab(CM);
  await staffOnPortal.goto(`${BASE}/portal/sample-firm`);
  ok("J-62 DW1: a staff session on /portal/sample-firm sees the portal's Sign in, not a client's Home", await heading(staffOnPortal, "Sign in to your portal"));
  await c.goto(`${BASE}/clients`);
  ok("J-62 DW1: the client's session on /clients sees the staff sign-in, not the firm's clients", await heading(c, "Sign in to your firm") && !(await c.locator("body").innerText()).includes(cb.name));
  const [s1, s2] = [await api(CM, "GET", "/portal/me"), await api(clientToken, "GET", "/platform/me")];
  ok("J-62 DW1: a staff token on /api/portal/me and the client's token on /api/platform/me are 401", s1.status === 401 && s2.status === 401, [s1.status, s2.status]);
} finally {
  ok("J-62: no page error in any walk", errs.length === 0, errs);
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
