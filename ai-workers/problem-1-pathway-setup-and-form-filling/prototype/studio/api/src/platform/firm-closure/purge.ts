// PF-11c part 2 (map rows 105 and 22; R1.105; SA-2-7, SA-2-21, SA-11-18, SA-11 BR-1, BR-8; contracts §7 "Firm exit"):
// after the close (closure.ts: archive copy first, firm DELETED, staff sessions ended), the firm's live data leaves the
// database module by module. A daily sweep on PF-14's runner, 15 minutes after the close's, finds DELETED firms with no
// deletion record and, per firm, in its own firm scope:
//   1. a legal hold on the firm's data (LegalHoldPort, ALL_FIRM_DATA) stops it: one `firm.purge_held` line a day, nothing
//      removed, and the purge runs on the first sweep after the hold is released (SA-2-21, SA-11-18);
//   2. the close's `firm.closed` line must name its archive copy (part 1), else blocked;
//   3. every module of PURGE_REQUIRED_MODULES must have registered its purger (the record is final: a firm purged with a
//      module missing would keep that module's rows for good), else blocked; then every registered purger (FirmPurgePort, purge-registry.ts) is asked for the rows a floored keep class must keep
//      (ports/firm-purge.ts rule 3): they are written to the write-once archive as JSON Lines,
//      `firms/<firmId>/purge-<deletionId>.jsonl`, kept for the longest floor (archiveKeepUntil), and read back byte for
//      byte BEFORE anything is deleted. No archive, a failed write or a copy that does not read back → blocked;
//   4. only then, in one transaction (the firm's row locked; status, record and hold checked again; the floored rows read
//      again and compared with the copy): every client portal session of the firm ended, each purger's purge run in
//      registration order, the deletion record plat_firm_deletion written (firm, deleted at, archive keys, modules purged
//      with counts, backup copies expire at deleted at + 35 days, SA-2-21) and one `firm.purged` audit line. Any failure
//      rolls the whole purge back (a purger refused by a foreign key included). "Blocked" raises AlertPort's firm_closure_blocked (one alert kind for the whole firm exit) with a PF-11c.* rule naming the step.
// Audit lines are never purged (BR-1, BR-8) and platform_firm stays. A second run finds the record and does nothing.
// Legal readings: Unconfirmed: no counsel.
import type { Prisma, PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import type { AlertPort } from "../../../../ports/alert.ts";
import type { AuditArchivePort } from "../../../../ports/audit-archive.ts";
import type { AuditPort } from "../../../../ports/audit.ts";
import { KeptRows, PurgeOutcome, type FirmPurgePort, type PurgeOrder } from "../../../../ports/firm-purge.ts";
import type { JobPort } from "../../../../ports/jobs.ts";
import type { LegalHoldPort } from "../../../../ports/legal-hold.ts";
import { sha256Of } from "../audit/write-once/sha256.ts";
import { asBypass, firmScope, touchEachFirm, withFirm } from "../firm-scope.ts";
import { logPort } from "../observability/log.ts";
import { CLOSED_ACTION, CLOSE_TX_TIMEOUT_MS, archiveKeepUntil } from "./closure.ts";
import { PURGE_BYPASS } from "./purge.bypass.ts";

type Tx = Prisma.TransactionClient;
export const PURGE_QUEUE = "platform.firm.purge";
/** Daily at 07:45 Toronto: 15 minutes after the close's sweep (closure.ts CLOSURE_CRON), so a firm closed today is purged today. */
export const PURGE_CRON = "45 7 * * *", PURGE_ZONE = "America/Toronto";
export const PURGE_ACTOR = "system:platform.firm.purge";
export const PURGED_ACTION = "firm.purged", PURGE_HELD_ACTION = "firm.purge_held";
/** SA-2-21: backup copies are purged within 35 days of the deletion; the record keeps the date the last one expires. */
export const BACKUP_DAYS = 35;
export const backupExpiresAt = (deletedAt: Date) => new Date(deletedAt.getTime() + BACKUP_DAYS * 86_400_000);
/** Review I1: the record is final, so a firm is purged only once every module that holds a firm's live data has its
 *  purger registered; until then the purge is blocked (PF-11c.modules_missing) and nothing is deleted. Part 2b registers
 *  each; the names are the modules' ports/erasure.ts names (the case side's asked of the release holder). "platform" is
 *  today's partial platform purger; "platform.accounts" is registered only by part 2b's purger of the platform tables it
 *  leaves (staff, offices, client accounts, the guarded and our-staff-only tables, the subscription), so the partial one
 *  alone never lets a firm be recorded as purged (review r2 I1). */
export const PURGE_REQUIRED_MODULES: readonly string[] = Object.freeze(["platform", "platform.accounts", "front-office", "client-portal", "case"]);
/** A kept row's firm, whichever spelling it carries (to_jsonb's firm_id, or a mapped firmId; review I3). */
export const keptRowFirm = (r: Record<string, unknown>): unknown => r.firm_id ?? r.firmId;
export const purgeKeyOf = (firmId: string, deletionId: string) => `firms/${firmId.toLowerCase()}/purge-${deletionId.toLowerCase()}.jsonl`;

export type PurgeDeps = { db: PrismaClient; audit: AuditPort<Tx>; archive: AuditArchivePort | null; holds: LegalHoldPort<Tx> | null; registry: FirmPurgePort<Tx>; required: readonly string[]; alerts: () => AlertPort; now: () => Date };
export type PurgeResult =
  | { state: "not_closed" | "done" | "held" | "changed" }
  | { state: "blocked"; rule: string }
  | { state: "purged"; deletionId: string; archiveKeys: string[]; rows: number; clientSessionsEnded: number };

const ALL: [{ kind: "ALL_FIRM_DATA" }] = [{ kind: "ALL_FIRM_DATA" }];
const json = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x));
const day = (d: Date) => d.toISOString().slice(0, 10);
type Kept = { module: string; sets: KeptRows[] };

export class FirmPurge {
  constructor(private readonly d: PurgeDeps) {}

  /** Purges one closed firm, in the caller's firm scope (the sweep's withFirm, or a test). */
  async runFirm(firmId: string): Promise<PurgeResult> {
    const id = firmScope(firmId).firmId, now = this.d.now(), holds = this.d.holds;
    const first = await this.d.db.$transaction(async (tx) => {
      const firm = await tx.platformFirm.findFirst({ where: { id }, select: { status: true } });
      if (firm?.status !== "DELETED") return { state: "not_closed" as const };
      if (await tx.platFirmDeletion.findFirst({ where: { firmId: id }, select: { id: true } })) return { state: "done" as const };
      if (!holds) return { state: "blocked" as const, rule: "PF-11c.no_hold_check" };
      if ((await holds.isHeld(tx, id, ALL)).held) { await this.heldLine(tx, id, now); return { state: "held" as const }; }
      const closed = await tx.auditEvent.findFirst({ where: { firmId: id, action: CLOSED_ACTION, entity: "platform_firm", entityKey: id }, orderBy: [{ at: "desc" }, { id: "desc" }], select: { detail: true } });
      const key = (closed?.detail as { archiveKey?: unknown } | null)?.archiveKey;
      if (typeof key !== "string" || !key.startsWith(`firms/${id}/closure-`)) return { state: "blocked" as const, rule: "PF-11c.no_closure_copy" };
      return { state: "due" as const, closureKey: key };
    });
    if (first.state === "blocked") return this.blocked(id, first.rule);
    if (first.state !== "due") return first;
    const archive = this.d.archive;
    if (!archive) return this.blocked(id, "PF-11c.no_archive");
    if (!(await archive.get(first.closureKey).catch(() => null))) return this.blocked(id, "PF-11c.no_closure_copy");

    const order: PurgeOrder = { firmId: id, deletionId: randomUUID() };
    const purgers = this.d.registry.purgers();
    if (!purgers.length) return this.blocked(id, "PF-11c.no_purgers");
    if (this.d.required.some((m) => !purgers.some((p) => p.module === m))) return this.blocked(id, "PF-11c.modules_missing");
    // Rule 3: the floored rows, copied to the write-once archive and read back before anything is deleted.
    let kept: Kept[], keptBytes: string;
    try {
      kept = await this.d.db.$transaction(async (tx) => this.keptOf(tx, order, purgers));
      keptBytes = this.keptBundle(order, kept, now);
    } catch (e) { logPort.error("firm_purge_kept_failed", e, { firmId: id }); return this.blocked(id, "PF-11c.kept_failed"); }
    const archiveKeys = [first.closureKey];
    if (kept.some((k) => k.sets.length)) {
      const key = purgeKeyOf(id, order.deletionId), bytes = Buffer.from(keptBytes, "utf8"), until = archiveKeepUntil(archive, now);
      try {
        const { sha256 } = await archive.put(key, bytes, until);
        if (sha256 !== sha256Of(bytes)) throw new Error("archive: the store's sha256 is not the copy's");
      } catch (e) { logPort.error("firm_purge_archive_failed", e, { firmId: id }); return this.blocked(id, "PF-11c.archive_write_failed"); }
      const copy = await archive.get(key).catch(() => null);
      if (!copy || !copy.bytes.equals(bytes) || copy.sha256 !== sha256Of(bytes) || copy.retainUntil.getTime() < until.getTime()) return this.blocked(id, "PF-11c.archive_unreadable");
      archiveKeys.push(key);
    }

    try {
      return await this.d.db.$transaction(async (tx): Promise<PurgeResult> => {
        await tx.$queryRaw`select id from platform_firm where id = ${id}::uuid for update`;
        const firm = await tx.platformFirm.findFirst({ where: { id }, select: { status: true } });
        if (firm?.status !== "DELETED") return { state: "changed" };
        if (await tx.platFirmDeletion.findFirst({ where: { firmId: id }, select: { id: true } })) return { state: "done" };
        if ((await holds!.isHeld(tx, id, ALL)).held) { await this.heldLine(tx, id, now); return { state: "held" }; }
        // The floored rows again, under the lock: a row written since the copy → the next run writes a new copy.
        if (this.keptBundle(order, await this.keptOf(tx, order, purgers), now) !== keptBytes) return { state: "changed" };
        const ended = await tx.$executeRaw`update platform_client_account set sessions_ended_at = ${now} where firm_id = ${id}::uuid and (sessions_ended_at is null or sessions_ended_at < ${now})`;
        const purged: Record<string, { outcome: string; rows: number }> = {};
        let rows = 0;
        for (const p of purgers) {
          const out = PurgeOutcome.parse(await p.purge(tx, order));
          purged[p.module] = { outcome: out.outcome, rows: out.rows };
          rows += out.rows;
        }
        const expires = backupExpiresAt(now);
        await tx.platFirmDeletion.create({ data: { id: order.deletionId, firmId: id, deletedAt: now, archiveKeys, modulesPurged: purgers.map((p) => p.module), purged, backupExpiresAt: expires } });
        await this.d.audit.record(tx, { firmId: id, actor: PURGE_ACTOR, action: PURGED_ACTION, entity: "plat_firm_deletion", entityKey: order.deletionId,
          summary: `The closed firm's live data was deleted, module by module (${purgers.length} modules, ${rows} rows). Its archive copy stays; backup copies expire by ${day(expires)}. Activity-log lines are kept.`,
          detail: { deletionId: order.deletionId, archiveKeys, modulesPurged: purgers.map((p) => p.module), rows, clientSessionsEnded: ended, deletedAt: now.toISOString(), backupExpiresAt: expires.toISOString() },
          before: null, after: { deletedAt: now.toISOString(), backupExpiresAt: expires.toISOString(), rows } });
        return { state: "purged", deletionId: order.deletionId, archiveKeys, rows, clientSessionsEnded: ended };
      }, { timeout: CLOSE_TX_TIMEOUT_MS, maxWait: CLOSE_TX_TIMEOUT_MS });
    } catch (e) {
      logPort.error("firm_purge_failed", e, { firmId: id });
      return this.blocked(id, "PF-11c.purge_failed");
    }
  }

  private async keptOf(tx: Tx, order: PurgeOrder, purgers: ReturnType<FirmPurgePort<Tx>["purgers"]>): Promise<Kept[]> {
    const out: Kept[] = [];
    for (const p of purgers) {
      const sets = (await p.kept(tx, order)).map((k) => KeptRows.parse(k));
      // Rule 3's own check: every kept row is this firm's.
      if (sets.some((s) => s.rows.some((r) => { const f = keptRowFirm(r); return typeof f !== "string" || f.toLowerCase() !== order.firmId.toLowerCase(); })))
        throw new Error(`firm purge: ${p.module} kept a row of another firm`);
      out.push({ module: p.module, sets });
    }
    return out;
  }

  /** The floored rows as JSON Lines: a head line, then one line per row (module, class, table, row). */
  private keptBundle(order: PurgeOrder, kept: Kept[], now: Date): string {
    const lines = kept.flatMap((k) => k.sets.flatMap((s) => s.rows.map((row) => json({ kind: "kept_row", module: k.module, cls: s.cls, table: s.table, row }))));
    return [json({ kind: "firm-purge-kept", firmId: order.firmId, deletionId: order.deletionId, writtenAt: now.toISOString(), rows: lines.length }), ...lines].join("\n") + "\n";
  }

  private async heldLine(tx: Tx, id: string, now: Date) {
    const entityKey = `firm-purge:${id}:held:${day(now)}`;
    if (await tx.auditEvent.findFirst({ where: { firmId: id, action: PURGE_HELD_ACTION, entityKey }, select: { id: true } })) return;
    await this.d.audit.record(tx, { firmId: id, actor: PURGE_ACTOR, action: PURGE_HELD_ACTION, entity: "platform_firm", entityKey,
      summary: "The firm is closed, but a legal hold is on its data: its live data is not deleted while the hold stands.",
      detail: { on: day(now) }, before: null, after: { purgeHeld: true } });
  }

  private async blocked(id: string, rule: string): Promise<PurgeResult> {
    logPort.error("firm_purge_blocked", new Error(rule), { firmId: id });
    await this.d.alerts().raise("firm_closure_blocked", { rule, firmId: id, entity: "platform_firm", entityKey: id }).catch((e) => logPort.error("firm_purge_alert_failed", e, { firmId: id }));
    return { state: "blocked", rule };
  }

  /** The sweep: every DELETED firm with no deletion record, each in its own firm scope; one firm's failure never stops the rest. */
  async sweep(): Promise<{ purged: number; held: number; blocked: number; failed: number }> {
    const { firms, unrecorded } = await asBypass(PURGE_BYPASS, async () => {
      const all = await this.d.db.platformFirm.findMany({ where: { status: "DELETED" as const }, select: { id: true }, orderBy: { id: "asc" } });
      const done = new Set((await this.d.db.platFirmDeletion.findMany({ select: { firmId: true } })).map((r) => r.firmId.toLowerCase()));
      const due = all.filter((f) => !done.has(f.id.toLowerCase()));
      const { failed: lost } = await touchEachFirm(this.d.db, due.map((f) => f.id));
      return { firms: due.filter((f) => !lost.has(f.id.toLowerCase())), unrecorded: lost.size };
    });
    const out = { purged: 0, held: 0, blocked: 0, failed: unrecorded };
    for (const f of firms) {
      try {
        const r = await withFirm(f.id, () => this.runFirm(f.id));
        if (r.state === "purged") out.purged++; else if (r.state === "held") out.held++; else if (r.state === "blocked") out.blocked++;
      } catch (e) { out.failed++; logPort.error("firm_purge_failed", e, { firmId: f.id }); }
    }
    return out;
  }

  /** Registers the sweep on PF-14's runner (before it starts). */
  async register(jobs: JobPort) {
    await jobs.handle(PURGE_QUEUE, async () => { await this.sweep(); });
    await jobs.recurring(PURGE_QUEUE, PURGE_CRON, PURGE_ZONE);
  }
}
