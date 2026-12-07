// FO-6cs (R1.55 W3, R1.61 W2-W3; concept product/screens/fo-6cs-client-signing/concept.md §3, §6): the client's signing
// page at /sign/:token, in a real browser against FO-6's real door (no fake API), on the fake signing adapter's stand-in
// page (P-561: no vendor call). BR-1 to BR-8, each a pass and a fail; keyboard only; axe-core (WCAG 2.2 AA) at 375, 1024
// and 1440 px on every state; no sideways scroll. Live links come from a real Send (FO-5 + FO-6 part 3) and the demo
// inbox; the ended links (withdrawn, updated, signed on paper, declined, expired) are written by SQL, as
// tests/check_fo6_door.ts writes them (stand-ins, said). Seeds the Sample firms itself. Sample values; US$0, no model call,
// no vendor call, no live mail. Legal points (consent, decline): Unconfirmed: no counsel. Arguments: the isolated copy's
// port and database, both required; the copy must run local with no STUDIO_PUBLIC_URL (the stand-in page is on its origin):
//   zsh studio/tools/isolated.sh screens_fo6cs 4566 start PLATFORM_IDENTITY=local && tsx studio/tests/check_fo6cs_signing_page_browser.ts 4566 xr_studio_screens_fo6cs
import "reflect-metadata";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { buildDocx } from "../api/src/front-office/retainers/docx.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "screens", "fo-6cs-client-signing", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const SIGN_LINK = /https?:\/\/[^\s)>"]+\/sign\/([0-9a-f]{32}\.[A-Za-z0-9_-]{43})/;
const NOT_WORK = "This link does not work.";

// ------------------------------------------------------------------------------------------------ setup (Sample)
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
await db.$disconnect();
const firmA = sql(`select id from platform_firm where key = 'sample-firm'`), firmName = sql(`select operating_name from platform_firm where id = '${firmA}'`);
const [ownerId, ownerEmail] = sql(`select id || '|' || email from platform_staff where actor_id = 'user-R'`).split("|");
const session = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) })).json() as { token?: string };
if (!firmA || !session.token || fo.failed.length) { console.error("STOP  setup: the Sample firms or the local sign-in are missing (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
const tok = session.token;
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
async function staff(method: string, path: string, body?: unknown, form?: FormData): Promise<Ans> {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${tok}`, ...(form ? {} : { "content-type": "application/json" }) }, body: form ?? (body === undefined ? undefined : JSON.stringify(body)) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* not JSON */ } return { status: r.status, body: b, text };
}
type Mail = { subject: string; body: string };
const inbox = async (address: string): Promise<Mail[]> => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).json().catch(() => ({}))) as { messages?: Mail[] }).messages ?? [];
const person = (tag: string) => {
  const given = `Signer${tag}${run}`, email = `fo6cs.${tag.toLowerCase()}.${run}@example.com`;
  const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmA}', '${given}', 'Sample', '${email}', 'test', now()) returning id`);
  return { pid, email, given };
};
type Person = ReturnType<typeof person>;
/** An engaged individual prospect with a cleared conflict check (stand-ins by SQL, as tests/check_fo6_door.ts). */
const prospect = (p: Person) => {
  sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${firmA}', '${p.pid}', 'MANUAL', 'WEBSITE', '${ownerId}', 'ENGAGED', now(), 'test', 'test', now())`);
  const id = sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    select gen_random_uuid(), '${firmA}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${firmA}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${p.pid}', '${p.pid}', '${ownerId}', 'test', now() from fo_lead l where l.person_id = '${p.pid}' returning id`);
  sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'test' from fo_prospect where id = '${id}'`);
  sql(`insert into fo_conflict_check (id, firm_id, party_kind, person_id, prospect_id, searched_name, searched_email, matches, result, checked_by) values (gen_random_uuid(), '${firmA}', 'PERSON', '${p.pid}', '${id}', '${p.given} Sample', '${p.email}', '[]', 'NO_CONFLICT', '${ownerId}') returning id`);
  return id;
};
const form = new FormData();
form.set("name", `FO-6cs retainer ${run} (Sample)`);
form.set("file", new Blob([new Uint8Array(buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"])).buffer as ArrayBuffer], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), "fo6cs.docx");
sql(`update fo_retainer_template set active = false where firm_id = '${firmA}'`);
const tpl = await staff("POST", "/front-office/retainer-templates", undefined, form);
ok("FO-6cs setup: a retainer template is uploaded (FO-5)", tpl.status < 300 && !!tpl.body?.id, tpl.text.slice(0, 200));
/** A real Send (FO-5 + FO-6 part 3) and the client's emailed link: the retainer id, its newest request and the token. */
const sent = async (tag: string) => {
  const p = person(tag), prId = prospect(p);
  const d = await staff("POST", `/front-office/prospects/${prId}/retainers`, { templateId: tpl.body?.id, fees: [{ label: "Deposit on signing", amountMinor: 150000, when: "ON_SIGNING" }] });
  const s = d.body?.id ? await staff("POST", `/front-office/retainers/${d.body.id}/send`, { expectedVersion: 1 }) : d;
  let token = "";
  await until(async () => { token = (await inbox(p.email)).map((m) => m.body.match(SIGN_LINK)?.[1]).find(Boolean) ?? ""; return !!token; }, 15_000);
  const req = sql(`select coalesce((select id::text from fo_signature_request where firm_id = '${firmA}' and document_id = '${d.body?.id}' order by sent_at desc limit 1), '')`);
  return { p, prId, retainerId: String(d.body?.id ?? ""), send: s.status, token, req };
};
/** An ended request written by SQL (stand-in, as check_fo6_door.ts `seeded`): its client token. */
const ended = (end: "UPDATED" | "WITHDRAWN" | "SIGNED_OFFLINE" | "DECLINED" | "EXPIRED") => {
  const p = person(`E${end}`), t = `${firmA.replace(/-/g, "")}.${randomBytes(32).toString("base64url")}`, past = end === "EXPIRED";
  const rq = sql(`insert into fo_signature_request (id, firm_id, document_kind, document_id, document_version_id, document_version, provider, provider_document_id, sent_by, sent_at, expires_at, updated_at)
    values (gen_random_uuid(), '${firmA}', 'RETAINER', '${randomUUID()}', '${randomUUID()}', 1, 'FAKE', 'fake-fo6cs-${end.toLowerCase()}-${randomUUID()}', '${ownerId}', now() - interval '${past ? 15 : 1} days', now() ${past ? "- interval '1 day'" : "+ interval '13 days'"}, now()) returning id`);
  sql(`insert into fo_signer (id, firm_id, request_id, role, sign_order, person_id, link_token_sha256) values (gen_random_uuid(), '${firmA}', '${rq}', 'CLIENT', 1, '${p.pid}', '${sha(t)}');
    insert into fo_signer (id, firm_id, request_id, role, sign_order, staff_id, link_token_sha256) values (gen_random_uuid(), '${firmA}', '${rq}', 'FIRM', 2, '${ownerId}', '${sha(`${t}-firm`)}'); select 1`);
  if (end === "UPDATED" || end === "WITHDRAWN" || end === "SIGNED_OFFLINE") sql(`update fo_signature_request set status = 'CANCELLED', cancel_reason = '${end}' where id = '${rq}' returning id`);
  if (end === "DECLINED") sql(`update fo_signer set declined_at = now() where request_id = '${rq}' and role = 'CLIENT' returning id; update fo_signature_request set status = 'DECLINED' where id = '${rq}' returning id`);
  if (end === "EXPIRED") sql(`update fo_signature_request set status = 'EXPIRED' where id = '${rq}' returning id`);
  return { t, p };
};
const codeFor = async (email: string, before: number): Promise<string> => {
  let code = "";
  await until(async () => { const all = await inbox(email), m = all.slice(0, Math.max(0, all.length - before)).find((x) => /code/i.test(`${x.subject} ${x.body}`)); code = m?.body.match(/\b(\d{6})\b/)?.[1] ?? ""; return !!code; }, 15_000);
  return code;
};
const retainerStatus = (id: string) => sql(`select status from fo_retainer where id = '${id}'`);
const requestStatus = (id: string) => sql(`select status from fo_signature_request where id = '${id}'`);

const browser = await chromium.launch(launchLib.chromiumOptions());
const errors: string[] = [];
const open = async (token: string, width = 1440): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.route(/boldsign\.com|signing\.fake\.invalid/, (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE}/sign/${token}`);
  await p.locator("[data-sign-state]").first().waitFor({ timeout: 30_000 });
  return p;
};
const words = async (p: Page) => (await p.locator("body").innerText()).replace(/\s+/g, " ");
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const controls = (p: Page) => p.locator("main button, main input, main textarea, main iframe").count();
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const axe = async (p: Page, where: string) => {
  const r = await new AxeBuilder({ page: p }).withTags(TAGS).exclude("iframe").analyze(), bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`R1.55 FO-6cs axe-core (WCAG 2.2 AA): no serious or critical finding — ${where}`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(", ")}`));
};
/** axe, sideways scroll and a screenshot at 375, 1024 and 1440 for one state (the page re-opened at each width). */
const atWidths = async (token: string, name: string, prepare?: (p: Page) => Promise<void>) => {
  for (const w of [375, 1024, 1440]) {
    const p = await open(token, w); if (prepare) await prepare(p);
    await axe(p, `${name} at ${w}`);
    ok(`R1.55 FO-6cs: no sideways scroll — ${name} at ${w}`, !(await sideways(p)));
    await shot(p, `${name}-${w}`); await p.context().close();
  }
};

try {
  // ---------------------------------------------------------------------------------------------- BR-1 a waiting link
  const A = await sent("A");
  ok("FO-6cs setup: Send made a live request and emailed the client their link", A.send === 200 && !!A.token && !!A.req, { send: A.send, token: !!A.token });
  const a = await open(A.token);
  const w1 = await words(a);
  ok("R1.61 J-61 W2 / FO-6cs BR-1 pass: the link opens the page with the firm named and the agreement to sign (\"… has sent you a retainer agreement to sign\", version 1)",
    w1.includes(`${firmName} has sent you a retainer agreement to sign.`) && w1.includes("Version 1") && (await a.locator("[data-firm-name]").innerText()) === firmName, w1.slice(0, 240));
  ok("R1.61 FO-6cs BR-1 fail: the waiting page shows no personal data (no name, no email) and no card form", !w1.includes(A.p.given) && !w1.includes(A.p.email) && (await a.locator("input[autocomplete='cc-number']").count()) === 0, w1.slice(0, 240));
  await shot(a, "waiting-1440");

  // ---------------------------------------------------------------------------------------------- BR-2 the email code
  ok("R1.61 FO-6cs BR-2 pass: with the firm's code on, step 1 asks to send a code; no consent is offered yet", (await a.getByRole("button", { name: "Send me a code" }).count()) === 1 && (await a.getByRole("checkbox").count()) === 0);
  const before = (await inbox(A.p.email)).length;
  await a.getByRole("button", { name: "Send me a code" }).click();
  await a.getByLabel("Code from the email").waitFor();
  await a.getByLabel("Code from the email").fill("000000"); await a.getByRole("button", { name: "Confirm code" }).click();
  await a.locator("[role=alert]").first().waitFor();
  ok("R1.61 FO-6cs BR-2 fail: a wrong code is refused on the field in the door's words; no consent is offered",
    (await a.getByLabel("Code from the email").getAttribute("aria-invalid")) === "true" && (await words(a)).includes("That code is not right.") && (await a.getByRole("checkbox").count()) === 0, (await words(a)).slice(0, 300));
  await a.getByLabel("Code from the email").fill("12a"); await a.getByRole("button", { name: "Confirm code" }).click();
  ok("R1.61 FO-6cs BR-2 fail: a code that is not 6 digits is refused on the field before any call", (await words(a)).includes("Enter the 6 digits from the email."));
  const code = await codeFor(A.p.email, before);
  await a.getByLabel("Code from the email").fill(code); await a.getByRole("button", { name: "Confirm code" }).click();
  await a.getByRole("checkbox").waitFor();
  ok("R1.61 J-61 W3 / FO-6cs BR-2 pass: the emailed code confirms; step 2 (consent) shows with the door's wording, focus on its heading",
    !!code && (await a.getByRole("checkbox", { name: "I agree to sign electronically this agreement" }).count() + await a.getByLabel("I agree to sign this agreement electronically.").count()) >= 1
      && (await a.evaluate(() => document.activeElement?.id)) === "sign-step");

  // ---------------------------------------------------------------------------------------------- BR-3 consent
  await a.getByRole("button", { name: "Continue to sign" }).click();
  ok("R1.61 FO-6cs BR-3 fail: Continue without the tick is refused in words; no consent is recorded; no frame",
    (await words(a)).includes("Tick the box to agree to sign electronically") && sql(`select count(*) from fo_signer where request_id = '${A.req}' and role = 'CLIENT' and consented_at is not null`) === "0" && (await a.locator("[data-signing-frame]").count()) === 0);
  await axe(a, "the consent step with its error at 1440");
  const frameReq = a.waitForRequest((r) => r.url().includes("/api/public/sign-fake/"), { timeout: 15_000 });
  await a.getByLabel("I agree to sign this agreement electronically.").check(); await a.getByRole("button", { name: "Continue to sign" }).click();
  const fr = await frameReq.catch(() => null);
  await a.locator("[data-signing-frame]").waitFor();
  const src = (await a.locator("[data-signing-frame]").getAttribute("src")) ?? "";
  ok("R1.61 J-61 W3 / FO-6cs BR-3 pass: the tick and Continue record the consent and open the signing frame on the copy's own page",
    sql(`select count(*) from fo_signer where request_id = '${A.req}' and role = 'CLIENT' and consented_at is not null`) === "1" && src.startsWith(`${BASE}/api/public/sign-fake/`), src.slice(0, 80));
  // ---------------------------------------------------------------------------------------------- BR-8 the token stays
  ok("R1.61 FO-6cs BR-8 pass: the page says no-referrer and noindex; the frame and the new-tab link carry no-referrer",
    (await a.locator("meta[name=referrer][content=no-referrer]").count()) >= 1 && (await a.locator("meta[name=robots][content*=noindex]").count()) >= 1
      && (await a.locator("[data-signing-frame]").getAttribute("referrerpolicy")) === "no-referrer" && /noreferrer/.test((await a.getByRole("link", { name: "Open the signing page in a new tab" }).getAttribute("rel")) ?? ""));
  const html = await fetch(`${BASE}/sign/${A.token}`), other = await fetch(`${BASE}/front-office/leads`);
  ok("R1.61 FO-6cs BR-8 pass (challenge M1): the HTML of /sign/<token> itself is sent with Referrer-Policy: no-referrer", html.status === 200 && html.headers.get("referrer-policy") === "no-referrer", html.headers.get("referrer-policy"));
  ok("R1.61 FO-6cs BR-8 fail: a staff page's HTML is not changed by it (the header is for the signing page only)", other.headers.get("referrer-policy") !== "no-referrer", other.headers.get("referrer-policy"));
  const ref = fr ? await fr.headerValue("referer") : "no request";
  ok("R1.61 FO-6cs BR-8 fail: the frame's request carries no Referer (the link's token never reaches the signing page)", fr !== null && !ref, ref);
  await shot(a, "frame-1440"); await axe(a, "the signing frame step at 1440");
  // A reload with the live session and consent opens the frame at once (never the code twice).
  await a.reload(); await a.locator("[data-sign-state]").first().waitFor();
  await a.locator("[data-signing-frame]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("R1.61 FO-6cs BR-3 pass: a reload with a live session opens the signing frame directly (no code asked again)", (await a.locator("[data-signing-frame]").count()) === 1 && (await a.getByRole("button", { name: "Send me a code" }).count()) === 0);

  // ---------------------------------------------------------------------------------------------- BR-4 Sign
  await a.frameLocator("[data-signing-frame]").getByRole("button", { name: "Sign" }).click();
  await a.locator("[data-sign-state=signed]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  const w4 = await words(a);
  ok("R1.61 J-61 W3 / FO-6cs BR-4 pass: Sign in the frame records the signature as the provider's event does (client signed, request and retainer CLIENT_SIGNED), and the page says so",
    sql(`select count(*) from fo_signer where request_id = '${A.req}' and role = 'CLIENT' and signed_at is not null`) === "1" && requestStatus(A.req) === "CLIENT_SIGNED" && retainerStatus(A.retainerId) === "CLIENT_SIGNED" && /has been signed/.test(w4),
    { request: requestStatus(A.req), retainer: retainerStatus(A.retainerId), page: w4.slice(0, 200) });
  ok("R1.61 FO-6cs BR-4 fail: once signed the page offers nothing to press (no Sign, no Decline, no frame)", (await controls(a)) === 0, await controls(a));
  await a.context().close();
  const a2 = await open(A.token);
  ok("R1.61 J-61 W6 / FO-6cs BR-6 pass: the used link, opened again, is refused in the door's words with no Sign and no Decline", /has been signed/.test(await words(a2)) && (await controls(a2)) === 0, (await words(a2)).slice(0, 200));
  await a2.context().close();

  // ---------------------------------------------------------------------------------------------- BR-5 Decline
  const B = await sent("B");
  const b = await open(B.token);
  ok("R1.55 FO-6cs BR-5 pass: Decline is offered while waiting, before any code", (await b.getByRole("button", { name: "Decline to sign" }).count()) === 1);
  await b.getByRole("button", { name: "Decline to sign" }).click();
  ok("R1.55 FO-6cs BR-5: the panel says what declining does, focus moves to its heading", (await words(b)).includes(`If you decline, ${firmName} is told and this link stops working.`) && (await b.evaluate(() => document.activeElement?.id)) === "decline-h");
  await axe(b, "the open decline panel at 1440"); await shot(b, "decline-panel-1440");
  await b.getByRole("button", { name: "Keep the agreement" }).click();
  ok("R1.55 FO-6cs BR-5: Keep the agreement closes the panel and returns focus to Decline to sign", (await b.evaluate(() => document.activeElement?.textContent)) === "Decline to sign" && (await b.locator("[data-decline-panel]").count()) === 0);
  await b.getByRole("button", { name: "Decline to sign" }).click();
  await b.getByLabel(/reason/i).fill("x".repeat(501)); await b.getByRole("button", { name: "Decline agreement" }).click();
  await b.locator("[data-decline-panel] [role=alert]").waitFor({ timeout: 10_000 });   // the door's 422 decides (break m6)
  ok("R1.55 FO-6cs BR-5 fail: a reason over 500 characters is refused on the field in words; nothing is declined",
    (await words(b)).includes("At most 500 characters.") && retainerStatus(B.retainerId) === "SENT" && requestStatus(B.req) === "SENT", { retainer: retainerStatus(B.retainerId) });
  const REASON = `The fee is more than we agreed on the call (Sample ${run})`;
  await b.getByLabel(/reason/i).fill(REASON); await b.getByRole("button", { name: /^decline/i }).last().click();
  await b.locator("[data-sign-state=declined-now]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  const kept = sql(`select coalesce(string_agg(decline_reason, '|'), '') from fo_signer where request_id = '${B.req}'`);
  ok("R1.55 J-55 W3 / FO-6cs BR-5 pass: Decline with a reason makes the retainer Declined, keeps the reason word for word, and the page answers in the door's words",
    retainerStatus(B.retainerId) === "DECLINED" && kept.includes(REASON) && (await words(b)).includes(`You declined this agreement. ${firmName} has been told.`) && (await controls(b)) === 0,
    { retainer: retainerStatus(B.retainerId), kept: kept.slice(0, 80), page: (await words(b)).slice(0, 160) });
  await b.context().close();
  const C = await sent("C");
  const c = await open(C.token);
  await c.getByRole("button", { name: "Decline to sign" }).click(); await c.getByRole("button", { name: "Decline agreement" }).click();
  await c.locator("[data-sign-state=declined-now]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("R1.55 FO-6cs BR-5 pass: Decline with no reason is accepted (the door does not require one) and keeps no reason",
    retainerStatus(C.retainerId) === "DECLINED" && sql(`select count(*) from fo_signer where request_id = '${C.req}' and decline_reason is not null`) === "0");
  await c.context().close();

  // ---------------------------------------------------------------------------------------------- BR-6 ended links
  const want = { UPDATED: /updated/i, WITHDRAWN: /withdrawn/i, SIGNED_OFFLINE: /has been signed/i, DECLINED: /declined/i, EXPIRED: /expired/i } as const;
  for (const end of Object.keys(want) as (keyof typeof want)[]) {
    const e = ended(end), p = await open(e.t), w = await words(p);
    ok(`R1.61 J-61 W8 / FO-6cs BR-6 pass: an ended link (${end}) shows the door's sentence and the firm's name`, want[end].test(w) && (await p.locator("[data-firm-name]").innerText()) === firmName, w.slice(0, 160));
    ok(`R1.61 FO-6cs BR-6 fail: an ended link (${end}) offers no Sign, Decline or code control and no personal data`, (await controls(p)) === 0 && !w.includes(e.p.given), await controls(p));
    if (end === "EXPIRED") await atWidths(e.t, "ended-expired");
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- BR-7 not found
  const tampered = `${B.token.slice(0, -1)}${B.token.endsWith("A") ? "B" : "A"}`;
  for (const [what, t] of [["tampered", tampered], ["malformed", "not-a-token"], ["unknown", `${firmA.replace(/-/g, "")}.${randomBytes(32).toString("base64url")}`]] as const) {
    const p = await open(t), w = await words(p);
    ok(`FO-6cs BR-7 pass: a ${what} link shows the one "${NOT_WORK}"`, w.includes(NOT_WORK) && (await p.locator("[data-sign-state=not-found]").count()) === 1, w.slice(0, 120));
    ok(`FO-6cs BR-7 fail: a ${what} link names no firm and offers nothing to press`, !w.includes(firmName) && (await controls(p)) === 0, w.slice(0, 120));
    await p.context().close();
  }
  await atWidths("not-a-token", "not-found");

  // ---------------------------------------------------------------------------------------------- the code off (P-564)
  const D = await sent("D");
  sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${firmA}', 'front_office.signing_email_code', 'false', 'system:test') on conflict (firm_id, key) do update set value = 'false' returning key`);
  const d = await open(D.token);
  ok("R1.61 FO-6cs BR-2 (the code off): no step 1; the page opens on the consent", (await d.getByRole("button", { name: "Send me a code" }).count()) === 0 && (await d.getByRole("checkbox").count()) === 1 && !(await words(d)).includes("Confirm it is you"));
  await d.context().close();
  sql(`delete from platform_firm_setting where firm_id = '${firmA}' and key = 'front_office.signing_email_code' returning key`);

  // ---------------------------------------------------------------------------------------------- keyboard only
  const K = await sent("K");
  const k = await open(K.token);
  const tabTo = async (name: string, max = 12) => { for (let i = 0; i < max; i++) { await k.keyboard.press("Tab"); if (((await k.evaluate(() => document.activeElement?.textContent ?? "")) ?? "").trim() === name) return true; } return false; };
  const reachSend = await tabTo("Send me a code"); const kBefore = (await inbox(K.p.email)).length; await k.keyboard.press("Enter");
  await k.getByLabel("Code from the email").waitFor();
  await k.getByLabel("Code from the email").focus(); await k.keyboard.type(await codeFor(K.p.email, kBefore)); await k.keyboard.press("Enter");
  await k.getByRole("checkbox").waitFor();
  await k.keyboard.press("Tab"); await k.keyboard.press("Space"); await k.keyboard.press("Tab"); await k.keyboard.press("Enter");
  await k.locator("[data-signing-frame]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("R1.61 FO-6cs keyboard only: send the code, type it, tick the consent and open the frame without a mouse", reachSend && (await k.locator("[data-signing-frame]").count()) === 1);
  const reachDecline = await tabTo("Decline to sign", 20); await k.keyboard.press("Enter");
  const inPanel = (await k.evaluate(() => document.activeElement?.id)) === "decline-h";
  await k.keyboard.press("Tab"); await k.keyboard.type("Sample reason by keyboard"); await k.keyboard.press("Escape");
  ok("R1.55 FO-6cs keyboard only: Decline to sign opens the panel with focus in it; Escape closes it and returns focus; nothing declined",
    reachDecline && inPanel && (await k.evaluate(() => document.activeElement?.textContent)) === "Decline to sign" && retainerStatus(K.retainerId) !== "DECLINED");
  await k.context().close();

  // ---------------------------------------------------------------------------------------------- review I1: never stored
  const S = await sent("S");
  const sp = await open("not-a-token");
  await sp.goto(`${BASE}/`); await sp.waitForLoadState("networkidle").catch(() => undefined);
  await sp.goto(`${BASE}/sign/${S.token}`); await sp.locator("[data-sign-state]").first().waitFor(); await sp.waitForTimeout(500);
  // Read while still on the signing page (review round 2 R2-I1: going back to "/" first would overwrite an old entry and prove nothing).
  const stored = await sp.evaluate(() => Object.keys(sessionStorage).map((k) => `${k}=${sessionStorage.getItem(k)}`).join("\n"));
  ok("R1.61 FO-6cs review I1 pass: opened in a tab that showed the Studio, the signing page's address (its token) is kept in no session storage", !stored.includes(S.token) && !stored.includes(S.token.split(".")[1]), stored.slice(0, 200));
  ok("R1.61 FO-6cs review I1 fail: the Studio's own tab is still kept, at its own address (only the signing page is left out)", /xr\.workspace[^=]*=.*"path":"\/"/.test(stored), stored.slice(0, 200));
  await sp.context().close();

  // ---------------------------------------------------------------------------------------------- review I2: polling stays under the door's limit
  const Q = await sent("Q");
  sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${firmA}', 'front_office.signing_email_code', 'false', 'system:test') on conflict (firm_id, key) do update set value = 'false' returning key`);
  const q = await open(Q.token);
  await q.getByLabel("I agree to sign this agreement electronically.").check(); await q.getByRole("button", { name: "Continue to sign" }).click();
  await q.locator("[data-signing-frame]").waitFor();
  sql(`delete from platform_firm_setting where firm_id = '${firmA}' and key = 'front_office.signing_email_code' returning key`);
  let calls = 0; const counting = (r: { url(): string }) => { if (r.url().includes(`/api/public/sign/${Q.token}`)) calls++; };
  q.on("request", counting); await q.waitForTimeout(25_000); const visible = calls;
  await q.evaluate(`Object.defineProperty(document, "visibilityState", { configurable: true, get() { return "hidden"; } }); document.dispatchEvent(new Event("visibilitychange"));`);   // a string: tsx's helpers do not exist in the page
  calls = 0; await q.waitForTimeout(25_000); const hidden = calls;
  ok("R1.61 FO-6cs review I2 pass: with the frame shown and the tab visible, the page reads the link at most every 10 s (≤ 3 calls in 25 s, under the door's 30 a minute)", visible >= 1 && visible <= 3, visible);
  ok("R1.61 FO-6cs review I2 fail: with the tab hidden it makes no call at all", hidden === 0, hidden);
  await q.context().close();

  // ---------------------------------------------------------------------------------------------- review I3: a lost answer keeps the page
  const N = await sent("N");
  const np = await open(N.token);
  await np.getByRole("button", { name: "Decline to sign" }).click(); await np.getByLabel(/reason/i).fill(`Lost on the way (Sample ${run})`);
  await np.route(`**/api/public/sign/${N.token}/decline`, (r) => r.abort("internetdisconnected"));
  await np.getByRole("button", { name: "Decline agreement" }).click(); await np.locator("[data-decline-panel] [role=alert]").waitFor({ timeout: 10_000 }).catch(() => undefined);
  ok("R1.55 FO-6cs review I3 fail: a lost connection on Decline shows the error on the field; the panel and the typed reason stay; nothing is declined",
    (await np.locator("[data-decline-panel]").count()) === 1 && (await np.getByLabel(/reason/i).inputValue()).startsWith("Lost on the way") && (await words(np)).includes("No answer came back. Check your connection and try again.") && retainerStatus(N.retainerId) === "SENT");
  await np.unroute(`**/api/public/sign/${N.token}/decline`);
  await np.getByRole("button", { name: "Decline agreement" }).click(); await np.locator("[data-sign-state=declined-now]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("R1.55 FO-6cs review I3 pass: once the connection is back, the same Decline goes through with the reason kept", retainerStatus(N.retainerId) === "DECLINED" && sql(`select count(*) from fo_signer where request_id = '${N.req}' and decline_reason like 'Lost on the way%'`) === "1");
  await np.context().close();

  // ---------------------------------------------------------------------------------------------- break M2: the frame's link is renewed
  // On the server's clock (break round 2): a browser clock that is right, 2 minutes behind or 12 minutes ahead.
  sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${firmA}', 'front_office.signing_email_code', 'false', 'system:test') on conflict (firm_id, key) do update set value = 'false' returning key`);
  for (const [skew, label] of [[0, "a right clock"], [-120_000, "a clock 2 minutes behind"], [720_000, "a clock 12 minutes ahead"]] as const) {
    const R = await sent(`R${label.length}`);
    const rctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), rp = await rctx.newPage(); rp.on("pageerror", (e) => errors.push(String(e)));
    await rp.clock.install({ time: Date.now() + skew }); await rp.goto(`${BASE}/sign/${R.token}`); await rp.getByRole("checkbox").waitFor();
    await rp.getByLabel("I agree to sign this agreement electronically.").check(); await rp.getByRole("button", { name: "Continue to sign" }).click();
    await rp.locator("[data-signing-frame]").waitFor();
    const src1 = await rp.locator("[data-signing-frame]").getAttribute("src");
    let asks = 0; rp.on("request", (r) => { if (r.url().endsWith(`/api/public/sign/${R.token}/session`)) asks++; });
    await rp.clock.fastForward("05:00");
    ok(`R1.61 FO-6cs break M2 fail (${label}): halfway through the frame's 10-minute link the page keeps it and asks for no other`, (await rp.locator("[data-signing-frame]").getAttribute("src")) === src1 && asks === 0, asks);
    const renewed = rp.waitForResponse((r) => r.url().endsWith(`/api/public/sign/${R.token}/session`), { timeout: 10_000 }).catch(() => null);
    await rp.clock.fastForward("04:40");
    const got = await renewed;
    let src2 = src1;
    await until(async () => { src2 = await rp.locator("[data-signing-frame]").getAttribute("src"); return src2 !== src1; }, 10_000);
    ok(`R1.61 FO-6cs break M2 pass (${label}): before the link ends the page asks once for a fresh one and the frame shows it`, got?.status() === 200 && asks === 1 && !!src2 && src2 !== src1, { asked: got?.status() ?? "no call", asks, changed: src2 !== src1 });
    await rctx.close();
  }
  sql(`delete from platform_firm_setting where firm_id = '${firmA}' and key = 'front_office.signing_email_code' returning key`);   // after: switching the code on ends a code-off session (door.ts liveSession)
  // break round 2 minor: a renewal that meets an ended session says so and goes back to the code (code on).
  const V = await sent("V");
  const vctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), vp = await vctx.newPage(); vp.on("pageerror", (e) => errors.push(String(e)));
  await vp.clock.install(); await vp.goto(`${BASE}/sign/${V.token}`); await vp.getByRole("button", { name: "Send me a code" }).waitFor();
  const vBefore = (await inbox(V.p.email)).length; await vp.getByRole("button", { name: "Send me a code" }).click();
  await vp.getByLabel("Code from the email").fill(await codeFor(V.p.email, vBefore)); await vp.getByRole("button", { name: "Confirm code" }).click();
  await vp.getByLabel("I agree to sign this agreement electronically.").check(); await vp.getByRole("button", { name: "Continue to sign" }).click();
  await vp.locator("[data-signing-frame]").waitFor();
  sql(`update fo_signer set session_expires_at = now() - interval '1 minute' where request_id = '${V.req}' and role = 'CLIENT' returning id`);
  await vp.clock.fastForward("09:40"); await vp.locator("[data-session-ended]").waitFor({ timeout: 10_000 }).catch(() => undefined);
  ok("R1.61 FO-6cs break round 2: a frame renewal that meets an ended session sends the client back to the code with the reason in words",
    (await vp.locator("[data-signing-frame]").count()) === 0 && (await words(vp)).includes("Your signing session ended."));
  await vctx.close();

  // ---------------------------------------------------------------------------------------------- break m3: why the code is asked again
  const X = await sent("X");
  const xp = await open(X.token), xBefore = (await inbox(X.p.email)).length;
  await xp.getByRole("button", { name: "Send me a code" }).click(); await xp.getByLabel("Code from the email").fill(await codeFor(X.p.email, xBefore));
  await xp.getByRole("button", { name: "Confirm code" }).click(); await xp.getByRole("checkbox").waitFor();
  sql(`update fo_signer set session_expires_at = now() - interval '1 minute' where request_id = '${X.req}' and role = 'CLIENT' returning id`);
  await xp.getByLabel("I agree to sign this agreement electronically.").check(); await xp.getByRole("button", { name: "Continue to sign" }).click();
  await xp.locator("[data-session-ended]").waitFor({ timeout: 10_000 }).catch(() => undefined);
  ok("R1.61 FO-6cs break m3: a session that ended sends the client back to the code with the reason in words, not silently",
    (await xp.getByRole("button", { name: "Send me a code" }).count()) === 1 && (await words(xp)).includes("Your signing session ended. Enter the code we emailed you first."));
  await xp.context().close();
  const upper = await fetch(`${BASE}/Sign/${X.token}`);
  const encoded = await fetch(`${BASE}/%73ign/${X.token}`);
  ok("R1.61 FO-6cs break m2: /Sign/<token> in another letter case, and /%73ign/<token>, are sent with Referrer-Policy: no-referrer too", upper.headers.get("referrer-policy") === "no-referrer" && encoded.headers.get("referrer-policy") === "no-referrer", [upper.headers.get("referrer-policy"), encoded.headers.get("referrer-policy")]);

  // ---------------------------------------------------------------------------------------------- axe at three widths
  const W = await sent("W");
  await atWidths(W.token, "waiting");
  await atWidths(W.token, "decline-panel", async (p) => { await p.getByRole("button", { name: "Decline to sign" }).click(); await p.locator("[data-decline-panel]").waitFor(); });
  ok("FO-6cs: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
