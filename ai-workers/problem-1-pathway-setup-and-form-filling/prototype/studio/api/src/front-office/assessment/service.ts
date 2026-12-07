// FO-15b (R1.106 AS-1 on the lead; P-577, P-584 (7); contract v0.1 §3.2 "the front office stores the result on the lead
// with rules_version and carries it on prospect.won"): a lead's or prospect's assessment through EligibilityPort, on
// FO-15a's tables (front-office-assessment.prisma). The rules run in the configurator through its door; the front office
// never imports the engine (P-584 (7)): the port is injected (ELIGIBILITY_PORT; features/front-office-assessment.ts binds
// the configurator's adapter to the server's workspace, tests bind the fake).
//   * Facts (AG-3-2, AG-3-3): the person's own answers, one per role and key; a read names what the release asks
//     (requiredFacts) beside what is stored; a missing one is a gap, never a zero. An edit writes back to the same rows.
//   * A run (AG-3-1, AG-3-25, AG-3-28): one frozen row per release, all in one transaction, stamped with the release, its
//     content hash, the disclaimer and locale, the actor and run type. A program already run for this person is a RERUN
//     and needs a reason (400 otherwise). An override (AG-3-33, BR-12) sits beside a run with a required reason and is
//     never carried to a later run; a review (AG-3-34) is a reviewer, a time and a note.
//   * Reads (AG-3-40): history is paginated, newest first; "current" is the newest run per program; "out of date" is
//     worked out on read when the door lists a newer release of the program (AG-3-29's flag, no queue).
//   * Merge (the tech lead's answer 2 on FO-15a): reads follow the merge chain: every run of the person and of each record
//     merged into them; a fact from a merged-away record only for a role and key the asked person lacks. Writes go to the
//     asked person.
//   * A prospect named on a run must be this person's (its subject or primary contact, in the chain) and the firm's, else
//     404 (the tech lead's answer 3 on FO-15a).
//   * Who: a person is seen as the leads code sees one (sales/common.ts visibilityOf, sees): all, else one of the chain's
//     leads is visible to the reader or a prospect they own names the person; another firm's, an unseen or a malformed id
//     is the one 404. Keys: view, run (facts and runs), override, review (the platform catalogue's agent/assessment:*).
//   * Never public, never a gate: no public route reads this file; Engage, booking, retainer and signing ignore it.
//   * Audit: one line per change in its transaction, ids, keys and outcomes only: never a fact's value (PF-23).
import { HttpException, Injectable } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { AuditPort } from "../../../../ports/audit.ts";
import { EligibilityOutcome, EligibilityRefused, EligibilityResult, type AssessableRelease, type EligibilityPerson, type EligibilityPort, type RequiredFact } from "../../../../ports/eligibility.port.ts";
import { auditEvent } from "../../platform/audit/audit-event.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { problem, type StaffContext } from "../../platform/identity/keys.ts";
import { notFound, sees, visibilityOf, UUID, type Tx } from "../sales/common.ts";
import { badgeOf, currentRuns, type Badge, type BadgeRun } from "./badge.ts";

export const ELIGIBILITY_PORT = "FO_ELIGIBILITY_PORT";
/** The disclaimer's locale: English (en-CA) first (BR-17's other locales wait on their wording). */
export const DISCLAIMER_LOCALE = "en-CA";
/** The most programs `prospect.won` carries (ports/events/sales.ts WonAssessment's limit). */
export const WON_RESULTS_MAX = 100;
export const FACT_KEY = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/;
const HEX64 = /^[0-9a-f]{64}$/;

type Db = PrismaClient;
type Role = "PRINCIPAL" | "SPOUSE";
const toPort = (r: Role) => (r === "PRINCIPAL" ? "principal" : "spouse") as "principal" | "spouse";
const fromPort = (r: string): Role => (r === "spouse" ? "SPOUSE" : "PRINCIPAL");
const bad = (detail: string, field: string): never => problem(400, "Check the details", detail, { code: "INVALID", fields: { [field]: detail } });
const present = (v: unknown) => v !== undefined && v !== null && v !== "";
/** QA-906 (Lead 43's ruling on #5556): why an answer is not the kind its fact takes, in words (null: it is). */
export function wrongKind(f: Pick<RequiredFact, "wording" | "value_type" | "allowed_values" | "whole" | "min" | "max">, v: unknown): string | null {
  const what = f.wording.length > 200 ? `${f.wording.slice(0, 199)}…` : f.wording;
  if (f.value_type === "yes_no") return typeof v === "boolean" ? null : `${what}: answer yes or no.`;
  if (f.value_type === "single_choice" && f.allowed_values?.length) return typeof v === "string" && f.allowed_values.includes(v) ? null : `${what}: choose one of the answers listed.`;
  if (f.value_type !== "number") return null;
  const range = f.min !== undefined && f.max !== undefined ? ` from ${f.min} to ${f.max}` : f.min !== undefined ? ` of ${f.min} or more` : f.max !== undefined ? ` of ${f.max} or less` : "";
  const ok = typeof v === "number" && Number.isFinite(v) && (!f.whole || Number.isInteger(v)) && (f.min === undefined || v >= f.min) && (f.max === undefined || v <= f.max);
  return ok ? null : `${what}: enter ${f.whole ? "a whole number" : "a number"}${range}.`;
}
/** Words a person typed, as the database keeps them (FO-15a's checks; breaker N1): no NUL or other control character but a
 *  line break or tab, and for a reason at least one visible character (not only spaces, format or invisible marks). */
const MARKS = new Set([0x34f, 0x115f, 0x1160, 0x17b4, 0x17b5, 0x180b, 0x180c, 0x180d, 0x180e, 0x2800, 0x3164, 0xffa0]);
const invisible = (ch: string) => { const c = ch.codePointAt(0)!; return /[\s\p{Cc}\p{Cf}\p{Z}]/u.test(ch) || MARKS.has(c) || (c >= 0xfe00 && c <= 0xfe0f); };
const control = (ch: string) => { const c = ch.codePointAt(0)!; return (c <= 0x1f && c !== 0x09 && c !== 0x0a && c !== 0x0d) || (c >= 0x7f && c <= 0x9f); };
function words(v: unknown, field: string, max: number, required: boolean): string | null {
  const t = typeof v === "string" ? v.trim() : "";
  if (!t || [...t].every(invisible)) return required ? bad(`Give the ${field === "reason" ? "reason" : field}: at least one visible character.`, field) : null;
  if ([...t].some(control)) bad(`The ${field} holds a control character; type it again as plain text.`, field);
  if ([...t].length > max) bad(`The ${field} is at most ${max.toLocaleString("en-CA")} characters.`, field);
  return t;
}

/** The stored result: the port's, with the program it was run for (FO-15a's "result (json, frozen)"). */
type Program = { combination_id: string; name: string; version: number };
type Stored = EligibilityResult & { program: Program };
type Row = Prisma.FoAssessmentGetPayload<{ include: { overrides: true; reviews: true } }>;

export type FactsBody = { facts: { role: "principal" | "spouse"; key: string; value: unknown }[] };
export type RunBody = { release_ids: string[]; reason?: string | null; prospect_id?: string | null };
export type OverrideBody = { consultant_label: string; reason: string; note?: string | null };
export type ReviewBody = { note?: string | null };

/** The person ids a read covers: the asked one first, then every record merged into it, down the chain. */
export async function chainOf(db: Db | Tx, firmId: string, personId: string): Promise<string[]> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    WITH RECURSIVE gone AS (SELECT id, 1 AS depth FROM fo_person WHERE firm_id = ${firmId}::uuid AND merged_into_id = ${personId}::uuid
      UNION SELECT p.id, g.depth + 1 FROM fo_person p JOIN gone g ON p.merged_into_id = g.id WHERE p.firm_id = ${firmId}::uuid AND g.depth < 50)
    SELECT id::text AS id FROM gone ORDER BY depth, id`;
  return [personId, ...rows.map((r) => r.id).filter((id) => id !== personId)];
}

/** One run as the screens and the case side read it (no fact values: the facts are read on their own route). */
function view(r: Row, newest: Map<string, AssessableRelease> | null) {
  const erased = (r.result as { erased?: unknown })?.erased === true;
  const s = erased ? null : (r.result as unknown as Stored);
  const now = s ? newest?.get(s.program.combination_id) : undefined;
  const overrides = [...r.overrides].sort((a, b) => b.at.getTime() - a.at.getTime() || b.id.localeCompare(a.id))
    .map((o) => ({ id: o.id, program: o.program, from_outcome: o.fromOutcome, label: o.consultantLabel, reason: o.reason, note: o.note, by: o.by, at: o.at.toISOString() }));
  return {
    id: r.id, person_id: r.personId, prospect_id: r.prospectId, erased,
    program: s?.program ?? null, rules_version: { release_id: r.releaseId, content_hash: r.contentHash },
    outcome: s?.outcome ?? null, outcome_shown: (overrides[0]?.label as EligibilityOutcome | undefined) ?? s?.outcome ?? null,
    reasons: s?.reasons ?? [], missing_facts: s?.missing_facts ?? [], rules: s?.rules ?? [], scores: s?.scores ?? [],
    disclaimer: { text: r.disclaimerText, locale: r.disclaimerLocale }, run_type: r.runType, reason: r.reason, created_by: r.createdBy, created_at: r.createdAt.toISOString(),
    overrides, reviews: [...r.reviews].sort((a, b) => b.at.getTime() - a.at.getTime()).map((v) => ({ id: v.id, reviewer: v.reviewer, note: v.note, at: v.at.toISOString() })),
    // null: not known (no door answer, or an erased run); true when the door lists a newer release of the program.
    out_of_date: s && newest ? (now ? now.release_id !== r.releaseId && now.version > s.program.version : false) : null,
  };
}
const badgeRuns = (rows: Row[]): BadgeRun[] => rows.filter((r) => (r.result as { erased?: unknown })?.erased !== true).map((r) => {
  const s = r.result as unknown as Stored, o = [...r.overrides].sort((a, b) => b.at.getTime() - a.at.getTime() || b.id.localeCompare(a.id))[0];
  return { program: s.program.combination_id, createdAt: r.createdAt, outcome: s.outcome, override: (o?.consultantLabel as EligibilityOutcome | undefined) ?? null, missing: s.missing_facts };
});

/** FO-15s (BR-9, challenge B1; breaker M2): the badge word of many people in one read (the board and the List, never a
 *  request per card): each person with every record merged into them (as `chainOf`); per person and program only the
 *  newest live run, with its newest override's label and its missing fact keys (DISTINCT ON, so no cap drops a person
 *  and no full result is loaded); then `badgeOf` per person, the same rule as `GET badge`. The caller has already decided
 *  who may see the people; this adds only the word (AG-3-36: no number, no next action). */
export async function badgesOf(db: Db | Tx, firmId: string, personIds: string[]): Promise<Map<string, Badge["badge"]>> {
  const out = new Map<string, Badge["badge"]>(personIds.map((id) => [id, "NOT_ASSESSED"]));
  if (!personIds.length) return out;
  const rows = await db.$queryRaw<{ root: string; program: string; created_at: Date; outcome: EligibilityOutcome; override: EligibilityOutcome | null; missing: { role: string; key: string }[] | null }[]>`
    WITH RECURSIVE gone AS (SELECT id, merged_into_id AS root, 1 AS depth FROM fo_person WHERE firm_id = ${firmId}::uuid AND merged_into_id = ANY(${personIds}::uuid[])
      UNION SELECT p.id, g.root, g.depth + 1 FROM fo_person p JOIN gone g ON p.merged_into_id = g.id WHERE p.firm_id = ${firmId}::uuid AND g.depth < 50),
    who AS (SELECT x::uuid AS id, x::uuid AS root FROM unnest(${personIds}::text[]) AS x UNION SELECT id, root FROM gone)
    SELECT DISTINCT ON (w.root, a.result->'program'->>'combination_id') w.root::text AS root, a.result->'program'->>'combination_id' AS program, a.created_at,
      a.result->>'outcome' AS outcome, a.result->'missing_facts' AS missing,
      (SELECT o.consultant_label FROM fo_assessment_override o WHERE o.firm_id = a.firm_id AND o.assessment_id = a.id ORDER BY o.at DESC, o.id DESC LIMIT 1) AS override
    FROM fo_assessment a JOIN who w ON w.id = a.person_id
    WHERE a.firm_id = ${firmId}::uuid AND coalesce(a.result->>'erased', '') <> 'true'
    ORDER BY w.root, a.result->'program'->>'combination_id', a.created_at DESC, a.id DESC`;
  const by = new Map<string, BadgeRun[]>();
  for (const r of rows) { const list = by.get(r.root) ?? []; if (!list.length) by.set(r.root, list); list.push({ program: r.program, createdAt: r.created_at, outcome: r.outcome, override: r.override, missing: r.missing ?? [] }); }
  for (const [id, rs] of by) out.set(id, badgeOf(rs).badge);
  return out;
}

/** `prospect.won`'s assessment part (contract §2.6; CS-106c's `lead_assessment`): the current run of each program of the
 *  person (and their merged records), with its scores and overrides, frozen as it stands at the win; null when none. */
export async function wonAssessmentOf(tx: Tx, firmId: string, personId: string, prospectId: string) {
  const ids = await chainOf(tx, firmId, personId);
  const rows = await tx.foAssessment.findMany({ where: firmScope(firmId, { personId: { in: ids } }), include: { overrides: true, reviews: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 500 });
  const live = rows.filter((r) => (r.result as { erased?: unknown })?.erased !== true).map((r) => ({ r, s: r.result as unknown as Stored, program: (r.result as unknown as Stored).program.combination_id, createdAt: r.createdAt }));
  const current = currentRuns(live).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.r.id.localeCompare(a.r.id));
  if (!current.length) return null;
  // At most WON_RESULTS_MAX programs, the newest first (breaker I3: the payload's own limit, so a win never fails on it).
  current.splice(WON_RESULTS_MAX);
  return {
    prospect_id: prospectId, frozen_at: new Date().toISOString(), rules_version: { release_id: current[0].r.releaseId, content_hash: current[0].r.contentHash },
    results: current.map(({ r, s }) => ({
      assessment_id: r.id, release_id: r.releaseId, content_hash: r.contentHash, combination_id: s.program.combination_id, name: s.program.name, version: s.program.version, released_at: null,
      outcome: s.outcome,
      // R1.106: the event's score lines keep their contract's four fields (ports/events/sales.ts WonScoreLine); the
      // screens' words, source and `complete` stay on the front office's run (the case side reads its release's grid).
      scores: s.scores.map((g) => ({ grid: g.grid, total: g.total, lines: g.lines.map((l) => ({ factor: l.factor, points: l.points, max: l.max, source_ref: l.source_ref })) })), missing_facts: s.missing_facts, assessed_at: r.createdAt.toISOString(), disclaimer: r.disclaimerText,
      overrides: [...r.overrides].sort((a, b) => b.at.getTime() - a.at.getTime()).map((o) => ({ label: o.consultantLabel, reason: o.reason, by: o.by, at: o.at.toISOString() })),
    })),
  };
}

export class Assessments {
  constructor(private readonly db: Db, private readonly port: EligibilityPort, private readonly audit: AuditPort<Tx> = auditEvent) {}

  /** The person, if the reader may see them; 404 otherwise. Returns the read chain too. */
  async person(ctx: StaffContext, personId: string): Promise<{ id: string; chain: string[] }> {
    if (typeof personId !== "string" || !UUID.test(personId)) return notFound("person");
    const p = await this.db.foPerson.findFirst({ where: firmScope(ctx.firmId, { id: personId.toLowerCase() }), select: { id: true } });
    if (!p) return notFound("person");
    const chain = await chainOf(this.db, ctx.firmId, p.id);
    const vis = await visibilityOf(this.db, ctx);
    if (vis.seesAll) return { id: p.id, chain };
    const active = new Set((await this.db.platformStaff.findMany({ where: firmScope(ctx.firmId, { status: "ACTIVE" as const }), select: { id: true } })).map((s) => s.id));
    const leads = await this.db.foLead.findMany({ where: firmScope(ctx.firmId, { personId: { in: chain } }), select: { ownerStaffId: true } });
    if (leads.some((l) => sees(vis, ctx, l.ownerStaffId && active.has(l.ownerStaffId) ? l.ownerStaffId : null))) return { id: p.id, chain };
    if (await this.db.foProspect.count({ where: firmScope(ctx.firmId, { ownerStaffId: ctx.staffId, OR: [{ subjectPersonId: { in: chain } }, { primaryContactPersonId: { in: chain } }] }) })) return { id: p.id, chain };
    return notFound("person");
  }

  /** The door's answer, its refusals in words: an unknown release 404, a release with no rules 409. */
  private async door<T>(f: () => Promise<T>): Promise<T> {
    try { return await f(); } catch (e) {
      if (e instanceof EligibilityRefused) return e.code === "RELEASE_NOT_FOUND"
        ? problem(404, "Not found", "No such release to assess against.", { code: "RELEASE_NOT_FOUND", release_id: e.releaseId })
        : problem(409, "Not possible now", "This release has no eligibility rules yet.", { code: "NO_RULES", release_id: e.releaseId });
      throw e;
    }
  }

  async assessable(ctx: StaffContext, personId: string) {
    await this.person(ctx, personId);
    return { releases: await this.door(() => this.port.listAssessable()) };
  }

  /** The stored answers over the chain: the asked person's own, else a merged-away record's for a role and key it lacks. */
  private async storedFacts(firmId: string, chain: string[]) {
    const rows = await this.db.foAssessmentFact.findMany({ where: firmScope(firmId, { personId: { in: chain } }), select: { personId: true, role: true, key: true, value: true, setAt: true } });
    const rank = (id: string) => chain.indexOf(id), by = new Map<string, (typeof rows)[number]>();
    for (const r of rows.sort((a, b) => rank(a.personId) - rank(b.personId))) if (!by.has(`${r.role}|${r.key}`)) by.set(`${r.role}|${r.key}`, r);
    return by;
  }

  async facts(ctx: StaffContext, personId: string, releaseId: string) {
    const p = await this.person(ctx, personId);
    if (typeof releaseId !== "string" || !releaseId.trim()) bad("Name the release to read its facts (?release=).", "release");
    const need = await this.door(() => this.port.requiredFacts(releaseId));
    const stored = await this.storedFacts(ctx.firmId, p.chain);
    const asked = need.facts.map((f) => {
      const s = stored.get(`${fromPort(f.role)}|${f.key}`);
      return { ...f, value: s ? s.value : null, answered: !!s && present(s.value), set_at: s?.setAt.toISOString() ?? null, from_merged_record: !!s && s.personId !== p.id };
    });
    return { person_id: p.id, release_id: need.release_id, facts: asked, missing: asked.filter((f) => !f.answered).map((f) => ({ role: f.role, key: f.key })) };
  }

  /** Upsert the answers (a null or empty value removes it); one audit line naming the keys, never the values. */
  async putFacts(ctx: StaffContext, personId: string, body: FactsBody) {
    const p = await this.person(ctx, personId);
    const seen = new Set<string>();
    for (const [i, f] of body.facts.entries()) {
      if (!FACT_KEY.test(f.key) || f.key.length > 120) bad("A fact key is an answer key (lower case, dotted), at most 120 characters.", `facts.${i}.key`);
      if (seen.has(`${f.role}|${f.key}`)) bad("Each fact once per role.", `facts.${i}.key`);
      seen.add(`${f.role}|${f.key}`);
      if (present(f.value) && Buffer.byteLength(JSON.stringify(f.value) ?? "", "utf8") > 20000) bad("A fact's value is at most 20,000 bytes.", `facts.${i}.value`);
      if (present(f.value) && /\\u0000/.test(JSON.stringify(f.value) ?? "")) bad("A fact's value holds a NUL character; type it again as plain text.", `facts.${i}.value`);
    }
    // QA-906: an answer to a fact a score grid types (`checked`) is checked against that kind of answer, in the programs
    // this person can be assessed for, so an answer the grid cannot read is refused at its field and never stored. A
    // fact typed only by the library takes any answer, as before (FO-15s breaker M3 keeps such an answer as stored).
    if (body.facts.some((f) => present(f.value))) {
      const kinds = new Map<string, RequiredFact>();
      for (const r of await this.door(() => this.port.listAssessable())) for (const f of (await this.door(() => this.port.requiredFacts(r.release_id))).facts) if (f.checked && !kinds.has(`${f.role}|${f.key}`)) kinds.set(`${f.role}|${f.key}`, f);
      for (const [i, f] of body.facts.entries()) {
        const k = kinds.get(`${f.role}|${f.key}`), why = k && present(f.value) ? wrongKind(k, f.value) : null;
        if (why) bad(why, `facts.${i}.value`);
      }
    }
    const by = `staff:${ctx.staffId}`, set = body.facts.filter((f) => present(f.value)), cleared = body.facts.filter((f) => !present(f.value));
    await this.db.$transaction(async (tx) => {
      for (const f of set) {
        const where = { firmId_personId_role_key: { firmId: ctx.firmId, personId: p.id, role: fromPort(f.role), key: f.key } };
        await tx.foAssessmentFact.upsert({ where, create: { firmId: ctx.firmId, personId: p.id, role: fromPort(f.role), key: f.key, value: f.value as Prisma.InputJsonValue, setBy: by }, update: { value: f.value as Prisma.InputJsonValue, setBy: by } });
      }
      // Review I2: a cleared answer is cleared over the chain too, so a merged-away record's answer does not come back.
      const gone = cleared.length ? await tx.foAssessmentFact.deleteMany({ where: firmScope(ctx.firmId, { personId: { in: p.chain }, OR: cleared.map((f) => ({ role: fromPort(f.role), key: f.key })) }) }) : { count: 0 };
      await this.audit.record(tx, { firmId: ctx.firmId, actor: by, action: "assessment.facts_set", entity: "fo_assessment_fact", entityKey: p.id,
        summary: `Assessment answers changed: ${set.length} set, ${gone.count} removed`, detail: { personId: p.id, set: set.length, removed: gone.count },
        before: null, after: { keysSet: set.map((f) => `${f.role}:${f.key}`).slice(0, 100), keysRemoved: cleared.map((f) => `${f.role}:${f.key}`).slice(0, 100) } });
    });
    return this.allFacts(ctx.firmId, p);
  }
  private async allFacts(firmId: string, p: { id: string; chain: string[] }) {
    const stored = await this.storedFacts(firmId, p.chain);
    return { person_id: p.id, facts: [...stored.values()].map((s) => ({ role: toPort(s.role), key: s.key, value: s.value, set_at: s.setAt.toISOString(), from_merged_record: s.personId !== p.id })) };
  }

  /** Runs each release once, stores every result frozen in one transaction (201). */
  async run(ctx: StaffContext, personId: string, body: RunBody) {
    const p = await this.person(ctx, personId);
    const ids = [...new Set(body.release_ids)];
    if (ids.length !== body.release_ids.length) bad("Each release once.", "release_ids");
    let prospectId: string | null = null;
    if (body.prospect_id !== undefined && body.prospect_id !== null) {
      const pr = UUID.test(body.prospect_id) ? await this.db.foProspect.findFirst({ where: firmScope(ctx.firmId, { id: body.prospect_id.toLowerCase(), OR: [{ subjectPersonId: { in: p.chain } }, { primaryContactPersonId: { in: p.chain } }] }), select: { id: true } }) : null;
      if (!pr) return notFound("prospect for this person");
      prospectId = pr.id;
    }
    const reason = words(body.reason, "reason", 2000, false);
    const stored = await this.storedFacts(ctx.firmId, p.chain);
    const known = (role: Role) => Object.fromEntries([...stored.values()].filter((s) => s.role === role && present(s.value)).map((s) => [s.key, s.value]));
    const persons: EligibilityPerson[] = [{ role: "principal", known: known("PRINCIPAL") }];
    if (Object.keys(known("SPOUSE")).length) persons.push({ role: "spouse", known: known("SPOUSE") });
    const list = await this.door(() => this.port.listAssessable());
    const runs: { program: Program; result: EligibilityResult; rerun: boolean }[] = [];
    for (const id of ids) {
      const result = EligibilityResult.parse(await this.door(() => this.port.assess({ release_id: id, persons })));
      const rel = list.find((r) => r.release_id === result.rules_version.release_id);
      if (!rel) return problem(404, "Not found", "This release is not one a person can be assessed against.", { code: "RELEASE_NOT_FOUND", release_id: id });
      if (!UUID.test(result.rules_version.release_id) || !HEX64.test(result.rules_version.content_hash)) return problem(502, "Not saved", "The rules' answer did not name its release in full; nothing was saved.", { code: "RULES_VERSION_UNREADABLE" });
      const program = { combination_id: rel.combination_id, name: rel.name, version: rel.version };
      runs.push({ program, result, rerun: false });
    }
    const by = `staff:${ctx.staffId}`;
    const made = await this.db.$transaction(async (tx) => {
      // Breaker N2: "already run" is read under a per-person lock, inside the transaction, so two first runs at once
      // cannot both be MANUAL: the second waits and is a RERUN (its reason required).
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`fo15b:${ctx.firmId}:${p.id}`}))::text`;
      const before = await tx.foAssessment.findMany({ where: firmScope(ctx.firmId, { personId: { in: p.chain } }), select: { result: true, releaseId: true } });
      const ran = new Set(before.map((b) => (b.result as unknown as Stored)?.program?.combination_id ?? `release:${b.releaseId}`));
      for (const r of runs) r.rerun = ran.has(r.program.combination_id) || ran.has(`release:${r.result.rules_version.release_id}`);
      if (runs.some((r) => r.rerun) && !reason) bad("Say why this program is run again (the earlier run is kept).", "reason");
      const out: string[] = [];
      for (const r of runs) {
        const a = await tx.foAssessment.create({ data: { firmId: ctx.firmId, personId: p.id, prospectId, releaseId: r.result.rules_version.release_id, contentHash: r.result.rules_version.content_hash,
          result: { ...r.result, program: r.program } as unknown as Prisma.InputJsonValue, disclaimerText: r.result.disclaimer, disclaimerLocale: DISCLAIMER_LOCALE,
          runType: r.rerun ? "RERUN" : "MANUAL", reason: r.rerun || reason ? reason : null, createdBy: by }, select: { id: true } });
        out.push(a.id);
      }
      await this.audit.record(tx, { firmId: ctx.firmId, actor: by, action: "assessment.run", entity: "fo_assessment", entityKey: out[0],
        summary: `Assessment run for ${runs.length} program${runs.length === 1 ? "" : "s"}${runs.some((r) => r.rerun) ? " (run again)" : ""}: ${runs.map((r) => `${r.program.name} ${r.result.outcome}`).join("; ")}`.slice(0, 1000),
        detail: { personId: p.id, prospectId, runs: out.length, rerun: runs.some((r) => r.rerun) },
        // Review I1: the reason's words stay on the run (which erasure clears), never in the audit line.
        before: null, after: { assessmentIds: out, outcomes: runs.map((r) => r.result.outcome), runTypes: runs.map((r) => (r.rerun ? "RERUN" : "MANUAL")), reasonGiven: !!reason } });
      return out;
    });
    const rows = await this.db.foAssessment.findMany({ where: firmScope(ctx.firmId, { id: { in: made } }), include: { overrides: true, reviews: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    const newest = new Map(list.map((r) => [r.combination_id, r]));
    return { person_id: p.id, assessments: rows.map((r) => view(r, newest)) };
  }

  /** The run, of this person's chain; 404 otherwise. */
  private async one(ctx: StaffContext, p: { chain: string[] }, aid: string) {
    if (typeof aid !== "string" || !UUID.test(aid)) return notFound("assessment");
    const r = await this.db.foAssessment.findFirst({ where: firmScope(ctx.firmId, { id: aid.toLowerCase(), personId: { in: p.chain } }), include: { overrides: true, reviews: true } });
    return r ?? notFound("assessment");
  }

  async override(ctx: StaffContext, personId: string, aid: string, body: OverrideBody) {
    const p = await this.person(ctx, personId), r = await this.one(ctx, p, aid);
    const reason = words(body.reason, "reason", 2000, true)!;
    const label = EligibilityOutcome.safeParse(body.consultant_label);
    if (!label.success) bad(`The consultant's outcome is one of ${EligibilityOutcome.options.join(", ")}.`, "consultant_label");
    const note = words(body.note, "note", 4000, false);
    if ((r.result as { erased?: unknown })?.erased === true) problem(409, "Not possible now", "This assessment was erased.", { code: "ERASED" });
    const s = r.result as unknown as Stored, by = `staff:${ctx.staffId}`;
    await this.db.$transaction(async (tx) => {
      const o = await tx.foAssessmentOverride.create({ data: { firmId: ctx.firmId, assessmentId: r.id, program: s.program.combination_id, fromOutcome: s.outcome, consultantLabel: label.data!, note, reason, by }, select: { id: true } });
      await this.audit.record(tx, { firmId: ctx.firmId, actor: by, action: "assessment.overridden", entity: "fo_assessment_override", entityKey: o.id,
        summary: `Assessment ${r.id.slice(0, 8)} (${s.program.name}) overridden from ${s.outcome} to ${label.data} (the engine's result is kept)`.slice(0, 1000),
        detail: { personId: p.id, assessmentId: r.id, from: s.outcome, to: label.data! }, before: { outcome: s.outcome }, after: { outcome: label.data!, reasonGiven: true, noteGiven: !!note } });
    });
    return view(await this.one(ctx, p, r.id), null);
  }

  async review(ctx: StaffContext, personId: string, aid: string, body: ReviewBody) {
    const p = await this.person(ctx, personId), r = await this.one(ctx, p, aid);
    const note = words(body.note, "note", 4000, false);
    if ((r.result as { erased?: unknown })?.erased === true) problem(409, "Not possible now", "This assessment was erased.", { code: "ERASED" });
    const by = `staff:${ctx.staffId}`;
    await this.db.$transaction(async (tx) => {
      const v = await tx.foAssessmentReview.create({ data: { firmId: ctx.firmId, assessmentId: r.id, reviewer: by, note }, select: { id: true } });
      await this.audit.record(tx, { firmId: ctx.firmId, actor: by, action: "assessment.reviewed", entity: "fo_assessment_review", entityKey: v.id,
        summary: `Assessment ${r.id.slice(0, 8)} marked reviewed`, detail: { personId: p.id, assessmentId: r.id }, before: null, after: { noteGiven: !!note } });
    });
    return view(await this.one(ctx, p, r.id), null);
  }

  /** Newest first, a page at a time (AG-3-40); the badge and the current runs over the whole chain. */
  async history(ctx: StaffContext, personId: string, q: { limit?: number; before?: string }) {
    const p = await this.person(ctx, personId);
    const limit = Math.min(Math.max(q.limit ?? 20, 1), 100);
    let cursor: { createdAt: Date; id: string } | null = null;
    if (q.before) {
      const c = UUID.test(q.before) ? await this.db.foAssessment.findFirst({ where: firmScope(ctx.firmId, { id: q.before.toLowerCase(), personId: { in: p.chain } }), select: { createdAt: true, id: true } }) : null;
      if (!c) bad("`before` is the id of a run on this page's list.", "before");
      cursor = c;
    }
    const page = await this.db.foAssessment.findMany({
      where: firmScope(ctx.firmId, { personId: { in: p.chain }, ...(cursor ? { OR: [{ createdAt: { lt: cursor.createdAt } }, { createdAt: cursor.createdAt, id: { lt: cursor.id } }] } : {}) }),
      include: { overrides: true, reviews: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: limit + 1,
    });
    // The badge reads every run's outcome (no fact values): bounded by the runs a person has (a run is a staff action).
    const all = await this.db.foAssessment.findMany({ where: firmScope(ctx.firmId, { personId: { in: p.chain } }), include: { overrides: true, reviews: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 2000 });
    let newest: Map<string, AssessableRelease> | null = null;
    try { newest = new Map((await this.port.listAssessable()).map((r) => [r.combination_id, r])); } catch (e) { if (e instanceof HttpException) throw e; newest = null; }
    const items = page.slice(0, limit).map((r) => view(r, newest));
    const current = new Set(currentRuns(all.filter((r) => (r.result as { erased?: unknown })?.erased !== true).map((r) => ({ id: r.id, program: (r.result as unknown as Stored).program.combination_id, createdAt: r.createdAt }))).map((r) => r.id));
    return {
      person_id: p.id, badge: badgeOf(badgeRuns(all)), current_id: all[0]?.id ?? null,
      // FO-15s (challenge M1): the current run of each program, whole, whatever page it is on, so the cards agree with the badge.
      current: all.filter((r) => current.has(r.id)).map((r) => ({ ...view(r, newest), current: true })),
      items: items.map((i) => ({ ...i, current: current.has(i.id) })), next_before: page.length > limit ? items.at(-1)!.id : null,
    };
  }

  async badge(ctx: StaffContext, personId: string) {
    const p = await this.person(ctx, personId);
    const all = await this.db.foAssessment.findMany({ where: firmScope(ctx.firmId, { personId: { in: p.chain } }), include: { overrides: true, reviews: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 2000 });
    return { person_id: p.id, ...badgeOf(badgeRuns(all)) };
  }
}
Injectable()(Assessments);
