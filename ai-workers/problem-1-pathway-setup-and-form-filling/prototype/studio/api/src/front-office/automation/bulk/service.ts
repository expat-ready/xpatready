// FO-12c (R1.36; AG-2-90 rules 1-12, AG-2-91 rules 1-9): Message many. A person with agent/communication:bulk-send
// previews one message to their filtered lead list, then clicks Send; nothing follows it automatically.
//   * Preview (AG-2-90 rule 4, AG-2-91 rule 7): counts and names by reason ("will send to 41, skipped 7: no consent 5,
//     quiet 2"), and a preview key: the hash of the channel, the words, the filter and every person on the list with what
//     the preview showed for them (FO-12s-f1, R1.36 clause 2, QA-895). Send carries that key and echoes the preview's
//     people (`willSendIds`, `skippedAs`); changed words or filter, or anyone who joined or left the list since → 409
//     PREVIEW_AGAIN (AG-2-90 §12: the person previews again). The recipients are only the people the preview showed as
//     getting it who can still get it: lower is allowed and counted, never higher (AG-2-91 rule 7). A Send without the
//     echo is held to the list and eligibility as read now (any change → 409). The key is a plain hash, not signed: it
//     catches an out-of-date or changed echo, not a sender who recomputes it on purpose (review and break r1); such a
//     sender holds bulk-send and could preview again, and consent, quiet and the limit are still checked at the click
//     and by the worker.
//   * Send (rules 4, 5): one transaction writes the send (SENDING, the preview's counts) and one recipient row per person
//     with eligibility as read now, then queues one JobPort job per batch of BATCH people (Sample 100) and answers at
//     once: the request never waits for the messages (a 2,000-person send is 20 jobs). Each batch job, as its firm: the
//     send locked; cancelled → nothing; else each still-QUEUED person is checked again (consent, quiet, frequency) and
//     handed to MessagePort (class MARKETING: the gate checks consent once more), or skipped with the reason. Each send and
//     each skip is one audit line on the lead (the person's timeline, sales/timeline.ts). The last batch marks the send
//     SENT and writes `bulk-send.completed`; Send writes `bulk-send.started`.
//   * Cancel (rule 6): SENDING → CANCELLED; queued recipients → CANCELLED and their jobs cancelled; sent stay sent.
//   * Trial (map row 48's guard): a firm that is not ACTIVE (in trial, on hold) cannot Message many: 403 TRIAL, said.
//   * WhatsApp (rules 3, 11): offered only once the firm's provider is connected (`whatsAppReady`; not connected → 409
//     WHATSAPP_NOT_CONNECTED, said); never falls back to email.
//   * Results (rule 7): totals and per person (sent, skipped with its reason; opened and replied stay empty until AG-10
//     reports opens and replies: not known yet).
// Merge fields: {{ first_name }}, {{ full_name }} and {{ firm_name }} (ports/messages.ts fillFields: an unknown one is
// refused at the preview, 422).
import { HttpException, HttpStatus } from "@nestjs/common";
import { VIEWS } from "../../sales/leads.ts";
import type { Prisma, PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { AuditPort } from "../../../../../ports/audit.ts";
import type { ConsentPort } from "../../../../../ports/consent.ts";
import { BULK_SEND_EVENT, BulkSendPayload } from "../../../../../ports/events/bulk-send.ts";
import type { JobPort } from "../../../../../ports/jobs.ts";
import { fillFields, MessageRefused, type MessagePort } from "../../../../../ports/messages.ts";
import { firmScope, withFirm } from "../../../platform/firm-scope.ts";
import type { StaffContext } from "../../../platform/identity/keys.ts";
import { audience, channelValue, eligibility, SKIP_WORDS, type Eligibility, type LeadFilter, type Person } from "./audience.ts";

type Tx = Prisma.TransactionClient;
export const BULK_QUEUE = "front_office.message_many";
/** Sample: people per batch job. */
export const BATCH = 100;
export const batchJobKey = (sendId: string, n: number) => `fo.bulk:${sendId}:batch:${n}`;
export const bulkMessageKey = (sendId: string, partyId: string) => `fo.bulk:${sendId}:${partyId}`;
export const LIST_KIND = "fo.sales.leads";
const oneLine = (t: string) => ![...t].some((c) => { const n = c.codePointAt(0) ?? 0; return n <= 0x1f || (n >= 0x7f && n <= 0x9f) || n === 0x2028 || n === 0x2029; });
/** Direction overrides and zero-width characters (break round 1, m8): never in a subject or a message. */
const hidden = (n: number) => (n >= 0x200b && n <= 0x200f) || (n >= 0x202a && n <= 0x202e) || (n >= 0x2066 && n <= 0x2069) || n === 0xfeff;
const noHidden = (t: string) => ![...t].some((c) => hidden(c.codePointAt(0) ?? 0));
/** A body may hold line breaks and tabs, never another control character. */
const bodyChars = (t: string) => ![...t].some((c) => { const n = c.codePointAt(0) ?? 0; return (n <= 0x1f && n !== 0x09 && n !== 0x0a && n !== 0x0d) || (n >= 0x7f && n <= 0x9f) || hidden(n); });
/** MessagePort's limits (ports/messages.ts Words): a filled-in message is cut to them, never refused mid-batch (break M1). */
const SUBJECT_MAX = 200, TEXT_MAX = 100_000;
/** Cut to `max` UTF-16 units, never splitting a surrogate pair: at most zod's limit (zod 4.6.7 counts code points, fewer). */
function fit(t: string, max: number): string {
  if (t.length <= max) return t;
  let end = max - 1;
  if (end > 0 && /[\uD800-\uDBFF]/.test(t[end - 1])) end--;   // a high surrogate whose pair would be cut
  return `${t.slice(0, end)}\u2026`;
}

export const FilterShape = z.strictObject({
  // An unknown view is named (422), never widened to "all" (review round 1, nit 8).
  view: z.enum(VIEWS).optional(), source: z.union([z.string().max(500), z.array(z.string().max(200)).max(50)]).optional(),
  owner: z.string().max(100).optional(), from: z.string().max(40).optional(), to: z.string().max(40).optional(),
});
export const PreviewShape = z.strictObject({
  listKind: z.literal(LIST_KIND), filter: FilterShape.default({}), channel: z.enum(["EMAIL", "WHATSAPP"]),
  templateKey: z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/).max(100),
  subject: z.string().trim().min(1, "Give the message a subject.").max(200).refine(oneLine, "The subject is one line.").refine(noHidden, "The subject has hidden characters: type it again."),
  body: z.string().trim().min(1, "Write the message.").max(20_000).refine(bodyChars, "The message has hidden characters: type it again."),
});
/** The click: the preview it follows and the click's own uuid (`requestId`, made once per click: a repeat answers the first send). */
// FO-12s-f1: the preview's people echoed back, checked by the key (a changed echo → 409 PREVIEW_AGAIN).
const SKIP_VALUES = ["SKIPPED_NO_CONSENT", "SKIPPED_OPTED_OUT", "SKIPPED_QUIET", "SKIPPED_NO_CHANNEL", "SKIPPED_FREQUENCY_LIMIT"] as const satisfies readonly Exclude<Eligibility, "ELIGIBLE">[];
export const SendShape = PreviewShape.extend({
  previewKey: z.string().regex(/^[0-9a-f]{64}$/), requestId: z.string().uuid(),
  willSendIds: z.array(z.string().uuid()).max(5_000).optional(),
  skippedAs: z.record(z.string().uuid(), z.enum(SKIP_VALUES)).refine((r) => Object.keys(r).length <= 5_000, "Too many people.").optional(),
}).refine((s) => (s.willSendIds === undefined) === (s.skippedAs === undefined), { message: "Send willSendIds and skippedAs together.", path: ["willSendIds"] });
export type PreviewInput = z.output<typeof PreviewShape>;

const problem = (status: number, code: string, detail: string, extra: Record<string, unknown> = {}) => new HttpException({ type: `https://expatready.local/problems/${code.toLowerCase()}`, title: detail, status, detail, code, ...extra }, status);
const SKIPS = Object.keys(SKIP_WORDS) as Exclude<Eligibility, "ELIGIBLE">[];

export type BulkDeps = { db: PrismaClient; consent: ConsentPort<Tx>; messages: MessagePort<Tx>; jobs: JobPort; audit: AuditPort<Tx>; whatsAppReady?: (firmId: string) => Promise<boolean>; now?: () => Date };

export class MessageMany {
  readonly #now: () => Date;
  constructor(private readonly d: BulkDeps) { this.#now = d.now ?? (() => new Date()); }

  async register(): Promise<void> { await this.d.jobs.handle(BULK_QUEUE, async (j) => { if (j.firmId) await this.runBatch(j.firmId, String(j.payload.sendId), Number(j.payload.batch)); }); }
  async onModuleInit(): Promise<void> { await this.register(); }

  /** The firm may Message many (map row 48: never in trial) and the channel is open to it (rule 11). */
  async #guard(firmId: string, channel: "EMAIL" | "WHATSAPP"): Promise<{ firmName: string }> {
    const f = await this.d.db.platformFirm.findFirst({ where: { id: firmId }, select: { status: true, operatingName: true } });
    if (!f || f.status !== "ACTIVE") throw problem(HttpStatus.FORBIDDEN, "TRIAL", "Message many starts once your firm's plan is active: it is not available during the trial.");
    if (channel === "WHATSAPP" && !(await (this.d.whatsAppReady?.(firmId) ?? Promise.resolve(false)))) throw problem(HttpStatus.CONFLICT, "WHATSAPP_NOT_CONNECTED", "WhatsApp sending starts once your firm's WhatsApp provider is connected. Choose email, or connect WhatsApp first.");
    return { firmName: f.operatingName };
  }

  /** The words, the filter and every person with what the preview showed for them, sorted by id (FO-12s-f1). */
  #previewKey(i: PreviewInput, shown: (readonly [string, Eligibility])[]): string {
    const people = [...shown].sort(([a, x], [b, y]) => a < b ? -1 : a > b ? 1 : x < y ? -1 : x > y ? 1 : 0);
    return createHash("sha256").update(JSON.stringify([i.listKind, i.channel, i.templateKey, i.subject, i.body, Object.entries(i.filter).sort(([a], [b]) => a.localeCompare(b)), people])).digest("hex");
  }

  #words(i: PreviewInput, firmName: string, p: Pick<Person, "givenNames" | "familyName" | "name">) {
    // A merged value is one plain line: a control, line-separator or hidden character a name may hold (the web form keeps
    // them) becomes a space, so MessagePort's one-line subject never refuses it mid-batch (fresh review, finding 2).
    const clean = (v: string) => [...v].map((c) => { const n = c.codePointAt(0) ?? 0; return n <= 0x1f || (n >= 0x7f && n <= 0x9f) || n === 0x2028 || n === 0x2029 || hidden(n) ? " " : c; }).join("").replace(/ {2,}/g, " ").trim() || "(no name)";
    const values = { first_name: clean(p.givenNames ?? p.name), full_name: clean(p.name), firm_name: clean(firmName) };
    return { subject: fit(fillFields(i.subject, values), SUBJECT_MAX), text: fit(fillFields(i.body, values), TEXT_MAX) };
  }

  async #read(ctx: StaffContext, i: PreviewInput) {
    const { firmName } = await this.#guard(ctx.firmId, i.channel);
    try { this.#words(i, firmName, { givenNames: "A", familyName: "B", name: "A B" }); } catch (e) {
      if (e instanceof MessageRefused) throw problem(422, "UNKNOWN_FIELD", `${e.message.replace(/^the template needs/, "The message uses")}: use {{ first_name }}, {{ full_name }} or {{ firm_name }}.`);
      throw e;
    }
    const { people, tooMany } = await withFirm(ctx.firmId, () => audience(this.d.db, ctx, i.filter as LeadFilter));
    if (tooMany) throw problem(HttpStatus.CONFLICT, "TOO_MANY", `This list holds more than 5,000 people. Narrow the filter and preview again.`);
    const elig = await withFirm(ctx.firmId, () => this.d.db.$transaction((tx) => eligibility(tx, this.d.consent, ctx.firmId, i.channel, people, this.#now()), { timeout: 60_000 }));
    return { firmName, people, elig };
  }

  /** AG-2-90 rule 4, AG-2-91 rules 2, 7: who will get it and who is skipped, by name and reason. Reads only. */
  async preview(ctx: StaffContext, i: PreviewInput) {
    const { people, elig } = await this.#read(ctx, i);
    const willSend = people.filter((p) => elig.get(p.partyId) === "ELIGIBLE").length;
    const byReason = Object.fromEntries(SKIPS.map((r) => [r, people.filter((p) => elig.get(p.partyId) === r).length]));
    const skipped = people.length - willSend;
    const parts = SKIPS.filter((r) => byReason[r]).map((r) => `${SKIP_WORDS[r]} ${byReason[r]}`);
    return {
      previewKey: this.#previewKey(i, people.map((p) => [p.partyId, elig.get(p.partyId)!] as const)), total: people.length, willSend, skipped, byReason,
      line: `Will send to ${willSend}, skipped ${skipped}${parts.length ? `: ${parts.join(", ")}` : ""}.`,
      people: people.map((p) => ({ partyId: p.partyId, leadId: p.leadId, leadNumber: p.leadNumber, name: p.name, eligibility: elig.get(p.partyId)!, reason: elig.get(p.partyId) === "ELIGIBLE" ? null : SKIP_WORDS[elig.get(p.partyId) as Exclude<Eligibility, "ELIGIBLE">] })),
    };
  }

  /** AG-2-90 rules 4, 5: the person's click. Writes the send and its recipients, queues the batches, answers at once. */
  async send(ctx: StaffContext, s: z.output<typeof SendShape>) {
    await this.#guard(ctx.firmId, s.channel);   // a trial firm hears why first, whatever the key
    const again = await this.#repeat(ctx, s.requestId);   // a double click or a retried post: the first send's answer
    if (again) return again;
    const { people, elig: now0 } = await this.#read(ctx, s);
    // FO-12s-f1 (R1.36 clause 2, QA-895): the preview's people, as echoed (or, with no echo, as read now), must be the
    // preview's (the key) and still be the list's (joined or left → refused, nothing written).
    const shown: (readonly [string, Eligibility])[] = s.willSendIds && s.skippedAs
      ? [...s.willSendIds.map((id) => [id, "ELIGIBLE"] as const), ...Object.entries(s.skippedAs)]
      : people.map((p) => [p.partyId, now0.get(p.partyId)!] as const);
    if (s.previewKey !== this.#previewKey(s, shown)) throw problem(HttpStatus.CONFLICT, "PREVIEW_AGAIN", "The message or the list changed since the preview. Preview again before sending.");
    const before = new Map(shown);
    if (before.size !== people.length || people.some((p) => !before.has(p.partyId))) throw problem(HttpStatus.CONFLICT, "PREVIEW_AGAIN", "The list changed since your preview. Preview again to see who gets it now.");
    // Only those the preview showed as getting it, if they still can (AG-2-91 rule 7: lower, never higher); someone the
    // preview skipped keeps that reason even if they could get it now.
    const elig = new Map(people.map((p) => {
      const was = before.get(p.partyId)!, is = now0.get(p.partyId)!;
      return [p.partyId, was === "ELIGIBLE" || is !== "ELIGIBLE" ? is : was] as const;
    }));
    const by = `staff:${ctx.staffId}`, now = this.#now();
    const eligible = people.filter((p) => elig.get(p.partyId) === "ELIGIBLE");
    const batches = Math.ceil(eligible.length / BATCH);
    let id: string;
    try { id = await withFirm(ctx.firmId, () => this.d.db.$transaction(async (tx) => {
      const send = await tx.autoBulkSend.create({ data: {
        firmId: ctx.firmId, requestId: s.requestId, module: "fo", listKind: s.listKind, channel: s.channel, templateKey: s.templateKey, subject: s.subject, body: s.body, filterSnapshot: s.filter as Prisma.InputJsonValue,
        createdBy: by, startedAt: now, previewCount: eligible.length, previewSkipped: people.length - eligible.length, recipientCount: eligible.length, skippedCount: people.length - eligible.length,
        ...(eligible.length ? {} : { state: "SENT" as const, finishedAt: now }),
      }, select: { id: true } });
      const order = new Map(eligible.map((p, n) => [p.partyId, Math.floor(n / BATCH)] as const));
      await tx.autoBulkRecipient.createMany({ data: people.map((p) => {
        const e = elig.get(p.partyId)!;
        return { firmId: ctx.firmId, bulkSendId: send.id, partyId: p.partyId, contextKind: "lead", contextId: p.leadId, channelValueNormalised: channelValue(s.channel, p), eligibility: e, sendState: e === "ELIGIBLE" ? "QUEUED" as const : null, batch: order.get(p.partyId) ?? 0 };
      }) });
      // One timeline line per person skipped at the click (AG-2-91 rule 10: "nobody is quietly left out").
      for (const p of people.filter((x) => elig.get(x.partyId) !== "ELIGIBLE")) await this.#line(tx, ctx.firmId, by, p.leadId, "message_many.skipped", `Message many "${s.subject}" not sent: ${SKIP_WORDS[elig.get(p.partyId) as Exclude<Eligibility, "ELIGIBLE">]}.`, send.id);
      await this.d.audit.record(tx, { firmId: ctx.firmId, actor: by, action: "message_many.started", entity: "plat_auto_bulk_send", entityKey: send.id,
        summary: `Message many by ${s.channel === "EMAIL" ? "email" : "WhatsApp"}: ${eligible.length} to send, ${people.length - eligible.length} skipped.`,
        detail: { channel: s.channel, listKind: s.listKind, recipientCount: eligible.length, skippedCount: people.length - eligible.length, filter: JSON.stringify(s.filter).slice(0, 200) }, before: null, after: { state: eligible.length ? "SENDING" : "SENT" } });
      await this.#event(tx, ctx.firmId, BULK_SEND_EVENT.BULK_SEND_STARTED, send.id, s.channel, eligible.length, 0, people.length - eligible.length);
      if (!eligible.length) await this.#event(tx, ctx.firmId, BULK_SEND_EVENT.BULK_SEND_COMPLETED, send.id, s.channel, 0, 0, people.length);
      return send.id;
    // One audit line per person skipped: a 5,000-person list is 5,000 lines in this one transaction (finding 5).
    }, { timeout: 120_000 })); } catch (e) {
      if ((e as { code?: string }).code === "P2002") { const first = await this.#repeat(ctx, s.requestId); if (first) return first; }   // the same click twice at once
      throw e;
    }
    for (let n = 0; n < batches; n++) await this.d.jobs.enqueue(BULK_QUEUE, { sendId: id, batch: n }, { key: batchJobKey(id, n), firmId: ctx.firmId });
    return { id, state: eligible.length ? "SENDING" : "SENT", recipientCount: eligible.length, skippedCount: people.length - eligible.length, batches, repeated: false as const };
  }

  /** The send this click already made (same firm, same requestId), answered as the first answer was; null when none. */
  async #repeat(ctx: StaffContext, requestId: string) {
    const r = await withFirm(ctx.firmId, () => this.d.db.autoBulkSend.findFirst({ where: firmScope(ctx.firmId, { requestId }), select: { id: true, state: true, previewCount: true, previewSkipped: true, createdBy: true, recipients: { select: { batch: true, eligibility: true } } } }));
    if (!r) return null;
    if (r.createdBy !== `staff:${ctx.staffId}`) throw problem(HttpStatus.CONFLICT, "REQUEST_REUSED", "This send's request id was already used. Preview again.");
    const batches = r.previewCount ? Math.max(...r.recipients.filter((x) => x.eligibility === "ELIGIBLE").map((x) => x.batch), 0) + 1 : 0;
    return { id: r.id, state: r.state, recipientCount: r.previewCount, skippedCount: r.previewSkipped, batches, repeated: true as const };
  }

  async #line(tx: Tx, firmId: string, actor: string, leadId: string, action: string, summary: string, sendId: string) {
    await this.d.audit.record(tx, { firmId, actor, action, entity: "fo_lead", entityKey: leadId, summary: summary.slice(0, 600), detail: { bulkSendId: sendId }, before: null, after: null });
  }
  async #event(tx: Tx, firmId: string, type: string, sendId: string, channel: string, recipientCount: number, sentCount: number, skippedCount: number) {
    const key = `${sendId}:${type === BULK_SEND_EVENT.BULK_SEND_STARTED ? "started" : "completed"}`;
    await tx.moduleEvent.create({ data: { firmId, type, subjectId: sendId, payload: BulkSendPayload.parse({ key, bulkSendId: sendId, channel, recipientCount, sentCount, skippedCount }) as Prisma.InputJsonValue } });
  }

  /** One batch, as its firm (the job). Safe to repeat: only QUEUED recipients are handled, each message once by its key. */
  async runBatch(firmId: string, sendId: string, batch: number): Promise<{ sent: number; skipped: number } | null> {
    if (!z.string().uuid().safeParse(sendId).success || !Number.isInteger(batch) || batch < 0) return null;
    const out = await withFirm(firmId, () => this.d.db.$transaction(async (tx) => {
      const [lock] = await tx.$queryRaw<{ state: string }[]>`SELECT state::text FROM auto_bulk_send WHERE firm_id = ${firmId}::uuid AND id = ${sendId}::uuid FOR UPDATE`;
      if (!lock || lock.state !== "SENDING") return null;
      const send = await tx.autoBulkSend.findUniqueOrThrow({ where: { id: sendId } });
      // The frequency limit is counted under a lock per person (in id order: no deadlock), so two batches, sends or
      // copies of the app at once count each other's messages (review round 1, finding 3).
      const ids = (await tx.autoBulkRecipient.findMany({ where: firmScope(firmId, { bulkSendId: sendId, batch, sendState: "QUEUED" as const }), select: { partyId: true } })).map((r) => r.partyId).sort();
      for (const pid of ids) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`fo.marketing:${firmId}:${pid}`}, 0))`;
      const firm = await tx.platformFirm.findFirst({ where: { id: firmId }, select: { operatingName: true, status: true } });
      // A firm no longer active (trial, payment hold, lock) sends nothing more: what is still queued is cancelled, with
      // one line saying why (break round 1, m6; map row 48).
      if (firm?.status !== "ACTIVE") {
        const stopped = await tx.autoBulkRecipient.updateMany({ where: firmScope(firmId, { bulkSendId: sendId, sendState: "QUEUED" as const }), data: { sendState: "CANCELLED" } });
        const now = this.#now(), c = await tx.autoBulkSend.update({ where: { id: sendId }, data: { state: "CANCELLED", cancelledAt: now, finishedAt: now, recipientCount: { decrement: stopped.count } } });
        await this.d.audit.record(tx, { firmId, actor: "system:message-many", action: "message_many.cancelled", entity: "plat_auto_bulk_send", entityKey: sendId,
          summary: `Message many stopped: the firm's plan is not active. ${stopped.count} queued not sent, ${c.sentCount} already sent stay sent.`, detail: { cancelled: stopped.count, sentCount: c.sentCount, firmStatus: firm?.status ?? null }, before: { state: "SENDING" }, after: { state: "CANCELLED" } });
        await this.#event(tx, firmId, BULK_SEND_EVENT.BULK_SEND_COMPLETED, sendId, c.channel, c.recipientCount, c.sentCount, c.skippedCount);
        return { sent: 0, skipped: 0, outbox: [] as string[] };
      }
      const rows = await tx.autoBulkRecipient.findMany({ where: firmScope(firmId, { bulkSendId: sendId, batch, sendState: "QUEUED" as const }), orderBy: { partyId: "asc" } });
      const persons = new Map((await tx.foPerson.findMany({ where: firmScope(firmId, { id: { in: rows.map((r) => r.partyId) } }), select: { id: true, givenNames: true, familyName: true, email: true, phoneE164: true } })).map((p) => [p.id, p] as const));
      const channel = send.channel as "EMAIL" | "WHATSAPP", now = this.#now();
      // Checked again at send time (AG-2-90 rule 5, AG-2-91 rule 7): a person who withdrew since the preview is skipped.
      const elig = await eligibility(tx, this.d.consent, firmId, channel, rows.map((r) => ({ partyId: r.partyId, email: persons.get(r.partyId)?.email ?? null, phoneE164: persons.get(r.partyId)?.phoneE164 ?? null })), now);
      const outbox: string[] = [];
      let sent = 0, skipped = 0;
      for (const r of rows) {
        const p = persons.get(r.partyId), address = p ? channelValue(channel, p) : null;
        let e = elig.get(r.partyId) ?? "SKIPPED_NO_CHANNEL", outboxId: string | null = null;
        if (e === "ELIGIBLE" && p && address) {
          const name = [p.givenNames, p.familyName].filter(Boolean).join(" ") || "(no name)";
          const res = await this.d.messages.send(tx, { firmId, person: { kind: "FO_PERSON", id: r.partyId }, channel, class: "MARKETING", address,
            content: this.#words({ subject: send.subject, body: send.body } as PreviewInput, firm?.operatingName ?? "", { givenNames: p.givenNames, familyName: p.familyName, name }), idempotencyKey: bulkMessageKey(sendId, r.partyId) });
          if (res.state === "SUPPRESSED") e = /^NO_CONSENT/.test(res.reason ?? "") ? "SKIPPED_NO_CONSENT" : /HARD_BOUNCE/.test(res.reason ?? "") ? "SKIPPED_NO_CHANNEL" : "SKIPPED_OPTED_OUT";
          else { outboxId = res.outboxId; if (!res.repeated) outbox.push(res.outboxId); }
        } else if (e === "ELIGIBLE") e = "SKIPPED_NO_CHANNEL";
        if (e === "ELIGIBLE") {
          sent++;
          await tx.autoBulkRecipient.update({ where: { id: r.id }, data: { sendState: "SENT", outboxId, sentAt: now } });
          await this.#line(tx, firmId, "system:message-many", r.contextId, "message_many.sent", `Message many "${send.subject}" sent by ${channel === "EMAIL" ? "email" : "WhatsApp"}.`, sendId);
        } else {
          skipped++;
          await tx.autoBulkRecipient.update({ where: { id: r.id }, data: { eligibility: e, sendState: null } });
          await this.#line(tx, firmId, "system:message-many", r.contextId, "message_many.skipped", `Message many "${send.subject}" not sent: ${SKIP_WORDS[e]} (checked at send time).`, sendId);
        }
      }
      const totals = await tx.autoBulkSend.update({ where: { id: sendId }, data: { sentCount: { increment: sent }, skippedCount: { increment: skipped }, recipientCount: { decrement: skipped } } });
      if (!(await tx.autoBulkRecipient.count({ where: firmScope(firmId, { bulkSendId: sendId, sendState: "QUEUED" as const }) }))) {
        await tx.autoBulkSend.update({ where: { id: sendId }, data: { state: "SENT", finishedAt: now } });
        await this.d.audit.record(tx, { firmId, actor: "system:message-many", action: "message_many.completed", entity: "plat_auto_bulk_send", entityKey: sendId,
          summary: `Message many finished: ${totals.sentCount} sent, ${totals.skippedCount} skipped (${totals.skippedCount - send.previewSkipped} more than the preview).`, detail: { sentCount: totals.sentCount, skippedCount: totals.skippedCount }, before: { state: "SENDING" }, after: { state: "SENT" } });
        await this.#event(tx, firmId, BULK_SEND_EVENT.BULK_SEND_COMPLETED, sendId, channel, totals.recipientCount, totals.sentCount, totals.skippedCount);
      }
      return { sent, skipped, outbox };
    }, { timeout: 120_000 }));
    if (!out) return null;
    if (out.outbox.length) await this.d.messages.dispatch(firmId, out.outbox);
    return { sent: out.sent, skipped: out.skipped };
  }

  /** AG-2-90 rule 6: stops the recipients still queued; messages already sent stay sent. A send already over → 409. */
  async cancel(ctx: StaffContext, id: string) {
    const by = `staff:${ctx.staffId}`, now = this.#now();
    const r = await withFirm(ctx.firmId, () => this.d.db.$transaction(async (tx) => {
      const [lock] = await tx.$queryRaw<{ state: string; batches: number }[]>`SELECT state::text, (SELECT COALESCE(max(batch), 0) + 1 FROM auto_bulk_recipient r WHERE r.firm_id = s.firm_id AND r.bulk_send_id = s.id)::int AS batches FROM auto_bulk_send s WHERE firm_id = ${ctx.firmId}::uuid AND id = ${id}::uuid FOR UPDATE`;
      if (!lock) throw problem(HttpStatus.NOT_FOUND, "NOT_FOUND", "There is no such Message many send.");
      if (lock.state !== "SENDING") throw problem(HttpStatus.CONFLICT, "NOT_SENDING", "This send has finished, so there is nothing left to cancel.");
      const stopped = await tx.autoBulkRecipient.updateMany({ where: firmScope(ctx.firmId, { bulkSendId: id, sendState: "QUEUED" as const }), data: { sendState: "CANCELLED" } });
      const s = await tx.autoBulkSend.update({ where: { id }, data: { state: "CANCELLED", cancelledAt: now, finishedAt: now, recipientCount: { decrement: stopped.count } } });
      await this.d.audit.record(tx, { firmId: ctx.firmId, actor: by, action: "message_many.cancelled", entity: "plat_auto_bulk_send", entityKey: id,
        summary: `Message many cancelled: ${stopped.count} queued not sent, ${s.sentCount} already sent stay sent.`, detail: { cancelled: stopped.count, sentCount: s.sentCount }, before: { state: "SENDING" }, after: { state: "CANCELLED" } });
      await this.#event(tx, ctx.firmId, BULK_SEND_EVENT.BULK_SEND_COMPLETED, id, s.channel, s.recipientCount, s.sentCount, s.skippedCount);
      return { cancelled: stopped.count, sentCount: s.sentCount, batches: lock.batches };
    }));
    for (let n = 0; n < r.batches; n++) await this.d.jobs.cancel(batchJobKey(id, n));
    return { id, state: "CANCELLED", cancelled: r.cancelled, sentCount: r.sentCount };
  }

  /** AG-2-90 rule 7: totals and each person (the sender must see every recipient: the list was theirs). */
  async results(ctx: StaffContext, id: string) {
    const s = await this.d.db.autoBulkSend.findFirst({ where: firmScope(ctx.firmId, { id }), include: { recipients: { orderBy: { partyId: "asc" } } } });
    if (!s || s.createdBy !== `staff:${ctx.staffId}` && !ctx.keys.includes("agent/prospect:view.all")) throw problem(HttpStatus.NOT_FOUND, "NOT_FOUND", "There is no such Message many send.");
    const names = new Map((await this.d.db.foPerson.findMany({ where: firmScope(ctx.firmId, { id: { in: s.recipients.map((r) => r.partyId) } }), select: { id: true, givenNames: true, familyName: true } })).map((p) => [p.id, [p.givenNames, p.familyName].filter(Boolean).join(" ") || "(no name)"] as const));
    return {
      id: s.id, state: s.state, channel: s.channel, subject: s.subject, startedAt: s.startedAt.toISOString(), finishedAt: s.finishedAt?.toISOString() ?? null, cancelledAt: s.cancelledAt?.toISOString() ?? null,
      preview: { willSend: s.previewCount, skipped: s.previewSkipped },
      totals: { recipients: s.recipientCount, sent: s.sentCount, skipped: s.skippedCount, opened: s.openedCount, replied: s.repliedCount, cancelled: s.recipients.filter((r) => r.sendState === "CANCELLED").length },
      people: s.recipients.map((r) => ({ partyId: r.partyId, leadId: r.contextId, name: names.get(r.partyId) ?? "(no name)", eligibility: r.eligibility, sendState: r.sendState, reason: r.eligibility === "ELIGIBLE" ? null : SKIP_WORDS[r.eligibility as Exclude<Eligibility, "ELIGIBLE">], sentAt: r.sentAt?.toISOString() ?? null, openedAt: r.openedAt?.toISOString() ?? null, repliedAt: r.repliedAt?.toISOString() ?? null })),
    };
  }

  /** The sender's sends, newest first (everyone's for a reader who sees all leads). */
  async list(ctx: StaffContext) {
    const rows = await this.d.db.autoBulkSend.findMany({ where: firmScope(ctx.firmId, ctx.keys.includes("agent/prospect:view.all") ? {} : { createdBy: `staff:${ctx.staffId}` }), orderBy: { startedAt: "desc" }, take: 100 });
    return rows.map((s) => ({ id: s.id, state: s.state, channel: s.channel, subject: s.subject, startedAt: s.startedAt.toISOString(), recipients: s.recipientCount, sent: s.sentCount, skipped: s.skippedCount }));
  }
}
