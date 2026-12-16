// IR-8 (BR-6; P-937, the Lead's recorded exception to STANDARDS §4): "Verify now" re-checks the session firm's own audit
// chain inside the request, read-only and bounded: each page is read with a statement time-out, a deadline is checked
// between pages ("stopped"), and the routes allow one run per firm per 60 s and one at a time per task (service.ts). The
// same check as audit/chain/verify.ts (the hash is recomputed in the database with the trigger's own canonical form); it
// returns no line's content, only counts and a seq.
import type { PrismaClient } from "@prisma/client";
import { GENESIS_HASH } from "../audit/canonical.ts";

export const PAGE = 5000;
export const STATEMENT_TIMEOUT_MS = 5000;
export type ChainRead = { result: "no-break" | "mismatch" | "stopped"; linesRead: number; fromSeq?: number };

/** The database stopped a statement at its time-out (SQLSTATE 57014), however the driver wraps it. */
const timedOut = (e: unknown) => /57014|statement timeout/i.test(`${(e as { code?: string })?.code ?? ""} ${(e as { meta?: unknown })?.meta ? JSON.stringify((e as { meta?: unknown }).meta) : ""} ${(e as Error)?.message ?? e}`);

export async function readChain(db: PrismaClient, chainKey: string, deadlineMs: number, now: () => number = Date.now, statementTimeoutMs = STATEMENT_TIMEOUT_MS): Promise<ChainRead> {
  const stopAt = now() + deadlineMs;
  let expected = 1n, prev = Buffer.from(GENESIS_HASH), read = 0;
  for (;;) {
    if (now() >= stopAt) return { result: "stopped", linesRead: read };
    let rows: { seq: bigint; prev_hash: Uint8Array; entry_hash: Uint8Array; ok: boolean }[];
    try { rows = await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe("set transaction read only");
      await tx.$executeRawUnsafe(`set local statement_timeout = ${Math.max(1, Math.floor(statementTimeoutMs))}`);
      return tx.$queryRaw<{ seq: bigint; prev_hash: Uint8Array; entry_hash: Uint8Array; ok: boolean }[]>`
        SELECT e."seq", e."prev_hash", e."entry_hash",
               e."entry_hash" = sha256(e."prev_hash" || convert_to(aud_event_canonical(e), 'UTF8')) AS ok
          FROM "audit_event" e WHERE e."chain_key" = ${chainKey} AND e."seq" >= ${expected} ORDER BY e."seq" LIMIT ${PAGE}`;
    }); } catch (e) { if (timedOut(e)) return { result: "stopped", linesRead: read }; throw e; }   // a page over its time-out: stopped, as the deadline
    for (const r of rows) {
      read++;
      const seq = BigInt(r.seq);
      if (seq !== expected || !Buffer.from(r.prev_hash).equals(prev) || !r.ok) return { result: "mismatch", linesRead: read, fromSeq: Number(expected) };
      prev = Buffer.from(r.entry_hash); expected = seq + 1n;
    }
    if (rows.length < PAGE) return { result: "no-break", linesRead: read };
  }
}
