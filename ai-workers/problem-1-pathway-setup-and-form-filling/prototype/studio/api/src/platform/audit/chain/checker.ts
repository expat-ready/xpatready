// AUD-1c part 2 (map row 97, R1.97; SA-11-4, SA-11-6, SA-11 BR-2, NFR5-08): the audit-chain checker, two platform cron
// jobs on PF-14's runner (features/audit-chain.ts).
//  * Every 30 minutes, incremental: each chain from the last seq it verified (aud_chain_check), reading only the
//    lines written since. Before it reads on, it reads the line it stopped at once more (the anchor): a line that is
//    gone, whose stored hash changed or whose content no longer gives its hash is a break from there. A chain whose head went back below the anchor is a break too.
//  * Weekly, a full pass: the same anchor read first, then every chain from seq 1, so a change to a line an earlier run
//    already verified is found. A firm's chain and 'platform' never restart and a break there never heals; the weekly
//    pass moves it only to an earlier seq, which alerts again.
//  * A Sample demo chain (sample:<workspace>) restarts when the demo reset removes its lines (P-571 (1)): its anchor gone
//    or changed starts it again from seq 1, never a break. A Sample chain whose demo workspace row is gone is left out
//    (the reset's leftovers: a writer racing the reset can leave one line there with no seq 1; the next sweep removes it).
//  * Committed lines in no chain (written with the triggers off) are the pseudo chain 'unsealed'.
//  * A break raises AlertPort's audit_chain_break once: the chain, its firm when it is one, the failing range (seq
//    numbers only, never a line's summary or detail). Its state row keeps the range and the first seq alerted
//    (alerted_from); a later run that finds the same break raises nothing, and two runs at once raise one between them
//    (the claim is one conditional UPDATE). An incremental run does not reread a broken chain, but raises its stored
//    break if no run has yet (an alert that failed is raised by the retry); the full pass reads it again (a Sample chain
//    the reset restarted becomes intact, and a new break further back alerts once more).
//  * Each completed run writes the metric audit.chain_verify_ok (1: every chain intact; 0: one is not), for PF-23c's
//    alarm on its absence and on a 0 (that alarm is not on main yet: the Lead's question on this PR).
// Reading every firm's audit lines crosses the firm walls: the two jobs run on their declared bypass uses
// (checker.bypass.ts, audit "platform") and each run writes its one firm-less platform.bypass line first.
import type { PrismaClient } from "@prisma/client";
import type { AlertPort } from "../../../../../ports/alert.ts";
import { GENESIS_HASH } from "../canonical.ts";
import { touchPlatform } from "../../firm-scope.ts";
import { currentAlerts } from "../../observability/alerts.ts";
import { log } from "../../observability/log.ts";
import { chainVerifyLine } from "../../observability/metrics.ts";
import { chainKeys, unsealedLines, verifyChain, type ChainVerdict } from "./verify.ts";

/** Every 30 minutes, in UTC (the row's interval). */
export const CHAIN_CHECK_QUEUE = "platform.audit.chain_check", CHAIN_CHECK_CRON = "*/30 * * * *";
/** Weekly, Sunday 03:17 UTC (Sample: the row says weekly, not when; a quiet hour off the half hour). */
export const CHAIN_FULL_QUEUE = "platform.audit.chain_full", CHAIN_FULL_CRON = "17 3 * * 0";
export const CHAIN_ZONE = "UTC";
/** The pseudo chain of committed lines in no chain. */
export const UNSEALED = "unsealed";

export type ChainCheckMode = "incremental" | "full";
type Reason = "gap" | "link" | "hash" | "head" | "unsealed";
type State = { chainKey: string; lastSeq: bigint; lastHash: Uint8Array; intact: boolean; fromSeq: bigint | null; toSeq: bigint | null; reason: string | null; alertedFrom: bigint | null; version: string };
type Outcome = { intact: true; lastSeq: bigint; lastHash: Buffer; read: number } | { intact: false; lastSeq: bigint; lastHash: Buffer; read: number; fromSeq: bigint; toSeq: bigint; reason: Reason };

export type ChainCheckResult = {
  mode: ChainCheckMode;
  /** Chains looked at (the 'unsealed' pseudo chain not counted). */
  chains: number;
  /** Lines read by the chain checks (an incremental run's new lines; the anchors not counted). */
  read: number;
  /** Chains not intact after this run, and those alerted by this run. */
  broken: string[];
  alerted: string[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class AuditChainChecker {
  constructor(private readonly db: PrismaClient, private readonly alerts: () => AlertPort = currentAlerts, private readonly now: () => Date = () => new Date()) {}

  /** One run. A failure to raise an alert throws after its claim is undone, so the job's retry raises it. */
  async run(mode: ChainCheckMode): Promise<ChainCheckResult> {
    await this.db.$transaction(async (tx) => { await touchPlatform(tx); });   // the run's one firm-less line (it reads every firm's lines)
    const states = new Map((await this.db.$queryRaw<State[]>`
      SELECT "chain_key" AS "chainKey", "last_seq" AS "lastSeq", "last_hash" AS "lastHash", "intact", "from_seq" AS "fromSeq", "to_seq" AS "toSeq", "reason", "alerted_from" AS "alertedFrom", "xmin"::text AS "version"
        FROM "aud_chain_check"`).map((s) => [s.chainKey, s]));
    const gone = new Set((await this.db.$queryRaw<{ k: string }[]>`
      SELECT DISTINCT e."chain_key" AS k FROM "audit_event" e
       WHERE e."chain_key" LIKE 'sample:%' AND NOT EXISTS (SELECT 1 FROM "workspace" w WHERE w."id"::text = substr(e."chain_key", 8))`).map((r) => r.k));
    // Every chain with lines, and every chain checked before that has none left now (all its lines deleted: a cut end
    // from seq 1, breaker B1); a Sample chain with no lines left is a finished reset, and a gone demo workspace's
    // leftovers are never a page.
    const live = await chainKeys(this.db);
    const keys = [...new Set([...live, ...[...states.keys()].filter((k) => k !== UNSEALED && !k.startsWith("sample:"))])].filter((k) => !gone.has(k)).sort();
    const out: ChainCheckResult = { mode, chains: keys.length, read: 0, broken: [], alerted: [] };
    for (const key of keys) {
      const st = states.get(key);
      if (mode === "incremental" && st && !st.intact) {   // known; the full pass reads it again. Its alert, if none was raised yet, now.
        out.broken.push(key);
        if (st.alertedFrom !== st.fromSeq) {
          const known: Outcome = { intact: false, read: 0, lastSeq: st.lastSeq, lastHash: Buffer.from(st.lastHash), fromSeq: st.fromSeq!, toSeq: st.toSeq!, reason: st.reason as Reason };
          if (await this.alertOnce(key, known)) out.alerted.push(key);
        }
        continue;
      }
      let o: Outcome;
      try {
        o = await this.check(key, mode, st);
        out.read += o.read;
        await this.save(key, o, mode, st);
      } catch (e) {   // one chain that cannot be checked or saved never stops the others (breaker B5); the metric says 0
        log().write("error", "audit_chain_check_failed", { error: e });
        out.broken.push(key); continue;
      }
      if (!o.intact) { out.broken.push(key); if (await this.alertOnce(key, o)) out.alerted.push(key); }
    }
    const u = await unsealedLines(this.db, 1);
    const uo: Outcome = u.count === 0 ? { intact: true, lastSeq: 0n, lastHash: Buffer.from(GENESIS_HASH), read: 0 }
      : { intact: false, lastSeq: 0n, lastHash: Buffer.from(GENESIS_HASH), read: 0, fromSeq: BigInt(u.count), toSeq: BigInt(u.count), reason: "unsealed" };   // claimed by its count: more such lines alert again
    if (u.count > 0 || states.has(UNSEALED)) await this.save(UNSEALED, uo, mode, states.get(UNSEALED));
    if (!uo.intact) { out.broken.push(UNSEALED); if (await this.alertOnce(UNSEALED, uo)) out.alerted.push(UNSEALED); }
    chainVerifyLine({ mode, ok: out.broken.length === 0, chains: out.chains, read: out.read, broken: out.broken.length });
    return out;
  }

  private async check(key: string, mode: ChainCheckMode, st: State | undefined): Promise<Outcome> {
    if (!st || (st.intact && st.lastSeq === 0n)) return outcome(await verifyChain(this.db, key));   // a break at seq 1 keeps last_seq 0 and still never heals (fresh review)
    const sample = key.startsWith("sample:");
    // A break never heals on a firm's chain or 'platform': the trail is insert-only, so a break is tampering, and a
    // chain made to look whole again (a cut end refilled, a rewritten end) stays broken (review round 2, breaker R2-3).
    // The weekly pass still reads it whole for a break further back, which alerts in its own right (breaker R2-2).
    if (!st.intact && !sample) {
      const kept: Outcome = { intact: false, read: 0, lastSeq: st.lastSeq, lastHash: Buffer.from(st.lastHash), fromSeq: st.fromSeq!, toSeq: st.toSeq!, reason: st.reason as Reason };
      if (mode !== "full") return kept;
      const v = await verifyChain(this.db, key);
      return !v.intact && v.fromSeq! < st.fromSeq! ? outcome(v) : { ...kept, read: v.read };
    }
    // The anchor: the line this chain's last run stopped at, its stored hash and its hash recomputed from the line.
    const [anchor] = await this.db.$queryRaw<{ entry_hash: Uint8Array; ok: boolean }[]>`
      SELECT e."entry_hash", e."entry_hash" = sha256(e."prev_hash" || convert_to(aud_event_canonical(e), 'UTF8')) AS ok
        FROM "audit_event" e WHERE e."chain_key" = ${key} AND e."seq" = ${st.lastSeq}`;
    const last = Buffer.from(st.lastHash);
    if (st.intact && (!anchor || !anchor.ok || !Buffer.from(anchor.entry_hash).equals(last))) {
      if (sample) return outcome(await verifyChain(this.db, key));   // the demo reset restarted it (P-571 (1))
      const head = await this.head(key);
      // The anchor gone with the head below it: lines removed from the chain's end; otherwise the anchor itself changed.
      return !anchor && head < st.lastSeq
        ? { intact: false, read: 0, lastSeq: head, lastHash: last, fromSeq: head + 1n, toSeq: st.lastSeq, reason: "head" }
        : { intact: false, read: 0, lastSeq: st.lastSeq - 1n, lastHash: last, fromSeq: st.lastSeq, toSeq: head > st.lastSeq ? head : st.lastSeq, reason: anchor ? "hash" : "gap" };
    }
    return outcome(mode === "full" ? await verifyChain(this.db, key) : await verifyChain(this.db, key, { seq: st.lastSeq, hash: last }));
  }

  private async head(key: string): Promise<bigint> {
    const [r] = await this.db.$queryRaw<{ s: bigint | null }[]>`SELECT max("seq") AS s FROM "audit_event" WHERE "chain_key" = ${key}`;
    return BigInt(r?.s ?? 0n);
  }

  /** Writes the chain's state. Intact: where the next run starts, and the break and its alert cleared. Broken: the range
   *  and reason; the last good seq is kept as it was, and alerted_from is left for alertOnce. */
  private async save(key: string, o: Outcome, mode: ChainCheckMode, st: State | undefined) {
    const at = this.now(), full = mode === "full" ? at : null;
    // Intact is written only over the row as this run read it (its row version, xmin): a break another run wrote
    // meanwhile, either way round, is never cleared (breaker B4, R2-1). A row new since the read is left too.
    if (o.intact) await this.db.$executeRaw`
      INSERT INTO "aud_chain_check" ("chain_key", "last_seq", "last_hash", "intact", "checked_at", "full_at")
      VALUES (${key}, ${o.lastSeq}, ${o.lastHash}, true, ${at}, ${full})
      ON CONFLICT ("chain_key") DO UPDATE SET "last_seq" = EXCLUDED."last_seq", "last_hash" = EXCLUDED."last_hash", "intact" = true,
        "from_seq" = NULL, "to_seq" = NULL, "reason" = NULL, "alerted_from" = NULL, "checked_at" = EXCLUDED."checked_at",
        "full_at" = coalesce(EXCLUDED."full_at", "aud_chain_check"."full_at")
       WHERE "aud_chain_check"."xmin"::text = ${st?.version ?? ""}`;
    else await this.db.$executeRaw`
      INSERT INTO "aud_chain_check" ("chain_key", "last_seq", "last_hash", "intact", "from_seq", "to_seq", "reason", "checked_at", "full_at")
      VALUES (${key}, ${o.lastSeq < 0n ? 0n : o.lastSeq}, ${o.lastHash}, false, ${o.fromSeq}, ${o.toSeq}, ${o.reason}, ${at}, ${full})
      ON CONFLICT ("chain_key") DO UPDATE SET "intact" = false, "from_seq" = EXCLUDED."from_seq", "to_seq" = EXCLUDED."to_seq",
        "reason" = EXCLUDED."reason", "checked_at" = EXCLUDED."checked_at", "full_at" = coalesce(EXCLUDED."full_at", "aud_chain_check"."full_at")`;
  }

  /** One alert per break: the run whose UPDATE claims this break's first seq raises it; any other finds it claimed. */
  private async alertOnce(key: string, o: Extract<Outcome, { intact: false }>): Promise<boolean> {
    // Unsealed lines are claimed by their count, and alert again only when it rises (review round 2, Nit 7).
    const won = key === UNSEALED
      ? await this.db.$executeRaw`UPDATE "aud_chain_check" SET "alerted_from" = ${o.fromSeq} WHERE "chain_key" = ${key} AND ("alerted_from" IS NULL OR "alerted_from" < ${o.fromSeq})`
      : await this.db.$executeRaw`UPDATE "aud_chain_check" SET "alerted_from" = ${o.fromSeq}
      WHERE "chain_key" = ${key} AND "alerted_from" IS DISTINCT FROM ${o.fromSeq}`;
    if (won !== 1) return false;
    let raised: boolean;
    try {
      raised = (await this.alerts().raise("audit_chain_break", key === UNSEALED
        ? { rule: "BR-2", entity: "audit_event", entityKey: UNSEALED, count: safe(o.toSeq) }
        : { rule: "BR-2", ...(UUID.test(key) ? { firmId: key } : {}), entity: "audit_chain", entityKey: key, fromSeq: safe(o.fromSeq), toSeq: safe(o.toSeq) })).raised;
    } catch (e) {
      await this.unclaim(key, o.fromSeq);
      throw e;
    }
    // Not raised (the adapter's repeat window, breaker B8): the claim is undone, so a later run raises it.
    if (!raised) await this.unclaim(key, o.fromSeq);
    return raised;
  }

  private async unclaim(key: string, fromSeq: bigint) {
    await this.db.$executeRaw`UPDATE "aud_chain_check" SET "alerted_from" = NULL WHERE "chain_key" = ${key} AND "alerted_from" = ${fromSeq}`;
  }
}

/** A seq as an alert number: past 2^53 it is capped (the alert's fields are safe integers, breaker B7). */
const safe = (n: bigint) => (n > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(n));

function outcome(v: ChainVerdict): Outcome {
  return v.intact ? { intact: true, lastSeq: v.lastSeq, lastHash: v.lastHash, read: v.read }
    : { intact: false, lastSeq: v.lastSeq, lastHash: v.lastHash, read: v.read, fromSeq: v.fromSeq!, toSeq: v.toSeq!, reason: v.reason! };
}
