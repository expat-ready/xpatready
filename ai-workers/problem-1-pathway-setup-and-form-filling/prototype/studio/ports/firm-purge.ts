// PF-11c part 2 (map rows 105 and 22; R1.105; SA-2-7, SA-2-21, SA-11-18, SA-11 BR-1, BR-8; contracts §7 "Firm exit"):
// the firm purge port. After PF-11c part 1 has closed a firm (its archive copy written first, the firm DELETED, its
// sessions ended), the purge step removes the firm's live data module by module: each module registers one purger, which
// deletes only its own rows of that one firm. The step lives in api/src/platform/firm-closure/purge.ts.
// The rules every registry keeps (ports/contracts/firm-purge-port.contract.ts proves them on each):
// 1. A module registers once (a second register of the same module is refused); its name is a dotted lower-case word.
// 2. purgers() lists them in the order they registered, so a run is repeatable.
// The rules every purger keeps (the step relies on them; the contract's purgerCases prove them on each purger):
// 3. kept(tx, order) answers the module's rows of the firm that a keep period with a floor in code must keep (AUD-5's
//    FLOOR classes, ports/keep-period.ts, e.g. money rows 7 years): the step writes them to the write-once archive and
//    reads them back BEFORE any purger deletes (a floored class lives on in the archive, never in the live database).
//    Each kept row carries its firm (firm_id, as to_jsonb gives it, or firmId): a row of another firm, or one without its
//    firm, stops the purge.
// 4. purge(tx, order) runs inside the step's one transaction, in the order's firm scope, after the step asked
//    LegalHoldPort (a held firm is never purged: no purger is called). It deletes only that firm's rows of its module,
//    never another firm's, never an activity-log line (BR-1, BR-8: audit is never purged), never platform_firm.
// 5. It is idempotent: a second call for the same firm deletes nothing and answers NOTHING with 0 rows.
// 6. The note holds counts and table names only, never a name, an email or an answer (BR-16).
// 7. tables names every table its purge deletes from: the step purges a firm only when every table with a firm_id column
//    is named by a registered purger or is one the platform keeps on purpose (review r2 M3: a module missing, or a
//    module's new table, blocks the purge; the record is final).
// Legal reading Unconfirmed: no counsel. This folder imports only zod and its own files (case-side contract v0.1 §1 rule 3).
import { z } from "zod";
import { FirmId } from "./audit.ts";
import { KeepClass } from "./keep-period.ts";
import { ModuleName } from "./erasure.ts";

const Uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "a uuid");

/** What the step asks a purger: one closed firm, for one deletion. */
export const PurgeOrder = z.strictObject({ firmId: FirmId, deletionId: Uuid });
export type PurgeOrder = z.infer<typeof PurgeOrder>;

/** Rows a floored keep class must keep, for the archive (rule 3): the class, the table, and the rows as plain JSON. */
export const KeptRows = z.strictObject({ cls: KeepClass, table: z.string().regex(/^[a-z][a-z0-9_]*$/).max(63), rows: z.array(z.record(z.string(), z.unknown())) });
export type KeptRows = z.infer<typeof KeptRows>;

export const PurgeOutcome = z.strictObject({
  outcome: z.enum(["PURGED", "NOTHING"]),
  rows: z.number().int().min(0),
  /** Counts and table names only (BR-16). */
  note: z.string().trim().min(1).max(300).refine((n) => !n.includes("@"), "counts and table names only, never an email"),
}).refine((o) => (o.outcome === "NOTHING") === (o.rows === 0), "NOTHING means 0 rows, PURGED at least 1");
export type PurgeOutcome = z.infer<typeof PurgeOutcome>;

/** A table name, as the database spells it (rule 7). */
export const TableName = z.string().regex(/^[a-z][a-z0-9_]*$/, "a table name").max(63);

export interface FirmPurger<Tx = unknown> {
  readonly module: string;
  /** Every table its purge deletes from (rule 7). */
  readonly tables: readonly string[];
  kept(tx: Tx, order: PurgeOrder): Promise<KeptRows[]>;
  purge(tx: Tx, order: PurgeOrder): Promise<PurgeOutcome>;
}

export interface FirmPurgePort<Tx = unknown> {
  register(purger: FirmPurger<Tx>): void;
  purgers(): ReadonlyArray<FirmPurger<Tx>>;
}

/** A second register of one module, or a name that is not one. */
export class FirmPurgeRefused extends Error {
  constructor(message: string) { super(message); this.name = "FirmPurgeRefused"; }
}

/** Rules 1 and 2, shared by every registry. */
export function registerPurger<Tx>(list: FirmPurger<Tx>[], purger: FirmPurger<Tx>): void {
  const name = ModuleName.safeParse(purger?.module);
  if (!name.success) throw new FirmPurgeRefused(`register: "${String(purger?.module)}" is not a module name`);
  if (typeof purger.purge !== "function" || typeof purger.kept !== "function") throw new FirmPurgeRefused(`register: ${name.data} needs kept and purge functions`);
  const tables = z.array(TableName).min(1).safeParse(purger.tables);
  if (!tables.success) throw new FirmPurgeRefused(`register: ${name.data} must name the tables it purges`);
  if (list.some((p) => p.module === name.data)) throw new FirmPurgeRefused(`register: ${name.data} has already registered its purger`);
  list.push(Object.freeze({ module: name.data, tables: Object.freeze([...tables.data]), kept: purger.kept.bind(purger), purge: purger.purge.bind(purger) }));
}

/** An in-memory registry (tests and the case side's own checks). */
export function fakeFirmPurge<Tx = unknown>(): FirmPurgePort<Tx> {
  const list: FirmPurger<Tx>[] = [];
  return { register: (p) => registerPurger(list, p), purgers: () => [...list] };
}
