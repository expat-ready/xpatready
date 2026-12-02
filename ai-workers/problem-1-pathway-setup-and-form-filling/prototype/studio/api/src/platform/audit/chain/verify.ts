// AUD-1c part 1 (map row 97; SA-11-4, SA-11-6, AG-13-42): the read-only check of one audit chain, and of lines in none. Part 2's job
// (incremental every 30 minutes, a full pass weekly, the alert and the metric) and the integrity routes call it; it
// writes nothing and raises nothing.
//
// Each line's hash is recomputed in the database with the trigger's own canonical form (aud_event_canonical), so the
// check and the writer can never disagree on a spelling; canonical.ts is the same form outside the database. A chain is
// intact when its seq runs on with no gap from where the check starts, each line's prev_hash is the line before's
// entry_hash (32 zero bytes before seq 1), and each entry_hash is SHA-256(prev_hash || canonical line). The first
// failure gives the range: from that seq to the chain's last seq. Not seen by this check alone: lines removed from the
// chain's end (part 2 keeps the last seq it verified per chain and reports a head that went back) and a chain rewritten
// from some line to its end with new hashes (the daily write-once export, AUD-2, holds the hashes to compare).
// A line is sealed into its chain at its transaction's commit (migration aud_event_seal); a committed line with no seal
// can only come from an insert with the triggers off, and unsealedLines reports it.
import type { Prisma, PrismaClient } from "@prisma/client";
import { GENESIS_HASH } from "../canonical.ts";

type Db = PrismaClient | Prisma.TransactionClient;
const PAGE = 5000;

export interface ChainVerdict {
  chainKey: string;
  intact: boolean;
  /** How many lines the check read (an incremental check reads only the lines after its start). */
  read: number;
  /** The last seq read and its entry_hash: the next incremental check starts there. */
  lastSeq: bigint;
  lastHash: Buffer;
  /** On a failure: the first seq that fails (a missing seq for a gap) and the chain's last seq. */
  fromSeq?: bigint;
  toSeq?: bigint;
  reason?: "gap" | "hash" | "link";
}

/** Every chain on the trail. */
export async function chainKeys(db: Db): Promise<string[]> {
  return (await db.$queryRaw<{ k: string }[]>`SELECT DISTINCT "chain_key" AS k FROM "audit_event" WHERE "chain_key" IS NOT NULL ORDER BY 1`).map((r) => r.k);
}

/** Committed lines in no chain (never sealed: written with the triggers off), how many and the first ids by time. Inside
 *  an open transaction its own new lines are unsealed until it commits; this reads only what the caller can see. */
export async function unsealedLines(db: Db, sample = 10): Promise<{ count: number; ids: string[] }> {
  const [c] = await db.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM "audit_event" WHERE "seq" IS NULL`;
  const ids = (await db.$queryRaw<{ id: string }[]>`SELECT "id"::text AS id FROM "audit_event" WHERE "seq" IS NULL ORDER BY "at", "id" LIMIT ${sample}`).map((r) => r.id);
  return { count: Number(c?.n ?? 0), ids };
}

/** Check one chain from just after `after` (seq 0 and the zero hash: the whole chain). Reads in pages, oldest first. */
export async function verifyChain(db: Db, chainKey: string, after: { seq: bigint; hash: Uint8Array } = { seq: 0n, hash: GENESIS_HASH }): Promise<ChainVerdict> {
  let expected = after.seq + 1n, prev = Buffer.from(after.hash), read = 0;
  for (;;) {
    const rows = await db.$queryRaw<{ seq: bigint; prev_hash: Uint8Array; entry_hash: Uint8Array; ok: boolean }[]>`
      SELECT e."seq", e."prev_hash", e."entry_hash",
             e."entry_hash" = sha256(e."prev_hash" || convert_to(aud_event_canonical(e), 'UTF8')) AS ok
        FROM "audit_event" e WHERE e."chain_key" = ${chainKey} AND e."seq" >= ${expected} ORDER BY e."seq" LIMIT ${PAGE}`;
    for (const r of rows) {
      read++;
      const seq = BigInt(r.seq);
      const reason = seq !== expected ? "gap" : !Buffer.from(r.prev_hash).equals(prev) ? "link" : !r.ok ? "hash" : undefined;
      if (reason) return { chainKey, intact: false, read, lastSeq: expected - 1n, lastHash: prev, fromSeq: expected, toSeq: await headSeq(db, chainKey), reason };
      prev = Buffer.from(r.entry_hash); expected = seq + 1n;
    }
    if (rows.length < PAGE) return { chainKey, intact: true, read, lastSeq: expected - 1n, lastHash: prev };
  }
}

async function headSeq(db: Db, chainKey: string): Promise<bigint> {
  const [r] = await db.$queryRaw<{ s: bigint | null }[]>`SELECT max("seq") AS s FROM "audit_event" WHERE "chain_key" = ${chainKey}`;
  return BigInt(r?.s ?? 0n);
}
