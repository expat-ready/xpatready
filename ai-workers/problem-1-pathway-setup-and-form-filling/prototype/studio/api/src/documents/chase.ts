// AG11-DOCCHASE (R1.63; AG-11-15, AG-11-22, AG-11-76, AG-11-96; P-960 (2): fixed messages, not the AG-11 recipe engine):
// the client's two fixed automatic messages about documents, and the officer's side of them.
//   * Both are registered on PF-20's automatic-message registry (case.document_received, case.missing_documents), so
//     they show on the Automatic messages page with Send automatically or Off. The firm's copy of the row (auto_recipe,
//     made by the engine on the page's first read) holds the firm's on/off and the wording; a firm with no copy yet sends
//     as the registry says. Only Send automatically sends: Off and "Ask me first" (not built for these, P-960 (2)) send nothing.
//   * Document received: `document.received` (case-checklist.ts storeOnLine: a client's file on a line staff asked for,
//     through the person's own link or the checklist upload; a staff upload writes none) → one acknowledgement to the
//     person, naming the line the file was uploaded on (its document type or the officer's "Other" name, never a guess
//     from the file), and one review task for the case's officer (else the file owner, else Unassigned; AG-11-96). The
//     task is made whether or not the message is switched on: it is the officer's work, not a message.
//   * Missing documents: each `document.requested` (AG9-REQUEST) starts a chase for its person and request (the lines
//     asked at one moment for one person): the first chase `firstDays` after the request, then every `everyDays`, at most
//     `reminders` (Sample 5, 7, 4; the firm's own within 1-30 days and 1-10 reminders, firm setting case.document_chase).
//     The cadence is the one in force when the request was made: a later change applies to later requests (AG-11-76).
//     Each chase re-reads its lines just before sending and lists only those still Needed or Needs replacing (Requested,
//     Rejected) whose newest request is this one (a line asked again belongs to the newer chase); none left → nothing is
//     sent and the chase stops (AG-11-15). The case's file owner is told each time a chase goes (DOCUMENTS_CHASED).
//   * A Not started person or case is skipped at the send by AG18-QUIET's check in MessagePort's deliver step (not on
//     main yet; its test case is added by AG18-QUIET).
//   * Timing: jobs on PF-14's runner, each keyed (a key never queues twice), each carrying its request and cadence; the
//     next chase is queued when one is done. The outbox (module_event) is read by a sweep every minute (Sample); a restart
//     reads it again from the start and every step is idempotent (job keys, the message's idempotency key, the task's
//     source key); an acknowledgement is not sent for a file received more than ACK_WINDOW_HOURS before the sweep reads it.
// A line's name is the one the client's checklist shows (the case's pinned release, CaseChecklists.typeName).
// Each job reads its case in the job's firm (another firm's case: nothing). Wording Sample. Times from the clock port
// (P-607). US$0, no model call.
import type { Prisma, PrismaClient } from "@prisma/client";
import { z, ZodError } from "zod";
import type { AuditPort } from "../../../ports/audit.ts";
import type { ClockPort } from "../../../ports/clock.ts";
import { normaliseAddress } from "../../../ports/consent.ts";
import { DocumentReceivedPayload, DocumentRequestedPayload, EVENT } from "../../../ports/events.ts";
import type { JobPort, JobRun } from "../../../ports/jobs.ts";
import type { MessagePort } from "../../../ports/messages.ts";
import { NOTIFICATION_KIND, type NotificationPort } from "../../../ports/notifications.ts";
import { templateClassOf, type AutomationRegistry, type RecipeDef } from "../platform/automation/registry.ts";
import { firmScope, withFirm } from "../platform/firm-scope.ts";
import { logPort } from "../platform/observability/log.ts";
import { joinPieces, readSetting, registerSetting } from "../platform/settings.ts";
import { systemTask } from "../platform/tasks/system.ts";

type Tx = Prisma.TransactionClient;
export const RECIPE = { RECEIVED: "case.document_received", MISSING: "case.missing_documents" } as const;
export const CHASE_JOB = "case_documents.chase";
export const SWEEP_JOB = "case_documents.chase_sweep";
/** Sample: how often the outbox is read (UTC, every minute). */
export const SWEEP_CRON = "* * * * *";
/** Sample: an acknowledgement goes only for a file received at most this long before the sweep reads it. */
export const ACK_WINDOW_HOURS = 48;
export const ACTOR = "system:document-chase" as const;
/** Needed and Needs replacing: the states a chase lists. */
export const CHASED_STATES = ["requested", "rejected"] as const;
const DAY_MS = 86_400_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ------------------------------------------------------------------------------------------------ the firm's cadence
const days = (what: string) => z.number({ message: `${what}: a whole number of days from 1 to 30` }).int(`${what}: a whole number of days from 1 to 30`).min(1, `${what}: at least 1 day`).max(30, `${what}: at most 30 days`);
/** AG-11-76: the firm's chase cadence, within 1-30 days and 1-10 reminders. */
export const Cadence = z.strictObject({
  firstDays: days("The first reminder"),
  everyDays: days("Then every"),
  reminders: z.number({ message: "Reminders: a whole number from 1 to 10" }).int("Reminders: a whole number from 1 to 10").min(1, "Reminders: at least 1").max(10, "Reminders: at most 10"),
});
export type Cadence = z.infer<typeof Cadence>;
/** Sample (AG-11-76): first 5 days after the request, then every 7 days, at most 4. */
export const DEFAULT_CADENCE: Cadence = { firstDays: 5, everyDays: 7, reminders: 4 };
export const CHASE_CADENCE = registerSetting({
  key: "case.document_chase", ownerModule: "case", schema: Cadence, default: DEFAULT_CADENCE, changePermission: "agent/template:configure",
  description: "Missing documents: days from a request to the first reminder, days between reminders, and how many reminders at most (1-30 days, 1-10 reminders). A change applies to requests made after it.",
});

// ------------------------------------------------------------------------------------------------ the two messages
/** The two rows on the Automatic messages page. Wording Sample (P-170); the list and the line's name are added at send. */
export const LIBRARY: RecipeDef[] = [
  { module: "case", key: RECIPE.RECEIVED, label: "Document received", defaultOn: true,
    description: "When a client uploads a document you asked for, thanks them and says it will be checked. Your officer gets a task to review it.",
    steps: [{ delayMinutes: 0, class: "SERVICE", subject: "We received your document", body: "Thank you. We received the document you uploaded for your file. Your case team will check it and tell you if anything more is needed." }] },
  { module: "case", key: RECIPE.MISSING, label: "Missing documents", defaultOn: true,
    description: "Reminds a client of documents you asked for that are still missing, listing only those still needed; stops when all have arrived.",
    steps: [{ delayMinutes: DEFAULT_CADENCE.firstDays * 1440, class: "SERVICE", subject: "Documents still needed for your file", body: "We are still waiting for the documents below. Please upload them through your own link." }] },
];

/** Registers the two rows once per registry. */
export function registerDocumentMessages(registry: AutomationRegistry): void {
  for (const r of LIBRARY) if (!registry.has(r.key)) registry.register(r);
}

/** The day of a chase's n-th reminder (1-based) after its request. */
export const chaseAt = (requestedAt: Date, c: Cadence, n: number) => new Date(requestedAt.getTime() + (c.firstDays + (n - 1) * c.everyDays) * DAY_MS);
/** One chase per person and request; the key carries the person's id (JobPort: a key carries a uuid). */
export const chaseKey = (subjectId: string, requestedAt: Date, n: number) => `docchase:${subjectId.toLowerCase()}:${requestedAt.getTime()}:${n}`;
const ChasePayload = z.strictObject({ caseId: z.uuid(), subjectId: z.uuid(), requestedAt: z.iso.datetime({ offset: true }), n: z.number().int().min(1).max(10), cadence: Cadence });
type ChasePayload = z.infer<typeof ChasePayload>;

export type DocumentChaseDeps = {
  db: PrismaClient; jobs: JobPort; messages: MessagePort<Tx>; audit: AuditPort<Tx>; clock: ClockPort; registry: AutomationRegistry;
  /** Optional until a NotificationPort is bound (PF-18n): without one, no internal reminder and no "task assigned" notice. */
  notifications?: NotificationPort<Tx>;
  /** A document type's name in the person's case's pinned release, as their checklist shows it (CaseChecklists.typeName);
   *  never the live library, whose newest version may be an unpublished draft (break I1). */
  typeName?: (subjectId: string, type: string) => Promise<string>;
};
/** Sample: how many sweeps retry an event whose handling failed (a lost connection, a firm's bad stored value) before it
 *  is dropped with an error line; meanwhile later events, other firms' included, go on (break I3). */
export const EVENT_RETRIES = 30;
type Sent = { sent: boolean; why: string; lines: number };

export class DocumentChase {
  /** The outbox position read so far (in memory: a restart reads again; every consumer is idempotent). */
  private seen = 0n;
  constructor(private readonly d: DocumentChaseDeps) {}

  /** The two rows, the chase handler and, for the app, the sweep's schedule (a suite runs sweep() itself). */
  async register(o: { sweep: boolean }): Promise<void> {
    registerDocumentMessages(this.d.registry);
    await this.d.jobs.handle(CHASE_JOB, async (job) => { await this.runChase(job); });
    await this.d.jobs.handle(SWEEP_JOB, () => this.sweep());
    if (o.sweep) await this.d.jobs.recurring(SWEEP_JOB, SWEEP_CRON, "UTC");
  }

  /** Events whose handling failed, by seq, with the sweeps tried (in memory, as `seen`). */
  private readonly retry = new Map<bigint, number>();

  /** The outbox's requests and receipts after the last read, in order, each in its own firm; first the ones that failed
   *  before (review N2), each tried again for EVENT_RETRIES sweeps, so one firm's failing event never holds the others
   *  back (break I3). A payload that is not the event's shape never will be: it is dropped at once. */
  async sweep(): Promise<void> {
    const sel = { seq: true, type: true, firmId: true, payload: true } as const;
    const again = this.retry.size ? await this.d.db.moduleEvent.findMany({ where: { seq: { in: [...this.retry.keys()] } }, orderBy: { seq: "asc" }, select: sel }) : [];
    const fresh = await this.d.db.moduleEvent.findMany({ where: { type: { in: [EVENT.DOCUMENT_REQUESTED, EVENT.DOCUMENT_RECEIVED] }, seq: { gt: this.seen } }, orderBy: { seq: "asc" }, take: 500, select: sel });
    for (const e of [...again, ...fresh]) {
      try {
        if (!e.firmId || !UUID.test(e.firmId)) logPort.warn("document_chase_event_no_firm", { type: e.type, seq: String(e.seq) });
        else if (e.type === EVENT.DOCUMENT_REQUESTED) await this.onRequested(e.firmId, DocumentRequestedPayload.parse(e.payload));
        else await this.onReceived(e.firmId, DocumentReceivedPayload.parse(e.payload));
        this.retry.delete(e.seq);
      } catch (err) {
        const tries = (this.retry.get(e.seq) ?? 0) + 1;
        logPort.error("document_chase_consume_failed", err, { type: e.type, seq: String(e.seq), tries });
        if (err instanceof ZodError || tries >= EVENT_RETRIES) { this.retry.delete(e.seq); logPort.error("document_chase_event_dropped", err, { type: e.type, seq: String(e.seq), tries }); }
        else this.retry.set(e.seq, tries);
      }
      if (e.seq > this.seen) this.seen = e.seq;
    }
  }

  /** `document.requested`: queues the request's first chase (a line asked with others at the same moment for the same
   *  person shares one chase: the same key). Returns whether a job was queued. */
  async onRequested(firmId: string, p: DocumentRequestedPayload): Promise<boolean> {
    const at = new Date(p.requestedAt);
    const cadence = await withFirm(firmId, () => this.cadenceAt(firmId, at));
    const q = await this.d.jobs.schedule(CHASE_JOB, chaseAt(at, cadence, 1), { caseId: p.caseId, subjectId: p.subjectId, requestedAt: at.toISOString(), n: 1, cadence }, { key: chaseKey(p.subjectId, at, 1), firmId });
    return q.queued;
  }

  /** The firm's cadence as it stood at `at` (AG-11-76): the stored value, unless it changed after `at`; then the value the
   *  first change after `at` replaced, read from that change's audit line (settings.ts keeps `from` on it). */
  async cadenceAt(firmId: string, at: Date): Promise<Cadence> {
    const now = await readSetting<Cadence>(this.d.db, firmId, CHASE_CADENCE.key);
    const row = await this.d.db.platformFirmSetting.findFirst({ where: firmScope(firmId, { key: CHASE_CADENCE.key }), select: { changedAt: true } });
    if (!row || row.changedAt <= at) return now;
    const first = await this.d.db.auditEvent.findFirst({ where: { firmId, action: "platform.setting.change", entityKey: `${firmId}:${CHASE_CADENCE.key}`, at: { gt: at } }, orderBy: { at: "asc" }, select: { detail: true } });
    const was = first?.detail && typeof first.detail === "object" ? Cadence.safeParse(joinPieces(first.detail as Record<string, unknown>, "from")) : null;
    return was?.success ? was.data : now;
  }

  /** The firm's copy of a row: on, and its wording; no copy yet → the registry's. Sends only on Send automatically. Its
   *  class is the template's (QA-696, P-1025 (1)): the registered step's, a copy only stricter; never this caller's. */
  private async message(tx: Tx, firmId: string, key: string): Promise<{ send: boolean; why: string; subject: string; body: string; class: "SERVICE" | "MARKETING" }> {
    const def = this.d.registry.get(key);
    if (!def) return { send: false, why: "not registered", subject: "", body: "", class: "MARKETING" };
    const mine = await tx.autoRecipe.findFirst({ where: firmScope(firmId, { key }), select: { on: true, steps: { where: { position: 1 }, select: { mode: true, subject: true, body: true, class: true } } } });
    const step = mine?.steps[0] ?? def.steps[0];
    const cls = templateClassOf(this.d.registry, key, 1, mine?.steps[0]?.class) ?? "MARKETING";
    const on = mine ? mine.on : def.defaultOn;
    if (!on) return { send: false, why: "switched off", subject: step.subject, body: step.body, class: cls };
    if ((step.mode ?? "AUTO") !== "AUTO") return { send: false, why: step.mode === "OFF" ? "message switched off" : "waits for a person's approval (not built for this message)", subject: step.subject, body: step.body, class: cls };
    return { send: true, why: "", subject: step.subject, body: step.body, class: cls };
  }

  /** The person's address: their own link's (an accepted one first, else the newest live one), as AG9-REQUEST's ask. */
  private async addressOf(tx: Tx, caseId: string, subjectId: string): Promise<string | null> {
    const links = await tx.personLink.findMany({ where: { caseId, subjectId, voidedAt: null, expiresAt: { gt: this.d.clock.now() } }, orderBy: [{ sentAt: "desc" }, { id: "desc" }], select: { address: true, acceptedAt: true } });
    const to = links.find((l) => l.acceptedAt) ?? links[0];
    if (!to) return null;
    try { return normaliseAddress("EMAIL", to.address); } catch { return null; }
  }

  /** A line's name as the client reads it: the officer's "Other" name, else its type's name in the case's pinned release
   *  (typeName), else "a document". */
  private async names(subjectId: string, lines: { documentType: string; otherName: string | null }[]): Promise<string[]> {
    const out: string[] = [];
    for (const l of lines) out.push(l.otherName ?? (this.d.typeName ? await this.d.typeName(subjectId, l.documentType) : "a document"));
    return out;
  }

  /** The case in the firm (another firm's: null), with its client's file owner. */
  private caseOf(tx: Tx, firmId: string, caseId: string) {
    return tx.case.findFirst({ where: { id: caseId, firmId }, select: { id: true, workspaceId: true, status: true, client: { select: { fileOwner: true } } } });
  }

  /** The case's current officers' staff ids (team rows matched by actor id or staff id), the file owner's when none. */
  private async officerOf(tx: Tx, firmId: string, caseId: string, fileOwner: string | null): Promise<string | null> {
    const team = await tx.caseTeamMember.findMany({ where: { caseId, endedAt: null, role: "OFFICER" }, orderBy: { assignedAt: "asc" }, select: { userId: true } });
    for (const t of team) {
      const s = await tx.platformStaff.findFirst({ where: firmScope(firmId, UUID.test(t.userId) ? { OR: [{ actorId: t.userId }, { id: t.userId }] } : { actorId: t.userId }), select: { id: true } });
      if (s) return s.id;
    }
    return fileOwner && UUID.test(fileOwner) ? fileOwner : null;
  }

  /** `document.received` (AG-11-22, AG-11-96): one acknowledgement and one review task, each once per file. */
  async onReceived(firmId: string, p: DocumentReceivedPayload): Promise<{ acknowledged: boolean; task: boolean; why: string }> {
    const fresh = this.d.clock.now().getTime() - new Date(p.receivedAt).getTime() <= ACK_WINDOW_HOURS * 3_600_000;
    let outbox: string | null = null;
    const out = await withFirm(firmId, () => this.d.db.$transaction(async (tx) => {
      const c = await this.caseOf(tx, firmId, p.caseId);
      if (!c) return { acknowledged: false, task: false, why: "no such case in this firm" };
      if (c.status !== "OPEN") return { acknowledged: false, task: false, why: "case closed" };   // break n5
      const line = await tx.checklistLine.findFirst({ where: { id: p.lineId, caseId: c.id, subjectId: p.subjectId }, select: { documentType: true, otherName: true } });
      if (!line) return { acknowledged: false, task: false, why: "no such line" };
      const [label] = await this.names(p.subjectId, [line]);
      const officer = await this.officerOf(tx, firmId, c.id, c.client?.fileOwner ?? null);
      const task = await systemTask(tx, this.d.audit, this.d.notifications, { firmId, by: ACTOR, sourceKey: `doc.received:${p.documentId}`, host: { type: "case", id: c.id },
        title: `Review ${label}`.slice(0, 200), description: "A client uploaded a document you asked for. Check it, then accept it or ask again.", category: "Documents", assigneeStaffId: officer });
      if (!fresh) return { acknowledged: false, task: !!task, why: "received too long ago to acknowledge" };
      const m = await this.message(tx, firmId, RECIPE.RECEIVED);
      if (!m.send) return { acknowledged: false, task: !!task, why: m.why };
      const to = await this.addressOf(tx, c.id, p.subjectId);
      if (!to) return { acknowledged: false, task: !!task, why: "no working link with an email address" };
      const r = await this.d.messages.send(tx, { firmId, person: { kind: "CASE_PARTY", id: p.subjectId }, channel: "EMAIL", class: m.class, address: to,
        content: { subject: m.subject, text: `${m.body}\n\nReceived: ${label}` }, idempotencyKey: `case.document.received:${p.documentId}` });
      if (!r.repeated) outbox = r.outboxId;
      return { acknowledged: !r.repeated && r.state !== "SUPPRESSED" && r.state !== "FAILED" && r.state !== "BOUNCED", task: !!task, why: r.state };
    }));
    if (outbox) await this.d.messages.dispatch(firmId, [outbox]).catch((x: unknown) => logPort.error("document_chase_dispatch_failed", x, { firmId }));
    return out;
  }

  /** A chase job (AG-11-15): re-reads the request's lines, sends one email listing those still missing, tells the file
   *  owner, and queues the next chase while reminders remain and something is still missing. */
  async runChase(job: Pick<JobRun, "payload" | "firmId" | "key">): Promise<Sent> {
    const p = ChasePayload.safeParse(job.payload);
    if (!p.success || !job.firmId || !UUID.test(job.firmId)) return { sent: false, why: "not a chase", lines: 0 };
    const firmId = firmScope(job.firmId).firmId;
    if (job.key !== chaseKey(p.data.subjectId, new Date(p.data.requestedAt), p.data.n)) return { sent: false, why: "not this chase's key", lines: 0 };
    return withFirm(firmId, () => this.chase(firmId, p.data));
  }

  private async chase(firmId: string, p: ChasePayload): Promise<Sent> {
    const at = new Date(p.requestedAt);
    let outbox: string | null = null;
    const out = await this.d.db.$transaction(async (tx): Promise<Sent & { more: boolean }> => {
      const c = await this.caseOf(tx, firmId, p.caseId);
      if (!c) return { sent: false, why: "no such case in this firm", lines: 0, more: false };
      // Break n6: a closed case, or the row switched Off, skips this reminder but keeps the later ones queued, so a
      // reopened case or a row switched On again goes on (each later reminder re-reads its lines and the row).
      if (c.status !== "OPEN") return { sent: false, why: "case closed", lines: 0, more: p.n < p.cadence.reminders };
      // The request's lines: the lines whose newest `document.requested` for this person is this request.
      const mine = (await tx.$queryRaw<{ line_id: string }[]>`SELECT e.subject_id::text AS line_id FROM module_event e
        WHERE e.firm_id = ${firmId}::uuid AND e.type = ${EVENT.DOCUMENT_REQUESTED} AND e.payload->>'caseId' = ${p.caseId} AND e.payload->>'subjectId' = ${p.subjectId}
          AND (e.payload->>'requestedAt')::timestamptz = ${at}
          AND NOT EXISTS (SELECT 1 FROM module_event n WHERE n.firm_id = e.firm_id AND n.type = e.type AND n.subject_id = e.subject_id AND n.seq > e.seq)`).map((r) => r.line_id);
      // Review N1 (A622): the lines are held FOR SHARE until the send's commit, so an upload committing meanwhile waits
      // and this chase never lists a line received after it was read.
      const held = mine.length ? (await tx.$queryRaw<{ id: string }[]>`SELECT id::text FROM checklist_line WHERE id = ANY(${mine}::uuid[]) FOR SHARE`).map((x) => x.id) : [];
      const lines = await tx.checklistLine.findMany({ where: { id: { in: held }, caseId: c.id, subjectId: p.subjectId, state: { in: [...CHASED_STATES] } }, orderBy: { createdAt: "asc" }, select: { documentType: true, otherName: true, dueOn: true } });
      if (!lines.length) return { sent: false, why: "nothing missing", lines: 0, more: false };
      const more = p.n < p.cadence.reminders;
      const m = await this.message(tx, firmId, RECIPE.MISSING);
      if (!m.send) return { sent: false, why: m.why, lines: lines.length, more };
      const to = await this.addressOf(tx, c.id, p.subjectId);
      if (!to) return { sent: false, why: "no working link with an email address", lines: lines.length, more };
      const names = await this.names(p.subjectId, lines);
      // By name, so the client reads the same order each time.
      const list = lines.map((l, i) => ({ name: names[i], due: l.dueOn })).sort((x, y) => x.name.localeCompare(y.name))
        .map((l) => `- ${l.name}${l.due ? ` (due ${l.due.toISOString().slice(0, 10)})` : ""}`).join("\n");   // utc-day: due_on is a date column (no time)
      const r = await this.d.messages.send(tx, { firmId, person: { kind: "CASE_PARTY", id: p.subjectId }, channel: "EMAIL", class: m.class, address: to,
        content: { subject: m.subject, text: `${m.body}\n\n${list}` }, idempotencyKey: chaseKey(p.subjectId, at, p.n) });
      if (!r.repeated) outbox = r.outboxId;
      // Review I1: the file owner is told only when a reminder really went (not refused by the gate, not failed, not a
      // repeat of a send already made by an earlier run of this job).
      const sent = !r.repeated && r.state !== "SUPPRESSED" && r.state !== "FAILED" && r.state !== "BOUNCED";
      const owner = c.client?.fileOwner;
      if (sent && owner && UUID.test(owner) && this.d.notifications && await tx.platformStaff.findFirst({ where: firmScope(firmId, { id: owner }), select: { id: true } }))
        await this.d.notifications.notify(tx, { staffId: owner }, NOTIFICATION_KIND.DOCUMENTS_CHASED, { kind: "case", id: c.id });
      return { sent, why: r.state, lines: lines.length, more };
    });
    if (outbox) await this.d.messages.dispatch(firmId, [outbox]).catch((x: unknown) => logPort.error("document_chase_dispatch_failed", x, { firmId }));
    if (out.more) await this.d.jobs.schedule(CHASE_JOB, chaseAt(at, p.cadence, p.n + 1), { ...p, n: p.n + 1 }, { key: chaseKey(p.subjectId, at, p.n + 1), firmId });
    return { sent: out.sent, why: out.why, lines: out.lines };
  }
}
