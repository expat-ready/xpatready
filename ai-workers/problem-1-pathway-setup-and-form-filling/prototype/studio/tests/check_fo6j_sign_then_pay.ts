// FO-6j (R1.61, BACKLOG row FO-6j; j_61 W4-W8): one single-use link that, once signed, answers the client's invoice and
// offers Pay. A pass and a fail for each of the row's rules, on FO-6's public door (door.ts) joined to FO-7c part 2a's pay
// link (card/pay.ts, CardPay.signedStep / signedLink) and its public pay door, on the fake rail:
//   R1 after signing, the same link shows the invoice (number, amount due) and Pay; before signing it does not.
//   R2 Pay gives FO-7c part 2a's pay link for that invoice (the same link every click; its pay door opens it); never a
//      deposit, a draft or another person's invoice.
//   R3 after payment (nothing left due) the link answers "used" and Pay is refused in words.
//   R4 a second use, the link forwarded after use (a fresh caller, no cookie) and an expired link are refused in words.
//   R5 another firm's token (a forged firm-first token) → the one generic not-found.
//   R6 (#4556 review I1, I2; break M1-M3, m1, m3-m5) the link pays one invoice once: bound for good on its first TO_PAY
//      answer (money_invoice.signing_signer_id; QA-816), never rebound after staff replace its pay link (REPLACED), never
//      moved to the next invoice once paid (USED, neutral words when credited); a withdrawn, updated or declined request
//      asks for no money; a firm that takes no payment offers no Pay; a firm with no card shows its offline details.
//   R7 QA-816 (Major, money; Lead 18 on #4616; qa's check_r161_pay_states S10): with no card (offline words), the link is
//      bound on its first TO_PAY answer, so the invoice paid by hand leaves it USED, never TO_PAY for the next invoice;
//      reading it again writes nothing more; an expired link binds nothing.
// A scratch database (every migration), a Nest app of the door's, the pay door's and PF-12's walls' classes; the signing
// requests and signers are written by SQL (the signing itself is FO-6's own suite). The payment is FO-7b's recorded
// payment (an e-transfer): FO-7c's card-event recording is a later part, not on main. Sample values; no network, US$0.
//   tsx studio/tests/check_fo6j_sign_then_pay.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { CardPay } from "../api/src/client-money/card/pay.ts";
import { fakeCardRail } from "../api/src/client-money/card/rail.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo6j_scratch_${process.pid}`, urlOf = (user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${DB}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(), "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf();
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "APP_DATABASE_URL", "PLATFORM_STRIPE_SECRET_KEY", "PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET"]) delete process.env[k];

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { seedSampleFirmsFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { PublicPayController } = await import("../api/src/client-money/card/routes.ts");
const { SigningDoorController } = await import("../api/src/front-office/signing/door.controller.ts");
const { SigningDoor, USED_WORDS, payTokenOf } = await import("../api/src/front-office/signing/door.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { InvoiceMoney } = await import("../api/src/client-money/invoices/money.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");

const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(), options: "-c TimeZone=UTC" }) });
const rail = fakeCardRail();
type Res = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
let app: { close(): Promise<void> } | null = null;
try {
  const payOf = (db: InstanceType<typeof Db>) => new CardPay(db, { rail, audit: auditEvent, clock: { now: () => new Date() }, appUrl: "https://app.example.test", scopeOf: async () => "ALL" });
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor },
    { provide: CardPay, useFactory: payOf, inject: [Db] },
    { provide: SigningDoor, useFactory: (db: InstanceType<typeof Db>, pay: CardPay) => new SigningDoor(db, { pay }), inject: [Db, CardPay] }];
  @Module({ controllers: [SigningDoorController, PublicPayController] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1"); app = nest;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`;
  let ipN = 0;   // each call its own address, so the door's per-(address, token) limit never answers for this suite
  const call = async (method: string, path: string, body?: unknown): Promise<Res> => {
    const r = await fetch(`${base}/api${path}`, { method, headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${++ipN % 250}` }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ } return { status: r.status, body: b, text };
  };

  await seedSampleFirms(owner); await seedSampleFirmsFrontOffice(owner);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const staff = (actor: string, firm: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${firm}'`);
  const SA = staff("user-R", A);
  for (const f of [A, B]) sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${f}', 'seed:FO-6j', now())`);
  const acct = (await rail.createAccount({ firmId: A, idempotencyKey: "fo6j-account" })).id;   // the fake's own account, ACTIVE with charges on
  rail.set(acct, { chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true, requirementsDue: false });
  sql(`insert into money_payment_account (firm_id, stripe_account_id, status, charges_enabled, payouts_enabled, updated_at) values ('${A}', '${acct}', 'ACTIVE', true, true, now())`);
  const person = (firm: string, tag: string) => sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firm}', 'Client${tag}', 'Sample', 'fo6j.${tag}.${Math.random().toString(36).slice(2)}@example.org', 'seed:FO-6j', now()) returning id`);
  const money = new InvoiceMoney(owner, auditEvent, { now: () => new Date() }, null, undefined, async () => "ALL");
  const ctxOf = (firm: string) => ({ firmId: firm, staffId: SA, keys: [], authTime: Date.now() / 1000 }) as never;
  /** An invoice of one fee line (Sample), issued through FO-7b's own route unless `draft`. */
  const invoice = async (firm: string, party: string, minor: number, o: { draft?: boolean; deposit?: boolean } = {}) => {
    const id = sql(`insert into money_invoice (firm_id, person_id, currency, deposit, created_by, updated_at) values ('${firm}', '${party}', 'CAD', ${!!o.deposit}, 'seed:FO-6j', now()) returning id`);
    sql(`insert into money_invoice_line (firm_id, invoice_id, position, kind, description, quantity, unit_amount_minor, amount_minor, tax_rate_ppm, tax_minor, currency) values ('${firm}', '${id}', 1, 'FEE', 'Consultation given (Sample)', 1, ${minor}, ${minor}, 0, 0, 'CAD')`);
    if (!o.draft) await withFirm(firm, () => money.issue(ctxOf(firm), id, {}));
    return id;
  };
  const numberOf = (id: string) => sql(`select number from money_invoice where id = '${id}'`);
  /** A signing request for `personId` with a client signer (signed or not) and a firm signer; answers the client's token. */
  const link = (firm: string, personId: string, o: { signed?: boolean; expired?: boolean } = {}) => {
    const token = `${firm.replace(/-/g, "")}.${randomBytes(32).toString("base64url")}`, staffId = firm === A ? SA : staff("user-S", firm);
    const rq = sql(`insert into fo_signature_request (id, firm_id, document_kind, document_id, document_version_id, document_version, provider, provider_document_id, status, sent_by, sent_at, expires_at, updated_at)
      values (gen_random_uuid(), '${firm}', 'OTHER', '${randomUUID()}', '${randomUUID()}', 1, 'FAKE', 'fake-fo6j-${randomUUID()}', 'SENT', '${staffId}', now() - interval '${o.expired ? 15 : 1} days', now() ${o.expired ? "-" : "+"} interval '${o.expired ? 1 : 13} days', now()) returning id`).split("\n")[0];
    sql(`insert into fo_signer (id, firm_id, request_id, role, sign_order, person_id, link_token_sha256) values (gen_random_uuid(), '${firm}', '${rq}', 'CLIENT', 1, '${personId}', '${createHash("sha256").update(token).digest("hex")}')`);
    sql(`insert into fo_signer (id, firm_id, request_id, role, sign_order, staff_id, link_token_sha256) values (gen_random_uuid(), '${firm}', '${rq}', 'FIRM', 2, '${staffId}', '${createHash("sha256").update(`${token}-firm`).digest("hex")}')`);
    // Signed as FO-6's webhook leaves it (its own suite proves the signing): the client signer viewed, consented and signed; the request CLIENT_SIGNED.
    if (o.signed) sql(`update fo_signer set viewed_at = now(), consented_at = now(), consent_text_version = 'sign-electronically-v1', signed_at = now() where request_id = '${rq}' and role = 'CLIENT';
      update fo_signature_request set status = 'CLIENT_SIGNED' where id = '${rq}'`);
    return token;
  };
  const st = (t: string) => call("GET", `/public/sign/${t}`);
  /** Pay as the page does: it names the invoice number the link's state showed (break M4). */
  const payIt = async (t: string, shown?: string) => call("POST", `/public/sign/${t}/pay`, { invoice: shown ?? (await st(t)).body?.invoice?.number ?? "none" });
  const hashOf = (id: string) => sql(`select coalesce(pay_link_token_hash, 'none') from money_invoice where id = '${id}'`);
  const boundOf = (id: string) => sql(`select coalesce(signing_signer_id::text, 'none') from money_invoice where id = '${id}'`);
  const signerOf = (t: string) => sql(`select id from fo_signer where link_token_sha256 = '${createHash("sha256").update(t).digest("hex")}'`);
  const requestOf = (t: string) => sql(`select request_id from fo_signer where link_token_sha256 = '${createHash("sha256").update(t).digest("hex")}'`);

  // ------------------------------------------------------------------------------------------ R1 after signing: the invoice and Pay
  const P1 = person(A, "a"), DEP = await invoice(A, P1, 40000, { deposit: true }), DRAFT = await invoice(A, P1, 30000, { draft: true });
  const I1 = await invoice(A, P1, 25000), I2 = await invoice(A, P1, 9900);   // I1 is the oldest invoice with something due
  const T = link(A, P1, { signed: true });
  const s1 = await st(T);
  ok("FO-6j R1 pass: after the signature the same link answers TO_PAY with the client's oldest open invoice: its number and amount due (CAD 250.00), in words, no personal data",
    s1.status === 200 && s1.body.state === "TO_PAY" && s1.body.invoice.number === numberOf(I1) && s1.body.invoice.amountDueMinor === 25000 && s1.body.invoice.amountDue === "250.00"
    && s1.body.message.includes(numberOf(I1)) && s1.body.message.includes("CAD 250.00") && !s1.text.includes("Clienta") && !s1.text.includes("@example.org"), s1.body);
  ok("QA-816 R1 pass: the first TO_PAY answer binds that invoice to the link (its own pay token), with one audit line by the signing door; reading it again writes nothing more",
    (await st(T)).body.state === "TO_PAY" && boundOf(I1) === signerOf(T) && hashOf(I1) === createHash("sha256").update(payTokenOf(A.replace(/-/g, ""), T)).digest("hex")
    && sql(`select count(*) || ':' || min(actor) from audit_event where action = 'invoice.pay_link_made'`) === "1:system:signing-door");
  const Tw = link(A, P1), w = await st(Tw), wPay = await payIt(Tw);
  ok("FO-6j R1 fail: before signing the link answers WAITING (to sign), never the invoice; Pay is refused in words (409 NOT_SIGNED)",
    w.status === 200 && w.body.state === "WAITING" && !w.text.includes(numberOf(I1)) && wPay.status === 409 && wPay.body.code === "NOT_SIGNED" && /sign the agreement first/i.test(wPay.body.detail), [w.body.state, wPay.body]);
  const Pnone = person(A, "n"), Tn = link(A, Pnone, { signed: true }), n = await st(Tn), nPay = await payIt(Tn);
  ok("FO-6j R1 fail: a signed link whose client has no open invoice stays SIGNED (\"has been signed\"); Pay refused in words (NOTHING_TO_PAY)",
    n.body.state === "SIGNED" && /has been signed/.test(n.body.message) && nPay.status === 409 && nPay.body.code === "NOTHING_TO_PAY" && /nothing to pay/i.test(nPay.body.detail), [n.body, nPay.body]);
  const noPay = new SigningDoor(owner), plain = await noPay.state(T);
  ok("FO-6j R1 fail: a door with no pay step bound (client money absent) answers the plain SIGNED state", (plain as { state: string }).state === "SIGNED", plain);

  // ------------------------------------------------------------------------------------------ R2 Pay: FO-7c part 2a's pay link
  const p1 = await payIt(T), p2 = await payIt(T), PT = payTokenOf(A.replace(/-/g, ""), T);
  ok("FO-6j R2 pass: Pay gives FO-7c part 2a's pay link for that invoice (the client's page, the link's own firm-first token); only its SHA-256 stored; one audit line by the signing door",
    p1.status === 200 && p1.body.payLink === `https://app.example.test/money/pay/${PT}` && p1.body.payDoor === `/api/public/pay/${PT}` && p1.body.number === numberOf(I1) && p1.body.amountDueMinor === 25000
    && hashOf(I1) === createHash("sha256").update(PT).digest("hex") && boundOf(I1) === signerOf(T) && !p1.text.includes(T.split(".")[1])
    && sql(`select count(*) || ':' || min(actor) from audit_event where action = 'invoice.pay_link_made' and entity_key = '${I1}'`) === "1:system:signing-door", p1.body);
  ok("FO-6j R2 pass: a second click answers the same link and writes nothing more", p2.status === 200 && p2.body.payLink === p1.body.payLink && sql(`select count(*) from audit_event where action = 'invoice.pay_link_made'`) === "1", p2.body);
  ok("FO-6j R2 pass: TO_PAY says the card is offered (the firm's account ACTIVE with charges on), with no offline words", s1.body.card?.offered === true && s1.body.offline === null, s1.body);
  const door = await call("GET", `/public/pay/${PT}`), sess = await call("POST", `/public/pay/${PT}/session`, {});
  ok("FO-6j R2 pass: the pay link's own door opens it: the invoice, CAD 250.00 due, the card offered; a hosted payment for exactly 250.00 on the firm's account",
    door.status === 200 && door.body.invoice.number === numberOf(I1) && door.body.invoice.dueMinor === 25000 && door.body.card.offered === true && sess.status === 200 && /^https:\/\/pay\.fake-rail\.example\//.test(sess.body.url), [door.body, sess.body]);
  ok("FO-6j R2 fail: Pay never links the deposit, the draft or the later invoice (no pay link stored on them)", hashOf(DEP) === "none" && hashOf(DRAFT) === "none" && hashOf(I2) === "none");
  const P2 = person(A, "b"); await invoice(A, P2, 5000); const Tother = link(A, P2, { signed: true }), o = await st(Tother);
  ok("FO-6j R2 fail: another client's signed link offers that client's invoice, never client A's", o.body.state === "TO_PAY" && o.body.invoice.number !== numberOf(I1) && o.body.invoice.amountDueMinor === 5000, o.body);
  const PD = person(A, "d"); const DEPonly = await invoice(A, PD, 70000, { deposit: true }); const Td = link(A, PD, { signed: true });
  ok("FO-6j R2 fail (P-567 (3)): a client whose only open invoice is a deposit is offered no Pay (SIGNED); no pay link on the deposit", (await st(Td)).body.state === "SIGNED" && (await payIt(Td)).status === 409 && hashOf(DEPonly) === "none");

  // ------------------------------------------------------------------------------------------ R3 after payment: used
  await withFirm(A, () => money.record(ctxOf(A), I1, { method: "E_TRANSFER", amountMinor: 25000, idempotencyKey: "fo6j-paid-in-full" }));
  const u = await st(T), uPay = await payIt(T);
  ok("FO-6j R3 pass: once its invoice is paid the link answers USED in words (\"has been used\"), even though the client has another open invoice; no invoice number, no personal data",
    u.status === 200 && u.body.state === "USED" && u.body.message === USED_WORDS && !u.text.includes(numberOf(I1)) && !u.text.includes("Clienta"), u.body);
  ok("FO-6j R3 fail: Pay on the used link is refused in words (409 LINK_USED, state USED); I2 gets no pay link", uPay.status === 409 && uPay.body.code === "LINK_USED" && uPay.body.state === "USED" && /has been used/.test(uPay.body.detail) && hashOf(I2) === "none", uPay.body);

  // ------------------------------------------------------------------------------------------ R4 second use, forwarded, expired
  const again = await st(T), code = await call("POST", `/public/sign/${T}/code`, {}), consent = await call("POST", `/public/sign/${T}/consent`, { agree: true, consentTextVersion: "sign-electronically-v1" }), session = await call("GET", `/public/sign/${T}/session`);
  ok("FO-6j R4 pass: the used link opened again (a fresh caller with no cookie: forwarded after use) answers USED in words; no code is sent, consent and the signing session are refused",
    again.body.state === "USED" && code.status === 409 && consent.status === 409 && session.status === 409, [again.body.state, code.status, consent.status, session.status]);
  const P3 = person(A, "c"); await invoice(A, P3, 12000); const Te = link(A, P3, { signed: true, expired: true }), e = await st(Te), ePay = await payIt(Te);
  ok("FO-6j R4 pass: a signed link past its expiry with an invoice still to pay answers EXPIRED in words (\"has expired\"); Pay refused (409 LINK_EXPIRED)",
    e.body.state === "EXPIRED" && /has expired/.test(e.body.message) && ePay.status === 409 && ePay.body.code === "LINK_EXPIRED", [e.body, ePay.body]);
  const Tu = link(A, P3, { expired: true }), eu = await st(Tu);
  ok("FO-6j R4 fail: an expired link that was never signed stays EXPIRED (FO-6's own words), never the invoice", eu.body.state === "EXPIRED" && !eu.text.includes("INV-"), eu.body);

  // ------------------------------------------------------------------------------------------ R6 one invoice, once (review I1, I2)
  // I2 A: staff replace the bound invoice's pay link (as makeLink writes it): the signing link ends, never rebinds.
  const P6 = person(A, "r"), I6a = await invoice(A, P6, 30000), I6b = await invoice(A, P6, 20000), T6 = link(A, P6, { signed: true });
  const b6 = await payIt(T6), staffToken = `${A.replace(/-/g, "")}.${randomBytes(32).toString("base64url")}`, staffHash = createHash("sha256").update(staffToken).digest("hex");
  sql(`update money_invoice set pay_link_token_hash = '${staffHash}' where id = '${I6a}'`);
  const r6 = await st(T6), r6Pay = await payIt(T6);
  ok("FO-6j R6 pass (review I2 A): after Pay the invoice is bound to this link (signing_signer_id = its signer)", b6.status === 200 && boundOf(I6a) === signerOf(T6), b6.body);
  ok("FO-6j R6 fail (review I2 A, break M2): staff made a newer pay link → the signing link answers REPLACED in words; Pay refused (409 LINK_REPLACED); the staff link's hash stays",
    r6.body.state === "REPLACED" && /replaced by a newer one/.test(r6.body.message) && r6Pay.status === 409 && r6Pay.body.code === "LINK_REPLACED" && hashOf(I6a) === staffHash, [r6.body, r6Pay.body]);
  // I2 B: the bound invoice paid through the staff link: the signing link is used, never the next invoice.
  await withFirm(A, () => money.record(ctxOf(A), I6a, { method: "E_TRANSFER", amountMinor: 30000, idempotencyKey: "fo6j-r6-paid" }));
  const u6 = await st(T6), u6Pay = await payIt(T6);
  ok("FO-6j R6 pass (review I2 B, break M3): the bound invoice settled by another way → USED, though the client has I6b open", u6.body.state === "USED", u6.body);
  ok("FO-6j R6 fail (review I2 B, break M3): the used link never offers or binds the next invoice (I6b keeps no pay link and no binding)",
    !u6.text.includes(numberOf(I6b)) && u6Pay.status === 409 && boundOf(I6b) === "none" && hashOf(I6b) === "none", u6Pay.body);
  // break m1: a second signed link of the same person is offered the next invoice, never the one bound to the first link.
  const T6b = link(A, P6, { signed: true }), s6b = await st(T6b);
  ok("FO-6j R6 pass (break m1): a second signed link of that person offers I6b, the invoice no other link holds", s6b.body.state === "TO_PAY" && s6b.body.invoice.number === numberOf(I6b), s6b.body);
  ok("FO-6j R6 fail (break m1): it never offers I6a, bound to the first link", !s6b.text.includes(numberOf(I6a)));
  // break m1: the first link's invoice still due: a second signed link of that person never takes it from the first.
  const P10 = person(A, "t"), I10a = await invoice(A, P10, 13000), I10b = await invoice(A, P10, 14000), T10a = link(A, P10, { signed: true }), T10b = link(A, P10, { signed: true });
  await payIt(T10a); const s10 = await st(T10b), p10 = await payIt(T10b);
  ok("FO-6j R6 pass (break m1): with the first link holding I10a (still due), the second link offers and binds I10b", s10.body.invoice?.number === numberOf(I10b) && p10.status === 200 && boundOf(I10b) === signerOf(T10b), [s10.body, p10.body]);
  ok("FO-6j R6 fail (break m1): the second link never offers I10a; I10a stays bound to the first link with its pay link", !s10.text.includes(numberOf(I10a)) && boundOf(I10a) === signerOf(T10a)
    && hashOf(I10a) === createHash("sha256").update(payTokenOf(A.replace(/-/g, ""), T10a)).digest("hex"), s10.body);
  // break M4 (round 2): Pay names the invoice the page showed; another one now is CHANGED, never bound or paid.
  const P11 = person(A, "m"), I11a = await invoice(A, P11, 5000), I11b = await invoice(A, P11, 90000), T11 = link(A, P11, { signed: true });
  const shown11 = (await st(T11)).body.invoice.number;
  await withFirm(A, () => money.record(ctxOf(A), I11a, { method: "E_TRANSFER", amountMinor: 5000, idempotencyKey: "fo6j-m4-paid" }));   // paid while the page was open
  const p11 = await payIt(T11, shown11), noBody = await call("POST", `/public/sign/${T11}/pay`, {});
  ok("FO-6j R6 fail (round 2 break M4, QA-816): the shown invoice paid meanwhile, Pay naming it → 409 LINK_USED in words (it was bound when shown); the other invoice (CAD 900.00) is neither bound nor linked",
    shown11 === numberOf(I11a) && boundOf(I11a) === signerOf(T11) && p11.status === 409 && p11.body.code === "LINK_USED" && /has been used/.test(p11.body.detail) && boundOf(I11b) === "none" && hashOf(I11b) === "none", p11.body);
  ok("FO-6j R6 fail (round 2 break M4): Pay without the shown invoice → 422, nothing bound", noBody.status === 422 && boundOf(I11b) === "none", noBody.body);
  const P12 = person(A, "q"), I12 = await invoice(A, P12, 6000), T12 = link(A, P12, { signed: true }), s12 = await st(T12), p12 = await payIt(T12, "INV-9999");
  ok("FO-6j R6 fail (round 2 break M4): Pay naming another invoice than the page showed → 409 CHANGED in words; no pay link handed out, no second audit line",
    s12.body.invoice?.number === numberOf(I12) && p12.status === 409 && p12.body.code === "CHANGED" && /open the link again/i.test(p12.body.detail) && !p12.text.includes("/money/pay/")
    && sql(`select count(*) from audit_event where action = 'invoice.pay_link_made' and entity_key = '${I12}'`) === "1", p12.body);
  const p12b = await payIt(T12);
  ok("FO-6j R6 pass (round 2 break M4): Pay naming the shown invoice gives its pay link", p12b.status === 200 && p12b.body.number === numberOf(I12) && boundOf(I12) === signerOf(T12), p12b.body);
  const P13 = person(A, "v"), I13 = await invoice(A, P13, 6500), T13 = link(A, P13, { signed: true }), p13 = await payIt(T13, "INV-9999");
  ok("#4662 break m1 fail: on a link never read, Pay naming an invoice it was not shown → 409 CHANGED, and nothing is bound or written",
    p13.status === 409 && p13.body.code === "CHANGED" && boundOf(I13) === "none" && hashOf(I13) === "none" && sql(`select count(*) from audit_event where entity_key = '${I13}' and action like 'invoice.%link%'`) === "0", p13.body);

  // ------------------------------------------------------------------------------------------ #4662 break M1, review I2: a staff pay link made before
  const cp = payOf(owner as never), linkOf = (url: string) => url.split("/money/pay/")[1];
  const P14 = person(A, "f"), I14 = await invoice(A, P14, 8800), T14 = link(A, P14, { signed: true });
  const sl = await withFirm(A, () => cp.makeLink(ctxOf(A), I14)), SL = linkOf(sl.url), staffHash14 = hashOf(I14);
  const before14 = await call("GET", `/public/pay/${SL}`), s14 = await st(T14), after14 = await call("GET", `/public/pay/${SL}`), s14b = await st(T14);
  ok("#4662 break M1 pass: the client's first read binds the invoice to the signing link and the staff pay link sent before keeps working (one 'bound' audit line saying so)",
    before14.status === 200 && s14.body.state === "TO_PAY" && s14.body.invoice.number === numberOf(I14) && boundOf(I14) === signerOf(T14) && after14.status === 200 && hashOf(I14) === staffHash14
    && sql(`select count(*) || ':' || min(summary) from audit_event where entity_key = '${I14}' and action = 'invoice.signing_link_bound'`).includes("keeps working"), [before14.status, s14.body, after14.status]);
  ok("#4662 break M1 fail: reading the signing link again is still TO_PAY (never REPLACED for a staff link older than the binding) and writes nothing more",
    s14b.body.state === "TO_PAY" && sql(`select count(*) from audit_event where entity_key = '${I14}' and action in ('invoice.signing_link_bound', 'invoice.pay_link_made')`) === "2", s14b.body);
  const p14 = await payIt(T14), gone14 = await call("GET", `/public/pay/${SL}`);
  ok("#4662 review I2 pass: the client's own card Pay takes the invoice's pay link over: the signing link's pay link answers, the staff link stops (audited: \"the earlier link stops working\")",
    p14.status === 200 && p14.body.number === numberOf(I14) && hashOf(I14) === createHash("sha256").update(linkOf(p14.body.payLink)).digest("hex") && gone14.status === 404
    && sql(`select count(*) from audit_event where entity_key = '${I14}' and action = 'invoice.pay_link_made' and actor = 'system:signing-door' and summary like '%the earlier link stops working%'`) === "1", [p14.body, gone14.status]);
  await withFirm(A, () => cp.makeLink(ctxOf(A), I14)); const r14 = await st(T14);
  ok("#4662 review I2 fail: a staff pay link made after that answers the signing link REPLACED", r14.body.state === "REPLACED", r14.body);
  const PB14 = person(B, "f"), IB14 = await invoice(B, PB14, 4400), TB14 = link(B, PB14, { signed: true });
  const slB = await withFirm(B, () => cp.makeLink(ctxOf(B), IB14)), SLB = linkOf(slB.url);
  const sB14 = await st(TB14), pB14 = await payIt(TB14), stillB = await call("GET", `/public/pay/${SLB}`);
  ok("#4662 break M1 fail (no card, firm B): the read binds, the Pay is refused CARD_NOT_OFFERED, and the staff pay link still works",
    sB14.body.state === "TO_PAY" && boundOf(IB14) === signerOf(TB14) && pB14.body.code === "CARD_NOT_OFFERED" && stillB.status === 200, [sB14.body, pB14.body, stillB.status]);

  // ------------------------------------------------------------------------------------------ #4662 review I1: a binding of an ended link is free again
  const P15 = person(A, "g"), I15 = await invoice(A, P15, 7700), T15a = link(A, P15, { signed: true }), s15a = await st(T15a);
  sql(`update fo_signature_request set status = 'CANCELLED', cancel_reason = 'UPDATED', ended_at = now() where id = '${requestOf(T15a)}'`);
  const T15b = link(A, P15, { signed: true }), s15b = await st(T15b), s15old = await st(T15a);
  ok("#4662 review I1 pass: the agreement updated and re-signed, the new link offers and binds the invoice the ended link held (audited as taken)",
    s15a.body.invoice?.number === numberOf(I15) && s15b.body.state === "TO_PAY" && s15b.body.invoice.number === numberOf(I15) && boundOf(I15) === signerOf(T15b)
    && sql(`select count(*) from audit_event where entity_key = '${I15}' and summary like '%taken from a signing link whose request ended%'`) === "1", [s15a.body, s15b.body]);
  ok("#4662 review I1 fail: the ended link asks for no money", s15old.body.state !== "TO_PAY" && !s15old.text.includes("INV-"), s15old.body);
  const P16 = person(A, "h"), I16 = await invoice(A, P16, 6600), T16a = link(A, P16, { signed: true }); await st(T16a);
  const T16b = link(A, P16, { signed: true }), s16b = await st(T16b);
  ok("#4662 review I1 fail: while the first link is live, a second signed link never takes its invoice (SIGNED, nothing to pay)", s16b.body.state === "SIGNED" && boundOf(I16) === signerOf(T16a), s16b.body);
  // break m3: a bound invoice credited in full → USED, in words that do not claim a payment.
  const P7 = person(A, "k"), I7 = await invoice(A, P7, 15000), T7 = link(A, P7, { signed: true }); await payIt(T7);
  await withFirm(A, () => money.credit(ctxOf(A), I7, { full: true, reason: "Issued by mistake (Sample)" }));
  const c7 = await st(T7);
  ok("FO-6j R6 pass (break m3): a bound invoice credited in full → USED", c7.body.state === "USED", c7.body);
  ok("FO-6j R6 fail (break m3): the USED words never say the invoice is paid", !/is paid/.test(c7.body.message) && /nothing is left to pay/.test(c7.body.message), c7.body.message);
  // review I1, break M1: the client signed, then the request was withdrawn, updated or declined → no money asked.
  const P8 = person(A, "w"); await invoice(A, P8, 11000);
  for (const [status, reason] of [["CANCELLED", "WITHDRAWN"], ["CANCELLED", "UPDATED"], ["DECLINED", null]] as const) {
    const T8 = link(A, P8, { signed: true });
    if (status === "DECLINED") sql(`update fo_signer set declined_at = now() where request_id = '${requestOf(T8)}' and role = 'FIRM'`);   // the firm signer declines after the client signed
    sql(`update fo_signature_request set status = '${status}', cancel_reason = ${reason ? `'${reason}'` : "null"}, ended_at = now() where id = '${requestOf(T8)}'`);
    const s8 = await st(T8), p8 = await payIt(T8);
    ok(`FO-6j R6 fail (review I1, break M1): signed, then ${status}${reason ? ` ${reason}` : ""} → no TO_PAY, no invoice in the answer; Pay refused (409), nothing bound`,
      s8.body.state !== "TO_PAY" && !s8.text.includes("INV-") && p8.status === 409 && sql(`select count(*) from money_invoice where person_id = '${P8}' and signing_signer_id is not null`) === "0", [s8.body, p8.body]);
  }
  const T8ok = link(A, P8, { signed: true }), s8ok = await st(T8ok);
  ok("FO-6j R6 pass (review I1): the same client's request still CLIENT_SIGNED offers the invoice", s8ok.body.state === "TO_PAY", s8ok.body);
  // break m4: a firm that takes no payment (PF-27's stand-in, SECURITY_LOCK) offers no Pay.
  sql(`update platform_firm set status = 'SECURITY_LOCK' where id = '${A}'`);
  const l9 = await st(T8ok), l9Pay = await payIt(T8ok);
  sql(`update platform_firm set status = 'ACTIVE' where id = '${A}'`);
  ok("FO-6j R6 fail (break m4): a locked firm's signed link offers no Pay (SIGNED) and Pay is refused (409); nothing more bound (only the invoice T8ok's first answer bound)",
    l9.body.state === "SIGNED" && l9Pay.status === 409 && sql(`select count(*) || ':' || min(signing_signer_id::text) from money_invoice where person_id = '${P8}' and signing_signer_id is not null`) === `1:${signerOf(T8ok)}`, [l9.body, l9Pay.body]);
  ok("FO-6j R6 pass (break m4): unlocked again, the same link offers the invoice", (await st(T8ok)).body.state === "TO_PAY");

  // ------------------------------------------------------------------------------------------ R5 another firm's token
  const PB = person(B, "x"); await invoice(B, PB, 8000); const TB = link(B, PB, { signed: true });
  const forged = `${A.replace(/-/g, "")}.${TB.split(".")[1]}`, f1 = await st(forged), f2 = await payIt(forged);
  const sB = await st(TB), pB = await payIt(TB), IBid = sql(`select id from money_invoice where firm_id = '${B}' and person_id = '${PB}'`);
  ok("FO-6j R5 pass: firm B's own signed link offers firm B's invoice", sB.body.state === "TO_PAY");
  ok("FO-6j R6 pass (break m5, AG-6-49): firm B has no card account: TO_PAY says the card is not offered and carries the firm's offline words, before any click",
    sB.body.card?.offered === false && typeof sB.body.offline?.message === "string" && sB.body.offline.reference === sB.body.invoice.number, sB.body);
  const hB = createHash("sha256").update(payTokenOf(B.replace(/-/g, ""), TB)).digest("hex");
  ok("FO-6j R6 fail (break m5): Pay with no card account → 409 CARD_NOT_OFFERED with the offline details; the Pay writes nothing (the invoice is bound since the link's first answer, QA-816: one audit line)",
    pB.status === 409 && pB.body.code === "CARD_NOT_OFFERED" && !!pB.body.offline && !pB.text.includes("/money/pay/") && boundOf(IBid) === signerOf(TB) && hashOf(IBid) === hB
    && sql(`select count(*) from audit_event where action = 'invoice.pay_link_made' and entity_key = '${IBid}'`) === "1", pB.body);
  ok("FO-6j R5 fail: firm B's token under firm A's id → the one generic 404 \"This link does not work.\" on the state and on Pay; nothing stored for it",
    f1.status === 404 && f1.body.code === "LINK_NOT_WORKING" && f2.status === 404 && f2.body.code === "LINK_NOT_WORKING" && hashOf(IBid) === hB
    && sql(`select count(*) from money_invoice where pay_link_token_hash = '${createHash("sha256").update(payTokenOf(A.replace(/-/g, ""), forged)).digest("hex")}'`) === "0", [f1.body, f2.body]);

  // ------------------------------------------------------------------------------------------ R7 QA-816: bound on the first TO_PAY answer
  // qa's check_r161_pay_states S10 on this suite's door: firm B takes no card here (the offline words), as every lane copy.
  const PQ = person(B, "s"), IQa = await invoice(B, PQ, 7000), IQb = await invoice(B, PQ, 9000), TQ = link(B, PQ, { signed: true });
  const q1 = await st(TQ), q1b = await st(TQ);
  ok("QA-816 R7 pass: with no card, the link's first answer offers the oldest invoice due (CAD 70.00, offline words) and binds it to this link; reading again writes nothing more",
    q1.body.state === "TO_PAY" && q1.body.invoice.number === numberOf(IQa) && q1.body.card?.offered === false && q1b.body.invoice?.number === numberOf(IQa) && boundOf(IQa) === signerOf(TQ)
    && boundOf(IQb) === "none" && sql(`select count(*) from audit_event where action = 'invoice.pay_link_made' and entity_key = '${IQa}'`) === "1", [q1.body, boundOf(IQa)]);
  await withFirm(B, () => money.record(ctxOf(B), IQa, { method: "E_TRANSFER", amountMinor: 7000, idempotencyKey: "qa816-paid-by-hand" }));
  const q2 = await st(TQ), q2Pay = await payIt(TQ, numberOf(IQb));
  ok("QA-816 R7 pass: the invoice paid by hand (the way the offline words ask) → the link answers USED in words, with no invoice number",
    q2.status === 200 && q2.body.state === "USED" && q2.body.message === USED_WORDS && !q2.text.includes("INV-"), q2.body);
  ok("QA-816 R7 fail: the used link never moves to the client's next invoice: no TO_PAY for it, Pay naming it refused (409 LINK_USED), the next invoice neither bound nor linked",
    !q2.text.includes(numberOf(IQb)) && q2Pay.status === 409 && q2Pay.body.code === "LINK_USED" && boundOf(IQb) === "none" && hashOf(IQb) === "none", q2Pay.body);
  const PQ1 = person(B, "o"), IQ1 = await invoice(B, PQ1, 5000), TQ1 = link(B, PQ1, { signed: true }); await st(TQ1);
  await withFirm(B, () => money.record(ctxOf(B), IQ1, { method: "E_TRANSFER", amountMinor: 5000, idempotencyKey: "qa816-one-invoice" }));
  const q3 = await st(TQ1);
  ok("QA-816 R7 pass: one invoice, paid by hand after the link showed it → USED (\"has been used\"), never plain SIGNED", q3.body.state === "USED", q3.body);
  const PQ2 = person(B, "x2"), IQ2 = await invoice(B, PQ2, 4000), TQ2 = link(B, PQ2, { signed: true, expired: true }), q4 = await st(TQ2);
  ok("QA-816 R7 fail: a signed link past its expiry answers EXPIRED and binds nothing (no binding, no pay link, no audit line)",
    q4.body.state === "EXPIRED" && boundOf(IQ2) === "none" && hashOf(IQ2) === "none" && sql(`select count(*) from audit_event where action = 'invoice.pay_link_made' and entity_key = '${IQ2}'`) === "0", q4.body);
  const PQ3 = person(B, "u"), IQ3 = await invoice(B, PQ3, 3000), TQ3 = link(B, PQ3), q5 = await st(TQ3);
  ok("QA-816 R7 fail: a link not signed yet answers WAITING and binds nothing", q5.body.state === "WAITING" && boundOf(IQ3) === "none" && hashOf(IQ3) === "none", q5.body);
  const PQ4 = person(B, "z"), IQ4 = await invoice(B, PQ4, 2000), TQ4 = link(B, PQ4, { signed: true });
  const both = await Promise.all([st(TQ4), st(TQ4), st(TQ4)]);
  ok("QA-816 R7 fail: three first reads at once bind the invoice once (one audit line, all three TO_PAY for it)",
    both.every((r) => r.body.state === "TO_PAY" && r.body.invoice.number === numberOf(IQ4)) && boundOf(IQ4) === signerOf(TQ4)
    && sql(`select count(*) from audit_event where action = 'invoice.pay_link_made' and entity_key = '${IQ4}'`) === "1", both.map((r) => r.body));
  const junk = await payIt("not-a-token");
  ok("FO-6j R5 fail: a malformed token on Pay → the same 404", junk.status === 404 && junk.body.code === "LINK_NOT_WORKING", junk.body);
} catch (e) {
  fail++; console.log(`FAIL  FO-6j: the check stopped — ${String((e as Error)?.stack ?? e).slice(0, 800)}`);
} finally {
  await app?.close(); await owner.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\nFO-6j sign then pay: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
