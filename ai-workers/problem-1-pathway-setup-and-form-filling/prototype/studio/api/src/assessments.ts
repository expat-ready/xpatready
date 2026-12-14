// C6.9 parts 2 and 3 (M3-D, concept screens/C6.9/concept.md BR-7, BR-8, BR-13…BR-17; stand-in SI-1): eligibility runs,
// and an officer's override and review beside a run (part 3; any staff of the firm, P-229 (2)).
// A run reads one travelling person's answers against the case's pinned release's gates (engine/eligibility/assess.ts)
// and is stored once, frozen (table assessment; a trigger refuses any UPDATE). Out of date is worked out on every read.
// Staff of the case's firm only (Runtime.reach "officer"): a client gets 403, another firm's case 404. Rules only: no
// model call, no spend ledger row (US$0). Answer values never go into audit text (STANDARDS §5). Registered in
// features/eligibility.ts (P-214).
// CS-106c (R1.106; contract v0.1 §3.2; AG-3-20, AG-3-37; BR-12, BR-14): a run stores and returns AS-1's scores (the
// release's grids, engine/eligibility/scores.ts; the principal's run reads the spouse on the case for "with spouse"), and
// the case shows the lead's frozen result beside its own runs ("From the lead", case_client.lead_assessment, kept once
// by FO-8's listener): read-only (a write is 405), shown on the principal's page, a lead override shown as the lead's
// and never copied onto a case run, whose outcome stays the engine's own.
import { All, Body, Controller, Get, Headers, HttpCode, HttpException, HttpStatus, Inject, Injectable, Param, Post, Query, Res } from "@nestjs/common";
import type { Assessment as Row, AssessmentOverride, AssessmentReview } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { AssessmentListQuery, AssessmentOverrideBody, AssessmentReviewBody, AssessmentRunBody } from "../../contracts/eligibility.ts";
import { CASE_CHECK_SHORT, outcomeWord } from "../../contracts/case-check-words.ts";
import { problemFromZod } from "../../contracts/programs.ts";
import { releaseLabel } from "../../contracts/runtime.ts";
import { checkValue, knownOf } from "../../engine/runtime/case.ts";
import { assess, DISCLAIMER_LOCALE, FAIL_BEATS_MISSING, inputsOf, nowOf, outOfDate, STAND_IN, withUnconfirmedNow, type Input, type ProgramResult } from "../../engine/eligibility/assess.ts";
import type { SnapshotEligibility } from "../../engine/eligibility/gates.ts";
import { WITH_SPOUSE, type GridScore } from "../../engine/eligibility/scores.ts";
import { kkey, present, valueHolder, type Known } from "../../engine/resolver.ts";
import type { Snapshot } from "../../engine/snapshot.ts";
import { WonAssessment } from "../../ports/events/sales.ts";
import { CaseOpenedPayload, EVENT } from "../../ports/events.ts";
import type { SnapGrid } from "../../engine/score-grids.ts";
import { actorOf, Audit, CaseRead, Db, fail, type Actor } from "./core.ts";
import { Runtime, type Reached } from "./runtime.ts";
import { firmOfActor } from "./firms.ts";

type H = string | undefined;
/** What result_json holds: AG-03's Assessment envelope (§7), frozen with the row. */
export type Envelope = {
  releaseId: string; packId: string | null; packVersion: number; rulesAsOfByProgram: Record<string, string>;
  disclaimerText: string; disclaimerLocale: string; createdBy: string; createdAt: string; runType: "MANUAL" | "RERUN";
  reason: string | null; source: "stand-in"; person: string; inputs: Input[]; results: ProgramResult[];
  /** CS-106c review I-4: the spouse or partner the principal's grids read (null: none on the case); absent on runs made
   *  before CS-106c, which are never compared on it. */
  spouse?: string | null;
};
const fieldError = (field: string, message: string): never => { throw new HttpException({ type: "https://expatready.local/problems/validation", title: "Some details need fixing", status: 400, detail: message, errors: [{ field, message }] }, HttpStatus.BAD_REQUEST); };
const refused = (detail: string): never => { throw new HttpException({ type: "https://expatready.local/problems/not-possible", title: "Not possible now", status: 409, detail }, HttpStatus.CONFLICT); };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const short = (id: string) => id.slice(0, 8);

/** CS-106c: the lead's result as the case shows it (contract §3.2): the front office's own words, frozen at the win. */
export type FromLead = {
  frozen_at: string; prospect_id: string; person: string;
  results: { name: string; version: number; /** QA140-RELEASE-NUMBER (P-1024): "Release N", the pack's number. */ release_label: string; release_id: string; assessed_at: string; outcome: string; outcome_words: string; scores: LeadGrid[];
    missing_facts: WonAssessment["results"][number]["missing_facts"]; disclaimer: string; overrides: WonAssessment["results"][number]["overrides"] }[];
};
/** A lead's grid as the case shows it: the payload's lines and total, described from the lead's own release (label,
 *  selection model, pass mark, maximum), so a pass-mark grid shows its gap and a ranking grid says it ranks. Unknown
 *  (the release not found here): no model claimed, no gap. */
export type LeadGrid = WonAssessment["results"][number]["scores"][number] & { label: string | null; selectionModel: SnapGrid["selection_model"] | null; passMark: number | null; maximum: number | null; complete: boolean; gapToPass: number | null };
export function leadGrids(scores: WonAssessment["results"][number]["scores"], grids: SnapGrid[]): LeadGrid[] {
  return scores.map((g) => {
    const d = grids.find((x) => x.key === g.grid), complete = g.lines.every((l) => l.points !== null);
    const passMark = d?.selection_model === "FIXED_PASS_MARK" && typeof d.pass_mark === "number" ? d.pass_mark : null;
    return { ...g, label: d?.label ?? null, selectionModel: d?.selection_model ?? null, passMark, maximum: d?.maximum ?? null, complete, gapToPass: passMark !== null && complete ? Math.max(0, passMark - g.total) : null };
  });
}
/** CS-106c review I-3 (BR-13): the facts a run's grids read, beside its gates' facts, each with the person it was read
 *  for (`for`): the principal's factors, the spouse's factors and "with spouse"'s inputs (AG-3-4), a derived fact's
 *  inputs too (age from the date of birth). So a changed spouse's answer makes the principal's run out of date. */
export type ReadInput = Input & { for?: string };
export function gridInputs(s: Snapshot, known: Known, person: string, spouse: string | null, answerId: (about: string, fact: string) => string | null, have: Input[]): ReadInput[] {
  const grids = (s.score_grids ?? []).filter((g) => !g.combinations?.length || g.combinations.includes(s.combination.key));
  if (!grids.length) return [];
  const derived = new Map<string, string[]>((s.derived_fields ?? []).map((d: { id: string; inputs: string[]; reference: string }) => [d.id, [...d.inputs, d.reference]]));
  const wanted: [string, string][] = [];
  const add = (fact: string, who: string) => { for (const f of [fact, ...(derived.get(fact) ?? [])]) wanted.push([f, who]); };
  for (const g of grids) for (const f of g.factors) for (const fact of f.facts) { if (f.role === "PRINCIPAL") add(fact, person); else if (spouse) add(fact, spouse); }
  if (grids.some((g) => g.factors.some((f) => f.role === "SPOUSE"))) { add(WITH_SPOUSE.maritalStatus, person); if (spouse) { add(WITH_SPOUSE.accompanying, spouse); add(WITH_SPOUSE.spouseStatus, spouse); } }
  const seen = new Set(have.map((i) => `${i.about}|${i.fact}`)), out: ReadInput[] = [];
  for (const [fact, who] of wanted) {
    if (derived.has(fact)) continue;   // a derived fact is not answered: its inputs are recorded instead
    const about = valueHolder(known, fact, who), v = known.get(kkey(about, fact))?.value;
    if (seen.has(`${about}|${fact}`)) continue;
    seen.add(`${about}|${fact}`);
    out.push({ fact, about, value: present(v) ? v : null, answerId: present(v) ? answerId(about, fact) : null, ...(who !== person ? { for: who } : {}) });
  }
  return out;
}
/** Review I-4: the principal's run on a release whose grids have a spouse's factor depends on who the spouse is. */
export const spouseCounts = (s: Snapshot, c: { participants: { subjectId: string; role: string }[] }, person: string) =>
  c.participants.find((x) => x.subjectId === person)?.role === "principal" && (s.score_grids ?? []).some((g) => (!g.combinations?.length || g.combinations.includes(s.combination.key)) && g.factors.some((f) => f.role === "SPOUSE"));
/** BR-13 with I-3: each input read again for the person it was read for (the run's own person when not named). */
export function staleOf(inputs: ReadInput[], known: Known, person: string, sameRelease: boolean) {
  const mine = inputs.filter((i) => !i.for), others = inputs.filter((i) => i.for);
  const base = outOfDate(mine, nowOf(known, person), sameRelease);
  const extra = [...new Set(others.map((i) => i.for!))].flatMap((who) => outOfDate(others.filter((i) => i.for === who), nowOf(known, who), true).changed);
  const changed = [...base.changed, ...extra];
  return { ...base, out_of_date: base.out_of_date || extra.length > 0, changed };
}
/** The scores a run shows: its program's grids, in the release's order; none when the release carries no grid. */
export const scoresOfRun = (results: { scores?: GridScore[] }[]): GridScore[] => results.flatMap((r) => r.scores ?? []);

@Injectable()
export class Assessments {
  constructor(@Inject(Runtime) private readonly r: Runtime, @Inject(Db) private readonly db: Db, @Inject(Audit) private readonly audit: Audit) {}

  /** BR-9's facts for a case today: only answers their own checks accept are read (an invalid value counts as missing,
   *  AG-03 §9), as the checklist reads them (case-checklist.ts). */
  private async knownNow(c: Reached) {
    const s = this.r.snapshotOf(c), people = this.r.peopleOf(c), today = new Date();
    const { answers, rows } = await this.r.state(c);
    const valid = answers.filter((x) => checkValue(s, x.field, x.value, today).length === 0);
    const { known } = knownOf(s, people, valid, rows, today);
    const about = (subjectId: string) => (people.find((p) => p.subjectId === subjectId)?.role === "case" ? "case" : subjectId);
    const ids = new Map(valid.filter((a) => !a.rowKey).map((a) => [`${about(a.subjectId)}|${a.field}`, a.id]));
    return { s, known, answerId: (who: string, fact: string) => ids.get(`${who}|${fact}`) ?? null };
  }

  /** BR-7: the person must be someone on the case who travels on this application. */
  private traveller(c: Reached, person: string) {
    const p = c.participants.find((x) => x.subjectId === person);
    if (!p) fieldError("person", "That person is not on this case.");
    if (p!.role === "case") fieldError("person", "The case itself is not a traveller: choose a person.");
    if (!p!.applies) fieldError("person", "Not travelling on this application: the case check is run only for travellers.");
    return p!;
  }

  /** CS-106c: the spouse or partner on the case, for the principal's run only; null otherwise. */
  private spouseOf(c: Reached, person: string) {
    if (c.participants.find((x) => x.subjectId === person)?.role !== "principal") return null;
    return c.participants.find((x) => x.role === "spouse_or_partner")?.subjectId ?? null;
  }

  /** CS-106c (contract §3.2): the lead's result kept with the case's client at the win, for the principal of the case
   *  opened from that won prospect ("Open a case?", its `case.opened` names this case and the prospect); null for a
   *  direct opening, any other case of the same client (another person, another program: breaker I1), a lead never
   *  assessed, or another person. A stored value that no longer reads as the contract's shape is not shown (null). */
  private async fromLead(c: Reached, person?: string): Promise<FromLead | null> {
    const principal = c.participants.find((x) => x.role === "principal")?.subjectId;
    if (!principal || (person !== undefined && person !== principal)) return null;
    const client = await this.db.caseClient.findFirst({ where: { id: c.clientId, workspaceId: c.workspaceId }, select: { leadAssessment: true } });
    const won = WonAssessment.safeParse(client?.leadAssessment ?? null);
    if (!won.success) return null;
    const a = won.data;
    const opened = c.firmId ? await this.db.moduleEvent.findFirst({ where: { firmId: c.firmId, type: EVENT.CASE_OPENED, subjectId: c.id }, select: { payload: true } }) : null;
    const fromOffer = CaseOpenedPayload.safeParse(opened?.payload ?? null);
    if (!fromOffer.success || fromOffer.data.prospect_id !== a.prospect_id || fromOffer.data.case_id !== c.id) return null;
    // Each result's grids described from its own release (a release read by its id, never the newest).
    const ids = [...new Set(a.results.map((r) => r.release_id))].filter((id) => UUID.test(id));
    const releases = ids.length ? await this.db.configRelease.findMany({ where: { id: { in: ids }, workspaceId: c.workspaceId }, select: { id: true, snapshot: true, packVersion: { select: { version: true } } } }) : [];
    const gridsOf = (id: string) => ((releases.find((x) => x.id === id)?.snapshot as { score_grids?: SnapGrid[] } | null)?.score_grids ?? []);
    return { frozen_at: a.frozen_at, prospect_id: a.prospect_id, person: principal,
      results: a.results.map((r) => ({ name: r.name, version: r.version, release_label: releaseLabel({ version: r.version, packVersion: releases.find((x) => x.id === r.release_id)?.packVersion }), release_id: r.release_id, assessed_at: r.assessed_at, outcome: r.outcome, outcome_words: outcomeWord(r.outcome), scores: leadGrids(r.scores, gridsOf(r.release_id)), missing_facts: r.missing_facts, disclaimer: r.disclaimer,
        overrides: r.overrides.map((o) => ({ ...o, label_words: outcomeWord(o.label) === o.label ? "another result (not one of the three)" : outcomeWord(o.label) })) })) };
  }

  /** GET the lead's result alone (read-only; every write on this path is 405). */
  async lead(actor: Actor, caseId: string) {
    const c = await this.r.reach(actor, caseId, "officer");
    return { from_lead: await this.fromLead(c) };
  }

  /** POST: one run for one person (BR-7, BR-8, BR-10, BR-14). */
  async run(actor: Actor, caseId: string, body: unknown) {
    const c = await this.r.reach(actor, caseId, "officer");
    const parsed = AssessmentRunBody.safeParse(body ?? {});
    if (!parsed.success) throw new HttpException(problemFromZod(parsed.error), HttpStatus.BAD_REQUEST);
    const { person } = parsed.data, reason = parsed.data.reason || null;
    this.traveller(c, person);
    const pin = c.pins[0], release = pin.release;
    const { s, known, answerId } = await this.knownNow(c);
    const e = s.eligibility as SnapshotEligibility | undefined;
    if (!e?.gates?.length) refused("This application's release has no eligibility rules yet. An author adds them and a reviewer releases them.");
    // CS-106c (AG-3-4): the principal's grids read the spouse on the case for "with spouse" (one spouse or partner at most).
    const spouse = this.spouseOf(c, person);
    const result = assess(s, known, person, FAIL_BEATS_MISSING, spouse)!;
    const id = randomUUID();
    // Review M2 on fd26c492 (STANDARDS idempotent creates): the count of earlier runs and the insert happen under one
    // lock per person, so two clicks at once never write two first runs with no reason (the second needs a reason).
    const { row, envelope } = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`assessment:${c.id}:${person}`}))`;
      const earlier = await tx.assessment.count({ where: { caseId: c.id, subjectId: person, configReleaseId: { in: c.pins.map((p) => p.configReleaseId) } } });
      if (earlier && !reason) fieldError("reason", "Give a reason for running again, such as 'Passport renewed'.");
      const at = new Date();
      const envelope: Envelope = {
        releaseId: release.id, packId: release.packVersionId ?? null, packVersion: release.version,
        rulesAsOfByProgram: { [s.combination.key]: release.releasedAt.toISOString().slice(0, 10) },
        disclaimerText: e!.disclaimer, disclaimerLocale: DISCLAIMER_LOCALE, createdBy: actor.id, createdAt: at.toISOString(),
        runType: earlier ? "RERUN" : "MANUAL", reason, source: "stand-in", person, ...(spouseCounts(s, c, person) ? { spouse } : {}), inputs: ((g) => [...g, ...gridInputs(s, known, person, spouse, answerId, g)])(inputsOf(s, known, person, answerId)), results: [result],
      };
      const row = await tx.assessment.create({ data: { id, workspaceId: c.workspaceId, caseId: c.id, subjectId: person, configReleaseId: release.id, resultJson: envelope as never, runType: envelope.runType, reason, createdBy: actor.id, createdAt: at } });
      return { row, envelope };
    });
    await this.audit.log(c.workspaceId, actor.id, "created", "assessment", id, `${actor.name} ran the ${CASE_CHECK_SHORT} on case ${short(c.id)} for person ${short(person)} (${envelope.runType === "RERUN" ? "run again" : "first run"}): ${outcomeWord(result.outcome)}`, { outcome: result.outcome, release: release.version });
    return this.view(row, [], null, { ...envelope, ...staleOf(envelope.inputs, known, person, true), release_label: releaseLabel(release) });
  }

  /** GET the list (BR-13): every run on the case, or one person's, newest first; out of date worked out now. Two
   *  queries for the runs (with their overrides and review) and one read of today's answers. */
  async list(actor: Actor, caseId: string, queryIn: unknown = {}) {
    const c = await this.r.reach(actor, caseId, "officer");
    const one = AssessmentListQuery.safeParse(queryIn ?? {}); // CS-V1 part 2: only ?person=, given once, as text
    if (!one.success) fieldError(String(one.error.issues[0].path[0] ?? "body"), one.error.issues[0].message);
    const person = one.data!.person;
    if (person !== undefined) { if (!c.participants.some((p) => p.subjectId === person && p.role !== "case")) fieldError("person", "That person is not on this case."); }
    const rows = await this.db.assessment.findMany({ where: { caseId: c.id, configReleaseId: { in: c.pins.map((p) => p.configReleaseId) }, ...(person ? { subjectId: person } : {}) }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], include: { overrides: { orderBy: { createdAt: "asc" } }, review: true } });
    const { known } = await this.knownNow(c);
    const gates = (this.r.snapshotOf(c).eligibility as SnapshotEligibility | undefined)?.gates?.length ?? 0;
    return { stand_in: STAND_IN.id, stand_in_words: STAND_IN.words, has_rules: gates > 0, assessments: rows.map((x) => this.view(x, x.overrides, x.review, this.fresh(x, known, c))), from_lead: await this.fromLead(c, person) };
  }

  /** GET one run, for staff of the case's firm. A client is told 403 whatever the id, as on every eligibility route
   *  (BR-7); staff are told an unknown id does not exist. */
  async one(actor: Actor, id: string) {
    const { x, env } = await this.reachRun(actor, id);
    return this.view(x, x.overrides, x.review, env);
  }

  /** The run and its case, for staff of the case's firm (as GET one), with out of date worked out now. */
  private async reachRun(actor: Actor, id: string) {
    const x = UUID.test(id) ? await this.db.assessment.findUnique({ where: { id }, include: { overrides: { orderBy: { createdAt: "asc" } }, review: true } }) : null;
    if (!x) {
      if (!(actor.duties as readonly string[]).includes("case")) fail("Only the case officer can do this.", HttpStatus.FORBIDDEN);
      fail("No such case check.", HttpStatus.NOT_FOUND);
    }
    const c = await this.r.reach(actor, x!.caseId, "officer");
    const { known } = await this.knownNow(c);
    return { x: x!, c, env: this.fresh(x!, known, c) };
  }

  /** P-229 (2): who signs an override or a review. "Reviewed by" for a licensed representative, "Seen by" otherwise. */
  private async stampOf(actor: Actor) {
    const u = (await firmOfActor(this.db, actor))?.users.find((y) => y.id === actor.id);
    const licensed = !!(u?.duties.includes("represent") && u.licence?.number);
    return { by: actor.id, name: u?.name ?? actor.name, duty: licensed ? "Representative" : "Case officer", licence: licensed ? u!.licence : null, stamp: licensed ? "Reviewed" as const : "Seen" as const };
  }

  /** BR-15: an override sits beside the result; the engine's outcome never changes. Allowed on an out-of-date run. */
  async override(actor: Actor, id: string, body: unknown) {
    const { x, c, env } = await this.reachRun(actor, id);
    const parsed = AssessmentOverrideBody.safeParse(body ?? {});
    if (!parsed.success) throw new HttpException(problemFromZod(parsed.error), HttpStatus.BAD_REQUEST);
    const b = parsed.data;
    const result = env.results.find((r) => r.programKey === b.programKey);
    if (!result) fieldError("programKey", "This check has no result for that application.");
    if (result!.outcome !== b.fromOutcome) refused("The result changed since you opened it. Reload to see it.");
    const st = await this.stampOf(actor);
    const stamp = { name: st.name, duty: st.duty, licence: st.licence, outOfDate: env.out_of_date };
    // Break M1 and m1 on 2572b9b0: one lock per run, so a double submit writes one override (the same one comes back);
    // and an override goes only onto the person's latest check (a newer check since the drawer opened: 409).
    const done = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`assessment-override:${x.id}`}))`;
      const newer = await tx.assessment.findFirst({ where: { caseId: x.caseId, subjectId: x.subjectId, createdAt: { gt: x.createdAt }, configReleaseId: { in: c.pins.map((p) => p.configReleaseId) } }, select: { id: true } });
      if (newer) refused("The result changed since you opened it: a newer check exists for this person. Reload to see it.");
      const same = await tx.assessmentOverride.findFirst({ where: { assessmentId: x.id, createdBy: actor.id, programKey: b.programKey, label: b.label, reason: b.reason } });
      if (same) return { o: same, repeated: true };
      return { o: await tx.assessmentOverride.create({ data: { assessmentId: x.id, programKey: b.programKey, fromOutcome: b.fromOutcome, label: b.label, reason: b.reason, stamp: stamp as never, createdBy: actor.id } }), repeated: false };
    });
    const o = done.o;
    if (done.repeated) return { id: o.id, programKey: o.programKey, fromOutcome: o.fromOutcome, label: o.label, reason: o.reason, by: o.createdBy, at: o.createdAt.toISOString(), ...(o.stamp as object), repeated: true };
    await this.audit.log(c.workspaceId, actor.id, "created", "assessment_override", x.id, `${st.name} overrode the ${CASE_CHECK_SHORT} result "${outcomeWord(b.fromOutcome)}" on case ${short(c.id)} with "${b.label}" (the result itself is unchanged)`, { programKey: b.programKey, before: b.fromOutcome, after: b.label, outOfDate: env.out_of_date });
    return { id: o.id, programKey: o.programKey, fromOutcome: o.fromOutcome, label: o.label, reason: o.reason, by: actor.id, at: o.createdAt.toISOString(), ...stamp };
  }

  /** BR-16: Mark reviewed, once per run; a second review is refused naming who and when. */
  async review(actor: Actor, id: string, body: unknown) {
    const { x, c, env } = await this.reachRun(actor, id);
    const parsed = AssessmentReviewBody.safeParse(body ?? {});
    if (!parsed.success) throw new HttpException(problemFromZod(parsed.error), HttpStatus.BAD_REQUEST);
    const already = (r: { reviewedAt: Date; stamp: unknown }) => refused(`Already ${((r.stamp as { stamp?: string }).stamp ?? "Reviewed") === "Seen" ? "seen" : "reviewed"} by ${(r.stamp as { name?: string }).name ?? "someone"} on ${r.reviewedAt.toISOString().slice(0, 16).replace("T", " ")} UTC.`);
    if (x.review) already(x.review);
    const st = await this.stampOf(actor);
    const stamp = { name: st.name, duty: st.duty, licence: st.licence, stamp: st.stamp, outOfDate: env.out_of_date };
    let r;
    try { r = await this.db.assessmentReview.create({ data: { assessmentId: x.id, reviewedBy: actor.id, note: parsed.data.note || null, stamp: stamp as never } }); }
    catch (e) { if ((e as { code?: string }).code === "P2002") already((await this.db.assessmentReview.findUnique({ where: { assessmentId: x.id } }))!); throw e; }
    await this.audit.log(c.workspaceId, actor.id, "reviewed", "assessment", x.id, `${st.stamp === "Reviewed" ? "Reviewed" : "Seen"} by ${st.name}: the ${CASE_CHECK_SHORT} on case ${short(c.id)}${env.out_of_date ? " (out of date when marked)" : ""}`, { stamp: st.stamp, outOfDate: env.out_of_date });
    return { reviewedBy: r.reviewedBy, reviewedAt: r.reviewedAt.toISOString(), reviewNote: r.note, ...stamp };
  }

  private fresh(x: Row, known: Parameters<typeof nowOf>[0], c: Reached) {
    const env = x.resultJson as unknown as Envelope;
    const o = staleOf(env.inputs ?? [], known, x.subjectId, c.pins[0].configReleaseId === x.configReleaseId);
    // Break m3 on fd26c492: a person no longer travelling (or removed) makes the run out of date, said in words.
    const travelling = c.participants.some((p) => p.subjectId === x.subjectId && p.applies);
    // B124 (P-393): what each gate rests on, on the release the run read; nothing for an out-of-date run.
    const same = c.pins[0].configReleaseId === x.configReleaseId, s = same ? this.r.snapshotOf(c) : null;
    const rests = o.out_of_date || !travelling || !s ? "none" as const : { s, gates: (s.eligibility as SnapshotEligibility | undefined)?.gates ?? [] };
    // Review I-4: a spouse joined, left or changed since the principal's run (its grids read the spouse) → out of date.
    const spouseChanged = env.spouse !== undefined && (this.spouseOf(c, x.subjectId) ?? null) !== env.spouse;
    // QA140-RELEASE-NUMBER (P-1024): the run names its release by the pack's number ("Release 2"), as the Studio does;
    // the envelope's packVersion is the internal counter and stays as recorded.
    const ran = c.pins.find((p) => p.configReleaseId === x.configReleaseId)?.release;
    return { ...env, release_label: releaseLabel(ran ?? { version: env.packVersion }), results: (env.results ?? []).map((r) => withUnconfirmedNow(r, known, x.subjectId, rests)), ...o, ...(spouseChanged ? { out_of_date: true, spouse_changed: true } : {}), ...(travelling ? {} : { out_of_date: true, not_travelling: true }) };
  }

  private view(x: Row, overrides: AssessmentOverride[], review: AssessmentReview | null, env: Envelope & ReturnType<typeof outOfDate> & { release_label: string }) {
    const stamp = (review?.stamp ?? {}) as { duty?: string; licence?: unknown; stamp?: string };
    return {
      id: x.id, caseId: x.caseId, ...env, person: x.subjectId, scores: scoresOfRun(env.results ?? []),
      overrides: overrides.map((o) => ({ id: o.id, programKey: o.programKey, fromOutcome: o.fromOutcome, label: o.label, reason: o.reason, by: o.createdBy, at: o.createdAt.toISOString(), ...(o.stamp as object) })),
      reviewedBy: review?.reviewedBy ?? null, reviewedAt: review?.reviewedAt.toISOString() ?? null, reviewNote: review?.note ?? null, ...(review ? { reviewStamp: stamp } : {}),
    };
  }
}

@CaseRead()
@Controller("api/runtime")
export class AssessmentsController {
  constructor(@Inject(Assessments) private readonly x: Assessments) {}
  @Post("cases/:id/assessments") run(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.x.run(actorOf(a), id, b); }
  @Get("cases/:id/assessments") list(@Headers("x-actor") a: H, @Param("id") id: string, @Query() q: unknown) { return this.x.list(actorOf(a), id, q); }
  @Get("assessments/:aid") one(@Headers("x-actor") a: H, @Param("aid") aid: string) { return this.x.one(actorOf(a), aid); }
  @Post("assessments/:aid/override") override(@Headers("x-actor") a: H, @Param("aid") aid: string, @Body() b: unknown) { return this.x.override(actorOf(a), aid, b); }
  @Post("assessments/:aid/review") @HttpCode(200) review(@Headers("x-actor") a: H, @Param("aid") aid: string, @Body() b: unknown) { return this.x.review(actorOf(a), aid, b); }
  @Get("cases/:id/lead-assessment") lead(@Headers("x-actor") a: H, @Param("id") id: string) { return this.x.lead(actorOf(a), id); }
  /** CS-106c: the lead's result is the front office's, frozen at the win: no write here (405), whoever asks. */
  @All("cases/:id/lead-assessment") readOnly(@Res() res: { status(n: number): { set(k: string, v: string): { type(t: string): { json(b: unknown): void } } } }) {
    // RFC 9457 as every other error (ProblemErrors in main.ts), plus Allow (breaker R2-3, review N-1).
    const detail = "The lead's result is kept as it was at the win and cannot be changed here. Run the case check to get the case's own result.";
    res.status(HttpStatus.METHOD_NOT_ALLOWED).set("Allow", "GET, HEAD").type("application/problem+json").json({ type: "https://expatready.local/problems/method-not-allowed", title: "Read-only", status: 405, detail, message: detail });
  }
}
