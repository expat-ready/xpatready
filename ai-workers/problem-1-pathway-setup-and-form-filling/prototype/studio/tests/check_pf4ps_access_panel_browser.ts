// PF-4ps part (c) (R1.62; concept screens/R1.62/concept.md §1 W1, W5, §4 (c), BR-9..BR-11; challenge B1, m3): the staff
// Portal access panel on a client's record and the demo inbox's portal invitation, in a real browser against PF-4pw's and
// PF-4pa's real routes (no fake API), each action a pass and a fail. BR-9 keys: Billing and finance (no agent/portal:list)
// sees no panel; Read only sees the state and no action; a Case Officer (invite, no manage) sees Invite and Resend only and,
// once the client is active, no action at all. Invite (a family member who is not the principal is refused in the server's
// words; a suppressed address is "not sent"); the inbox's "Open your link" (B1); Resend (a stale page's refusal shows the
// server's words and re-reads the state); Suspend (no reason: the field error; a reason: Paused, the client's token 401);
// Restore; End sessions and Revoke (No changes nothing, Yes does it); a revoked client cannot be restored, only re-invited;
// the history folds after 5 (m3). Keyboard-only Invite, axe-core (WCAG 2.2 AA) per state, no sideways scroll and screenshots
// at 375, 1024 and 1440 px. Seeds what it needs itself. Never :4400. US$0, no model call.
//   zsh studio/tools/isolated.sh screens_pf4ps 4581 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pf4ps_access_panel_browser.ts 4581 xr_studio_screens_pf4ps
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4581), DBNAME = process.argv[3] ?? "xr_studio_screens_pf4ps";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "screens", "R1.62", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown, actor?: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}), ...(actor ? { "x-actor": actor } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const anyCombination = () => sql(`select id || '|' || workspace_id from combination order by created_at limit 1`);
if (!anyCombination()) await api(null, "POST", "/demo/load", { sample: "configured" }, "user-A");
const [CMB, WS] = anyCombination().split("|");
sql(`insert into msg_firm (firm_id) values ('${A}') on conflict do nothing`);
let n = 0;
/** A client on the firm's client list (a person with an email); `principal`: also the client of a case, so it may be invited. */
const makeClient = (tag: string, principal: boolean) => {
  const email = `pf4ps-${tag}-${run}@example.test`;
  const p = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client ${tag.toUpperCase()}${run}', 'Sample', '${email}', 'seed:pf4ps', now()) returning id`);
  const k = sql(`insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values (gen_random_uuid(), '${WS}', 'sample-firm', '${A}', (select coalesce(max(client_number), 9000) + 1 from case_client where firm_key = 'sample-firm'), 'Client ${tag.toUpperCase()}${run} Sample', 'PERSON', '${p}', 'seed:pf4ps') returning id`);
  // A bare case (no stage or people): the panel needs only that this person is the client of a case; triggers off for this one row, as check_a24's fixtures.
  if (principal) sql(`set session_replication_role = replica; insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, created_at, status) values (gen_random_uuid(), '${WS}', '${CMB}', 'user-P', 'seed:pf4ps', 'C-2026-${String(900000 + (Date.now() % 90000) * 10 + ++n)}', '${k}', 'sample-firm', '${A}', now(), 'OPEN')`);
  return { person: p, client: k, email };
};
const P = makeClient("p", true), M = makeClient("m", false), U = makeClient("u", true), V = makeClient("v", true);
sql(`insert into msg_suppression (id, firm_id, channel, address, reason, created_by) values (gen_random_uuid(), '${A}', 'EMAIL', '${U.email}', 'UNSUBSCRIBE', 'seed:pf4ps')`);
const addStaff = (tag: string, role: string) => { const email = `pf4ps-${tag}-${run}@sample-firm.example.com`;
  const id = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${A}', '${email}', 'Sample ${tag} ${run}', 'pf4ps-${tag}-${run}', now()) returning id`);
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${A}', '${id}', '${role}', 'seed:pf4ps')`); return email; };
const BF = addStaff("billing", "BILLING_FINANCE"), RO = addStaff("reader", "READ_ONLY");
const signIn = async (who: { actorId?: string; email?: string }): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", ...who, secondStep: true });
  if (r.body?.token) return r.body.token;
  console.error(`STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local): ${JSON.stringify(r.body).slice(0, 300)}`); process.exit(2);
};
const tok = { owner: await signIn({ actorId: "user-R" }), officer: await signIn({ actorId: "user-O" }), billing: await signIn({ email: BF }), reader: await signIn({ email: RO }) };
const status = (person: string) => sql(`select coalesce((select status::text from platform_client_account where person_id = '${person}'), 'NOT_INVITED')`);
/** The newest activation path in the platform inbox for an address (the same read the demo inbox page makes). */
const linkOf = async (email: string) => { const r = await api(null, "GET", `/demo/platform-inbox?address=${encodeURIComponent(email)}`, undefined, "user-A");
  const m = (r.body?.messages ?? []).map((x: { body: string }) => /\/portal\/[a-z0-9-]+\/activate\/([A-Za-z0-9_-]+)/.exec(x.body)).find(Boolean); return m ? { path: m[0], token: m[1] } : null; };

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
async function pageAs(t: string, width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), t);
  p.on("pageerror", (e) => errors.push(String(e))); return p;
}
const panel = (p: Page) => p.locator("[data-portal-access]");
const open = async (p: Page, c: { client: string }) => { await p.goto(`${BASE}/clients/${c.client}`); await p.locator("[data-client-page]").waitFor({ timeout: 60_000 }); };
const ready = async (p: Page) => { await panel(p).waitFor({ timeout: 30_000 }); await p.waitForFunction(() => document.querySelector("[data-portal-access]")?.getAttribute("data-portal-access") !== "loading", undefined, { timeout: 15_000 }); };
const shown = async (p: Page) => (await panel(p).locator("[data-action]").evaluateAll((b) => b.map((x) => x.getAttribute("data-action")))).join(",");
const stateIs = (p: Page, s: string) => p.waitForFunction((x) => document.querySelector("[data-portal-access]")?.getAttribute("data-portal-access") === x, s, { timeout: 15_000 });
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `pf4ps-c-${name}.png`), fullPage: true });
const axe = async (p: Page, where: string) => { const r = await new AxeBuilder({ page: p }).withTags(TAGS).include("[data-portal-access], [role=dialog]").analyze(); const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`PF-4ps (c) axe-core (WCAG 2.2 AA): no serious or critical finding — ${where}`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(", ")}`)); };
const click = (p: Page, action: string) => panel(p).locator(`[data-action="${action}"]`).click();
const result = async (p: Page) => (await panel(p).locator("[data-result]").innerText({ timeout: 15_000 })).trim();

try {
  // ------------------------------------------------------------------------------------------------ BR-9 keys
  const bill = await pageAs(tok.billing); await open(bill, P);
  await bill.locator("[data-client-case]").first().waitFor({ timeout: 15_000 });
  ok("PF-4ps (c) BR-9 fail: Billing and finance (no agent/portal:list) sees no Portal access panel on the client's record, and the state read answers 403",
    (await panel(bill).count()) === 0 && (await api(tok.billing, "GET", `/platform/clients/${P.person}/portal`)).status === 403);
  const reader = await pageAs(tok.reader); await open(reader, P); await ready(reader);
  ok("PF-4ps (c) BR-9 pass: Read only sees the state (Not invited, last sign-in never) and no action", (await panel(reader).locator("[data-status]").innerText()) === "Not invited"
    && (await panel(reader).locator("[data-last-sign-in]").innerText()) === "Last sign-in: never" && (await shown(reader)) === "" && (await panel(reader).locator("[data-no-actions]").count()) === 1);
  ok("PF-4ps (c) BR-9 fail: Read only inviting by the API → 403, nothing written", (await api(tok.reader, "POST", `/platform/clients/${P.person}/portal/invite`, {})).status === 403 && status(P.person) === "NOT_INVITED");

  // ------------------------------------------------------------------------------------- Invite (pass and fails)
  const officer = await pageAs(tok.officer); await open(officer, M); await ready(officer);
  ok("PF-4ps (c) BR-9 pass: a Case Officer (agent/portal:invite, no manage) sees Invite only on a client with no access", (await shown(officer)) === "invite");
  await click(officer, "invite");
  ok("PF-4ps (c) Invite fail (BR-10): a family member who is not the principal → the server's words in the panel, still Not invited",
    /principal applicant/.test(await result(officer)) && (await panel(officer).locator("[data-status]").innerText()) === "Not invited" && status(M.person) === "NOT_INVITED");
  await open(officer, P); await ready(officer); await axe(officer, "Not invited, Case Officer"); await shot(officer, "not-invited-1440");
  // Keyboard only: Tab to Invite and press Enter.
  let reached = false;
  for (let i = 0; i < 120 && !reached; i++) { await officer.keyboard.press("Tab"); reached = await officer.evaluate(() => document.activeElement?.getAttribute("data-action") === "invite"); }
  if (reached) await officer.keyboard.press("Enter");
  await stateIs(officer, "PENDING_ACTIVATION");
  ok("PF-4ps (c) Invite pass (keyboard only): Tab reaches Invite, Enter sends it; Invited, one live invitation, and the Case Officer now sees Resend only (Revoke needs manage)",
    reached && /Invitation sent/.test(await result(officer)) && (await panel(officer).locator('[data-invitation="LIVE"]').count()) === 1 && (await shown(officer)) === "resend" && status(P.person) === "PENDING_ACTIVATION");
  await axe(officer, "Invited, with the result line"); await shot(officer, "invited-1440");
  const owner = await pageAs(tok.owner); await open(owner, U); await ready(owner);
  await click(owner, "invite");
  ok("PF-4ps (c) Invite fail (BR-10): a suppressed address → \"Invitation not sent: unsubscribed\", still Not invited", /Invitation not sent: unsubscribed/.test(await result(owner)) && status(U.person) === "NOT_INVITED");

  // ------------------------------------------------------------------------------------------ the demo inbox (B1)
  const inbox = await pageAs(tok.owner); await inbox.goto(`${BASE}/inbox?address=${encodeURIComponent(P.email)}`);
  const link = inbox.getByRole("link", { name: "Open your link" }).first(); await link.waitFor({ timeout: 20_000 });
  const href = await link.getAttribute("href"), sent = await linkOf(P.email);
  ok("PF-4ps (c) B1 pass: the demo inbox lists the portal invitation with \"Open your link\" to its activation path on this copy, and the body names no raw link",
    !!sent && href === sent.path && /Your client portal at/.test(await inbox.locator("li").first().innerText()) && !(await inbox.locator("li").first().innerText()).includes("/activate/"), { href, sent });
  await inbox.goto(`${BASE}/inbox?address=${encodeURIComponent(`nobody-${run}@example.test`)}`);
  await inbox.getByText("No messages for this address.").waitFor({ timeout: 15_000 });
  ok("PF-4ps (c) B1 fail: an address with no mail says \"No messages for this address.\" and offers no link", (await inbox.getByRole("link", { name: "Open your link" }).count()) === 0);

  // ------------------------------------------------------------------------------------------------- Resend
  await click(officer, "resend");
  await panel(officer).locator('[data-invitation="VOIDED"]').waitFor({ timeout: 15_000 });
  let second = await linkOf(P.email);
  for (let i = 0; i < 40 && (!second || second.token === sent?.token); i++) { await new Promise((r) => setTimeout(r, 250)); second = await linkOf(P.email); }   // the send is marked SENT just after the answer
  ok("PF-4ps (c) Resend pass: a fresh invitation; the first is Stopped, one is Live, and the inbox's newest link is the new one", /fresh invitation/.test(await result(officer))
    && (await panel(officer).locator('[data-invitation="LIVE"]').count()) === 1 && !!second && second.token !== sent?.token, { result: await panel(officer).locator("[data-result]").innerText().catch(() => null), second, first: sent?.token });
  // The client activates while the Case Officer's page still shows Invited: Resend is refused and the panel re-reads.
  const act = await api(null, "POST", `/portal/invitations/sample-firm/${second!.token}/activate`, { password: `Sample pass ${run} phrase` });
  await click(officer, "resend");
  await stateIs(officer, "ACTIVE");
  ok("PF-4ps (c) Resend fail (BR-10): on a stale page after the client activated → the server's words, and the state re-reads to Active with no action for a Case Officer",
    act.status === 200 && /already has portal access/.test(await result(officer)) && (await shown(officer)) === "" && (await panel(officer).locator("[data-no-actions]").count()) === 1);

  // --------------------------------------------------------------------------------------------- Suspend, Restore
  await open(owner, P); await ready(owner);
  ok("PF-4ps (c) BR-9 pass: an Owner on an active client sees Suspend, End sessions, Revoke", (await shown(owner)) === "suspend,endSessions,revoke");
  await click(owner, "suspend");
  const drawer = owner.getByRole("dialog", { name: "Suspend portal access" }); await drawer.waitFor();
  await axe(owner, "the Suspend panel"); await shot(owner, "suspend-panel-1440");
  await drawer.locator("[data-confirm]").click();
  await drawer.getByText(/^(This is required\.|Give a reason\.)$/).waitFor({ timeout: 15_000 });
  ok("PF-4ps (c) Suspend fail (BR-11): no reason → an error on the reason field, the panel stays open, still Active", (await drawer.isVisible()) && status(P.person) === "ACTIVE");
  // round 2 (breaker M1): the audit line keeps 200 characters, so the field takes no more; a server failure keeps the panel and the words.
  await drawer.locator("[data-reason]").fill("");
  await drawer.locator("[data-reason]").pressSequentially("a".repeat(201), { delay: 0 });
  ok("PF-4ps (c) M1 fail: a 201st character cannot be typed in the reason (the field stops at 200)", (await drawer.locator("[data-reason]").inputValue()).length === 200);
  await owner.route("**/portal/suspend", (rt) => rt.fulfill({ status: 500, contentType: "application/problem+json", body: JSON.stringify({ title: "Sample: the server failed.", status: 500 }) }));
  await drawer.locator("[data-reason]").fill("Sample: kept after a failure");
  await drawer.locator("[data-confirm]").click();
  await drawer.getByText("Sample: the server failed.").waitFor({ timeout: 15_000 });
  ok("PF-4ps (c) M1 fail: a server failure on Suspend keeps the panel open with the typed reason and the server's words, still Active",
    (await drawer.isVisible()) && (await drawer.locator("[data-reason]").inputValue()) === "Sample: kept after a failure" && status(P.person) === "ACTIVE");
  await owner.unroute("**/portal/suspend");
  await drawer.locator("[data-reason]").fill("a".repeat(200));
  await drawer.locator("[data-confirm]").click();
  await stateIs(owner, "SUSPENDED");
  ok("PF-4ps (c) M1 pass: a 200-character reason suspends (the audit line takes it)", status(P.person) === "SUSPENDED");
  await click(owner, "unsuspend"); await stateIs(owner, "ACTIVE");
  await click(owner, "suspend"); await drawer.waitFor();
  await drawer.locator("[data-reason]").fill("Sample: the client asked for a pause");
  await drawer.locator("[data-confirm]").click();
  await stateIs(owner, "SUSPENDED");
  ok("PF-4ps (c) Suspend pass: with a reason → Paused; the client's token now answers 401 CLIENT_PAUSED; Restore and Revoke offered",
    (await api(act.body.token, "GET", "/portal/me")).body?.code === "CLIENT_PAUSED" && (await shown(owner)) === "unsuspend,revoke" && status(P.person) === "SUSPENDED");
  await axe(owner, "Paused"); await shot(owner, "paused-1440");
  ok("PF-4ps (c) Restore fail: restoring by the API as a Case Officer (no manage) → 403, still Paused", (await api(tok.officer, "POST", `/platform/clients/${P.person}/portal/unsuspend`, {})).status === 403 && status(P.person) === "SUSPENDED");
  await click(owner, "unsuspend"); await stateIs(owner, "ACTIVE");
  ok("PF-4ps (c) Restore pass: Active again, \"Access restored\"", /Access restored/.test(await result(owner)) && status(P.person) === "ACTIVE");

  // ------------------------------------------------------------------------------------------------ End sessions
  await click(owner, "endSessions");
  const endDialog = owner.getByRole("dialog", { name: /End every portal session/ }); await endDialog.waitFor();
  const endedBefore = sql(`select coalesce(sessions_ended_at::text, '') from platform_client_account where person_id = '${P.person}'`);
  await endDialog.getByRole("button", { name: "No, keep them" }).click(); await endDialog.waitFor({ state: "detached" });
  ok("PF-4ps (c) End sessions fail: No changes nothing", sql(`select coalesce(sessions_ended_at::text, '') from platform_client_account where person_id = '${P.person}'`) === endedBefore);
  await click(owner, "endSessions"); await endDialog.waitFor(); await axe(owner, "the End sessions dialog");
  await endDialog.locator("[data-confirm]").click(); await endDialog.waitFor({ state: "detached" });
  ok("PF-4ps (c) End sessions pass: Yes ends them (\"Every session … has ended\"), still Active", /has ended/.test(await result(owner)) && status(P.person) === "ACTIVE");

  // ----------------------------------------------------------------------------------------- Revoke, Re-invite
  await click(owner, "revoke");
  const rev = owner.getByRole("dialog", { name: /Revoke .* portal access\?/ }); await rev.waitFor();
  await rev.getByRole("button", { name: "No, keep access" }).click(); await rev.waitFor({ state: "detached" });
  ok("PF-4ps (c) Revoke fail: No, keep access changes nothing", status(P.person) === "ACTIVE");
  await click(owner, "revoke"); await rev.waitFor(); await axe(owner, "the Revoke dialog");
  await rev.locator("[data-confirm]").click(); await stateIs(owner, "REVOKED");
  ok("PF-4ps (c) Revoke pass: Revoked; only Re-invite is offered (no Restore, no Resend)", (await shown(owner)) === "reinvite" && status(P.person) === "REVOKED");
  const resume = await api(tok.owner, "POST", `/platform/clients/${P.person}/portal/unsuspend`, {});
  ok("PF-4ps (c) Re-invite fail: a revoked client cannot be resumed without Re-invite (restore by the API → 409, still Revoked)", resume.status === 409 && resume.body?.code === "PORTAL_STATE" && status(P.person) === "REVOKED", resume.body);
  await axe(owner, "Revoked"); await shot(owner, "revoked-1440");
  await click(owner, "reinvite"); await stateIs(owner, "PENDING_ACTIVATION");
  ok("PF-4ps (c) Re-invite pass: Invited again, with a live invitation", /Invitation sent/.test(await result(owner)) && (await panel(owner).locator('[data-invitation="LIVE"]').count()) === 1);

  // ----------------------------------------------------------------------------------------- history fold (m3)
  await api(tok.owner, "POST", `/platform/clients/${V.person}/portal/invite`, {});
  for (let i = 0; i < 6; i++) await api(tok.owner, "POST", `/platform/clients/${V.person}/portal/resend`, {});
  await open(owner, V); await ready(owner);
  const rows = () => panel(owner).locator("[data-invitation]").count();
  ok("PF-4ps (c) m3 fail: with 7 invitations only the newest 5 show at first, with \"Show all 7\"", (await rows()) === 5 && (await panel(owner).locator("[data-show-all]").innerText()) === "Show all 7");
  await panel(owner).locator("[data-show-all]").click();
  ok("PF-4ps (c) m3 pass: Show all shows the 7; no staff id is on the panel", (await rows()) === 7 && !/staff:[0-9a-f-]{36}/.test(await panel(owner).innerText()));

  // ------------------------------------------------------------------------------- double click (reviewer I1)
  await panel(owner).locator('[data-action="resend"]').dblclick();
  await panel(owner).locator("[data-result]").waitFor({ timeout: 15_000 });
  await new Promise((res) => setTimeout(res, 1500));   // a second POST, if sent, would land in this time
  const after = await api(tok.owner, "GET", `/platform/clients/${V.person}/portal`);
  ok("PF-4ps (c) I1 pass: a double click on Resend sends one invitation (7 → 8), with one result line and no refusal",
    after.body?.invitations?.length === 8 && /fresh invitation/.test(await result(owner)), { n: after.body?.invitations?.length });
  await panel(owner).locator('[data-action="resend"]').evaluate((b) => { (b as HTMLButtonElement).click(); (b as HTMLButtonElement).click(); (b as HTMLButtonElement).click(); });
  await new Promise((res) => setTimeout(res, 1500));
  const after3 = await api(tok.owner, "GET", `/platform/clients/${V.person}/portal`);
  ok("PF-4ps (c) I1 fail: three clicks in one task (breaker m2) still send one invitation (8 → 9)", after3.body?.invitations?.length === 9, { n: after3.body?.invitations?.length });
  const focused = await owner.evaluate(() => !!document.activeElement?.closest("[data-portal-access]"));
  ok("PF-4ps (c) m1 pass: after an action, focus stays in the panel (not the page body)", focused);

  // --------------------------------------------------------------------------------------------- screen sizes
  for (const w of [375, 1024, 1440]) {
    const p = await pageAs(tok.owner, w); await open(p, V); await ready(p);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`PF-4ps (c) ${w} px: the panel draws with its actions and no sideways scroll`, (await shown(p)) === "resend,revoke" && wide <= 0, { wide });
    await shot(p, `invited-${w}`); if (w === 375) await axe(p, "375 px"); await p.context().close();
  }
  ok("PF-4ps (c) no page error in any browser context", errors.length === 0, errors);
} finally {
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
