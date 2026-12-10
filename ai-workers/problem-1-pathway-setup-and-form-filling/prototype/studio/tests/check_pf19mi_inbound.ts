// PF-19mi part 1 (R1.52, map row 52; BACKLOG row PF-19mi; AG-10-10, AG-10-12, AG-10-69, SA-11-37, SA-11-39): inbound
// sync and matching, every line of the row's part-1 Done when with a passing and a failing case, on the fake provider:
//   I1 a reply to a filed email files to the same record (thread), even from a new address; a new email from that new
//      address outside the thread does not;
//   I2 an email from a prospect's address files to that prospect; from a closed lead's or a domain-only address it does not;
//   I3 an address on two open records → Unmatched with both suggested, nothing filed;
//   I4 linking from Unmatched (Add this address accepted) learns the address and the next email files itself; linking
//      without it learns nothing;
//   I5 a personal mailbox's Unmatched email is listed to its owner only (an Admin with the Unmatched key does not see it
//      and cannot link it); an unknown sender in a personal mailbox is never stored (AG-10-69 rule 4);
//   I6 the same message fetched twice → one row (a second run, a cursor moved back, two runs at once);
//   I7 no subject or body in any log line or audit line (every byte the process writes is kept and searched; the fail
//      case proves the search finds a subject planted on stdout; logPort itself redacts a `subject` field);
//   I8 firm A's sync never files into firm B (a prospect address of firm B in firm A's mail → Unmatched in A; nothing of
//      it in B; a link from A to B's record → not found);
//   I9 the job: one firm's run per slot, the next queued 5 minutes on; MailMatchPort's registry refuses a second owner
//      of a kind; PF-0c: MailMatchPort's contract (ports/contracts/mail-match-port.contract.ts), run by MailMatchRegistry and fakeMailMatcher
// Part 2 (sending as the mailbox, AG-10-9, AG-10-62 rule 3, AG-10-69; Lead 44 on #5482 answer 3), the same file:
//   S1 a reply as the mailbox carries In-Reply-To (the parent's Message-ID) and References (its chain, then it), keeps
//      the outside To and Cc as Cc (never a firm address), stays in the provider thread, and the sync files the sent
//      copy to the parent's record; a Cc the person removes is not sent; a header with a line break is refused;
//   S2 the consent gate: a reply (TRANSACTIONAL: no person record, suppression only) passes it; MARKETING without the person's consent → SUPPRESSED, nothing sent;
//      with consent → sent; a suppressed Cc stops the whole message, at write and again in the worker; MARKETING with Cc
//      is refused; the same key twice → one message;
//   S3 who may send: a colleague's own mailbox → 403 in the concept's words, its unfiled mail → 404; a firm mailbox
//      without agent/communication:send-email → 403; another firm → 404; a mailbox no longer connected → 409, and a
//      queued message whose mailbox went → a counted try, nothing sent;
//   S4 the Gmail adapter writes In-Reply-To, the whole References chain, Cc and threadId (a stub fetch reads the raw
//      message); the platform address path is unchanged (a message with no mailbox goes by the email adapter).
//   S5 (L-52m, Lead 47 ruling 2) a provider that gives no id for a sent message: SENT with the id stored as null, never made up.
// Part 3 (the rest of the row: Lead 47's L-52i), the same file:
//   N1 an inbound email filed by rule tells the record's owner (lead-replied, AG-10-69 rule 9; the lead or prospect as the
//      item, AG-10-11), inside the filing's own transaction; not when it came to the owner's own mailbox or to any mailbox
//      of a one-user firm (rule 7), nor for an Unassigned record, a closed lead, a deactivated owner or an email we sent;
//   R2 two Moves of one email at once: one wins, the other is 409 CHANGED, one audit line; Un-file after a Move it did
//      not see → CHANGED;
//   M1 Move: a filed email moves to another record of the firm by STAFF, one mail.refiled line (action move, from, to,
//      the rule it was filed by); the same record, another firm's record, an unfiled email or a person without the key → refused;
//   Q8 (Lead 55's ruling on question 8): Move and Un-file need agent/communication:resolve-unmatched for every email, a
//      personal mailbox's too, as Link (403 NOT_ALLOWED); the owner with the key may;
//   F3b (R1.52-F3b, #6107 breaker N1): Move and Un-file with `from`, the record the caller saw: a stale one → 409 CHANGED,
//      nothing moved and no mail.refiled line; the right one, or none, → today's behaviour; a malformed one → 422;
//   U1 Un-file: a filed email returns to Unmatched (an OPEN entry, linkable again), one mail.refiled line (action unfile,
//      rule or "by-hand"); twice → NOT_FILED with one line; a colleague's personal mail → not found, its owner may;
//   A1 (AG-10-83 §8 "plus access to both records", breaker r1 M1, Lead 53): Move and Un-file also need the person to open
//      the record the email is filed to and, for Move, the target; the owner of a personal mailbox follows the role's
//      normal permissions (rule 7);
//   L1 the prospect labeller names a prospect (name and number, its page) only for a reader who may open it.
// A scratch database (every migration), the real AES-GCM secret box with a random key, fakeMailbox, fakeFiles,
// fakeAudit, fakeJobs. No Google, no model call (US$0). Dropped at the end.
//   tsx studio/tests/check_pf19mi_inbound.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeAudit } from "../ports/audit.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeFiles } from "../ports/files.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { decide, fakeMailMatcher, MailMatchRegistry } from "../ports/mail-match.ts";
import { fakeMailbox, type MailboxPort } from "../ports/mailbox.ts";
import { runContract } from "../ports/contracts/contract.ts";
import { mailMatchPortContract } from "../ports/contracts/mail-match-port.contract.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin", "/usr/local/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf19mi_${process.pid}`, DB_URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const throwsCode = async (f: () => Promise<unknown>) => { try { await f(); return "none"; } catch (e) { return String((e as { response?: { code?: string } }).response?.code ?? (e as { getResponse?: () => { code?: string } }).getResponse?.()?.code ?? (e as Error).message); } };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [DB_URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = DB_URL;
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "PLATFORM_GOOGLE_CLIENT_ID", "PLATFORM_GOOGLE_CLIENT_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { Db } = await import("../api/src/core.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { ensureMessagesFirm } = await import("../api/src/platform/messages/consent/messages-firm.ts");
const { seedFirmFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
const { FrontOfficeMailMatcher, FO_PROSPECT, FO_LEAD } = await import("../api/src/front-office/mail-match/matcher.ts");
const { MailboxSync, SYNC_JOB, SYNC_EVERY_MS } = await import("../api/src/platform/messages/mailbox/sync/sync.ts");
const { UnmatchedInbox, RESOLVE_UNMATCHED_KEY, REFILED } = await import("../api/src/platform/messages/mailbox/sync/unmatched.ts");
const { logPort } = await import("../api/src/platform/observability/log.ts");
const { Messages } = await import("../api/src/platform/messages/send/messages.ts");
const { channelsOf } = await import("../api/src/platform/messages/send/channels.ts");
const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { withMailbox } = await import("../api/src/platform/messages/channels/mailbox/adapter.ts");
const { MailboxReplies, SEND_EMAIL_KEY, COLLEAGUE_MAILBOX, MAIL_SENT, ReplyBody, ADDRESS_ELSEWHERE } = await import("../api/src/platform/messages/channels/mailbox/reply.ts");
const { GmailMailbox } = await import("../api/src/platform/messages/mailbox/gmail.ts");
const { MailboxVia, mailboxGateAddresses, untaggedAddress } = await import("../ports/messages.ts");
const { fakeAlerts } = await import("../ports/alert.ts");
const { MailboxOutgoing, MessageIdHeader } = await import("../ports/mailbox.ts");
const { fakeNotifications, NOTIFICATION_KIND } = await import("../ports/notifications.ts");
const { BY_HAND } = await import("../api/src/platform/messages/mailbox/sync/unmatched.ts");
const { ProspectNotificationLabels } = await import("../api/src/front-office/mail-match/prospect-labels.ts");

// Every byte the process writes (console, Nest's logger and logPort all end there) is kept for I7.
const said: string[] = [];
for (const stream of [process.stdout, process.stderr]) {
  const was = stream.write.bind(stream) as (...a: unknown[]) => boolean;
  stream.write = ((chunk: unknown, ...rest: unknown[]) => { said.push(typeof chunk === "string" ? chunk : Buffer.from(chunk as Uint8Array).toString("utf8")); return was(chunk, ...rest); }) as typeof stream.write;
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DB_URL, options: "-c TimeZone=UTC" }) });
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("pf19mi check key", randomBytes(32).toString("base64"))]]) });
try {
  // ------------------------------------------------------------------------------------------------------- set-up
  const firm = async (key: string) => {
    const f = await db.platformFirm.create({ data: { key, operatingName: `Sample ${key}`, countryCode: "CA", status: "ACTIVE", contactEmail: `${key}@firm.example` } });
    await db.$transaction(async (tx) => { await seedFirmFrontOffice(tx, f.id); await ensureMessagesFirm(tx, f.id); });
    return f;
  };
  const [A, B] = [await firm("pf19mi-a"), await firm("pf19mi-b")];
  const staff = async (firmId: string, n: string, role: string) => {
    const s = await db.platformStaff.create({ data: { firmId, email: `${n}@staff.example`, displayName: `Sample ${n}` } });
    await db.platformRoleGrant.create({ data: { firmId, staffId: s.id, role: role as never, grantedBy: "seed:pf19mi" } });
    return s.id;
  };
  const ADMIN = await staff(A.id, "a-admin", "ADMIN"), AGENT = await staff(A.id, "a-agent", "CASE_OFFICER"), AGENT2 = await staff(A.id, "a-agent2", "CASE_OFFICER");
  const ctx = (firmId: string, staffId: string, keys: string[]) => ({ staffId, firmId, firmKey: "k", roles: [], keys, duties: [], authTime: Date.now(), via: "local" as const });
  // The Admin and AGENT2 hold the prospect read keys (Move and Un-file need the records' own read, AG-10-83 §8); AGENT holds none.
  const SHOW = "agent/prospect:show", VIEW_ALL = "agent/prospect:view.all";
  const adminCtx = ctx(A.id, ADMIN, [RESOLVE_UNMATCHED_KEY, SHOW, VIEW_ALL]), agentCtx = ctx(A.id, AGENT, []), agent2Ctx = ctx(A.id, AGENT2, [SHOW, VIEW_ALL]);

  const person = (firmId: string, email: string) => db.foPerson.create({ data: { firmId, givenNames: "Sample", familyName: "Person", email, createdBy: "seed:pf19mi" } });
  const lead = async (firmId: string, personId: string, state: "OPEN" | "CLOSED" | "ENGAGED" = "OPEN") => {
    const reason = state === "CLOSED" ? await db.foReason.findFirst({ where: { firmId, kind: "LEAD_CLOSE" } }) : null;
    return db.foLead.create({ data: { firmId, personId, door: "MANUAL", source: "Sample", state, createdBy: "seed:pf19mi", ...(state === "ENGAGED" ? { engagedAt: new Date(), engagedBy: "seed:pf19mi" } : {}), ...(reason ? { closeReasonId: reason.id, closeReasonKind: "LEAD_CLOSE" as const, closedAt: new Date(), closedBy: "seed:pf19mi" } : {}) } });
  };
  const stage = async (firmId: string, kind: "ACTIVE" | "LOST") => (await db.foStage.findFirst({ where: { firmId, pipeline: "INDIVIDUAL", kind } }))!;
  const prospect = async (firmId: string, personId: string, kind: "ACTIVE" | "LOST" = "ACTIVE") => {
    const l = await lead(firmId, personId, "ENGAGED");
    return db.foProspect.create({ data: { firmId, leadId: l.id, type: "INDIVIDUAL", stageId: (await stage(firmId, kind)).id, primaryContactPersonId: personId, subjectPersonId: personId, createdBy: "seed:pf19mi" } });
  };
  // Firm A's people: a prospect, a closed lead only, one address on two open records, Firm B's prospect.
  const pA = await person(A.id, "client-a@sample.example"), PROS_A = await prospect(A.id, pA.id);
  const pClosed = await person(A.id, "old-lead@sample.example"); await lead(A.id, pClosed.id, "CLOSED");
  const pTwo = await person(A.id, "two@sample.example"), LEAD_TWO = await lead(A.id, pTwo.id), PROS_TWO = await prospect(A.id, pTwo.id);
  const pB = await person(B.id, "client-b@sample.example"), PROS_B = await prospect(B.id, pB.id);
  const pBoth = await person(B.id, "both@sample.example"); await prospect(B.id, pBoth.id);
  const pBothA = await person(A.id, "both@sample.example"), PROS_BOTH_A = await prospect(A.id, pBothA.id);

  const fake = fakeMailbox(), files = fakeFiles(), audit = fakeAudit();
  const registry = new MailMatchRegistry();
  registry.register("front-office", new FrontOfficeMailMatcher(new Db()));
  const sync = new MailboxSync({ db: new Db(), port: fake, box: () => box, audit: audit as never, match: registry, files });
  const inbox = new UnmatchedInbox({ db: new Db(), audit: audit as never, match: registry });
  const connect = async (firmId: string, address: string, owner: string | null) => {
    const c = fake.consent((await fake.authUrl({ firm_id: firmId, staff_id: owner ?? ADMIN, kind: owner ? "PERSONAL" : "FIRM" })).url, address);
    const g = await fake.exchange(c.code, c.state), cursor = (await fake.probe({ tokens: g.tokens })).cursor;
    const id = crypto.randomUUID();
    await db.msgMailbox.create({ data: { id, firmId, ownerStaffId: owner, provider: "GOOGLE", address, isMain: !owner && address.startsWith("info"), status: "CONNECTED",
      credential: box.seal({ firmId, personId: id, purpose: "mailbox" }, JSON.stringify(g.tokens)), syncCursor: cursor, connectedBy: `staff:${owner ?? ADMIN}` } });
    return id;
  };
  const INFO_A = await connect(A.id, "info@firm-a.example", null), MINE_A = await connect(A.id, "agent@firm-a.example", AGENT), INFO_B = await connect(B.id, "info@firm-b.example", null);
  let n = 0;
  const SECRET_WORDS: string[] = [];
  const mail = (from: string, to: string, extra: { in_reply_to?: string | null; thread_key?: string; rfc?: string } = {}) => {
    const subject = `Biometrics - Client Test - W0${100000 + ++n}`, text = `Body text kept private ${randomBytes(6).toString("hex")}`;
    SECRET_WORDS.push(subject, text);
    const id = fake.deliver({ rfc_message_id: extra.rfc ?? `<m${n}@sample.example>`, in_reply_to: extra.in_reply_to ?? null, from, to: [to], cc: [], subject, sent_at: new Date(Date.UTC(2026, 11, 6, 10, n)).toISOString(), text, ...(extra.thread_key ? { thread_key: extra.thread_key } : {}) });
    return { id, rfc: extra.rfc ?? `<m${n}@sample.example>` };
  };
  const row = (mailboxId: string, providerId: string) => db.msgEmail.findFirst({ where: { mailboxId, providerMessageId: providerId }, include: { unmatched: true } });

  // ------------------------------------------------------------------------------------------- I2: prospect's address
  const m1 = mail("Client A <client-a@sample.example>", "info@firm-a.example");
  const mClosed = mail("old-lead@sample.example", "info@firm-a.example");
  const mDomain = mail("hr@sample.example", "info@firm-a.example");   // same domain as client-a: never used
  const r1 = await sync.syncMailbox(A.id, INFO_A);
  const e1 = await row(INFO_A, m1.id);
  ok("PF-19mi I2 pass: an email from a prospect's address files to that prospect (rule prospect-address), its body in FilesPort", e1?.filedKind === FO_PROSPECT && e1.filedId === PROS_A.id && e1.filedRule === "prospect-address" && e1.filedBy === "RULE" && !!e1.bodyFileKey && (await files.exists(A.id, e1.bodyFileKey!)), { e1, r1 });
  const eClosed = await row(INFO_A, mClosed.id), eDomain = await row(INFO_A, mDomain.id);
  ok("PF-19mi I2 fail: a closed lead's address and an address sharing only the domain → Unmatched, nothing filed, no suggestion", !eClosed?.filedId && eClosed?.unmatched?.state === "OPEN" && JSON.stringify(eClosed.unmatched.suggestions) === "[]" && !eDomain?.filedId && JSON.stringify(eDomain?.unmatched?.suggestions) === "[]", { eClosed, eDomain });

  // ------------------------------------------------------------------------------------------- I1: thread
  const reply = mail("brother-new@sample.example", "info@firm-a.example", { in_reply_to: m1.rfc });
  const fresh = mail("brother-new@sample.example", "info@firm-a.example");
  await sync.syncMailbox(A.id, INFO_A);
  const eReply = await row(INFO_A, reply.id), eFresh = await row(INFO_A, fresh.id);
  ok("PF-19mi I1 pass: a reply (In-Reply-To a filed email) from a new address files to the same record by rule thread", eReply?.filedId === PROS_A.id && eReply.filedRule === "thread", eReply);
  ok("PF-19mi I1 fail: a new email from that address outside the thread → Unmatched (the thread rule does not learn addresses)", !eFresh?.filedId && eFresh?.unmatched?.state === "OPEN", eFresh);
  const sameThread = mail("someone-else@sample.example", "info@firm-a.example", { thread_key: e1!.threadKey });
  await sync.syncMailbox(A.id, INFO_A);
  ok("PF-19mi I1 pass: a message in the provider thread of a filed email (no In-Reply-To) files to the same record", (await row(INFO_A, sameThread.id))?.filedId === PROS_A.id);

  // ------------------------------------------------------------------------------------------- I3: two open records
  const mTwo = mail("two@sample.example", "info@firm-a.example");
  await sync.syncMailbox(A.id, INFO_A);
  const eTwo = await row(INFO_A, mTwo.id), sug = (eTwo?.unmatched?.suggestions ?? []) as { kind: string; id: string }[];
  ok("PF-19mi I3 pass: an address on an open lead and an open prospect → Unmatched with both suggested, nothing filed", !eTwo?.filedId && sug.length === 2 && sug.some((s) => s.kind === FO_LEAD && s.id === LEAD_TWO.id) && sug.some((s) => s.kind === FO_PROSPECT && s.id === PROS_TWO.id), eTwo);
  ok("PF-19mi I3 fail (the decision itself): one candidate files, two (even found by two modules) never do", decide([{ record: { kind: "a", id: PROS_A.id }, rule: "x" }, { record: { kind: "a", id: PROS_A.id }, rule: "y" }]).outcome === "filed"
    && decide([{ record: { kind: "a", id: PROS_A.id }, rule: "x" }, { record: { kind: "b", id: PROS_A.id }, rule: "x" }]).outcome === "unmatched");

  // ------------------------------------------------------------------------------------------- I4: link and learn
  const listed = (await inbox.list(adminCtx)).items;
  const uFresh = listed.find((u) => u.emailId === eFresh!.id)!, uClosed = listed.find((u) => u.emailId === eClosed!.id)!;
  const l1 = await inbox.link(adminCtx, uFresh.id, { record: { kind: FO_PROSPECT, id: PROS_A.id }, learnAddress: true });
  const l0 = await inbox.link(adminCtx, uClosed.id, { record: { kind: FO_PROSPECT, id: PROS_A.id } });
  const next = mail("brother-new@sample.example", "info@firm-a.example"), nextOld = mail("old-lead@sample.example", "info@firm-a.example");
  await sync.syncMailbox(A.id, INFO_A);
  const eNext = await row(INFO_A, next.id), eNextOld = await row(INFO_A, nextOld.id), eLinked = await row(INFO_A, fresh.id);
  ok("PF-19mi I4 pass: linking from Unmatched with Add this address files it by STAFF, learns the address, and the next email from it files itself (learned-address)",
    l1.learned && eLinked?.filedBy === "STAFF" && eLinked.filedId === PROS_A.id && eLinked.unmatched?.state === "LINKED" && eNext?.filedId === PROS_A.id && eNext.filedRule === "learned-address", { l1, eLinked, eNext });
  ok("PF-19mi I4 fail: linking without Add this address learns nothing: the next email from that address → Unmatched", !l0.learned && !eNextOld?.filedId && eNextOld?.unmatched?.state === "OPEN", { l0, eNextOld });
  const refiled = audit.entries.filter((e) => e.action === REFILED);
  ok("PF-19mi I4 pass (SA-11-39): each link is one mail.refiled audit line with action link and ids only", refiled.length === 2 && refiled.every((e) => (e.detail as { action?: string }).action === "link"), refiled);
  ok("PF-19mi I4 fail: linking again → 409 RESOLVED; linking to a record that is not the firm's → RECORD_NOT_FOUND",
    (await throwsCode(() => inbox.link(adminCtx, uFresh.id, { record: { kind: FO_PROSPECT, id: PROS_A.id } }))) === "RESOLVED"
    && (await throwsCode(() => inbox.link(adminCtx, listed.find((u) => u.emailId === eTwo!.id)!.id, { record: { kind: FO_PROSPECT, id: PROS_B.id } }))) === "RECORD_NOT_FOUND");

  // ------------------------------------------------------------------------------------------- I5: personal mailbox
  const pTwoMail = mail("two@sample.example", "agent@firm-a.example"), pUnknown = mail("stranger@sample.example", "agent@firm-a.example"), pKnown = mail("client-a@sample.example", "agent@firm-a.example");
  const rp = await sync.syncMailbox(A.id, MINE_A);
  const ePTwo = await row(MINE_A, pTwoMail.id), ePUnknown = await row(MINE_A, pUnknown.id), ePKnown = await row(MINE_A, pKnown.id);
  const ownerSees = (await inbox.list(agentCtx)).items.some((u) => u.emailId === ePTwo?.id), adminSees = (await inbox.list(adminCtx)).items.some((u) => u.emailId === ePTwo?.id), otherSees = (await inbox.list(agent2Ctx)).items.some((u) => u.emailId === ePTwo?.id);
  ok("PF-19mi I5 pass: a personal mailbox's Unmatched email is listed to its owner; a matched one files", ownerSees && ePKnown?.filedId === PROS_A.id, { ownerSees, ePKnown });
  ok("PF-19mi I5 fail: an Admin holding the Unmatched key and another agent do not see it, and the Admin cannot link it (not found)",
    !adminSees && !otherSees && (await throwsCode(() => inbox.link(adminCtx, ePTwo!.unmatched!.id, { record: { kind: FO_LEAD, id: LEAD_TWO.id } }))) === "NOT_FOUND", { adminSees, otherSees });
  ok("PF-19mi I5 fail: an unknown sender in a personal mailbox is never stored (AG-10-69 rule 4)", ePUnknown === null && rp.skipped >= 1, { rp });
  ok("PF-19mi I5 pass: the firm mailbox's entries are listed to the Admin, not to an agent without the key", (await inbox.list(adminCtx)).items.some((u) => u.mailbox === "FIRM") && !(await inbox.list(agent2Ctx)).items.some((u) => u.mailbox === "FIRM"));

  // ------------------------------------------------------------------------------------------- I6: fetched twice
  const before = await db.msgEmail.count({ where: { firmId: A.id } });
  const again = await sync.syncMailbox(A.id, INFO_A);
  await db.msgMailbox.update({ where: { id: INFO_A }, data: { syncCursor: "1000" } });   // the cursor moved back to the start
  const back = await sync.syncMailbox(A.id, INFO_A);
  const twice = mail("client-a@sample.example", "info@firm-a.example");
  const [ra, rb] = await Promise.all([sync.syncMailbox(A.id, INFO_A), sync.syncMailbox(A.id, INFO_A)]);
  const after = await db.msgEmail.count({ where: { firmId: A.id } }), twiceRows = await db.msgEmail.count({ where: { mailboxId: INFO_A, providerMessageId: twice.id } });
  ok("PF-19mi I6 pass: a second run and a run from a cursor moved back bring nothing new; a new message read by two runs at once → one row",
    again.fetched === 0 && back.fetched === 0 && back.duplicate > 0 && twiceRows === 1 && after === before + 1 && ra.error === null && rb.error === null && ra.filed + rb.filed === 1 && ra.duplicate + rb.duplicate >= 1, { again, back, ra, rb, before, after });
  ok("PF-19mi I6 fail (the database refuses a second row of one provider message id)", await db.msgEmail.create({ data: { firmId: A.id, mailboxId: INFO_A, direction: "INBOUND", providerMessageId: twice.id, threadKey: "x", fromAddress: "a@sample.example", sentAt: new Date() } }).then(() => false, (e) => (e as { code?: string }).code === "P2002"));

  // ------------------------------------------------------------------------------------------- I8: firm walls
  const cross = mail("client-b@sample.example", "info@firm-a.example"), both = mail("both@sample.example", "info@firm-a.example");
  await sync.syncMailbox(A.id, INFO_A);
  const eCross = await row(INFO_A, cross.id), eBoth = await row(INFO_A, both.id);
  ok("PF-19mi I8 pass: an address on a prospect in both firms files in firm A to firm A's prospect only", eBoth?.filedId === PROS_BOTH_A.id && eBoth.firmId === A.id, eBoth);
  ok("PF-19mi I8 fail: firm B's prospect's address in firm A's mail → Unmatched in A with no suggestion; firm B holds no email at all",
    !eCross?.filedId && JSON.stringify(eCross?.unmatched?.suggestions) === "[]" && (await db.msgEmail.count({ where: { firmId: B.id } })) === 0 && (await db.msgEmail.count({ where: { filedId: PROS_B.id } })) === 0, eCross);
  ok("PF-19mi I8 fail: firm B's run over firm A's mailbox id finds nothing (not connected in B)", (await sync.syncMailbox(B.id, INFO_A)).error === "not_connected");
  ok("PF-19mi I8 fail: firm B's Admin lists none of firm A's Unmatched and cannot link one (not found)",
    (await inbox.list(ctx(B.id, ADMIN, [RESOLVE_UNMATCHED_KEY]))).items.length === 0 && (await throwsCode(() => inbox.link(ctx(B.id, ADMIN, [RESOLVE_UNMATCHED_KEY]), eCross!.unmatched!.id, { record: { kind: FO_PROSPECT, id: PROS_B.id } }))) === "NOT_FOUND");
  await sync.syncMailbox(B.id, INFO_B);
  ok("PF-19mi I8 pass: firm B's own mailbox is read in its own run (empty inbox, no error)", (await sync.syncMailbox(B.id, INFO_B)).error === null);

  // ------------------------------------------------------------------------------------------- I9: job, registry
  const clock = new FakeClock(new Date("2026-12-06T10:00:00Z")), jobs = fakeJobs(clock);
  const sync2 = new MailboxSync({ db: new Db(), port: fake, box: () => box, audit: audit as never, match: registry, files, now: () => clock.now() });
  await MailboxSync.start(jobs, sync2);
  const q1 = await sync2.queue(jobs, A.id), q2 = await sync2.queue(jobs, A.id);
  const viaJob = mail("client-a@sample.example", "info@firm-a.example");
  await jobs.runDue();
  ok("PF-19mi I9 pass: the firm's job runs its mailboxes (a new email filed) and queues once per 5-minute slot", q1.queued && !q2.queued && (await row(INFO_A, viaJob.id))?.filedId === PROS_A.id, { q1, q2 });
  const viaJob2 = mail("client-a@sample.example", "info@firm-a.example");
  await clock.advance(SYNC_EVERY_MS - 60_000); const early = await row(INFO_A, viaJob2.id);
  await clock.advance(60_000); const late = await row(INFO_A, viaJob2.id);
  ok("PF-19mi I9 fail: nothing runs before the next slot; the next run comes 5 minutes on", early === null && late?.filedId === PROS_A.id && SYNC_JOB === "messages.mailbox.sync", { early: !!early, late: !!late });
  const r2 = new MailMatchRegistry(); r2.register("front-office", fakeMailMatcher(["fo-lead"], {}));
  ok("PF-19mi I9 fail: a second module claiming a kind, or a second matcher for a module, is refused", (await throwsCode(async () => r2.register("cases", fakeMailMatcher(["fo-lead"], {})))).includes("already belongs") && (await throwsCode(async () => r2.register("front-office", fakeMailMatcher(["x"], {})))).includes("already has"));

  // PF-0c (Lead 43 on #5432): MailMatchPort's shared contract. The checker counts fakeMailMatcher as the port's fake, so it
  // gets its own call; both use the same harness (a registry and fake matchers). FrontOfficeMailMatcher is a MailMatcher, not
  // a MailMatchPort: its whole-address and open() behaviour is proved by I2, I8 and B1 M3 above, against the database.
  await runContract(mailMatchPortContract, "MailMatchRegistry", { port: () => new MailMatchRegistry(), matcher: fakeMailMatcher }, ok);
  await runContract(mailMatchPortContract, "fakeMailMatcher", { port: () => new MailMatchRegistry(), matcher: (k, b) => fakeMailMatcher(k, b) }, ok);

  // ------------------------------------------------------------------------------------------- R1: review round 1
  {
    // I1 (review r1) and N1 (review r2): a PROVIDER_ERROR on one message stops the run and keeps the cursor. During an
    // outage (the mailbox does not answer a probe) it never counts, so nothing is lost; a message refused on 3 runs
    // while the mailbox answers is passed by, and the next one files.
    const poison = mail("client-a@sample.example", "info@firm-a.example"), after1 = mail("client-a@sample.example", "info@firm-a.example");
    const { MailboxRefused } = await import("../ports/mailbox.ts");
    let down = true, poisonOn = true;
    const flaky = { ...fake, provider: fake.provider,
      async probe(c: Parameters<typeof fake.probe>[0]) { if (down) throw new MailboxRefused("PROVIDER_ERROR", "503"); return fake.probe(c); },
      async fetchMessage(c: Parameters<typeof fake.fetchMessage>[0], id: string) { if (down || (poisonOn && id === poison.id)) throw new MailboxRefused("PROVIDER_ERROR", "unreadable"); return fake.fetchMessage(c, id); } };
    const syncP = new MailboxSync({ db: new Db(), port: flaky as never, box: () => box, audit: audit as never, match: registry, files });
    const outage: string[] = [];
    for (let i = 0; i < 4; i++) outage.push(String((await syncP.syncMailbox(A.id, INFO_A)).error));
    down = false; poisonOn = false;
    const healed = await syncP.syncMailbox(A.id, INFO_A);
    ok("PF-19mi R2 N1 fail: a 4-run outage (503 on every message, the mailbox not answering) loses nothing: the cursor stays, and once it ends both emails file",
      outage.every((x) => x === "provider_error") && healed.error === null && (await row(INFO_A, poison.id))?.filedId === PROS_A.id && (await row(INFO_A, after1.id))?.filedId === PROS_A.id, { outage, healed });
    const poison2 = mail("client-a@sample.example", "info@firm-a.example"), after2 = mail("client-a@sample.example", "info@firm-a.example");
    poisonOn = true;
    const flaky2 = { ...flaky, async fetchMessage(c: Parameters<typeof fake.fetchMessage>[0], id: string) { if (id === poison2.id) throw new MailboxRefused("PROVIDER_ERROR", "unreadable"); return fake.fetchMessage(c, id); } };
    const syncQ = new MailboxSync({ db: new Db(), port: flaky2 as never, box: () => box, audit: audit as never, match: registry, files });
    const tries = [await syncQ.syncMailbox(A.id, INFO_A), await syncQ.syncMailbox(A.id, INFO_A)];
    const stuck = await row(INFO_A, after2.id);
    const third = await syncQ.syncMailbox(A.id, INFO_A);
    const mbx = await db.msgMailbox.findUnique({ where: { id: INFO_A } });
    ok("PF-19mi R1 I1 pass: a message refused on 3 runs while the mailbox answers is passed by, the next one files, and the mailbox says message_unreadable",
      tries.every((t) => t.error === "provider_error") && stuck === null && third.error === null && third.unreadable === 1 && (await row(INFO_A, after2.id))?.filedId === PROS_A.id && mbx?.lastErrorCode === "message_unreadable", { tries, third, code: mbx?.lastErrorCode });
    ok("PF-19mi R1 I1 fail: the unreadable message is not stored", (await row(INFO_A, poison2.id)) === null);
    const clean = mail("client-a@sample.example", "info@firm-a.example");
    await syncQ.syncMailbox(A.id, INFO_A);
    ok("PF-19mi R2 nit 2: the next clean run clears message_unreadable", (await db.msgMailbox.findUnique({ where: { id: INFO_A } }))?.lastErrorCode === null && (await row(INFO_A, clean.id))?.filedId === PROS_A.id);
    // L-52m break r1 M1: a sync place the provider no longer knows (Gmail 404, Graph 410) → cleared, said, and the next
    // run starts from a fresh probe; a PROVIDER_ERROR (an outage) keeps the place as before.
    let gone = true;
    const expired = { ...fake, provider: fake.provider,
      async listChanges(c: Parameters<typeof fake.listChanges>[0], cur: string) { if (gone) throw new MailboxRefused("NOT_FOUND", "gone"); return fake.listChanges(c, cur); } };
    const syncG = new MailboxSync({ db: new Db(), port: expired as never, box: () => box, audit: audit as never, match: registry, files });
    const before = (await db.msgMailbox.findUnique({ where: { id: INFO_A } }))?.syncCursor;
    const g1 = await syncG.syncMailbox(A.id, INFO_A), mid = await db.msgMailbox.findUnique({ where: { id: INFO_A } });
    gone = false;
    const g2 = await syncG.syncMailbox(A.id, INFO_A), afterRow = await db.msgMailbox.findUnique({ where: { id: INFO_A } });
    const lateMail = mail("client-a@sample.example", "info@firm-a.example");
    const g3 = await syncG.syncMailbox(A.id, INFO_A);
    ok("PF-19mi L-52m M1 pass: an expired sync place (NOT_FOUND) → the cursor cleared and sync_restarted shown; the next run probes again and syncs",
      typeof before === "string" && g1.error === "not_found" && mid?.syncCursor === null && mid.lastErrorCode === "sync_restarted" && g2.error === null && typeof afterRow?.syncCursor === "string", { before, g1, mid: { c: mid?.syncCursor, e: mid?.lastErrorCode }, g2, after: afterRow?.syncCursor });
    ok("PF-19mi L-52m M1 fail: the mailbox is not stalled: mail after the fresh probe files on the next run", g3.error === null && (await row(INFO_A, lateMail.id))?.filedId === PROS_A.id, g3);
    await db.msgMailbox.update({ where: { id: INFO_A }, data: { lastErrorCode: null } });
    // I3: an unreadable From is kept as "" (unknown sender), never the mailbox's own address.
    const odd = mail("undisclosed-recipients:;", "info@firm-a.example");
    await sync.syncMailbox(A.id, INFO_A);
    const eOdd = await row(INFO_A, odd.id);
    ok("PF-19mi R1 I3 pass: an unreadable From is stored as an unknown sender (\"\"), INBOUND, in Unmatched", eOdd?.fromAddress === "" && eOdd.direction === "INBOUND" && eOdd.unmatched?.state === "OPEN", eOdd);
    ok("PF-19mi R1 I3 fail: it is never recorded as sent by the firm's own mailbox", eOdd?.fromAddress !== "info@firm-a.example");
    // nit 3: a non-ASCII address is linked but not learned (msg_address_link holds plain ASCII), never a 500.
    const uni = mail("jos\u00e9@sample.example", "info@firm-a.example");
    await sync.syncMailbox(A.id, INFO_A);
    const eUni = await row(INFO_A, uni.id);
    const lu = await inbox.link(adminCtx, eUni!.unmatched!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id }, learnAddress: true });
    ok("PF-19mi R1 nit 3 pass/fail: a non-ASCII sender is linked (filed) but not learned, no error", lu.linked && !lu.learned && (await row(INFO_A, uni.id))?.filedId === PROS_A.id, lu);
    // I2: a run that throws still queues the firm's next run (review r2 nit 1: syncFirm itself throws here); one throwing
    // mailbox does not stop the others.
    const clock3 = new FakeClock(new Date("2026-12-07T10:00:00Z")), jobs3 = fakeJobs(clock3);
    const dbDown = { msgMailbox: { findMany: async () => { throw new Error("database down"); } } };
    const broken = new MailboxSync({ db: dbDown as never, port: fake, box: () => box, audit: audit as never, match: registry, files, now: () => clock3.now() });
    await MailboxSync.start(jobs3, broken);
    await broken.queue(jobs3, A.id);
    await jobs3.runDue();
    const keys = jobs3.jobs.map((j) => j.key), slot = Math.floor(clock3.now().getTime() / SYNC_EVERY_MS);
    ok("PF-19mi R1 I2 pass: a run that throws (the firm's mailboxes cannot be read) still queues the next slot", keys.includes(`${SYNC_JOB}:${A.id}:${slot + 1}`) && jobs3.jobs.some((j) => j.status === "failed"), keys);
    const boxDown = new MailboxSync({ db: new Db(), port: fake, box: () => { throw new Error("box down"); }, audit: audit as never, match: registry, files });
    const res = await boxDown.syncFirm(A.id);
    ok("PF-19mi R1 I2 fail: each throwing mailbox is one sync_failed result, the others still run (two mailboxes in firm A)", res.length === 2 && res.every((x) => x.error === "sync_failed"), res);
  }

  // ------------------------------------------------------------------------------------------- B1: break round 1
  {
    // M1: a NUL character in a header (PostgreSQL text cannot hold one) no longer stalls the mailbox.
    const nul = fake.deliver({ rfc_message_id: "<nul@sample.example>", in_reply_to: null, from: "client-a@sample.example", to: ["info@firm-a.example"], cc: [], subject: "Hello\u0000there", sent_at: "2026-12-06T11:00:00.000Z", text: "x" });
    const behind = mail("client-a@sample.example", "info@firm-a.example");
    const rn = await sync.syncMailbox(A.id, INFO_A);
    const eNul = await row(INFO_A, nul);
    ok("PF-19mi B1 M1 pass: an email with a NUL in its subject is stored (NUL dropped) and the email behind it files", rn.error === null && eNul?.filedId === PROS_A.id && !eNul.subject?.includes("\u0000") && (await row(INFO_A, behind.id))?.filedId === PROS_A.id, { rn });
    const nulReply = fake.deliver({ rfc_message_id: "<nr@sample.example>", in_reply_to: "<x\u0000y@evil.example>", from: "client-a@sample.example", to: ["info@firm-a.example"], cc: [], subject: "Re", sent_at: "2026-12-06T11:01:00.000Z", text: "x" });
    const behind2 = mail("client-a@sample.example", "info@firm-a.example");
    const rn2 = await sync.syncMailbox(A.id, INFO_A);
    ok("PF-19mi B2 M1 pass/fail: a NUL in In-Reply-To no longer stalls the mailbox: it files (NUL dropped) and the email behind it too", rn2.error === null && (await row(INFO_A, nulReply))?.filedId === PROS_A.id && (await row(INFO_A, behind2.id))?.filedId === PROS_A.id, rn2);
    ok("PF-19mi B1 M1 fail: a NUL inside an address is not an address", (await import("../ports/mail-match.ts")).mailAddress("a\u0000b@sample.example") === null);
    // M2: a colleague's address is never learned and never files their personal mail to a record.
    const fromColleague = mail("a-agent2@staff.example", "info@firm-a.example");
    await sync.syncMailbox(A.id, INFO_A);
    const eCol = await row(INFO_A, fromColleague.id);
    const lc = await inbox.link(adminCtx, eCol!.unmatched!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id }, learnAddress: true });
    const privateMail = mail("a-agent2@staff.example", "agent@firm-a.example");
    await sync.syncMailbox(A.id, MINE_A);
    ok("PF-19mi B1 M2 pass: linking a colleague's email files it but does not learn the staff address", lc.linked && !lc.learned && (await db.msgAddressLink.count({ where: { address: "a-agent2@staff.example" } })) === 0, lc);
    ok("PF-19mi B1 M2 fail: the colleague's next private email to a personal mailbox is not filed to the record (not stored)", (await row(MINE_A, privateMail.id)) === null);
    // break r2 m3: a staff "+tag" address is not learned either.
    const plusCol = mail("a-agent2+x@staff.example", "info@firm-a.example");
    await sync.syncMailbox(A.id, INFO_A);
    const ePlus = await row(INFO_A, plusCol.id);
    const lp = await inbox.link(adminCtx, ePlus!.unmatched!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id }, learnAddress: true });
    ok("PF-19mi B2 m3 pass/fail: a staff address with a +tag is linked but never learned", lp.linked && !lp.learned, lp);
    // fresh break M1: a "+tag" of the firm's own mailbox is never learned, and mail that only names it is not filed by it.
    const alias = mail("info+forms@firm-a.example", "info@firm-a.example");
    await sync.syncMailbox(A.id, INFO_A);
    const eAlias = await row(INFO_A, alias.id);
    const la = await inbox.link(adminCtx, eAlias!.unmatched!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id }, learnAddress: true });
    const viaAlias = fake.deliver({ rfc_message_id: "<va@sample.example>", in_reply_to: null, from: "my-friend@sample.example", to: ["agent@firm-a.example"], cc: ["info+forms@firm-a.example"], subject: "private", sent_at: "2026-12-06T11:02:00.000Z", text: "x" });
    await sync.syncMailbox(A.id, MINE_A);
    ok("PF-19mi B3 M1 pass: an email from the firm mailbox's +tag alias is OUTBOUND, linked but never learned", eAlias?.direction === "OUTBOUND" && la.linked && !la.learned && (await db.msgAddressLink.count({ where: { address: "info+forms@firm-a.example" } })) === 0, { dir: eAlias?.direction, la });
    ok("PF-19mi B3 M1 fail: a private email in a personal mailbox that only Cc's the alias is not filed or stored", (await row(MINE_A, viaAlias)) === null);
    // M3: an address learned for a record files to it only while that record is open.
    const pRel = await person(A.id, "rel-lead@sample.example"), LEAD_REL = await lead(A.id, pRel.id);
    const first = mail("relative1@sample.example", "info@firm-a.example");
    await sync.syncMailbox(A.id, INFO_A);
    await inbox.link(adminCtx, (await row(INFO_A, first.id))!.unmatched!.id, { record: { kind: FO_LEAD, id: LEAD_REL.id }, learnAddress: true });
    const whileOpen = mail("relative1@sample.example", "info@firm-a.example");
    await sync.syncMailbox(A.id, INFO_A);
    const reason = await db.foReason.findFirst({ where: { firmId: A.id, kind: "LEAD_CLOSE" } });
    await db.foLead.update({ where: { id: LEAD_REL.id }, data: { state: "CLOSED", closeReasonId: reason!.id, closeReasonKind: "LEAD_CLOSE", closedAt: new Date(), closedBy: "seed:pf19mi" } });
    const afterClose = mail("relative1@sample.example", "info@firm-a.example");
    await sync.syncMailbox(A.id, INFO_A);
    ok("PF-19mi B1 M3 pass: while the lead is open, the learned address files to it", (await row(INFO_A, whileOpen.id))?.filedId === LEAD_REL.id);
    const eAfter = await row(INFO_A, afterClose.id);
    ok("PF-19mi B1 M3 fail: once the lead is closed, the learned address no longer files: Unmatched", !eAfter?.filedId && eAfter?.unmatched?.state === "OPEN", eAfter);
  }

  // =========================================================================================== part 2: sending as the mailbox
  {
    const clock = new FakeClock(new Date()), jobs = fakeJobs(clock), consent = new ConsentStore(auditEvent, clock);
    const platformSent: string[] = [];
    /** L-52m (Lead 47 ruling 2): a provider that gives no id for a sent message (Graph's sendMail answers 202). */
    let noIdPort: MailboxPort | null = null;
    const platformEmail = { provider: "pf19mi-platform", deliver: async (_tx: unknown, r: { outboxId: string }) => { platformSent.push(r.outboxId); return { providerId: `p-${r.outboxId}` }; } };
    const messages = new Messages({ db: new Db() as never, consent, files, jobs, alerts: () => fakeAlerts(), channels: channelsOf([["EMAIL", withMailbox(platformEmail as never, { port: () => noIdPort ?? fake, box: () => box })]]), clock });
    await messages.register();
    const replies = new MailboxReplies({ db: new Db(), messages: messages as never, audit: audit as never, match: registry });
    // PF-19mi-2b: the parent's record (PROS_A) is the sending agent's own, so they may see it (the front office's rule).
    await db.foProspect.update({ where: { id: PROS_A.id }, data: { ownerStaffId: AGENT2 } });
    const SHOW = "agent/prospect:show", sendCtx = ctx(A.id, AGENT2, [SEND_EMAIL_KEY, SHOW]), ownerCtx = ctx(A.id, AGENT, []), noKeyCtx = ctx(A.id, AGENT2, [SHOW]), bCtx = ctx(B.id, ADMIN, [SEND_EMAIL_KEY, RESOLVE_UNMATCHED_KEY]);
    const outbox = (id: string) => db.msgOutbox.findUniqueOrThrow({ where: { id } });
    const words = () => { const t = `Reply text kept private ${randomBytes(6).toString("hex")}`; SECRET_WORDS.push(t); return t; };
    const status = async (f: () => Promise<unknown>) => { try { await f(); return "200"; } catch (e) { const x = e as { getStatus?: () => number; getResponse?: () => { code?: string; detail?: string } }; return `${x.getStatus?.() ?? String(e)} ${x.getResponse?.()?.code ?? ""} ${x.getResponse?.()?.detail ?? ""}`.trim(); } };

    // The parent: a client's email to info@ with an earlier chain, another outside person on To, a cousin and a colleague on Cc.
    const subject = `Biometrics - Client Test - W0${100000 + ++n}`; SECRET_WORDS.push(subject);
    const parentId = fake.deliver({ rfc_message_id: "<p2@sample.example>", in_reply_to: "<p1@sample.example>", from: "Client A <client-a@sample.example>", to: ["info@firm-a.example", "other@sample.example"],
      cc: ["Cousin <cousin@sample.example>", "a-agent@staff.example", "agent@firm-a.example"], subject, sent_at: new Date(Date.UTC(2026, 11, 6, 12, 0)).toISOString(), text: words(), thread_key: "thread-p" });
    await sync.syncMailbox(A.id, INFO_A);
    const parent = (await row(INFO_A, parentId))!;
    const sentBefore = fake.sent().length;
    const r1 = await replies.reply(sendCtx, parent.id, { text: words(), idempotencyKey: "s1" });
    await jobs.runDue();
    const out1 = fake.sent().at(-1)!, ob1 = await outbox(r1.outboxId);
    ok("PF-19mi S1 pass: a reply goes out as the mailbox with In-Reply-To the parent's Message-ID and References its chain then it, in the provider thread",
      fake.sent().length === sentBefore + 1 && out1.in_reply_to === "<p2@sample.example>" && JSON.stringify(out1.references) === JSON.stringify(["<p1@sample.example>", "<p2@sample.example>"]) && out1.thread_key === "thread-p" && ob1.state === "SENT" && platformSent.length === 0, { out1, ob1 });
    ok("PF-19mi S1 pass: to the sender, Cc the outside To and Cc kept (reply-all for outside addresses), never a firm or staff address; subject Re:",
      JSON.stringify(out1.to) === JSON.stringify(["client-a@sample.example"]) && JSON.stringify([...(out1.cc ?? [])].sort()) === JSON.stringify(["cousin@sample.example", "other@sample.example"]) && out1.subject === `Re: ${subject}` && r1.cc.length === 2, out1);
    await sync.syncMailbox(A.id, INFO_A);
    const sentRow = await db.msgEmail.findFirst({ where: { mailboxId: INFO_A, direction: "OUTBOUND", inReplyTo: "<p2@sample.example>" } });
    ok("PF-19mi S1 pass: the sent reply comes back through the sync and is filed to the parent's record (thread)", sentRow?.filedId === PROS_A.id && sentRow.filedRule === "thread", sentRow);
    const r1b = await replies.reply(sendCtx, parent.id, { text: words(), removeCc: ["Cousin@Sample.example"], idempotencyKey: "s1b" });
    await jobs.runDue();
    ok("PF-19mi S1 fail: a Cc the person removes is not sent", JSON.stringify(fake.sent().at(-1)!.cc) === JSON.stringify(["other@sample.example"]) && r1b.state === "QUEUED", fake.sent().at(-1));
    ok("PF-19mi S1 fail: a threading header with a line break (an added header) is refused by the outbox and by the port",
      !MailboxVia.safeParse({ mailboxId: INFO_A, inReplyTo: "<a@b>\r\nBcc: x@evil.example" }).success && !MailboxOutgoing.safeParse({ to: ["a@b.example"], subject: "s", text: "t", references: ["<a@b>\nBcc: x@evil.example"] }).success);

    // ---------------------------------------------------------------------------------------------- S2: the gate
    ok("PF-19mi S2 pass: the reply (TRANSACTIONAL) passed the consent gate at write and in the worker", r1.state === "QUEUED" && ob1.class === "TRANSACTIONAL" && ob1.state === "SENT");
    const n2 = fake.sent().length;
    const mk = await status(() => replies.compose(ownerCtx, MINE_A, { to: "client-a@sample.example", person: { kind: "FO_PERSON", id: pA.id }, class: "MARKETING", subject: "Sample news", text: words(), idempotencyKey: "m1" }));
    ok("PF-19mi S2 fail: MARKETING as the mailbox without the person's consent → blocked (422, nothing written, nothing sent)", mk.startsWith("422 REFUSED") && fake.sent().length === n2 && (await db.msgOutbox.count({ where: { idempotencyKey: { contains: ":m1" } } })) === 0, mk);
    const w = await db.$transaction((t) => consent.publishWording(t, { firmId: A.id, channel: "EMAIL", purpose: "MARKETING", locale: "en", text: "Sample: yes, send me news.", by: "seed:pf19mi" }));
    await db.$transaction((t) => consent.record(t, { firmId: A.id, subject: { kind: "FO_PERSON", id: pA.id }, channel: "EMAIL", purpose: "MARKETING", wordingId: w.id, source: "WEB_FORM", locale: "en", recordedKind: "SELF_SERVICE", recordedBy: "system:web-form" }));
    const mk2 = await status(() => replies.compose(ownerCtx, MINE_A, { to: "victim@other.example", person: { kind: "FO_PERSON", id: pA.id }, class: "MARKETING", subject: "Sample news", text: words(), idempotencyKey: "m2" }));
    const sv = await status(() => replies.compose(ownerCtx, MINE_A, { to: "client-a@sample.example", person: { kind: "FO_PERSON", id: pA.id }, class: "SERVICE", subject: "Sample", text: words(), idempotencyKey: "m3" }));
    ok("PF-19mi S2 fail (review 1, break m4): MARKETING with consent, or SERVICE, as the mailbox is refused: no unsubscribe link on that path yet", mk2.includes("cannot be sent as a mailbox") && sv.includes("cannot be sent as a mailbox") && fake.sent().length === n2, { mk2, sv });
    const tx1 = await replies.compose(ownerCtx, MINE_A, { to: "client-a@sample.example", class: "TRANSACTIONAL", subject: "Your appointment", text: words(), idempotencyKey: "t1" });
    await jobs.runDue();
    ok("PF-19mi S2 pass: a TRANSACTIONAL email from one's own mailbox passes the gate and is sent", tx1.state === "QUEUED" && fake.sent().length === n2 + 1 && (await outbox(tx1.outboxId)).state === "SENT", tx1);
    const again = await replies.compose(ownerCtx, MINE_A, { to: "client-a@sample.example", class: "TRANSACTIONAL", subject: "Your appointment", text: "other words", idempotencyKey: "t1" });
    await jobs.runDue();
    ok("PF-19mi S2 pass: the same key twice → one message (the first row answered)", again.repeated && again.outboxId === tx1.outboxId && fake.sent().length === n2 + 1);
    // L-52m (Lead 47 ruling 2): a provider that gives no id → SENT with no id stored, never a made-up one; with an id, kept.
    noIdPort = { ...fake, async send(c, m) { await fake.send(c, m); return { provider_message_id: null }; } };
    const noId = await replies.compose(ownerCtx, MINE_A, { to: "client-a@sample.example", class: "TRANSACTIONAL", subject: "Your appointment", text: words(), idempotencyKey: "t-noid" });
    await jobs.runDue();
    noIdPort = null;
    const noIdRow = await outbox(noId.outboxId), noIdEvent = await db.msgEvent.findFirst({ where: { outboxId: noId.outboxId, kind: "SENT" } });
    ok("PF-19mi S5 pass (L-52m ruling 2): a send the provider answers with no id → SENT, the provider id stored as null (outbox and event), never made up",
      noIdRow.state === "SENT" && noIdRow.providerId === null && noIdEvent !== null && noIdEvent.providerEventId === null && fake.sent().length === n2 + 2, { noIdRow, noIdEvent });
    ok("PF-19mi S5 fail (L-52m ruling 2): a send with the provider's id keeps that id", typeof (await outbox(tx1.outboxId)).providerId === "string" && ((await outbox(tx1.outboxId)).providerId ?? "").startsWith("fake-msg-"));
    await db.msgSuppression.create({ data: { firmId: A.id, channel: "EMAIL", address: "cousin@sample.example", reason: "HARD_BOUNCE", createdBy: "seed:pf19mi" } });
    const n3 = fake.sent().length;
    const sup = await replies.reply(sendCtx, parent.id, { text: words(), idempotencyKey: "s2-sup" });
    await jobs.runDue();
    ok("PF-19mi S2 fail: a suppressed address on Cc stops the whole reply at write (SUPPRESSED: HARD_BOUNCE), nothing sent", sup.state === "SUPPRESSED" && sup.reason === "SUPPRESSED: HARD_BOUNCE" && fake.sent().length === n3, sup);
    await db.msgSuppression.deleteMany({ where: { firmId: A.id, address: "cousin@sample.example" } });
    const late = await replies.reply(sendCtx, parent.id, { text: words(), idempotencyKey: "s2-late" });
    await db.msgSuppression.create({ data: { firmId: A.id, channel: "EMAIL", address: "other@sample.example", reason: "COMPLAINT", createdBy: "seed:pf19mi" } });
    await jobs.runDue();
    const lateRow = await outbox(late.outboxId);
    ok("PF-19mi S2 fail: a Cc suppressed after the write is stopped again by the worker's gate, nothing sent", late.state === "QUEUED" && lateRow.state === "SUPPRESSED" && lateRow.stateReason === "SUPPRESSED: COMPLAINT" && fake.sent().length === n3, lateRow);
    await db.msgSuppression.deleteMany({ where: { firmId: A.id, address: "other@sample.example" } });
    const mkCc = await status(() => db.$transaction((t) => messages.send(t, { firmId: A.id, person: { kind: "FO_PERSON", id: pA.id }, channel: "EMAIL", class: "MARKETING", address: "client-a@sample.example", content: { subject: "News", text: "x" }, idempotencyKey: "mk-cc", mailbox: { mailboxId: INFO_A, cc: ["other@sample.example"] } })));
    const mkAtt = await status(() => db.$transaction((t) => messages.send(t, { firmId: A.id, channel: "EMAIL", class: "TRANSACTIONAL", address: "client-a@sample.example", content: { subject: "Doc", text: "x" }, attachments: ["x/y.pdf"], idempotencyKey: "mk-att", mailbox: { mailboxId: INFO_A } })));
    ok("PF-19mi S2 fail: MARKETING with Cc, or an attachment, as the mailbox is refused before anything is written", mkCc.includes("cannot be sent as a mailbox") && mkAtt.includes("no attachment") && (await db.msgOutbox.count({ where: { idempotencyKey: { in: ["mk-cc", "mk-att"] } } })) === 0, { mkCc, mkAtt });

    // ---------------------------------------------------------------------------------------------- S3: who may send
    const mineId = mail("client-a@sample.example", "agent@firm-a.example").id;
    const strangerId = fake.deliver({ rfc_message_id: "<st@sample.example>", in_reply_to: null, from: "two@sample.example", to: ["agent@firm-a.example"], cc: [], subject: "s", sent_at: new Date(Date.UTC(2026, 11, 6, 12, 5)).toISOString(), text: "x" });
    await sync.syncMailbox(A.id, MINE_A);
    const mine = (await row(MINE_A, mineId))!, minesUnfiled = (await row(MINE_A, strangerId))!;
    const n4 = fake.sent().length;
    const own = await replies.reply(ownerCtx, mine.id, { text: words(), idempotencyKey: "s3-own" });
    await jobs.runDue();
    ok("PF-19mi S3 pass: the owner replies from their own mailbox (no key needed), sent as that mailbox", own.state === "QUEUED" && fake.sent().length === n4 + 1 && (await outbox(own.outboxId)).state === "SENT");
    const colleague = await status(() => replies.reply(sendCtx, mine.id, { text: "x", idempotencyKey: "s3-col" }));
    const colleagueUnfiled = await status(() => replies.reply(ctx(A.id, ADMIN, [SEND_EMAIL_KEY, RESOLVE_UNMATCHED_KEY]), minesUnfiled.id, { text: "x", idempotencyKey: "s3-colu" }));
    ok("PF-19mi S3 fail: a colleague's own mailbox → 403 in the concept's words; its unfiled mail → 404, even to an Admin", colleague.startsWith("403 COLLEAGUE_MAILBOX") && colleague.includes(COLLEAGUE_MAILBOX) && colleagueUnfiled.startsWith("404"), { colleague, colleagueUnfiled });
    const noKey = await status(() => replies.reply(noKeyCtx, parent.id, { text: "x", idempotencyKey: "s3-nokey" }));
    const otherFirm = await status(() => replies.reply(bCtx, parent.id, { text: "x", idempotencyKey: "s3-b" }));
    const bCompose = await status(() => replies.compose(bCtx, INFO_A, { to: "client-a@sample.example", class: "TRANSACTIONAL", subject: "s", text: "x", idempotencyKey: "s3-bc" }));
    ok("PF-19mi S3 fail: a firm mailbox without agent/communication:send-email → 403; firm B replying to or sending as firm A's → 404", noKey.startsWith("403 FORBIDDEN") && otherFirm.startsWith("404") && bCompose.startsWith("404") && fake.sent().length === n4 + 1, { noKey, otherFirm, bCompose });
    const queued = await replies.reply(sendCtx, parent.id, { text: words(), idempotencyKey: "s3-gone" });
    await db.msgMailbox.update({ where: { id: INFO_A }, data: { status: "FAILED" } });
    await jobs.runDue();
    const goneRow = await outbox(queued.outboxId);
    const refusedNow = await status(() => replies.reply(sendCtx, parent.id, { text: "x", idempotencyKey: "s3-gone2" }));
    ok("PF-19mi S3 fail: a mailbox no longer connected → 409 for a new reply; a queued one is a counted try, never sent another way", refusedNow.startsWith("409 MAILBOX_NOT_CONNECTED") && goneRow.state === "QUEUED" && /^send failed: try 1 of \d+$/.test(goneRow.stateReason ?? "") && fake.sent().length === n4 + 1 && platformSent.length === 0, { refusedNow, goneRow });
    await db.msgMailbox.update({ where: { id: INFO_A }, data: { status: "CONNECTED" } });
    ok("PF-19mi S3 pass: each send writes one mail.sent audit line of ids only", audit.entries.filter((e: { action: string }) => e.action === MAIL_SENT).length >= 6 && !JSON.stringify(audit.entries.filter((e: { action: string }) => e.action === MAIL_SENT)).includes("@"));

    // ---------------------------------------------------------------------------------------------- round 1 (review, break)
    // Review 2: an unfiled email in a firm mailbox is seen (and answered) only with the Unmatched key.
    const lone = fake.deliver({ rfc_message_id: "<lone@sample.example>", in_reply_to: null, from: "stranger@other.example", to: ["info@firm-a.example"], cc: [], subject: "s", sent_at: new Date(Date.UTC(2026, 11, 6, 13, 0)).toISOString(), text: "x" });
    await sync.syncMailbox(A.id, INFO_A);
    const loneRow = (await row(INFO_A, lone))!;
    const n5 = fake.sent().length;
    const sendOnly = await status(() => replies.reply(sendCtx, loneRow.id, { text: "x", idempotencyKey: "r2" }));
    const both = await replies.reply(ctx(A.id, AGENT2, [SEND_EMAIL_KEY, RESOLVE_UNMATCHED_KEY]), loneRow.id, { text: words(), idempotencyKey: "r2b" });
    await jobs.runDue();
    ok("PF-19mi R1 review 2 fail/pass: an unfiled firm email → 404 with the send key alone (nothing sent); with the Unmatched key too it is answered", !loneRow.filedId && sendOnly.startsWith("404") && both.state === "QUEUED" && fake.sent().length === n5 + 1 && JSON.stringify(fake.sent().at(-1)!.to) === JSON.stringify(["stranger@other.example"]), { sendOnly, both });
    // Break M1: more than 50 outside people → 422 in words, never a 500; removing enough lets it go.
    const many = Array.from({ length: 60 }, (_, i) => `p${i}@many.example`);
    const crowd = fake.deliver({ rfc_message_id: "<crowd@sample.example>", in_reply_to: null, from: "client-a@sample.example", to: ["info@firm-a.example"], cc: many, subject: "s", sent_at: new Date(Date.UTC(2026, 11, 6, 13, 1)).toISOString(), text: "x" });
    await sync.syncMailbox(A.id, INFO_A);
    const crowdRow = (await row(INFO_A, crowd))!;
    const tooMany = await status(() => replies.reply(sendCtx, crowdRow.id, { text: "x", idempotencyKey: "m1-60" }));
    const trimmed = await replies.reply(sendCtx, crowdRow.id, { text: words(), removeCc: many.slice(0, 10), idempotencyKey: "m1-50" });
    ok("PF-19mi R1 break M1 fail/pass: 60 outside people on Cc → 422 TOO_MANY_CC in words (no 500); with 10 removed the reply is written", tooMany.startsWith("422 TOO_MANY_CC") && tooMany.includes("Remove 10") && trimmed.state === "QUEUED" && trimmed.cc.length === 50, { tooMany, trimmed: trimmed.cc.length });
    // Break m1, m2, m7: the key is the email's; a display-name removeCc is read; an unreadable one, or blank words, is refused.
    const sameKeyOther = await replies.reply(sendCtx, crowdRow.id, { text: words(), removeCc: many.slice(0, 10), idempotencyKey: "s1" });
    const named = await replies.reply(sendCtx, parent.id, { text: words(), removeCc: ["Cousin <Cousin@Sample.example>"], idempotencyKey: "m2-named" });
    const badRemove = await status(() => replies.reply(sendCtx, parent.id, { text: "x", removeCc: ["not an address"], idempotencyKey: "m2-bad" }));
    const blank = await status(() => replies.reply(sendCtx, parent.id, { text: "   ", idempotencyKey: "m7" }));
    ok("PF-19mi R1 break m1/m2/m7: a key reused on another email is a new message; \"Cousin <cousin@…>\" is removed; an unreadable removeCc or blank words → 422",
      !sameKeyOther.repeated && sameKeyOther.outboxId !== r1.outboxId && JSON.stringify(named.cc) === JSON.stringify(["other@sample.example"]) && badRemove.startsWith("422") && blank.startsWith("422"), { sameKeyOther: sameKeyOther.repeated, named: named.cc, badRemove, blank });
    // Break m3, m8: an email we sent with a colleague first on To is answered to the outside recipient; a long subject is cut whole.
    const sentByUs = await db.msgEmail.create({ data: { firmId: A.id, mailboxId: INFO_A, direction: "OUTBOUND", providerMessageId: "manual-out-1", rfcMessageId: "<out1@sample.example>", threadKey: "thread-out1", fromAddress: "info@firm-a.example",
      toAddresses: ["a-agent@staff.example", "client-a@sample.example"], subject: `${"x".repeat(195)}\u{1F600}`, sentAt: new Date(), filedKind: FO_PROSPECT, filedId: PROS_A.id, filedBy: "RULE", filedRule: "prospect-address", filedAt: new Date() } });
    const toOutside = await replies.reply(sendCtx, sentByUs.id, { text: words(), idempotencyKey: "m3" });
    await jobs.runDue();
    const outM3 = fake.sent().at(-1)!;
    ok("PF-19mi R1 break m3/m8: a reply to our own email goes to its first outside recipient; the subject is cut without splitting a character", toOutside.to === "client-a@sample.example" && outM3.subject === `Re: ${"x".repeat(195)}` && !/[\uD800-\uDFFF]/.test(outM3.subject), { to: toOutside.to, len: outM3.subject.length });
    // Break M2: a disconnect is final and a reconnect is a new row; a reply to an earlier email goes out from the new row.
    await db.msgMailbox.update({ where: { id: INFO_A }, data: { status: "DISCONNECTED", credential: null, isMain: false } });
    const stale = await status(() => replies.reply(sendCtx, parent.id, { text: "x", idempotencyKey: "m2-stale" }));
    const INFO_A2 = await connect(A.id, "info@firm-a.example", null);
    const n6 = fake.sent().length;
    const afterReconnect = await replies.reply(sendCtx, parent.id, { text: words(), idempotencyKey: "m2-again" });
    await jobs.runDue();
    const via2 = JSON.parse(new TextDecoder().decode((await files.get(A.id, `msg/${A.id}/outbox/${afterReconnect.outboxId}.json`))!.bytes)) as { mailbox?: { mailboxId: string } };
    ok("PF-19mi R1 break M2 fail/pass: disconnected with no live row → 409 that says where to connect; after a reconnect the reply goes out from the new row of the same address",
      stale.startsWith("409 MAILBOX_NOT_CONNECTED") && stale.includes("Settings → Connections") && afterReconnect.state === "QUEUED" && via2.mailbox?.mailboxId === INFO_A2 && fake.sent().length === n6 + 1, { stale, via: via2.mailbox?.mailboxId });

    // ---------------------------------------------------------------------------------------------- PF-19mi-2b (Lead 48 on #5612)
    // Question 2: a filed email is answered only by someone who may see its record (the front office's own-versus-all rule).
    const nV = fake.sent().length, nVrows = await db.msgOutbox.count();
    const notMine = await status(() => replies.reply(ctx(A.id, AGENT, [SEND_EMAIL_KEY, SHOW]), parent.id, { text: "x", idempotencyKey: "v-1" }));
    const rowsAfterRefusal = await db.msgOutbox.count();
    const viewAll = await replies.reply(ctx(A.id, AGENT, [SEND_EMAIL_KEY, SHOW, "agent/prospect:view.all"]), parent.id, { text: words(), idempotencyKey: "v-2" });
    ok("PF-19mi-2b V1 fail/pass: the send key without sight of the email's prospect → 404, nothing written; with agent/prospect:view.all (everyone sees all on) it is answered",
      notMine.startsWith("404") && rowsAfterRefusal === nVrows && viewAll.state === "QUEUED" && fake.sent().length === nV, { notMine, viewAll: viewAll.state });
    const orphan = await db.msgEmail.create({ data: { firmId: A.id, mailboxId: INFO_A2, direction: "INBOUND", providerMessageId: "manual-case-1", rfcMessageId: "<case1@sample.example>", threadKey: "thread-case1", fromAddress: "client-a@sample.example",
      toAddresses: ["info@firm-a.example"], subject: "s", sentAt: new Date(), filedKind: "case", filedId: crypto.randomUUID(), filedBy: "RULE", filedRule: "case-reference", filedAt: new Date() } });
    const noOwner = await status(() => replies.reply(ctx(A.id, ADMIN, [SEND_EMAIL_KEY, SHOW, RESOLVE_UNMATCHED_KEY, "agent/prospect:view.all"]), orphan.id, { text: "x", idempotencyKey: "v-3" }));
    ok("PF-19mi-2b V2 fail: an email filed to a record kind no module answers for (a case, before the case side registers) → 404 even to an Admin; the owner's own mailbox is not asked (S3 own passed on a prospect they do not own)",
      noOwner.startsWith("404") && own.state === "QUEUED", noOwner);
    // Question 3: a +tag form of a suppressed address is refused, on Cc and on To, at write and in the worker.
    await db.msgSuppression.create({ data: { firmId: A.id, channel: "EMAIL", address: "supp@sample.example", reason: "COMPLAINT", createdBy: "seed:pf19mi" } });
    const tagged = fake.deliver({ rfc_message_id: "<tag@sample.example>", in_reply_to: null, from: "client-a@sample.example", to: ["info@firm-a.example"], cc: ["supp+1@sample.example"], subject: "s", sent_at: new Date(Date.UTC(2026, 11, 6, 13, 2)).toISOString(), text: "x" });
    const taggedTo = fake.deliver({ rfc_message_id: "<tag2@sample.example>", in_reply_to: null, from: "Supp <SUPP+news@sample.example>", to: ["info@firm-a.example"], cc: [], subject: "s", sent_at: new Date(Date.UTC(2026, 11, 6, 13, 3)).toISOString(), text: "x" });
    const plainCc = fake.deliver({ rfc_message_id: "<tag3@sample.example>", in_reply_to: null, from: "client-a@sample.example", to: ["info@firm-a.example"], cc: ["supply+1@sample.example"], subject: "s", sent_at: new Date(Date.UTC(2026, 11, 6, 13, 4)).toISOString(), text: "x" });
    await jobs.runDue();   // V1's reply goes first, so the counts below are this test's alone
    await sync.syncMailbox(A.id, INFO_A2);
    const rowsT = await Promise.all([tagged, taggedTo, plainCc].map((x) => row(INFO_A2, x)));
    const nT = fake.sent().length;
    const supCc = await replies.reply(sendCtx, rowsT[0]!.id, { text: words(), idempotencyKey: "t-cc" });
    const supTo = await replies.reply(ctx(A.id, AGENT2, [SEND_EMAIL_KEY, RESOLVE_UNMATCHED_KEY]), rowsT[1]!.id, { text: words(), idempotencyKey: "t-to" });
    const other = await replies.reply(sendCtx, rowsT[2]!.id, { text: words(), idempotencyKey: "t-ok" });
    await jobs.runDue();
    ok("PF-19mi-2b T1 fail/pass: supp+1@ on Cc, or SUPP+news@ as the To, of a suppressed supp@ → SUPPRESSED: COMPLAINT, nothing sent; supply+1@ (another address) is sent",
      supCc.state === "SUPPRESSED" && supCc.reason === "SUPPRESSED: COMPLAINT" && supTo.state === "SUPPRESSED" && other.state === "QUEUED" && fake.sent().length === nT + 1, { supCc, supTo, other: other.state });
    const lateTag = await replies.reply(sendCtx, rowsT[2]!.id, { text: words(), idempotencyKey: "t-late" });
    await db.msgSuppression.create({ data: { firmId: A.id, channel: "EMAIL", address: "supply@sample.example", reason: "HARD_BOUNCE", createdBy: "seed:pf19mi" } });
    const nT2 = fake.sent().length;
    await jobs.runDue();
    const lateTagRow = await outbox(lateTag.outboxId);
    ok("PF-19mi-2b T2 fail: a +tag Cc whose plain address is suppressed after the write is stopped by the worker's gate",
      lateTag.state === "QUEUED" && lateTagRow.state === "SUPPRESSED" && lateTagRow.stateReason === "SUPPRESSED: HARD_BOUNCE" && fake.sent().length === nT2, lateTagRow);
    ok("PF-19mi-2b T3 pass/fail: the +tag-free form is asked for the To and each Cc; an address with no tag, or a + in the domain, adds nothing",
      JSON.stringify(mailboxGateAddresses("A+x@s.example", ["b+y@s.example", "c@s.example"])) === JSON.stringify(["b+y@s.example", "c@s.example", "a@s.example", "b@s.example"]) && untaggedAddress("plain@s.example") === null && untaggedAddress("+x@s.example") === null);
    await db.msgSuppression.deleteMany({ where: { firmId: A.id, address: { in: ["supp@sample.example", "supply@sample.example"] } } });
    // Review nit B: a repeat answers whom the first send was written to, not the repeat's own request.
    const firstSend = await replies.reply(sendCtx, parent.id, { text: words(), idempotencyKey: "b-1" });
    const repeat = await replies.reply(sendCtx, parent.id, { text: "x", removeCc: ["other@sample.example"], idempotencyKey: "b-1" });
    ok("PF-19mi-2b B1 fail/pass: the same key again with a Cc removed answers the stored Cc (both people), repeated, one row",
      repeat.repeated && repeat.outboxId === firstSend.outboxId && JSON.stringify([...repeat.cc].sort()) === JSON.stringify(["cousin@sample.example", "other@sample.example"]) && repeat.to === "client-a@sample.example", { repeat });
    await jobs.runDue();
    // Break m10: a reply queued before a disconnect and reconnect is sent from the new row.
    const queuedM10 = await replies.reply(sendCtx, parent.id, { text: words(), idempotencyKey: "m10" });
    await db.msgMailbox.update({ where: { id: INFO_A2 }, data: { status: "DISCONNECTED", credential: null, isMain: false } });
    const INFO_A3 = await connect(A.id, "info@firm-a.example", null);
    const n10 = fake.sent().length;
    await jobs.runDue();
    ok("PF-19mi-2b M10 fail/pass: queued, then disconnected and reconnected → sent once from the live row of the same address (not a counted failure)",
      (await outbox(queuedM10.outboxId)).state === "SENT" && fake.sent().length === n10 + 1 && platformSent.length === 0, await outbox(queuedM10.outboxId));
    // Break m11: removeCc reaches every outside address a synced email can hold (1,000).
    ok("PF-19mi-2b M11 pass/fail: removeCc takes 1,000 addresses and refuses 1,001",
      ReplyBody.safeParse({ text: "x", removeCc: Array.from({ length: 1000 }, (_, i) => `r${i}@s.example`), idempotencyKey: "k" }).success && !ReplyBody.safeParse({ text: "x", removeCc: Array.from({ length: 1001 }, (_, i) => `r${i}@s.example`), idempotencyKey: "k" }).success);
    // Break m12: the address is now a colleague's own mailbox: the 409 says so instead of "Connect it again".
    await db.msgMailbox.update({ where: { id: INFO_A3 }, data: { status: "DISCONNECTED", credential: null, isMain: false } });
    const elsewhere = await status(() => replies.reply(sendCtx, parent.id, { text: "x", idempotencyKey: "m12" }));
    const INFO_PERSONAL = await connect(A.id, "info@firm-a.example", AGENT);
    const taken = await status(() => replies.reply(sendCtx, parent.id, { text: "x", idempotencyKey: "m12b" }));
    const takenCompose = await status(() => replies.compose(sendCtx, INFO_A3, { to: "client-a@sample.example", class: "TRANSACTIONAL", subject: "s", text: "x", idempotencyKey: "m12c" }));
    ok("PF-19mi-2b M12 fail/pass: no live row → \"Connect it again\"; the address now another mailbox's → 409 MAILBOX_ADDRESS_ELSEWHERE that names no one and does not promise a reconnect",
      elsewhere.startsWith("409 MAILBOX_NOT_CONNECTED") && taken.startsWith("409 MAILBOX_ADDRESS_ELSEWHERE") && taken.includes(ADDRESS_ELSEWHERE) && !taken.includes("Connect it again") && !taken.includes("agent") && takenCompose.startsWith("409 MAILBOX_ADDRESS_ELSEWHERE"), { elsewhere, taken, takenCompose });
    await db.msgMailbox.update({ where: { id: INFO_PERSONAL }, data: { status: "DISCONNECTED", credential: null } });
    const INFO_A4 = await connect(A.id, "info@firm-a.example", null);
    // Review 2b Important: the lead half of the rule (Leads.visible: own, all, or unassigned with view.all or assign; an
    // owner no longer active counts as none), on an email filed to a lead by the real front-office matcher.
    const pLx = await person(A.id, "lead-x@sample.example"), LEAD_X = await lead(A.id, pLx.id);
    await db.foLead.update({ where: { id: LEAD_X.id }, data: { ownerStaffId: ADMIN } });
    const lx = mail("lead-x@sample.example", "info@firm-a.example");
    await sync.syncMailbox(A.id, INFO_A4);
    const leadMail = (await row(INFO_A4, lx.id))!;
    const nL = await db.msgOutbox.count();
    const notOwner = await status(() => replies.reply(ctx(A.id, AGENT2, [SEND_EMAIL_KEY, SHOW, "agent/prospect:assign"]), leadMail.id, { text: "x", idempotencyKey: "l-1" }));
    const noShow = await status(() => replies.reply(ctx(A.id, ADMIN, [SEND_EMAIL_KEY, "agent/prospect:view.all"]), leadMail.id, { text: "x", idempotencyKey: "l-2" }));
    const nL2 = await db.msgOutbox.count();
    const byOwner = await replies.reply(ctx(A.id, ADMIN, [SEND_EMAIL_KEY, SHOW]), leadMail.id, { text: words(), idempotencyKey: "l-3" });
    await db.platformStaff.update({ where: { id: ADMIN }, data: { status: "DEACTIVATED" } });
    const assignAfter = await replies.reply(ctx(A.id, AGENT2, [SEND_EMAIL_KEY, SHOW, "agent/prospect:assign"]), leadMail.id, { text: words(), idempotencyKey: "l-4" });
    const plainAfter = await status(() => replies.reply(ctx(A.id, AGENT, [SEND_EMAIL_KEY, SHOW]), leadMail.id, { text: "x", idempotencyKey: "l-5" }));
    await db.platformStaff.update({ where: { id: ADMIN }, data: { status: "ACTIVE" } });
    ok("PF-19mi-2b V3 fail/pass: an email filed to a lead owned by someone else → 404 even with assign, and without agent/prospect:show → 404 even to its owner, nothing written; the owner answers it",
      leadMail.filedKind === FO_LEAD && leadMail.filedId === LEAD_X.id && notOwner.startsWith("404") && noShow.startsWith("404") && nL2 === nL && byOwner.state === "QUEUED", { notOwner, noShow, byOwner: byOwner.state });
    ok("PF-19mi-2b V3 pass/fail: once its owner is deactivated the lead is unassigned: answered with agent/prospect:assign, still 404 without assign or view.all",
      assignAfter.state === "QUEUED" && plainAfter.startsWith("404"), { assignAfter: assignAfter.state, plainAfter });
    const PROS_A_REC = { kind: FO_PROSPECT, id: PROS_A.id };
    const fom = new FrontOfficeMailMatcher(new Db()), seer = { firmId: A.id, staffId: ADMIN, keys: [SHOW, "agent/prospect:view.all"] };
    ok("PF-19mi-2b V4 pass/fail: the real matcher sees an existing lead and prospect with view.all; a lead or prospect that does not exist, or another firm's, is not visible",
      (await fom.visible(seer, [{ kind: FO_LEAD, id: LEAD_X.id }])).length === 1 && (await fom.visible(seer, [PROS_A_REC])).length === 1 && (await fom.visible(seer, [{ kind: FO_LEAD, id: crypto.randomUUID() }])).length === 0
      && (await fom.visible(seer, [{ kind: FO_PROSPECT, id: crypto.randomUUID() }])).length === 0 && (await fom.visible(seer, [{ kind: FO_PROSPECT, id: PROS_B.id }])).length === 0);
    await jobs.runDue();

    // ---------------------------------------------------------------------------------------------- S4: Gmail's raw message
    let raw = "", sentBody: Record<string, unknown> = {};
    const stub = (async (_url: string, init?: { body?: string }) => { sentBody = JSON.parse(init?.body ?? "{}"); raw = Buffer.from(String(sentBody.raw), "base64url").toString("utf8"); return new Response(JSON.stringify({ id: "g1", threadId: "t1" }), { status: 200 }); }) as never;
    const gmail = new GmailMailbox({ clientId: "c", clientSecret: new Secret("c", "s"), redirectUri: "https://x.example/cb", box, fetch: stub });
    const tokens = { access_token: "a", refresh_token: "r", expires_at: new Date(Date.now() + 3600_000).toISOString() };
    await gmail.send({ tokens }, { to: ["client-a@sample.example"], cc: ["cousin@sample.example"], subject: "Re: x", text: "t", in_reply_to: "<p2@sample.example>", references: ["<p1@sample.example>", "<p2@sample.example>"], thread_key: "thread-p" });
    ok("PF-19mi S4 pass: Gmail's raw message carries In-Reply-To, the whole References chain and Cc, sent in the thread",
      /\r\nIn-Reply-To: <p2@sample\.example>\r\n/.test(raw) && /\r\nReferences: <p1@sample\.example>\r\n <p2@sample\.example>\r\n/.test(raw) && raw.split("\r\n").every((l) => l.length <= 998) && /\r\nCc: cousin@sample\.example\r\n/.test(raw) && sentBody.threadId === "thread-p", raw.split("\r\n\r\n")[0]);
    await gmail.send({ tokens }, { to: ["client-a@sample.example"], subject: "New", text: "t" });
    const bad = await status(() => gmail.send({ tokens }, { to: ["client-a@sample.example"], subject: "s", text: "t", in_reply_to: "<a@b>\r\nBcc: x@evil.example" }));
    ok("PF-19mi S4 fail: a new email has no In-Reply-To, References, Cc or thread; a header with a line break never reaches Gmail", !/In-Reply-To|References|\r\nCc:/.test(raw) && sentBody.threadId === undefined && bad !== "200" && !raw.includes("evil"), { head: raw.split("\r\n\r\n")[0], bad });
    const longCc = Array.from({ length: 50 }, (_, i) => `${"c".repeat(60)}${i}@sample.example`);
    await gmail.send({ tokens }, { to: ["client-a@sample.example"], cc: longCc, subject: "Re: x", text: "t", in_reply_to: `<${"i".repeat(981)}@x>` });
    ok("PF-19mi-2b N1 pass/fail: a Cc of 50 long addresses is folded one a line, every header line at most 998; a 985-character Message-ID is taken, 986 refused",
      raw.split("\r\n").every((l) => l.length <= 998) && raw.includes(`Cc: ${longCc[0]},\r\n ${longCc[1]}`) && MessageIdHeader.safeParse(`<${"i".repeat(981)}@x>`).success && !MessageIdHeader.safeParse(`<${"i".repeat(982)}@x>`).success);
    const n7 = fake.sent().length;
    const plain = await db.$transaction((t) => messages.send(t, { firmId: A.id, channel: "EMAIL", class: "TRANSACTIONAL", address: "client-a@sample.example", content: { subject: "Hello", text: "x" }, idempotencyKey: "plain" }));
    await messages.dispatch(A.id, [plain.outboxId]); await jobs.runDue();
    ok("PF-19mi S4 pass: a message that names no mailbox still goes by the platform's email adapter, not the mailbox", platformSent.includes(plain.outboxId) && fake.sent().length === n7);
  }

  // ------------------------------------------------------------------------------------------- Part 3
  {
    // N1: the record owner's notice (AG-10-11, AG-10-69).
    // The firm's live main mailbox (R1 break M2 disconnected the first one and connected the address again as a new row).
    const INFO_L = (await db.msgMailbox.findFirst({ where: { firmId: A.id, ownerStaffId: null, status: "CONNECTED" }, orderBy: { createdAt: "desc" } }))!.id;
    const MINE2 = await connect(A.id, "agent2@firm-a.example", AGENT2);
    const pOwned = await person(A.id, "owned@sample.example"), PROS_OWNED = await prospect(A.id, pOwned.id);
    const pFree = await person(A.id, "unassigned@sample.example"); await prospect(A.id, pFree.id);
    const pGone = await person(A.id, "gone-owner@sample.example"), PROS_GONE = await prospect(A.id, pGone.id);
    const GONE = await staff(A.id, "a-gone", "CASE_OFFICER");
    await db.foProspect.update({ where: { id: PROS_OWNED.id }, data: { ownerStaffId: AGENT2 } });
    await db.foProspect.update({ where: { id: PROS_GONE.id }, data: { ownerStaffId: GONE } });
    await db.platformStaff.update({ where: { id: GONE }, data: { status: "DEACTIVATED" } });
    const notes = fakeNotifications();
    const syncN = new MailboxSync({ db: new Db(), port: fake, box: () => box, audit: audit as never, match: registry, files, notifications: notes });
    const toInfo = mail("owned@sample.example", "info@firm-a.example");
    await syncN.syncMailbox(A.id, INFO_L);
    const told = notes.sent();
    ok("PF-19mi N1 pass: an email filed by rule in the firm mailbox tells the prospect's owner (lead-replied, item: the prospect)",
      (await row(INFO_L, toInfo.id))?.filedId === PROS_OWNED.id && told.length === 1 && told[0]!.staffId === AGENT2 && told[0]!.kind === NOTIFICATION_KIND.LEAD_REPLIED && told[0]!.item.kind === "prospect" && told[0]!.item.id === PROS_OWNED.id, told);
    const notes2 = fakeNotifications();
    const syncN2 = new MailboxSync({ db: new Db(), port: fake, box: () => box, audit: audit as never, match: registry, files, notifications: notes2 });
    const toOwn = mail("owned@sample.example", "agent2@firm-a.example"), toFree = mail("unassigned@sample.example", "info@firm-a.example"), toGone = mail("gone-owner@sample.example", "info@firm-a.example");
    const weSent = mail("info@firm-a.example", "owned@sample.example");
    await syncN2.syncMailbox(A.id, MINE2); await syncN2.syncMailbox(A.id, INFO_L);
    const filedAll = [await row(MINE2, toOwn.id), await row(INFO_L, toFree.id), await row(INFO_L, toGone.id), await row(INFO_L, weSent.id)];
    ok("PF-19mi N1 fail: in the owner's own mailbox, for an Unassigned record, for a deactivated owner and for an email we sent, filing is silent",
      filedAll.every((e) => !!e?.filedId) && filedAll[3]!.direction === "OUTBOUND" && notes2.sent().length === 0, { sent: notes2.sent(), filed: filedAll.map((e) => e?.filedId ?? null) });
    const syncOffLater = async () => { await new MailboxSync({ db: new Db(), port: fake, box: () => box, audit: audit as never, match: registry, files }).syncMailbox(A.id, INFO_L); };
    // Review r1 I3: a lead rung (item: the lead) and a closed lead (no owner answered, nothing told).
    const pLead = await person(A.id, "lead-owned@sample.example"), LEAD_OWNED = await lead(A.id, pLead.id);
    await db.foLead.update({ where: { id: LEAD_OWNED.id }, data: { ownerStaffId: AGENT2 } });
    const pShut = await person(A.id, "shut-lead@sample.example"), LEAD_SHUT = await lead(A.id, pShut.id, "CLOSED");
    await db.foLead.update({ where: { id: LEAD_SHUT.id }, data: { ownerStaffId: AGENT2 } });
    const notesL = fakeNotifications();
    const syncL = new MailboxSync({ db: new Db(), port: fake, box: () => box, audit: audit as never, match: registry, files, notifications: notesL });
    const toLead = mail("lead-owned@sample.example", "info@firm-a.example"), toShut = mail("shut-lead@sample.example", "info@firm-a.example");
    await syncL.syncMailbox(A.id, INFO_L);
    const toldL = notesL.sent(), foM = registry.ownerOf(FO_LEAD)!;
    ok("PF-19mi N1 pass (review r1 I3): an email filed to an OPEN lead tells the lead's owner (lead-replied, item: the lead)",
      (await row(INFO_L, toLead.id))?.filedId === LEAD_OWNED.id && toldL.length === 1 && toldL[0]!.staffId === AGENT2 && toldL[0]!.kind === NOTIFICATION_KIND.LEAD_REPLIED && toldL[0]!.item.kind === "lead" && toldL[0]!.item.id === LEAD_OWNED.id, toldL);
    ok("PF-19mi N1 fail (review r1 I3): a closed lead's address files nothing and tells nobody; its owner is not answered (owner() → null)",
      !(await row(INFO_L, toShut.id))?.filedId && toldL.length === 1 && (await foM.owner!(A.id, { kind: FO_LEAD, id: LEAD_SHUT.id })) === null && (await foM.owner!(A.id, { kind: FO_LEAD, id: LEAD_OWNED.id }))?.staffId === AGENT2);
    // Review r1 I3: the notice is written inside the filing's transaction: inside notify the new email row is visible
    // through the transaction it was given and not yet outside it; a notify that throws rolls the email back (not stored),
    // and the next run files it and tells the owner.
    const inTx: { inside: number; outside: number }[] = [];
    let throwOnce = true;
    const txNotes = { async notify(tx: { msgEmail: { count: (a: unknown) => Promise<number> } }, _to: unknown, _k: unknown, item: { id: string }) {
      inTx.push({ inside: await tx.msgEmail.count({ where: { firmId: A.id, filedId: item.id, fromAddress: "owned@sample.example", subject: { contains: "W0" } } }), outside: await db.msgEmail.count({ where: { firmId: A.id, filedId: item.id, fromAddress: "owned@sample.example" } }) });
      if (throwOnce) { throwOnce = false; throw new Error("notify down"); }
    } };
    const syncT = new MailboxSync({ db: new Db(), port: fake, box: () => box, audit: audit as never, match: registry, files, notifications: txNotes as never });
    const before0 = await db.msgEmail.count({ where: { firmId: A.id, filedId: PROS_OWNED.id, fromAddress: "owned@sample.example" } });
    const viaTx = mail("owned@sample.example", "info@firm-a.example");
    const t1 = await syncT.syncMailbox(A.id, INFO_L), afterFail = await row(INFO_L, viaTx.id);
    const t2 = await syncT.syncMailbox(A.id, INFO_L), afterOk = await row(INFO_L, viaTx.id);
    ok("PF-19mi N1 pass/fail (review r1 I3): the notice is in the filing's transaction: a throwing notify stores no email (the run stops, cursor kept), the next run files it; inside notify the row is visible only through the transaction",
      t1.error === "sync_failed" && afterFail === null && t2.error === null && afterOk?.filedId === PROS_OWNED.id && inTx.length === 2 && inTx.every((x) => x.inside === x.outside + 1) && inTx[1]!.outside === before0, { t1, t2, inTx, before0 });
    // Break r1 m1: a notice failing with P2002 (a unique clash) is not a duplicate: the email is not passed by, and the
    // next run files it. Break r1 m2: an owner lookup that throws at once tells nobody and the email still files.
    const dupNotes = { async notify() { throw Object.assign(new Error("clash"), { code: "P2002" }); } };
    const syncD = new MailboxSync({ db: new Db(), port: fake, box: () => box, audit: audit as never, match: registry, files, notifications: dupNotes as never });
    const viaDup = mail("owned@sample.example", "info@firm-a.example");
    const d1 = await syncD.syncMailbox(A.id, INFO_L), d1row = await row(INFO_L, viaDup.id);
    await syncOffLater();
    ok("PF-19mi N1 fail (break r1 m1): a notice failing with a unique clash is no duplicate: the run stops (sync_failed), nothing passed by, and a later run files the email",
      d1.duplicate === 0 && d1.error === "sync_failed" && d1row === null && (await row(INFO_L, viaDup.id))?.filedId === PROS_OWNED.id, { d1 });
    const throwing = new MailMatchRegistry();
    const foReal = registry.ownerOf(FO_PROSPECT)!;
    throwing.register("front-office", { kinds: foReal.kinds, match: (q) => foReal.match(q), exists: (f, r) => foReal.exists(f, r), open: (f, r) => foReal.open(f, r), visible: (v, r) => foReal.visible(v, r), owner: () => { throw new Error("sync throw"); } });
    const notesThrow = fakeNotifications();
    const syncThrow = new MailboxSync({ db: new Db(), port: fake, box: () => box, audit: audit as never, match: throwing, files, notifications: notesThrow });
    const viaThrow = mail("owned@sample.example", "info@firm-a.example");
    const tr = await syncThrow.syncMailbox(A.id, INFO_L);
    ok("PF-19mi N1 fail (break r1 m2): an owner lookup that throws at once tells nobody and never stops the filing", tr.error === null && (await row(INFO_L, viaThrow.id))?.filedId === PROS_OWNED.id && notesThrow.sent().length === 0, { tr });
    // Review r2 I1: the app's MailboxSync (features/platform-mailbox.ts) is built with the NotificationPort, so the notice
    // runs in the app, not only in this suite (without it the sync's designed fallback tells nobody, silently).
    const { mailboxFeatureFor, MAILBOX_BINDING } = await import("../api/src/features/platform-mailbox.ts");
    const { NOTIFICATION_PORT } = await import("../api/src/platform/notifications/store.ts");
    type Prov = { provide?: unknown; useFactory?: (...a: unknown[]) => unknown; inject?: unknown[] };
    const prov = (mailboxFeatureFor("test").providers as unknown as Prov[]).find((p) => p.provide === MailboxSync);
    const notesApp = fakeNotifications();
    const given = (t: unknown): unknown => {
      const k = (t as { token?: unknown })?.token ?? t;
      return k === NOTIFICATION_PORT ? notesApp : k === MAILBOX_BINDING ? { port: fake, fake: null, box: () => box } : k === MailMatchRegistry ? registry : (k as { name?: string })?.name === "Db" ? new Db() : files;
    };
    const appSync = prov?.useFactory?.(...(prov.inject ?? []).map(given)) as InstanceType<typeof MailboxSync> | undefined;
    const viaApp = mail("owned@sample.example", "info@firm-a.example");
    if (appSync) await appSync.syncMailbox(A.id, INFO_L);
    ok("PF-19mi N1 pass (review r2 I1): the app's MailboxSync provider injects NOTIFICATION_PORT and the sync it builds tells the prospect's owner",
      !!prov?.inject?.includes(NOTIFICATION_PORT) && (await row(INFO_L, viaApp.id))?.filedId === PROS_OWNED.id
      && notesApp.sent().some((n) => n.staffId === AGENT2 && n.kind === "lead-replied" && n.item.kind === "prospect" && n.item.id === PROS_OWNED.id), { inject: prov?.inject?.length, sent: notesApp.sent() });
    // Review r1 I1 (AG-10-69 rule 7 and its test "a one-user firm … no alert"): in a one-user firm every mailbox is that user's.
    const C = await firm("pf19mi-c"), SOLO = await staff(C.id, "c-solo", "OWNER");
    const pC = await person(C.id, "client-c@sample.example"), PROS_C = await prospect(C.id, pC.id);
    await db.foProspect.update({ where: { id: PROS_C.id }, data: { ownerStaffId: SOLO } });
    const INFO_C = await connect(C.id, "info@firm-c.example", null);
    const notesC = fakeNotifications();
    const syncC = new MailboxSync({ db: new Db(), port: fake, box: () => box, audit: audit as never, match: registry, files, notifications: notesC });
    const toC = mail("client-c@sample.example", "info@firm-c.example");
    await syncC.syncMailbox(C.id, INFO_C);
    ok("PF-19mi N1 fail (review r1 I1): a one-user firm: an email to info@ files to the user's prospect and tells nobody", (await row(INFO_C, toC.id))?.filedId === PROS_C.id && notesC.sent().length === 0, notesC.sent());
    const SECOND = await staff(C.id, "c-second", "CASE_OFFICER");
    const toC2 = mail("client-c@sample.example", "info@firm-c.example");
    await syncC.syncMailbox(C.id, INFO_C);
    ok("PF-19mi N1 pass (review r1 I1): once the firm has a second active person, the same email to info@ tells the owner",
      !!SECOND && (await row(INFO_C, toC2.id))?.filedId === PROS_C.id && notesC.sent().length === 1 && notesC.sent()[0]!.staffId === SOLO, notesC.sent());
    const syncOff = new MailboxSync({ db: new Db(), port: fake, box: () => box, audit: audit as never, match: registry, files });
    const noPort = mail("owned@sample.example", "info@firm-a.example");
    ok("PF-19mi N1 fail: without NotificationPort the email still files and nobody is told", (await syncOff.syncMailbox(A.id, INFO_L)).filed === 1 && (await row(INFO_L, noPort.id))?.filedId === PROS_OWNED.id);

    // M1: Move (SA-11-39 action move).
    const eM = await row(INFO_L, toFree.id);
    const fromId = eM!.filedId!;
    const moved = await inbox.move(adminCtx, eM!.id, { record: { kind: FO_PROSPECT, id: PROS_OWNED.id } });
    const eMoved = await row(INFO_L, toFree.id), mLines = audit.entries.filter((e) => e.action === REFILED && e.entityKey === eM!.id);
    const md = mLines[0]?.detail as Record<string, unknown> | undefined;
    ok("PF-19mi M1 pass: a filed email moves to another record by STAFF; one mail.refiled line: action move, from, to, the rule it was filed by",
      moved.moved && eMoved?.filedId === PROS_OWNED.id && eMoved.filedBy === "STAFF" && eMoved.filedRule === null && mLines.length === 1 && md?.action === "move" && md.fromId === fromId && md.toId === PROS_OWNED.id && md.rule === "prospect-address", { eMoved, md });
    // Review r1 I4: two Moves of one email at once (to two records): one wins, the other is 409 CHANGED, one audit line.
    const eRace = await row(INFO_L, viaTx.id);
    const racers = await Promise.allSettled([inbox.move(adminCtx, eRace!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id } }), inbox.move(adminCtx, eRace!.id, { record: { kind: FO_PROSPECT, id: PROS_TWO.id } })]);
    const raceCodes = await Promise.all(racers.map((r) => r.status === "fulfilled" ? "moved" : throwsCode(() => Promise.reject(r.reason))));
    const raceLines = audit.entries.filter((e) => e.action === REFILED && e.entityKey === eRace!.id), landed = (await row(INFO_L, viaTx.id))?.filedId;
    ok("PF-19mi R2 pass/fail (review r1 I4): two Moves at once → one moved, the other 409 CHANGED; one audit line, naming where it landed",
      raceCodes.filter((c) => c === "moved").length === 1 && raceCodes.includes("CHANGED") && raceLines.length === 1 && (raceLines[0]!.detail as { toId?: string }).toId === landed, { raceCodes, raceLines: raceLines.length, landed });
    ok("PF-19mi M1 fail (break r1 m5): an id that is not a string → NOT_FOUND, never a 500", (await throwsCode(() => inbox.unfile(adminCtx, { toString: () => eRace!.id } as never))) === "NOT_FOUND" && (await throwsCode(() => inbox.move(adminCtx, 42 as never, { record: { kind: FO_PROSPECT, id: PROS_A.id } }))) === "NOT_FOUND");
    // Review r1 N2: an Un-file that read the email before a Move by someone else answers CHANGED, not NOT_FILED.
    const staleUnfile = new UnmatchedInbox({ db: new Db(), audit: audit as never, match: registry });
    const stale = { ...eRace!, filedKind: FO_PROSPECT, filedId: landed === PROS_A.id ? PROS_TWO.id : PROS_A.id };
    (staleUnfile as unknown as { filedEmail: () => Promise<unknown> }).filedEmail = async () => ({ ...stale, unmatched: null });
    ok("PF-19mi R2 fail (review r1 N2): an Un-file that read a filing since moved → 409 CHANGED, nothing written",
      (await throwsCode(() => staleUnfile.unfile(adminCtx, eRace!.id))) === "CHANGED" && (await row(INFO_L, viaTx.id))?.filedId === landed);
    const unfiledEmail = await row(INFO_A, mDomain.id);
    const mFails = [
      await throwsCode(() => inbox.move(adminCtx, eM!.id, { record: { kind: FO_PROSPECT, id: PROS_OWNED.id } })),
      await throwsCode(() => inbox.move(adminCtx, eM!.id, { record: { kind: FO_PROSPECT, id: PROS_B.id } })),
      await throwsCode(() => inbox.move(adminCtx, unfiledEmail!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id } })),
      await throwsCode(() => inbox.move(agent2Ctx, eM!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id } })),
      await throwsCode(() => inbox.move(ctx(B.id, ADMIN, [RESOLVE_UNMATCHED_KEY]), eM!.id, { record: { kind: FO_PROSPECT, id: PROS_B.id } })),
    ];
    ok("PF-19mi M1 fail: to the same record → SAME_RECORD, another firm's record → RECORD_NOT_FOUND, an unfiled email → NOT_FILED, without the key → NOT_ALLOWED (Link's 403, Lead 55), from another firm → NOT_FOUND; nothing written",
      JSON.stringify(mFails) === JSON.stringify(["SAME_RECORD", "RECORD_NOT_FOUND", "NOT_FILED", "NOT_ALLOWED", "NOT_FOUND"]) && audit.entries.filter((e) => e.action === REFILED && e.entityKey === eM!.id).length === 1 && (await row(INFO_L, toFree.id))?.filedId === PROS_OWNED.id, mFails);

    // R1.52-F3b (#6107 breaker N1): `from`, the record the caller saw the email on. eM is on PROS_OWNED now.
    const f3bLines = () => audit.entries.filter((e) => e.action === REFILED && e.entityKey === eM!.id).length;
    const f3bBefore = f3bLines();
    const staleFrom = [
      await throwsCode(() => inbox.move(adminCtx, eM!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id }, from: { kind: FO_PROSPECT, id: PROS_TWO.id } })),
      await throwsCode(() => inbox.move(adminCtx, eM!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id }, from: { kind: FO_LEAD, id: PROS_OWNED.id } })),
      await throwsCode(() => inbox.unfile(adminCtx, eM!.id, { fromKind: FO_PROSPECT, fromId: PROS_A.id })),
    ];
    ok("PF-19mi F3b fail (R1.52-F3b): a Move or Un-file with a stale `from` (another record, or the right id of another kind) → 409 CHANGED; nothing moved, no mail.refiled line",
      JSON.stringify(staleFrom) === JSON.stringify(["CHANGED", "CHANGED", "CHANGED"]) && f3bLines() === f3bBefore && (await row(INFO_L, toFree.id))?.filedId === PROS_OWNED.id, staleFrom);
    const badFrom = [await throwsCode(() => inbox.move(adminCtx, eM!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id }, from: "x" })), await throwsCode(() => inbox.unfile(adminCtx, eM!.id, { fromKind: FO_PROSPECT })), await throwsCode(() => inbox.unfile(adminCtx, eM!.id, { other: 1 })), await throwsCode(() => inbox.unfile(adminCtx, eM!.id, { fromKind: FO_PROSPECT, fromId: "x" }))];
    ok("PF-19mi F3b fail: a `from` that is not a record, or another field, → 422 INVALID, nothing written", JSON.stringify(badFrom) === JSON.stringify(["INVALID", "INVALID", "INVALID", "INVALID"]) && f3bLines() === f3bBefore && (await row(INFO_L, toFree.id))?.filedId === PROS_OWNED.id, badFrom);
    const rightFrom = await inbox.move(adminCtx, eM!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id }, from: { kind: FO_PROSPECT, id: PROS_OWNED.id.toUpperCase() } });
    const atA = (await row(INFO_L, toFree.id))?.filedId;
    const noFrom = await inbox.move(adminCtx, eM!.id, { record: { kind: FO_PROSPECT, id: PROS_OWNED.id } });
    const back = audit.entries.filter((e) => e.action === REFILED && e.entityKey === eM!.id).slice(f3bBefore).map((e) => (e.detail as { action?: string; fromId?: string; toId?: string }));
    ok("PF-19mi F3b pass: with the right `from` (any letter case) the move is made, as without one (today's behaviour); one mail.refiled line each",
      rightFrom.moved && noFrom.moved && atA === PROS_A.id && (await row(INFO_L, toFree.id))?.filedId === PROS_OWNED.id && back.length === 2 && back[0]!.fromId === PROS_OWNED.id && back[0]!.toId === PROS_A.id && back[1]!.fromId === PROS_A.id, back);

    // U1: Un-file (SA-11-39 action unfile; rule 3: back to Unmatched).
    const eHand = await row(INFO_A, fresh.id);   // linked from Unmatched in I4 (by hand, a LINKED entry)
    const u1 = await inbox.unfile(adminCtx, eHand!.id);
    const eBack = await row(INFO_A, fresh.id), uLines = audit.entries.filter((e) => e.action === REFILED && e.entityKey === eHand!.id && (e.detail as { action?: string }).action === "unfile");
    const listedBack = (await inbox.list(adminCtx)).items.find((x) => x.emailId === eHand!.id);
    ok("PF-19mi U1 pass: un-filing an email filed by hand returns it to Unmatched (an OPEN entry the Admin sees), one mail.refiled line, action unfile, rule by-hand",
      u1.unfiled && !eBack?.filedId && eBack?.unmatched?.state === "OPEN" && eBack.unmatched.id === u1.unmatchedId && !!listedBack && uLines.length === 1 && (uLines[0]!.detail as { rule?: string; toId?: unknown }).rule === BY_HAND && (uLines[0]!.detail as { toId?: unknown }).toId === null, { eBack, uLines });
    const relink = await inbox.link(adminCtx, u1.unmatchedId, { record: { kind: FO_PROSPECT, id: PROS_A.id } });
    ok("PF-19mi U1 pass: the returned entry links again in one action", relink.linked && (await row(INFO_A, fresh.id))?.filedId === PROS_A.id);
    const eRule = await row(INFO_L, toInfo.id);   // filed by rule, never in Unmatched
    await inbox.unfile(adminCtx, eRule!.id);
    const twice = await throwsCode(() => inbox.unfile(adminCtx, eRule!.id));
    const rLines = audit.entries.filter((e) => e.action === REFILED && e.entityKey === eRule!.id);
    ok("PF-19mi U1 pass/fail: un-filing a rule-filed email names its rule; a second un-file → NOT_FILED and still one line",
      twice === "NOT_FILED" && rLines.length === 1 && (rLines[0]!.detail as { rule?: string }).rule === "prospect-address" && (await row(INFO_L, toInfo.id))?.unmatched?.state === "OPEN", { twice, rLines });
    const ePers = await row(MINE2, toOwn.id);
    const adminTry = await throwsCode(() => inbox.unfile(adminCtx, ePers!.id));
    // Lead 48's ruling on #5692 (who may move or un-file): a firm mailbox's email needs agent/communication:resolve-unmatched; a
    // personal mailbox's email is its owner's only; anyone else, or another firm, gets the one 404. One fail line per refusal.
    const r1 = [await throwsCode(() => inbox.unfile(agent2Ctx, eM!.id)), await throwsCode(() => inbox.move(agent2Ctx, eM!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id } }))];
    ok("PF-19mi P1 fail (Lead ruling): a firm mailbox's email without agent/communication:resolve-unmatched → refused for Move and for Un-file (NOT_ALLOWED, Link's 403, Lead 55); still filed where it was",
      JSON.stringify(r1) === JSON.stringify(["NOT_ALLOWED", "NOT_ALLOWED"]) && (await row(INFO_L, toFree.id))?.filedId === PROS_OWNED.id, r1);
    const r2 = [adminTry, await throwsCode(() => inbox.move(adminCtx, ePers!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id } })),
      await throwsCode(() => inbox.unfile(agentCtx, ePers!.id)), await throwsCode(() => inbox.move(agentCtx, ePers!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id } }))];
    ok("PF-19mi P2 fail (Lead ruling): a colleague's personal mailbox email → refused for Move and Un-file: NOT_FOUND for an Admin holding the key, NOT_ALLOWED for an agent without it (Lead 55); still filed",
      JSON.stringify(r2) === JSON.stringify(["NOT_FOUND", "NOT_FOUND", "NOT_ALLOWED", "NOT_ALLOWED"]) && (await row(MINE2, toOwn.id))?.filedId === PROS_OWNED.id, r2);
    const B_ADMIN = ctx(B.id, ADMIN, [RESOLVE_UNMATCHED_KEY]);
    const r3 = [await throwsCode(() => inbox.unfile(B_ADMIN, ePers!.id)), await throwsCode(() => inbox.move(B_ADMIN, ePers!.id, { record: { kind: FO_PROSPECT, id: PROS_B.id } })),
      await throwsCode(() => inbox.unfile(B_ADMIN, eM!.id)), await throwsCode(() => inbox.move(B_ADMIN, eM!.id, { record: { kind: FO_PROSPECT, id: PROS_B.id } }))];
    ok("PF-19mi P3 fail (Lead ruling): another firm, even with the key, → NOT_FOUND for Move and Un-file of a firm or a personal mailbox's email",
      JSON.stringify(r3) === JSON.stringify(["NOT_FOUND", "NOT_FOUND", "NOT_FOUND", "NOT_FOUND"]), r3);
    const refiledBefore = audit.entries.filter((x) => x.action === REFILED).length;
    // Lead 55's ruling on #5692 (question 8): Move and Un-file need agent/communication:resolve-unmatched for every email,
    // a personal mailbox's too, as Link does (PF-19ms challenge M4, AG-10-68 rule 7): one rule for all three. The owner
    // without the key gets Link's 403 NOT_ALLOWED and nothing is written; with the key, still only the owner.
    const OWNER_KEYED = ctx(A.id, AGENT2, [RESOLVE_UNMATCHED_KEY, SHOW, VIEW_ALL]);
    const q8 = [await throwsCode(() => inbox.move(agent2Ctx, ePers!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id } })), await throwsCode(() => inbox.unfile(agent2Ctx, ePers!.id))];
    const q8Lines = audit.entries.filter((x) => x.action === REFILED).length;
    ok("PF-19mi Q8 fail (Lead 55 ruling): a personal mailbox's owner without agent/communication:resolve-unmatched may neither move nor un-file its own email (403 NOT_ALLOWED, as Link); still filed, no audit line",
      JSON.stringify(q8) === JSON.stringify(["NOT_ALLOWED", "NOT_ALLOWED"]) && (await row(MINE2, toOwn.id))?.filedId === PROS_OWNED.id && q8Lines === refiledBefore, { q8, q8Lines, refiledBefore });
    const ownMove = await inbox.move(OWNER_KEYED, ePers!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id } });
    ok("PF-19mi Q8 pass (Lead 55 ruling): the same owner with the key moves its email", ownMove.moved && (await row(MINE2, toOwn.id))?.filedId === PROS_A.id);
    await inbox.unfile(OWNER_KEYED, ePers!.id);
    ok("PF-19mi U1 fail: a colleague's personal mail cannot be un-filed by an Admin (not found); its owner may, and only the owner then sees it in Unmatched",
      adminTry === "NOT_FOUND" && (await inbox.list(agent2Ctx)).items.some((x) => x.emailId === ePers!.id) && !(await inbox.list(adminCtx)).items.some((x) => x.emailId === ePers!.id), { adminTry });
    ok("PF-19mi U1 fail: un-filing an unknown id or another firm's email → NOT_FOUND",
      (await throwsCode(() => inbox.unfile(adminCtx, crypto.randomUUID()))) === "NOT_FOUND" && (await throwsCode(() => inbox.unfile(ctx(B.id, ADMIN, [RESOLVE_UNMATCHED_KEY]), eM!.id))) === "NOT_FOUND" && (await throwsCode(() => inbox.unfile(adminCtx, "not-a-uuid"))) === "NOT_FOUND");

    // A1: record access (AG-10-83 §8; breaker r1 M1). LIM holds the Unmatched key and the read key, not view.all: it opens
    // its own records (PROS_OWNED, LEAD_OWNED) only.
    // PF-19mi-2b (V1, above) made PROS_A AGENT2's own for its reply checks; A1 needs it to be someone else's, as created.
    await db.foProspect.update({ where: { id: PROS_A.id }, data: { ownerStaffId: null } });
    const LIM = ctx(A.id, AGENT2, [RESOLVE_UNMATCHED_KEY, SHOW]), BARE = ctx(A.id, AGENT2, [RESOLVE_UNMATCHED_KEY]);   // BARE: the key, no read key
    const toOthers = mail("client-a@sample.example", "info@firm-a.example"), toMine = mail("owned@sample.example", "info@firm-a.example"), toMine2 = mail("owned@sample.example", "agent2@firm-a.example");
    await syncOffLater(); await new MailboxSync({ db: new Db(), port: fake, box: () => box, audit: audit as never, match: registry, files }).syncMailbox(A.id, MINE2);
    const eOthers = await row(INFO_L, toOthers.id), eMine = await row(INFO_L, toMine.id), eMine2 = await row(MINE2, toMine2.id);
    const a1 = [await throwsCode(() => inbox.unfile(LIM, eOthers!.id)), await throwsCode(() => inbox.move(LIM, eOthers!.id, { record: { kind: FO_PROSPECT, id: PROS_OWNED.id } }))];
    ok("PF-19mi A1 fail (breaker r1 M1): a keyholder who cannot open the prospect an email is filed to can neither un-file nor move it (the email's 404); it stays filed and is never listed to them",
      eOthers?.filedId === PROS_A.id && JSON.stringify(a1) === JSON.stringify(["NOT_FOUND", "NOT_FOUND"]) && (await row(INFO_L, toOthers.id))?.filedId === PROS_A.id && !(await inbox.list(LIM)).items.some((u) => u.emailId === eOthers!.id), a1);
    const a2 = await throwsCode(() => inbox.move(LIM, eMine!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id } }));
    ok("PF-19mi A1 fail (breaker r1 M1): moving onto a prospect the person cannot open → RECORD_NOT_FOUND, nothing written", eMine?.filedId === PROS_OWNED.id && a2 === "RECORD_NOT_FOUND" && (await row(INFO_L, toMine.id))?.filedId === PROS_OWNED.id, a2);
    const a3 = [await throwsCode(() => inbox.unfile(BARE, eMine2!.id)), await throwsCode(() => inbox.move(BARE, eMine2!.id, { record: { kind: FO_PROSPECT, id: PROS_A.id } }))];
    ok("PF-19mi A1 fail (rule 7): a personal mailbox's owner with the Unmatched key but without the read key may neither un-file nor move its filed email (the role's normal permissions)", eMine2?.filedId === PROS_OWNED.id && JSON.stringify(a3) === JSON.stringify(["NOT_FOUND", "NOT_FOUND"]), a3);
    const mv = await inbox.move(LIM, eMine!.id, { record: { kind: FO_LEAD, id: LEAD_OWNED.id } });
    const uf = await inbox.unfile(LIM, eMine!.id);
    ok("PF-19mi A1 pass: the same person moves an email between records they own (prospect → lead) and un-files it; their own personal email too",
      mv.moved && uf.unfiled && !(await row(INFO_L, toMine.id))?.filedId && (await inbox.unfile(LIM, eMine2!.id)).unfiled);
    const foOpen = registry.ownerOf(FO_LEAD)!;
    ok("PF-19mi A1 pass/fail: the front office's visible() (PF-19ms's read rule, now Move's and Un-file's): its own lead and prospect for the read key; nobody's without it; another firm's never",
      (await foOpen.visible(LIM, [{ kind: FO_LEAD, id: LEAD_OWNED.id }, { kind: FO_PROSPECT, id: PROS_OWNED.id }, { kind: FO_PROSPECT, id: PROS_A.id }, { kind: FO_PROSPECT, id: PROS_B.id }])).length === 2
      && (await foOpen.visible(BARE, [{ kind: FO_PROSPECT, id: PROS_OWNED.id }])).length === 0 && (await foOpen.visible(adminCtx, [{ kind: FO_PROSPECT, id: PROS_B.id }])).length === 0);
    const noOpen = new MailMatchRegistry();
    noOpen.register("front-office", { kinds: foOpen.kinds, match: (q) => foOpen.match(q), exists: (f, r) => foOpen.exists(f, r), open: (f, r) => foOpen.open(f, r), visible: async () => [] });
    const inboxNo = new UnmatchedInbox({ db: new Db(), audit: audit as never, match: noOpen });
    ok("PF-19mi A1 fail: a module whose read rule opens none of its records lets nobody move or un-file them (fail closed)", (await throwsCode(() => inboxNo.unfile(adminCtx, eOthers!.id))) === "NOT_FOUND");

    // H1: the two routes (inbox-routes.ts): POST emails/:id/move and emails/:id/unfile, each handing the person, the id
    // and the body to the service (the service decides who may: P1-P3, A1).
    const { MailInboxController } = await import("../api/src/platform/messages/mailbox/inbox-routes.ts");
    const { METHOD_METADATA, PATH_METADATA } = await import("@nestjs/common/constants.js");
    const { RequestMethod } = await import("@nestjs/common");
    const calls: unknown[][] = [];
    const stubInbox = { move: async (...a: unknown[]) => { calls.push(["move", ...a]); return { moved: true }; }, unfile: async (...a: unknown[]) => { calls.push(["unfile", ...a]); return { unfiled: true }; } };
    const ctl = new MailInboxController(stubInbox as never, {} as never);
    const meta = (k: "move" | "unfile") => { const h = (MailInboxController.prototype as unknown as Record<string, object>)[k]; return [Reflect.getMetadata(METHOD_METADATA, h), Reflect.getMetadata(PATH_METADATA, h)]; };
    const rq = { platform: adminCtx };
    await ctl.move(rq as never, "e-1", { record: { kind: FO_LEAD, id: "r-1" } }); await ctl.unfile(rq as never, "e-2", { fromKind: FO_LEAD, fromId: "r-2" });
    ok("PF-19mi H1 pass: POST /api/platform/emails/:id/move and /unfile reach Move and Un-file with the person, the id and the body",
      JSON.stringify(meta("move")) === JSON.stringify([RequestMethod.POST, "emails/:id/move"]) && JSON.stringify(meta("unfile")) === JSON.stringify([RequestMethod.POST, "emails/:id/unfile"])
      && calls.length === 2 && calls[0]![1] === adminCtx && calls[0]![2] === "e-1" && JSON.stringify(calls[0]![3]) === JSON.stringify({ record: { kind: FO_LEAD, id: "r-1" } }) && calls[1]![0] === "unfile" && calls[1]![1] === adminCtx && calls[1]![2] === "e-2" && JSON.stringify(calls[1]![3]) === JSON.stringify({ fromKind: FO_LEAD, fromId: "r-2" }), { calls: calls.map((c) => c.slice(0, 1).concat(c.slice(2))), m: [meta("move"), meta("unfile")] });
    ok("PF-19mi H1 fail (PF-28): a malformed id → the one 404 before the body is read, for Move and for Un-file",
      (await throwsCode(() => inbox.move(adminCtx, "not-a-uuid", { bogus: 1 }))) === "NOT_FOUND" && (await throwsCode(() => inbox.unfile(adminCtx, "not-a-uuid", { bogus: 1 }))) === "NOT_FOUND");

    // L1: the prospect labeller.
    const labels = { kinds: [] as string[], register(k: string) { this.kinds.push(k); } };
    const stubProspects = { read: async (_r: unknown, id: string) => { if (id === PROS_OWNED.id) return { id, number: "P-00007", person: { name: "Client Sample" }, company: null }; throw new Error("404"); } };
    const lab = new ProspectNotificationLabels(stubProspects as never, labels as never);
    lab.onModuleInit();
    const seen = await lab.of({ ...agent2Ctx, keys: ["agent/prospect:show"] }, [PROS_OWNED.id, PROS_A.id]), none = await lab.of({ ...agent2Ctx, keys: [] }, [PROS_OWNED.id]);
    ok("PF-19mi L1 pass/fail: the prospect labeller (registered for prospect) names only a prospect the reader may open, never one it may not or without the read key",
      labels.kinds.join() === "prospect" && seen.size === 1 && seen.get(PROS_OWNED.id)?.label === "Client Sample (P-00007)" && seen.get(PROS_OWNED.id)?.link === `/front-office/prospects/${PROS_OWNED.id}` && none.size === 0, [...seen]);
  }

  // ------------------------------------------------------------------------------------------- I7: no content in logs
  logPort.info("pf19mi_check_marker", { step: "logs" });
  const out = said.join(""), auditText = JSON.stringify(audit.entries);
  const leaked = SECRET_WORDS.filter((w) => out.includes(w) || auditText.includes(w));
  ok("PF-19mi I7 pass: no subject or body appears in any log line or audit line (every byte written kept and searched)", SECRET_WORDS.length > 20 && out.includes("pf19mi_check_marker") && leaked.length === 0, leaked.slice(0, 3));
  const planted = SECRET_WORDS[0];
  logPort.info("pf19mi_planted", { subject: planted } as never);
  console.log(`planted ${planted}`);
  ok("PF-19mi I7 fail (the search works): a subject planted on stdout is found", said.join("").includes(planted));
  ok("PF-19mi I7 pass: logPort redacts a subject field passed to it (PF-23), so that line holds no subject", said.some((l) => l.includes("pf19mi_planted") && !l.includes(planted)));
  ok("PF-19mi I7 pass: the audit lines carry ids and rule names, never an address", !/@sample\.example/.test(auditText));
} catch (e) {
  fail++; console.log(`FAIL  PF-19mi: the check stopped — ${String((e as Error).message).slice(-600)}`);
} finally {
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
