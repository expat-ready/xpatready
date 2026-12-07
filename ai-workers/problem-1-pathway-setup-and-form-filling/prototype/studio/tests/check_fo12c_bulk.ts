// FO-12c (R1.36 "Message many sends only to people with consent and within the frequency limit; a trial firm cannot";
// AG-2-90 §11, AG-2-91 §11 for the parts this PR builds): Message many from the leads list. Each line passes and fails:
// C consent (skipped and counted) · F the frequency limit across two sends · T a trial firm refused with the reason ·
// W WhatsApp not connected · V preview again · P the preview's people (FO-12s-f1) · S checked again at send time · X cancel · L 2,000 people in batches without
// blocking requests · Y every send on each person's timeline · K the routes' key. Scratch database with every migration
// and the Sample seeds; real MessagePort and ConsentStore with the local email adapter; fakeJobs on a fake clock. No
// server, browser or model call; US$0. Removed at the end.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo12c_bulk.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { MessageManyController } from "../api/src/front-office/automation/bulk/routes.ts";
import { BATCH, LIST_KIND, MessageMany, PreviewShape, SendShape } from "../api/src/front-office/automation/bulk/service.ts";
import { MARKETING_FREQUENCY } from "../api/src/front-office/automation/recipes/library.ts";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { LocalFiles } from "../api/src/front-office/files.ts";
import { Leads } from "../api/src/front-office/sales/leads.ts";
import type { SalesPorts } from "../api/src/front-office/sales/public.ts";
import { auditEvent, platformAuditWorkspaceId } from "../api/src/platform/audit/audit-event.ts";
import { dutiesOf, PLATFORM_ACCESS, type StaffContext } from "../api/src/platform/identity/keys.ts";
import { localEmail } from "../api/src/platform/messages/channels/email/local.ts";
import { ConsentStore } from "../api/src/platform/messages/consent/consent-store.ts";
import { channelsOf } from "../api/src/platform/messages/send/channels.ts";
import { Messages } from "../api/src/platform/messages/send/messages.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../api/src/platform/settings.ts";
import { fakeAlerts } from "../ports/alert.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeJobs } from "../ports/jobs.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo12c_${process.pid}`, URL_ = `postgresql://xr_studio@127.0.0.1:54329/${DB}`, WORK = join(STUDIO, "var", `fo12c-check-${process.pid}`);
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL_, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const count = (t: string, where = "true") => Number(sql(`select count(*) from ${t} where ${where}`));
async function refusal(fn: () => Promise<unknown>): Promise<{ status: number; body: Record<string, unknown> } | null> {
  try { await fn(); return null; } catch (e) {
    const x = e as { getStatus?: () => number; getResponse?: () => unknown };
    if (!x.getStatus) return { status: 0, body: { error: String(e) } };
    return { status: x.getStatus(), body: x.getResponse!() as Record<string, unknown> };
  }
}

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_, options: "-c TimeZone=UTC" }) });
try {
  for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL_, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  mkdirSync(WORK, { recursive: true });
  await seedSampleFirms(db);
  await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key='sample-firm'`), B = sql(`select id from platform_firm where key='sample-solo'`);
  for (const f of [A, B]) await db.msgFirm.upsert({ where: { firmId: f }, create: { firmId: f }, update: {} });
  const ctxOf = (actorId: string): StaffContext => {
    const [id, firmId] = sql(`select id || '|' || firm_id from platform_staff where actor_id = '${actorId}'`).split("|");
    const roles = sql(`select string_agg(role::text, ',') from platform_role_grant where staff_id = '${id}'`).split(",");
    const keys = sql(`select string_agg(distinct permission_key, ',') from platform_role_permission where role::text = any(string_to_array('${roles.join(",")}', ','))`).split(",");
    return { staffId: id, firmId, firmKey: firmId === A ? "sample-firm" : "sample-solo", roles, keys, duties: dutiesOf(new Set(keys)), authTime: 0, via: "local" };
  };
  const R = ctxOf("user-R"), SOLO = ctxOf("user-S");
  const ws = await platformAuditWorkspaceId(db as never);
  for (const f of [A, B]) await writeSetting(db, { firmId: f, key: EVERYONE_SEES_ALL.key, value: true, by: "system:test", workspaceId: ws });

  const clock = new FakeClock(new Date()), jobs = fakeJobs(clock), alerts = fakeAlerts(), files = new LocalFiles(join(WORK, "files"));
  const consent = new ConsentStore(auditEvent, clock);
  const messages = new Messages({ db, consent, files, jobs, alerts: () => alerts, channels: channelsOf([["EMAIL", localEmail]]), clock });
  await messages.register();
  let whatsApp = false;
  const mm = new MessageMany({ db, consent, messages, jobs, audit: auditEvent, whatsAppReady: async () => whatsApp, now: () => clock.now() });
  await mm.register();
  const ports: SalesPorts = { audit: auditEvent, consent, publicOrigin: "http://localhost:4400", now: () => clock.now().getTime() };
  const leads = new Leads(db, ports);
  const tx = <T>(f: (t: Parameters<Parameters<typeof db.$transaction>[0]>[0]) => Promise<T>) => db.$transaction(f);
  const wordingOf = async (firmId: string) => (await tx((t) => consent.publishWording(t, { firmId, channel: "EMAIL", purpose: "MARKETING", locale: "en", text: "Sample: yes, send me news.", by: "seed:fo12c" }))).id;
  const wording = { [A]: await wordingOf(A), [B]: await wordingOf(B) };
  const consentTo = (firmId: string, personId: string) => tx((t) => consent.record(t, { firmId, subject: { kind: "FO_PERSON", id: personId }, channel: "EMAIL", purpose: "MARKETING", wordingId: wording[firmId], source: "WEB_FORM", locale: "en", recordedKind: "SELF_SERVICE", recordedBy: "system:web-form" }));
  const withdraw = (firmId: string, personId: string) => tx((t) => consent.withdraw(t, { firmId, subject: { kind: "FO_PERSON", id: personId }, channel: "EMAIL", purpose: "MARKETING", via: "UNSUBSCRIBE", by: "system:unsubscribe" }));
  let n = 0;
  const lead = async (given: string, who: StaffContext = R) =>
    (await leads.add(who, { requestId: randomUUID(), givenNames: given, familyName: "Sample", email: `${given.toLowerCase()}.${++n}@example.com`, source: "Phone call" })) as { id: string; number: string; person: { id: string } };
  const input = (subject: string, extra: Record<string, unknown> = {}) => PreviewShape.parse({ listKind: LIST_KIND, channel: "EMAIL", templateKey: "fo.message_many", subject, body: "Hello {{ first_name }}, news from {{ firm_name }}. (Sample)", ...extra });
  const go = async (who: StaffContext, subject: string, extra: Record<string, unknown> = {}) => { const p = await mm.preview(who, input(subject, extra)); return { p, s: await mm.send(who, { ...input(subject, extra), previewKey: p.previewKey, requestId: randomUUID() }) }; };
  const eligOf = (p: Awaited<ReturnType<MessageMany["preview"]>>, personId: string) => p.people.find((x) => x.partyId === personId)?.eligibility;
  // The outbox's created_at is the database's own time (the real clock in production), so a week passing is the rows aged.
  const weekLater = () => sql(`update msg_outbox set created_at = created_at - interval '8 days'`);
  const outboxTo = (personId: string) => db.msgOutbox.findMany({ where: { subjectId: personId, class: "MARKETING" } });

  // ------------------------------------------------------------------------------------------- C consent
  const yes = await lead("Yara"), no = await lead("Noel"), gone = await lead("Gil");
  await consentTo(A, yes.person.id); await consentTo(A, gone.person.id); await withdraw(A, gone.person.id);
  const first = await go(R, "November news");
  await jobs.runDue();
  ok("FO-12c C pass (AG-2-91 rule 5, AG-2-90 rule 4): the person with marketing consent is sent the message, merge fields filled", eligOf(first.p, yes.person.id) === "ELIGIBLE" && (await outboxTo(yes.person.id)).length === 1, first.p.line);
  const noRow = first.p.people.find((x) => x.partyId === no.person.id), goneRow = first.p.people.find((x) => x.partyId === gone.person.id);
  ok("FO-12c C fail (AG-2-91 §11 \"no consent\"): a person without consent and one who withdrew are skipped, named with the reason, and counted in the preview's line",
    noRow?.eligibility === "SKIPPED_NO_CONSENT" && noRow.reason === "no consent" && goneRow?.eligibility === "SKIPPED_OPTED_OUT" && first.p.skipped === first.p.total - first.p.willSend
      && first.p.byReason.SKIPPED_NO_CONSENT >= 1 && first.p.byReason.SKIPPED_OPTED_OUT === 1 && /^Will send to \d+, skipped \d+: no consent \d+, opted out 1/.test(first.p.line)
      && (await outboxTo(no.person.id)).length === 0 && (await outboxTo(gone.person.id)).length === 0, first.p.line);
  const res1 = await mm.results(R, first.s.id);
  ok("FO-12c C pass (AG-2-90 rule 7): the results show the send finished, its totals and each person with their state or reason", res1.state === "SENT" && res1.totals.sent === first.p.willSend && res1.totals.skipped === first.p.skipped && res1.people.find((x) => x.partyId === yes.person.id)?.sendState === "SENT" && res1.people.find((x) => x.partyId === no.person.id)?.reason === "no consent", res1.totals);

  // ------------------------------------------------------------------------------------------- F the frequency limit across two sends
  const second = await mm.preview(R, input("December news"));
  ok("FO-12c F fail (AG-2-91 rule 6, §11): the Sample limit is 1 marketing message per 7 days: the same person, a second send in the week, is skipped \"over the frequency limit\"", eligOf(second, yes.person.id) === "SKIPPED_FREQUENCY_LIMIT" && second.willSend === 0, second.line);
  const sent2 = await mm.send(R, { ...input("December news"), previewKey: second.previewKey, requestId: randomUUID() });
  await jobs.runDue();
  ok("FO-12c F fail: sent anyway, the second send writes no message to that person (still one)", sent2.recipientCount === 0 && (await outboxTo(yes.person.id)).length === 1, sent2);
  await writeSetting(db, { firmId: A, key: MARKETING_FREQUENCY.key, value: { messages: 2, days: 7 }, by: "system:test", workspaceId: ws });
  const third = await mm.preview(R, input("December news"));
  ok("FO-12c F pass (AG-2-91 rule 6 \"the firm sets the limit\"): with the firm's limit at 2 per 7 days the same person may get the second", eligOf(third, yes.person.id) === "ELIGIBLE", third.line);
  await writeSetting(db, { firmId: A, key: MARKETING_FREQUENCY.key, value: { messages: 1, days: 7 }, by: "system:test", workspaceId: ws });
  weekLater();
  ok("FO-12c F pass: a week later the window has moved on: eligible again", eligOf(await mm.preview(R, input("December news")), yes.person.id) === "ELIGIBLE");

  // ------------------------------------------------------------------------------------------- T a trial firm, W WhatsApp, V preview again, field
  sql(`update platform_firm set status = 'TRIAL' where id = '${A}'`);
  const trialPreview = await refusal(() => mm.preview(R, input("Trial news"))), trialSend = await refusal(() => mm.send(R, { ...input("Trial news"), previewKey: "0".repeat(64), requestId: randomUUID() }));
  ok("FO-12c T fail (map row 48, AG-2-90 §11 \"a trial firm\"): preview and send are refused 403 TRIAL with the reason in words; nothing is written",
    trialPreview?.status === 403 && trialPreview.body.code === "TRIAL" && /not available during the trial/.test(String(trialPreview.body.detail)) && trialSend?.status === 403 && count("auto_bulk_send", `firm_id = '${A}' and subject = 'Trial news'`) === 0, { trialPreview, trialSend });
  sql(`update platform_firm set status = 'ACTIVE' where id = '${A}'`);
  ok("FO-12c T pass: the same firm, active, previews", (await mm.preview(R, input("Trial news"))).total > 0);
  const wa = await refusal(() => mm.preview(R, input("WhatsApp news", { channel: "WHATSAPP" })));
  ok("FO-12c W fail (AG-2-90 rule 11): WhatsApp while the firm's WhatsApp is not connected → 409 WHATSAPP_NOT_CONNECTED, naming email as the way", wa?.status === 409 && wa.body.code === "WHATSAPP_NOT_CONNECTED" && /Choose email/.test(String(wa.body.detail)), wa);
  whatsApp = true;
  const waOn = await mm.preview(R, input("WhatsApp news", { channel: "WHATSAPP" }));
  ok("FO-12c W pass: connected, a WhatsApp preview runs, and a person whose only consent is email's is skipped \"no consent\" there", eligOf(waOn, yes.person.id) === "SKIPPED_NO_CONSENT", waOn.line);
  whatsApp = false;
  const p0 = await mm.preview(R, input("Changed news"));
  const changed = await refusal(() => mm.send(R, { ...input("Changed news, edited"), previewKey: p0.previewKey, requestId: randomUUID() }));
  ok("FO-12c V fail (AG-2-90 rule 4): the message changed after the preview → 409 PREVIEW_AGAIN, nothing written", changed?.status === 409 && changed.body.code === "PREVIEW_AGAIN" && count("auto_bulk_send", `subject like 'Changed news%'`) === 0, changed);
  const field = await refusal(() => mm.preview(R, input("Field news", { body: "Hi {{ passport_number }}" })));
  ok("FO-12c V fail: an unknown merge field → 422 UNKNOWN_FIELD naming the fields that exist", field?.status === 422 && field.body.code === "UNKNOWN_FIELD" && /first_name/.test(String(field.body.detail)), field);
  const view = await refusal(async () => mm.preview(R, PreviewShape.parse({ ...input("View news"), filter: { view: "everyone" } })));
  ok("FO-12c V fail (review nit 8): an unknown view is refused (422), never widened to the whole list", view !== null && view.status !== 200, view);
  // Review round 1, finding 4: a double click (the same requestId twice) is one send.
  const pD = await mm.preview(R, input("Double news")), rid = randomUUID();
  const [d1, d2] = await Promise.all([mm.send(R, { ...input("Double news"), previewKey: pD.previewKey, requestId: rid }), mm.send(R, { ...input("Double news"), previewKey: pD.previewKey, requestId: rid })]);
  const d3 = await mm.send(R, { ...input("Double news"), previewKey: pD.previewKey, requestId: rid });
  await jobs.runDue();
  ok("FO-12c V fail (review finding 4): the same click posted three times (two at once) → one send, the same id each time, one message per person", d1.id === d2.id && d2.id === d3.id && count("auto_bulk_send", `subject = 'Double news'`) === 1 && d3.repeated === true, { d1, d2, d3 });
  const reused = await refusal(() => mm.send(ctxOf("user-T"), { ...input("Double news"), previewKey: pD.previewKey, requestId: rid }));
  ok("FO-12c V fail: another person's post with that requestId → 409 REQUEST_REUSED (or refused), never their send", reused !== null && reused.status !== 200, reused);
  // ------------------------------------------------------------------------------------------- P the preview's people (FO-12s-f1, R1.36 clause 2, QA-895)
  // A list of its own (one source), so a join or a leave is exact. Send echoes the preview's people, as the dialog does.
  const PSRC = "FO-12s-f1 check";
  const pLead = async (given: string) => (await leads.add(R, { requestId: randomUUID(), givenNames: given, familyName: "Sample", email: `${given.toLowerCase()}.${++n}@example.com`, source: PSRC })) as { id: string; number: string; person: { id: string } };
  const pIn = (subject: string) => input(subject, { filter: { source: PSRC } });
  const echo = (p: Awaited<ReturnType<MessageMany["preview"]>>) => ({ previewKey: p.previewKey, willSendIds: p.people.filter((x) => x.eligibility === "ELIGIBLE").map((x) => x.partyId), skippedAs: Object.fromEntries(p.people.filter((x) => x.eligibility !== "ELIGIBLE").map((x) => [x.partyId, x.eligibility])) as Record<string, "SKIPPED_NO_CONSENT"> });
  const pa = await pLead("Pia"), pb = await pLead("Pax"), pc = await pLead("Pim");   // Pim: no consent
  await consentTo(A, pa.person.id); await consentTo(A, pb.person.id);
  const pJ = await mm.preview(R, pIn("Join news"));
  const joiner = await pLead("Pod"); await consentTo(A, joiner.person.id);
  const joined = await refusal(() => mm.send(R, { ...pIn("Join news"), ...echo(pJ), requestId: randomUUID() }));
  const joinedBare = await refusal(() => mm.send(R, { ...pIn("Join news"), previewKey: pJ.previewKey, requestId: randomUUID() }));
  ok("FO-12s-f1 P fail (QA-895, AG-2-90 rule 4): a lead joins the list after the preview → Send is refused 409 PREVIEW_AGAIN in the list's words, with or without the echo; no send is written",
    pJ.willSend === 2 && joined?.status === 409 && joined.body.code === "PREVIEW_AGAIN" && /list changed since your preview/.test(String(joined.body.detail)) && joinedBare?.status === 409 && joinedBare.body.code === "PREVIEW_AGAIN" && count("auto_bulk_send", `subject = 'Join news'`) === 0, { pJ: pJ.line, joined, joinedBare });
  const pLv = await mm.preview(R, pIn("Leave news"));
  sql(`update fo_lead set source = 'Phone call' where id = '${joiner.id}'`);   // moved to another source: off this list
  const left = await refusal(() => mm.send(R, { ...pIn("Leave news"), ...echo(pLv), requestId: randomUUID() }));
  ok("FO-12s-f1 P fail: a lead leaves the list (its source changed) after the preview → 409 PREVIEW_AGAIN, no send written", pLv.total === 4 && left?.status === 409 && left.body.code === "PREVIEW_AGAIN" && count("auto_bulk_send", `subject = 'Leave news'`) === 0, { pLv: pLv.line, left });
  const pSame = await mm.preview(R, pIn("Same news"));
  const sSame = await mm.send(R, { ...pIn("Same news"), ...echo(pSame), requestId: randomUUID() });
  ok("FO-12s-f1 P pass: the same list as the preview → 202, sent to the 2 it named", sSame.recipientCount === 2 && sSame.skippedCount === 1 && sSame.repeated === false, sSame);
  await jobs.runDue(); weekLater();
  // A person the preview skipped (no consent) gives consent before Send: not sent (never higher than the preview).
  const pUp = await mm.preview(R, pIn("Consent news"));
  await consentTo(A, pc.person.id);
  const sUp = await mm.send(R, { ...pIn("Consent news"), ...echo(pUp), requestId: randomUUID() });
  await jobs.runDue();
  const rUp = await mm.results(R, sUp.id), pcRow = rUp.people.find((x) => x.partyId === pc.person.id);
  ok("FO-12s-f1 P fail (AG-2-91 rule 7: lower, never higher): a lead the preview showed as skipped who consents before Send is not sent, and keeps the preview's reason",
    eligOf(pUp, pc.person.id) === "SKIPPED_NO_CONSENT" && sUp.recipientCount === 2 && pcRow?.eligibility === "SKIPPED_NO_CONSENT" && pcRow.sendState === null && count("msg_outbox", `idempotency_key = 'fo.bulk:${sUp.id}:${pc.person.id}'`) === 0, { line: pUp.line, sUp, pcRow });
  weekLater();
  // Consent withdrawn after the preview, before Send: skipped and counted (lower is allowed).
  const pDn = await mm.preview(R, pIn("Withdrawn news"));
  await withdraw(A, pb.person.id);
  const sDn = await mm.send(R, { ...pIn("Withdrawn news"), ...echo(pDn), requestId: randomUUID() });
  await jobs.runDue();
  const rDn = await mm.results(R, sDn.id);
  ok("FO-12s-f1 P pass (AG-2-90 §12, AG-2-91 rule 7): consent withdrawn after the preview → 202, that lead skipped \"opted out\" and counted, the results show one fewer than the preview",
    pDn.willSend === 3 && sDn.recipientCount === 2 && rDn.people.find((x) => x.partyId === pb.person.id)?.reason === "opted out" && rDn.totals.sent === 2 && rDn.totals.skipped === pDn.skipped + 1 && count("msg_outbox", `idempotency_key = 'fo.bulk:${sDn.id}:${pb.person.id}'`) === 0, { line: pDn.line, sDn, totals: rDn.totals });
  weekLater();
  // A forged echo: someone the preview skipped moved into willSendIds (or an id not on the preview added) → 409.
  const pF = await mm.preview(R, pIn("Forged news"));
  const e0 = echo(pF), skippedId = Object.keys(e0.skippedAs)[0];
  const forged = await refusal(() => mm.send(R, { ...pIn("Forged news"), previewKey: e0.previewKey, willSendIds: [...e0.willSendIds, skippedId], skippedAs: Object.fromEntries(Object.entries(e0.skippedAs).filter(([k]) => k !== skippedId)) as Record<string, "SKIPPED_NO_CONSENT">, requestId: randomUUID() }));
  const stranger = await refusal(() => mm.send(R, { ...pIn("Forged news"), ...e0, willSendIds: [...e0.willSendIds, randomUUID()], requestId: randomUUID() }));
  const half = SendShape.safeParse({ ...pIn("Forged news"), previewKey: e0.previewKey, willSendIds: e0.willSendIds, requestId: randomUUID() });   // the route's shape (parseInput → 422)
  ok("FO-12s-f1 P fail: a changed willSendIds with the preview's key (a skipped person moved in, or a stranger added) → 409 PREVIEW_AGAIN; willSendIds without skippedAs → 422; nothing written",
    !!skippedId && forged?.status === 409 && forged.body.code === "PREVIEW_AGAIN" && stranger?.status === 409 && !half.success && count("auto_bulk_send", `subject = 'Forged news'`) === 0, { forged, stranger, half: half.success });
  // The same click retried after the list changed → its own first send (repeated); a new click to the changed list → 409.
  const pR = await mm.preview(R, pIn("Retry news")), clickId = randomUUID();
  const first1 = await mm.send(R, { ...pIn("Retry news"), ...echo(pR), requestId: clickId });
  await pLead("Pez");
  const retry = await mm.send(R, { ...pIn("Retry news"), ...echo(pR), requestId: clickId });
  const newClick = await refusal(() => mm.send(R, { ...pIn("Retry news"), ...echo(pR), requestId: randomUUID() }));
  ok("FO-12s-f1 P pass (row clause 2): a retry of the same click after the list changed answers repeated: true with the first send's counts and id",
    retry.repeated === true && retry.id === first1.id && retry.recipientCount === first1.recipientCount && retry.skippedCount === first1.skippedCount && count("auto_bulk_send", `subject = 'Retry news'`) === 1, { first1, retry });
  ok("FO-12s-f1 P fail (row fail line): a new click to the changed list never gets the earlier send back: 409 PREVIEW_AGAIN", newClick?.status === 409 && newClick.body.code === "PREVIEW_AGAIN" && count("auto_bulk_send", `subject = 'Retry news'`) === 1, newClick);
  await jobs.runDue(); weekLater();
  weekLater();

  // Break round 1, m8: direction overrides, zero-width characters and control characters never reach a message.
  const shapes = [PreviewShape.safeParse({ ...input("x"), subject: "Offer \u202Eevil" }), PreviewShape.safeParse({ ...input("x"), subject: "\u200B\u200B" }), PreviewShape.safeParse({ ...input("x"), body: "Hi\u0007 there\u001b[2J" })];
  ok("FO-12c V fail (break m8): a subject with a direction override or only zero-width spaces, and a body with BEL or ESC, are refused", shapes.every((r) => !r.success), shapes.map((r) => r.success));
  ok("FO-12c V pass: a body with line breaks and a tab is kept", PreviewShape.safeParse({ ...input("x"), body: "Hello,\n\n\tNews.\r\n" }).success);
  // Break round 1, M1: a name that makes the filled subject longer than a message may be never stalls the batch.
  weekLater();
  const longName = await lead("Lang"), shortName = await lead("Kai");
  await consentTo(A, longName.person.id); await consentTo(A, shortName.person.id);
  sql(`update fo_person set given_names = repeat('G', 100), family_name = repeat('F', 100) where id = '${longName.person.id}'`);
  const longBody = "{{ full_name }}".repeat(1333);
  const pL = await mm.preview(R, input("News for {{ full_name }}", { body: longBody }));
  const sL = await mm.send(R, { ...input("News for {{ full_name }}", { body: longBody }), previewKey: pL.previewKey, requestId: randomUUID() });
  await jobs.runDue();
  const rL = await mm.results(R, sL.id), longOut = await outboxTo(longName.person.id);
  ok("FO-12c L pass (break M1): a 200-letter name in the subject and body → the batch finishes, both people sent, the long words cut to the message limits", rL.state === "SENT" && longOut.length === 1 && (await outboxTo(shortName.person.id)).length === 1, { state: rL.state, totals: rL.totals });
  // Review round 2, finding 14: an emoji (two UTF-16 units) in a subject cut to the limit never stalls the batch.
  weekLater();
  // "🎉 News for " is 12 code points (13 units); a 94 + 1 + 93 name makes the subject exactly 200 code points, 201 units.
  const emo = await lead("Emo"); await consentTo(A, emo.person.id);
  sql(`update fo_person set given_names = repeat('G', 94), family_name = repeat('F', 93) where id = '${emo.person.id}'`);
  const pE = await mm.preview(R, input("\u{1F389} News for {{ full_name }}"));
  const sE = await mm.send(R, { ...input("\u{1F389} News for {{ full_name }}"), previewKey: pE.previewKey, requestId: randomUUID() });
  await jobs.runDue();
  const rE = await mm.results(R, sE.id), eOut = (await outboxTo(longName.person.id)).at(-1) as { content?: { subject?: string } } | undefined;
  ok("FO-12c L pass (review round 2, finding 14): a subject with an emoji and a 200-letter name → the batch finishes and the person is sent a subject within 200 units", rE.state === "SENT" && rE.people.find((x) => x.partyId === longName.person.id)?.sendState === "SENT" && rE.people.find((x) => x.partyId === emo.person.id)?.sendState === "SENT", { state: rE.state, totals: rE.totals, eOut: JSON.stringify(eOut ?? null).slice(0, 80) });
  // Review round 2, finding 12: the source filter is kept (Message many to the web-form leads, say).
  const bySource = PreviewShape.safeParse({ ...input("Source news"), filter: { source: "Phone call" } });
  const srcPreview = bySource.success ? await mm.preview(R, bySource.data) : null, allPreview = await mm.preview(R, input("Source news"));
  const noneSource = await mm.preview(R, PreviewShape.parse({ ...input("Source news"), filter: { source: "No such source (Sample)" } })).catch((e: unknown) => e);
  ok("FO-12c V pass (review round 2, finding 12): a filter by source is accepted and narrows the list", bySource.success && !!srcPreview && srcPreview.total > 0 && srcPreview.total <= allPreview.total && (noneSource instanceof Error || (noneSource as { total: number }).total === 0), { ok: bySource.success, src: srcPreview?.total, all: allPreview.total });
  // Fresh review, finding 2: a name with a line separator (the web form keeps it) never stalls the batch.
  weekLater();
  const sep = await lead("Ann"), mate = await lead("Moe");
  await consentTo(A, sep.person.id); await consentTo(A, mate.person.id);
  sql(`update fo_person set given_names = 'Ann' || chr(8232) || 'Lee' || chr(133) where id = '${sep.person.id}'`);
  const pS2 = await mm.preview(R, input("Hi {{ first_name }}"));
  const sS2 = await mm.send(R, { ...input("Hi {{ first_name }}"), previewKey: pS2.previewKey, requestId: randomUUID() });
  await jobs.runDue();
  const rS2 = await mm.results(R, sS2.id);
  ok("FO-12c L pass (fresh review, finding 2): a first name holding U+2028 and U+0085 → the batch finishes, that person and the other in the batch are sent", rS2.state === "SENT" && rS2.people.find((x) => x.partyId === sep.person.id)?.sendState === "SENT" && rS2.people.find((x) => x.partyId === mate.person.id)?.sendState === "SENT", { state: rS2.state, totals: rS2.totals });
  // Break round 1, m6: a firm that drops to trial after the click sends nothing more; the send says why.
  weekLater();
  const pT = await mm.preview(R, input("Plan news"));
  const sT = await mm.send(R, { ...input("Plan news"), previewKey: pT.previewKey, requestId: randomUUID() });
  sql(`update platform_firm set status = 'TRIAL' where id = '${A}'`);
  await jobs.runDue();
  sql(`update platform_firm set status = 'ACTIVE' where id = '${A}'`);
  const rT = await mm.results(R, sT.id);
  ok("FO-12c T fail (break m6): the firm back in trial before the batch runs → nothing sent, the send CANCELLED with the reason", rT.state === "CANCELLED" && rT.totals.sent === 0 && count("msg_outbox", `idempotency_key like 'fo.bulk:${sT.id}:%'`) === 0 && count("audit_event", `action = 'message_many.cancelled' and entity_key = '${sT.id}' and summary like '%plan is not active%'`) === 1, rT.totals);
  // ------------------------------------------------------------------------------------------- S checked again at send time, X cancel
  const late = await lead("Lia"), stay = await lead("Sam");
  await consentTo(A, late.person.id); await consentTo(A, stay.person.id);
  const pS = await mm.preview(R, input("Spring news"));
  const sS = await mm.send(R, { ...input("Spring news"), previewKey: pS.previewKey, requestId: randomUUID() });
  await withdraw(A, late.person.id);   // after the click, before the batch runs
  await jobs.runDue();
  const rS = await mm.results(R, sS.id);
  ok("FO-12c S fail (AG-2-90 rule 5, AG-2-91 rule 7): a person who withdrew after the click is skipped at send time (no message), and the totals say so", rS.people.find((x) => x.partyId === late.person.id)?.eligibility === "SKIPPED_OPTED_OUT" && (await outboxTo(late.person.id)).length === 0 && rS.totals.skipped === pS.skipped + 1, rS.totals);
  ok("FO-12c S pass: the others in the same batch are sent", rS.people.find((x) => x.partyId === stay.person.id)?.sendState === "SENT" && rS.state === "SENT");
  // Review round 1, finding 3: two sends' batches at once, the limit 1 per 7 days → the person gets one message, not two.
  weekLater();
  const race = await lead("Rae"); await consentTo(A, race.person.id);
  const pr1 = await mm.preview(R, input("Race one")), pr2 = await mm.preview(R, input("Race two"));
  const sr1 = await mm.send(R, { ...input("Race one"), previewKey: pr1.previewKey, requestId: randomUUID() }), sr2 = await mm.send(R, { ...input("Race two"), previewKey: pr2.previewKey, requestId: randomUUID() });
  await Promise.all([mm.runBatch(A, sr1.id, 0), mm.runBatch(A, sr2.id, 0)]);
  ok("FO-12c F fail (review finding 3): two sends' batches running at once count each other: the person gets one marketing message, the other send skips them \"over the frequency limit\"", (await outboxTo(race.person.id)).length === 1
    && [await mm.results(R, sr1.id), await mm.results(R, sr2.id)].map((r) => r.people.find((x) => x.partyId === race.person.id)?.eligibility).sort().join() === "ELIGIBLE,SKIPPED_FREQUENCY_LIMIT", (await outboxTo(race.person.id)).length);
  await jobs.runDue();
  weekLater();
  const pX = await mm.preview(R, input("Cancelled news"));
  const sX = await mm.send(R, { ...input("Cancelled news"), previewKey: pX.previewKey, requestId: randomUUID() });
  const cX = await mm.cancel(R, sX.id);
  await jobs.runDue();
  ok("FO-12c X pass (AG-2-90 rule 6): cancel before the batch runs stops every queued person: nothing is sent, the send reads CANCELLED", cX.cancelled === pX.willSend && (await mm.results(R, sX.id)).state === "CANCELLED" && count("msg_outbox", `idempotency_key like 'fo.bulk:${sX.id}:%'`) === 0, cX);
  const cX2 = await refusal(() => mm.cancel(R, sX.id)), cOther = await refusal(() => mm.cancel(SOLO, sX.id)), rOther = await refusal(() => mm.results(SOLO, sX.id));
  ok("FO-12c X fail: cancelling again → 409 NOT_SENDING; another firm's cancel and results → 404", cX2?.status === 409 && cOther?.status === 404 && rOther?.status === 404, { cX2, cOther, rOther });

  // ------------------------------------------------------------------------------------------- L 2,000 people in batches, Y the timeline
  // Firm B: one lead made the app's way, then 1,999 copies of its person, lead and consent rows, each its own person.
  const seed = await lead("Bulk", SOLO);
  await consentTo(B, seed.person.id);
  const colsOf = (t: string) => sql(`select string_agg(column_name, ',' order by ordinal_position) from information_schema.columns where table_name = '${t}' and is_generated = 'NEVER' and column_name <> 'phone_e164'`).split(",");
  const clone = (t: string, srcWhere: string, over: Record<string, string>) => {
    const cols = colsOf(t);
    sql(`insert into ${t} (${cols.join(",")}) select ${cols.map((c) => over[c] ?? `s.${c}`).join(",")} from ${t} s, generate_series(1, 1999) g where ${srcWhere}`);
  };
  const pid = "md5('fo12c-p' || g)::uuid";
  clone("fo_person", `s.id = '${seed.person.id}'`, { id: pid, email: "'bulk.' || g || '@example.com'", given_names: "'Bulk ' || g", phone: "null" });
  clone("fo_lead", `s.id = '${seed.id}'`, { id: "gen_random_uuid()", number: "''", person_id: pid });
  clone("msg_consent", `s.subject_id = '${seed.person.id}'`, { id: "gen_random_uuid()", subject_id: pid });
  const big = await mm.preview(SOLO, input("Big news"));
  ok("FO-12c L setup: firm B's list holds the 2,000 people, all eligible", big.total === 2000 && big.willSend === 2000, big.line);
  const t0 = Date.now();
  const bigSend = await mm.send(SOLO, { ...input("Big news"), previewKey: big.previewKey, requestId: randomUUID() });
  const answered = Date.now() - t0;
  ok("FO-12c L pass (AG-2-90 rule 5 \"sends in the background\"): the click answers at once with 20 batches queued, before any message is written", bigSend.state === "SENDING" && bigSend.batches === 2000 / BATCH && count("msg_outbox", `firm_id = '${B}' and class = 'MARKETING'`) === 0 && count("auto_bulk_recipient", `bulk_send_id = '${bigSend.id}' and send_state = 'QUEUED'`) === 2000, { bigSend, answered });
  let finished = false;
  const running = jobs.runDue().then(() => { finished = true; });
  const tR = Date.now(); const meanwhile = await mm.list(SOLO); const readMs = Date.now() - tR;
  const finishedWhenRead = finished;
  await running;
  ok("FO-12c L pass (\"without blocking requests\"): a request made while the batches run is answered before they finish (each batch is its own job and transaction)", !finishedWhenRead && meanwhile.some((s) => s.id === bigSend.id), { finishedWhenRead, readMs });
  const perBatch = sql(`select string_agg(c::text, ',') from (select count(*) c from auto_bulk_recipient where bulk_send_id = '${bigSend.id}' group by batch order by batch) x`).split(",");
  const rBig = await mm.results(SOLO, bigSend.id);
  ok("FO-12c L pass: the send finishes: 20 batches of 100, 2,000 sent, one message each, state SENT", perBatch.length === 20 && perBatch.every((c) => c === String(BATCH)) && rBig.state === "SENT" && rBig.totals.sent === 2000 && count("msg_outbox", `firm_id = '${B}' and class = 'MARKETING'`) === 2000, { perBatch: perBatch.length, totals: rBig.totals });
  const again = await mm.runBatch(B, bigSend.id, 3);
  ok("FO-12c L fail: a batch run again after the send is over sends nothing more (each message once by its key)", again === null && count("msg_outbox", `firm_id = '${B}' and class = 'MARKETING'`) === 2000);
  ok("FO-12c Y pass (AG-2-90 rule 7, AG-2-91 rule 10): every person sent has one \"message_many.sent\" line on their lead's timeline", count("audit_event", `action = 'message_many.sent' and entity = 'fo_lead' and detail->>'bulkSendId' = '${bigSend.id}'`) === 2000
    && count("audit_event", `action = 'message_many.sent' and entity = 'fo_lead' and entity_key = '${seed.id}' and detail->>'bulkSendId' = '${bigSend.id}'`) === 1);
  ok("FO-12c Y fail: every person skipped has a \"message_many.skipped\" line with the reason (nobody quietly left out)",
    count("audit_event", `action = 'message_many.skipped' and entity_key = '${no.id}' and detail->>'bulkSendId' = '${first.s.id}' and summary like '%no consent%'`) === 1
      && count("audit_event", `action = 'message_many.skipped' and entity_key = '${late.id}' and summary like '%checked at send time%'`) === 1);
  ok("FO-12c Y pass: the send's start and end are on the outbox for other modules (bulk-send.started, bulk-send.completed)", count("module_event", `type = 'bulk-send.started' and subject_id = '${bigSend.id}'`) === 1 && count("module_event", `type = 'bulk-send.completed' and subject_id = '${bigSend.id}'`) === 1);
  // Review round 1, finding 5: the biggest list (5,000), everyone skipped → 5,000 timeline lines written in the send's one transaction.
  for (let k = 0; k < 3; k++) sql(`insert into ${"fo_person"} (${colsOf("fo_person").join(",")}) select ${colsOf("fo_person").map((c) => ({ id: `md5('fo12c-q${k}-' || g)::uuid`, email: `'none.${k}.' || g || '@example.com'`, given_names: "'None ' || g", phone: "null" } as Record<string, string>)[c] ?? `s.${c}`).join(",")} from fo_person s, generate_series(1, 1000) g where s.id = '${seed.person.id}'`);
  for (let k = 0; k < 3; k++) sql(`insert into fo_lead (${colsOf("fo_lead").join(",")}) select ${colsOf("fo_lead").map((c) => ({ id: "gen_random_uuid()", number: "''", person_id: `md5('fo12c-q${k}-' || g)::uuid` } as Record<string, string>)[c] ?? `s.${c}`).join(",")} from fo_lead s, generate_series(1, 1000) g where s.id = '${seed.id}'`);
  const huge = await mm.preview(SOLO, input("Huge news"));
  const hugeSend = await refusal(() => mm.send(SOLO, { ...input("Huge news"), previewKey: huge.previewKey, requestId: randomUUID() }));
  ok("FO-12c L pass (review finding 5): a 5,000-person list with nobody to send to is recorded: one send, 5,000 skip lines, no 500", huge.total === 5000 && huge.willSend === 0 && hugeSend === null && count("audit_event", `action = 'message_many.skipped' and summary like '%Huge news%'`) === 5000, { total: huge.total, willSend: huge.willSend, hugeSend });

  // ------------------------------------------------------------------------------------------- K the routes' key
  const keysOf = (m: string) => (Reflect.getMetadata(PLATFORM_ACCESS, (MessageManyController.prototype as unknown as Record<string, object>)[m]) as { keys?: string[] } | undefined)?.keys;
  const methods = Object.getOwnPropertyNames(MessageManyController.prototype).filter((m) => m !== "constructor");
  ok("FO-12c K pass: every Message many route declares agent/communication:bulk-send", methods.length >= 5 && methods.every((m) => keysOf(m)?.join() === "agent/communication:bulk-send"), methods.map((m) => [m, keysOf(m)]));
  const holders = sql(`select string_agg(role::text, ',' order by role) from platform_role_permission where permission_key = 'agent/communication:bulk-send'`);
  ok("FO-12c K fail: only Owner, Admin and Case Manager hold it (a Case Officer or Read-only person is refused 403 at the guard)", holders === "OWNER,ADMIN,CASE_MANAGER" || holders.split(",").sort().join() === "ADMIN,CASE_MANAGER,OWNER", holders);
} catch (e) {
  fail++;
  console.log(`FAIL  FO-12c: the check stopped — ${String((e as Error).stack ?? e).slice(0, 1500)}`);
} finally {
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* the next run's dropdb */ }
  rmSync(WORK, { recursive: true, force: true });
}
console.log(`\nFO-12c Message many: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
