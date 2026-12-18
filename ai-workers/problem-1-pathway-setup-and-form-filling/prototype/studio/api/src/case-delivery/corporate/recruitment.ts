// CS-98c part 1 (R1.80; BACKLOG CS-98c; brief design/briefs/CS-98c.md): the recruitment record of an LMIA file, entered
// by staff, API only, under /api/runtime/cases/:id/corporate/recruitment. Requirements: AG-17-22@2d297de3 (channels;
// staff entry only in Release 1), AG-17-23, -24 (the clock and its dates, advertising-clock.ts), AG-17-26@e0210523 (the
// candidate log, one entry per applicant, the same-name offer), AG-17-27 (one combined CRITICAL), AG-17-28 (the report,
// report.ts), AG-17-29 (the warnings join the file's list, checks.ts's passes), AG-17-30@ab4f1961, AG-17-32 (the ad's
// facts), BR-2, BR-7, BR-8.
//   * Behind PF-4's guard as routes.ts: keys agent/case:show to read, agent/case:edit to write (AG17-D28: no new key);
//     the firm is the session's; another firm's file, or one the viewer may not see (CS-K3), is 404. No route here is
//     under /api/portal and none declares portal access, so the employer and any client see nothing about candidates
//     (AG-17-30: no list, counts or notes); a client token is refused on the case side (core.ts).
//   * Every write locks the file's case row, writes, writes one audit line and calls recomputeStep, then commits.
//   * Dates come from ClockPort (RECRUITMENT_CLOCK), so a test sets the day. The candidate entries are kept with the file
//     and go only with it (corp_candidate cascades from corp_job); nothing here deletes one (retention: Unconfirmed: no counsel).
//   * Part 2: reminders on the two dates (recruitment-reminders.ts, CS-DL1's pattern). Not here: the CSV import (X-20), and storing the
//     report as a case document (it is answered as a download with an audit line; question in the PR).
import { Body, Controller, Get, HttpCode, HttpException, Inject, Injectable, Optional, Param, Patch, Post, Req, StreamableFile } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { Audit, CaseRead, Db } from "../../core.ts";
import { caseScope, caseScopeWhere } from "../../case-access.ts";
import { PermissionKeys, problem, staffOf, type StaffContext } from "../../platform/identity/keys.ts";
import { fieldsOf, plainIssue } from "../../platform/http/input.ts";
import type { ClockPort } from "../../../../ports/clock.ts";
import type { DocumentRenderPort } from "../../../../ports/render.ts";
import { ymdToday } from "./checks.ts";
import { RECRUITMENT_CODES, bandOfCombination, fileClockOf, refsOf, requirementsOf, streamOfKind } from "./advertising-clock.ts";
import { REPORT_TEMPLATE, reportData } from "./report.ts";
import { logSyncFailure, type RecruitReminder, type RecruitmentReminderPort } from "./recruitment-reminders.ts";
import { recomputeStep } from "./step.ts";
import { factsOf } from "./summary.ts";

type Tx = Prisma.TransactionClient;
export const RECRUITMENT_CLOCK = "CS98C_RECRUITMENT_CLOCK", RECRUITMENT_RENDER = "CS98C_RECRUITMENT_RENDER";
/** Part 2: bound only once a NotificationPort is (features/case-corporate.ts); absent, nothing arms. */
export const RECRUITMENT_REMINDERS = "CS98C_RECRUITMENT_REMINDERS";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = (what = "LMIA file"): never => problem(404, "Not found", `No such ${what} in your firm.`, { code: "NOT_FOUND" });
/** NIGHTLY-J10-IDS: a malformed id is the one not-found, before the body is read (R1.10, J-10 W5; as routes.ts): an unknown
 *  field on a well-formed id still answers 400 naming it. The service does the firm lookup, unchanged.
 *  NIGHTLY-J10-IDS-MINORS (4): lower-cased, as the shared idParam (platform/http/input.ts), because the channel and candidate
 *  lookups compare with the stored lower-case ids in memory: an existing id sent in upper case finds its record. */
const idOf = (id: string, what?: string): string => (typeof id === "string" && UUID.test(id) ? id.toLowerCase() : notFound(what));
const invalid = (field: string, detail: string, code = "INVALID"): never => problem(400, "Check the details", detail, { code, fields: { [field]: detail } });

// ------------------------------------------------------------------------------------------------ bodies
const ymd = (m: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, m).refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), m);
const text = (m: string, max: number) => z.string({ message: m }).trim().min(1, m).max(max, `Keep it to ${max} characters.`);
const code = (m: string) => z.string({ message: m }).trim().regex(/^[a-z0-9][a-z0-9_.-]{0,99}$/i, m);
const Ad = z.strictObject({
  wageMinor: z.number().int().min(0).max(100_000_000).nullable().optional(),
  hoursPerWeek: z.number().gt(0).max(168).multipleOf(0.01).nullable().optional(),
  locationId: z.string().regex(UUID, "Choose one of the employer's work locations.").nullable().optional(),
  dutiesMatch: z.boolean().nullable().optional(),
});
const ChannelFields = {
  kind: code("Choose the channel kind."), wherePosted: text("Say where it is posted.", 300), link: z.string().trim().url("Give a web address.").max(500).nullable().optional(),
  startOn: ymd("Give the start date as YYYY-MM-DD."), endOn: ymd("Give the end date as YYYY-MM-DD.").nullable().optional(),
  activeUntilDecision: z.boolean().optional(), proofDocumentIds: z.array(z.string().regex(UUID, "A document id.")).max(20, "At most 20 proof documents.").optional(), ad: Ad.optional(),
};
export const ChannelBody = z.strictObject(ChannelFields);
export const ChannelPatch = z.strictObject(Object.fromEntries(Object.entries(ChannelFields).map(([k, v]) => [k, (v as z.ZodTypeAny).optional()])) as { [K in keyof typeof ChannelFields]: z.ZodOptional<(typeof ChannelFields)[K]> });
const CandidateFields = {
  name: text("Give the applicant's name.", 200), receivedOn: ymd("Give the date received as YYYY-MM-DD."), channelId: z.string().regex(UUID, "Choose one of this file's channels.").transform((s) => s.toLowerCase()).nullable().optional(),   // NIGHTLY-J10-IDS-MINORS (4): checkRefs compares in memory
  residenceStatusRef: code("Choose a residence status.").nullable().optional(), outcomeRef: code("Choose an outcome.").nullable().optional(),
  rejectionReasonRef: code("Choose a rejection reason.").nullable().optional(), note: z.string().trim().max(2000, "Keep it to 2000 characters.").nullable().optional(),
};
export const CandidatesBody = z.strictObject({
  candidates: z.array(z.strictObject(CandidateFields)).min(1, "Add at least one applicant.").max(200, "At most 200 applicants at once."),
  /** AG-17-26: "Different person" after the same-name offer saves the entries anyway. */
  differentPerson: z.boolean().optional(),
});
export const CandidatePatch = z.strictObject({ ...(Object.fromEntries(Object.entries(CandidateFields).map(([k, v]) => [k, (v as z.ZodTypeAny).optional()])) as { [K in keyof typeof CandidateFields]: z.ZodOptional<(typeof CandidateFields)[K]> }), differentPerson: z.boolean().optional() });

/** NIGHTLY-J10-IDS-MINORS (3; #7409 review Pre-existing 3): every problem of the body is named, not only the first, so an
 *  unknown field is named even beside a missing one (R1.10: "an unknown field answers 400 naming it"). The names and an
 *  unknown field's words are the shared rule's (fieldsOf, platform/http/input.ts); a field's own words here stay ours, and
 *  a field without its own words gets the shared plain words (plainIssue), never zod's "Invalid input: …". The status stays 400 and the code INVALID (J-10 W5); one problem keeps its own words as the detail. */
function parsed<S extends z.ZodType>(schema: S, b: unknown): z.infer<S> {
  const r = schema.safeParse(b && typeof b === "object" && !Array.isArray(b) ? b : {}, { error: plainIssue });
  if (r.success) return r.data;
  const fields = fieldsOf(r.error), own = new Set<string>(), unknown = new Set<string>();
  for (const i of r.error.issues) {
    if (i.code === "unrecognized_keys") { i.keys.forEach((k) => unknown.add([...i.path, k].map(String).join(".").slice(0, 64))); continue; }
    const k = (i.path.map(String).join(".") || "body").slice(0, 64);
    if (Object.hasOwn(fields, k) && !own.has(k) && !unknown.has(k)) { fields[k] = i.message; own.add(k); }
  }
  const all = Object.entries(fields), [k0, v0] = all[0];
  const detail = all.length === 1 ? (unknown.has(k0) ? `${k0}: ${v0}` : v0) : `${all.length} fields need a change: ${all.map(([k, v]) => `${k}: ${v}`).join(" ")}`.slice(0, 600);
  return problem(400, "Check the details", detail, { code: "INVALID", fields });
}
/** AG-17-26: names compared with case, punctuation and accents ignored. */
export const sameName = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
// CS-98s1a (break report #1): the two flags BR-11's rule reads travel with the list, so the screen asks for a reason when the rule will.
const listItem = (r: { code: string; label: string; source_ref?: unknown; flags?: unknown }) => {
  const f = (r.flags ?? {}) as Record<string, unknown>;
  return { code: r.code, label: r.label, sample: r.source_ref === "Sample" || r.source_ref === undefined, hired: f.hired === true, needsRejectionReason: f.needs_rejection_reason === true };
};
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);   // utc-day: @db.Date columns arrive as UTC midnight; the ISO date is the stored day
const date = (s: string) => new Date(`${s}T00:00:00Z`);

@Injectable()
export class CorporateRecruitment {
  constructor(@Inject(Db) private readonly db: Db, @Inject(RECRUITMENT_CLOCK) private readonly clock: ClockPort, @Inject(RECRUITMENT_RENDER) private readonly render: DocumentRenderPort,
    @Optional() @Inject(RECRUITMENT_REMINDERS) private readonly reminders?: RecruitmentReminderPort | null) {}

  private today() { return ymdToday(this.clock.now()); }

  /** The file, visible to the viewer and of their firm (404 otherwise); locked when in a transaction that writes. */
  private async reach(db: Tx | Db, ctx: StaffContext, id: string, lock: boolean) {
    if (typeof id !== "string" || !UUID.test(id)) return notFound();
    const scope = await caseScope(db as Tx, ctx);
    const c = await db.case.findFirst({ where: { AND: [caseScopeWhere(scope), { id, firmId: ctx.firmId }] }, select: { id: true } });
    if (!c) return notFound();
    if (lock) await (db as Tx).$queryRaw`select id from runtime_case where id = ${id}::uuid and firm_id = ${ctx.firmId}::uuid for update`;
    const f = await factsOf(db as Tx, id, this.today());
    return f ?? notFound();
  }

  private async write<T>(ctx: StaffContext, caseId: string, fn: (tx: Tx, f: NonNullable<Awaited<ReturnType<typeof factsOf>>>) => Promise<{ action: string; summary: string; detail: Record<string, unknown>; out: T }>): Promise<T> {
    let before: RecruitReminder[] = [];
    try {
      const out = await this.db.$transaction(async (tx) => {
        const f = await this.reach(tx, ctx, caseId, true);
        if (f.case.status === "CLOSED") problem(409, "Not possible now", "The recruitment record cannot change on a closed file.", { code: "CLOSED" });
        // DW9: the plan before this write, read in this transaction after the lock (review p2 N1); a failure is logged, never fails the write.
        if (this.reminders) before = await this.reminders.planOf(caseId, tx).then((x) => x.plan, (err) => { logSyncFailure(caseId, err); return []; });
        const r = await fn(tx, f);
        await new Audit(tx as never).log(f.case.workspaceId, `staff:${ctx.staffId}`, r.action, "case", f.case.id, `${f.case.caseNumber}: ${r.summary}`.slice(0, 600), { ...r.detail, firmId: ctx.firmId } as Prisma.InputJsonValue);
        await recomputeStep(tx, caseId);
        return r.out;
      }, { timeout: 15_000, maxWait: 10_000 });
      // DW9: a moved date re-plans after the commit; a failure is logged and the stale-check handler tells nobody wrongly.
      if (this.reminders) await this.reminders.sync(caseId, before).catch((err) => logSyncFailure(caseId, err));
      return out;
    } catch (e) {
      if (e instanceof HttpException) throw e;
      if (/P2034|could not serialize|deadlock/i.test(String((e as Error)?.message ?? e))) problem(409, "Not possible now", "This file changed at the same time. Open it again.", { code: "CHANGED" });
      throw e;
    }
  }

  // ------------------------------------------------------------------------------------------ read
  async record(ctx: StaffContext, caseId: string) {
    const f = await this.reach(this.db, ctx, caseId, false), today = this.today();
    const kinds = refsOf(f.rules, "CHANNEL_KIND", today), statuses = refsOf(f.rules, "RESIDENCE_STATUS", today), outcomes = refsOf(f.rules, "CANDIDATE_OUTCOME", today), reasons = refsOf(f.rules, "REJECTION_REASON", today);
    const spans = f.channelRows.map((c) => ({ kind: c.kind, startOn: day(c.startOn)!, endOn: day(c.endOn) }));
    const band = bandOfCombination(f.rules, f.job.stream), clock = fileClockOf(requirementsOf(f.rules, band, today), spans, today, f.submittedOn);
    return {
      today, stream: f.job.stream, band, clock,
      channels: f.channelRows.map((c) => ({ id: c.id, kind: c.kind, kindLabel: kinds.get(c.kind)?.label ?? c.kind, wherePosted: c.wherePosted, link: c.link, startOn: day(c.startOn), endOn: day(c.endOn), activeUntilDecision: c.activeUntilDecision,
        proofDocumentIds: c.proofDocumentIds, ad: { wageMinor: c.adWageMinor, hoursPerWeek: c.adHoursPerWeek === null ? null : Number(c.adHoursPerWeek), locationId: c.adLocationId, dutiesMatch: c.dutiesMatch } })),
      candidates: f.candidateRows.map((c) => ({ id: c.id, name: c.name, receivedOn: day(c.receivedOn), channelId: c.channelId, residenceStatusRef: c.residenceStatusRef, residenceStatus: c.residenceStatusRef ? statuses.get(c.residenceStatusRef)?.label ?? c.residenceStatusRef : null,
        outcomeRef: c.outcomeRef, outcome: c.outcomeRef ? outcomes.get(c.outcomeRef)?.label ?? c.outcomeRef : null, rejectionReasonRef: c.rejectionReasonRef, rejectionReason: c.rejectionReasonRef ? reasons.get(c.rejectionReasonRef)?.label ?? c.rejectionReasonRef : null, note: c.note })),
      warnings: f.warnings.filter((w) => RECRUITMENT_CODES.has(w.code)),
      // CS-98s1a: the release's lists for the Recruitment step's pickers (channel kinds of this file's stream only, BR-8);
      // an empty list means the release holds none (the screen then says so and offers its Sample words).
      lists: {
        channelKinds: [...kinds.values()].filter((k) => { const s = streamOfKind(kinds, k.code); return s === null || s === band; }).map(listItem),
        residenceStatuses: [...statuses.values()].map(listItem), outcomes: [...outcomes.values()].map(listItem), rejectionReasons: [...reasons.values()].map(listItem),
      },
    };
  }

  // ------------------------------------------------------------------------------------------ channels (AG-17-22)
  private async checkChannel(tx: Tx, f: NonNullable<Awaited<ReturnType<typeof factsOf>>>, b: z.infer<typeof ChannelPatch>) {
    const kinds = refsOf(f.rules, "CHANNEL_KIND", this.today());
    if (b.kind !== undefined) {
      if (kinds.size && !kinds.has(b.kind)) invalid("kind", "Choose a channel kind from the release's list.");
      const s = streamOfKind(kinds, b.kind);   // BR-8: advertising for one stream never counts for another
      if (s && s !== bandOfCombination(f.rules, f.job.stream)) invalid("kind", "This channel kind is for another stream: advertising never carries across streams.", "OTHER_STREAM");
    }
    if (b.proofDocumentIds?.length) {
      const ids = [...new Set(b.proofDocumentIds)];
      const n = await tx.caseDocument.count({ where: { id: { in: ids }, firmId: f.case.firmId!, subjectId: { in: (await tx.caseParticipant.findMany({ where: { caseId: f.case.id, firmId: f.case.firmId! }, select: { subjectId: true } })).map((p) => p.subjectId) } } });
      if (n !== ids.length) invalid("proofDocumentIds", "Each proof must be a document of this file.");
    }
    if (b.ad?.locationId && !(await tx.corpEmployerLocation.findFirst({ where: { id: b.ad.locationId, clientId: f.job.location.clientId, firmId: f.case.firmId! }, select: { id: true } }))) invalid("ad.locationId", "Choose one of this employer's work locations.");
  }
  private static columns(b: z.infer<typeof ChannelPatch>) {
    return {
      ...(b.kind !== undefined ? { kind: b.kind } : {}), ...(b.wherePosted !== undefined ? { wherePosted: b.wherePosted } : {}), ...(b.link !== undefined ? { link: b.link } : {}),
      ...(b.startOn !== undefined ? { startOn: date(b.startOn) } : {}), ...(b.endOn !== undefined ? { endOn: b.endOn === null ? null : date(b.endOn) } : {}),
      ...(b.activeUntilDecision !== undefined ? { activeUntilDecision: b.activeUntilDecision } : {}), ...(b.proofDocumentIds !== undefined ? { proofDocumentIds: [...new Set(b.proofDocumentIds)] } : {}),
      ...(b.ad?.wageMinor !== undefined ? { adWageMinor: b.ad.wageMinor } : {}), ...(b.ad?.hoursPerWeek !== undefined ? { adHoursPerWeek: b.ad.hoursPerWeek } : {}),
      ...(b.ad?.locationId !== undefined ? { adLocationId: b.ad.locationId } : {}), ...(b.ad?.dutiesMatch !== undefined ? { dutiesMatch: b.ad.dutiesMatch } : {}),
    };
  }

  async addChannel(ctx: StaffContext, caseId: string, body: unknown) {
    const b = parsed(ChannelBody, body);
    if (b.endOn && b.endOn < b.startOn) invalid("endOn", "The end date is before the start date.");
    const id = await this.write(ctx, caseId, async (tx, f) => {
      await this.checkChannel(tx, f, b);
      const ch = await tx.corpRecruitmentChannel.create({ data: { caseId, ...CorporateRecruitment.columns(b), kind: b.kind, wherePosted: b.wherePosted, startOn: date(b.startOn), createdBy: `staff:${ctx.staffId}` } });
      return { action: "lmia_file.channel_added", summary: `advertising channel added (${b.kind}, from ${b.startOn})`, detail: { channelId: ch.id, kind: b.kind, startOn: b.startOn, endOn: b.endOn ?? null }, out: ch.id };
    });
    return { channelId: id, ...(await this.record(ctx, caseId)) };
  }

  async editChannel(ctx: StaffContext, caseId: string, channelId: string, body: unknown) {
    const b = parsed(ChannelPatch, body);
    if (!Object.keys(CorporateRecruitment.columns(b)).length) invalid("body", "Say what to change.", "NOTHING_TO_CHANGE");   // review p2 N2: `{ad: {}}` too
    await this.write(ctx, caseId, async (tx, f) => {
      const was = f.channelRows.find((c) => c.id === channelId) ?? notFound("channel");
      await this.checkChannel(tx, f, b);
      const start = b.startOn ?? day(was.startOn)!, end = b.endOn === undefined ? day(was.endOn) : b.endOn;
      if (end && end < start) invalid("endOn", "The end date is before the start date.");
      await tx.corpRecruitmentChannel.update({ where: { id: was.id }, data: CorporateRecruitment.columns(b) });
      return { action: "lmia_file.channel_changed", summary: `advertising channel changed (${was.kind}: ${Object.keys(b).join(", ")})`, detail: { channelId: was.id, changed: Object.keys(b), startOn: start, endOn: end }, out: null };
    });
    return this.record(ctx, caseId);
  }

  // ------------------------------------------------------------------------------------------ candidates (AG-17-26, -27)
  private checkRefs(f: NonNullable<Awaited<ReturnType<typeof factsOf>>>, c: z.infer<typeof CandidatePatch>, at: string) {
    const today = this.today();
    for (const [field, list] of [["residenceStatusRef", "RESIDENCE_STATUS"], ["outcomeRef", "CANDIDATE_OUTCOME"], ["rejectionReasonRef", "REJECTION_REASON"]] as const) {
      const v = c[field], refs = refsOf(f.rules, list, today);
      if (v && refs.size && !refs.has(v)) invalid(`${at}${field}`, "Choose a value from the release's list.");
    }
    if (c.channelId && !f.channelRows.some((x) => x.id === c.channelId)) invalid(`${at}channelId`, "Choose one of this file's channels.");
  }

  async addCandidates(ctx: StaffContext, caseId: string, body: unknown) {
    const b = parsed(CandidatesBody, body);
    const r = await this.write(ctx, caseId, async (tx, f) => {
      b.candidates.forEach((c, i) => this.checkRefs(f, c, `candidates.${i}.`));
      // AG-17-26: one entry per applicant; a same name on the file (or twice in this batch) is offered, never blocked.
      const channelOf = (id: string | null) => f.channelRows.find((x) => x.id === id)?.wherePosted ?? "no channel";
      const seen = new Map(f.candidateRows.map((c) => [sameName(c.name), c]));
      const offers: { index: number; name: string; entryId: string | null; question: string }[] = [];
      const batch = new Map<string, number>();
      b.candidates.forEach((c, i) => {
        const k = sameName(c.name), had = seen.get(k), twice = batch.get(k);
        if (had) offers.push({ index: i, name: c.name, entryId: had.id, question: `${had.name} is already logged (received ${day(had.receivedOn)} via ${channelOf(had.channelId)}). Same person?` });
        else if (twice !== undefined) offers.push({ index: i, name: c.name, entryId: null, question: `${c.name} is twice in this list (entry ${twice + 1}). Same person?` });
        batch.set(k, batch.get(k) ?? i);
      });
      if (offers.length && !b.differentPerson) problem(409, "Same person?", offers[0].question, { code: "SAME_NAME", offers });
      const ids: string[] = [];
      for (const c of b.candidates) ids.push((await tx.corpCandidate.create({ data: { caseId, name: c.name, receivedOn: date(c.receivedOn), channelId: c.channelId ?? null, residenceStatusRef: c.residenceStatusRef ?? null, outcomeRef: c.outcomeRef ?? null, rejectionReasonRef: c.rejectionReasonRef ?? null, note: c.note ?? null, createdBy: `staff:${ctx.staffId}` }, select: { id: true } })).id);
      // The audit line names entries by id and counts, never the applicants' names (AG-17-30).
      return { action: "lmia_file.candidates_added", summary: `${ids.length} applicant${ids.length === 1 ? "" : "s"} added to the candidate log${offers.length ? " (same name confirmed as a different person)" : ""}`, detail: { candidateIds: ids, differentPerson: !!b.differentPerson && offers.length > 0 }, out: ids };
    });
    return { candidateIds: r, ...(await this.record(ctx, caseId)) };
  }

  async editCandidate(ctx: StaffContext, caseId: string, candidateId: string, body: unknown) {
    const b = parsed(CandidatePatch, body);
    if (Object.keys(b).every((k) => k === "differentPerson")) invalid("body", "Say what to change.", "NOTHING_TO_CHANGE");   // review r2 nit: no empty audit line
    await this.write(ctx, caseId, async (tx, f) => {
      const was = f.candidateRows.find((c) => c.id === candidateId) ?? notFound("candidate");
      this.checkRefs(f, b, "");
      const { differentPerson, ...data } = b;
      // AG-17-26 (review r1 nit): a rename onto another entry's name gets the same offer as a new entry.
      const other = b.name !== undefined ? f.candidateRows.find((c) => c.id !== was.id && sameName(c.name) === sameName(b.name!)) : undefined;
      if (other && !differentPerson) problem(409, "Same person?", `${other.name} is already logged (received ${day(other.receivedOn)}). Same person?`, { code: "SAME_NAME", offers: [{ index: 0, name: b.name, entryId: other.id }] });
      await tx.corpCandidate.update({ where: { id: was.id }, data: { ...data, ...(b.receivedOn !== undefined ? { receivedOn: date(b.receivedOn) } : {}) } });
      return { action: "lmia_file.candidate_changed", summary: `candidate log entry changed (${Object.keys(data).join(", ")})`, detail: { candidateId: was.id, changed: Object.keys(data) }, out: null };
    });
    return this.record(ctx, caseId);
  }

  // ------------------------------------------------------------------------------------------ the report (AG-17-28)
  async report(ctx: StaffContext, caseId: string): Promise<StreamableFile> {
    const rec = await this.record(ctx, caseId);
    const f = (await factsOf(this.db, caseId, rec.today))!;
    const employer = (await this.db.caseClient.findFirst({ where: { id: f.job.location.clientId, firmId: f.case.firmId! }, select: { displayName: true } }))?.displayName ?? "-";
    const clockOf = new Map(rec.clock.channels.flatMap((c) => c.kinds.map((k) => [k, c.words] as const)));
    const data = reportData({ caseNumber: f.case.caseNumber, employer, stream: f.job.stream, generatedOn: rec.today, clock: rec.clock.words, sample: rec.clock.sample, earliestComplete: rec.clock.earliestRecruitmentComplete, latestSubmission: rec.clock.latestSubmission },
      rec.channels.map((c) => ({ kind: c.kindLabel, wherePosted: c.wherePosted, startOn: c.startOn!, endOn: c.endOn, activeUntilDecision: c.activeUntilDecision, proof: c.proofDocumentIds.length, clock: clockOf.get(c.kind) ?? "not a required channel" })),
      rec.candidates.map((c) => ({ name: c.name, receivedOn: c.receivedOn!, channel: rec.channels.find((x) => x.id === c.channelId)?.wherePosted ?? null, residenceStatus: c.residenceStatus, outcome: c.outcome, rejectionReason: c.rejectionReason })));
    let doc;
    try { doc = await this.render.render(REPORT_TEMPLATE, data); }
    catch { return problem(502, "The report could not be made", "The report could not be rendered. Nothing was stored; try again.", { code: "RENDER_FAILED" }); }
    await new Audit(this.db as never).log(f.case.workspaceId, `staff:${ctx.staffId}`, "lmia_file.recruitment_report", "case", f.case.id, `${f.case.caseNumber}: final recruitment report generated (${rec.channels.length} channels, ${rec.candidates.length} applicants)`, { firmId: ctx.firmId, channels: rec.channels.length, applicants: rec.candidates.length } as Prisma.InputJsonValue);
    return new StreamableFile(Buffer.from(doc.bytes), { type: doc.contentType, disposition: `attachment; filename="recruitment-report-${f.case.caseNumber}.pdf"`, length: doc.bytes.length });
  }
}

type R = { platform?: StaffContext };
@CaseRead()
@Controller("api/runtime/cases/:id/corporate/recruitment")
export class CorporateRecruitmentController {
  constructor(@Inject(CorporateRecruitment) private readonly svc: CorporateRecruitment) {}

  @Get() @PermissionKeys("agent/case:show")
  record(@Req() r: R, @Param("id") id: string) { return this.svc.record(staffOf(r), id); }

  @Post("channels") @PermissionKeys("agent/case:edit")
  addChannel(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.addChannel(staffOf(r), idOf(id), b); }

  @Patch("channels/:channelId") @PermissionKeys("agent/case:edit")
  editChannel(@Req() r: R, @Param("id") id: string, @Param("channelId") c: string, @Body() b: unknown) { return this.svc.editChannel(staffOf(r), idOf(id), idOf(c, "channel"), b); }

  @Post("candidates") @PermissionKeys("agent/case:edit")
  addCandidates(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.svc.addCandidates(staffOf(r), idOf(id), b); }

  @Patch("candidates/:candidateId") @PermissionKeys("agent/case:edit")
  editCandidate(@Req() r: R, @Param("id") id: string, @Param("candidateId") c: string, @Body() b: unknown) { return this.svc.editCandidate(staffOf(r), idOf(id), idOf(c, "candidate"), b); }

  @Post("report") @HttpCode(200) @PermissionKeys("agent/case:show")
  report(@Req() r: R, @Param("id") id: string) { return this.svc.report(staffOf(r), id); }
}
