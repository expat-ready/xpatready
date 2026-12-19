// FO-6ds addendum r154 part 1 (R1.54 W3, W6; QA-888; row FO-5s's W6; concept screens/FO-6ds/concept-addendum-r154-draft.md
// r2 §3 and §6, approved by Lead 39 on #3220, confirmed by Lead 42): in a real browser against the real routes (no fake
// API), on an isolated copy's stand-in signing page (never :4400, no vendor call):
//   S1 "Sign for the firm" (A-1..A-5): who sees the card, consent before the frame (recorded once), the frame on the
//      stand-in page, the firm's signature closing it, the filing gap (M1), refusals in words;
//   S2 "Signed copy" and "Evidence" (B-1, B-2) on the retainer page and the prospect's card, their bytes the stored hashes;
//      none before signing, none on paper, none for another firm;
//   S3 "Sent" words and the hidden firm-signer select (C-1, D-0) on the Signature requests section.
// Each rule a pass and a fail; keyboard only through S1 and S2; axe-core and no sideways scroll at 375, 1024 and 1440.
// Set-up by screens where J-53/J-54 walk them (template, conflict check, prepare and send); the client signs by their
// emailed link (code by email, P-564) on the door and the stand-in page. Some refusals are forced by answering one read
// differently in the browser (said on each line); the API answers them for real. Sample values; US$0, no model call, no
// vendor call, no live email (the copy's demo inbox). Legal points (consent, evidence): Unconfirmed: no counsel.
//   zsh studio/tools/isolated.sh screens_r154 4441 start PLATFORM_IDENTITY=local && tsx studio/tests/check_fo6ds_r154_browser.ts 4441 xr_studio_screens_r154
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import { CONSENT_TEXT as DOOR_CONSENT_TEXT, CONSENT_TEXT_VERSION as DOOR_CONSENT_VERSION } from "../api/src/front-office/signing/door.ts";
import { CONSENT_TEXT as WEB_CONSENT_TEXT, CONSENT_TEXT_VERSION as WEB_CONSENT_VERSION } from "../web/src/modules/front-office/retainers/contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "FO-6ds", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const CONSENT = DOOR_CONSENT_TEXT;   // the words the door shows the client (review round 1, nit 3: pinned below)

await seedSampleFirms(db);
await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
const staffOf = (actor: string) => { const [id, email, name] = sql(`select id || '|' || email || '|' || display_name from platform_staff where firm_id = '${A}' and actor_id = '${actor}'`).split("|"); return { id, email, name }; };
const R = staffOf("user-R");   // Owner + Case Manager with a licence: the retainers' representative
/** A second Owner of firm A (not the representative). */
const S = (() => {
  const email = `r154-owner-${run}@sample-firm.example.com`, name = `Sample Owner ${run}`;
  const id = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${A}', '${email}', '${name}', 'r154-owner-${run}', now()) returning id`);
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${A}', '${id}', 'OWNER', 'seed:FO-6ds-r154-test')`);
  return { id, email, name };
})();
const RB = { email: sql(`select email from platform_staff where firm_id = '${FB}' order by actor_id limit 1`) };
const person = (tag: string) => {
  const email = `r154.${tag.toLowerCase()}.${run}@example.com`, given = `Client${tag}${run}`;
  const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', '${given}', 'Sample', '${email}', 'test', now()) returning id`);
  return { pid, email, name: `${given} Sample` };
};
const prospect = (who: ReturnType<typeof person>) => {
  sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${A}', '${who.pid}', 'MANUAL', 'WEBSITE', '${R.id}', 'ENGAGED', now(), 'test', 'test', now())`);
  const id = sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    select gen_random_uuid(), '${A}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${A}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${who.pid}', '${who.pid}', '${R.id}', 'test', now() from fo_lead l where l.person_id = '${who.pid}' returning id`);
  sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'test' from fo_prospect where id = '${id}'`);
  return { id, ...who };
};
const PA = prospect(person("A")), PB = prospect(person("B"));   // A: signed through; B: stays Sent, then signed on paper

async function signIn(firmKey: string, email: string): Promise<string> {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string }; if (b.token) return b.token;
  console.error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`); process.exit(2);
}
const tok = { R: await signIn("sample-firm", R.email), S: await signIn("sample-firm", S.email), RB: await signIn("sample-solo", RB.email) };
type Ans = { status: number; body: any; text: string; bytes: Buffer };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
/** One caller with its own cookie jar (the door's signing session is an http-only cookie). */
const jar = () => {
  const c = new Map<string, string>();
  return async (method: string, path: string, body?: unknown, token?: string): Promise<Ans> => {
    const form = body instanceof FormData;
    const headers: Record<string, string> = { ...(body && !form ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...(c.size ? { cookie: [...c].map(([k, v]) => `${k}=${v}`).join("; ") } : {}) };
    const r = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, { method, redirect: "manual", headers, body: form ? body : body === undefined ? undefined : JSON.stringify(body) });
    for (const s of r.headers.getSetCookie()) { const [kv] = s.split(";"); const i = kv.indexOf("="); if (i > 0) c.set(kv.slice(0, i).trim(), kv.slice(i + 1).trim()); }
    const bytes = Buffer.from(await r.arrayBuffer()), text = bytes.toString("utf8"); let b: unknown = null; try { b = JSON.parse(text); } catch { /* not JSON */ }
    return { status: r.status, body: b, text, bytes };
  };
};
const api = jar();
type Mail = { subject: string; body: string };
const inbox = async (address: string): Promise<Mail[]> => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).json().catch(() => ({}))) as { messages?: Mail[] }).messages ?? [];
const SIGN_LINK = /https?:\/\/[^\s)>"]+\/sign\/[^\s)>"]+/;
sql(`update fo_retainer_template set active = false where firm_id = '${A}'`);   // re-runnable: one active template

const browser = await chromium.launch(launchLib.chromiumOptions());
const errors: string[] = [];
const pageAs = async (t: string, width = 1440): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce", acceptDownloads: true });
  await ctx.route(/boldsign\.com|signing\.fake\.invalid/, (r) => r.abort());
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), t);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p;
};
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `r154-${name}.png`), fullPage: true });
const axe = async (p: Page, where: string) => {
  const r = await new AxeBuilder({ page: p }).withTags(TAGS).include("main").analyze(), bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`R1.54 FO-6ds r154 axe-core (WCAG 2.2 AA): no serious or critical finding — ${where}`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(", ")}`));
};
const retainerOf = (prospectId: string) => sql(`select id from fo_retainer where firm_id = '${A}' and prospect_id = '${prospectId}' order by created_at desc limit 1`);
const statusOf = (id: string) => sql(`select status from fo_retainer where id = '${id}'`);
const requestOf = (retainerId: string) => sql(`select id from fo_signature_request where firm_id = '${A}' and document_id = '${retainerId}' order by sent_at desc limit 1`);
const firmCard = (p: Page) => p.locator("[data-firm-sign]");
const openRetainer = async (p: Page, id: string) => { await p.goto(`${BASE}/front-office/retainers/${id}`); await p.locator("[data-retainer-status]").waitFor({ timeout: 30_000 }); };
const download = async (p: Page, click: () => Promise<unknown>) => { const [d] = await Promise.all([p.waitForEvent("download", { timeout: 15_000 }), click()]); return sha(readFileSync(await d.path())); };

const r = await pageAs(tok.R);
try {
  ok("R1.54 FO-6ds r154 A-2: the staff page's consent words and version are the door's own (door.ts CONSENT_TEXT, CONSENT_TEXT_VERSION)",
    WEB_CONSENT_TEXT === DOOR_CONSENT_TEXT && WEB_CONSENT_VERSION === DOOR_CONSENT_VERSION, { web: [WEB_CONSENT_TEXT, WEB_CONSENT_VERSION], door: [DOOR_CONSENT_TEXT, DOOR_CONSENT_VERSION] });
  // ------------------------------------------------------------------------------------------------ set-up by screens (J-53/J-54's path)
  await r.goto(`${BASE}/front-office/settings/retainer-templates`); await r.getByRole("heading", { name: "Retainer templates" }).waitFor({ timeout: 30_000 });
  const [dlS] = await Promise.all([r.waitForEvent("download"), r.getByRole("button", { name: "Download a starter template" }).click()]);
  await r.getByRole("button", { name: "Upload template" }).click(); const up = r.getByRole("dialog", { name: "Upload template" });
  await up.getByLabel("Name").fill(`Standard retainer ${run}`); await up.getByLabel("Template file (.docx)").setInputFiles(await dlS.path());
  await up.getByRole("button", { name: "Upload template" }).click(); await up.waitFor({ state: "detached", timeout: 15_000 });
  const card = r.locator("[data-retainer-card]"), status = r.locator("[data-retainer-status]");
  for (const pr of [PA, PB]) {
    await r.goto(`${BASE}/front-office/prospects/${pr.id}`);
    const panel = r.locator("[data-conflict-panel]"); await panel.getByRole("button", { name: "Run a check" }).click({ timeout: 30_000 });
    const check = r.getByRole("dialog", { name: "Run a conflict check" }); await check.locator("[data-searched]").waitFor({ timeout: 15_000 });
    await check.getByLabel("No conflict").check(); await check.getByRole("button", { name: "Save check" }).click(); await check.waitFor({ state: "detached", timeout: 15_000 });
    await card.getByRole("button", { name: "Prepare retainer" }).click({ timeout: 30_000 });
    const prep = r.getByRole("dialog", { name: "Prepare retainer" });
    await prep.getByLabel("Template").locator("option", { hasText: `Standard retainer ${run}` }).waitFor({ state: "attached", timeout: 10_000 });
    await prep.getByRole("button", { name: "Prepare retainer" }).click();
    await r.waitForURL(/\/front-office\/retainers\//, { timeout: 15_000 }); await status.waitFor({ timeout: 15_000 });
    await r.getByLabel("Fee 1: amount").fill("1500"); await r.getByRole("button", { name: /^Save as version \d+$/ }).click();
    await r.locator("[data-version]", { hasText: "Version 2" }).waitFor({ timeout: 15_000 });
    await r.locator("[data-check-and-send]").click(); const s = r.getByRole("dialog", { name: /^Send to .* to sign$/ }); await s.waitFor();
    await s.getByRole("button", { name: /^Send to / }).click(); await status.filter({ hasText: "Sent" }).waitFor({ timeout: 15_000 });
  }
  const RA = retainerOf(PA.id), RBt = retainerOf(PB.id), QA = requestOf(RA);
  ok("R1.54 FO-6ds r154 setup: two retainers Sent by screens, each with a live request", statusOf(RA) === "SENT" && statusOf(RBt) === "SENT" && !!QA, { RA: statusOf(RA), RB: statusOf(RBt) });

  // ------------------------------------------------------------------------------------------------ A-1 fail and B-1 fail on Sent
  await openRetainer(r, RA);
  ok("R1.54 FO-6ds r154 A-1 fail: a Sent retainer shows no \"Sign for the firm\" card", await firmCard(r).count() === 0);
  ok("R1.54 FO-6ds r154 B-1 fail: before signing, no \"Signed copy\" or \"Evidence\"", await r.getByRole("button", { name: /signed copy|signing evidence/i }).count() === 0);

  // ------------------------------------------------------------------------------------------------ the client signs (door, code by email, stand-in page)
  let link = ""; await until(async () => { link = (await inbox(PA.email)).map((m) => m.body.match(SIGN_LINK)?.[0]).find(Boolean) ?? ""; return !!link; }, 15_000);
  const token = link.match(/\/sign\/([^/?#\s]+)/)?.[1] ?? "none", door = jar();
  const st = await door("GET", `/api/public/sign/${token}`); await door("POST", `/api/public/sign/${token}/code`, {});
  let code = ""; await until(async () => { const m = (await inbox(PA.email))[0]; code = /code/i.test(`${m?.subject} ${m?.body}`) ? (m.body.match(/\b(\d{6})\b/)?.[1] ?? "") : ""; return !!code; }, 15_000);
  await door("POST", `/api/public/sign/${token}/code/verify`, { code });
  await door("POST", `/api/public/sign/${token}/consent`, { agree: true, consentTextVersion: st.body?.consentTextVersion });
  const ses = await door("GET", `/api/public/sign/${token}/session`);
  const cp = await pageAs(""); await cp.goto(new URL(String(ses.body?.url ?? "/"), BASE).toString()); await cp.getByRole("button", { name: /^sign/i }).first().click({ timeout: 15_000 });
  await until(async () => statusOf(RA) === "CLIENT_SIGNED", 30_000); await cp.context().close();
  ok("R1.54 FO-6ds r154 setup: client A signed by their emailed link; the retainer reads Client signed", statusOf(RA) === "CLIENT_SIGNED", statusOf(RA));

  // ------------------------------------------------------------------------------------------------ A-1: who sees the button
  const other = await pageAs(tok.S); await openRetainer(other, RA); await firmCard(other).locator("[data-waiting-firm], [data-filing]").waitFor({ timeout: 15_000 });
  ok("R1.54 FO-6ds r154 A-1 fail: another Owner reads \"Waiting for <representative> to sign for the firm.\" and has no button",
    (await firmCard(other).innerText()).includes(`Waiting for ${R.name} to sign for the firm.`) && await other.getByRole("button", { name: "Sign for the firm" }).count() === 0, await firmCard(other).innerText());
  const forced = await api("POST", `/api/front-office/retainers/${RA}/firm-signing-link`, { consent: true, consentTextVersion: "sign-electronically-v1" }, tok.S);
  ok("R1.54 FO-6ds r154 A-1 fail (API): the other Owner's forced link is 403 NOT_THE_REPRESENTATIVE", forced.status === 403 && forced.body?.code === "NOT_THE_REPRESENTATIVE", forced.text.slice(0, 200));
  await other.context().close();
  await openRetainer(r, RA); await firmCard(r).getByRole("checkbox").waitFor({ timeout: 15_000 });
  const cardText = await firmCard(r).innerText();
  ok("R1.54 FO-6ds r154 A-1 pass: the representative sees \"Sign for the firm\" with \"<client> signed on <date>. You sign last, as the representative.\"",
    await r.getByRole("heading", { name: "Sign for the firm" }).count() === 1 && /signed on \d{1,2} [A-Z][a-z]{2} \d{4}\. You sign last, as the representative\./   /* ONE-FORMATTER: "2 Dec 2026" */.test(cardText), cardText);
  for (const w of [375, 1024, 1440]) {
    await r.setViewportSize({ width: w, height: 900 });
    const wide = await r.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), h = (await r.getByRole("button", { name: "Sign for the firm" }).boundingBox())?.height ?? 0;
    ok(`R1.54 FO-6ds r154 ${w} px: no sideways scroll on Client signed${w === 375 ? "; the button at least 44 px tall" : ""}`, wide <= 0 && (w !== 375 || h >= 44), { wide, h });
    await axe(r, `the retainer page in Client signed at ${w} px`); await shot(r, `client-signed-${w}`);
  }

  // ------------------------------------------------------------------------------------------------ A-2: consent before the frame
  const signBtn = r.getByRole("button", { name: "Sign for the firm" }), agree = firmCard(r).getByRole("checkbox", { name: CONSENT });
  ok("R1.54 FO-6ds r154 A-2 fail: unticked, the button is disabled", !(await agree.isChecked()) && await signBtn.isDisabled());
  // A-5 / A-2 fail: a stale wording version (forced: the browser sends the old version once; the API answers for real).
  await r.route(`**/api/front-office/retainers/${RA}/firm-signing-link`, (rt) => rt.continue({ postData: JSON.stringify({ consent: true, consentTextVersion: "sign-electronically-v0" }) }), { times: 1 });
  await agree.check(); await signBtn.click();
  await firmCard(r).getByText("The consent wording changed. Open the agreement again to read it.").waitFor({ timeout: 15_000 });
  ok("R1.54 FO-6ds r154 A-2/A-5 fail: a stale consent version → \"The consent wording changed. Open the agreement again to read it.\", unticked again, no frame, no consent recorded",
    !(await agree.isChecked()) && await r.locator("[data-firm-frame]").count() === 0 && sql(`select count(*) from fo_signer where request_id = '${QA}' and role = 'FIRM' and consented_at is not null`) === "0");

  // ------------------------------------------------------------------------------------------------ A-3 + keyboard: open the frame by keyboard only, Cancel, open again
  await r.reload(); await agree.waitFor({ timeout: 15_000 });
  await r.locator("h1").focus();
  for (let i = 0; i < 40 && !(await agree.evaluate((e) => e === document.activeElement)); i++) await r.keyboard.press("Tab");
  await r.keyboard.press("Space"); await r.keyboard.press("Tab");
  const onButton = await signBtn.evaluate((e) => e === document.activeElement); await r.keyboard.press("Enter");
  const frame = r.locator("iframe[data-firm-frame]"); await frame.waitFor({ timeout: 15_000 });
  ok("R1.54 FO-6ds r154 keyboard: Tab to the consent box, Space ticks it, Tab to \"Sign for the firm\", Enter opens the frame", onButton && await frame.count() === 1);
  ok("R1.54 FO-6ds r154 A-3 pass: the frame is titled \"Signing page\", shows the stand-in page, with \"Open the signing page in a new tab\"",
    await frame.getAttribute("title") === "Signing page" && await r.frameLocator("iframe[data-firm-frame]").getByRole("heading", { name: /Test signing page/ }).count() === 1 && await r.getByRole("link", { name: "Open the signing page in a new tab" }).count() === 1);
  await shot(r, "frame-1440");
  await firmCard(r).getByRole("button", { name: "Cancel" }).click(); await frame.waitFor({ state: "detached" });
  await signBtn.click(); await frame.waitFor({ timeout: 15_000 });
  ok("R1.54 FO-6ds r154 A-2 pass: consent is recorded once, with one audit line, after two opens",
    sql(`select count(*) from fo_signer where request_id = '${QA}' and role = 'FIRM' and consented_at is not null and consent_text_version = 'sign-electronically-v1'`) === "1"
      && sql(`select count(*) from audit_event where firm_id = '${A}' and action = 'signing.consent_recorded' and entity_key = '${QA}' and detail->>'signerId' = (select id::text from fo_signer where request_id = '${QA}' and role = 'FIRM')`) === "1");   // the client's own consent is a line of its own

  // ------------------------------------------------------------------------------------------------ A-4: signing in the frame closes it, then Signed
  await r.frameLocator("iframe[data-firm-frame]").getByRole("button", { name: /^sign/i }).first().click({ timeout: 15_000 });
  const done = await r.getByText(`Signed. The signed copy is filed on ${PA.name}.`).waitFor({ timeout: 45_000 }).then(() => true, () => false);
  ok("R1.54 FO-6ds r154 A-4 pass (J-54 W3 by screens): signing in the frame closes it; the page reads \"Signed. The signed copy is filed on <client>.\" and the retainer is Signed",
    done && await r.locator("[data-firm-frame]").count() === 0 && statusOf(RA) === "SIGNED" && (await status.innerText()) === "Signed", { done, status: statusOf(RA) });
  ok("R1.54 FO-6ds r154 A-1 fail: on Signed the button is gone", await r.getByRole("button", { name: "Sign for the firm" }).count() === 0);
  await shot(r, "signed-1440");

  // ------------------------------------------------------------------------------------------------ B-1/B-2: Signed copy and Evidence, page and card
  const [sealedSha, auditSha] = sql(`select sealed_sha256 || '|' || audit_sha256 from fo_signing_evidence where request_id = '${QA}'`).split("|");
  await r.getByRole("button", { name: "Signed copy" }).waitFor({ timeout: 15_000 });
  const pageSealed = await download(r, () => r.getByRole("button", { name: "Signed copy" }).click());
  const pageAudit = await download(r, () => r.getByRole("button", { name: "Evidence" }).click());
  ok("R1.54 FO-6ds r154 B-1/B-2 pass: the retainer page's Signed copy is the sealed file (sha256 = evidence.sealedSha256), its Evidence the audit file (auditSha256)",
    !!sealedSha && pageSealed === sealedSha && pageAudit === auditSha, { pageSealed, sealedSha, pageAudit, auditSha });
  await r.route(`**/api/front-office/retainers/${RA}/download-link`, (rt) => rt.abort("connectionreset"), { times: 1 });
  await r.getByRole("button", { name: "Evidence" }).click();
  const lostWords = await r.getByText("Could not download the file. Please try again.").waitFor({ timeout: 10_000 }).then(() => true, () => false);
  ok("R1.54 FO-6ds r154 B-2 fail (breaker m3): a lost connection on a download says \"Could not download the file. Please try again.\", never the browser's \"Failed to fetch\"",
    lostWords && await r.getByText("Failed to fetch").count() === 0);
  await r.goto(`${BASE}/front-office/prospects/${PA.id}`); await card.locator("[data-signed-files]").waitFor({ timeout: 30_000 });
  const line = await card.locator("[data-signed-line]").innerText();
  ok("R1.54 FO-6ds r154 B-1 pass (J-54 W6, row FO-5s): the prospect's card reads \"Signed by <client> and <representative> on <date>.\" with Signed copy and Evidence",
    line.startsWith(`Signed by ${PA.name} and ${R.name} on `) && await card.getByRole("button", { name: "Signed copy" }).count() === 1 && await card.getByRole("button", { name: "Evidence" }).count() === 1, line);
  await card.getByRole("button", { name: "Signed copy" }).focus();
  const kbd = await download(r, () => r.keyboard.press("Enter"));
  await r.keyboard.press("Tab"); const evFocused = await card.getByRole("button", { name: "Evidence" }).evaluate((e) => e === document.activeElement);
  ok("R1.54 FO-6ds r154 keyboard: Enter on the card's Signed copy downloads the sealed file; Tab reaches Evidence", kbd === sealedSha && evFocused);
  for (const w of [375, 1024, 1440]) {
    await r.setViewportSize({ width: w, height: 900 });
    const wide = await r.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), h = (await card.getByRole("button", { name: "Signed copy" }).boundingBox())?.height ?? 0;
    ok(`R1.54 FO-6ds r154 ${w} px: no sideways scroll on the prospect with the signed card${w === 375 ? "; Signed copy at least 44 px tall" : ""}`, wide <= 0 && (w !== 375 || h >= 44), { wide, h });
    // UI-3a (#7789): the keyboard step above left the page scrolled, so at 1440 "Log a call" sat half under the sticky header,
    // where the user menu's button now is (axe target-size, obscured). As in AG9-REQUEST (check_c617), axe reads the page from a
    // set place: its top, the way it first shows.
    await r.evaluate(() => window.scrollTo(0, 0));
    await axe(r, `the prospect page with the signed retainer card at ${w} px`); await shot(r, `card-signed-${w}`);
  }
  await r.setViewportSize({ width: 1440, height: 900 });

  // ------------------------------------------------------------------------------------------------ B-1 fails: another firm, signed on paper
  const fb = await api("POST", `/api/front-office/retainers/${RA}/download-link`, { file: "signed" }, tok.RB);
  const fbPage = await pageAs(tok.RB); await fbPage.goto(`${BASE}/front-office/retainers/${RA}`); await fbPage.getByRole("heading", { name: "Retainer not found" }).waitFor({ timeout: 30_000 });
  ok("R1.54 FO-6ds r154 B-1 fail: another firm's user gets 404 for the signed copy and \"Retainer not found\" with no buttons",
    fb.status === 404 && await fbPage.getByRole("button", { name: /Signed copy|Evidence/ }).count() === 0, fb.status);
  await fbPage.context().close();
  const paper = new FormData(); paper.set("expectedVersion", "2"); paper.set("reason", "Signed at the office (Sample)");
  paper.set("file", new Blob([Buffer.from(`%PDF-1.4\n% Sample paper copy ${run}\n%%EOF\n`, "latin1")], { type: "application/pdf" }), "paper.pdf");
  const off = await api("POST", `/api/front-office/retainers/${RBt}/signed-offline`, paper, tok.R);
  await openRetainer(r, RBt);
  const noE = await api("POST", `/api/front-office/retainers/${RBt}/download-link`, { file: "evidence" }, tok.R);
  ok("R1.54 FO-6ds r154 B-1 fail: a retainer signed on paper shows no Signed copy or Evidence on its page; the API answers 409 NO_E_SIGNED_COPY",
    off.status < 300 && statusOf(RBt) === "SIGNED_OFFLINE" && await r.getByRole("button", { name: /^(Signed copy|Evidence)$/ }).count() === 0 && noE.status === 409 && noE.body?.code === "NO_E_SIGNED_COPY", { off: off.status, noE: noE.text.slice(0, 160) });

  // ------------------------------------------------------------------------------------------------ A-5 (forced reads): CLIENTS_FIRST, and the filing gap (M1)
  const PC = prospect(person("C"));
  // A Sent retainer whose page is told it is Client signed (the browser answers that one read): the API refuses for real.
  await r.goto(`${BASE}/front-office/prospects/${PC.id}`);
  const panelC = r.locator("[data-conflict-panel]"); await panelC.getByRole("button", { name: "Run a check" }).click({ timeout: 30_000 });
  const checkC = r.getByRole("dialog", { name: "Run a conflict check" }); await checkC.locator("[data-searched]").waitFor({ timeout: 15_000 });
  await checkC.getByLabel("No conflict").check(); await checkC.getByRole("button", { name: "Save check" }).click(); await checkC.waitFor({ state: "detached", timeout: 15_000 });
  await card.getByRole("button", { name: "Prepare retainer" }).click({ timeout: 30_000 });
  const prepC = r.getByRole("dialog", { name: "Prepare retainer" });
  await prepC.getByLabel("Template").locator("option", { hasText: `Standard retainer ${run}` }).waitFor({ state: "attached", timeout: 10_000 });
  await prepC.getByRole("button", { name: "Prepare retainer" }).click(); await r.waitForURL(/\/front-office\/retainers\//, { timeout: 15_000 }); await status.waitFor({ timeout: 15_000 });
  await r.getByLabel("Fee 1: amount").fill("900"); await r.getByRole("button", { name: /^Save as version \d+$/ }).click(); await r.locator("[data-version]", { hasText: "Version 2" }).waitFor({ timeout: 15_000 });
  await r.locator("[data-check-and-send]").click(); const sC = r.getByRole("dialog", { name: /^Send to .* to sign$/ }); await sC.waitFor();
  await sC.getByRole("button", { name: /^Send to / }).click(); await status.filter({ hasText: "Sent" }).waitFor({ timeout: 15_000 });
  const RC = retainerOf(PC.id);
  await r.route(new RegExp(`/api/front-office/retainers/${RC}$`), async (rt) => { const res = await rt.fetch(); const j = await res.json(); await rt.fulfill({ response: res, json: { ...j, status: "CLIENT_SIGNED" } }); });
  await openRetainer(r, RC); await firmCard(r).getByRole("checkbox").waitFor({ timeout: 15_000 });
  await firmCard(r).getByRole("checkbox", { name: CONSENT }).check(); await r.getByRole("button", { name: "Sign for the firm" }).click();
  await firmCard(r).getByText("The firm signs last, after every client has signed.").waitFor({ timeout: 15_000 });
  ok("R1.54 FO-6ds r154 A-5 fail (forced read: the page is told Client signed while the API knows Sent): CLIENTS_FIRST in the API's words, no frame, no consent recorded",
    await r.locator("[data-firm-frame]").count() === 0 && sql(`select count(*) from fo_signer where request_id = '${requestOf(RC)}' and role = 'FIRM' and consented_at is not null`) === "0");
  // A-5: the link ended, and the provider lost the agreement (the stand-in cannot end or lose one: the link's answer is forced,
  // in the API's own shape and code, firm-link.ts). Review round 1, finding 1: LINK_LOST never says "Send it again".
  const tick = firmCard(r).getByRole("checkbox", { name: CONSENT }), signFirm = r.getByRole("button", { name: "Sign for the firm" });
  for (const [code, detail, words] of [["LINK_ENDED", "This agreement can no longer be signed.", "This agreement can no longer be signed."],
    ["LINK_LOST", "The signing provider no longer knows this agreement. Send it again.", "The signing provider no longer has this agreement, so it cannot be signed here. Withdraw it, or record it as signed offline."]] as const) {
    await r.route(`**/api/front-office/retainers/${RC}/firm-signing-link`, (rt) => rt.fulfill({ status: 409, contentType: "application/problem+json", body: JSON.stringify({ type: "about:blank", title: "Not possible", status: 409, detail, code }) }), { times: 1 });
    await tick.check(); await signFirm.click(); await firmCard(r).getByText(words).waitFor({ timeout: 15_000 });
    ok(`R1.54 FO-6ds r154 A-5 fail (forced answer ${code}): "${words}" shows, no frame; the box is unticked so the button is not a dead one${code === "LINK_LOST" ? "; no \"Send it again\"" : ""}`,
      await r.locator("[data-firm-frame]").count() === 0 && !(await tick.isChecked()) && await signFirm.isDisabled() && !(await firmCard(r).innerText()).includes("Send it again"));
  }
  // M1 with the frame open (review round 1, finding 2): the link is forced to open a page of this copy, then the signing state
  // is forced to "the firm signed, the request still Client signed": the frame must close on that alone, with "Filing…".
  await r.route(`**/api/front-office/retainers/${RC}/firm-signing-link`, (rt) => rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ url: `${BASE}/api/health`, expiresAt: new Date(Date.now() + 600_000).toISOString() }) }));
  // Breaker m1: the request ended meanwhile (withdrawn: forced read CANCELLED) closes the frame and reads the retainer again.
  await tick.check(); await signFirm.click(); await r.locator("iframe[data-firm-frame]").waitFor({ timeout: 15_000 });
  await r.route(`**/api/front-office/retainers/${RC}/signing`, async (rt) => { const res = await rt.fetch(); const j = await res.json(); await rt.fulfill({ response: res, json: { ...j, status: "CANCELLED" } }); });
  const endedClosed = await r.locator("iframe[data-firm-frame]").waitFor({ state: "detached", timeout: 30_000 }).then(() => true, () => false);
  ok("R1.54 FO-6ds r154 A-4 fail (breaker m1, forced read CANCELLED): a request withdrawn while the frame is open closes the frame", endedClosed);
  await r.unroute(`**/api/front-office/retainers/${RC}/signing`); await r.reload(); await tick.waitFor({ timeout: 15_000 });
  await tick.check(); await signFirm.click(); await r.locator("iframe[data-firm-frame]").waitFor({ timeout: 15_000 });
  await r.route(`**/api/front-office/retainers/${RC}/signing`, async (rt) => { const res = await rt.fetch(); const j = await res.json(); await rt.fulfill({ response: res, json: { ...j, status: "CLIENT_SIGNED", signers: j.signers.map((x: { role: string }) => (x.role === "FIRM" ? { ...x, signedAt: new Date().toISOString() } : x)) } }); });
  const closed = await r.locator("iframe[data-firm-frame]").waitFor({ state: "detached", timeout: 30_000 }).then(() => true, () => false);
  ok("R1.54 FO-6ds r154 A-4 pass (M1, forced read, frame open): the firm's recorded signature alone closes the frame, with \"You signed. Filing the signed copy…\" and no button",
    closed && (await firmCard(r).locator("[data-filing]").innerText().catch(() => "")).includes("You signed. Filing the signed copy…") && await signFirm.count() === 0);
  // M1 after a reload: the same forced read.
  await r.reload(); await firmCard(r).locator("[data-filing]").waitFor({ timeout: 15_000 });
  ok("R1.54 FO-6ds r154 A-1/A-4 fail (M1, forced read): after the firm signed and before Signed, a reload shows \"You signed. Filing the signed copy…\" and no button",
    (await firmCard(r).innerText()).includes("You signed. Filing the signed copy…") && await r.getByRole("button", { name: "Sign for the firm" }).count() === 0 && await firmCard(r).getByRole("checkbox").count() === 0);
  await r.unrouteAll({ behavior: "wait" });

  // ------------------------------------------------------------------------------------------------ C-1 / D-0 on the Signature requests section
  await r.goto(`${BASE}/front-office/prospects/${PC.id}`);
  const sec = r.locator("[data-signature-requests]"); await sec.locator("[data-empty], [data-request]").first().waitFor({ timeout: 30_000 });
  await sec.getByRole("button", { name: "Send for signature" }).click(); const d = r.getByRole("dialog", { name: "Send for signature" }); await d.getByRole("checkbox").first().waitFor();
  ok("R1.54 FO-6ds r154 D-0 pass: the Send panel shows no firm-signer select", await d.getByLabel(/Firm signer/).count() === 0 && !(await d.innerText()).includes("No firm signer"));
  await d.getByLabel("File").setInputFiles({ name: "Offer letter.pdf", mimeType: "application/pdf", buffer: Buffer.from(`%PDF-1.4\n% Sample offer ${run}\n%%EOF\n`, "latin1") });
  await d.getByRole("button", { name: "Send", exact: true }).click(); await d.waitFor({ state: "detached", timeout: 15_000 });
  const toast = await r.getByText(/^Sent for signature:/).innerText({ timeout: 10_000 }), row = sec.locator("[data-request]").first(); await row.waitFor();
  ok("R1.54 FO-6ds r154 C-1 pass: after Send the toast reads \"Sent for signature: <title>.\" and the row \"Sent\"", toast === "Sent for signature: Offer letter." && await row.locator("[data-status]").innerText() === "Sent", toast);
  const words = `${toast}\n${await sec.innerText()}`;
  ok("R1.54 FO-6ds r154 C-1 fail: no text on the section matches /no one is emailed|Recorded/", !/no one is emailed|Recorded/.test(words), words.slice(0, 300));

  ok("R1.54 FO-6ds r154: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
