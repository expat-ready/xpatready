// PF-11c part 2 (map rows 105 and 22; R1.105; SA-2-7, SA-2-21, SA-11-18, SA-11 BR-1, BR-8; contracts §7 "Firm exit"):
// after the close (closure.ts: archive copy first, firm DELETED, staff sessions ended), the firm's live data leaves the
// database module by module. A daily sweep on PF-14's runner, 15 minutes after the close's, finds DELETED firms with no
// deletion record and, per firm, in its own firm scope:
//   1. a legal hold on the firm's data (LegalHoldPort, ALL_FIRM_DATA) stops it: one `firm.purge_held` line a day, nothing
//      removed, and the purge runs on the first sweep after the hold is released (SA-2-21, SA-11-18);
//   2. the close's `firm.closed` line must name its archive copy (part 1), else blocked;
//   3. every table with a firm_id column must be named by a registered purger (ports/firm-purge.ts rule 7) or be one of
//      PURGE_KEPT_TABLES (the record is final: a firm purged with a table left out would keep those rows for good), else
//      blocked PF-11c.tables_uncovered; then every registered purger (FirmPurgePort, purge-registry.ts) is asked for the rows a floored keep class must keep
//      (ports/firm-purge.ts rule 3): they are written to the write-once archive as JSON Lines,
//      `firms/<firmId>/purge-<deletionId>.jsonl`, kept for the longest floor (archiveKeepUntil), and read back byte for
//      byte BEFORE anything is deleted. No archive, a failed write or a copy that does not read back → blocked;
//   4. only then, in one transaction (the firm's row locked; status, record and hold checked again; the floored rows read
//      again and compared with the copy): every client portal session of the firm ended, each purger's purge run in
//      registration order, the deletion record plat_firm_deletion written (firm, deleted at, archive keys, modules purged
//      with counts, backup copies expire at deleted at + 35 days, SA-2-21) and one `firm.purged` audit line. Any failure
//      rolls the whole purge back (a purger refused by a foreign key included). "Blocked" raises AlertPort's firm_closure_blocked (one alert kind for the whole firm exit) with a PF-11c.* rule naming the step.
// Audit lines are never purged (BR-1, BR-8) and platform_firm stays. A second run finds the record and does nothing. A
// record counts as done only with its own firm.purged line (entity key = the record's id) AND no row of the firm left in
// any firm table but the kept ones, read from the data (review r3 I1: a firm-scoped writer could forge the record and the
// line, never the empty tables); else blocked PF-11c.record_without_purge. The same emptiness is checked after the purgers
// run, before the record is written (rule 7 proven, not declared). The database keeps a recorded firm DELETED.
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
import { localDate } from "../calendar/working-days.ts";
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
/** Review I1, r2 I1 and r2 M3: the record is final, so a firm is purged only when every table holding a firm's rows (a
 *  firm_id column, read from the catalogue at each run, so a new table blocks until its module names it) is named by a
 *  registered purger or is one of these, kept on purpose: the activity log (BR-1, BR-8), the deletion record itself, and
 *  the record that the firm's sessions ended. Every other table waits for its module's purger (part 2b). */
export const PURGE_KEPT_TABLES: readonly string[] = Object.freeze(["audit_event", "plat_firm_deletion", "platform_session_revocation"]);
/** A kept row's firm, whichever spelling it carries (to_jsonb's firm_id, or a mapped firmId; review I3). */
export const keptRowFirm = (r: Record<string, unknown>): unknown => r.firm_id ?? r.firmId;
export const purgeKeyOf = (firmId: string, deletionId: string) => `firms/${firmId.toLowerCase()}/purge-${deletionId.toLowerCase()}.jsonl`;

export type PurgeDeps = { db: PrismaClient; audit: AuditPort<Tx>; archive: AuditArchivePort | null; holds: LegalHoldPort<Tx> | null; registry: FirmPurgePort<Tx>; keptTables: readonly string[]; alerts: () => AlertPort; now: () => Date };
export type PurgeResult =
  | { state: "not_closed" | "done" | "held" | "changed" }
  | { state: "blocked"; rule: string }
  | { state: "purged"; deletionId: string; archiveKeys: string[]; rows: number; clientSessionsEnded: number };

const ALL: [{ kind: "ALL_FIRM_DATA" }] = [{ kind: "ALL_FIRM_DATA" }];
const json = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x));
type Kept = { module: string; sets: KeptRows[] };
type FirmTable = { name: string; sql: string; byId: boolean; byKey: boolean };
/** A purger left a row of the firm behind (rule 7): the transaction rolls back, nothing is recorded. */
class RowsRemain extends Error { constructor(tables: string) { super(`firm purge: rows remain in ${tables}`); this.name = "RowsRemain"; } }

export class FirmPurge {
  constructor(private readonly d: PurgeDeps) {}

  /** Purges one closed firm, in the caller's firm scope (the sweep's withFirm, or a test). */
  async runFirm(firmId: string): Promise<PurgeResult> {
    const id = firmScope(firmId).firmId, now = this.d.now(), holds = this.d.holds;
    const purgers = this.d.registry.purgers();
    const first = await this.d.db.$transaction(async (tx) => {
      const firm = await tx.platformFirm.findFirst({ where: { id }, select: { status: true } });
      if (firm?.status !== "DELETED") return { state: "not_closed" as const };
      const rec = await this.recorded(tx, id);
      if (rec) return rec.state === "done" ? { state: "done" as const } : { state: "unproven" as const };
      if (!holds) return { state: "blocked" as const, rule: "PF-11c.no_hold_check" };
      if ((await holds.isHeld(tx, id, ALL)).held) { await this.heldLine(tx, id, now); return { state: "held" as const }; }
      const closed = await tx.auditEvent.findFirst({ where: { firmId: id, action: CLOSED_ACTION, entity: "platform_firm", entityKey: id }, orderBy: [{ at: "desc" }, { id: "desc" }], select: { detail: true } });
      const key = (closed?.detail as { archiveKey?: unknown } | null)?.archiveKey;
      if (typeof key !== "string" || !key.startsWith(`firms/${id}/closure-`)) return { state: "blocked" as const, rule: "PF-11c.no_closure_copy" };
      return { state: "due" as const, closureKey: key };
    });
    if (first.state === "blocked") return this.blocked(id, first.rule);
    if (first.state === "unproven") return this.blocked(id, "PF-11c.record_without_purge");
    if (first.state !== "due") return first;
    const archive = this.d.archive;
    if (!archive) return this.blocked(id, "PF-11c.no_archive");
    if (!(await archive.get(first.closureKey).catch(() => null))) return this.blocked(id, "PF-11c.no_closure_copy");

    const order: PurgeOrder = { firmId: id, deletionId: randomUUID() };
    if (!purgers.length) return this.blocked(id, "PF-11c.no_purgers");
    if ((await this.uncovered(purgers)).length) return this.blocked(id, "PF-11c.tables_uncovered");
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
        const rec = await this.recorded(tx, id);
        if (rec) return { state: rec.state === "done" ? "done" : "changed" };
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
        // Rule 7 proven: no row of the firm is left in any firm table but the kept ones, before the final record.
        const left = await this.leftRows(tx, [id]);
        if (left.size) throw new RowsRemain([...left.values()].flat().join(", "));
        const expires = backupExpiresAt(now);
        await tx.platFirmDeletion.create({ data: { id: order.deletionId, firmId: id, deletedAt: now, archiveKeys, modulesPurged: purgers.map((p) => p.module), purged, backupExpiresAt: expires } });
        await this.d.audit.record(tx, { firmId: id, actor: PURGE_ACTOR, action: PURGED_ACTION, entity: "plat_firm_deletion", entityKey: order.deletionId,
          summary: `The closed firm's live data was deleted, module by module (${purgers.length} modules, ${rows} rows). Its archive copy stays; backup copies expire by ${localDate(PURGE_ZONE, expires)}. Activity-log lines are kept.`,
          detail: { deletionId: order.deletionId, archiveKeys, modulesPurged: purgers.map((p) => p.module), rows, clientSessionsEnded: ended, deletedAt: now.toISOString(), backupExpiresAt: expires.toISOString() },
          before: null, after: { deletedAt: now.toISOString(), backupExpiresAt: expires.toISOString(), rows } });
        return { state: "purged", deletionId: order.deletionId, archiveKeys, rows, clientSessionsEnded: ended };
      }, { timeout: CLOSE_TX_TIMEOUT_MS, maxWait: CLOSE_TX_TIMEOUT_MS });
    } catch (e) {
      logPort.error("firm_purge_failed", e, { firmId: id });
      return this.blocked(id, e instanceof RowsRemain ? "PF-11c.rows_remain" : "PF-11c.purge_failed");
    }
  }

  /** Every table holding a firm's rows: a firm_id column (the firm's id) or a firm_key column (its key; the case side's
   *  counters), in every schema but the system ones, as `schema.table` outside public (review r3 nits 3 and 4). */
  private async firmTables(q: Pick<Tx, "$queryRaw">): Promise<FirmTable[]> {
    const rows = await q.$queryRaw<{ s: string; t: string; byId: boolean; byKey: boolean }[]>`select n.nspname as s, c.relname as t,
      bool_or(a.attname = 'firm_id') as "byId", bool_or(a.attname = 'firm_key') as "byKey" from pg_class c join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid where n.nspname not in ('pg_catalog', 'information_schema') and n.nspname !~ '^pg_'
      and c.relkind in ('r', 'p') and not c.relispartition and a.attname in ('firm_id', 'firm_key') and not a.attisdropped group by 1, 2 order by 1, 2`;
    return rows.map((r) => ({ name: r.s === "public" ? r.t : `${r.s}.${r.t}`, sql: `"${r.s.replace(/"/g, '""')}"."${r.t.replace(/"/g, '""')}"`, byId: r.byId, byKey: r.byKey }));
  }

  /** Rule 7: the firm tables no registered purger names and that are not kept on purpose (empty: the purge may run). The
   *  catalogue finding no firm table at all (a wrong search path, a wrong role) blocks too, never passes (review r3 nit 4). */
  async uncovered(purgers: ReturnType<FirmPurgePort<Tx>["purgers"]>): Promise<string[]> {
    const tables = await this.firmTables(this.d.db);
    if (!tables.some((t) => t.name === "audit_event")) return ["(the catalogue shows no firm table)"];
    const covered = new Set([...this.d.keptTables, ...purgers.flatMap((p) => p.tables)]);
    return tables.map((t) => t.name).filter((t) => !covered.has(t));
  }

  /** Per firm, the firm tables (kept ones aside) that still hold a row of it: read from the data, which no firm-scoped
   *  writer can fake (review r3 I1). One query per table for all the firms asked. */
  async leftRows(q: Pick<Tx, "$queryRaw" | "$queryRawUnsafe">, firmIds: string[]): Promise<Map<string, string[]>> {
    const out = new Map<string, string[]>();
    if (!firmIds.length) return out;
    const firms = await q.$queryRawUnsafe<{ id: string; key: string }[]>(`select id::text as id, key from platform_firm where id = any($1::uuid[])`, firmIds);
    const ids = firms.map((f) => f.id.toLowerCase()), keys = firms.map((f) => f.key), idOfKey = new Map(firms.map((f) => [f.key, f.id.toLowerCase()]));
    for (const t of await this.firmTables(q)) {
      if (this.d.keptTables.includes(t.name)) continue;
      const params: string[][] = [], arg = (v: string[]) => "$" + params.push(v) + "::text[]";
      const where = [t.byId ? `firm_id::text = any(${arg(ids)})` : "", t.byKey ? `firm_key = any(${arg(keys)})` : ""].filter(Boolean).join(" or ");
      const sel = `${t.byId ? "firm_id::text" : "null::text"} as id, ${t.byKey ? "firm_key" : "null::text"} as key`;
      for (const r of await q.$queryRawUnsafe<{ id: string | null; key: string | null }[]>(`select distinct ${sel} from ${t.sql} where ${where}`, ...params)) {
        const f = r.id?.toLowerCase() ?? (r.key ? idOfKey.get(r.key) : undefined);
        if (f && ids.includes(f)) out.set(f, [...(out.get(f) ?? []), t.name]);
      }
    }
    return out;
  }

  /** A deletion record counts as done only with its own firm.purged line and no row of the firm left (review r2 M2r, r3
   *  I1): "done", or "unproven" when either is missing. */
  private async recorded(tx: Tx, id: string): Promise<{ state: "done" | "unproven" } | null> {
    const rec = await tx.platFirmDeletion.findFirst({ where: { firmId: id }, select: { id: true } });
    if (!rec) return null;
    const line = await tx.auditEvent.findFirst({ where: { firmId: id, action: PURGED_ACTION, entity: "plat_firm_deletion", entityKey: rec.id }, select: { id: true } });
    return { state: line && !(await this.leftRows(tx, [id])).size ? "done" : "unproven" };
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
    const entityKey = `firm-purge:${id}:held:${localDate(PURGE_ZONE, now)}`;
    if (await tx.auditEvent.findFirst({ where: { firmId: id, action: PURGE_HELD_ACTION, entityKey }, select: { id: true } })) return;
    await this.d.audit.record(tx, { firmId: id, actor: PURGE_ACTOR, action: PURGE_HELD_ACTION, entity: "platform_firm", entityKey,
      summary: "The firm is closed, but a legal hold is on its data: its live data is not deleted while the hold stands.",
      detail: { on: localDate(PURGE_ZONE, now) }, before: null, after: { purgeHeld: true } });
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
      const recs = await this.d.db.platFirmDeletion.findMany({ select: { id: true, firmId: true } });
      const lines = new Set((await this.d.db.auditEvent.findMany({ where: { action: PURGED_ACTION, entity: "plat_firm_deletion", entityKey: { in: recs.map((r) => r.id) } }, select: { firmId: true, entityKey: true } })).map((l) => `${String(l.firmId).toLowerCase()}|${l.entityKey}`));
      const lined = recs.filter((r) => lines.has(`${r.firmId.toLowerCase()}|${r.id}`)).map((r) => r.firmId.toLowerCase());
      const left = await this.leftRows(this.d.db, lined);
      const done = new Set(lined.filter((f) => !left.has(f)));   // a record without its line, or with the firm's rows left, stays due: blocked, alerted (r2 M2r, r3 I1)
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
