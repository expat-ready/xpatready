// J-54 (map row 54, R1.54: "E-signature with evidence; send any document for signature"), written by the qa lane (22 Nov)
// BEFORE its parts merge, so qa only has to run it when they do. It walks the firm's Owner (a licensed representative) and
// two clients (Sample) on an isolated copy of the running app (its own database and port, never :4400), by screens where
// they exist and on the routes and the database underneath.
// Done when (CAPABILITIES R1.54), word for word as the steps:
//   "Signing in the vendor's sandbox (no priced call)"   W1: Send makes one signing request carried by the vendor's
//        sandbox adapter (FO-6v, held P-561); this copy has no vendor key, so no call is made or priced here and the step
//        fails on an isolated copy until FO-6v merges and runs with the sandbox key (a Mac check); W2-W3 walk the signature
//        on the fake adapter that stands in for it (client at the door, then the firm last).
//   "returns the signed file"                              W4: the sealed copy is stored and hashed (fo_signing_evidence)
//        and the firm downloads it: the bytes' sha256 is the stored one, a PDF.
//   "and its evidence"                                     W5: the provider's audit file is stored and hashed with the
//        consent text version the signer agreed to; the firm downloads it and its sha256 matches.
//   "stored on the person"                                 W6: the signed copy is listed on the client's person record
//        (the person's documents, read back by sha256) and the prospect's page offers the signed copy.
//   "any uploaded PDF can be sent for signature"           W7: an uploaded PDF (not a retainer) is sent to two people on a
//        prospect, kind OTHER; each signs by their own link; the sealed copy is filed on both people; the prospect does
//        not move; W8: a file that is not a PDF is refused in words; no session is 401; W9: the prospect page offers
//        "Send for signature" (FO-6ds).
// Parts (MVP-CHECKLIST row 54: FO-6, FO-6v (held, P-561), FO-6d, FO-6ds): FO-6's routes (Send makes the request and its
// email; the public door GET/POST /api/public/sign/:token[/code|/code/verify|/consent|/session] from BACKLOG row FO-6),
// FO-6 part 3 (the evidence: sealed and audit files stored, hashed, downloadable, on the person), FO-6v, FO-6d, FO-6ds.
// Each failing step names its part. Guessed routes (said): the firm signer's link POST /api/front-office/retainers/:id/
// firm-signing-link; the downloads through the existing POST /api/front-office/retainers/:id/download-link with
// file "signed" and "evidence"; the person's documents GET /api/front-office/people/:id/documents; FO-6d's send
// POST /api/front-office/signature-requests (multipart: file, title, prospectId, signerPersonIds). The fake adapter's
// signing link (port.ts) points at signing.fake.invalid, which no browser opens: W2's label names the missing page.
// Parts as of 24 Nov (qa 11, run on #3490's head 9b3ac365a: 14/21 twice): the door FO-6 part 4b #3460 and the stand-in page
// and firm link 4c #3490 (W2-W3); the e-signed retainer's downloads 4d #3536 (W4-W5); FO-5s's signed-copy button on the card
// (W6, no PR); QA-786, no OTHER signer is emailed a link (W7, no part); FO-6v, the vendor's sandbox (W1, held P-561).
// Sample values only; US$0, no model call, no live mail, no vendor call (the browser refuses the vendor and fake hosts).
// No screenshots are written, except on the BoldSign rail when its signature dialog will not close (WALK_OUT/boldsign-dialog/,
// the reason for a failed W2). Legal points (e-signature identity): Unconfirmed: no counsel.
// Two rails (FO-6jb, QA-879, Lead 33, 6 Dec), chosen by the walk's environment and named on every line:
//   * stand-in (no PLATFORM_BOLDSIGN_API_KEY: every lane, walks.yml): the copy binds the fake with its stand-in signing
//     page (choose.ts); W1 checks the request is carried by the stand-in (provider FAKE); no vendor call, US$0.
//   * BoldSign sandbox (PLATFORM_BOLDSIGN_API_KEY and PLATFORM_BOLDSIGN_WEBHOOK_SECRET set, as walks-boldsign.yml does on
//     main only): the copy binds BoldSign (both settings reach it through isolated.sh); W1 checks provider BOLDSIGN; each
//     signer signs on BoldSign's own sandbox page; the webhook leg is boldsign-relay.ts (Lead 32's three conditions: the
//     files come from BoldSign's real API, only the events BoldSign reports are carried, the live webhook is a staging
//     item); the clean-up withdraws any envelope of this walk still in progress. Sandbox: no priced call. The vendor
//     page's clicks (signBoldSignPage) were written with no live page to read (a cloud lane holds no key): the first
//     dispatch proves them or names the step that stops.
// W6's card button (FO-5s) is R1.54-later under P-916's narrowed Done when (qa report 2026-12-06: "not scored"): HELD
// with that reason when missing, PASS when there. Run from prototype/:
//   zsh studio/tools/isolated.sh j54 4454 start --ttl 45 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j54 4454 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_54.ts j54 4454
import "reflect-metadata";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type BrowserContext, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { BoldSignRelay, hideLinks } from "./boldsign-relay.ts";

const [NAME, PORT] = [process.argv[2] ?? "j54", Number(process.argv[3] ?? 4454)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const HEADED = process.env.HEADED === "1";
const { ok: record, summary } = recorder();
// The rail (FO-6jb): BoldSign's sandbox when the walk holds the key, the copy's stand-in page otherwise. Values are never printed.
const BS_KEY = process.env.PLATFORM_BOLDSIGN_API_KEY ?? "", BS_HOOK = process.env.PLATFORM_BOLDSIGN_WEBHOOK_SECRET ?? "";
const BOLDSIGN = BS_KEY !== "";
if (BOLDSIGN && !BS_HOOK) { console.error("STOP  rail BoldSign: PLATFORM_BOLDSIGN_API_KEY is set but PLATFORM_BOLDSIGN_WEBHOOK_SECRET is not; the copy would not bind BoldSign (choose.ts), so nothing was walked"); process.exit(2); }
const RAIL = BOLDSIGN ? "rail: BoldSign sandbox" : "rail: stand-in page", PROVIDER = BOLDSIGN ? "BOLDSIGN" : "FAKE";
console.log(`J-54 ${RAIL} (${BOLDSIGN ? "PLATFORM_BOLDSIGN_API_KEY present: the copy binds BoldSign, api-ca.boldsign.com" : "no PLATFORM_BOLDSIGN_API_KEY: the copy binds the fake and its stand-in signing page"})`);
/** Every step names the rail it ran on; its detail shows no link's path or query (hideLinks: a signing link is a bearer
 *  link and this log is public, Lead 36 on #5316). */
const ok = (name: string, c: unknown, detail?: unknown) => record(name.replace(/^J-54:? /, `J-54 [${RAIL}] `), c, detail === undefined ? undefined : JSON.parse(hideLinks(JSON.stringify(detail))));
const relay = BOLDSIGN ? new BoldSignRelay({ apiKey: BS_KEY, hookSecret: BS_HOOK, hookUrl: `http://127.0.0.1:${PORT}/api/hooks/signing/boldsign`, log: (l) => console.log(`      ${l}`) }) : null;
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string; bytes: Buffer; type: string; cookies: string[] };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other journeys
/** One "browser" for the API: its own cookie jar (the door's signing session is an http-only cookie). */
const jar = () => {
  const c = new Map<string, string>();
  return async (method: string, path: string, body?: unknown, token?: string, form?: FormData): Promise<Ans> => {
    const headers: Record<string, string> = { ...(form ? {} : { "content-type": "application/json" }), ...(token ? { authorization: `Bearer ${token}` } : {}), ...(c.size ? { cookie: [...c].map(([k, v]) => `${k}=${v}`).join("; ") } : {}) };
    const r = await fetch(`${BASE}${path}`, { method, redirect: "manual", headers, body: form ?? (body === undefined ? undefined : JSON.stringify(body)) });
    const cookies = r.headers.getSetCookie(); for (const s of cookies) { const [kv] = s.split(";"); const i = kv.indexOf("="); if (i > 0) c.set(kv.slice(0, i).trim(), kv.slice(i + 1).trim()); }
    const bytes = Buffer.from(await r.arrayBuffer()), text = bytes.toString("utf8"); let b: unknown = null; try { b = JSON.parse(text); } catch { /* not JSON */ }
    return { status: r.status, body: b, text, bytes, type: r.headers.get("content-type") ?? "", cookies };
  };
};
const api = jar();
const brief = (a: Ans) => ({ status: a.status, body: a.text.slice(0, 160) });
type Mail = { subject: string; body: string };
/** The demo inbox (SI-20), newest first (demo-inbox.ts). */
const inbox = async (address: string): Promise<Mail[]> => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).json().catch(() => ({}))) as { messages?: Mail[] }).messages ?? [];
const SIGN_LINK = /https?:\/\/[^\s)>"]+\/sign\/[^\s)>"]+/;
const sha256 = (b: Buffer) => createHash("sha256").update(b).digest("hex");
/** A one-page Letter PDF (BoldSign places a signature box on page 1, so the file needs a real page; QA-879), Sample text. */
const onePagePdf = (text: string) => {
  const stream = `BT /F1 12 Tf 72 720 Td (${text.replace(/[()\\]/g, "")}) Tj ET`;
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let out = "%PDF-1.4\n"; const at: number[] = [];
  objs.forEach((o, i) => { at.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
};
const PDF = onePagePdf(`Sample letter of engagement addendum (J-54 ${run}), not a real document`);

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const firmId = sql(`select id from platform_firm where key = 'sample-firm'`);
ok("J-54 setup: the Sample firm and its front office are seeded", !!firmId && fo.failed.length === 0, fo.failed);
const [ownerId, ownerEmail] = sql(`select id || '|' || email from platform_staff where actor_id = 'user-R'`).split("|");   // Owner + Case Manager, licensed
const person = (tag: string) => {
  const given = `Client${tag}${run}`, email = `j54.${tag.toLowerCase()}.${run}@example.com`;
  const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmId}', '${given}', 'Sample', '${email}', 'test', now()) returning id`);
  return { pid, email, given };
};
/** An engaged individual prospect (its one person is subject and primary contact, the database's rule). */
const prospect = (subject: ReturnType<typeof person>) => {
  sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${firmId}', '${subject.pid}', 'MANUAL', 'WEBSITE', '${ownerId}', 'ENGAGED', now(), 'test', 'test', now())`);
  const id = sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    select gen_random_uuid(), '${firmId}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${firmId}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${subject.pid}', '${subject.pid}', '${ownerId}', 'test', now() from fo_lead l where l.person_id = '${subject.pid}' returning id`);
  sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'test' from fo_prospect where id = '${id}'`);
  return { id, ...subject };
};
/** An engaged Corporate prospect (Sample company) with two people on it: its primary contact and a signatory. */
const corporate = (primary: ReturnType<typeof person>, signatory: ReturnType<typeof person>) => {
  const co = sql(`insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values (gen_random_uuid(), '${firmId}', 'Sample Employer ${run}', 'sample employer ${run}', 'test', now()) returning id`);
  sql(`insert into fo_company_contact (firm_id, company_id, person_id, role, created_by) values ('${firmId}', '${co}', '${primary.pid}', 'PRIMARY', 'test'), ('${firmId}', '${co}', '${signatory.pid}', 'SIGNATORY', 'test'); select 1`);
  sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${firmId}', '${primary.pid}', 'MANUAL', 'WEBSITE', '${ownerId}', 'ENGAGED', now(), 'test', 'test', now())`);
  const id = sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_company_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    select gen_random_uuid(), '${firmId}', l.id, 'CORPORATE', (select id from fo_stage where firm_id = '${firmId}' and pipeline = 'CORPORATE' and key = 'ENGAGED'), '${co}', '${primary.pid}', '${ownerId}', 'test', now() from fo_lead l where l.person_id = '${primary.pid}' returning id`);
  sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'test' from fo_prospect where id = '${id}'`);
  return { id };
};
const PA = person("A"), PB = person("B"), PC = person("C");
const A = prospect(PA), B = corporate(PB, PC);   // B (Corporate) has two people on it: its primary contact (B) and a signatory (C)
const tok = (await api("POST", "/api/platform/session/local", { firmKey: "sample-firm", email: ownerEmail, secondStep: true })).body?.token as string | undefined;
if (!tok) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
sql(`update fo_retainer_template set active = false where firm_id = '${firmId}'`);   // re-runnable: one active template

const VENDOR_BLOCK = BOLDSIGN ? /signing\.fake\.invalid/ : /boldsign\.com|signing\.fake\.invalid/;
/** BoldSign rail clean-up (FO-6jb), once (the end, or a signal): any envelope of this walk still in progress is withdrawn
 *  in the sandbox; at most 60 s, inside walk.mjs's 120 s between its TERM and KILL. The stand-in rail has nothing to clean. */
let cleaning: Promise<void> | null = null;
const cleanUp = () => cleaning ??= (async () => {
  if (!relay) return;
  const open = sql(`select coalesce(string_agg(provider_document_id, ','), '') from fo_signature_request where firm_id = '${firmId}' and provider = 'BOLDSIGN' and status not in ('SIGNED', 'DECLINED', 'CANCELLED', 'EXPIRED')`).split(",").filter(Boolean);
  const ends = await Promise.race([Promise.all(open.map((d) => relay.revokeIfOpen(d).catch(() => "unknown"))), new Promise<string[]>((r) => setTimeout(() => r(["not finished within 60 s"]), 60_000).unref())]);
  console.log(`J-54 [${RAIL}] clean-up: ${open.length} envelope(s) not signed on the copy: ${ends.join(", ") || "none"}`);
})();
// Review I2 (as j_91, Copilot 4 on #3636): SIGTERM (walk.mjs's 40-minute limit, a cancelled run) or SIGINT: j_54 answers
// first, so the clean-up runs before record.ts saves the recording (its handler is replaced; process.exit below is
// record.ts's, which saves it), then a non-zero exit. Only the listeners process.listeners() shows go (record.ts's);
// tsx's hidden relay handler stays. A hard kill still skips it (an envelope left open expires in the sandbox, US$0).
// The stand-in rail keeps the handlers as they were.
if (relay) for (const sig of ["SIGTERM", "SIGINT"] as const) {
  for (const l of process.listeners(sig)) process.off(sig, l as (...a: unknown[]) => void);
  process.once(sig, () => { console.log(`FAIL  J-54 [${RAIL}]: stopped by ${sig}; withdrawing this walk's open envelopes first`); void cleanUp().then(() => process.exit(sig === "SIGTERM" ? 143 : 130)); });
}
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED, slowMo: HEADED ? 250 : 0 }));
const errors: string[] = [];
const fresh = async (): Promise<{ ctx: BrowserContext; page: Page }> => {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 900 }, reducedMotion: "reduce" });
  await ctx.route(VENDOR_BLOCK, (r) => r.abort());   // stand-in rail: no vendor host, ever; BoldSign rail: only the fake's host is blocked (BoldSign's page loads its own assets)
  const page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(String(e))); return { ctx, page };
};
const staff = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", acceptDownloads: true });
await staff.route(VENDOR_BLOCK, (r) => r.abort());
await staff.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), tok);
const p: Page = await staff.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
const card = p.locator("[data-retainer-card]"), status = p.locator("[data-retainer-status]");
const retOf = (prospectId: string) => db.foRetainer.findMany({ where: { firmId, prospectId }, orderBy: { createdAt: "asc" } });
const conflictCheck = async (pr: { id: string }) => {
  await p.goto(`${BASE}/front-office/prospects/${pr.id}`);
  const panel = p.locator("[data-conflict-panel]"); await panel.getByRole("button", { name: "Run a check" }).click({ timeout: 30_000 });
  const check = p.getByRole("dialog", { name: "Run a conflict check" }); await check.locator("[data-searched]").waitFor({ timeout: 15_000 });
  await check.getByLabel("No conflict").check(); await check.getByRole("button", { name: "Save check" }).click(); await check.waitFor({ state: "detached", timeout: 15_000 });
};
/** Prepare from the prospect's card (screens), save the fee as version 2, Check and send (J-53 W2-W3's path). */
const prepareAndSend = async (pr: { id: string }, fee: string) => {
  await p.goto(`${BASE}/front-office/prospects/${pr.id}`);
  await card.getByRole("button", { name: "Prepare retainer" }).click({ timeout: 30_000 });
  const prep = p.getByRole("dialog", { name: "Prepare retainer" });
  await prep.getByLabel("Template").locator("option", { hasText: `Standard retainer ${run}` }).waitFor({ state: "attached", timeout: 10_000 });
  await prep.getByRole("button", { name: "Prepare retainer" }).click();
  await p.waitForURL(/\/front-office\/retainers\//, { timeout: 15_000 }); await status.waitFor({ timeout: 15_000 });
  await p.getByLabel("Fee 1: amount").fill(fee);
  await p.getByRole("button", { name: /^Save as version \d+$/ }).click();
  await p.locator("[data-version]", { hasText: "Version 2" }).waitFor({ timeout: 15_000 });
  await p.locator("[data-check-and-send]").click(); const s = p.getByRole("dialog", { name: /^Send to .* to sign$/ }); await s.waitFor();
  await s.getByRole("button", { name: /^Send to / }).click(); await status.filter({ hasText: "Sent" }).waitFor({ timeout: 15_000 });
};
/** The newest signing request of a document: id|kind|status|provider|clients|firm signers ('' when none). */
const requestOf = (docId: string) => sql(`select r.id || '|' || r.document_kind || '|' || r.status || '|' || r.provider || '|' || (select count(*) from fo_signer s where s.request_id = r.id and s.role = 'CLIENT') || '|' || (select count(*) from fo_signer s where s.request_id = r.id and s.role = 'FIRM') from fo_signature_request r where r.firm_id = '${firmId}' and r.document_id = '${docId}' order by r.sent_at desc limit 1`);
const signedOf = (reqId: string, personId: string) => reqId ? sql(`select count(*) from fo_signer where request_id = '${reqId}' and person_id = '${personId}' and signed_at is not null`) === "1" : false;
/** The BoldSign document id of a request (BoldSign rail), '' when none. */
const vendorDocOf = (reqId: string) => reqId ? sql(`select coalesce((select provider_document_id from fo_signature_request where id = '${reqId}' and provider = 'BOLDSIGN'), '')`) : "";
/** BoldSign rail: signs on BoldSign's own sandbox page, the way a person does: the vendor's e-signature disclosure, each
 *  signature box (typed signature), Finish and its confirmation. BoldSign is not read until a Finish or Yes click, then at
 *  most once every 10 s (review I1: the sandbox allows about 50 calls an hour; the relay caps its own reads), each read
 *  relaying what BoldSign reports, until the copy records the signature (`done`).
 *  Written with no live page to read (FO-6jb): each click is tried by role and words, and the answer names the clicks
 *  seen, so the first dispatch says which step to change. Returns "signed" or what stopped it. */
/** BoldSign's signature dialog stayed open 5 s after "Save & use": BoldSign's own words (its toast or alert) and, on a
 *  recorded walk (WALK_OUT), the dialog's HTML and a screenshot beside the recording. Sample values only on the page. */
const dialogStuck = async (pg: Page, seen: string[]): Promise<string> => {
  const said = (await pg.locator('.e-toast-content, .e-toast-message, [role="alert"]').filter({ visible: true }).allInnerTexts().catch(() => [] as string[]))
    .map((t) => t.trim()).filter(Boolean).join(" | ") || "no message shown";
  const out = process.env.WALK_OUT ?? "";
  let kept = "not kept (no WALK_OUT)";
  if (out) {
    const dir = join(out, "boldsign-dialog"); mkdirSync(dir, { recursive: true });
    const html = await pg.locator("#bs-signature-dialog").first().evaluate((e) => e.outerHTML).catch(() => "");
    writeFileSync(join(dir, `dialog-${Date.now()}.html`), html);
    await pg.screenshot({ path: join(dir, `dialog-${Date.now()}.png`) }).catch(() => undefined);
    kept = "kept in boldsign-dialog/ beside the recording";
  }
  return `BoldSign's signature dialog stayed open 5 s after Save & use; BoldSign said "${said}" (clicked: ${seen.join(", ")}; dialog ${kept})`;
};
const signBoldSignPage = async (pg: Page, docId: string, done: () => boolean): Promise<string> => {
  const seen: string[] = [];
  let finishedAt = 0, readAt = 0;
  /** True only when the click went through (Copilot on #5316: a visible button whose click failed must not advance the walk). */
  const tryClick = async (what: string, l: ReturnType<Page["locator"]>) => {
    if (!(await l.first().isVisible().catch(() => false))) return false;
    return l.first().click({ timeout: 5_000 }).then(() => { seen.push(what); return true; }, () => { seen.push(`${what} (click failed)`); return false; });
  };
  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    if (finishedAt && Date.now() - readAt >= 10_000) {
      readAt = Date.now();
      try { await relay!.poll(docId); } catch (e) { return (e as Error).message; }
      if (done()) return "signed";
    }
    // BoldSign's first screen (run 47729636080, replay 16021563926): "I have read and agreed to the Electronic Signature
    // Disclosure Terms" with Continue. Its checkbox (Syncfusion, input#agreeCheckbox) has no accessible name: the words sit
    // outside its label, so a role-and-name locator never finds it, and Continue alone only shows "Please agree to proceed."
    // Tick it by its id (force: the input is styled under its frame), and click Continue only once it is ticked.
    const agree = pg.locator("#agreeCheckbox").or(pg.getByRole("checkbox", { name: /agree|disclosure|consent/i })).first();
    const agreeShown = await pg.locator("#btnContinue").filter({ visible: true }).count().catch(() => 0) > 0;
    if (agreeShown && await agree.count().catch(() => 0) > 0 && !(await agree.isChecked().catch(() => true))) {
      await agree.check({ force: true, timeout: 5_000 }).then(() => seen.push("disclosure"), () => seen.push("disclosure (tick failed)"));
      if (!(await agree.isChecked().catch(() => false))) await pg.locator('label[for="agreeCheckbox"], #agree-dlg-checkbox .e-frame').filter({ visible: true }).first().click({ timeout: 5_000 }).catch(() => undefined);
      continue;
    }
    if (agreeShown && await tryClick("continue", pg.locator("#btnContinue"))) { await pg.waitForTimeout(1_500); continue; }
    // Any other consent step (a checkbox with a name, then Continue or Agree); the same button clicked over and over
    // means the page is not moving, so after 3 in a row the walk goes on to the next step instead of looping.
    const named = pg.getByRole("checkbox", { name: /agree|disclosure|consent/i }).filter({ visible: true }).first();
    if (await named.isVisible().catch(() => false) && !(await named.isChecked().catch(() => true))) { await named.check({ force: true, timeout: 5_000 }).then(() => seen.push("disclosure"), () => undefined); continue; }
    const run = seen.length - seen.findLastIndex((x) => x !== "continue") - 1;
    if (run < 3 && await tryClick("continue", pg.getByRole("button", { name: /^(continue|agree|accept|i agree)$/i }).filter({ visible: true }))) { await pg.waitForTimeout(1_000); continue; }
    // BoldSign's signature dialog (#bs-signature-dialog: Type, Draw or Upload; Cancel and "Save & use"). Run 47772380258
    // (replay 16037954903): the name was already filled ("Your name", the signer's), but "Save & use" only answered
    // "Choose your signature type" until one of the typed styles is picked (buttons "Choose font N of 4 for the signature
    // text"). So: the Type tab, the name typed key by key if empty (BoldSign listens to keys), style 1, then Save & use;
    // if the dialog is still open 5 s later, the walk stops with BoldSign's own words and keeps the dialog's HTML and a
    // screenshot beside the recording (WALK_OUT), so the next fix is read, not guessed (P-502).
    const dialog = pg.locator("#bs-signature-dialog").filter({ visible: true });
    if (await dialog.count().catch(() => 0) > 0) {
      await dialog.getByRole("tab", { name: /^type$/i }).or(dialog.getByText(/^type$/i)).first().click({ timeout: 3_000 }).catch(() => undefined);
      const name = dialog.locator("#signatureControl_signNameTextbox").or(dialog.getByRole("textbox")).filter({ visible: true }).first();
      if (await name.isVisible().catch(() => false) && !(await name.inputValue().catch(() => "x"))) await name.pressSequentially("Sample Signer", { delay: 20 }).catch(() => undefined);
      await tryClick("style", dialog.getByRole("button", { name: /^choose font 1 of \d+ for the signature text$/i }).filter({ visible: true }));
      if (await tryClick("save & use", dialog.locator(".bs-use-button").or(dialog.getByRole("button", { name: /^(save & use|use|sign|insert|apply|adopt|adopt and sign|done|ok)$/i })).filter({ visible: true }))) {
        if (await dialog.first().waitFor({ state: "hidden", timeout: 5_000 }).then(() => true, () => false)) continue;
        return dialogStuck(pg, seen);
      }
      await pg.waitForTimeout(1_000); continue;
    }
    const typeTab = pg.getByRole("tab", { name: /^type$/i });
    if (await typeTab.first().isVisible().catch(() => false)) {
      await typeTab.first().click({ timeout: 5_000 }).catch(() => undefined);
      const name = pg.getByRole("textbox").filter({ visible: true }).first();
      if (await name.isVisible().catch(() => false) && !(await name.inputValue().catch(() => "x"))) await name.fill("Sample Signer").catch(() => undefined);
      if (await tryClick("adopt", pg.getByRole("button", { name: /^(use|sign|insert|apply|adopt|adopt and sign|done|ok)$/i }).filter({ visible: true }))) { await pg.waitForTimeout(1_000); continue; }
    }
    if (await tryClick("finish", pg.getByRole("button", { name: /^(finish|complete|submit)$/i }).filter({ visible: true }))) { finishedAt ||= Date.now(); readAt = Date.now(); await pg.waitForTimeout(2_000); continue; }
    if (await tryClick("yes", pg.getByRole("button", { name: /^(yes|confirm|yes, proceed)$/i }).filter({ visible: true }))) { finishedAt ||= Date.now(); readAt = Date.now(); await pg.waitForTimeout(2_000); continue; }
    // BoldSign's header "Start signing" (then "Next") takes the signer to the next required field; tried at most 3 times
    // in a row before the field itself is clicked.
    const startRun = seen.length - seen.findLastIndex((x) => x !== "start signing") - 1;
    if (!finishedAt && startRun < 3 && await tryClick("start signing", pg.getByRole("button", { name: /^(start signing|start|next)$/i }).filter({ visible: true }))) { await pg.waitForTimeout(1_500); continue; }
    // FO-6jb-f3 (run 47825035106, traces 2 and 4): a second signer's page also shows the first signer's box, already
    // signed ("Required Signature Applied", 60 px below their own "Fill Required Signature Field"), and it comes first,
    // so clicking the first match only ever hit the signed box. This signer's own empty box is clicked first; the wide
    // match, minus signed boxes and their frame lines, stays as the fallback for a page that names its fields otherwise.
    if (!finishedAt && await tryClick("signature box", pg.locator('[role="button"][aria-label*="fill" i][aria-label*="signature" i]').filter({ visible: true }))) { await pg.waitForTimeout(1_000); continue; }
    if (!finishedAt && await tryClick("signature box", pg.locator(':is([class*="signature" i], [data-field-type*="signature" i], [aria-label*="signature" i]):not(.e-dlg-container, .e-dialog, .e-dlg-overlay, .e-dialog *, [aria-label*="applied" i], [aria-label*="applied" i] *, [class*="frame" i])').filter({ visible: true }))) { await pg.waitForTimeout(1_000); continue; }
    if (!finishedAt && await tryClick("sign tag", pg.getByText(/^(sign|click to sign|sign here)$/i).filter({ visible: true }))) { await pg.waitForTimeout(1_000); continue; }
    await pg.waitForTimeout(2_000);
  }
  return `${finishedAt ? "finished on BoldSign's page, not recorded on the copy within 3 min" : "vendor page not finished"} (clicked: ${seen.join(", ") || "nothing"}; page title "${await pg.title().catch(() => "")}"; relay reads ${relay!.calls})`;
};
/** Finishes a signing session link: on the copy's stand-in page (stand-in rail), or on BoldSign's sandbox page with the
 *  relay carrying BoldSign's own events to the copy's webhook (BoldSign rail). */
const finish = async (pg: Page, url: string, done: () => boolean, vendor?: { reqId: string; signerId: string }): Promise<string> => {
  if (!url) return "no session link";
  const u = new URL(url, BASE);
  if (BOLDSIGN) {
    if (u.protocol !== "https:" || !(u.hostname === "boldsign.com" || u.hostname.endsWith(".boldsign.com"))) return `the session link is not BoldSign's (${u.host})`;
    const docId = vendorDocOf(vendor?.reqId ?? "");
    if (!docId || !vendor?.signerId) return "no BoldSign document id or signer for this request";
    // Re-review I1 (Lead 36's ask): Playwright's own error names the URL it was opening; a page that does not load is
    // answered with BoldSign's host only.
    const loaded = await pg.goto(u.toString(), { timeout: 60_000 }).then(() => "", (e: Error) => `BoldSign's page did not load (${u.host}): ${e.name}`);
    return loaded || signBoldSignPage(pg, docId, done);
  }
  if (u.origin !== new URL(BASE).origin) return `the session link points off the copy (${u.host})`;
  await pg.goto(u.toString()); await pg.getByRole("button", { name: /^sign/i }).first().click({ timeout: 15_000 }).catch(() => undefined);
  return (await until(async () => done(), 30_000)) ? "signed" : "clicked, not recorded";
};
/** The signer id of a person on a request (the vendor's address is built from it), '' when none. */
const signerIdOf = (reqId: string, personId: string) => reqId ? sql(`select coalesce((select id::text from fo_signer where request_id = '${reqId}' and person_id = '${personId}' limit 1), '')`) : "";
/** A client signs by their emailed link through the public door: code by email (P-564), consent, session, sign. */
const signByEmail = async (who: { email: string }, reqId: string, personId: string) => {
  let link = "";
  await until(async () => { link = (await inbox(who.email)).map((m) => m.body.match(SIGN_LINK)?.[0]).find(Boolean) ?? ""; return !!link; }, 15_000);
  const token = link.match(/\/sign\/([^/?#\s]+)/)?.[1] ?? `j54-none-${run}`;
  const door = jar(), st = await door("GET", `/api/public/sign/${token}`), ask = await door("POST", `/api/public/sign/${token}/code`, {});
  let code = "";
  if (ask.status < 300) await until(async () => { const m = (await inbox(who.email))[0]; code = /code/i.test(`${m?.subject} ${m?.body}`) ? (m.body.match(/\b(\d{6})\b/)?.[1] ?? "") : ""; return !!code; }, 15_000);
  const verify = await door("POST", `/api/public/sign/${token}/code/verify`, { code });
  const consent = await door("POST", `/api/public/sign/${token}/consent`, { agree: true, consentTextVersion: st.body?.consentTextVersion ?? st.body?.consent?.textVersion });
  const session = await door("GET", `/api/public/sign/${token}/session`);
  const c = await fresh(); const how = await finish(c.page, String(session.body?.url ?? ""), () => signedOf(reqId, personId), { reqId, signerId: signerIdOf(reqId, personId) }); await c.ctx.close();
  return { link: !!link, door: st.status, code: ask.status, gotCode: !!code, verify: verify.status, consent: consent.status, session: session.status, how, signed: signedOf(reqId, personId) };
};

try {
  // ---------------------------------------------------------------------------------------------- set-up by screens (J-53's walk): a template, a cleared conflict check, a sent retainer
  await p.goto(`${BASE}/front-office/settings/retainer-templates`);
  await p.getByRole("heading", { name: "Retainer templates" }).waitFor({ timeout: 30_000 });
  const dlS = p.waitForEvent("download"); await p.getByRole("button", { name: "Download a starter template" }).click();
  const starterFile = await (await dlS).path();
  await p.getByRole("button", { name: "Upload template" }).click();
  const up = p.getByRole("dialog", { name: "Upload template" });
  await up.getByLabel("Name").fill(`Standard retainer ${run}`); await up.getByLabel("Template file (.docx)").setInputFiles(starterFile);
  await up.getByRole("button", { name: "Upload template" }).click(); await up.waitFor({ state: "detached", timeout: 15_000 });
  await conflictCheck(A);
  await prepareAndSend(A, "1500");
  const [ra] = await retOf(A.id);
  ok("J-54 setup: client A's retainer is Sent (version 2, by screens, as J-53 ends)", ra?.status === "SENT" && ra.currentVersion === 2, ra?.status);

  // ---------------------------------------------------------------------------------------------- W1 signing in the vendor's sandbox (no priced call)
  const r1 = requestOf(ra.id), REQ = r1.split("|")[0] ?? "";
  ok("J-54 W1 (FO-6 part 3, on main): Send made one live RETAINER signing request with one client signer and the firm signer", /^[0-9a-f-]{36}\|RETAINER\|SENT\|\w+\|1\|1$/.test(r1), r1 || "no fo_signature_request row");
  // FO-6jb: the rail the walk chose carries the request: BoldSign's sandbox (a real BoldSign document id) with the key, the stand-in without.
  const doc1 = vendorDocOf(REQ);
  ok(BOLDSIGN ? "J-54 W1 (FO-6v, the vendor's sandbox adapter, bound by FO-6v part 2): the request is carried by BoldSign's sandbox (provider BOLDSIGN, a BoldSign document id), no priced call"
    : "J-54 W1 (FO-6 part 4c, the stand-in for the vendor's sandbox; no PLATFORM_BOLDSIGN_API_KEY on this walk, so no vendor call): the request is carried by the stand-in (provider FAKE)",
    r1.split("|")[3] === PROVIDER && (!BOLDSIGN || (doc1 !== "" && !doc1.startsWith("fake-"))), r1 || "no request");

  // ---------------------------------------------------------------------------------------------- W2-W3 the signature (fake adapter standing in for the sandbox)
  const w2 = await signByEmail(PA, REQ, PA.pid);
  ok("J-54 W2 (FO-6 part 4b, the public door, #3460): client A opens their emailed link, verifies the code, consents, and the signing session opens",
    w2.link && w2.door === 200 && w2.gotCode && w2.verify < 300 && w2.consent < 300 && w2.session === 200, w2);
  ok(`J-54 W2 (${BOLDSIGN ? "BoldSign's sandbox signing page, its events by the relay" : "FO-6 part 4c, the fake's stand-in signing page, #3490"}, on 4b #3460): client A signs; their signer row is signed and the request reads CLIENT_SIGNED`,
    w2.signed && REQ !== "" && requestOf(ra.id).split("|")[2] === "CLIENT_SIGNED", { how: w2.how, request: requestOf(ra.id) || "none" });
  // The firm signer agrees to sign electronically on the way in: FO-6 part 4c's strict body (#3490, routes.ts
  // FirmSigningLinkBody; the words' version is door.ts's CONSENT_TEXT_VERSION). Aligned by qa 8, 24 Nov: it posted {}
  // before, which part 4c answers 422.
  const fl = await api("POST", `/api/front-office/retainers/${ra.id}/firm-signing-link`, { consent: true, consentTextVersion: "sign-electronically-v1" }, tok);
  const firmSigner = REQ ? sql(`select coalesce((select id::text from fo_signer where request_id = '${REQ}' and role = 'FIRM' limit 1), '')`) : "";
  const fc = await fresh(); const firmHow = await finish(fc.page, String(fl.body?.url ?? ""), () => requestOf(ra.id).split("|")[2] === "SIGNED", { reqId: REQ, signerId: firmSigner }); await fc.ctx.close();
  ok(`J-54 W3 (FO-6 part 4c, the firm signer's link, #3490, and ${BOLDSIGN ? "BoldSign's sandbox signing page" : "the stand-in page"}): the representative signs last; the request reads SIGNED`,
    fl.status === 200 && requestOf(ra.id).split("|")[2] === "SIGNED", { link: brief(fl), how: firmHow });

  // ---------------------------------------------------------------------------------------------- W4 returns the signed file
  const ev = REQ ? sql(`select coalesce((select sealed_file_key || '|' || sealed_sha256 || '|' || audit_file_key || '|' || audit_sha256 || '|' || consent_text_version from fo_signing_evidence where request_id = '${REQ}'), '')`) : "";
  const [sealedKey, sealedSha, auditKey, auditSha, consentV] = ev.split("|");
  ok("J-54 W4 (FO-6 part 3, the evidence, on main; signed through 4b #3460 and 4c #3490): the sealed copy is stored with us under signing/ and hashed (fo_signing_evidence)", !!sealedKey && /^[0-9a-f]{64}$/.test(sealedSha ?? ""), ev || "no evidence row");
  const download = async (file: string) => {
    const l = await api("POST", `/api/front-office/retainers/${ra.id}/download-link`, { file }, tok);
    const f = l.status === 200 && l.body?.url ? await api("GET", String(l.body.url), undefined, tok) : null;
    return { link: l.status, file: f?.status ?? 0, type: f?.type ?? "", sha: f ? sha256(f.bytes) : "" };
  };
  const signedFile = await download("signed");
  ok("J-54 W4 (part missing: FO-6 part 4d, the e-signed retainer's downloads, #3536; body file \"signed\"): the firm downloads the signed file: a PDF whose sha256 is the stored one",
    !!sealedSha && signedFile.file === 200 && /pdf/.test(signedFile.type) && signedFile.sha === sealedSha, signedFile);

  // ---------------------------------------------------------------------------------------------- W5 and its evidence
  const signerConsent = REQ ? sql(`select coalesce(string_agg(distinct consent_text_version, ','), '') from fo_signer where request_id = '${REQ}'`) : "";
  ok("J-54 W5 (FO-6 part 3, the evidence, on main): the provider's audit file is stored and hashed, with the consent text version every signer agreed to",
    !!auditKey && auditKey !== sealedKey && /^[0-9a-f]{64}$/.test(auditSha ?? "") && !!consentV && signerConsent === consentV, { ev: ev || "none", signerConsent });
  const auditFile = await download("evidence");
  ok("J-54 W5 (part missing: FO-6 part 4d, #3536; body file \"evidence\"): the firm downloads the evidence file and its sha256 is the stored one",
    !!auditSha && auditFile.file === 200 && auditFile.sha === auditSha, auditFile);

  // ---------------------------------------------------------------------------------------------- W6 stored on the person
  const docs = await api("GET", `/api/front-office/people/${PA.pid}/documents`, undefined, tok);
  ok("J-54 W6 (FO-6d, the person's documents, on main): client A's person record lists the signed copy (its sha256)",
    !!sealedSha && docs.status === 200 && docs.text.includes(sealedSha), brief(docs));
  await p.goto(`${BASE}/front-office/prospects/${A.id}`);
  // The card loads its retainer after the page (it read "Loading the retainer…" when read at once): wait for the words.
  const signedWords = await card.filter({ hasText: /signed/i }).waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const cardWords = (await card.innerText().catch(() => "")).replace(/\s+/g, " ");
  ok("J-54 W6 (FO-5, the prospect's retainer card): the prospect's page says the retainer is signed", requestOf(ra.id).split("|")[2] === "SIGNED" && signedWords, cardWords.slice(0, 200));
  // The card's signed-copy button (FO-5s) is R1.54-later under P-916's narrowed Done when (qa report 2026-12-06, "not scored").
  const copyButton = await card.getByRole("button", { name: /signed copy/i }).or(card.getByRole("link", { name: /signed copy/i })).count();
  if (copyButton >= 1) ok("J-54 W6 (FO-5s, R1.54-later): the prospect's card offers the signed copy", true, `${copyButton} buttons`);
  else console.log(`HELD  J-54 [${RAIL}] W6 (FO-5s, the retainer card's signed-copy button): R1.54-later under P-916's narrowed Done when (qa report 2026-12-06, "not scored"); the card offers no signed copy yet`);

  // ---------------------------------------------------------------------------------------------- W7 any uploaded PDF can be sent for signature (FO-6d)
  const stageBefore = sql(`select stage_id from fo_prospect where id = '${B.id}'`);
  const send = (file: { name: string; type: string; bytes: Buffer } | null, token?: string) => {
    const f = new FormData(); f.append("title", `Engagement addendum (Sample ${run})`); f.append("prospectId", B.id); f.append("signerPersonIds", `${PB.pid},${PC.pid}`);
    if (file) f.append("file", new Blob([new Uint8Array(file.bytes)], { type: file.type }), file.name);
    return api("POST", "/api/front-office/signature-requests", undefined, token, f);
  };
  const other = await send({ name: "addendum.pdf", type: "application/pdf", bytes: PDF }, tok);
  const OTHER_ID = String(other.body?.id ?? other.body?.requestId ?? "");
  const ro = OTHER_ID ? sql(`select coalesce((select document_kind || '|' || status || '|' || (select count(*) from fo_signer s where s.request_id = r.id and s.role = 'CLIENT') from fo_signature_request r where r.id = '${OTHER_ID}'), '')`) : "";
  ok("J-54 W7 (FO-6d, on main): an uploaded PDF is sent to the prospect's two people: one OTHER request with two client signers",
    (other.status === 201 || other.status === 200) && ro === "OTHER|SENT|2", { send: brief(other), row: ro || "none" });
  const sb = await signByEmail(PB, OTHER_ID, PB.pid), sc = await signByEmail(PC, OTHER_ID, PC.pid);
  ok("J-54 W7 (part missing: QA-786, no OTHER signer is emailed a link; no part named): each of the two people signs by their own emailed link", sb.signed && sc.signed, { B: sb, C: sc });
  const oev = OTHER_ID ? sql(`select coalesce((select sealed_sha256 from fo_signing_evidence where request_id = '${OTHER_ID}'), '')`) : "";
  const docsB = await api("GET", `/api/front-office/people/${PB.pid}/documents`, undefined, tok), docsC = await api("GET", `/api/front-office/people/${PC.pid}/documents`, undefined, tok);
  ok("J-54 W7 (part missing: QA-786; FO-6d files it once signed): the sealed copy of the uploaded PDF is filed, hashed, and listed on both people",
    /^[0-9a-f]{64}$/.test(oev) && docsB.text.includes(oev) && docsC.text.includes(oev), { sealed: oev || "none", B: docsB.status, C: docsC.status });
  ok("J-54 W7 (part missing: QA-786): an OTHER document never moves the prospect (its stage unchanged, no prospect.won)",
    !!OTHER_ID && sb.signed && sc.signed && sql(`select stage_id from fo_prospect where id = '${B.id}'`) === stageBefore
      && sql(`select count(*) from audit_event where firm_id = '${firmId}' and action = 'prospect.won' and (entity_key = '${B.id}' or detail::text like '%${B.id}%')`) === "0", { sent: !!OTHER_ID, signed: sb.signed && sc.signed });

  // ---------------------------------------------------------------------------------------------- W8 fails: not a PDF, no session
  const before8 = sql(`select count(*) from fo_signature_request where firm_id = '${firmId}'`);
  const notPdf = await send({ name: "addendum.pdf", type: "application/pdf", bytes: Buffer.from("not a pdf at all") }, tok);
  ok("J-54 W8 fail (FO-6d, on main): a file that is not a PDF (named .pdf) is refused in words (422, \"PDF\"); nothing is sent",
    notPdf.status === 422 && /PDF/.test(notPdf.text) && sql(`select count(*) from fo_signature_request where firm_id = '${firmId}'`) === before8, brief(notPdf));
  const anon = await send({ name: "addendum.pdf", type: "application/pdf", bytes: PDF });
  ok("J-54 W8 fail (FO-6d, on main): with no session the send is refused (401); nothing is sent",
    anon.status === 401 && sql(`select count(*) from fo_signature_request where firm_id = '${firmId}'`) === before8, anon.status);

  // ---------------------------------------------------------------------------------------------- W9 by screens (FO-6ds)
  await p.goto(`${BASE}/front-office/prospects/${B.id}`); await p.locator("main").waitFor({ timeout: 30_000 }); await card.waitFor({ timeout: 15_000 }).catch(() => undefined);
  const offer = await p.getByRole("button", { name: /send for signature/i }).count();
  ok("J-54 W9 (FO-6ds, on main): the prospect's page offers Send for signature", offer >= 1, `${offer} buttons`);

  ok("J-54: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} catch (e) {
  // Re-review I1: any error the walk throws (a Playwright message names the URL it was on, BoldSign's signing link
  // included) is a FAIL step through ok(), so hideLinks runs on it, never record.ts's crash line with the raw text.
  ok("J-54: the walk stopped on an error", false, hideLinks(`${(e as Error).name}: ${(e as Error).message}`).slice(0, 600));
} finally {
  await cleanUp();
  await browser.close();
  await db.$disconnect();
}
console.log(`J-54 ran on the ${RAIL.replace("rail: ", "")} (rail)`);
process.exit(summary() ? 1 : 0);
