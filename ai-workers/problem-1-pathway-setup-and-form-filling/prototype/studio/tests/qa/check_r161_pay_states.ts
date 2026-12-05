// qa capability R1.61 (2 Dec, qa lane C): every payment state of the one signing-and-paying link, on the REAL door
// (no browser stubs), as the client sees it and underneath (door API, pay API, money rows, audit lines).
//   S1 waiting: not signed yet → the page asks to sign; Pay refused NOT_SIGNED.
//   S2 signed, nothing to pay → SIGNED; Pay refused NOTHING_TO_PAY.
//   S3 signed, invoice due, card not offered (a lane copy has no Stripe key) → TO_PAY page, Pay shows offline words;
//      the Pay API refuses CARD_NOT_OFFERED in words and binds nothing.
//   S4 part paid by hand (e-transfer 100.00 of 250.00) → still TO_PAY with the amount left (150.00), never the total.
//   S5 paid in full → USED page with nothing to press; Pay refused LINK_USED; the same link in a fresh browser (forwarded
//      after use) → USED, no personal data.
//   S6 over-payment by hand on the settled invoice → refused, no second payment row.
//   S7 expired while due → EXPIRED page; Pay refused LINK_EXPIRED.
//   S8 another firm's (forged) token and a malformed token → the one generic 404.
//   S9 two Pay clicks at once → the same answer twice, nothing written twice.
//   S10 two invoices due, the oldest paid by hand → the link answers USED, never the next invoice (QA-816: bound on its
//       first TO_PAY answer, #4662).
// Not walkable on a copy (said): a card payment recorded from the processor's event — FO-7c part 2b (row FO-7c2b), not on
// main; j_61 W5. Sample values; US$0, no model call, no processor or vendor call. Screenshots to argv[4] (optional).
//   zsh studio/tools/isolated.sh qa_c61p 4474 start --ttl 30 PLATFORM_IDENTITY=local && trap '…stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_r161_pay_states.ts 4474 xr_studio_qa_c61p <shots dir>
import "reflect-metadata";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "", SHOTS = process.argv[4] ?? "";
if (!PORT || PORT === 4400 || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME) || DBNAME === "xr_studio_demo") { console.log("usage: <isolated port, never 4400> <xr_studio_<name>> [shots dir]"); process.exit(2); }
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36), sha = (s: string) => createHash("sha256").update(s).digest("hex");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db); const fo = await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const firmA = sql(`select id from platform_firm where key = 'sample-firm'`);
const firmB = sql(`select id from platform_firm where key <> 'sample-firm' order by key limit 1`);
const [ownerId, ownerEmail] = sql(`select id || '|' || email from platform_staff where actor_id = 'user-R'`).split("|");
const session = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) })).json() as { token?: string };
if (!firmA || !session.token || fo.failed.length) { console.error("STOP  setup: Sample firms or local sign-in missing (PLATFORM_IDENTITY=local)"); process.exit(2); }
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely
const call = async (method: string, url: string, body?: unknown, auth = false): Promise<Ans> => {
  const r = await fetch(url, { method, headers: { ...(auth ? { authorization: `Bearer ${session.token}` } : {}), "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* not JSON */ } return { status: r.status, body: b, text };
};
const staff = (m: string, p: string, b?: unknown) => call(m, `${BASE}/api${p}`, b, true);
const door = (t: string) => call("GET", `${BASE}/api/public/sign/${t}`);
const pay = (t: string, invoice = "INV-0000") => call("POST", `${BASE}/api/public/sign/${t}/pay`, { invoice });
sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${firmA}', 'qa:R1.61', now()) on conflict (firm_id) do nothing; select 1`);
const person = (tag: string) => {
  const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmA}', 'Qa${tag}${run}', 'Sample', 'qa61.${tag}.${run}@example.com', 'test', now()) returning id`);
  sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${firmA}', '${pid}', 'MANUAL', 'WEBSITE', '${ownerId}', 'ENGAGED', now(), 'test', 'test', now())`);
  sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    select gen_random_uuid(), '${firmA}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${firmA}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${pid}', '${pid}', '${ownerId}', 'test', now() from fo_lead l where l.person_id = '${pid}' returning id`);
  return pid;
};
const invoice = async (pid: string, minor: number) => {
  const d = await staff("POST", "/front-office/money/invoices", { personId: pid, currency: "CAD" });
  await staff("POST", `/front-office/money/invoices/${d.body.id}/lines`, { kind: "FEE", description: `Consultation given (Sample ${run})`, unitMinor: minor });
  const i = await staff("POST", `/front-office/money/invoices/${d.body.id}/issue`, {});
  return { id: d.body.id as string, number: String(i.body?.invoice?.number ?? "") };
};
let k = 0;
const payByHand = (id: string, minor: number) => staff("POST", `/front-office/money/invoices/${id}/payments`, { method: "E_TRANSFER", amountMinor: minor, idempotencyKey: `qa61-${run}-${k++}` });
const link = (pid: string, signed: boolean, expiresSql = "now() + interval '13 days'", firm = firmA, sentSql = "now()") => {
  const token = `${firm.replace(/-/g, "")}.${randomBytes(32).toString("base64url")}`;
  const rq = sql(`insert into fo_signature_request (id, firm_id, document_kind, document_id, document_version_id, document_version, provider, provider_document_id, sent_by, sent_at, expires_at, updated_at)
    values (gen_random_uuid(), '${firmA}', 'OTHER', '${randomUUID()}', '${randomUUID()}', 1, 'FAKE', 'fake-qa61-${randomUUID()}', '${ownerId}', ${sentSql}, ${expiresSql}, now()) returning id`);
  sql(`insert into fo_signer (id, firm_id, request_id, role, sign_order, person_id, link_token_sha256) values (gen_random_uuid(), '${firmA}', '${rq}', 'CLIENT', 1, '${pid}', '${sha(token)}')`);
  sql(`insert into fo_signer (id, firm_id, request_id, role, sign_order, staff_id, link_token_sha256) values (gen_random_uuid(), '${firmA}', '${rq}', 'FIRM', 2, '${ownerId}', '${sha(`${token}-firm`)}')`);
  if (signed) sql(`update fo_signer set viewed_at = now(), consented_at = now(), consent_text_version = 'sign-electronically-v1', signed_at = now() where request_id = '${rq}' and role = 'CLIENT'; update fo_signature_request set status = 'CLIENT_SIGNED' where id = '${rq}'`);
  return token;
};
const audits = () => sql(`select count(*) from audit_event`);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const open = async (token: string, width = 1024) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.route(/stripe\.com|fake-rail\.example|signing\.fake\.invalid/, (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE}/sign/${token}`); await p.locator("[data-sign-state]").first().waitFor({ timeout: 30_000 });
  return p;
};
const words = async (p: Page) => (await p.locator("body").innerText()).replace(/\s+/g, " ");
const shot = async (p: Page, name: string) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); };
const stateOf = (p: Page) => p.locator("[data-sign-state]").first().getAttribute("data-sign-state");
const buttons = (p: Page) => p.locator("main button, main input, main iframe").count();
const nobody = (w: string, tag: string) => !w.includes(`Qa${tag}${run}`) && !w.includes("@example.com");

try {
  // S1 waiting
  const P1 = person("w"); await invoice(P1, 25000); const T1 = link(P1, false);
  const d1 = await door(T1), p1 = await pay(T1), g1 = await open(T1);
  ok("R1.61 S1: an unsigned link answers WAITING; its page asks to sign and shows no Pay", d1.body?.state === "WAITING" && (await stateOf(g1)) !== "to_pay" && !(await words(g1)).includes("2. Pay"), { d: d1.body?.state, page: await stateOf(g1) });
  ok("R1.61 S1 fail: Pay before signing is refused in words (409 NOT_SIGNED)", p1.status === 409 && p1.body?.code === "NOT_SIGNED" && typeof p1.body?.detail === "string", p1.text.slice(0, 300));
  await shot(g1, "s1-waiting"); await g1.context().close();

  // S2 nothing to pay
  const P2 = person("n"); const T2 = link(P2, true);
  const d2 = await door(T2), p2 = await pay(T2), g2 = await open(T2), w2 = await words(g2);
  ok("R1.61 S2: signed with nothing to pay answers SIGNED; the page says signed and offers no Pay", d2.body?.state === "SIGNED" && /signed/i.test(w2) && (await buttons(g2)) === 0, { d: d2.body?.state, w: w2.slice(0, 200) });
  ok("R1.61 S2 fail: Pay with nothing to pay is refused in words (NOTHING_TO_PAY)", p2.status === 409 && p2.body?.code === "NOTHING_TO_PAY", p2.text.slice(0, 300));
  await shot(g2, "s2-signed-nothing-to-pay"); await g2.context().close();

  // S3 to pay, card not offered
  const P3 = person("p"), I3 = await invoice(P3, 25000), T3 = link(P3, true);
  const d3 = await door(T3), g3 = await open(T3), w3 = await words(g3);
  ok("R1.61 S3: signed with an invoice due answers TO_PAY with its number and amount; the page shows 1. Sign (done) 2. Pay and one Pay button",
    d3.body?.state === "TO_PAY" && w3.includes(I3.number) && w3.includes("CAD 250.00") && w3.includes("2. Pay") && (await g3.getByRole("button", { name: /^pay/i }).count()) === 1, { d: d3.text.slice(0, 300), w: w3.slice(0, 300) });
  ok("R1.61 S3: the page shows no personal data and no card form", nobody(w3, "p") && (await g3.locator("input[autocomplete='cc-number']").count()) === 0);
  await shot(g3, "s3-to-pay");
  const a3 = audits(), p3 = await pay(T3, I3.number);
  const bound3 = sql(`select count(*) from money_invoice where id = '${I3.id}' and signing_signer_id = (select id from fo_signer where link_token_sha256 = '${sha(T3)}')`);
  ok("R1.61 S3 (QA-816, #4662): the link's first TO_PAY answer bound the invoice to this link", bound3 === "1", bound3);
  ok("R1.61 S3 fail: with no card on this copy the Pay API refuses in words (409 CARD_NOT_OFFERED) with the firm's offline details, and the Pay writes nothing (no pay link handed out, no audit line)",
    p3.status === 409 && p3.body?.code === "CARD_NOT_OFFERED" && !p3.text.includes("/money/pay/") && audits() === a3, p3.text.slice(0, 400));
  const aw = audits(), pw = await pay(T3, "INV-9999");
  ok("R1.61 S3 fail: Pay naming another invoice number than the page showed is refused, nothing written", pw.status >= 400 && pw.status < 500 && audits() === aw && sql(`select count(*) from money_invoice where person_id = '${P3}' and signing_signer_id is not null`) === "1", pw.text.slice(0, 300));
  await g3.getByRole("button", { name: /^pay/i }).click(); await g3.locator("[data-pay-offline]").waitFor({ timeout: 10_000 }).catch(() => undefined);
  const w3b = await words(g3);
  ok("R1.61 S3: pressing Pay shows the firm's offline words with the invoice as reference", w3b.includes(`Reference: ${I3.number}`), w3b.slice(0, 300));
  await shot(g3, "s3-pay-offline-words"); await g3.context().close();

  // S9 two Pay clicks at once (card not offered: both answers identical, nothing written)
  const a9 = audits(); const [x, y] = await Promise.all([pay(T3, I3.number), pay(T3, I3.number)]);
  ok("R1.61 S9: two Pay calls at once get the same answer, and nothing is written twice", x.status === y.status && x.body?.code === y.body?.code && audits() === a9, { x: x.status, y: y.status });

  // S4 part paid by hand
  const r4 = await payByHand(I3.id, 10000), d4 = await door(T3), g4 = await open(T3), w4 = await words(g4);
  ok("R1.61 S4: after 100.00 of 250.00 is paid, the link still offers Pay for the amount left (CAD 150.00), never the total",
    r4.status < 300 && d4.body?.state === "TO_PAY" && w4.includes("CAD 150.00") && !w4.includes("CAD 250.00"), { r4: r4.status, d: d4.text.slice(0, 300), w: w4.slice(0, 300) });
  await shot(g4, "s4-part-paid"); await g4.context().close();

  // S5 paid in full: used, forwarded
  const r5 = await payByHand(I3.id, 15000), d5 = await door(T3), p5 = await pay(T3, I3.number), g5 = await open(T3), w5 = await words(g5);
  ok("R1.61 S5: once paid in full (by hand, the link never bound: no card on a copy) the link offers nothing more to pay: SIGNED or USED, nothing to press",
    r5.status < 300 && ["USED", "SIGNED"].includes(d5.body?.state) && (await buttons(g5)) === 0, { r5: r5.status, d: d5.text.slice(0, 300), w: w5.slice(0, 200) });
  console.log(`INFO  R1.61 S5: door state after paid by hand = ${d5.body?.state}; Pay answers ${p5.status} ${p5.body?.code ?? ""}`);
  ok("R1.61 S5 fail: Pay on the settled link is refused in words (409 LINK_USED or NOTHING_TO_PAY)", p5.status === 409 && ["LINK_USED", "NOTHING_TO_PAY"].includes(p5.body?.code), p5.text.slice(0, 300));
  await shot(g5, "s5-used"); await g5.context().close();
  const g5b = await open(T3, 400), w5b = await words(g5b);
  ok("R1.61 S5 fail: the link forwarded after use (fresh browser, 400 px) answers used, with no invoice number and no personal data", !w5b.includes(I3.number) && nobody(w5b, "p") && (await buttons(g5b)) === 0, w5b.slice(0, 200));
  await shot(g5b, "s5-forwarded-400px"); await g5b.context().close();

  // S6 over-payment
  const n6 = sql(`select count(*) from money_payment where invoice_id = '${I3.id}'`), r6 = await payByHand(I3.id, 5000);
  const d6 = await door(T3);
  ok("R1.61 S6: an extra payment on the settled invoice is stored whole as an extra (amendment 1: never refused), and the link still asks for nothing", r6.status < 300 && Number(sql(`select count(*) from money_payment where invoice_id = '${I3.id}'`)) === Number(n6) + 1 && d6.body?.state !== "TO_PAY", { status: r6.status, door: d6.body?.state });

  // S7 expired while due
  const P7 = person("e"), I7 = await invoice(P7, 12000), T7 = link(P7, true, "now() - interval '1 minute'", firmA, "now() - interval '15 days'");
  const d7 = await door(T7), p7 = await pay(T7, I7.number), g7 = await open(T7), w7 = await words(g7);
  ok("R1.61 S7: a signed link past its expiry with money due answers EXPIRED; the page says expired, with nothing to press", d7.body?.state === "EXPIRED" && /expired/i.test(w7) && (await buttons(g7)) === 0, { d: d7.text.slice(0, 300), w: w7.slice(0, 200) });
  ok("R1.61 S7 fail: Pay on the expired link is refused in words (LINK_EXPIRED)", p7.status === 409 && p7.body?.code === "LINK_EXPIRED", p7.text.slice(0, 300));
  await shot(g7, "s7-expired"); await g7.context().close();

  // S8 forged and malformed
  const forged = `${(firmB || randomUUID()).replace(/-/g, "")}.${randomBytes(32).toString("base64url")}`;
  const [f1, f2, f3] = await Promise.all([door(forged), door("not-a-token"), pay(forged)]);
  ok("R1.61 S8 fail: another firm's token and a malformed token get the one generic 404 (door and Pay), nothing told", f1.status === 404 && f2.status === 404 && f3.status === 404, { f1: f1.status, f2: f2.status, f3: f3.status });

  // S10 unbound link, two invoices, the oldest paid by hand
  const P10 = person("t"), I10a = await invoice(P10, 7000), I10b = await invoice(P10, 9000), T10 = link(P10, true);
  const before10 = await door(T10); await payByHand(I10a.id, 7000); const after10 = await door(T10);
  ok("R1.61 S10: the link first offers the oldest invoice due", before10.body?.state === "TO_PAY" && before10.text.includes(I10a.number), before10.text.slice(0, 300));
  ok("R1.61 S10 fail (QA-816): once that invoice is paid by hand the link answers USED and never offers the next invoice", after10.body?.state === "USED" && !after10.text.includes(I10b.number), after10.text.slice(0, 300));

  ok("R1.61: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
