// CS-98r (AG-17-6, AG-17-8, AG-17-10, AG-17-11, AG-17-23, AG-17-40, AG-17 BR-4, BR-5; AGENTS rule 4, P-170, P-541,
// P-585 (3)): the corporate rule tables as cited data, AS-1g's pattern. A rule file (samples/lmia-rules.json, shape in
// contracts/library-corporate-rules.ts) enters the library through the configurator's one guarded change (P-253): the author
// proposes the file (checked whole here, nothing written), a second person approves on To review (never the proposer), and
// the approval writes the rule tables on the named bypass use (the app role may only read them, P-588 (1)). Each combination
// a row names carries it in its next release's snapshot (engine/snapshot.ts corporate_rules), whose fingerprint then
// changes; a pinned case keeps its release's copy (engine/corporate-rules.ts corporateRulesOf). No value lives in code. US$0.
//   GET  /api/library/corporate-rules   { sets: [<the file's shape> + sha256, imported_at] }
//   POST /api/library/corporate-rules   { rules: <the file's JSON>, reason } → the waiting change
import { Body, Controller, Get, Headers, HttpException, Inject, Injectable, Post, type OnModuleInit } from "@nestjs/common";
import type { LibraryChange, Prisma } from "@prisma/client";
import { z } from "zod";
import { canonical, sha256 } from "../../../contracts/rules.ts";
import { combinationsOf, crossSetProblems, ruleProblems, RuleFile, rowCounts, said } from "../../contracts/library-corporate-rules.ts";
import { citationOf, RULES_INCLUDE, rulesFileOf, type SnapRules } from "../../engine/corporate-rules.ts";
import { actorOf, Audit, Db, need, readerOf, Workspace, type Actor } from "./core.ts";
import { APPROVAL_HOOKS } from "./lifecycle.ts";
import { asBypass, touchPlatform } from "./platform/firm-scope.ts";
import { CORPORATE_RULES_APPLY } from "./library-corporate-rules.bypass.ts";

type H = string | undefined;
type Tx = Prisma.TransactionClient;
export const RULES_KIND = "corporate_rules", RULES_ACTION = "SET_CORPORATE_RULES";
const problem = (status: number, title: string, detail: string, extra: Record<string, unknown> = {}) =>
  new HttpException({ type: `https://expatready.local/problems/${title.toLowerCase().replace(/[^a-z]+/g, "-")}`, title, status, detail, ...extra }, status);
const Body_ = z.strictObject({ rules: z.unknown(), reason: said("the reason (say why, 3 to 300 characters)", 300).pipe(z.string().min(3, "Say why (3 to 300 characters).")) });
const lockKey = (key: string) => `${RULES_KIND}:${key}`;
/** Breaker R2-M1, R2-m1: every write of any rule set (propose, approve, withdraw) first takes this one lock, so the
 *  cross-file check (BR-5) always reads the other sets as they are; then the key's own lock, which a release takes. */
const lockAll = (tx: Tx) => tx.$executeRawUnsafe(`select pg_advisory_xact_lock(hashtext($1))`, `${RULES_KIND}:*`);
/** The file's content hash (canonical JSON), the same however its keys are ordered. */
export const rulesSha = (f: RuleFile) => sha256(canonical(f as never));
const words = (f: RuleFile) => { const n = rowCounts(f); return `${f.label}: ${f.wage_thresholds.length} wage thresholds, ${f.prevailing_wages.length} prevailing wages, ${f.advertising.length} advertising rules, ${f.restrictions.length} restrictions, ${f.validity.length} validity rules, ${f.reference_lists.length} list entries (${n.sample ? `${n.sample} of ${n.rows} rows Sample` : "every row cited or none published"}); for ${combinationsOf(f).join(", ")}`; };
export const readRules = (db: Pick<Db, "corpRuleSet"> | Tx, key: string) => db.corpRuleSet.findUnique({ where: { key }, include: RULES_INCLUDE });
const liveCombinations = (tx: Tx, workspaceId: string, keys: string[]) => tx.combination.findMany({ where: { workspaceId, combinationKey: { in: keys }, retiredAt: null }, select: { id: true, combinationKey: true } });
/** Whether a combination's latest release carries this set at this hash. */
async function carried(tx: Tx, combinationId: string, key: string, sha: string) {
  const last = await tx.configRelease.findFirst({ where: { combinationId }, orderBy: { version: "desc" }, select: { snapshot: true } });
  return ((last?.snapshot as { corporate_rules?: SnapRules[] } | null)?.corporate_rules ?? []).some((x) => x.key === key && x.sha256 === sha);
}

/** Review I-2: the file's rows against every other stored set's (BR-5 across files). */
async function otherSetProblems(tx: Pick<Db, "corpRuleSet"> | Tx, f: RuleFile) {
  return crossSetProblems(f, (await tx.corpRuleSet.findMany({ where: { key: { not: f.key } }, include: RULES_INCLUDE })).map(rulesFileOf));
}

/** Writes one rule set in place of the stored one with its key (inside the caller's transaction, on the bypass use). */
async function writeRules(tx: Tx, f: RuleFile, sha: string, by: string) {
  await tx.corpRuleSet.deleteMany({ where: { key: f.key } });
  const set = await tx.corpRuleSet.create({ data: { key: f.key, label: f.label, importSha256: sha, importedBy: by } });
  const base = (r: { applies_to: string[]; effective_from: string; effective_to?: string; source_ref?: RuleFile["validity"][number]["source_ref"] }, position: number) => ({ setId: set.id, position, appliesTo: r.applies_to, effectiveFrom: new Date(`${r.effective_from}T00:00:00Z`), effectiveTo: r.effective_to ? new Date(`${r.effective_to}T00:00:00Z`) : null, ...citationOf(r.source_ref) });
  const json = (x: unknown) => (x === null ? undefined : (x as Prisma.InputJsonValue));
  await tx.corpRuleWageThreshold.createMany({ data: f.wage_thresholds.map((r, i) => ({ ...base(r, i), region: r.region, hourlyCents: r.hourly_cents, currency: r.currency })) });
  await tx.corpRulePrevailingWage.createMany({ data: f.prevailing_wages.map((r, i) => ({ ...base(r, i), occupation: r.occupation, region: r.region, hourlyCents: r.hourly_cents })) });
  await tx.corpRuleAdvertising.createMany({ data: f.advertising.map((r, i) => ({ ...base(r, i), channelRequirement: r.channel_requirement, channelKind: r.channel_kind, minConsecutiveDays: r.min_consecutive_days, windowDays: r.window_days, staysActiveUntilDecision: r.stays_active_until_decision })) });
  await tx.corpRuleRestriction.createMany({ data: f.restrictions.map((r, i) => ({ ...base(r, i), kind: r.kind, region: r.region, occupationOrSector: r.occupation_or_sector, exemptions: json(r.exemptions), capSharePercent: r.cap_share_percent, smallEmployerThreshold: r.small_employer_threshold })) });
  await tx.corpRuleValidity.createMany({ data: f.validity.map((r, i) => ({ ...base(r, i), length: r.length, unit: r.unit, reminderDays: r.reminder_days })) });
  await tx.corpRuleReferenceList.createMany({ data: f.reference_lists.map((r, i) => ({ ...base(r, i), list: r.list, code: r.code, label: r.label, flags: json(r.flags) })) });
}

/** What the second person reads on To review: the file in words, its hash, and the hash it replaces. */
export function rulesView(c: Pick<LibraryChange, "matches" | "reason">) {
  const m = (c.matches ?? {}) as { rules?: RuleFile; sha256?: string; before_sha256?: string | null };
  return { words: m.rules ? words(m.rules) : "", sha256: m.sha256 ?? "", replaces: m.before_sha256 ?? null, reason: c.reason ?? "" };
}

@Injectable()
export class CorporateRules implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Workspace) private readonly ws: Workspace, @Inject(Audit) private readonly audit: Audit) {}

  /** At a second person's approval (lifecycle.ts asks the hook by action, no import cycle). */
  onModuleInit() { APPROVAL_HOOKS.set(RULES_ACTION, { check: (c) => this.recheck(this.db, c).then(() => undefined), apply: (actor, c) => this.apply(actor, c) }); }

  async list() {
    const rows = await this.db.corpRuleSet.findMany({ orderBy: { key: "asc" }, include: RULES_INCLUDE });
    return { sets: rows.map((r) => ({ ...rulesFileOf(r), sha256: r.importSha256, imported_at: r.importedAt.toISOString() })) };
  }

  async propose(actor: Actor, body: unknown) {
    need(actor, "author"); // the author proposes; a second person approves (P-253)
    const b = Body_.safeParse(body);
    if (!b.success) throw problem(400, "Check the import", b.error.issues[0]?.message ?? "Send { rules, reason }.");
    const p = RuleFile.safeParse(b.data.rules);
    if (!p.success) { const i = p.error.issues[0]; throw problem(400, "Check the rule file", `${i?.path.join(".") || "the file"}: ${i?.message ?? "not a rule file"} (contracts/library-corporate-rules.ts). Nothing was proposed.`, { code: "RULES_SHAPE" }); }
    const f = p.data, issues = ruleProblems(f);
    if (issues.length) throw problem(400, "The rule file cannot be imported", `${issues[0]}${issues.length > 1 ? ` (and ${issues.length - 1} more)` : ""}. Nothing was proposed.`, { code: issues.some((x) => /neither a source_ref/.test(x)) ? "RULES_UNCITED" : "RULES_INVALID", problems: issues.slice(0, 20) });
    const workspaceId = await this.ws.id(), sha = rulesSha(f), combos = combinationsOf(f);
    const c = await this.db.$transaction(async (tx) => {
      await lockAll(tx);
      await tx.$executeRawUnsafe(`select pg_advisory_xact_lock(hashtext($1))`, lockKey(f.key));
      const found = await liveCombinations(tx, workspaceId, combos);
      const missing = combos.filter((k) => !found.some((x) => x.combinationKey === k));
      if (missing.length) throw problem(400, "Name existing combinations", `${missing.join(", ")} ${missing.length === 1 ? "is not a combination" : "are not combinations"} in the library (or retired). Nothing was proposed.`, { code: "RULES_COMBINATION" });
      // An approved import is applied and holds the key's one open place (library_change_one_open) until a release carries
      // it; it is set aside when none of its combinations is left to release it.
      const held = await tx.libraryChange.findFirst({ where: { workspaceId, kind: RULES_KIND, key: f.key, status: "APPROVED" } });
      if (held) {
        const live = await liveCombinations(tx, workspaceId, combinationsOf((held.matches as { rules: RuleFile }).rules));
        if (live.length) throw problem(409, "Waits for a release", `The approved import of "${f.key}" is already applied and waits for a release of ${live.map((x) => x.combinationKey).join(", ")}. Release one of them, or its proposer withdraws it (the rules it replaced come back), then import this file again.`, { code: "RULES_AWAIT_RELEASE" });
        await tx.libraryChange.update({ where: { id: held.id }, data: { status: "WITHDRAWN", decisionNote: `None of the combinations it names is left to release it; replaced by a later import, proposed by ${actor.name}.` } });
      }
      if (await tx.libraryChange.findFirst({ where: { kind: RULES_KIND, key: f.key, status: "WAITING" } })) throw problem(409, "Already waiting", `An import of "${f.key}" already waits on To review: its proposer withdraws it, or a second person returns it, before another.`);
      await tx.libraryChange.updateMany({ where: { kind: RULES_KIND, key: f.key, status: "RETURNED" }, data: { status: "WITHDRAWN", decisionNote: `Replaced by a later import of the same rules, proposed by ${actor.name}.` } });
      const clash = await otherSetProblems(tx, f);
      if (clash.length) throw problem(400, "The rule file cannot be imported", `${clash[0]}${clash.length > 1 ? ` (and ${clash.length - 1} more)` : ""}. Nothing was proposed.`, { code: "RULES_INVALID", problems: clash.slice(0, 20) });
      const now = await readRules(tx, f.key);
      if (now?.importSha256 === sha) throw problem(409, "Nothing changes", `"${f.label}" is already in the library exactly as in this file.`);
      return tx.libraryChange.create({ data: { workspaceId, kind: RULES_KIND, key: f.key, label: words(f).slice(0, 300), action: RULES_ACTION, reason: b.data.reason, status: "WAITING", proposedBy: actor.id,
        matches: { rules: f, sha256: sha, before_sha256: now?.importSha256 ?? null, before: now ? rulesFileOf(now) : null } as unknown as Prisma.InputJsonValue } });
    });
    await this.audit.log(workspaceId, actor.id, "proposed", "corporate rules", f.key, `${actor.name} proposed the corporate rules ${words(f)} (sha256 ${sha.slice(0, 12)}); waits for a second person. Why: ${b.data.reason}`.slice(0, 600));
    return { id: c.id, status: c.status, label: c.label, sha256: sha };
  }

  /** Checked again at approval: the file still passes, and the stored set is the one the proposal saw. */
  private async recheck(db: Db | Tx, c: LibraryChange) {
    const m = c.matches as { rules?: unknown; sha256?: string; before_sha256?: string | null };
    const p = RuleFile.safeParse(m.rules);
    if (!p.success || ruleProblems(p.data).length || (await otherSetProblems(db, p.data)).length || rulesSha(p.data) !== m.sha256) throw problem(409, "Check the rule file", "This import no longer passes the rule checks, so nothing was applied. Return it; the author imports the file again.");
    // Breaker m5: a combination retired since the proposal is not written for.
    const combos = combinationsOf(p.data), live = await db.combination.findMany({ where: { workspaceId: c.workspaceId, combinationKey: { in: combos }, retiredAt: null }, select: { combinationKey: true } });
    if (live.length !== combos.length) throw problem(409, "Name existing combinations", `${combos.filter((k) => !live.some((x) => x.combinationKey === k)).join(", ")} is retired or gone since the import was proposed, so nothing was applied. Return it; the author imports the file again.`);
    if (((await readRules(db, p.data.key))?.importSha256 ?? null) !== (m.before_sha256 ?? null)) throw problem(409, "Changed since", "These rules changed in the library after the import was proposed, so nothing was applied. Return it; the author imports the file again.");
    return p.data;
  }

  private async apply(actor: Actor, seen: LibraryChange) {
    const f = await asBypass(CORPORATE_RULES_APPLY, () => this.db.$transaction(async (tx) => {
      await touchPlatform(tx);   // the use's one firm-less platform.bypass line (no firm's rows)
      await lockAll(tx);
      await tx.$executeRawUnsafe(`select pg_advisory_xact_lock(hashtext($1))`, lockKey(seen.key));
      const c = await tx.libraryChange.findUnique({ where: { id: seen.id } });
      if (c?.status !== "APPROVED") return null;
      const f = await this.recheck(tx, c);
      await writeRules(tx, f, (c.matches as { sha256: string }).sha256, c.proposedBy);
      return f;
    }, { timeout: 30_000, maxWait: 10_000 }));
    if (!f) throw problem(409, "Changed meanwhile", "This change was withdrawn at the same moment, so nothing was applied. Refresh to see it.");
    await this.audit.log(seen.workspaceId, actor.id, "approved", "corporate rules", f.key, `${actor.name} approved the corporate rules ${words(f)}. Each of its combinations carries them in its next release.`.slice(0, 600));
  }
}

/** Review I-1 (AS-1g's withdrawApprovedScoreGrid): the proposer withdraws an approved import no release has carried yet;
 *  the rules it replaced come back (none before: the set is removed), on the bypass use under the key's lock. Refused when
 *  the stored set changed since, or when a release already carries it. */
export async function withdrawApprovedCorporateRules(db: Db, actor: Actor, c: LibraryChange, why: string) {
  const m = c.matches as { rules?: RuleFile; sha256?: string; before_sha256?: string | null; before?: RuleFile | null };
  await asBypass(CORPORATE_RULES_APPLY, () => db.$transaction(async (tx) => {
    await touchPlatform(tx);
    await lockAll(tx);
    await tx.$executeRawUnsafe(`select pg_advisory_xact_lock(hashtext($1))`, lockKey(c.key));
    const now = await tx.libraryChange.findUnique({ where: { id: c.id } });
    if (now?.status !== "APPROVED") throw problem(409, "Already decided", `This import is already ${String(now?.status ?? "gone").toLowerCase()}. Refresh to see it.`);
    if ((await readRules(tx, c.key))?.importSha256 !== m.sha256) throw problem(409, "Changed since", "These rules changed in the library after this import was approved, so nothing was withdrawn. Refresh to see it.");
    for (const k of await liveCombinations(tx, c.workspaceId, m.rules ? combinationsOf(m.rules) : [])) if (await carried(tx, k.id, c.key, m.sha256 ?? "")) throw problem(409, "Already released", `${k.combinationKey}'s release already carries these rules, so they are not withdrawn; import a corrected file.`);
    if (m.before_sha256 && !m.before) throw problem(409, "Cannot restore", "The rules this import replaced were not recorded with it, so nothing was withdrawn.");
    // Breaker R2-M1: the rules that come back must not clash with a file approved since (BR-5 across files).
    const clash = m.before ? await otherSetProblems(tx, m.before) : [];
    if (clash.length) throw problem(409, "Cannot restore", `The rules this import replaced would clash with another file approved since: ${clash[0]}. Nothing was withdrawn; withdraw or replace that file first, or import a corrected file.`, { code: "RULES_INVALID", problems: clash.slice(0, 20) });
    if (m.before && m.before_sha256) await writeRules(tx, m.before, m.before_sha256, actor.id);
    else await tx.corpRuleSet.deleteMany({ where: { key: c.key } });
    const done = await tx.libraryChange.updateMany({ where: { id: c.id, status: "APPROVED" }, data: { status: "WITHDRAWN", decisionNote: `Withdrawn by ${actor.name}: ${why}`.slice(0, 300) } });
    if (!done.count) throw problem(409, "Already decided", "Someone released or withdrew this at the same moment. Refresh to see it.");
    await new Audit(tx as never).log(c.workspaceId, actor.id, "withdrawn", "corporate rules", c.key, `${actor.name} withdrew the approved corporate rules import "${c.label ?? c.key}"; ${m.before ? "the rules it replaced are back" : "the rules are removed"}. Why: ${why}`.slice(0, 600), { change: c.id });
  }, { timeout: 30_000, maxWait: 10_000 }));
}

/** Inside a release's transaction, before anything is published (AS-1g's gridsUnchanged): each rule set the snapshots carry
 *  is locked by its key and must still be the stored one; otherwise nothing is released. */
export async function rulesUnchanged(tx: Tx, snapshots: { corporate_rules?: SnapRules[] }[], label: string) {
  const seen = new Map<string, Set<string>>();
  for (const s of snapshots) for (const r of s.corporate_rules ?? []) seen.set(r.key, (seen.get(r.key) ?? new Set()).add(r.sha256));
  for (const key of [...seen.keys()].sort()) {
    await tx.$executeRawUnsafe(`select pg_advisory_xact_lock(hashtext($1))`, lockKey(key));
    const stored = (await tx.corpRuleSet.findUnique({ where: { key }, select: { importSha256: true } }))?.importSha256;
    if (seen.get(key)!.size !== 1 || !seen.get(key)!.has(stored ?? "")) throw problem(409, "Release refused", `Release refused: the corporate rules "${key}" changed while "${label}" was being released, so nothing was released. Review the change, submit it again, then release.`, { code: "RULES_CHANGED" });
  }
  // Reviewer R2-I-1: the last door. Two current rows for one rule across a snapshot's sets are never released (BR-5).
  for (const s of snapshots) for (const r of s.corporate_rules ?? []) {
    const clash = [...ruleProblems(r).filter((x) => /same rule/.test(x)), ...crossSetProblems(r, (s.corporate_rules ?? []).filter((o) => o.key !== r.key))];
    if (clash.length) throw problem(409, "Release refused", `Release refused: "${label}" would carry two current rows for one rule: ${clash[0]}. Withdraw or correct one of the rule files, then release.`, { code: "RULES_INVALID", problems: clash.slice(0, 20) });
  }
}

/** At a release (publishLibraryChanges): an approved import is released once a combination it names has a release carrying it. */
export async function releaseCorporateRules(tx: Tx, workspaceId: string, pack: number) {
  const out: { kind: string; key: string; label: string; action: string }[] = [];
  for (const c of await tx.libraryChange.findMany({ where: { workspaceId, kind: RULES_KIND, status: "APPROVED" } })) {
    const m = c.matches as { rules: RuleFile; sha256: string };
    let yes = false;
    for (const k of await liveCombinations(tx, workspaceId, combinationsOf(m.rules))) if (await carried(tx, k.id, c.key, m.sha256)) yes = true;
    if (!yes || !(await tx.libraryChange.updateMany({ where: { id: c.id, status: "APPROVED" }, data: { status: "RELEASED", releasedIn: pack } })).count) continue;
    out.push({ kind: c.kind, key: c.key, label: c.label ?? c.key, action: c.action });
  }
  return out;
}

@Controller("api/library/corporate-rules")
export class CorporateRulesController {
  constructor(@Inject(CorporateRules) private readonly s: CorporateRules) {}
  @Get() list(@Headers("x-actor") a: H) { readerOf(a); return this.s.list(); }
  @Post() propose(@Headers("x-actor") a: H, @Body() b: unknown) { return this.s.propose(actorOf(a), b); }
}
