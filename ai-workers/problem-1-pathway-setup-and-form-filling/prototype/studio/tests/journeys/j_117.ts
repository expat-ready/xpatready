// J-117 (map row 117, R1.117: our staff administration), the walk by screens a person makes, written with PF-117 part 3
// (the Staff page and the accept-invite page; Lead 32, 6 Dec). On an isolated copy (own database and port, never :4400).
// Done when (CAPABILITIES R1.117): "An invite outside the company domains is refused; deactivation destroys sign-in factors
// and hands the firms to another account manager; reset two-step forces a new set-up; all audited". Beyond the builders'
// checks (check_pf117_invites.ts, check_pf117_deactivate_handover.ts, check_pf117_staff_browser.ts):
//   W1  (clause 1) the Owner signs in on the console's card, opens Staff from the menu and invites a gmail address: refused
//       in words naming the email, no person, no mail; the same form on an expatready.com address sends one invite;
//   W2  the invitee opens the emailed link (QA-875: our console's page, not the firm Studio), sets a password and the second
//       step, and signs in to the console on the card;
//   W3  (clause 2) the Owner makes an Admin a firm's account manager on Firms, deactivates them on Staff with a reason: their
//       open console asks them to sign in again, their sign-in is refused, their password and second step are gone; the
//       handover prompt moves the firm to another Admin ("Move all 1 firm"); Firms shows the new account manager;
//   W4  (clause 3) the Owner resets the invitee's two-step (identity checked, a reason): the invitee's open console ends at
//       once and asks for a new sign-in with its second step (the stand-in's; the pool's fresh enrolment is R1.5's);
//   W5  (clause 4) every step above has its line: REFUSED for the gmail invite and the deactivated sign-in, ALLOWED for the
//       invite, accept, deactivate, handover and reset (our console's trail) and one reassigned line on the firm's trail;
//   W6  the next capability's first step: the invitee, now signed in, opens Firms (R1.93's list) from the menu.
// Sample staff and firms only; US$0, no model call, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh j117 4477 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j117 4477 stop' EXIT && tsx studio/tests/journeys/j_117.ts j117 4477
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const NAME = process.argv[2] ?? "j117", PORT = Number(process.argv[3] ?? 4477), DBNAME = `xr_studio_${NAME}`;
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.WALK_OUT ? join(process.env.WALK_OUT, "shots") : join(import.meta.dirname, "..", "..", "var", "walks", "j_117-shots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
const n = (q: string) => Number(sql(q) || "0");
const RUN = Date.now().toString(36);
const seed = (email: string, name: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id and g.ended_at is null) returning staff_id`);
const idOf = (email: string) => sql(`select id from plat_system_staff where email = '${email}'`);
const inbox = async (to: string) => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(to)}`)).json()) as { messages?: { body: string }[] }).messages ?? [];
const lines = (route: string, outcome: string, like: string) => n(`select count(*) from plat_system_audit where route like '${route}' and outcome = '${outcome}' and (target::text like '%${like}%' or staff_id::text = '${like}')`);

await fetch(`${BASE}/api/session`);
const OWNER = "ops.sample@expatready.example.com";
const LEAVER = `leaver.${RUN}@expatready.example.com`, HEIR = `heir.${RUN}@expatready.example.com`;
seed(LEAVER, `Leaving Admin ${RUN}`, "platform-admin"); seed(HEIR, `Taking Admin ${RUN}`, "platform-admin");
const FIRM = sql("select id from platform_firm order by operating_name limit 1"), FIRM_NAME = sql(`select operating_name from platform_firm where id = '${FIRM}'`);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const fresh = async (width = 1440, height = 900) => { const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "en-GB" }); const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const signIn = async (p: Page, email: string) => { await p.goto(`${BASE}/system`); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click(); };
const menu = async (p: Page, label: string) => p.getByRole("navigation", { name: "Console" }).getByRole("link", { name: label }).click();
const row = (p: Page, email: string) => p.locator(`[data-staff-row="${email}"]`);
/** A change's button; "Confirm it's you" answered as the person would when the server asks (SA-7-10). */
const press = async (p: Page, button: string, then: string) => {
  await p.locator(button).click();
  const done = p.locator(then).first(), again = p.locator("[data-sign-in-again]");
  await Promise.race([done.waitFor({ timeout: 20_000 }), again.waitFor({ timeout: 20_000 })]).catch(() => undefined);   // the next lines say which showed
  if (await again.isVisible()) await again.click();
  await done.waitFor({ timeout: 20_000 });
};

try {
  // W1 (clause 1)
  const po = await fresh();
  await signIn(po, OWNER);
  await po.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
  await menu(po, "Staff"); await row(po, OWNER).waitFor({ timeout: 30_000 });
  await po.getByRole("button", { name: "Invite new staff member" }).click();
  const GMAIL = `someone.${RUN}@gmail.com`, NEW = `joiner.${RUN}@expatready.com`;
  await po.getByLabel("Full name").fill(`Joiner ${RUN}`);
  await po.getByLabel("Work email").fill(GMAIL);
  await po.getByRole("checkbox", { name: /^Admin/ }).check();
  await po.getByRole("button", { name: "Send invite" }).click();
  const refused = await po.locator("[data-invite-error]").innerText({ timeout: 15_000 });
  ok("J-117 W1 fail (clause 1; SA-7-6): an invite to a gmail address is refused in words naming it; no person, no mail", refused.includes(GMAIL) && !idOf(GMAIL) && (await inbox(GMAIL)).length === 0, refused);
  await po.getByLabel("Work email").fill(NEW);
  await po.getByRole("button", { name: "Send invite" }).click();
  await po.locator("[data-staff-done]").waitFor({ timeout: 15_000 });
  ok("J-117 W1 pass (clause 1; SA-7-4): the same form on an approved domain invites them: Invited, one mail", (await row(po, NEW).locator("[data-staff-status]").innerText()) === "Invited");
  await po.screenshot({ path: join(SHOTS, "w1-staff-1440.png"), fullPage: true });

  // W2 the invitee accepts and signs in
  const deadline = Date.now() + 15_000; let link = "";
  while (!link && Date.now() < deadline) { link = /(http:\/\/\S+\/system\/accept-invite#token=[A-Za-z0-9_-]+)/.exec((await inbox(NEW))[0]?.body ?? "")?.[1] ?? ""; if (!link) await new Promise((r) => setTimeout(r, 300)); }
  ok("J-117 W2: one invite mail with its link reached the demo inbox", !!link && (await inbox(NEW)).length === 1);
  const pj = await fresh();
  await pj.goto(link);
  await pj.getByLabel("Password", { exact: true }).fill("joiner-sample-password-1");
  await pj.getByLabel("Type it again").fill("joiner-sample-password-1");
  await pj.getByRole("button", { name: "Save password" }).click();
  await pj.getByRole("button", { name: "Set up my second step" }).click();
  await pj.locator("[data-accept-done]").waitFor({ timeout: 15_000 });
  ok("J-117 W2 (SA-7-5; QA-875): the link opens our console's page; password then second step; \"You are all set\"", !(await pj.locator("body").innerText()).includes("Acting as"));
  await pj.getByRole("link", { name: "Go to the sign-in" }).click();
  await pj.getByLabel("Work email").fill(NEW); await pj.getByRole("button", { name: "Sign in", exact: true }).click();
  await pj.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
  ok("J-117 W2: the new staff member signs in to the console on the card", (await pj.locator("[data-system-who]").innerText()).includes(`Joiner ${RUN}`));

  // W3 (clause 2)
  const pl = await fresh(1024, 800);
  await signIn(pl, LEAVER); await pl.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
  await menu(po, "Firms");
  const firmRow = po.locator(`[data-firm-row="${FIRM}"]`); await firmRow.waitFor({ timeout: 30_000 });
  await firmRow.getByRole("button", { name: `Change account manager: ${FIRM_NAME}` }).click();
  await po.locator('[data-field="account-manager"] option', { hasText: `Leaving Admin ${RUN}` }).waitFor({ state: "attached", timeout: 15_000 });
  await po.getByRole("dialog").getByLabel("Account manager", { exact: true }).selectOption({ label: `Leaving Admin ${RUN}` });
  await press(po, "[data-account-manager-save]", "[data-account-manager-done]");
  await menu(po, "Staff"); await row(po, LEAVER).waitFor({ timeout: 15_000 });
  await row(po, LEAVER).getByRole("button", { name: `Deactivate: Leaving Admin ${RUN}` }).click();
  await po.getByLabel("Reason").fill("Left ExpatReady (Sample)");
  await press(po, '[data-action-confirm="deactivate"]', "[data-handover-firms]");
  ok("J-117 W3 (clause 2; SA-7-22): the deactivated person's password and second step are gone", n(`select count(*) from plat_system_staff_credential where staff_id = '${idOf(LEAVER)}'`) === 0 && sql(`select status from plat_system_staff where email = '${LEAVER}'`) === "DEACTIVATED");
  await pl.reload(); await pl.getByLabel("Work email").waitFor({ timeout: 20_000 });
  await pl.getByLabel("Work email").fill(LEAVER); await pl.getByRole("button", { name: "Sign in", exact: true }).click();
  const no = await pl.locator("[data-system-sign-in-error]").innerText({ timeout: 15_000 });
  ok("J-117 W3 fail (clause 2; SA-7-22): their open console asks them to sign in, and the sign-in is refused in words", (await pl.getByRole("navigation", { name: "Console" }).count()) === 0 && no.length > 0, no);
  ok("J-117 W3 (SA-7-30): the handover prompt lists the firm they managed", (await po.locator("[data-handover-firms]").innerText()).includes(FIRM_NAME));
  await po.getByLabel("Move them to").selectOption({ label: `Taking Admin ${RUN}` });
  await po.screenshot({ path: join(SHOTS, "w3-handover-1440.png") });
  await press(po, "[data-handover-confirm]", '[data-staff-done]:has-text("handed over")');
  ok("J-117 W3 pass (clause 2; SA-7-30): \"Move all 1 firm\" hands the firm to another Admin", sql(`select staff_id from platform_firm_account_manager where firm_id = '${FIRM}'`) === idOf(HEIR));
  await menu(po, "Firms"); await firmRow.waitFor({ timeout: 30_000 });
  await firmRow.locator("[data-account-manager]").filter({ hasText: `Taking Admin ${RUN}` }).waitFor({ timeout: 15_000 });
  ok("J-117 W3: Firms shows the new account manager, nothing inactive", (await firmRow.locator("[data-account-manager-inactive]").count()) === 0);

  // W4 (clause 3)
  await menu(po, "Staff"); await row(po, NEW).waitFor({ timeout: 15_000 });
  await row(po, NEW).getByRole("button", { name: `Reset two-step: Joiner ${RUN}` }).click();
  await po.getByLabel("Reason").fill("New phone, identity checked on a video call (Sample)");
  await po.getByRole("checkbox", { name: /I checked who they are/ }).check();
  await press(po, '[data-action-confirm="reset"]', '[data-staff-done]:has-text("second step was reset")');
  await pj.reload();   // their next step in the open console
  await pj.locator("[data-system-sign-in]").waitFor({ timeout: 20_000 });
  const why = await pj.locator("[data-system-sign-in-ended]").innerText().catch(() => "");
  ok("J-117 W4 (clause 3; SA-7-31): the invitee's open console ends at once and asks for a new sign-in, saying why", why.length > 0, why);
  await pj.getByLabel("Work email").fill(NEW); await pj.getByRole("button", { name: "Sign in", exact: true }).click();
  await pj.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
  ok("J-117 W4: signing in again with the second step lets them back in", (await pj.locator("[data-system-who]").count()) === 1);

  // W5 (clause 4)
  const nid = idOf(NEW), lid = idOf(LEAVER);
  const trail = {
    giftRefused: n(`select count(*) from plat_system_audit where route = '/api/system/staff' and method = 'POST' and outcome = 'REFUSED' and at > now() - interval '30 minutes'`),
    invite: lines("/api/system/staff", "ALLOWED", nid), accept: lines("/api/system/invites/accept", "ALLOWED", nid),
    deactivate: lines("%/deactivate", "ALLOWED", lid), signInRefused: n(`select count(*) from plat_system_audit where route like '%/session/local' and outcome = 'REFUSED' and (staff_id::text = '${lid}' or target::text like '%${LEAVER}%')`),
    handover: lines("%/handover", "ALLOWED", lid), reset: lines("%/reset-mfa", "ALLOWED", nid),
    firmLine: n(`select count(*) from audit_event where firm_id = '${FIRM}' and action = 'platform.firm.account_manager_reassigned' and detail::text like '%${idOf(HEIR)}%'`),
  };
  ok("J-117 W5 (clause 4): every step has its line (REFUSED: the gmail invite, the deactivated sign-in; ALLOWED: invite, accept, deactivate, handover, reset; the firm's reassigned line)",
    Object.values(trail).every((v) => v >= 1), trail);

  // W6 the next capability's first step
  await menu(pj, "Firms");
  await pj.waitForURL(/\/system\/firms/, { timeout: 15_000 });
  await pj.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 15_000 });
  ok("J-117 W6 (next step): the new staff member opens Firms from the menu", /\/system\/firms/.test(pj.url()));
  await pj.screenshot({ path: join(SHOTS, "w6-firms-1440.png"), fullPage: true });
  ok("J-117 no page errors in the browser", errors.length === 0, errors.slice(0, 3));
} catch (e) {
  ok("J-117 the walk ran to the end", false, String(e).slice(0, 400));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
