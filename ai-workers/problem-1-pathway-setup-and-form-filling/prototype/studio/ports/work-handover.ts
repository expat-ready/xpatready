// AG1-LEAVER (R1.75; AG-1-47..50, AG-4-53..55; P-967): one small port per module for a leaver's open work. PF-6's
// deactivation (platform/identity/work-handover.ts) reads every module's open work through `open` for the one screen,
// and applies the one choice ("Hand all open work to ___", or skip) through `apply`, each module moving its own records
// inside the deactivation's transaction. A module's failure moves nothing anywhere (the caller rolls the whole hand-over
// back) and never undoes the lock-out. Modules register at start-up (`registerWorkHandover`, from their feature file);
// the registry is keyed by `kind`, so registering again replaces. This folder imports only zod and its own files.

/** What the deactivation tells each module. `to` null: skip (each item to its module's Unassigned, "From <name>"). */
export type HandoverContext = { firmId: string; firmKey: string; actor: string; leaverId: string; leaverName: string; to: string | null; toName: string | null;
  /** What each module's `prepare` read before the transaction, by kind (absent: not read, or nothing to read). */
  prepared?: ReadonlyMap<string, unknown> };

/** One line of the screen's list for this module (at most a few named; the rest counted). */
export type OpenWork = { kind: string; label: string; count: number; first: string[]; notes: string[] };

/** What a module did: moved to the chosen person, put in Unassigned, and what still needs a person (named, with why);
 *  `after`: work for once the deactivation commits (a moved booking's emails and calendar events), never throwing. */
export type HandoverResult = { kind: string; moved: number; unassigned: number; needs: { id: string; label: string; why: string }[]; after?: (() => Promise<void>)[] };

export interface WorkHandoverPort {
  /** The module's word for its work ("leads", "cases", …): one handler per kind. */
  readonly kind: string;
  /** The permission keys a person needs to take this kind of work (AG-1-49: by key, never by role name). */
  readonly keys: readonly string[];
  /** The leaver's open work of this kind (count 0: none). `db`: a Prisma client or transaction (the firm's walls). */
  open(db: unknown, c: { firmId: string; firmKey: string; leaverId: string }): Promise<OpenWork>;
  /** Moves the leaver's open work of this kind as `c` says, in the caller's transaction `tx`. Throws to refuse or fail. */
  apply(tx: unknown, c: HandoverContext): Promise<HandoverResult>;
  /** Optional: reads that must not run inside the transaction (an outside call, e.g. the new host's calendar, AG-4-26
   *  rule 8), done fresh before it; the result reaches `apply` as `c.prepared.get(kind)`. Never throws (a failed read
   *  answers what `apply` treats as unread). */
  prepare?(db: unknown, c: { firmId: string; firmKey: string; leaverId: string; to: string }): Promise<unknown>;
  /** The case side only: how many of the leaver's open cases each colleague (staff id) is on (the smart suggestion). */
  sharedCases?(db: unknown, c: { firmId: string; firmKey: string; leaverId: string }): Promise<Map<string, number>>;
}

const registry = new Map<string, WorkHandoverPort>();
/** A module joins at start-up; the same kind again replaces the earlier one (tests swap in a fake). */
export function registerWorkHandover(h: WorkHandoverPort): void { registry.set(h.kind, h); }
/** Every registered module, in the order they joined. */
export function workHandovers(): WorkHandoverPort[] { return [...registry.values()]; }
/** Tests: takes a kind away (restores the module list after a fake). */
export function unregisterWorkHandover(kind: string): void { registry.delete(kind); }

/** The fake: each leaver starts with `count` items of `kind`; `apply` moves them all (to the person, or to Unassigned on
 *  skip), or throws `fail` when set (the forced failure). A transaction is a `{ pending: (() => void)[] }` given by the
 *  test (`pendingTransaction`): the move happens when it commits, never when it is rolled back; any other `tx` moves at once. */
export function fakeWorkHandover(kind: string, o: { count?: number; keys?: string[]; fail?: string } = {}): WorkHandoverPort & { applied: HandoverContext[] } {
  const applied: HandoverContext[] = [], left = new Map<string, number>();
  const has = (leaverId: string) => left.get(leaverId) ?? o.count ?? 0;
  return {
    kind, keys: o.keys ?? [], applied,
    async open(_db, c) { return { kind, label: kind, count: has(c.leaverId), first: [], notes: [] }; },
    async apply(tx, c) {
      applied.push(c);
      if (o.fail) throw new Error(o.fail);
      const n = has(c.leaverId), move = () => { left.set(c.leaverId, 0); };
      const pending = (tx as { pending?: (() => void)[] } | null)?.pending;
      if (Array.isArray(pending)) pending.push(move); else move();
      return { kind, moved: c.to ? n : 0, unassigned: c.to ? 0 : n, needs: [] };
    },
  };
}

/** The fake's transaction: `fn` runs with a pending list, applied only when `fn` returns (a throw rolls it back). */
export async function pendingTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
  const tx = { pending: [] as (() => void)[] };
  const out = await fn(tx);
  for (const p of tx.pending) p();
  return out;
}
