// PF-117 part 3 (R1.117; SA-7-4, -5, -6, -10, -15, -22, -23, -30; SA-2-26; QA-875; BACKLOG row PF-117 "Part 3"): our console's
// Staff page, the accept-invite page and the Firms page's account manager, walked in a browser on an isolated copy (its own
// database and port, never :4400), each step checked against the API or the database underneath, a pass and a fail each:
//   L   the list (SA-7-15): the Owner reaches Staff from the menu; Deactivated hidden until Show deactivated; the role filter
//       narrows (in the address); a bad country code shows the server's words and Clear filters;
//   I   invite (SA-7-4, -5, -6; SA7-D15): fail: nothing filled (three field words, nothing sent); a gmail address (the
//       server's 422 naming the email, no mail); pass: Content publisher shows Country pre-set to CA, the invite is sent,
//       the row reads Invited, one mail with the link reaches the demo inbox;
//   SU  step-up (SA-7-10): Resend refused once for an old sign-in (one stubbed answer: the server's own 401 STEP_UP_REQUIRED
//       words, as check_pf115_registry_browser.ts) opens "Confirm it's you"; after it the resend is sent, and the earlier
//       link is refused (410) while the new one is not; Cancel on the dialog sends nothing;
//   A   accept (SA-7-5; QA-875): the link opens our console's page (not the firm Studio); fail: a short password, two that
//       differ (nothing sent); pass: password then the second step, "You are all set", the row reads Active; the used
//       link reads the server's words; no link at all says so;
//   AM  account manager (SA-2-26): the Firms page's Change sets one (a firm audit line); a Support member has no Change;
//   D   deactivate (SA-7-22, SA-7-30): with a reason, the handover prompt lists the firm; Later leaves "account manager
//       inactive" on Firms; Change there reassigns it; a second account manager deactivated and handed over from the
//       prompt ("Move all 1 firm") moves the firm (one reassigned line);
//   R   reset two-step (SA-7-31): fail without "I checked who they are" (nothing sent); pass ends their sessions (audit);
//   E   end sessions; RA reactivate (SA-7-23): Invited again with a fresh link;
//   P   permissions (SA7-D5): Support sees the list, no Invite button and no row actions; nobody acts on their own row;
//   K   keyboard only (the invite form) and axe-core WCAG 2.2 A/AA 0 at 1440 and 1024 (Staff, invite dialog, accept page).
// Sample staff and firms only; US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1) in
// product/screens/PF-117/screenshots/ (git-ignored). Run from prototype/:
//   zsh studio/tools/isolated.sh pf117b 4471 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_pf117_staff_browser.ts 4471 xr_studio_pf117b
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh pf117b 4471 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { ACCEPT_COPY as AC, STAFF_COPY as C } from "../web/src/modules/system/staff-contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4471), process.argv[3] ?? "xr_studio_pf117b"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "screens", "PF-117", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const RUN = Date.now().toString(36);
const seed = (email: string, name: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id and g.ended_at is null) returning staff_id`);
const idOf = (email: string) => sql(`select id from plat_system_staff where email = '${email}'`);
const token = async (email: string) => (await api(null, "/system/session/local", "POST", { email, secondStep: true })).body?.token as string;
const until = async <T>(fn: () => Promise<T | null | undefined>, what: string, ms = 15_000): Promise<T> => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error(`timed out waiting for ${what}`); await new Promise((r) => setTimeout(r, 250)); }
};
type Mail = { subject: string; body: string };
const mails = async (to: string) => ((await api(null, `/demo/platform-inbox?address=${encodeURIComponent(to)}`)).body?.messages ?? []) as Mail[];
const linkIn = (m: Mail) => /(http:\/\/\S+\/system\/accept-invite#token=[A-Za-z0-9_-]+)/.exec(m.body)?.[1] ?? null;
const tokenOfLink = (l: string) => l.split("#token=")[1];
const auditCount = (route: string, staffId: string) => Number(sql(`select count(*) from plat_system_audit where route like '${route}' and outcome = 'ALLOWED' and target::text like '%${staffId}%'`));

await api(null, "/session");
const OWNER = "ops.sample@expatready.example.com", SUPPORT = "support.sample@expatready.example.com";
const AM1 = `am1.${RUN}@expatready.example.com`, AM2 = `am2.${RUN}@expatready.example.com`, AM3 = `am3.${RUN}@expatready.example.com`;
seed(AM1, `Account Manager One ${RUN}`, "platform-admin"); seed(AM2, `Account Manager Two ${RUN}`, "platform-admin"); seed(AM3, `Account Manager Three ${RUN}`, "platform-owner");
const FIRM = sql("select id from platform_firm order by operating_name limit 1"), FIRM_NAME = sql(`select operating_name from platform_firm where id = '${FIRM}'`);
ok("setup: a Sample firm and the Sample Owner exist", !!FIRM && !!idOf(OWNER), `${FIRM_NAME}`);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const fresh = async (width = 1440, height = 900) => { const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "en-GB" }); const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const signIn = async (p: Page, email: string) => {
  await p.goto(`${BASE}/system`);
  await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in" }).click();
  await p.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
};
const toStaff = async (p: Page) => { await p.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Staff" }).click(); await p.locator("[data-staff-page] table, [data-staff-page] [data-staff-empty]").first().waitFor({ timeout: 30_000 }); };
const row = (p: Page, email: string) => p.locator(`[data-staff-row="${email}"]`);
/** Waits (15 s) for a row to read a status: the list is read again after each change. */
const hasStatus = (p: Page, email: string, want: string) => row(p, email).locator("[data-staff-status]").filter({ hasText: new RegExp(`^${want}$`) }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
const axe = async (p: Page, what: string) => { const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); ok(`K (WCAG 2.2): axe-core finds no violation: ${what}`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes.length}`).join("; ")); };
/** Clicks a change's button; when the server asks for a fresh sign-in (a run passes 5 minutes), signs in again, as a
 *  person would ("Confirm it's you" with their own email), and waits for `then`. */
const press = async (p: Page, button: string, then: string) => {
  await p.locator(button).click();
  const done = p.locator(then).first(), again = p.locator("[data-sign-in-again]");
  await Promise.race([done.waitFor({ timeout: 20_000 }), again.waitFor({ timeout: 20_000 }), p.locator("[data-action-error], [data-handover-error], [data-account-manager-error]").first().waitFor({ timeout: 20_000 })]).catch(() => undefined);   // the line below names what showed
  if (await again.isVisible()) { await again.click(); await done.waitFor({ timeout: 20_000 }); }
  else if (!(await done.isVisible())) throw new Error(`${then} did not show: ${(await p.locator("[role=dialog]").allInnerTexts()).join(" | ").slice(-400)}`);
};
/** One stubbed answer: the server's own step-up words for the next change matching `path` (a test cannot wait 5 minutes). */
const stepUpOnce = async (p: Page, path: RegExp) => {
  let used = false;
  await p.route(path, async (r) => {
    if (used || r.request().method() === "GET") return r.continue();
    used = true;
    await r.fulfill({ status: 401, contentType: "application/problem+json", body: JSON.stringify({ status: 401, title: "Confirm it's you", detail: "This change needs a fresh sign-in: sign in again to continue.", code: "STEP_UP_REQUIRED" }) });
  });
};

try {
  // ── L: the list ──
  const p = await fresh();
  await signIn(p, OWNER);
  await toStaff(p);
  ok("L (SA-7-15): the Owner reaches Staff from the menu; the list shows the Owner and Support", await row(p, OWNER).isVisible() && await row(p, SUPPORT).isVisible());
  await p.locator('[data-filter="role"]').selectOption("platform-support");
  await p.waitForURL(/role=platform-support/);
  await until(async () => !(await row(p, OWNER).isVisible()) && await row(p, SUPPORT).isVisible(), "the role filter");
  ok("L (SA-7-15): the role filter narrows the list and is kept in the address", true);
  await p.locator('[data-filter="role"]').selectOption("");
  await p.locator('[data-filter="country"]').fill("C1"); await p.locator('[data-filter="country"]').press("Enter");
  const bad = await p.locator("[data-staff-error]").textContent({ timeout: 15_000 });
  ok("L fail (SA-7-15): a bad country code shows the server's words and Clear filters", /country/i.test(bad ?? "") && await p.getByRole("button", { name: "Clear filters" }).isVisible(), bad ?? "");
  await p.getByRole("button", { name: "Clear filters" }).click();
  await row(p, OWNER).waitFor({ timeout: 15_000 });
  await axe(p, "Staff at 1440");
  await p.screenshot({ path: join(SHOTS, "staff-1440.png"), fullPage: true });

  // ── I: invite ──
  await p.locator("[data-invite-open]").click();
  await p.locator("[data-invite-form]").waitFor();
  let sent = 0; p.on("request", (r) => { if (r.method() === "POST" && /\/api\/system\/staff$/.test(r.url())) sent++; });
  await p.locator("[data-invite-send]").click();
  const blanks = await p.locator("[data-invite-form]").innerText();
  ok("I fail (SA-7-5): nothing filled names the name, the email and a role; nothing is sent", /Give their full name/.test(blanks) && /Give their work email/.test(blanks) && /Choose at least one role/.test(blanks) && sent === 0, `sent ${sent}`);
  ok("I (SA7-D15): each role shows its one-line job; Country is hidden until Content publisher", await p.locator("[data-invite-form]").getByText("Answers firm issues").isVisible() && !(await p.locator('[data-field="countries"]').isVisible()));
  const GMAIL = `outsider.${RUN}@gmail.com`;
  await p.locator('[data-field="displayName"]').fill("Outside Person (Sample)");
  await p.locator('[data-field="email"]').fill(GMAIL);
  await p.locator('[data-role="platform-support"]').check();
  await p.locator("[data-invite-send]").click();
  const refused = await p.locator("[data-invite-error]").textContent({ timeout: 15_000 });
  ok("I fail (SA-7-6): a gmail address is refused in the server's words naming the email; no mail", (refused ?? "").includes(GMAIL) && (await mails(GMAIL)).length === 0 && !idOf(GMAIL), refused ?? "");
  const NEW = `new.${RUN}@expatready.com`;
  await p.locator('[data-field="email"]').fill(NEW);
  await p.locator('[data-field="displayName"]').fill(`New Publisher ${RUN}`);
  await p.locator('[data-role="platform-support"]').uncheck();
  await p.locator('[data-role="platform-content-publisher"]').check();
  ok("I (SA7-D15): ticking Content publisher shows Country pre-set to CA", await p.locator('[data-field="countries"]').inputValue() === "CA");
  await p.screenshot({ path: join(SHOTS, "invite-1440.png") });
  await axe(p, "the invite dialog at 1440");
  await p.locator("[data-invite-send]").click();
  const done = await p.locator("[data-staff-done]").textContent({ timeout: 15_000 });
  ok("I (SA-7-4, SA-7-5): the invite is sent and said in words", (done ?? "").includes(NEW), done ?? "");
  ok("I (SA-7-15): the new row reads Invited with country CA", await hasStatus(p, NEW, "Invited") && /CA/.test(await row(p, NEW).innerText()));
  const first = await until(async () => (await mails(NEW))[0], "the invite mail");
  const link1 = linkIn(first)!;
  ok("I (SA-7-5): one mail with an accept-invite link reaches the demo inbox", !!link1 && (await mails(NEW)).length === 1, first.subject);

  // ── SU: step-up on Resend ──
  await stepUpOnce(p, /\/api\/system\/staff\/[^/]+\/resend-invite$/);
  await row(p, NEW).locator('[data-row-action="resend"]').click();
  await p.locator('[data-action-confirm="resend"]').click();
  await p.locator("[data-sign-in-again]").waitFor({ timeout: 15_000 });
  ok("SU (SA-7-10): a refused change opens \"Confirm it's you\" with the person's own email", (await p.locator("[data-step-up-email]").textContent()) === OWNER);
  await p.locator("[data-sign-in-again]").click();
  const resent = await p.locator("[data-staff-done]").filter({ hasText: "new invite was sent" }).textContent({ timeout: 15_000 });
  ok("SU (SA-7-10, SA-7-6): after the new sign-in the resend is sent", /new invite was sent/.test(resent ?? ""), resent ?? "");
  const link2 = linkIn((await until(async () => { const m = await mails(NEW); return m.length >= 2 ? m : null; }, "the second mail"))[0]) ?? linkIn((await mails(NEW))[1])!;
  const two = (await mails(NEW)).map(linkIn).filter((l): l is string => !!l), fresher = two.find((l) => l !== link1)!;
  ok("SU (SA-7-6): the earlier link is refused (410) and the new one is not", (await api(null, "/system/invites/look", "POST", { token: tokenOfLink(link1) })).status === 410
    && (await api(null, "/system/invites/look", "POST", { token: tokenOfLink(fresher) })).status === 200, `${link2 ? "two links" : ""}`);
  await stepUpOnce(p, /\/api\/system\/staff\/[^/]+\/resend-invite$/);
  const before = (await mails(NEW)).length;
  await row(p, NEW).locator('[data-row-action="resend"]').click();
  await p.locator('[data-action-confirm="resend"]').click();
  await p.locator("[data-sign-in-again]").waitFor({ timeout: 15_000 });
  await p.getByRole("dialog").getByRole("button", { name: "Cancel" }).first().click();
  await p.waitForTimeout(800);
  ok("SU fail (SA-7-10): Cancel on \"Confirm it's you\" sends nothing", (await mails(NEW)).length === before);
  await p.keyboard.press("Escape");

  // ── A: accept the invite ──
  const a = await fresh();
  await a.goto(fresher);
  await a.locator("[data-accept-who]").waitFor({ timeout: 15_000 });
  const page = await a.locator("body").innerText();
  ok("A (QA-875): the link opens our console's page about the invite, not the firm Studio", !/Acting as/.test(page) && page.includes(AC.title) && page.includes(NEW), page.slice(0, 120));
  await axe(a, "the accept-invite page at 1440");
  let accepts = 0; a.on("request", (r) => { if (/invites\/accept$/.test(r.url())) accepts++; });
  await a.locator('[data-field="password"]').fill("short");
  await a.locator("[data-save-password]").click();
  ok("A fail (SA-7-5): a short password is refused here; nothing sent", (await a.locator("[data-accept-step]").locator("..").innerText()).includes(AC.tooShort) && accepts === 0);
  await a.locator('[data-field="password"]').fill("a-long-sample-password-1");
  await a.locator('[data-field="password-again"]').fill("a-long-sample-password-2");
  await a.locator("[data-save-password]").click();
  ok("A fail (SA-7-5): two passwords that differ are refused here; nothing sent", (await a.locator("body").innerText()).includes(AC.mismatch) && accepts === 0);
  await a.locator('[data-field="password-again"]').fill("a-long-sample-password-1");
  await a.locator("[data-save-password]").click();
  await a.locator('[data-accept-step="second-step"]').waitFor({ timeout: 15_000 });
  ok("A (SA-7-5): the password is set and step 2 follows", sql(`select count(*) from plat_system_staff_invite where staff_id = '${idOf(NEW)}' and password_set_at is not null`) === "1");
  await a.locator("[data-save-second-step]").click();
  await a.locator("[data-accept-done]").waitFor({ timeout: 15_000 });
  ok("A (SA-7-5): the second step is set and the page says \"You are all set\"", (await a.locator("[data-accept-done]").innerText()).includes(AC.doneTitle));
  await a.screenshot({ path: join(SHOTS, "accept-done-1440.png") });
  ok("A (breaker r1 m1): the token is taken out of the address bar", !a.url().includes("token="), a.url());
  await a.goto(fresher); await a.locator("[data-accept-error]").waitFor({ timeout: 15_000 });
  ok("A fail (SA-7-6): the used link reads the server's words", /already been used/.test(await a.locator("[data-accept-error]").innerText()));
  await a.goto(`${BASE}/system/accept-invite`); await a.locator("[data-accept-error]").waitFor({ timeout: 15_000 });
  ok("A fail: no link at all says so", (await a.locator("[data-accept-error]").innerText()) === AC.noToken);
  await a.context().close();
  await p.reload(); await row(p, NEW).waitFor({ timeout: 15_000 });
  ok("A (SA-7-15): the person's row reads Active", await hasStatus(p, NEW, "Active"));

  // ── AM: set an account manager on the Firms page ──
  await p.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Firms" }).click();
  const firmRow = p.locator(`[data-firm-row="${FIRM}"]`);
  await firmRow.waitFor({ timeout: 30_000 });
  await firmRow.locator("[data-account-manager-change]").click();
  await p.locator('[data-field="account-manager"] option', { hasText: `Account Manager One ${RUN}` }).waitFor({ state: "attached", timeout: 15_000 });
  ok("AM (SA-2-26): only active Owners and Admins are offered", !(await p.locator('[data-field="account-manager"]').innerText()).includes("Support") && !(await p.locator('[data-field="account-manager"]').innerText()).includes(`New Publisher ${RUN}`));
  await p.locator('[data-field="account-manager"]').selectOption({ label: `Account Manager One ${RUN}` });
  await press(p, "[data-account-manager-save]", "[data-account-manager-done]");
  await firmRow.locator("[data-account-manager]").filter({ hasText: `Account Manager One ${RUN}` }).waitFor({ timeout: 15_000 });   // the list is read again
  ok("AM (SA-2-26): the firm's account manager is set and shown", sql(`select staff_id from platform_firm_account_manager where firm_id = '${FIRM}'`) === idOf(AM1)
    && (await firmRow.locator("[data-account-manager]").innerText()).includes(`Account Manager One ${RUN}`));

  // ── D: deactivate the account manager; Later; inactive on Firms; Change there ──
  await toStaff(p);
  await row(p, AM1).locator('[data-row-action="deactivate"]').click();
  await p.locator('[data-field="reason"]').fill("Left the company (Sample)");
  await press(p, '[data-action-confirm="deactivate"]', "[data-handover-firms]");
  ok("D (SA-7-22, SA-7-30): deactivating an account manager is not blocked; the handover prompt lists their firm", (await p.locator("[data-handover-firms]").innerText()).includes(FIRM_NAME)
    && sql(`select status from plat_system_staff where email = '${AM1}'`) === "DEACTIVATED");
  ok("D (SA-7-22): their password and second step are gone (no stand-in credential row)", sql(`select count(*) from plat_system_staff_credential where staff_id = '${idOf(AM1)}'`) === "0");
  await p.screenshot({ path: join(SHOTS, "handover-1440.png") });
  await axe(p, "the handover prompt at 1440");
  await p.getByRole("button", { name: C.handoverLater }).click();
  ok("D (SA-7-15): the deactivated person leaves the list until Show deactivated", !(await row(p, AM1).isVisible()));
  await p.locator('[data-filter="showDeactivated"]').check();
  await row(p, AM1).waitFor({ timeout: 15_000 });
  ok("D (SA-7-15): Show deactivated lists them as Deactivated", await hasStatus(p, AM1, "Deactivated"));
  await p.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Firms" }).click();
  await firmRow.waitFor({ timeout: 30_000 });
  ok("D (SA-7-30): the firm shows \"account manager inactive\" to our staff", (await firmRow.locator("[data-account-manager-inactive]").textContent({ timeout: 15_000 })) === "account manager inactive");
  await firmRow.locator("[data-account-manager-change]").click();
  await p.locator('[data-field="account-manager"] option', { hasText: `Account Manager Two ${RUN}` }).waitFor({ state: "attached", timeout: 15_000 });
  await p.locator('[data-field="account-manager"]').selectOption({ label: `Account Manager Two ${RUN}` });
  await press(p, "[data-account-manager-save]", "[data-account-manager-done]");
  await firmRow.locator("[data-account-manager-inactive]").waitFor({ state: "hidden", timeout: 15_000 });
  ok("D (SA-7-30): Change on Firms hands the firm over later; \"inactive\" is gone", sql(`select staff_id from platform_firm_account_manager where firm_id = '${FIRM}'`) === idOf(AM2) && (await firmRow.locator("[data-account-manager]").innerText()).includes(`Account Manager Two ${RUN}`));
  // From the prompt: AM2 deactivated, "Move all 1 firm" to AM3.
  await toStaff(p);
  await row(p, AM2).locator('[data-row-action="deactivate"]').click();
  let deacts = 0; const count = (r: { url: () => string }) => { if (/\/deactivate$/.test(r.url())) deacts++; }; p.on("request", count);
  await p.locator('[data-action-confirm="deactivate"]').click();
  ok("D fail (SA-7-22): without a reason nothing is sent and the dialog says why", (await p.locator("[data-action-error]").innerText({ timeout: 15_000 })) === C.reasonNeeded && deacts === 0);
  p.off("request", count);
  await p.locator('[data-field="reason"]').fill("Moved team (Sample)");
  await press(p, '[data-action-confirm="deactivate"]', "[data-handover-firms]");
  await p.locator('[data-field="handover-to"]').selectOption({ label: `Account Manager Three ${RUN}` });
  const reassignedBefore = Number(sql(`select count(*) from audit_event where firm_id = '${FIRM}' and action = 'platform.firm.account_manager_reassigned'`) || "0");
  const moveLabel = (await p.locator("[data-handover-confirm]").innerText()).trim();
  await press(p, "[data-handover-confirm]", '[data-staff-done]:has-text("handed over")');
  const moved = await p.locator("[data-staff-done]").textContent({ timeout: 15_000 });
  ok("D (R9-23): the prompt's button reads \"Move all 1 firm\"", moveLabel === C.handoverAll(1), moveLabel);
  ok("D (SA-7-30, R9-23): \"Move all 1 firm\" hands the firm to the chosen Owner, one reassigned line", sql(`select staff_id from platform_firm_account_manager where firm_id = '${FIRM}'`) === idOf(AM3)
    && /1 firm was handed over/.test(moved ?? "") && Number(sql(`select count(*) from audit_event where firm_id = '${FIRM}' and action = 'platform.firm.account_manager_reassigned'`) || "0") === reassignedBefore + 1, moved ?? "");

  // ── R: reset two-step; E: end sessions ──
  await p.locator('[data-filter="showDeactivated"]').uncheck();
  const newTok = await token(NEW);
  ok("R setup: the new person signs in", !!newTok && (await api(newTok, "/system/me")).status === 200);
  await row(p, NEW).locator('[data-row-action="reset"]').click();
  let resets = 0; p.on("request", (r) => { if (/reset-mfa$/.test(r.url())) resets++; });
  await p.locator('[data-action-confirm="reset"]').click();
  ok("R fail (SA-7-31): without a reason nothing is sent", (await p.locator("[data-action-error]").innerText()) === C.reasonNeeded && resets === 0);
  await p.locator('[data-field="reason"]').fill("Lost phone, verified on a call (Sample)");
  await p.locator('[data-action-confirm="reset"]').click();
  await p.locator("[data-action-error]").filter({ hasText: "Tick that you checked" }).waitFor({ timeout: 15_000 });
  ok("R fail (SA-7-31): without \"I checked who they are\" nothing is sent", resets === 0);
  await p.locator('[data-field="verified"]').check();
  await press(p, '[data-action-confirm="reset"]', '[data-staff-done]:has-text("second step was reset")');
  const reset = await p.locator("[data-staff-done]").textContent({ timeout: 15_000 });
  ok("R (SA-7-31): the reset is said in words, the person's session ends, one ALLOWED line", /second step was reset/.test(reset ?? "") && (await api(newTok, "/system/me")).status === 401 && auditCount("%/reset-mfa", idOf(NEW)) === 1, reset ?? "");
  const newTok2 = await token(NEW);
  await row(p, NEW).locator('[data-row-action="end"]').click();
  await press(p, '[data-action-confirm="end"]', '[data-staff-done]:has-text("sessions were ended")');
  ok("E (SA-7-22): End sessions ends the person's session", (await api(newTok2, "/system/me")).status === 401);

  // ── RA: reactivate ──
  await p.locator('[data-filter="showDeactivated"]').check();
  await row(p, AM1).locator('[data-row-action="reactivate"]').click();
  await press(p, '[data-action-confirm="reactivate"]', "[data-action-error]");
  ok("RA fail (SA-7-23): reactivating someone whose domain is no longer approved is refused in the server's words", /approved/.test(await p.locator("[data-action-error]").innerText()) && await hasStatus(p, AM1, "Deactivated"));
  await p.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await row(p, NEW).locator('[data-row-action="deactivate"]').click();
  await p.locator('[data-field="reason"]').fill("Contract paused (Sample)");
  await press(p, '[data-action-confirm="deactivate"]', '[data-staff-done]:has-text("was deactivated")');
  const mailsBefore = (await mails(NEW)).length;
  await row(p, NEW).locator('[data-row-action="reactivate"]').click();
  await press(p, '[data-action-confirm="reactivate"]', '[data-staff-done]:has-text("reactivated")');
  ok("RA (SA-7-23): reactivation reads Invited and sends a fresh link", await hasStatus(p, NEW, "Invited") && !!(await until(async () => { const m = await mails(NEW); return m.length > mailsBefore ? m : null; }, "the reactivation mail")));
  // Breaker r1 M2: inviting a Platform Owner asks for the reason the server requires.
  await p.locator("[data-invite-open]").click();
  const OWN2 = `owner2.${RUN}@expatready.com`;
  await p.locator('[data-field="displayName"]').fill(`Second Owner ${RUN}`); await p.locator('[data-field="email"]').fill(OWN2);
  await p.locator('[data-role="platform-owner"]').check();
  await p.locator("[data-invite-send]").click();
  ok("I fail (R1.10 A4; breaker r1 M2): the Platform Owner role without a reason is refused here; nothing sent", /needs a written reason/.test(await p.locator("[data-invite-form]").innerText()) && !idOf(OWN2));
  await p.locator('[data-field="reason"]').fill("Second Owner for cover (Sample)");
  await press(p, "[data-invite-send]", `[data-staff-row="${OWN2}"]`);
  ok("I (R1.10 A4): with a reason the Platform Owner invite is sent", await hasStatus(p, OWN2, "Invited"));
  ok("m3 (WCAG 2.4.3): after the invite the focus is back on Invite new staff member", await p.evaluate(() => document.activeElement?.hasAttribute("data-invite-open") ?? false));
  ok("P (SA7-D5): nobody is offered an action on their own row", await row(p, OWNER).locator("[data-row-action]").count() === 0);

  // ── K: keyboard only, 1024 ──
  const k = await fresh(1024, 800);
  await signIn(k, OWNER); await toStaff(k);
  await axe(k, "Staff at 1024");
  await k.locator("[data-invite-open]").focus(); await k.keyboard.press("Enter");
  await k.locator("[data-invite-form]").waitFor();
  const KEY = `keys.${RUN}@expatready.com`;
  await k.keyboard.type("Keyboard Person (Sample)"); await k.keyboard.press("Tab"); await k.keyboard.type(KEY);
  await k.keyboard.press("Tab"); await k.keyboard.press("Tab"); await k.keyboard.press("Space");   // the second role: Admin
  await k.keyboard.press("Enter");
  await k.locator("[data-staff-done]").waitFor({ timeout: 15_000 });
  ok("K (WCAG 2.1.1): an invite sent with the keyboard only", sql(`select count(*) from plat_system_staff where email = '${KEY}'`) === "1");
  await k.screenshot({ path: join(SHOTS, "staff-1024.png"), fullPage: true });
  const keyLink = linkIn(await until(async () => (await mails(KEY))[0], "the keyboard invite's mail"))!;
  await row(k, KEY).locator('[data-row-action="cancel"]').click();
  await press(k, '[data-action-confirm="cancel"]', '[data-staff-done]:has-text("was cancelled")');
  await row(k, KEY).locator("[data-staff-status]").filter({ hasText: "Setup incomplete" }).waitFor({ timeout: 15_000 });   // the list is read again after the change
  ok("C (SA-7-6): Cancel invite: the row reads Setup incomplete and the link is refused (410)", await hasStatus(k, KEY, "Setup incomplete")
    && (await api(null, "/system/invites/look", "POST", { token: tokenOfLink(keyLink) })).status === 410);
  await k.context().close();

  // ── P: who sees which actions (SA7-D5) ──
  const s = await fresh();
  await signIn(s, SUPPORT);
  ok("P (SA7-D5, BR-1): Support, without the list key, has no Staff link", await s.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Staff" }).count() === 0);
  await s.goto(`${BASE}/system/staff`);
  const notYours = await s.locator('[data-not-yours="/system/staff"]').innerText({ timeout: 15_000 });
  ok("P (BR-1): Support typing /system/staff reads the no-key words, with no list, Invite or action", /permission this page needs/.test(notYours) && await s.locator("[data-invite-open], [data-row-action], [data-staff-row]").count() === 0, notYours);
  ok("P (SA-7-4): Support's direct invite is refused (403)", (await api(await token(SUPPORT), "/system/staff", "POST", { email: `x.${RUN}@expatready.com`, displayName: "X", roles: ["platform-support"] })).status === 403);
  await s.goto(`${BASE}/system/firms`);
  await s.locator("[data-firm-row], [data-firms-error]").first().waitFor({ timeout: 20_000 });
  ok("AM (SA-2-26): Support has no Change on Firms", await s.locator("[data-account-manager-change]").count() === 0);
  await s.context().close();
  // An Admin (remove, not manage): no Invite; on an active person only End sessions and Deactivate; the Owner's row refused.
  const ADMIN = `admin.${RUN}@expatready.example.com`; seed(ADMIN, `Plain Admin ${RUN}`, "platform-admin");
  const ad = await fresh();
  await signIn(ad, ADMIN); await toStaff(ad);
  const acts = async (email: string) => row(ad, email).locator("[data-row-action]").evaluateAll((els) => els.map((e) => e.getAttribute("data-row-action")));
  const supportActions = await acts(SUPPORT), ownerActions = await acts(OWNER);
  ok("P (SA7-D5): an Admin sees no Invite button, and on an active Support member only End sessions and Deactivate", !(await ad.locator("[data-invite-open]").isVisible()) && JSON.stringify(supportActions) === JSON.stringify(["end", "deactivate"]), supportActions);
  ok("P (SA7-D5; breaker r1 m5): an Admin is offered nothing on the Owner's row", ownerActions.length === 0, ownerActions);
  const adminTry = await api(await token(ADMIN), `/system/staff/${idOf(OWNER)}/deactivate`, "POST", { reason: "Trying (Sample)" });
  ok("P fail (SA7-D5): the Admin's deactivation of the Owner is refused by the server; the Owner stays active", adminTry.status >= 400 && sql(`select status from plat_system_staff where email = '${OWNER}'`) === "ACTIVE", adminTry.status);
  await ad.context().close();
  ok("no page error in any browser", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  ok("the walk ran to the end", false, String(e).slice(0, 400));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
