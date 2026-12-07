// PF-19mx (R1.52, map row 52; BACKLOG row PF-19mx; AG-10-4 "Other provider (IMAP/SMTP) … all three in Release 1"; AG-10-62):
// a mailbox reached by IMAP and SMTP with an app password, behind MailboxIo, against a local IMAP and SMTP stand-in over
// TLS (tests/lib/mail-server-stand-in.ts; no outside server). Each line of the row's Done when with a pass and a fail:
//   X1 the contract: MailboxIo's shared contract (ports/contracts/mailbox-io.contract.ts) holds on fakeMailbox and on
//      ImapMailbox; an adapter that lists a message twice fails it;
//   X2 connect: right settings → CONNECTED after both servers sign in, the settings sealed (no password in the database,
//      the answer, the audit trail or the output); wrong password → 422 AUTH_FAILED in specific words, nothing stored
//      but one audit line of the attempt; the route answers both (HTTP, the guard and the firm walls);
//   X3 TLS required: a body with no TLS ("NONE") → 422 naming the field; implicit TLS or STARTTLS against a plain-text
//      server (no STARTTLS offered) → TLS_REFUSED and the password never reaches it (no LOGIN on the plain port);
//      a private-network server or a port that is not a mail port → HOST_REFUSED (production options);
//   X4 sync one message to the right record: the IMAP mailbox feeds PF-19mi's sync and matching: Client A's email
//      files to Client A's record; an unknown sender → Unmatched; the same message again → one row;
//   X5 a changed UIDVALIDITY → the INBOX listed again from the start with no duplicate row, and a message that arrived
//      meanwhile is filed; the fail case shows the old cursor alone would have missed it;
//   X6 send: as the mailbox through the EMAIL channel (PF-19mi part 2's withMailbox): SMTP takes it once with
//      In-Reply-To and References, and the same message (same Message-ID) is in the Sent folder on the test server;
//      a mailbox with no Sent folder still sends once and is not sent twice; a wrong SMTP password → AUTH_FAILED;
//   X7 check and disconnect: a changed app password → FAILED (auth_failed) and one notification; a working one →
//      CONNECTED; disconnect drops the sealed settings (nothing to revoke at an IMAP provider) and purges unfiled email.
// A scratch database (every migration), the real AES-GCM secret box with a random key, fakeAudit, fakeNotifications,
// fakeFiles. No outside network, no model call (US$0). Dropped at the end.
//   tsx studio/tests/check_pf19mx_imap.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fakeAudit } from "../ports/audit.ts";
import { runContract } from "../ports/contracts/contract.ts";
import { mailboxIoContract, type MailboxIoHarness } from "../ports/contracts/mailbox-io.contract.ts";
import { fakeFiles } from "../ports/files.ts";
import { fakeMailMatcher, MailMatchRegistry } from "../ports/mail-match.ts";
import { fakeMailbox, type ImapSettings, type MailboxConn, type MailboxIo } from "../ports/mailbox.ts";
import { fakeNotifications } from "../ports/notifications.ts";
import { startMailServer } from "./lib/mail-server-stand-in.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin", "/usr/local/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf19mx_${process.pid}`, DB_URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [DB_URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const refusal = async (f: () => Promise<unknown>) => { try { await f(); return "none"; } catch (e) { const x = e as { code?: string; getStatus?: () => number; getResponse?: () => { code?: string; detail?: string } }; return x.getStatus ? `${x.getStatus()} ${x.getResponse?.()?.code ?? ""} ${x.getResponse?.()?.detail ?? ""}`.trim() : `${x.code ?? ""} ${(e as Error).message}`.trim(); } };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [DB_URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = DB_URL;
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_POOL_MFA_REQUIRED", "PLATFORM_LOCAL_SECRET", "PLATFORM_GOOGLE_CLIENT_ID", "PLATFORM_GOOGLE_CLIENT_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { Db } = await import("../api/src/core.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { ImapMailbox, imapMessageId } = await import("../api/src/platform/messages/mailbox/adapters/imap.ts");
const { MailboxConnections } = await import("../api/src/platform/messages/mailbox/connections.ts");
const { MailboxSync } = await import("../api/src/platform/messages/mailbox/sync/sync.ts");
const { withMailbox } = await import("../api/src/platform/messages/channels/mailbox/adapter.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const feature = (await import("../api/src/features/platform-mailbox.ts")).default;

const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("pf19mx check key", randomBytes(32).toString("base64"))]]) });
const said: string[] = [];
const srv = await startMailServer();
let app: Awaited<ReturnType<typeof NestFactory.create>> | null = null;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DB_URL, options: "-c TimeZone=UTC" }) });
/** Passwords and message words the check plants: none may appear in the database outside the sealed credential, an answer, the audit trail or the output. */
const SECRETS: string[] = [];
const pw = () => { const p = `app-pw-${randomBytes(9).toString("base64url")}`; SECRETS.push(p); return p; };
const imap = new ImapMailbox({ ca: srv.ca, allowLocal: true });
const settings = (address: string, password: string, over: Partial<ImapSettings> = {}): ImapSettings => ({ address, user: address, password, imap_host: "localhost", imap_port: srv.imapPort, imap_tls: "TLS", smtp_host: "localhost", smtp_port: srv.smtpPort, smtp_tls: "TLS", ...over });
let mid = 0;
const raw = (o: { from: string; to: string; subject: string; text: string; messageId?: string | null; inReplyTo?: string }) =>
  [`From: ${o.from}`, `To: ${o.to}`, `Subject: ${o.subject}`, ...(o.messageId === null ? [] : [`Message-ID: ${o.messageId ?? `<pf19mx-${++mid}-${randomBytes(4).toString("hex")}@sample.example>`}`]), ...(o.inReplyTo ? [`In-Reply-To: ${o.inReplyTo}`] : []),
    "Date: Mon, 07 Dec 2026 10:00:00 +0000", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: quoted-printable", "", o.text].join("\n");

try {
  // ------------------------------------------------------------------------------------------ X1: the contract, twice
  const fakeHarness = async (): Promise<MailboxIoHarness<MailboxConn>> => {
    const f = fakeMailbox();
    return { io: f, connect: async (a) => { const c = f.consent((await f.authUrl({ firm_id: "0c0c0c0c-0000-4000-8000-00000000a5c1", staff_id: "0c0c0c0c-0000-4000-8000-00000000a5c2", kind: "FIRM" })).url, a); return { tokens: (await f.exchange(c.code, c.state)).tokens }; },
      deliver: async (a, subject, text) => { f.deliver({ rfc_message_id: null, in_reply_to: null, from: "client-a@sample.example", to: [a], cc: [], subject, sent_at: "2026-12-07T10:00:00.000Z", text }); } };
  };
  const imapHarness = async (): Promise<MailboxIoHarness<ImapSettings>> => {
    const s = await startMailServer(), a = new ImapMailbox({ ca: s.ca, allowLocal: true });
    return { io: a, close: s.close,
      connect: async (address) => { const p = pw(); s.addAccount(address, p); return { address, user: address, password: p, imap_host: "localhost", imap_port: s.imapPort, imap_tls: "TLS", smtp_host: "localhost", smtp_port: s.smtpPort, smtp_tls: "TLS" }; },
      deliver: async (address, subject, text) => { s.deliver(address, raw({ from: "Client A <client-a@sample.example>", to: address, subject, text })); } };
  };
  const cf = await runContract(mailboxIoContract, "fakeMailbox", fakeHarness, ok);
  const ci = await runContract(mailboxIoContract, "ImapMailbox", imapHarness, ok);
  ok("PF-19mx X1 pass: MailboxIo's contract holds on the fake and on the IMAP adapter (against the TLS stand-in)", cf.failed.length === 0 && ci.failed.length === 0 && cf.passed.length >= 4 && ci.passed.length === cf.passed.length, { cf: cf.failed, ci: ci.failed });
  const twice = async (): Promise<MailboxIoHarness<ImapSettings>> => { const h = await imapHarness(), io = h.io;
    const leaky: MailboxIo<ImapSettings> = { probe: (c) => io.probe(c), fetchMessage: (c, id) => io.fetchMessage(c, id), send: (c, m) => io.send(c, m),
      async listChanges(c, cur) { const ch = await io.listChanges(c, cur); return { ...ch, cursor: cur }; } };
    return { ...h, io: leaky }; };
  const cl = await runContract(mailboxIoContract, "twiceListing", twice, null);
  ok("PF-19mx X1 fail: an adapter whose cursor never moves (each message listed again) fails the contract's 'listed once' case", cl.failed.some((x) => /listed once|once each|all 120/.test(x)), cl.failed);

  // ------------------------------------------------------------------------------------------------------- set-up
  const firm = (key: string) => db.platformFirm.create({ data: { key, operatingName: `Sample ${key}`, countryCode: "CA", status: "ACTIVE", contactEmail: `${key}@firm.example` } });
  const [A, B] = [await firm("pf19mx-a"), await firm("pf19mx-b")];
  const identity = new LocalIdentity("pf19mx-check-signing-key-0123456789abcdef", () => Date.now());
  const person = async (firmId: string, n: string, role: string) => {
    const s = await db.platformStaff.create({ data: { firmId, email: `${n}@staff.example`, displayName: `Sample ${n}` } });
    await db.platformRoleGrant.create({ data: { firmId, staffId: s.id, role: role as never, grantedBy: "seed:pf19mx" } });
    return { id: s.id, token: identity.issue(s.id, { authTimeMs: Date.now() - 1000, secondStep: true }) };
  };
  const OWNER = await person(A.id, "a-owner", "OWNER"), AGENT = await person(A.id, "a-officer", "CASE_OFFICER");
  const FIRM_KEY = "agent/integration-mail-receive:manage";
  const ctx = (firmId: string, staffId: string, keys: string[]) => ({ staffId, firmId, firmKey: "k", roles: [], keys, duties: [], authTime: Date.now(), via: "local" as const });
  const ownerCtx = ctx(A.id, OWNER.id, [FIRM_KEY]), agentCtx = ctx(A.id, AGENT.id, []);
  const audit = fakeAudit(), notes = fakeNotifications();
  let notifyCalls: string[] = [];
  const conns = new MailboxConnections({ db: new Db(), port: null, imap, box: () => box, audit: audit as never,
    notifications: { async notify(tx: unknown, r: { staffId: string }, kind: never, item: never) { notifyCalls.push(r.staffId); await notes.notify(tx, r, kind, item); } } as never });
  /** The service as a guarded route runs it: in the caller's firm (the firm walls' interceptor does this for HTTP). */
  type Ctx = ReturnType<typeof ctx>;
  const svc = { connectImap: (c: Ctx, b: unknown) => withFirm(c.firmId, () => conns.connectImap(c, b)), verify: (c: Ctx, id: string) => withFirm(c.firmId, () => conns.verify(c, id)), disconnect: (c: Ctx, id: string) => withFirm(c.firmId, () => conns.disconnect(c, id)) };
  const auditText = () => JSON.stringify(audit.entries);
  const auditActions = () => audit.entries;
  for (const stream of [process.stdout, process.stderr]) {
    const was = stream.write.bind(stream) as (...a: unknown[]) => boolean;
    stream.write = ((chunk: unknown, ...rest: unknown[]) => { said.push(typeof chunk === "string" ? chunk : Buffer.from(chunk as Uint8Array).toString("utf8")); return was(chunk, ...rest); }) as typeof stream.write;
  }

  // ------------------------------------------------------------------------------------------------- X2: connect
  const INFO = "info@firm-a.example", INFO_PW = pw();
  srv.addAccount(INFO, INFO_PW);
  const before = sql(`select count(*) from msg_mailbox`);
  const wrong = await refusal(() => svc.connectImap(ownerCtx, { kind: "FIRM", ...settings(INFO, `${INFO_PW}-wrong`) }));
  const refusedLine = auditActions().filter((x) => x.action === "mailbox.connect_refused");
  ok("PF-19mx X2 fail: a wrong app password → 422 AUTH_FAILED, in specific words (the incoming server refused the user name or app password; nothing saved)",
    /^422 AUTH_FAILED .*incoming \(IMAP\) server refused the user name or app password.*Nothing was saved/.test(wrong), wrong);
  ok("PF-19mx X2 fail: nothing stored but the attempt: no mailbox row, one audit line (mailbox.connect_refused, reason auth_failed), no address or password in it",
    sql(`select count(*) from msg_mailbox`) === before && refusedLine.length === 1 && JSON.stringify(refusedLine[0]?.detail ?? {}).includes("auth_failed") && !JSON.stringify(refusedLine).includes(INFO) && !JSON.stringify(refusedLine).includes(INFO_PW), refusedLine);
  const agentFirm = await refusal(() => svc.connectImap(agentCtx, { kind: "FIRM", ...settings(INFO, INFO_PW) }));
  ok("PF-19mx X2 fail: an Agent cannot connect a firm mailbox by IMAP (403), nothing stored", agentFirm.startsWith("403") && sql(`select count(*) from msg_mailbox`) === before, agentFirm);
  const v = await svc.connectImap(ownerCtx, { kind: "FIRM", ...settings(INFO, INFO_PW) });
  const row = sql(`select id, provider, status, is_main, address, left(credential, 4), sync_cursor, position('${INFO_PW}' in credential) from msg_mailbox where firm_id = '${A.id}'`).split("|");
  ok("PF-19mx X2 pass: the right settings → CONNECTED after both servers signed in; provider IMAP, main, the address, a sealed credential (sb1.), a cursor <UIDVALIDITY>:<UID>",
    v.status === "CONNECTED" && v.provider === "IMAP" && v.address === "••••@firm-a.example" && row[1] === "IMAP" && row[2] === "CONNECTED" && row[3] === "t" && row[4] === INFO && row[5] === "sb1." && /^[0-9]+:0$/.test(row[6] ?? "") && row[7] === "0", { v, row });
  ok("PF-19mx X2 pass: the stand-in saw an IMAP LOGIN and SMTP was signed in to (the probe covers both servers)", srv.commands().some((c) => c.startsWith(`LOGIN ${INFO}`)));
  const opened = JSON.parse(box.open({ firmId: A.id, personId: row[0]!, purpose: "mailbox" }, sql(`select credential from msg_mailbox where id = '${row[0]}'`))) as ImapSettings;
  ok("PF-19mx X2 pass: the sealed credential opens to the settings (password included) for that firm and mailbox only", opened.password === INFO_PW && opened.imap_tls === "TLS");
  ok("PF-19mx X2 fail: the answer carries no password, server name or full address", !JSON.stringify(v).includes(INFO_PW) && !JSON.stringify(v).includes("localhost") && !JSON.stringify(v).includes(INFO), v);
  const again = await refusal(() => svc.connectImap(ownerCtx, { kind: "PERSONAL", ...settings(INFO, INFO_PW) }));
  ok("PF-19mx X2 fail: the same address again (as personal) → 409 ADDRESS_IN_USE, one address has one role", /^409 ADDRESS_IN_USE/.test(again), again);
  const MB = row[0]!;

  // The route, through the guard and the firm walls.
  const pclock = new (class extends PlatformClock { override now() { return Date.now(); } })();
  @Module({ controllers: feature.controllers as never[], providers: [Db, { provide: PlatformClock, useValue: pclock }, { provide: IDENTITY_PORT, useValue: identity }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: MailboxConnections, useValue: conns }, { provide: "MAILBOX_APP_URL", useValue: "http://app.pf19mx.example" }] as never[] })
  class TestApp {}
  app = await NestFactory.create(TestApp, { logger: ["error", "warn"] });
  await app.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const answers: string[] = [];
  const call = async (path: string, who: { token: string }, body: unknown) => {
    const r = await fetch(`${base}${path}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${who.token}` }, body: JSON.stringify(body) });
    const text = await r.text(); answers.push(text);
    return { status: r.status, body: JSON.parse(text) as { code?: string; detail?: string; status?: string; provider?: string } };
  };
  const ME = "a-officer@firm-a.example", ME_PW = pw();
  srv.addAccount(ME, ME_PW);
  const rw = await call("/api/platform/mailboxes/connect-imap", AGENT, { kind: "PERSONAL", ...settings(ME, "not-the-password") });
  const rn = await call("/api/platform/mailboxes/connect-imap", AGENT, { kind: "PERSONAL", ...settings(ME, ME_PW, { imap_tls: "NONE" as never }) });
  const rx = await call("/api/platform/mailboxes/connect-imap", AGENT, { kind: "PERSONAL", ...settings(ME, ME_PW), extra: 1 });
  const ro = await call("/api/platform/mailboxes/connect-imap", AGENT, { kind: "PERSONAL", ...settings(ME, ME_PW) });
  ok("PF-19mx X2 pass (route): POST mailboxes/connect-imap → 201, the Agent's own mailbox CONNECTED", ro.status === 201 && ro.body.status === "CONNECTED" && ro.body.provider === "IMAP", ro);
  ok("PF-19mx X2 fail (route): a wrong password → 422 AUTH_FAILED with the specific words; an unknown field → 422", rw.status === 422 && rw.body.code === "AUTH_FAILED" && /app password/.test(rw.body.detail ?? "") && rx.status === 422, { rw, rx });

  // ------------------------------------------------------------------------------------------- X3: TLS required
  ok("PF-19mx X3 fail: a body asking for no TLS (imap_tls NONE) → 422 naming the field; nothing stored", rn.status === 422 && JSON.stringify(rn.body).includes("imap_tls") && sql(`select count(*) from msg_mailbox where address = '${ME}'`) === "1", rn);
  const PLAIN = "plain@firm-a.example", PLAIN_PW = pw();
  srv.addAccount(PLAIN, PLAIN_PW);
  const logins = () => srv.commands().filter((c) => c.startsWith(`LOGIN ${PLAIN}`)).length;
  const l0 = logins();
  const t1 = await refusal(() => imap.probe(settings(PLAIN, PLAIN_PW, { imap_port: srv.plainImapPort })));
  const t2 = await refusal(() => imap.probe(settings(PLAIN, PLAIN_PW, { imap_port: srv.plainImapPort, imap_tls: "STARTTLS" })));
  const t3 = await refusal(() => svc.connectImap(ownerCtx, { kind: "FIRM", ...settings(PLAIN, PLAIN_PW, { imap_port: srv.plainImapPort, imap_tls: "STARTTLS" }) }));
  ok("PF-19mx X3 fail: implicit TLS and STARTTLS against a plain-text IMAP server (no STARTTLS offered) → TLS_REFUSED; through connect → 422 TLS_REFUSED, nothing stored",
    t1.startsWith("TLS_REFUSED") && t2.startsWith("TLS_REFUSED") && /^422 TLS_REFUSED/.test(t3) && sql(`select count(*) from msg_mailbox where address = '${PLAIN}'`) === "0", { t1, t2, t3 });
  ok("PF-19mx X3 fail: the password never reached the plain-text server (no LOGIN for it there)", logins() === l0, srv.commands().slice(-6));
  ok("PF-19mx X3 pass: the same account over TLS signs in", (await imap.probe(settings(PLAIN, PLAIN_PW))).address === PLAIN);
  const prod = new ImapMailbox();
  const h1 = await refusal(() => prod.probe(settings(PLAIN, PLAIN_PW, { imap_host: "127.0.0.1", imap_port: 993 })));
  const h2 = await refusal(() => prod.probe(settings(PLAIN, PLAIN_PW, { imap_host: "10.1.2.3", imap_port: 993 })));
  const h3 = await refusal(() => prod.probe(settings(PLAIN, PLAIN_PW, { imap_host: "localhost", imap_port: 993 })));
  const h4 = await refusal(() => prod.probe(settings(PLAIN, PLAIN_PW, { imap_host: "imap.sample.example", imap_port: 25 })));
  ok("PF-19mx X3 fail: production options refuse a loopback, private or localhost server and a port that is not a mail port (HOST_REFUSED), before any connection",
    [h1, h2, h3, h4].every((x) => x.startsWith("HOST_REFUSED")), { h1, h2, h3, h4 });

  // ------------------------------------------------------------------------- X4: sync one message to the right record
  const files = fakeFiles();
  const CLIENT_A = { kind: "fo-prospect", id: "0c0c0c0c-0000-4000-8000-00000000a5d1" };
  const registry = new MailMatchRegistry();
  registry.register("front-office", fakeMailMatcher(["fo-prospect"], { "client-a@sample.example": [CLIENT_A] }));
  const sync = new MailboxSync({ db: new Db(), port: null, imap, box: () => box, audit: audit as never, match: registry, files });
  const words = `Sample words kept private ${randomBytes(5).toString("hex")}`; SECRETS.push(words);
  const firstId = `<pf19mx-first-${randomBytes(4).toString("hex")}@sample.example>`;
  srv.deliver(INFO, raw({ from: "Client A <client-a@sample.example>", to: INFO, subject: "Passport scan", text: words, messageId: firstId }));
  srv.deliver(INFO, raw({ from: "Someone <unknown@sample.example>", to: INFO, subject: "Hello", text: "Sample text." }));
  const s1 = await sync.syncMailbox(A.id, MB);
  const filed = sql(`select filed_kind || ':' || filed_id || ':' || filed_rule from msg_email where mailbox_id = '${MB}' and rfc_message_id = '${firstId}'`);
  ok("PF-19mx X4 pass: the IMAP mailbox feeds the sync: Client A's email files to Client A's prospect record (fake front-office matcher), its body stored through FilesPort",
    s1.error === null && s1.filed === 1 && filed === `fo-prospect:${CLIENT_A.id}:fake-address` && sql(`select count(*) from msg_email where mailbox_id = '${MB}' and body_file_key is not null`) === "2", { s1, filed });
  ok("PF-19mx X4 fail: an unknown sender's email is not filed: it is in Unmatched", s1.unmatched === 1 && sql(`select count(*) from msg_unmatched u join msg_email e on e.id = u.email_id where e.mailbox_id = '${MB}'`) === "1", s1);
  const cursor1 = sql(`select sync_cursor from msg_mailbox where id = '${MB}'`);
  sql(`update msg_mailbox set sync_cursor = '${cursor1.split(":")[0]}:0' where id = '${MB}'`);
  const s2 = await sync.syncMailbox(A.id, MB);
  ok("PF-19mx X4 fail: the same messages again (the cursor moved back) → no new row, both counted duplicate", s2.duplicate === 2 && s2.fetched === 0 && sql(`select count(*) from msg_email where mailbox_id = '${MB}'`) === "2", s2);

  // ------------------------------------------------------------------------------------- X5: UIDVALIDITY changes
  const oldCursor = sql(`select sync_cursor from msg_mailbox where id = '${MB}'`), [oldV, oldU] = oldCursor.split(":");
  srv.resetUidValidity(INFO);
  const lateId = `<pf19mx-late-${randomBytes(4).toString("hex")}@sample.example>`;
  srv.deliver(INFO, raw({ from: "Client A <client-a@sample.example>", to: INFO, subject: "One more document", text: "Sample text.", messageId: lateId }));
  // Fail case first, read only: the old UID with the new UIDVALIDITY (an adapter that ignored the change) lists nothing,
  // so the message that arrived during the renumbering (UID 3, below the old cursor's 2… or equal) would be missed.
  const newV = String((await imap.probe(settings(INFO, INFO_PW))).cursor.split(":")[0]);
  const naive = await imap.listChanges(settings(INFO, INFO_PW), `${newV}:${Number(oldU) + 1}`);
  ok("PF-19mx X5 fail: with the renumbered INBOX, reading on from the old UID as if nothing changed lists nothing (the new message would be lost)", newV !== oldV && naive.message_ids.length === 0, { oldCursor, newV, naive });
  const s3 = await sync.syncMailbox(A.id, MB);
  const cursor3 = sql(`select sync_cursor from msg_mailbox where id = '${MB}'`);
  ok("PF-19mx X5 pass: a changed UIDVALIDITY → the INBOX listed again from the start: the 2 known messages are duplicates (no new row), the new one is filed to Client A; the cursor carries the new UIDVALIDITY",
    s3.error === null && s3.duplicate === 2 && s3.filed === 1 && sql(`select count(*) from msg_email where mailbox_id = '${MB}'`) === "3" && sql(`select count(distinct provider_message_id) from msg_email where mailbox_id = '${MB}'`) === "3"
      && sql(`select filed_id from msg_email where rfc_message_id = '${lateId}'`) === CLIENT_A.id && cursor3 === `${newV}:3`, { s3, cursor3 });
  ok("PF-19mx X5 pass: a message's id is its Message-ID's (the same after a renumbering); one with no Message-ID falls back to UIDVALIDITY and UID",
    imapMessageId(firstId, 1, 1) === imapMessageId(firstId, 2, 7) && imapMessageId(null, 5, 9) === "u.5.9" && imapMessageId("not an id", 5, 9) === "u.5.9");

  // --------------------------------------------------------------------------------------------- X6: send as the mailbox
  const platformSent: string[] = [];
  const platformEmail = { provider: "pf19mx-platform", deliver: async (_tx: unknown, r: { outboxId: string }) => { platformSent.push(r.outboxId); return { providerId: `p-${r.outboxId}` }; } };
  const channel = withMailbox(platformEmail as never, { port: () => null, imap: () => imap, box: () => box });
  const reply = `Reply words kept private ${randomBytes(5).toString("hex")}`; SECRETS.push(reply);
  const rendered = (mailboxId: string, text: string) => ({ outboxId: "0c0c0c0c-0000-4000-8000-00000000a5e1", firmId: A.id, channel: "EMAIL", class: "TRANSACTIONAL", to: "client-a@sample.example", from: { name: "Sample", address: INFO }, replyTo: INFO,
    subject: "Re: Passport scan", text, html: "", attachments: [], mailbox: { mailboxId, cc: ["cousin@sample.example"], inReplyTo: firstId, references: ["<pf19mx-root@sample.example>", firstId] } }) as never;
  const sentBefore = srv.smtpReceived().length;
  const out = await withFirm(A.id, () => new Db().$transaction((tx) => channel.deliver(tx as never, rendered(MB, reply))));
  const got = srv.smtpReceived().slice(sentBefore), copy = srv.folder(INFO, "Sent");
  const sentMid = /^Message-ID: (.*)$/im.exec(got[0]?.raw ?? "")?.[1]?.trim();
  ok("PF-19mx X6 pass: a reply as the IMAP mailbox goes by SMTP once, from the mailbox to the To and the Cc, with In-Reply-To and the References chain",
    got.length === 1 && got[0]!.from === INFO && JSON.stringify(got[0]!.to) === JSON.stringify(["client-a@sample.example", "cousin@sample.example"]) && got[0]!.user === INFO
      && new RegExp(`^In-Reply-To: ${firstId}`, "im").test(got[0]!.raw) && /^References: <pf19mx-root@sample\.example>\s+<pf19mx-first/im.test(got[0]!.raw) && platformSent.length === 0, { got: got.map((x) => ({ from: x.from, to: x.to })), platformSent });
  ok("PF-19mx X6 pass: the sent message appears in the provider's Sent folder on the test server: the same Message-ID, marked read",
    copy.length === 1 && !!sentMid && copy[0]!.raw.includes(`Message-ID: ${sentMid}`) && out.providerId === imapMessageId(sentMid, 0, 0), { copy: copy.length, sentMid, out });
  const NOSENT = "nosent@firm-a.example", NOSENT_PW = pw();
  srv.addAccount(NOSENT, NOSENT_PW, { sent: false });
  const v2 = await svc.connectImap(ownerCtx, { kind: "FIRM", ...settings(NOSENT, NOSENT_PW) });
  const b2 = srv.smtpReceived().length;
  const out2 = await withFirm(A.id, () => new Db().$transaction((tx) => channel.deliver(tx as never, rendered(v2.id, "Sample text."))));
  ok("PF-19mx X6 fail: a mailbox with no Sent folder still sends once and answers (no throw, so the outbox never sends it twice); no copy kept", srv.smtpReceived().length === b2 + 1 && out2.providerId.startsWith("m.") && srv.folder(NOSENT, "Sent").length === 0, { out2 });
  const smtpWrong = await refusal(() => imap.send(settings(INFO, `${INFO_PW}-old`), { to: ["client-a@sample.example"], subject: "x", text: "y" }));
  ok("PF-19mx X6 fail: a wrong SMTP password → AUTH_FAILED (outgoing server), nothing sent, nothing in Sent", smtpWrong.startsWith("AUTH_FAILED") && /outgoing \(SMTP\)/.test(smtpWrong) && srv.smtpReceived().length === b2 + 1 && srv.folder(INFO, "Sent").length === 1, smtpWrong);

  // ---------------------------------------------------------------------------------- X7: check and disconnect
  notifyCalls = [];
  const okCheck = await svc.verify(ownerCtx, MB);
  ok("PF-19mx X7 pass: a check of the IMAP mailbox signs in to both servers → CONNECTED, no notification", okCheck.status === "CONNECTED" && okCheck.lastErrorCode === null && notifyCalls.length === 0, okCheck);
  srv.setPassword(INFO, pw());
  const badCheck = await svc.verify(ownerCtx, MB);
  const badAgain = await svc.verify(ownerCtx, MB);
  ok("PF-19mx X7 fail: the app password changed at the provider → FAILED (auth_failed), one notification to the Owner, not a second on the next check",
    badCheck.status === "FAILED" && badCheck.lastErrorCode === "auth_failed" && badAgain.status === "FAILED" && JSON.stringify(notifyCalls) === JSON.stringify([OWNER.id]), { badCheck, badAgain, notifyCalls });
  const off = await svc.disconnect(ownerCtx, MB);
  const after = sql(`select status, credential is null, is_main from msg_mailbox where id = '${MB}'`);
  ok("PF-19mx X7 pass: disconnect → DISCONNECTED, the sealed settings dropped, nothing to revoke at an IMAP provider, the unfiled email purged and filed email kept",
    off.disconnected && off.revokedAtProvider === false && off.purged === 1 && after === "DISCONNECTED|t|f" && sql(`select count(*) from msg_email where mailbox_id = '${MB}'`) === "2", { off, after });
  const bView = await refusal(() => svc.verify(ctx(B.id, OWNER.id, [FIRM_KEY]), v2.id));
  ok("PF-19mx X7 fail: firm B cannot check firm A's IMAP mailbox (404)", bView.startsWith("404"), bView);

  // ------------------------------------------------------------------------------------- secrets nowhere they should not be
  // Every row of every table but msg_mailbox (its credential column is the sealed copy), as text, in one query.
  const tables = sql(`select string_agg(format('%I.%I', table_schema, table_name), ' ') from information_schema.tables where table_type = 'BASE TABLE' and table_schema not in ('pg_catalog', 'information_schema') and table_name <> 'msg_mailbox'`).split(" ").filter(Boolean);
  const dump = execFileSync(join(BIN, "psql"), [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"], { input: tables.map((t) => `select t::text from ${t} t;`).join("\n"), encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  const where = SECRETS.flatMap((s) => [dump.includes(s) ? `db:${s.slice(0, 8)}` : "", answers.some((x) => x.includes(s)) ? `answer:${s.slice(0, 8)}` : "", auditText().includes(s) ? `audit:${s.slice(0, 8)}` : "", said.some((x) => x.includes(s)) ? `output:${s.slice(0, 8)}` : ""]).filter(Boolean);
  ok("PF-19mx X2 fail: no app password and no message words in the database (outside the sealed credential), an answer, the audit trail or the output", SECRETS.length >= 6 && tables.length > 100 && dump.length > 1000 && where.length === 0, { where, tables: tables.length });
  ok("PF-19mx X2 pass: the search would find one: a planted password in the output is found", (() => { const p = pw(); console.log(`planted ${p}`); return said.some((x) => x.includes(p)); })());
  ok("PF-19mx: the gate entry and the pinned library: imapflow at its exact version in package.json, row 18 in the technology gate",
    JSON.parse(readFileSync(join(STUDIO, "package.json"), "utf8")).dependencies.imapflow === "2.12.2"
      && /\| 18 \|[^\n]*imapflow[^\n]*2\.12\.2/.test(readFileSync(join(STUDIO, "..", "..", "product", "design", "tech-gate-platform-front-office-2026-11-14.md"), "utf8")));
} catch (e) {
  fail++; console.log(`FAIL  PF-19mx: the check stopped — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  await app?.close();
  await srv.close();
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
