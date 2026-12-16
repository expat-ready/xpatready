// FO-11 (P-574 (4); FO-11u concept §6, approved on #5718; Founder desk 3 from Lead 50): the four routes L-11a PR 2 carries
// for the screens: the firm's WhatsApp opt-in wording (read, publish), a person's WhatsApp contact read, staff opt-in and
// staff opt-out, all through ConsentPort. Named cases, each with a passing and a failing half:
//   W  the wording: Owner and Admin only; version n+1, write-once, older kept; a stale publish 409; refusals on the field
//   K  the contact read: the person as the leads code sees one (else 404); BR-6's reasons in order, from the send gate
//   I  staff opt-in: the current wording only, a number, not stopped; once; with its evidence; the gate then allows
//   O  staff opt-out: a withdrawal by staff, the gate then refuses; a later opt-in allowed
//   S  a STOP: the number suppressed (as L-11i writes it) wins; a new number shows "an earlier number"
// One scratch database (every migration, the Sample firms and FO-1a's seed), a Nest app of the WhatsApp feature's own
// classes beside PF-4's guard and the local sign-in stand-in. No network, no model call (US$0). Dropped at the end.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo11_contact.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo11c_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const psql = (args: string[]) => execFileSync(join(BIN, "psql"), [URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string) => psql(["-Atc", q]);

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
process.env.DATABASE_URL = URL;
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED"]) delete process.env[k];

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { seedSampleFirmsFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { EVERYONE_SEES_ALL, writeSetting } = await import("../api/src/platform/settings.ts");
const { platformAuditWorkspaceId } = await import("../api/src/platform/audit/audit-event.ts");
const { consentStore } = await import("../api/src/platform/messages/consent/index.ts");
const { fakeSecretBox } = await import("../ports/secret-box.ts");
const whatsapp = (await import("../api/src/features/front-office-whatsapp.ts")).default;

const apps: { close(): Promise<void> }[] = [];
try {
  for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) psql(["-f", join(MIG, d, "migration.sql")]);
  const db = new Db();
  await seedSampleFirms(db);
  await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key='sample-firm'`), B = sql(`select id from platform_firm where key='sample-solo'`);
  const sid = (actor: string) => sql(`select id from platform_staff where actor_id='${actor}'`);
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: false, by: "seed:fo11c", workspaceId: await platformAuditWorkspaceId(db as never) });
  const local = new LocalIdentity("fo11c-check-signing-key-0123456789abcdef", () => Date.now());
  const token = (staffId: string) => local.issue(staffId, { authTimeMs: Date.now() - 60_000, secondStep: true });
  const staff = async (firmId: string, name: string, role: string | null) => {
    const s = await db.platformStaff.create({ data: { firmId, email: `${name}@fo11c.example.com`, displayName: `Sample ${name}`, actorId: `fo11c-${name}`, status: "ACTIVE" } });
    if (role) await db.platformRoleGrant.create({ data: { firmId, staffId: s.id, role: role as never, grantedBy: "seed:fo11c" } });
    return { id: s.id, token: token(s.id) };
  };
  // user-R: Owner + Case Manager; user-O: Case Officer (no manage key); a Read-only member; one with no role; firm B's Owner.
  const R = { id: sid("user-R"), token: token(sid("user-R")) }, O = { id: sid("user-O"), token: token(sid("user-O")) }, S = { id: sid("user-S"), token: token(sid("user-S")) };
  const RO = await staff(A, "read-only", "READ_ONLY"), NK = await staff(A, "no-role", null);
  const rName = sql(`select display_name from platform_staff where id='${R.id}'`);

  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: { now: () => Date.now() } }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard }, ...whatsapp.providers];
  @Module({ controllers: whatsapp.controllers as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const BASE = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}/api/front-office`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type Res = { status: number; body: any };
  const call = async (method: string, path: string, tok: string, body?: unknown): Promise<Res> => {
    const r = await fetch(`${BASE}/${path}`, { method, headers: { authorization: `Bearer ${tok}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
    const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
    return { status: r.status, body: b };
  };

  let n = 1;
  const u = () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  const person = (owner: string | null, given: string, phone: string | null, firm = A) => {
    const id = u();
    sql(`insert into fo_person (id, firm_id, given_names, family_name, email, phone, created_by, updated_at) values ('${id}', '${firm}', '${given}', 'Sample', '${given.toLowerCase().replace(/ /g, ".")}@example.com', ${phone ? `'${phone}'` : "null"}, 'test', now());
      insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, created_by, updated_at) values ('${u()}', '${firm}', '${id}', 'MANUAL', 'WEBSITE', ${owner ? `'${owner}'` : "null"}, 'test', now())`);
    return id;
  };
  const PHONE = "+14165550142";
  const PR = person(R.id, "Client A", PHONE), PO = person(O.id, "Client B", "+14165550143"), PN = person(R.id, "Client N", null), PB = person(S.id, "Client C", "+14165550144", B);
  const contact = (p: string, who = R) => call("GET", `people/${p}/whatsapp/contact`, who.token);
  const gate = (p: string, phone = PHONE) => consentStore.allows(db as never, { firmId: A, subject: { kind: "FO_PERSON", id: p }, channel: "WHATSAPP", address: phone, class: "SERVICE" });
  const audits = (action: string) => Number(sql(`select count(*) from audit_event where action = '${action}'`));
  ok("FO-11 setup: the person's phone is read into phone_e164 by the database", sql(`select phone_e164 from fo_person where id='${PR}'`) === PHONE);

  // ---------------------------------------------------------------------------------------------------- K: before
  const k0 = await contact(PR);
  ok("FO-11 K pass: the contact answers the number in display form; not connected is the first reason (BR-6)", k0.status === 200 && k0.body.numberDisplay === "+1 416 555 0142" && k0.body.offReason?.code === "NOT_CONNECTED" && k0.body.optIn === null, k0);
  await db.foWhatsAppAccount.create({ data: { firmId: A, wabaId: "100000000000001", phoneNumberId: "200000000000001", displayPhone: "+1 416-555-0199", credential: fakeSecretBox().seal({ firmId: A, purpose: "whatsapp" } as never, "x"), connectedBy: R.id } });
  const k1 = await contact(PR), kn = await contact(PN);
  ok("FO-11 K pass: connected, no wording yet → NO_WORDING; no Record button without a wording", k1.body.offReason?.code === "NO_WORDING" && k1.body.wording === null && k1.body.canRecord === false, k1.body);
  ok("FO-11 K fail: a person with no number → NO_NUMBER before the wording (BR-6 order), no Record button", kn.body.offReason?.code === "NO_NUMBER" && kn.body.numberDisplay === null && kn.body.canRecord === false, kn.body);
  ok("FO-11 K fail: a Case Officer cannot read another officer's person (the leads' own-versus-all rule) → 404", (await contact(PR, O)).status === 404 && (await contact(PO, O)).status === 200);
  ok("FO-11 K fail: another firm's person, an unknown id or a path that is not a uuid → the one 404", (await contact(PB)).status === 404 && (await contact(u())).status === 404 && (await call("GET", "people/not-a-uuid/whatsapp/contact", R.token)).status === 404);
  ok("FO-11 K fail: without agent/client:show → 403; an unknown query field → 422", (await contact(PR, NK)).status === 403 && (await call("GET", `people/${PR}/whatsapp/contact?x=1`, R.token)).status === 422);

  // ---------------------------------------------------------------------------------------------------- W: the wording
  const w0 = await call("GET", "whatsapp/opt-in-wording", R.token);
  ok("FO-11 W pass: the Owner reads the wording panel (none yet)", w0.status === 200 && w0.body.byLocale.en.current === null && w0.body.byLocale.en.older.length === 0, w0);
  ok("FO-11 W fail: a Case Officer (no agent/integration-whatsapp:manage) cannot read or publish → 403", (await call("GET", "whatsapp/opt-in-wording", O.token)).status === 403 && (await call("POST", "whatsapp/opt-in-wording", O.token, { locale: "en", text: "x", baseVersion: null })).status === 403);
  const TEXT1 = "I agree that Sample Firm may send me appointment and file reminders by WhatsApp. Reply STOP to stop (Sample).";
  const w1 = await call("POST", "whatsapp/opt-in-wording", R.token, { locale: "en", text: TEXT1, baseVersion: null });
  ok("FO-11 W pass: publish makes version 1, named by its publisher (a name, never an id)", w1.status === 200 && w1.body.byLocale.en.current?.version === 1 && w1.body.byLocale.en.current.publishedBy === rName && w1.body.byLocale.en.current.text === TEXT1, w1.body);
  const stale = await call("POST", "whatsapp/opt-in-wording", R.token, { locale: "en", text: "Another (Sample).", baseVersion: null });
  ok("FO-11 W fail: a publish naming a version that is no longer the latest → 409 STALE_VERSION, nothing published", stale.status === 409 && stale.body.code === "STALE_VERSION" && /Version 1 was published meanwhile/.test(stale.body.detail ?? "") && sql(`select count(*) from msg_consent_wording where firm_id='${A}' and channel='WHATSAPP'`) === "1", stale.body);
  const TEXT2 = TEXT1.replace("reminders", "reminders and messages");
  const w2 = await call("POST", "whatsapp/opt-in-wording", R.token, { locale: "en", text: TEXT2, baseVersion: 1 });
  ok("FO-11 W pass: version 2 published; version 1 kept, read-only and unchanged (write-once)", w2.body.byLocale.en.current?.version === 2 && w2.body.byLocale.en.older.length === 1 && w2.body.byLocale.en.older[0].text === TEXT1 && audits("consent.wording.published") >= 2, w2.body);
  const bad = await Promise.all([{ locale: "en", text: "   \u200b ", baseVersion: 2 }, { locale: "en", text: "\u3164", baseVersion: 2 }, { locale: "en", text: "ok\u0000", baseVersion: 2 }, { locale: "en", text: "\u115f\u1160", baseVersion: 2 }, { locale: "fr", text: "Oui (Sample).", baseVersion: 2 }, { locale: "en", text: "x".repeat(4001), baseVersion: 2 }, { locale: "en", text: "ok", baseVersion: 2, by: "x" }, { locale: "en", text: "ok", baseVersion: 0 }].map((b) => call("POST", "whatsapp/opt-in-wording", R.token, b)));
  ok("FO-11 W fail (review I1): a blank wording (spaces, Hangul fillers, a NUL), another language, over 4,000 characters, an unknown field or version 0 → 422 on the field, never a 500, nothing published",
    bad.every((x) => x.status === 422) && [0, 1, 2, 3].every((i) => bad[i].body.fields?.text) && bad[4].body.fields?.locale && bad[5].body.fields?.text && sql(`select count(*) from msg_consent_wording where firm_id='${A}' and channel='WHATSAPP'`) === "2", bad.map((x) => [x.status, x.body.fields]));

  // ------------------------------------------------------------------------------------------------- I: staff opt-in
  const PRO = person(RO.id, "Client E", "+14165550145");   // a person Read-only sees (their own lead)
  const k2 = await contact(PR), kr = await contact(PRO, RO);
  const W1 = w2.body.byLocale.en.older[0].id, W2 = w2.body.byLocale.en.current.id;
  ok("FO-11 K pass: with the wording, the person has no opt-in yet → NO_OPT_IN; the current wording for the dialog; Record offered", k2.body.offReason?.code === "NO_OPT_IN" && k2.body.wording?.id === W2 && k2.body.wording.version === 2 && k2.body.canRecord === true && k2.body.canStop === false, k2.body);
  ok("FO-11 K fail: Read-only sees the state line without buttons (no agent/prospect:edit)", kr.status === 200 && kr.body.offReason?.code === "NO_OPT_IN" && kr.body.canRecord === false && kr.body.canStop === false, kr.body);
  const old = await call("POST", `people/${PR}/whatsapp/contact/opt-in`, R.token, { wordingId: W1, how: "CALL" });
  ok("FO-11 I fail: an opt-in naming an older wording → 409 WORDING_CHANGED, nothing recorded", old.status === 409 && old.body.code === "WORDING_CHANGED" && sql(`select count(*) from msg_consent where subject_id='${PR}'`) === "0", old.body);
  const in1 = await call("POST", `people/${PR}/whatsapp/contact/opt-in`, R.token, { wordingId: W2, how: "CALL" });
  ok("FO-11 I pass: opt-in recorded with its evidence: version 2, on a call, by the staff member; WhatsApp now usable",
    in1.status === 200 && in1.body.offReason === null && in1.body.optIn?.version === 2 && in1.body.optIn.how === "CALL" && in1.body.optIn.howWords === "on a call" && in1.body.optIn.by === rName && in1.body.canStop === true && in1.body.canRecord === false, in1.body);
  ok("FO-11 I pass: through ConsentPort: FO_PERSON, WHATSAPP, SERVICE, STAFF_RECORDED, the wording and locale, recorded by staff; one audit line; the send gate allows",
    sql(`select subject_kind||'|'||channel||'|'||purpose||'|'||source||'|'||wording_id||'|'||locale||'|'||recorded_kind||'|'||recorded_by||'|'||source_ref from msg_consent where subject_id='${PR}'`) === `FO_PERSON|WHATSAPP|SERVICE|STAFF_RECORDED|${W2}|en|USER|staff:${R.id}|how:CALL` && audits("consent.recorded") >= 1 && (await gate(PR)).allowed === true);
  const again = await call("POST", `people/${PR}/whatsapp/contact/opt-in`, R.token, { wordingId: W2, how: "IN_PERSON" });
  ok("FO-11 I fail: a second opt-in while one is live writes nothing (a double click)", again.status === 200 && sql(`select count(*) from msg_consent where subject_id='${PR}'`) === "1" && again.body.optIn.how === "CALL");
  const inBad = await Promise.all([call("POST", `people/${PR}/whatsapp/contact/opt-in`, RO.token, { wordingId: W2, how: "CALL" }), call("POST", `people/${PO}/whatsapp/contact/opt-in`, R.token, { wordingId: W2, how: "BY_PIGEON" }), call("POST", `people/${PO}/whatsapp/contact/opt-in`, R.token, { wordingId: W2, how: "CALL", agreedAt: "2020-01-01" }), call("POST", `people/${PN}/whatsapp/contact/opt-in`, R.token, { wordingId: W2, how: "CALL" }), call("POST", `people/${PO}/whatsapp/contact/opt-in`, O.token, { wordingId: "x", how: "CALL" })]);
  ok("FO-11 I fail: Read-only → 403; an unknown way of agreeing, an unknown field or a bad wording id → 422; no number → 409 NO_NUMBER; nothing recorded",
    inBad[0].status === 403 && inBad[1].status === 422 && inBad[1].body.fields?.how && inBad[2].status === 422 && inBad[3].status === 409 && inBad[3].body.code === "NO_NUMBER" && inBad[4].status === 422 && sql(`select count(*) from msg_consent where subject_id in ('${PO}', '${PN}')`) === "0", inBad.map((x) => [x.status, x.body.code ?? x.body.fields]));
  ok("FO-11 I fail: an opt-in for another officer's person → 404, nothing recorded", (await call("POST", `people/${PR}/whatsapp/contact/opt-in`, O.token, { wordingId: W2, how: "CALL" })).status === 404);

  // ------------------------------------------------------------------------------------------------ O: staff opt-out
  const out1 = await call("POST", `people/${PR}/whatsapp/contact/opt-out`, R.token, {});
  ok("FO-11 O pass: Stop WhatsApp: a withdrawal by staff; the reason reads 'stopped by staff' with its date; Record offered again",
    out1.status === 200 && out1.body.offReason?.code === "STOPPED_BY_STAFF" && /^Stopped by staff on \d{1,2} [A-Z][a-z]{2} \d{4}\.$/.test(out1.body.offReason.words) && out1.body.stopped?.via === "STAFF" && out1.body.canRecord === true && out1.body.canStop === false, out1.body);
  const g1 = await gate(PR);
  ok("FO-11 O fail: after the stop the send gate refuses (WITHDRAWN), through ConsentPort's withdrawal row", g1.allowed === false && g1.reason === "WITHDRAWN" && sql(`select via||'|'||withdrawn_by from msg_consent_withdrawal where subject_id='${PR}'`) === `STAFF|staff:${R.id}`, g1);
  const outAgain = await Promise.all([0, 1, 2].map(() => call("POST", `people/${PR}/whatsapp/contact/opt-out`, R.token, {})));
  ok("FO-11 O fail (break m3): Stop again (three at once) while already stopped by staff writes nothing more", outAgain.every((x) => x.status === 200 && x.body.offReason?.code === "STOPPED_BY_STAFF") && sql(`select count(*) from msg_consent_withdrawal where subject_id='${PR}'`) === "1", outAgain.map((x) => x.status));
  ok("FO-11 O fail: Read-only cannot stop (403); an unknown field → 422", (await call("POST", `people/${PR}/whatsapp/contact/opt-out`, RO.token, {})).status === 403 && (await call("POST", `people/${PR}/whatsapp/contact/opt-out`, R.token, { reason: "x" })).status === 422);
  await new Promise((r) => setTimeout(r, 5));
  const in2 = await call("POST", `people/${PR}/whatsapp/contact/opt-in`, R.token, { wordingId: W2, how: "IN_WRITING" });
  ok("FO-11 O pass: a later staff opt-in is allowed (BR-8) and the gate allows again", in2.status === 200 && in2.body.offReason === null && in2.body.optIn?.how === "IN_WRITING" && (await gate(PR)).allowed === true, in2.body);

  // ----------------------------------------------------------------------------------------------------- S: a STOP
  // As L-11i writes a STOP reply: the number suppressed and the opt-in withdrawn via STOP.
  await db.$transaction(async (tx) => {
    await consentStore.suppress(tx as never, { firmId: A, channel: "WHATSAPP", address: PHONE, reason: "STOP", by: "system:fo11c-stop" });
    await consentStore.withdraw(tx as never, { firmId: A, subject: { kind: "FO_PERSON", id: PR }, channel: "WHATSAPP", purpose: "SERVICE", via: "STOP", by: "system:fo11c-stop" });
  });
  const s1 = await contact(PR);
  ok("FO-11 S pass: after a STOP reply the number is stopped: 'replied STOP on <date>', no Record button", s1.body.offReason?.code === "NUMBER_STOPPED" && /replied STOP on .+ WhatsApp cannot be restarted here\./.test(s1.body.offReason.words) && s1.body.canRecord === false && s1.body.canStop === false, s1.body);
  const s2 = await call("POST", `people/${PR}/whatsapp/contact/opt-in`, R.token, { wordingId: W2, how: "CALL" });
  ok("FO-11 S fail: no staff opt-in on a stopped number → 409 NUMBER_STOPPED, nothing recorded", s2.status === 409 && s2.body.code === "NUMBER_STOPPED" && (await gate(PR)).allowed === false, s2.body);
  const shared = person(R.id, "Client D", PHONE);
  ok("FO-11 S fail: another person sharing the stopped number shows it too (the number's suppression)", (await contact(shared)).body.offReason?.code === "NUMBER_STOPPED");
  sql(`update fo_person set phone = '+14165550199' where id = '${PR}'`);
  const s3 = await contact(PR);
  ok("FO-11 S pass: once the phone is changed to a new number, the reason reads 'from an earlier number' and Record is offered", s3.body.offReason?.code === "OPTED_OUT_EARLIER_NUMBER" && /from an earlier number/.test(s3.body.offReason.words) && s3.body.canRecord === true && s3.body.numberDisplay === "+1 416 555 0199", s3.body);

  // -------------------------------------------------------------------------------------------- K: needs reconnecting
  sql(`update fo_whatsapp_account set status = 'FAILED' where firm_id = '${A}'`);
  ok("FO-11 K fail: an account Meta refused → NEEDS_RECONNECTING first", (await contact(PO, O)).body.offReason?.code === "NEEDS_RECONNECTING");
  const trimmed = await call("POST", "whatsapp/opt-in-wording", R.token, { locale: "en", text: ` ${"a".repeat(4000)} `, baseVersion: Number((await call("GET", "whatsapp/opt-in-wording", R.token)).body.byLocale.en.current.version) });
  ok("FO-11 W pass (break m1): spaces around a 4,000-character wording are trimmed, as the port stores it", trimmed.status === 200 && trimmed.body.byLocale.en.current.text.length === 4000, trimmed.status);
  // Review nit 2: the two races the code claims, proved. Four publishes naming the same version: one wins.
  const race = await Promise.all([0, 1, 2, 3].map((i) => call("POST", "whatsapp/opt-in-wording", R.token, { locale: "en", text: `Race ${i} (Sample).`, baseVersion: 3 })));
  ok("FO-11 W fail: four publishes at once naming version 3 → one 200, three 409 STALE_VERSION, one new version", race.filter((x) => x.status === 200).length === 1 && race.filter((x) => x.status === 409 && x.body.code === "STALE_VERSION").length === 3 && sql(`select count(*) from msg_consent_wording where firm_id='${A}' and channel='WHATSAPP'`) === "4", race.map((x) => x.status));
  const fresh = person(O.id, "Client F", "+14165550146"), W3 = (await call("GET", "whatsapp/opt-in-wording", R.token)).body.byLocale.en.current.id;
  const five = await Promise.all([0, 1, 2, 3, 4].map(() => call("POST", `people/${fresh}/whatsapp/contact/opt-in`, O.token, { wordingId: W3, how: "CALL" })));
  ok("FO-11 I fail: five opt-ins at once → all answered, one consent recorded (the person's lock)", five.every((x) => x.status === 200) && sql(`select count(*) from msg_consent where subject_id='${fresh}'`) === "1", five.map((x) => x.status));
  await db.$disconnect();
} finally {
  for (const a of apps) await a.close();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
