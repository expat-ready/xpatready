// FO-11 part (d) and the STOP of part (e) (L-11i; BACKLOG row FO-11; P-574 (4); AG-10 channels): Meta's WhatsApp webhook.
// Each rule with a passing and a failing case:
//   WA1 a verified webhook is taken; an unverified one (no header, a wrong secret, a changed body) → 400, nothing stored
//   WA2 an inbound message lands once (the same event twice → one row, one audit line)
//   WA3 on the right firm's person: the number's firm, the person with that phone; firm B's person with the same phone is
//       never touched; an unknown WhatsApp number stores nothing; two people with the number → unmatched (no guess)
//   WA4 STOP sets the opt-out in the consent gate (suppression + both WhatsApp consents withdrawn); other words do not
//   WA5 delivery states move only the firm's own WhatsApp outbox row, forward only, once per status
//   WA6 Meta's subscription check: our verify token only; no app secret → 503
//   WA7 GET people/:id/whatsapp: the firm's staff reads them; another firm's person 404; no token 401
//   WA8 the person's words and the app secret never reach an audit line or a log; WA9 the table is insert-only
//   Breaker round 1 on d93f32f4: WA10 one item the schema refuses is skipped, never the whole delivery (M2), a long text
//   is kept, a NUL is dropped (M3); WA11 the signature is over the raw bytes (m5); WA12 a multi-byte verify token is a
//   403, never a 500 (m4); WA13 a wamid over 180 is skipped and `<wamid>:<status>` is never cut (m6); WA14 an unmatched
//   message is erased under the claimed erasure of a person with that number, and only then (M1)
// Payloads: recorded in the shape of Meta's Cloud API webhook (object whatsapp_business_account, entry[].changes[].value
// with metadata.phone_number_id, messages[], statuses[]). Unconfirmed against Meta's own pages: developers.facebook.com
// does not resolve from a cloud lane (7 Dec); the row's Mac check on a Meta test number confirms them. Signed here with a
// secret this run makes. One scratch database (every migration, PF-3's Sample seed); no network, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo11_whatsapp_inbound.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { format } from "node:util";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo11i_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const refusedBySql = (q: string, like: RegExp) => { try { sql(q); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
// Everything printed while the suite runs, to look for the person's words and the secret in (WA8).
const printed: string[] = [];
for (const k of ["log", "warn", "error", "info", "debug"] as const) { const was = console[k].bind(console); console[k] = (...a: unknown[]) => { printed.push(format(...a)); was(...a); }; }

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { WhatsAppHook, fixedConnections, accountConnections, signMeta, isStop, verifyMetaSignature, WaSignatureError } = await import("../api/src/front-office/whatsapp/webhook.ts");
const { ERASE_SQL } = await import("../api/src/front-office/erase/eraser.ts");
const { WhatsAppHookController, WhatsAppMessages, WhatsAppMessagesController, whatsappRawBody } = await import("../api/src/front-office/whatsapp/routes.ts");
const feature = (await import("../api/src/features/front-office-whatsapp.ts")).default;
const { WhatsAppContacts } = await import("../api/src/front-office/whatsapp/contact.ts");
// Review I2: the structured log (logPort) captured too, so WA8 reads every line the webhook writes, not only the console.
const { JsonLog, useLog } = await import("../api/src/platform/observability/log.ts");
const logged: string[] = [];
useLog(new JsonLog((l) => { logged.push(l); }));

const SECRET = randomBytes(16).toString("hex"), VERIFY = `verify-${randomBytes(12).toString("hex")}`;
const NUM_A = "106540352242922", NUM_B = "209876543210123", NUM_X = "300000000000001";   // the firms' WhatsApp numbers (phone_number_id), Sample
const PHONE = "+14165550142", PHONE_B = "+14165550199", PHONE_TWO = "+14165550177";
const WORDS = `Hello, here is my passport question ${randomBytes(4).toString("hex")}`;
let seq = 0;
const wamid = () => `wamid.HBgLMTQxNjU1NTAxNDIVAgASGBQ${(++seq).toString().padStart(6, "0")}${randomBytes(4).toString("hex").toUpperCase()}`;
// Meta's times are whole seconds: each event a second after the last (from 40 s ago, after the consents given at 60 s ago).
let t0 = Math.floor(Date.now() / 1000) - 40;
const now = () => String(++t0);
/** Meta's envelope for one change on one WhatsApp number (recorded shape; see the header). */
const envelope = (phoneNumberId: string, value: Record<string, unknown>) => ({
  object: "whatsapp_business_account",
  entry: [{ id: "102290129340398", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { display_phone_number: "15550783881", phone_number_id: phoneNumberId }, ...value } }] }],
});
const textIn = (phoneNumberId: string, from: string, body: string, id = wamid()) => envelope(phoneNumberId, {
  contacts: [{ profile: { name: "Client Sample" }, wa_id: from.slice(1) }],
  messages: [{ from: from.slice(1), id, timestamp: now(), type: "text", text: { body } }],
});
const statusIn = (phoneNumberId: string, id: string, status: string, code?: number) => envelope(phoneNumberId, {
  statuses: [{ id, status, timestamp: now(), recipient_id: PHONE.slice(1), ...(code ? { errors: [{ code, title: "Message undeliverable" }] } : {}) }],
});

const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
const K = "fo11i-local-key-0123456789abcdef-012";
const apps: { close(): Promise<void> }[] = [];
const db = new Db();
try {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");
  const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(owner);
  await owner.$disconnect();
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
  // phone_e164 is the database's own (a trigger keeps it from phone); the seed writes both, triggers off, as other suites.
  const person = (firmId: string, phone: string | null) => {
    const id = randomUUID();
    sql(`set session_replication_role = replica; insert into fo_person (id, firm_id, given_names, family_name, phone, phone_e164, created_by, updated_at) values ('${id}', '${firmId}', 'Client', 'Sample', ${phone ? `'${phone}', '${phone}'` : "null, null"}, 'seed:fo11i', now())`);
    return id;
  };
  const PA = person(FA, PHONE), PB = person(FB, PHONE), PB2 = person(FB, PHONE_B);
  const TWO1 = person(FA, PHONE_TWO), TWO2 = person(FA, PHONE_TWO);
  const consent = new ConsentStore(auditEvent);
  const ports = { connections: fixedConnections({ [NUM_A]: FA, [NUM_B]: FB }), consent, audit: auditEvent, appSecret: SECRET, verifyToken: VERIFY };
  const hook = new WhatsAppHook(db as never, ports);
  const count = (where = "true") => Number(sql(`select count(*) from fo_wa_message where ${where}`));
  const audits = (where = "true") => Number(sql(`select count(*) from audit_event where entity = 'fo_wa_message' and ${where}`));
  const send = (payload: unknown, o: { secret?: string; header?: string | null; raw?: string } = {}) => {
    const raw = o.raw ?? JSON.stringify(payload);
    return hook.receive(Buffer.from(raw), o.header === null ? undefined : o.header ?? signMeta(raw, o.secret ?? SECRET));
  };
  const status = (p: Promise<unknown>) => p.then(() => 200, (e: { getStatus?: () => number }) => e.getStatus?.() ?? 500);

  // The HTTP app: the feature's controllers with PF-4's guard and PF-12's interceptor; the raw body mounted as main.ts does.
  const local = new LocalIdentity(K, () => clock.now());
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: WhatsAppHook, useValue: hook }, WhatsAppMessages];
  @Module({ controllers: [PlatformIdentityController, WhatsAppHookController, WhatsAppMessagesController] as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false, bodyParser: false }); apps.push(app);
  whatsappRawBody(app);
  (app as unknown as { useBodyParser: (t: string) => void }).useBodyParser("json");
  await app.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const post = (raw: string, header?: string) => fetch(`${base}/api/hooks/whatsapp`, { method: "POST", headers: { "content-type": "application/json", ...(header ? { "x-hub-signature-256": header } : {}) }, body: raw });

  // WA1
  const first = JSON.stringify(textIn(NUM_A, PHONE, WORDS));
  const r1 = await post(first, signMeta(first, SECRET));
  ok("FO-11 WA1 pass: a webhook signed with the app secret (X-Hub-Signature-256 over the raw body) → 200 and the message stored", r1.status === 200 && count() === 1, [r1.status, count()]);
  const unsigned = JSON.stringify(textIn(NUM_A, PHONE, "unsigned")), wrong = JSON.stringify(textIn(NUM_A, PHONE, "wrong secret"));
  const changed = JSON.stringify(textIn(NUM_A, PHONE, "changed body")), changedSig = signMeta(changed, SECRET);
  const refusals = [await post(unsigned), await post(wrong, signMeta(wrong, randomBytes(16).toString("hex"))), await post(changed.replace("changed body", "changed b0dy"), changedSig),
    await post(unsigned, "sha256=zz"), await post(unsigned, signMeta(unsigned, SECRET).replace("sha256=", "sha1="))];
  ok("FO-11 WA1 fail: no header, a wrong secret, a changed body or a malformed header → 400, nothing stored, no audit line", refusals.every((r) => r.status === 400) && count() === 1 && audits() === 1, [refusals.map((r) => r.status), count(), audits()]);
  ok("FO-11 WA1 fail: a signed body that is not Meta's envelope is refused after the signature (422), nothing stored",
    await status(send({ object: "page", entry: [] })) === 422 && await status(send(null, { raw: "not json" })) === 400 && count() === 1);
  ok("FO-11 WA1 pass: verifyMetaSignature takes Meta's header and refuses any other", (() => { const b = "{\"a\":1}"; verifyMetaSignature(b, signMeta(b, SECRET), SECRET); try { verifyMetaSignature(b, signMeta(b, SECRET), SECRET + "0"); return false; } catch (e) { return e instanceof WaSignatureError; } })());

  // WA2
  const again = await post(first, signMeta(first, SECRET)), againBody = await again.json() as { repeated: number; messages: number };
  ok("FO-11 WA2 fail: the same event delivered again stores nothing new (one row, one audit line, answered repeated)", again.status === 200 && againBody.repeated === 1 && againBody.messages === 0 && count() === 1 && audits() === 1, againBody);
  ok("FO-11 WA2 pass: a new message id from the same person lands as its own row", (await send(textIn(NUM_A, PHONE, "second message"))).messages === 1 && count() === 2);

  // WA3
  ok("FO-11 WA3 pass: the message lands on firm A's person with that phone", count(`firm_id = '${FA}' and person_id = '${PA}'`) === 2 && count(`firm_id = '${FB}'`) === 0);
  await send(textIn(NUM_B, PHONE, "to firm B"));
  ok("FO-11 WA3 pass: firm B's number lands on firm B's person, never firm A's", count(`firm_id = '${FB}' and person_id = '${PB}'`) === 1 && count(`firm_id = '${FA}'`) === 2);
  const unknown = await send(textIn(NUM_X, PHONE, "to no firm"));
  ok("FO-11 WA3 fail: a WhatsApp number no firm connected → 200, nothing stored in any firm", unknown.unmatchedNumbers === 1 && count() === 3, unknown);
  await send(textIn(NUM_A, PHONE_TWO, "two people share this number"));
  ok("FO-11 WA3 fail: two of the firm's people with the number → stored unmatched (no person guessed)", count(`from_e164 = '${PHONE_TWO}' and person_id is null`) === 1 && count(`person_id in ('${TWO1}', '${TWO2}')`) === 0);
  await send(textIn(NUM_A, PHONE_B, "only firm B has me"));
  ok("FO-11 WA3 fail: a number only firm B's person has, sent to firm A → unmatched in firm A, firm B's person untouched", count(`firm_id = '${FA}' and from_e164 = '${PHONE_B}' and person_id is null`) === 1 && count(`person_id = '${PB2}'`) === 0);
  const appRole = await db.foWaMessage.count().catch(() => -1);
  ok("FO-11 WA3 fail: the app role with no firm reads no message (PF-12's wall)", appRole === 0 && count() === 5, appRole);

  // WA4
  const w = await withFirm(FA, () => db.$transaction(async (tx) => ({
    s: await consent.publishWording(tx, { firmId: FA, channel: "WHATSAPP", purpose: "SERVICE", locale: "en", text: "Sample: yes, message me on WhatsApp about my file", by: "seed:fo11i" }),
    m: await consent.publishWording(tx, { firmId: FA, channel: "WHATSAPP", purpose: "MARKETING", locale: "en", text: "Sample: yes, send me news on WhatsApp", by: "seed:fo11i" }) })));
  await withFirm(FA, () => db.$transaction(async (tx) => { for (const [purpose, id] of [["SERVICE", w.s.id], ["MARKETING", w.m.id]] as const) await consent.record(tx, { firmId: FA, subject: { kind: "FO_PERSON", id: PA }, channel: "WHATSAPP", purpose, wordingId: id, source: "WEB_FORM", recordedKind: "SELF_SERVICE", recordedBy: "system:web-form", givenAt: new Date(Date.now() - 60_000) }); }));
  const allows = (cls: "SERVICE" | "MARKETING" | "TRANSACTIONAL") => withFirm(FA, async () => (await consent.allows(db as never, { firmId: FA, subject: { kind: "FO_PERSON", id: PA }, channel: "WHATSAPP", address: PHONE, class: cls })).allowed);
  ok("FO-11 WA4 pass: before STOP the opted-in person may get WhatsApp service and marketing messages", await allows("SERVICE") && await allows("MARKETING"));
  await send(textIn(NUM_A, PHONE, "Please stop sending me so many reminders"));
  ok("FO-11 WA4 fail: a message that only contains the word stop is not STOP (still allowed, no suppression)", await allows("SERVICE") && Number(sql(`select count(*) from msg_suppression where firm_id = '${FA}' and channel = 'WHATSAPP'`)) === 0);
  ok("FO-11 WA4 pass: isStop reads STOP in any case with an ending . or !; never a longer message", ["STOP", "stop", " Stop! ", "STOP."].every(isStop) && !["stop it", "STOPP", "", "don't stop"].some(isStop));
  const stopWamid = wamid();
  const stop = textIn(NUM_A, PHONE, "Stop", stopWamid);
  const stopAns = await send(stop);
  const sup = sql(`select reason || ':' || address from msg_suppression where firm_id = '${FA}' and channel = 'WHATSAPP'`);
  ok("FO-11 WA4 pass: STOP suppresses the number for WhatsApp and withdraws both WhatsApp consents (via STOP)", stopAns.stops === 1 && sup === `STOP:${PHONE}`
    && Number(sql(`select count(*) from msg_consent_withdrawal where firm_id = '${FA}' and subject_id = '${PA}' and channel = 'WHATSAPP' and via = 'STOP'`)) === 2, { stopAns, sup });
  ok("FO-11 WA4 fail: after STOP nothing goes to the person by WhatsApp (service, marketing, transactional all refused by the gate)", !(await allows("SERVICE")) && !(await allows("MARKETING")) && !(await allows("TRANSACTIONAL")));
  await send(stop);
  ok("FO-11 WA4 fail: the same STOP delivered again writes no second withdrawal", Number(sql(`select count(*) from msg_consent_withdrawal where firm_id = '${FA}' and via = 'STOP'`)) === 2);
  // WA17 (Lead 58, Q2 on #5715): each STOP withdrawal names the inbound message that made it (sourceRef fo_wa_message:<id>).
  ok("FO-11 WA17 pass (Lead 58 Q2): both STOP withdrawals store the STOP message's id in source_ref (fo_wa_message:<id>), and their audit lines say so",
    Number(sql(`select count(*) from msg_consent_withdrawal w join fo_wa_message m on w.source_ref = 'fo_wa_message:' || m.id::text where m.wamid = '${stopWamid}' and w.firm_id = '${FA}' and w.via = 'STOP'`)) === 2
    && Number(sql(`select count(*) from audit_event a join fo_wa_message m on a.detail->>'sourceRef' = 'fo_wa_message:' || m.id::text where m.wamid = '${stopWamid}' and a.action = 'consent.withdrawn'`)) === 2);
  ok("FO-11 WA17 fail: no STOP withdrawal is left without its message (no NULL source_ref via STOP)",
    Number(sql(`select count(*) from msg_consent_withdrawal where via = 'STOP' and source_ref is null`)) === 0);
  ok("FO-11 WA4 fail: firm A's STOP changes nothing in firm B (its person with the same phone keeps no suppression)", Number(sql(`select count(*) from msg_suppression where firm_id = '${FB}'`)) === 0);

  // WA5
  sql(`insert into msg_firm (firm_id) values ('${FA}'), ('${FB}') on conflict do nothing`);
  const outbox = (firmId: string, state: string, wa: string) => { const id = randomUUID(); sql(`insert into msg_outbox (id, firm_id, subject_kind, subject_id, channel, address, rendered_hash, class, state, provider_id, sent_at, updated_at) values ('${id}', '${firmId}', 'FO_PERSON', '${firmId === FA ? PA : PB}', 'WHATSAPP', '${PHONE}', '${"a".repeat(64)}', 'SERVICE', '${state}', 'whatsapp:${wa}', now(), now())`); return id; };
  const stateOf = (id: string) => sql(`select state || coalesce(':' || state_reason, '') from msg_outbox where id = '${id}'`);
  const events = (id: string) => sql(`select string_agg(kind::text, ',' order by created_at) from msg_event where outbox_id = '${id}'`);
  const wa1 = wamid(), o1 = outbox(FA, "SENT", wa1);
  const d1 = await send(statusIn(NUM_A, wa1, "delivered"));
  ok("FO-11 WA5 pass: delivered moves the firm's SENT WhatsApp row to DELIVERED with one DELIVERED event", stateOf(o1) === "DELIVERED" && events(o1) === "DELIVERED" && d1.statuses.applied === 1, [stateOf(o1), events(o1), d1]);
  const d2 = await send(statusIn(NUM_A, wa1, "delivered")), rd = await send(statusIn(NUM_A, wa1, "read"));
  ok("FO-11 WA5 fail: the same status again is repeated (no second event); read adds OPENED", d2.statuses.repeated === 1 && rd.statuses.applied === 1 && events(o1) === "DELIVERED,OPENED", [d2, rd, events(o1)]);
  const late = await send(statusIn(NUM_A, wa1, "failed", 131026));
  ok("FO-11 WA5 fail: failed never moves a DELIVERED row back", late.statuses.ignored === 1 && stateOf(o1) === "DELIVERED");
  const wa2 = wamid(), o2 = outbox(FA, "SENT", wa2);
  await send(statusIn(NUM_A, wa2, "failed", 131026));
  ok("FO-11 WA5 pass: failed moves a SENT row to FAILED with Meta's error code (no words)", stateOf(o2) === "FAILED:WhatsApp could not deliver it (error 131026)" && events(o2) === "FAILED", stateOf(o2));
  const wa3 = wamid(), o3 = outbox(FB, "SENT", wa3);
  const cross = await send(statusIn(NUM_A, wa3, "delivered"));
  ok("FO-11 WA5 fail: a status on firm A's number never moves firm B's message", cross.statuses.ignored === 1 && stateOf(o3) === "SENT" && events(o3) === "", [cross, stateOf(o3)]);
  const s3 = await send(statusIn(NUM_A, wamid(), "delivered"));
  ok("FO-11 WA5 fail: a status for a message we did not send is ignored", s3.statuses.ignored === 1);

  // WA6
  ok("FO-11 WA6 pass: Meta's subscription check with our verify token answers the challenge", await (await fetch(`${base}/api/hooks/whatsapp?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=1158201444`)).text() === "1158201444");
  const bad = await fetch(`${base}/api/hooks/whatsapp?hub.mode=subscribe&hub.verify_token=${VERIFY}x&hub.challenge=1158201444`);
  ok("FO-11 WA6 fail: another verify token → 403, the challenge not echoed", bad.status === 403 && !(await bad.text()).includes("1158201444"));
  const extra = await fetch(`${base}/api/hooks/whatsapp?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=1158201444&other=1`);
  ok("FO-11 WA6 fail (review I1, PF-28): the handshake's query is strict: an unknown field is 422, the challenge not echoed", extra.status === 422 && !(await extra.text()).includes("1158201444"), extra.status);
  const noSecret = new WhatsAppHook(db as never, { ...ports, appSecret: null, verifyToken: null });
  const raw = JSON.stringify(textIn(NUM_A, PHONE, "no secret here"));
  ok("FO-11 WA6 fail: a server with no app secret answers 503 and stores nothing; no verify token refuses the check",
    await status(noSecret.receive(Buffer.from(raw), signMeta(raw, SECRET))) === 503 && count(`body = 'no secret here'`) === 0 && await status(Promise.resolve().then(() => noSecret.handshake({ "hub.mode": "subscribe", "hub.verify_token": "", "hub.challenge": "1" }))) === 403);

  // WA7
  const signIn = await fetch(`${base}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) }).then((r) => r.json()) as { token: string };
  const get = (p: string, t?: string) => fetch(`${base}/api/front-office/people/${p}/whatsapp`, { headers: t ? { authorization: `Bearer ${t}` } : {} });
  const mine = await get(PA, signIn.token), mineBody = await mine.json() as { messages: { body: string; direction: string }[] };
  ok("FO-11 WA7 pass: the firm's staff reads the person's WhatsApp messages, newest first", mine.status === 200 && mineBody.messages.length === 4 && mineBody.messages[0].body === "Stop" && mineBody.messages.at(-1)?.body === WORDS && mineBody.messages.every((m) => m.direction === "IN"), mineBody);
  const other = await get(PB, signIn.token), malformed = await get("not-a-uuid", signIn.token);
  ok("FO-11 WA7 fail: another firm's person and a malformed id are the same 404; no token 401", other.status === 404 && malformed.status === 404 && (await get(PA)).status === 401);

  // WA8
  const auditText = sql(`select coalesce(string_agg(summary || ' ' || coalesce(detail::text, ''), ' | '), '') from audit_event where entity = 'fo_wa_message' or action like 'consent.%' or action = 'message.address.suppressed'`);
  ok("FO-11 WA8 pass: each stored message has one audit line of ids only", audits() === count() && audits() > 0, [audits(), count()]);
  ok("FO-11 WA8 fail: the person's words never reach an audit line, the printed log or the structured log; the app secret never printed", !auditText.includes(WORDS) && !auditText.includes("second message") && ![...printed, ...logged].some((l) => l.includes(WORDS) || l.includes(SECRET)), auditText.slice(0, 300));

  // WA10 (breaker M2, M3)
  const long = "L".repeat(5000), nul = "before\u0000after";
  const mixed = { object: "whatsapp_business_account", entry: [
    { id: "1", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { phone_number_id: NUM_A }, messages: [
      { from: PHONE.slice(1), id: wamid(), timestamp: { bad: true }, type: "text", text: { body: "bad time" } },
      { from: PHONE.slice(1), id: wamid(), timestamp: Number(now()), type: "text", text: { body: long } },
      { from: PHONE.slice(1), id: wamid(), timestamp: now(), type: "text", text: { body: nul } }] } }] },
    { id: "2", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { phone_number_id: NUM_B }, messages: [{ from: PHONE.slice(1), id: wamid(), timestamp: now(), type: "text", text: { body: "firm B in the same delivery" } }] } }] }] };
  const mx = await send(mixed);
  ok("FO-11 WA10 pass (breaker M2): a delivery with one item our schema refuses stores every other item, in both firms (a 5000-character text and a numeric time kept)",
    mx.skipped === 1 && mx.messages === 3 && count(`firm_id = '${FB}' and body = 'firm B in the same delivery'`) === 1 && count(`char_length(body) = 5000`) === 1, mx);
  ok("FO-11 WA10 fail (breaker M2): the refused item itself is not stored", count(`body = 'bad time'`) === 0);
  ok("FO-11 WA10 pass (breaker M3): a NUL in a text is dropped, the rest kept (never a 500)", count(`body = 'beforeafter'`) === 1);

  // WA11 (breaker m5): the bytes signed are the bytes checked, never their decoded text.
  const tpl = JSON.stringify(textIn(NUM_A, PHONE, "raw XY bytes")), [pre, post2] = tpl.split("XY");
  const bytesA = Buffer.concat([Buffer.from(pre), Buffer.from([0xff, 0xfe]), Buffer.from(post2)]), bytesB = Buffer.concat([Buffer.from(pre), Buffer.from([0xc0, 0x80]), Buffer.from(post2)]);
  ok("FO-11 WA11 fail (breaker m5): a signature over some bytes never passes for other bytes that decode to the same text", await status(hook.receive(bytesB, signMeta(bytesA, SECRET))) === 400);
  ok("FO-11 WA11 pass (breaker m5): the bytes it was made for pass", await status(hook.receive(bytesA, signMeta(bytesA, SECRET))) === 200);

  // WA12 (breaker m4)
  const multi = "é".repeat(VERIFY.length);
  const mb = await fetch(`${base}/api/hooks/whatsapp?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(multi)}&hub.challenge=42`);
  ok("FO-11 WA12 fail (breaker m4): a multi-byte verify token of our token's length is a 403, never a 500", mb.status === 403, mb.status);

  // WA13 (breaker m6)
  const longId = `wamid.${"A".repeat(174)}`, tooLong = `${longId}B`;
  ok("FO-11 WA13 fail (breaker m6): a message id over 180 characters is skipped", (await send(textIn(NUM_A, PHONE, "too long an id", tooLong))).skipped === 1 && count(`body = 'too long an id'`) === 0);
  const odd = await send(textIn(NUM_A, "+0123", "not a number Meta sends"));
  ok("FO-11 WA13 fail (review N2): a sender that is not an E.164 number is counted as skipped, never as repeated, and not stored", odd.skipped === 1 && odd.repeated === 0 && count(`body = 'not a number Meta sends'`) === 0, odd);
  ok("FO-11 WA8 pass (review I2): each skipped item is logged by part and field only, in the structured log", logged.some((l) => l.includes("whatsapp_event_item_skipped") && l.includes("from")) && !logged.some((l) => l.includes("too long an id") || l.includes("not a number Meta sends")), logged.filter((l) => l.includes("skipped")).slice(0, 3));
  const o4 = outbox(FA, "SENT", longId);
  const dl = await send(statusIn(NUM_A, longId, "delivered")), rl = await send(statusIn(NUM_A, longId, "read"));
  ok("FO-11 WA13 pass (breaker m6): on a 180-character id, read is not taken for a repeat of delivered", dl.statuses.applied === 1 && rl.statuses.applied === 1 && events(o4) === "DELIVERED,OPENED", [dl, rl, events(o4)]);

  // WA14 (breaker M1): an unmatched message (two people share the number) under the claimed erasure of one of them.
  const request = (p: string) => {
    const id = sql(`insert into plat_data_request (id, type, received_on, target_date, firm_id, person_id, requester_name, requester_email, recorded_by)
      values (gen_random_uuid(), 'DELETION', current_date - 10, current_date + 20, '${FA}', '${p}', 'Sample Requester', 'requester.fo11i@example.com', 'staff:seed') returning id`).split("\n")[0];
    if (sql(`select plat_data_request_erasure_approve('${id}', current_date - 3, 'staff:seed')`) !== "APPROVED") throw new Error("approve");
    sql(`update plat_data_request set erasing_since = date_trunc('milliseconds', now()) where id = '${id}'`);
    return id;
  };
  const claimOf = (r: string) => sql(`select to_char(erasing_since at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') from plat_data_request where id = '${r}'`);
  const flags = (r: string) => `select set_config('pf21d.erasing', '${r}', true), set_config('pf21d.claim', '${claimOf(r)}', true);`;
  const asApp = (set: string, q: string) => { try { sql(`begin; set local role xr_app; select set_config('app.firm_id', '${FA}', true); ${set} ${q}; commit`); return "changed"; } catch (e) { return String((e as { stderr?: string }).stderr ?? e).split("\n")[0]; } };
  const [, unmatchedSql] = ERASE_SQL.find(([w]) => w === "unmatched WhatsApp messages")!;
  const stepFor = (p: string) => unmatchedSql.replace(/\$1::uuid/g, `'${FA}'::uuid`).replace(/\$2::uuid/g, `'${p}'::uuid`);
  const rTwo = request(TWO1), rPa = request(PA);
  const shared = `from_e164 = '${PHONE_TWO}' and person_id is null`;
  ok("FO-11 WA14 fail (breaker M1): outside a claimed erasure the eraser's step clears nothing", asApp("", stepFor(TWO1)) === "changed" && count(`${shared} and body = 'Erased.'`) === 0);
  ok("FO-11 WA14 fail (breaker M1): another person's claim (no such number) never opens the unmatched row", /UPDATE refused/.test(asApp(flags(rPa), `update fo_wa_message set body = 'Erased.' where ${shared}`)) && count(`${shared} and body = 'Erased.'`) === 0);
  ok("FO-11 WA14 pass (breaker M1): the claimed erasure of a person with that number clears the unmatched message's words, nothing else", asApp(flags(rTwo), stepFor(TWO1)) === "changed"
    && count(`${shared} and body = 'Erased.'`) === 1 && count(`${shared} and from_e164 = '${PHONE_TWO}'`) === 1, asApp(flags(rTwo), stepFor(TWO1)));
  { const other = asApp(flags(rTwo), `update fo_wa_message set body = 'Erased.', kind = 'image' where ${shared}`); ok("FO-11 WA14 fail (breaker M1): even under that claim, another column cannot change (the column grant or the trigger refuses it)", /UPDATE refused|permission denied for table fo_wa_message/.test(other), other); }
  // Review I2: a matched row's exception, the same refusal set check_pf21d_fo_eraser.ts keeps for FO-14's messages.
  const paSql = `update fo_wa_message set body = 'Erased.' where person_id = '${PA}'`, paBodies = () => sql(`select string_agg(body, '|' order by sent_at) from fo_wa_message where person_id = '${PA}'`), before = paBodies();
  const asOwner = (q: string) => { try { sql(`begin; select set_config('app.firm_id', '${FA}', true); ${flags(rPa)} ${q}; commit`); return "changed"; } catch (e) { return String((e as { stderr?: string }).stderr ?? e).split("\n")[0]; } };
  const matched: Record<string, string> = {
    none: asApp("", paSql), forged: asApp(`select set_config('pf21d.erasing', '${randomUUID()}', true), set_config('pf21d.claim', '${claimOf(rPa)}', true);`, paSql),
    wrongClaim: asApp(`select set_config('pf21d.erasing', '${rPa}', true), set_config('pf21d.claim', '2026-01-01T00:00:00.000Z', true);`, paSql),
    otherPerson: asApp(flags(rTwo), paSql), duringMerge: asApp(`${flags(rPa)} select set_config('fo_dup.merging', 'on', true);`, paSql),
    otherColumn: asApp(flags(rPa), `update fo_wa_message set body = 'Erased.', kind = 'image' where person_id = '${PA}'`),
    otherWords: asApp(flags(rPa), `update fo_wa_message set body = 'Something else' where person_id = '${PA}'`),
    delete: asApp(flags(rPa), `delete from fo_wa_message where person_id = '${PA}'`),
    ownerColumn: asOwner(`update fo_wa_message set body = 'Erased.', kind = 'image' where person_id = '${PA}'`),   // the owner passes the column grant: only the trigger refuses
    ownerPerson: asOwner(`update fo_wa_message set body = 'Erased.', person_id = null where person_id = '${PA}'`),
  };
  ok("FO-11 WA14 fail (review I2): a matched message refuses the eraser's update without a claim, with a forged request, a wrong claim time, another person's claim, during a merge, another column (as the app and as the owner), other words, and a delete; nothing changed",
    Object.values(matched).every((r) => r !== "changed") && paBodies() === before, matched);
  ok("FO-11 WA14 pass (review I2): with the person's own claim, their matched messages' words alone become \"Erased.\" (rolled back here)",
    asApp(flags(rPa), `${paSql}; rollback; begin`) === "changed" && paBodies() === before);

  // WA9
  ok("FO-11 WA9 fail: an update, a delete and a truncate are refused (insert-only)", refusedBySql(`update fo_wa_message set body = 'changed'`, /UPDATE refused/) && refusedBySql(`delete from fo_wa_message`, /DELETE refused/) && refusedBySql(`truncate fo_wa_message`, /TRUNCATE refused/));
  ok("FO-11 WA9 fail: a row naming another firm's person is refused", refusedBySql(`insert into fo_wa_message (firm_id, person_id, wamid, phone_number_id, from_e164, kind, body, sent_at) values ('${FA}', '${PB}', 'wamid.x', '1', '${PHONE}', 'text', 'x', now())`, /not one of the firm's people/));
  ok("FO-11 WA9 pass: every message is still there", count() === 11, count());

  // WA15 (Lead 56, Q2 on #5715): STOP is ConsentPort's own withdrawal (WHATSAPP, SERVICE), the one L-11a's contact panel
  // and its staff opt-out use, so the panel reads the person as opted out; no consent table of the webhook's own.
  const contacts = new WhatsAppContacts({ db: db as never, consent });
  const ctxOf = (firmId: string, firmKey: string) => ({ staffId: randomUUID(), firmId, firmKey, roles: [], keys: ["agent/client:show", "agent/prospect:edit"], duties: [], authTime: 0, via: "local" as const });
  type Panel = { optIn: unknown; stopped: { via: string } | null; offReason: { code: string } | null };
  const panelOf = (firmId: string, firmKey: string, id: string) => withFirm(firmId, () => (contacts as unknown as { contactOf(c: unknown, p: string): Promise<Panel> }).contactOf(ctxOf(firmId, firmKey), id));
  const pa = await panelOf(FA, "sample-firm", PA);
  ok("FO-11 WA15 pass (Lead 56 Q2): after STOP, L-11a's WhatsApp contact panel shows the person opted out by STOP (no live opt-in)", pa.optIn === null && pa.stopped?.via === "STOP", pa);
  const pb = await panelOf(FB, "sample-solo", PB);
  ok("FO-11 WA15 fail: firm B's person with the same phone, who sent no STOP, is not shown as stopped", pb.stopped === null, pb);
  ok("FO-11 WA15 pass (Lead 56 Q2): STOP's rows are ConsentPort's own (msg_consent_withdrawal, the SERVICE row the panel and a staff opt-out share); no consent table but the platform's exists",
    Number(sql(`select count(*) from msg_consent_withdrawal where firm_id = '${FA}' and subject_id = '${PA}' and channel = 'WHATSAPP' and purpose = 'SERVICE' and via = 'STOP'`)) === 1
    // Nit 1 of 166b0ac11: read from the catalog after every migration, not from one migration's text.
    && sql(`select relname from pg_class where relkind in ('r', 'p') and relnamespace = 'public'::regnamespace and relname ~ 'consent|opt_?out|optout|suppress'`).split("\n").sort().join(",") === "msg_consent,msg_consent_withdrawal,msg_consent_wording,msg_suppression");

  // WA16 (Lead 56, Q1 on #5715): the server finds the firm by the payload's phone_number_id in L-11a's fo_whatsapp_account
  // (unique), through the definer fo_whatsapp_number_firm, as the app role (PF-12's wall on the account table).
  sql(`set session_replication_role = replica; insert into fo_whatsapp_account (firm_id, waba_id, phone_number_id, display_phone, credential, connected_by) values ('${FA}', '100000000001', '${NUM_A}', '+1 416 555 0100', 'fake1.v1.sample', '${randomUUID()}')`);
  const lookup = accountConnections(db as never);
  ok("FO-11 WA16 pass (Lead 56 Q1): the server's lookup finds a connected number's firm in fo_whatsapp_account, as the app role", await lookup.firmOfPhoneNumber(NUM_A) === FA);
  ok("FO-11 WA16 fail: a number no firm has connected → no firm", await lookup.firmOfPhoneNumber(NUM_X) === null && await lookup.firmOfPhoneNumber(NUM_B) === null);
  // Nit 2 of 166b0ac11: the definer is PF-12b's door, checked in the catalog (as fo_whatsapp_number_taken's pattern).
  const door = sql(`select pg_get_userbyid(p.proowner) || '|' || p.prosecdef || '|' || coalesce(array_to_string(p.proconfig, ';'), '') || '|' || p.provolatile::text
    || '|' || has_function_privilege('xr_app', p.oid, 'EXECUTE') || '|' || has_function_privilege('xr_staff_bypass', p.oid, 'EXECUTE')
    || '|' || coalesce((select bool_or(a.grantee = 0) from aclexplode(p.proacl) a), true)
    from pg_proc p where p.proname = 'fo_whatsapp_number_firm' and p.pronamespace = 'public'::regnamespace`);
  ok("FO-11 WA16 pass (Nit 2): fo_whatsapp_number_firm is owned by xr_wall_reader, SECURITY DEFINER, search_path pinned, STABLE; EXECUTE for xr_app and xr_staff_bypass, not PUBLIC (a NULL ACL, Postgres's default, counts as PUBLIC)",
    door === "xr_wall_reader|true|search_path=pg_catalog, public, pg_temp|s|true|true|false", door);
  ok("FO-11 WA16 fail (Nit 2): the migration's own CREATE grant to xr_wall_reader on public is revoked again (no such entry in the schema's ACL)",
    sql(`select count(*) from pg_namespace n, aclexplode(n.nspacl) a where n.nspname = 'public' and a.grantee = 'xr_wall_reader'::regrole and a.privilege_type = 'CREATE'`) === "0");
  ok("FO-11 WA16 fail: the app role reads no account row directly (the wall holds; only the lookup's firm id comes out)", await db.foWhatsAppAccount.count().catch(() => -1) === 0);
  const real = new WhatsAppHook(db as never, { ...ports, connections: lookup });
  const before16 = count(), logs16 = logged.length;
  const nowhere = JSON.stringify(textIn(NUM_X, PHONE, "hello from nowhere"));
  const unk16 = await real.receive(Buffer.from(nowhere), signMeta(nowhere, SECRET)).catch((e) => e);
  ok("FO-11 WA16 fail: an unknown number is answered (200) with nothing stored and one log line", (unk16 as { unmatchedNumbers?: number }).unmatchedNumbers === 1 && count() === before16
    && logged.slice(logs16).filter((l) => l.includes("whatsapp_event_unmatched_number")).length === 1, unk16);
  const known = JSON.stringify(textIn(NUM_A, PHONE, "hello through the account"));
  const k = await real.receive(Buffer.from(known), signMeta(known, SECRET));
  ok("FO-11 WA16 pass: a message to the connected number lands on firm A's person through the real lookup", k.messages === 1 && count(`firm_id = '${FA}' and person_id = '${PA}' and body = 'hello through the account'`) === 1, k);

  ok("FO-11 pass: the feature registers the webhook and the read routes beside L-11a's", (["WhatsAppHookController", "WhatsAppMessagesController"]).every((n) => (feature.controllers as { name: string }[]).some((c) => c.name === n))
    && feature.providers.some((p) => p === WhatsAppMessages) && feature.providers.some((p) => (p as { provide?: unknown }).provide === WhatsAppHook));
} catch (e) {
  ok("FO-11: the test ran to its end", false, e instanceof Error ? `${e.name}: ${String((e as { stderr?: unknown }).stderr ?? "").slice(0, 300)} ${e.message.slice(0, 200)} ${e.stack?.split("\n").slice(1, 4).join(" ")}` : String(e));
} finally {
  for (const a of apps) await a.close().catch(() => {});
  await db.$disconnect().catch(() => {});
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for tools/prune-test-dbs.sh */ }
}
console.log(`\nFO-11 inbound: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
