// C9.5 Adopt a published update on an open case (B145, M3; concept screens/B145/concept.md, challenge.md; SA-1B-253,
// -254, AG-7-56; P-65, P-237, P-316): what a newer release of the case's own combination would change for this case and
// for the work already done (GET, computed, writes nothing), and the one-click move with a reason (POST: a new pin
// revision, insert only, under the case's row lock that Fill also takes). Case staff of the case's firm only: a client
// and configuration people 403, another firm 404 (Runtime.reach). Rules only, identical with AI off; no model call (US$0).
// The rules are engine/runtime/release-update.ts; the case side is api/src/release-context.ts.
import { assessmentOnlyRelease } from "../../engine/eligibility/gates.ts";
import { ASSESSMENT_ONLY_CASE_WORDS } from "../../engine/programs.ts";
import { releaseForms } from "../../engine/runtime/forms.ts"; // C7.8: a form the new release holds replaces an added one
import { Body, Controller, Get, Headers, HttpCode, HttpException, HttpStatus, Inject, Injectable, Param, Post } from "@nestjs/common";
import { problemFromZod } from "../../contracts/programs.ts";
import { RELEASE_MOVE_REASON, ReleaseMove, type ReleaseLastMove, type ReleaseMoved, type ReleaseStay, type ReleaseUpdate } from "../../contracts/runtime.ts";
import { checkValue } from "../../engine/runtime/case.ts";
import { additionsTakenOver, EFFECT_KEYS, effectsOf, moveRefusal, pinAt, touchedFilings, typeWords, whatChanges, withoutPeople, type Effects, type ReleaseDiff, type Work } from "../../engine/runtime/release-update.ts";
import type { Snapshot } from "../../engine/snapshot.ts";
import { actorOf, Audit, CaseRead, Db, type Actor } from "./core.ts";
import { newestPin } from "./stage-scope.ts"; // C6.17
import { busyWords, CasePrepare } from "./case-prepare.ts";
import { caseInputs, diffCache, pinReleases, targetRelease, type CaseState } from "./release-context.ts";
import { Runtime, type Reached } from "./runtime.ts";

type H = string | undefined;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const short = (id: string) => id.slice(0, 8);
const FEES = "Fees are not part of a release yet; they come from the fee table.";
const problem = (status: number, title: string, detail: string, extra: Record<string, unknown> = {}): never => {
  throw new HttpException({ type: "https://expatready.local/problems/release-update", title, status, detail, ...extra }, status);
};
const stale = (): never => problem(409, "Changed by someone else", "This case or its release changed while you read the list: read the list again. Nothing was changed.", { code: "stale" });
const emptyEffects = (): Effects => ({ fill_again: [], filed_another_way: [], no_longer_required: [], withdrawn: [], kept_out_of_date: [], unchanged: { count: 0, words: "" } });
/** `record`: the filing is recorded as submitted (when it was recorded, and the day it was filed). */
type Filing = { id: string; label: string; people: string[]; record: { at: Date; filedOn: string } | null };
type Pin = ReturnType<typeof pinReleases>[number];
const sameIds = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

/** QA-1241 (P-1021): the case's filings in two groups. `open`: not yet submitted, so a move takes them to the new
 *  release. `stays`: recorded as submitted, each on the release it was filed on (the pin in force when it was recorded,
 *  engine `pinAt`). `out`: the people of the submitted filings who are on no open one; no line names them, no work of
 *  theirs is grouped. */
function groupsOf(filings: Filing[], pins: Pin[]) {
  const open = filings.filter((f) => !f.record), filed = filings.filter((f) => f.record);
  const on = new Set(open.flatMap((f) => f.people));
  const stays = filed.map((f) => { const pin = pinAt(pins, f.record!.at)!; return { filing: f.id, label: f.label, release: { version: pin.version, label: pin.label }, filed_on: f.record!.filedOn, words: `Stays on ${pin.label}, as filed` } satisfies ReleaseStay; });
  return { open, stays, out: new Set(filed.flatMap((f) => f.people).filter((p) => !on.has(p))) };
}

@Injectable()
export class ReleaseUpdates {
  constructor(@Inject(Runtime) private readonly r: Runtime, @Inject(Db) private readonly db: Db, @Inject(Audit) private readonly audit: Audit, @Inject(CasePrepare) private readonly prepare: CasePrepare) {}

  /** GET /runtime/cases/:id/release-update: the list, computed; nothing is written by it. */
  async view(actor: Actor, caseId: string): Promise<ReleaseUpdate & { last_move: LastMove | null }> {
    const c = await this.r.reach(actor, UUID.test(caseId) ? caseId : "00000000-0000-0000-0000-000000000000", "officer");
    const v = await this.compute(actor, c);
    delete v.open_ids; // the move's own read (below), never sent
    return v;
  }

  private async state(c: Reached): Promise<CaseState> { const { answers, rows, groups } = await this.r.state(c); return { people: this.r.peopleOf(c), answers, rows, groups }; }
  private async combination(c: Reached) { return (await this.db.combination.findUnique({ where: { id: c.combinationId }, select: { combinationKey: true, label: true } }))!; }

  /** The case's filings as the prepare view stores them, each named by its owner, and whether its review counts now.
   *  Break m3 (round 1): read only (CasePrepare.peek); when Prepare has not stored the case's filings as derived now, the
   *  stored rows are read as they are, and a review counts when the representative of record made the newest one. */
  private async filings(actor: Actor, c: Reached): Promise<{ filings: Filing[]; reviewed: Set<string> }> {
    const v = await this.prepare.peek(actor, c) as { filings: { id: string; owner?: { label: string }; applicants: { subject: string; label: string }[] }[]; readiness: { filing: string; reviewed: unknown }[] } | null;
    // QA-1241: which of them are recorded as submitted, read from the records themselves (one read, either way).
    const records = async (ids: string[]) => new Map((ids.length ? await this.db.filingRecord.findMany({ where: { filingId: { in: ids } }, select: { filingId: true, recordedAt: true, submittedOn: true } }) : []).map((x) => [x.filingId, { at: x.recordedAt, filedOn: x.submittedOn.toISOString().slice(0, 10) }]));   // utc-day: submitted_on is a @db.Date column, it arrives as UTC midnight; its ISO date is the stored filing day
    const rec = v ? await records(v.filings.map((f) => f.id)) : null;
    if (v) return { filings: v.filings.map((f) => ({ id: f.id, label: `${f.owner?.label ?? f.applicants[0]?.label ?? "The"}'s filing`, people: f.applicants.map((a) => a.subject), record: rec!.get(f.id) ?? null })),
      reviewed: new Set(v.readiness.filter((x) => x.reviewed).map((x) => x.filing)) };
    const rows = await this.db.filing.findMany({ where: { caseId: c.id, stage: { state: "CURRENT" }, active: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], include: { applicants: true, reviews: { orderBy: [{ reviewedAt: "desc" }, { id: "asc" }], take: 1 } } });
    const rep = (await this.db.caseTeamMember.findFirst({ where: { caseId: c.id, role: "LEAD_REPRESENTATIVE", endedAt: null }, select: { userId: true } }))?.userId ?? null;
    const label = new Map(c.participants.map((p) => [p.subjectId, p.subject.label])), recOf = await records(rows.map((f) => f.id));
    return { filings: rows.map((f) => ({ id: f.id, label: `${label.get(f.subjectId) ?? "The"}'s filing`, people: f.applicants.map((a) => a.subjectId), record: recOf.get(f.id) ?? null })),
      reviewed: new Set(rows.filter((f) => f.reviews[0] && f.reviews[0].reviewedBy === rep).map((f) => f.id)) };
  }

  /** Each piece of work done on the case: the newest copy of each form for each person (a draft, or finished when read
   *  back validated or locked), each signed scan, each form entered in the portal, each document uploaded. `before`:
   *  only work made before that moment (the last move). */
  private async work(c: Reached, people: Map<string, string>, before?: Date, onRelease?: (releaseId: string) => boolean): Promise<Work[]> {
    const at = before ? { lt: before } : undefined;
    const copies = await this.db.formInstance.findMany({ where: { caseId: c.id, status: "GENERATED", configReleaseId: { in: c.pins.map((p) => p.configReleaseId) } }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], select: { id: true, formNumber: true, subjectId: true, lockedAt: true, configReleaseId: true, createdAt: true } });
    const validated = new Set((await this.db.validatedCopy.findMany({ where: { copy: { caseId: c.id } }, select: { formInstanceId: true } })).map((v) => v.formInstanceId));
    const seen = new Set<string>(), out: Work[] = [];
    for (const x of copies) {
      const k = `${x.formNumber}|${x.subjectId}`;
      if (seen.has(k)) continue; seen.add(k);
      if ((before && x.createdAt >= before) || (onRelease && !onRelease(x.configReleaseId))) continue;
      const finished = !!x.lockedAt || validated.has(x.id);
      out.push({ id: x.id, kind: "copy", form: x.formNumber, subject: x.subjectId, finished, release: x.configReleaseId, label: `${x.formNumber} ${x.lockedAt ? "filed copy" : validated.has(x.id) ? "validated copy" : "draft copy"}` });
    }
    const items = new Map((await this.db.filingItem.findMany({ where: { caseId: c.id, kind: "form", filing: { stage: { state: "CURRENT" } } }, select: { id: true, itemKey: true, subjectId: true } })).map((i) => [i.id, i]));
    const scans = await this.db.signedScan.findMany({ where: { caseId: c.id, ...(at ? { uploadedAt: at } : {}) }, orderBy: [{ uploadedAt: "desc" }, { id: "asc" }], select: { id: true, itemId: true } });
    const scanned = new Set<string>();
    for (const s of scans) { const i = items.get(s.itemId); if (!i || scanned.has(i.id)) continue; scanned.add(i.id); out.push({ id: s.id, kind: "signed_scan", form: i.itemKey, subject: i.subjectId, finished: true, label: `${i.itemKey} signed scan` }); }
    const entered = await this.db.enteredSection.findMany({ where: { caseId: c.id, supersededAt: null, ...(at ? { enteredAt: at } : {}) }, select: { itemId: true } });
    for (const id of new Set(entered.map((e) => e.itemId))) { const i = items.get(id); if (i) out.push({ id, kind: "entered", form: i.itemKey, subject: i.subjectId, finished: true, label: `${i.itemKey} entered in the portal` }); }
    const docs = await this.db.caseDocument.findMany({ where: { subjectId: { in: [...people.keys()] }, current: true, ...(at ? { uploadedAt: at } : {}) }, select: { id: true, subjectId: true, documentType: true, fileName: true } });
    for (const d of docs) out.push({ id: d.id, kind: "upload", document: d.documentType, subject: d.subjectId, finished: true, label: `${d.documentType.replace(/_/g, " ")} upload` });
    return out;
  }

  /** `open_ids`: the stage's open filings as the database holds them at this read (the move checks them again under the
   *  case's row lock); never sent. */
  private async compute(actor: Actor, c: Reached): Promise<ReleaseUpdate & { last_move: LastMove | null; open_ids?: string[] }> {
    const pins = pinReleases(c), cur = pins[0];
    const combo = await this.combination(c);
    const base = { case_id: c.id, combination: combo.label, current: { version: cur.version, label: cur.label, revision: cur.revision, pinned_at: cur.pinnedAt.toISOString() }, fees: FEES,
      can_move: (actor.duties as readonly string[]).includes("case"), reason_default: RELEASE_MOVE_REASON };
    const target = await targetRelease(this.db, c);
    const st = await this.state(c), today = new Date(), diffOf = diffCache();
    const names = new Map(st.people.filter((p) => p.role !== "case").map((p) => [p.subjectId, p.label]));
    // Review m8 (round 1): the case's filings are read once per request, for the list and for the last move.
    const known = target || cur.revision > 1 ? await this.filings(actor, c) : { filings: [], reviewed: new Set<string>() };
    const last = cur.revision > 1 ? await this.lastMove(c, st, names, diffOf, known.filings) : null;
    // QA-1241 (P-1021): only the filings not yet submitted move; the list below is about them alone (QA-1242).
    const { open, stays, out } = groupsOf(known.filings, pins);
    if (!target) return { ...base, target: null, changes: { forms: [], documents: [], questions: [], eligibility: [] }, effects: emptyEffects(), touched: [], refused: null, moves: [], stays, last_move: last };
    const diff = diffOf(cur.id, cur.snapshot, target.id, target.snapshot);
    const all = caseInputs(cur.snapshot, target.snapshot, combo.combinationKey, st, today, true), inputs = withoutPeople(all, out);
    const { reviewed } = known;
    const labels = { to: target.label };
    const touched = touchedFilings(diff, inputs, open, labels);
    const work = (await this.work(c, names)).filter((w) => !out.has(w.subject));
    const effects = effectsOf(diff, inputs, work, open.map((f) => ({ filing: f.id, label: f.label, counts: reviewed.has(f.id) })), touched, labels);
    // The answers' type check is unchanged: the case keeps one set of answers, read on the release it is on.
    const { why: refused, open: open_ids } = await this.refusal(c, st, diff, target.snapshot, cur.label, names, askedOf(all));
    return { ...base, target: { version: target.version, label: target.label, released_at: target.releasedAt.toISOString(), demo: target.demo },
      changes: whatChanges(diff, inputs), effects, touched: open.filter((f) => (touched.get(f.id) ?? []).length).map((f) => ({ filing: f.id, label: f.label, words: touched.get(f.id)! })), refused,
      moves: open.map((f) => ({ filing: f.id, label: f.label })), stays, last_move: last, open_ids };
  }

  /** After a move, what it did to the work made before it that still waits (a copy filled again on the new release
   *  leaves "to fill again"), so Prepare can show the groups. */
  private async lastMove(c: Reached, st: CaseState, names: Map<string, string>, diffOf: ReturnType<typeof diffCache>, filings: Filing[]): Promise<LastMove> {
    const pins = pinReleases(c), [cur, prev] = pins;
    const combo = await this.combination(c);
    const diff = diffOf(prev.id, prev.snapshot, cur.id, cur.snapshot);
    // QA-1241 (P-1021): a filing recorded as submitted before this move stayed on its release: the move did nothing to
    // it, so none of its work or its review is listed. One recorded after the move was moved by it, as any open one.
    const moved = filings.filter((f) => !f.record || pinAt(pins, f.record.at)!.revision >= cur.revision), on = new Set(moved.flatMap((f) => f.people));
    const out = new Set(filings.filter((f) => !moved.includes(f)).flatMap((f) => f.people).filter((p) => !on.has(p)));
    const inputs = withoutPeople(caseInputs(prev.snapshot, cur.snapshot, combo.combinationKey, st, new Date(), false), out);
    const labels = { to: cur.label };
    const touched = touchedFilings(diff, inputs, moved, labels);
    const work = (await this.work(c, names, cur.pinnedAt, (rel) => rel !== cur.id)).filter((w) => !out.has(w.subject));
    const reviews = await this.db.filingReview.findMany({ where: { filingId: { in: moved.map((f) => f.id) }, reviewedAt: { lt: cur.pinnedAt } }, orderBy: [{ reviewedAt: "desc" }], select: { filingId: true } });
    const had = new Set(reviews.map((r) => r.filingId));
    const effects = effectsOf(diff, inputs, work, moved.map((f) => ({ filing: f.id, label: f.label, counts: had.has(f.id) })), touched, labels);
    return { from: { version: prev.version, label: prev.label, revision: prev.revision }, to: { version: cur.version, label: cur.label, revision: cur.revision }, at: cur.pinnedAt.toISOString(), reason: cur.reason, effects };
  }

  /** BR-7: why the move is refused now (`why` null: it may go ahead), read from the database as it is, and the stage's
   *  open filings (QA-1241: the ones a move takes along; a recorded one never refuses while another is open). */
  private async refusal(c: Reached | { id: string }, st: CaseState, diff: ReleaseDiff, to: Snapshot, currentLabel: string, names: Map<string, string>, asked: Set<string>, tx: Pick<Db, "formInstance" | "filing"> = this.db) {
    // AS-2a, break B2 on 6f71259ea: no case moves onto an assessment-only release (P-650 (2)), as none opens on one.
    // C6.17 (challenge B1): the current stage's filings only; a record of an ended stage never counts.
    const rows = await tx.filing.findMany({ where: { caseId: c.id, stage: { state: "CURRENT" } }, select: { id: true, subjectId: true, active: true, record: { select: { id: true } } } });
    const owners = rows.filter((f) => f.record), open = rows.filter((f) => !f.record && f.active).map((f) => f.id);
    // AS-2a, break B2 on 6f71259ea: no case moves onto an assessment-only release (P-650 (2)), as none opens on one.
    const assessmentOnly = assessmentOnlyRelease(to) ? `Can't move: ${ASSESSMENT_ONLY_CASE_WORDS} This case stays on ${currentLabel}. Nothing was changed.` : null;
    if (assessmentOnly) return { open, why: moveRefusal({ assessmentOnly, recorded: [], open: open.length, running: [], mismatches: [], current: currentLabel }) };
    const running = await tx.formInstance.findMany({ where: { caseId: c.id, status: { in: ["QUEUED", "RUNNING"] } }, select: { formNumber: true, subjectId: true } });
    const today = new Date();
    const mismatches = st.answers.filter((a) => diff.types.has(a.field) && asked.has(`${a.subjectId}|${a.field}`) && checkValue(to, a.field, a.value, today).length > 0)
      .map((a) => ({ label: diff.types.get(a.field)!.label, person: names.get(a.subjectId) ?? "The application", expects: typeWords(diff.types.get(a.field)!.after) }))
      .sort((p, q) => Number(p.person === "The application") - Number(q.person === "The application")); // the people's answers are named first
    return { open, why: moveRefusal({ recorded: owners.map((o) => names.get(o.subjectId) ?? "A person"), open: open.length, running: running.map((x) => ({ form: x.formNumber, person: names.get(x.subjectId) ?? "a person" })), mismatches, current: currentLabel }) };
  }

  /** POST /runtime/cases/:id/release-update {target_version, from_revision, reason}: one new pin revision on the newest
   *  release, all or nothing. Checked under the case's row lock (Fill and Record submission take it too): the revision
   *  and release read, the open filings read, a copy being filled, an answer that no longer fits its type.
   *  QA-1241 (P-1021): the pin is the case's; a filing recorded as submitted is not written to and keeps reading the pin
   *  in force when it was recorded (engine `pinAt`), so only the open filings move. The body names no filing. */
  async move(actor: Actor, caseId: string, body: unknown): Promise<ReleaseMoved> {
    const c = await this.r.reach(actor, UUID.test(caseId) ? caseId : "00000000-0000-0000-0000-000000000000", "officer");
    const parsed = ReleaseMove.safeParse(body ?? {});
    if (!parsed.success) throw new HttpException(problemFromZod(parsed.error), HttpStatus.BAD_REQUEST);
    const b = parsed.data;
    const before = await this.compute(actor, c);
    // Review F1 (round 1): the revision read is checked first, so a panel read before someone else moved the case is told
    // to read the list again, never "newest" over a stale list.
    if (b.from_revision !== before.current.revision) stale();
    if (!before.target) problem(409, "Not possible now", `This case is on the newest release of ${before.combination} (${before.current.label}): there is nothing to move to. Nothing was changed.`, { code: "newest" });
    if (b.target_version !== before.target!.version) stale();
    if (before.refused) problem(409, "Not possible now", before.refused.reason, { code: before.refused.code, item: before.refused.item ?? null });
    const target = (await targetRelease(this.db, c))!;
    const st = await this.state(c), names = new Map(st.people.filter((p) => p.role !== "case").map((p) => [p.subjectId, p.label]));
    const pin = c.pins[0];
    const diff = diffCache()(pin.configReleaseId, this.r.releaseSnapshotOf(c), target.id, target.snapshot);
    const combo = await this.combination(c), asked = askedOf(caseInputs(this.r.releaseSnapshotOf(c), target.snapshot, combo.combinationKey, st, new Date(), true));
    const counts = Object.fromEntries(EFFECT_KEYS.map((k) => [k, before.effects[k].length])) as ReleaseMoved["counts"];
    let takenOver: { form: string; person: string }[] = [];
    const made = await busyWords(() => this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM runtime_case WHERE id = ${c.id}::uuid FOR UPDATE`;
      const newest = await newestPin(tx, c.id, c.combinationId); // C6.17 (BR-9): the current stage's chain
      const latest = await tx.configRelease.findFirst({ where: { combinationId: c.combinationId }, orderBy: { version: "desc" }, select: { id: true, version: true } });
      if (newest?.revision !== b.from_revision || latest?.id !== target.id) return "stale" as const;
      // The answers read again under the lock (a change made since the list was read is judged as it is now).
      const now = { ...st, answers: (await this.r.state(c)).answers };
      const { why, open } = await this.refusal(c, now, diff, target.snapshot, before.current.label, names, asked, tx);
      if (why) return why;
      // QA-1241: a filing recorded (or made) since the list was read changes what would move: read the list again. Record
      // submission takes this row lock too, so a filing is never recorded on one release while the case moves to another.
      if (!sameIds(open, before.open_ids ?? [])) return "stale" as const;
      const row = await tx.packWorkPin.create({ data: { workspaceId: c.workspaceId, caseId: c.id, combinationId: c.combinationId, partyId: pin.partyId, packVersionId: target.packVersionId ?? null, configReleaseId: target.id, contentHash: target.sha256, revision: b.from_revision + 1, actorId: actor.id, reason: b.reason } });
      // C7.8 (breaker B1 on #1248, F3: the release's rule stays the one truth): a form the case officer added that the new
      // release holds itself is replaced by the release's line. Its addition is marked removed in this same transaction,
      // with the reason naming the release, so the record is kept and nothing reads two lines for one form.
      const held = releaseForms(target.snapshot as never);
      // C6.17 (review of #1262 M4): the current stage's added forms only (Runtime.reach reads no other); an ended stage's are history.
      // QA-1241 (P-1021): only on the filings that move (read under this lock); a submitted filing's added form stays.
      const over = additionsTakenOver(c.formAdditions ?? [], held, open);
      if (over.length) await tx.filingFormAddition.updateMany({ where: { id: { in: over.map((a) => a.id) }, removedAt: null, filingId: { in: open }, filing: { stageId: c.stage.id } }, data: { removedAt: new Date(), removedBy: actor.id, removedReason: `Part of ${target.label}: the release's own line replaces the form added by the case officer.` } });
      takenOver = over.map((a) => ({ form: a.formKey, person: names.get(a.subjectId) ?? "" }));
      // Break m8 (round 1): the audit line is written in the move's own transaction: no move without its line.
      await new Audit(tx as never).log(c.workspaceId, actor.id, "moved_release", "case", c.id,
        `${actor.name} moved case ${short(c.id)} from ${before.current.label} (pin revision ${before.current.revision}) to ${target.label} (pin revision ${row.revision}) of ${before.combination}${groupWords(before.moves, before.stays)}; reason given`.slice(0, 600),
        { case: c.id, from: { version: before.current.version, revision: before.current.revision }, to: { version: target.version, revision: row.revision }, counts,
          moved: before.moves.map((f) => f.filing), stayed: before.stays.map((f) => ({ filing: f.filing, version: f.release.version })) }, c.combinationId);
      return row;
    }, { timeout: 15_000, maxWait: 10_000 }));
    if (made === "stale") return stale();
    if ("code" in made) return problem(409, "Not possible now", made.reason, { code: made.code, item: made.item ?? null });
    const pinRow = made;
    const moved = before.moves.length, stayed = before.stays.length;
    return { case_id: c.id, revision: pinRow.revision, version: target.version, label: target.label, from: { version: before.current.version, label: before.current.label, revision: before.current.revision }, counts, moved, stayed, words: `${movedWords(target.label, counts, { moved, stayed })}${takenOver.length ? ` ${takenOver.map((x) => `${x.form}, added for ${x.person}, is now ${target.label}'s own form.`).join(" ")}` : ""}`,
      added_forms_replaced: takenOver };
  }
}

/** The answers the new release asks of each person ("subject|fact"): only these can refuse a move by their type. */
const askedOf = (x: { answered: { subject: string; fact: string }[] }) => new Set(x.answered.map((a) => `${a.subject}|${a.fact}`));

type LastMove = ReleaseLastMove;

/** The toast after the move (concept §4): what it did, counted, never "re-filled". */
export function movedWords(label: string, n: ReleaseMoved["counts"], filings?: { moved: number; stayed: number }): string {
  const part = (k: number, one: string, many: string) => (k ? `${k} ${k === 1 ? one : many}` : null);
  const parts = [part(n.fill_again, "form to fill again (press Fill)", "forms to fill again (press Fill)"), part(n.filed_another_way, "item filed another way now", "items filed another way now"),
    part(n.no_longer_required, "item no longer required", "items no longer required"), part(n.withdrawn, "review withdrawn", "reviews withdrawn"),
    n.kept_out_of_date ? `${n.kept_out_of_date} finished item${n.kept_out_of_date === 1 ? "" : "s"} marked out of date, not changed` : "nothing finished was changed"].filter(Boolean);
  // QA-1241: with a filing recorded as submitted on the case, the toast counts the filings that moved and those that stayed.
  const some = filings?.stayed ? ` ${filings.moved} filing${filings.moved === 1 ? "" : "s"} moved; ${filings.stayed} submitted filing${filings.stayed === 1 ? " stays" : "s stay"} on the release ${filings.stayed === 1 ? "it was" : "they were"} filed on.` : "";
  return `Moved to ${label}.${some} ${parts.join("; ")}.`;
}

/** QA-1241: the audit line's words for the two groups, each filing named (said only when a submitted filing stayed). */
const groupWords = (moved: { label: string }[], stayed: ReleaseStay[]) => (stayed.length
  ? `: moved ${moved.map((f) => f.label).join(", ")}; kept as filed ${stayed.map((f) => `${f.label} (${f.release.label})`).join(", ")}` : "");

@CaseRead()
@Controller("api/runtime")
export class ReleaseUpdatesController {
  constructor(@Inject(ReleaseUpdates) private readonly x: ReleaseUpdates) {}
  @Get("cases/:id/release-update") view(@Headers("x-actor") a: H, @Param("id") id: string) { return this.x.view(actorOf(a), id); }
  @Post("cases/:id/release-update") @HttpCode(HttpStatus.OK) move(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.x.move(actorOf(a), id, b); }
}
