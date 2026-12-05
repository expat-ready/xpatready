// QA-844 (map row 97, R1.97; SA-11-5, NFR5-08): the audit chain's head anchored in the write-once archive (AUD-2's
// AuditArchivePort: S3 with Object Lock in compliance mode, AUD-2c's bucket; the in-memory fake in CI) whenever it has
// advanced past the last anchor, and every chain checked against its anchored head. A platform cron job on PF-14's
// runner (features/audit-chain-anchor.ts), every 30 minutes between the checker's runs.
//
// Why: the checker (checker.ts) recomputes every line's hash, so a line changed in place breaks the chain; but a chain
// rewritten from some line to its end with fresh hashes is whole again to it. The anchor is the hash the archive holds
// and nobody can change or delete inside its keep period: a rewrite that reaches an anchored line changes that line's
// hash, and the next run raises it.
//
// Each run, for each firm's chain and 'platform' (a Sample demo chain restarts at each demo reset, P-571 (1), and is
// never anchored; committed lines in no chain are the checker's 'unsealed'):
//  1. The chain's latest anchor is read from the archive itself (never from our own table, which a rewrite could
//     change too): `audit-chain/<chain>/head-<seq, 19 digits>.json`, the highest seq.
//  2. Check: the line at the anchored seq exists, its stored entry_hash is the anchored hash, and its content still
//     gives that hash (recomputed in the database with the trigger's canonical form). Otherwise the chain no longer
//     matches its anchored head: AlertPort's audit_chain_break once (rule SA-11-5, entity audit_anchor, the anchored seq
//     and the chain's head as the range; seq numbers only, never a line's content), and the chain is never anchored
//     again until a person clears its state (a rewrite is never blessed by a new anchor; as the checker, it never heals).
//  3. Advance: when the chain's head is past the anchored seq, the lines from the anchor to the head are verified,
//     linked from the anchored hash (verify.ts); intact, the head is written once (put, kept ARCHIVE_YEARS, the
//     closure copy's keep period), and nothing is written when the head did not move. A segment that does not link is
//     not anchored (the checker raises its break).
//  4. A write (or the archive's list or read) that fails is tried 3 times in the run; still failing, AlertPort's
//     audit_write_failed once for that failing spell (rule SA-11-5, entity audit_anchor), cleared at the next write
//     that succeeds, and the error is logged each run: never a silent pass. The next run (30 minutes) tries again.
//     A key already written (another run, the same head) is read back: the same seq and hash is a success, a different
//     one is a mismatch (2).
// The archive unset (PLATFORM_AUDIT_ARCHIVE_BUCKET, local copies and CI's server) logs audit_chain_anchor_off each run.
// Reading every firm's lines crosses the firm walls: the job runs on its declared bypass use (anchor.bypass.ts, audit
// "platform") and writes its one firm-less platform.bypass line first.
import type { PrismaClient } from "@prisma/client";
import type { AlertPort } from "../../../../../ports/alert.ts";
import { ArchiveKeyExists, type AuditArchivePort } from "../../../../../ports/audit-archive.ts";
import { GENESIS_HASH } from "../canonical.ts";
import { touchPlatform } from "../../firm-scope.ts";
import { currentAlerts } from "../../observability/alerts.ts";
import { log } from "../../observability/log.ts";
import { addYears, ARCHIVE_YEARS } from "../../firm-closure/closure.ts";
import { verifyChain } from "./verify.ts";

/** Every 30 minutes, at :15 and :45 UTC (between the checker's :00 and :30; Sample: SA-11-5 says "when it has advanced"). */
export const CHAIN_ANCHOR_QUEUE = "platform.audit.chain_anchor", CHAIN_ANCHOR_CRON = "15,45 * * * *", CHAIN_ANCHOR_ZONE = "UTC";
/** Tries per archive step in one run, and the waits between them. */
export const ANCHOR_TRIES = 3;
export const ANCHOR_WAITS_MS = [500, 2000] as const;
export const ANCHOR_PREFIX = "audit-chain";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEAD_KEY = /\/head-(\d{19})\.json$/;

/** The archive key of one chain's anchor at a seq. */
export const anchorKey = (chainKey: string, seq: bigint) => `${ANCHOR_PREFIX}/${chainKey}/head-${seq.toString().padStart(19, "0")}.json`;

/** What an anchor object holds: the chain, the seq and its entry_hash (hex). No line content. */
export type Anchor = { v: 1; chainKey: string; seq: string; entryHash: string; anchoredAt: string };
export const anchorBytes = (a: Anchor) => Buffer.from(JSON.stringify({ v: 1, chainKey: a.chainKey, seq: a.seq, entryHash: a.entryHash, anchoredAt: a.anchoredAt }));

function parseAnchor(chainKey: string, key: string, bytes: Buffer): Anchor | null {
  try {
    const o = JSON.parse(bytes.toString("utf8")) as Anchor, m = HEAD_KEY.exec(key);
    return o?.v === 1 && o.chainKey === chainKey && typeof o.seq === "string" && /^\d{1,19}$/.test(o.seq) && m && BigInt(m[1]!) === BigInt(o.seq)
      && typeof o.entryHash === "string" && /^[0-9a-f]{64}$/.test(o.entryHash) ? o : null;
  } catch { return null; }
}

export type AnchorRunResult = {
  /** false when no archive is bound (nothing read, nothing written). */
  on: boolean;
  chains: number;
  /** Chains whose head was written this run. */
  anchored: string[];
  /** Chains that no longer match their anchored head (this run or before), and those alerted by this run. */
  mismatched: string[];
  /** Chains whose archive step failed after its tries, and those alerted by this run. */
  failed: string[];
  alerted: string[];
  /** Chains not anchored because the lines since the anchor do not link (the checker's break). */
  held: string[];
};

class Mismatch extends Error { constructor(readonly fromSeq: bigint) { super("audit anchor: the chain does not match its anchored head"); } }

export class AuditChainAnchor {
  constructor(
    private readonly db: PrismaClient,
    private readonly archive: AuditArchivePort | null,
    private readonly alerts: () => AlertPort = currentAlerts,
    private readonly now: () => Date = () => new Date(),
    private readonly sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
  ) {}

  /** One run. An alert that could not be raised throws at the end, after its claim is undone, so the job's retry raises it. */
  async run(): Promise<AnchorRunResult> {
    const out: AnchorRunResult = { on: this.archive !== null, chains: 0, anchored: [], mismatched: [], failed: [], alerted: [], held: [] };
    if (!this.archive) { log().write("warn", "audit_chain_anchor_off", { reason: "PLATFORM_AUDIT_ARCHIVE_BUCKET unset: no write-once archive bound" }); return out; }
    await this.db.$transaction(async (tx) => { await touchPlatform(tx); });   // the run's one firm-less line (it reads every firm's chain)
    const keys = (await this.db.$queryRaw<{ k: string }[]>`
      SELECT DISTINCT "chain_key" AS k FROM "audit_event" WHERE "chain_key" IS NOT NULL ORDER BY 1`).map((r) => r.k)
      .filter((k) => k === "platform" || UUID.test(k));
    out.chains = keys.length;
    let alertError: unknown = null;
    for (const key of keys) {
      try {
        await this.chain(key, out);
      } catch (e) {
        alertError ??= e;
        log().write("error", "audit_chain_anchor_alert_failed", { error: e });
      }
    }
    log().write("info", "audit_chain_anchor", { chains: out.chains, anchored: out.anchored.length, mismatched: out.mismatched.length, failed: out.failed.length, held: out.held.length });
    if (alertError) throw alertError;
    return out;
  }

  private async chain(key: string, out: AnchorRunResult) {
    await this.db.$executeRaw`INSERT INTO "aud_chain_anchor" ("chain_key", "checked_at") VALUES (${key}, ${this.now()}) ON CONFLICT ("chain_key") DO NOTHING`;
    const [st] = await this.db.$queryRaw<{ mismatchSeq: bigint | null }[]>`SELECT "mismatch_seq" AS "mismatchSeq" FROM "aud_chain_anchor" WHERE "chain_key" = ${key}`;
    if (st?.mismatchSeq != null) { out.mismatched.push(key); return; }   // known and alerted; never anchored again until cleared
    let latest: Anchor | null, written: Anchor | null = null;
    try {
      latest = await this.tries(key, () => this.latest(key));
      if (latest && !(await this.matches(key, latest))) throw new Mismatch(BigInt(latest.seq));
      const from = latest ? { seq: BigInt(latest.seq), hash: Buffer.from(latest.entryHash, "hex") } : { seq: 0n, hash: GENESIS_HASH };
      const head = await this.headSeq(key);
      if (head > from.seq) {
        const v = await verifyChain(this.db, key, from);
        if (!v.intact) { out.held.push(key); log().write("warn", "audit_chain_anchor_held", { chainKey: key, fromSeq: String(v.fromSeq) }); }
        else if (v.lastSeq > from.seq) {
          const a: Anchor = { v: 1, chainKey: key, seq: v.lastSeq.toString(), entryHash: v.lastHash.toString("hex"), anchoredAt: this.now().toISOString() };
          await this.tries(key, () => this.write(key, a));
          written = a;
        }
      }
    } catch (e) {
      if (e instanceof Mismatch) {
        out.mismatched.push(key);
        if (await this.alertMismatch(key, e.fromSeq)) out.alerted.push(key);
        return;
      }
      out.failed.push(key);
      log().write("error", "audit_chain_anchor_failed", { chainKey: key, tries: ANCHOR_TRIES, error: e });
      if (await this.alertFailed(key)) out.alerted.push(key);
      return;
    }
    if (written) out.anchored.push(key);
    await this.db.$executeRaw`UPDATE "aud_chain_anchor" SET "write_failed_at" = NULL, "checked_at" = ${this.now()},
      "anchored_seq" = GREATEST("anchored_seq", ${BigInt(written?.seq ?? latest?.seq ?? "0")}) WHERE "chain_key" = ${key}`;
  }

  /** An archive step, tried ANCHOR_TRIES times. A mismatch is an answer, not a failure: never retried. */
  private async tries<T>(key: string, step: () => Promise<T>): Promise<T> {
    for (let i = 1; ; i++) {
      try { return await step(); } catch (e) {
        if (e instanceof Mismatch || i >= ANCHOR_TRIES) throw e;
        log().write("warn", "audit_chain_anchor_retry", { chainKey: key, try: i, error: e });
        await this.sleep(ANCHOR_WAITS_MS[i - 1] ?? ANCHOR_WAITS_MS.at(-1)!);
      }
    }
  }

  /** The chain's latest anchor in the archive (the highest seq), or null. An object that does not read as an anchor is a mismatch. */
  private async latest(key: string): Promise<Anchor | null> {
    const keys = (await this.archive!.list(`${ANCHOR_PREFIX}/${key}/`)).filter((k) => HEAD_KEY.test(k)).sort();
    const last = keys.at(-1);
    if (!last) return null;
    const o = await this.archive!.get(last);
    if (!o) throw new Error(`audit anchor: ${last} was listed but could not be read`);
    const a = parseAnchor(key, last, o.bytes);
    if (!a) throw new Mismatch(BigInt(HEAD_KEY.exec(last)![1]!));
    return a;
  }

  /** The line at the anchored seq is there, holds the anchored hash, and its content still gives it. */
  private async matches(key: string, a: Anchor): Promise<boolean> {
    const [r] = await this.db.$queryRaw<{ entry_hash: Uint8Array; ok: boolean }[]>`
      SELECT e."entry_hash", e."entry_hash" = sha256(e."prev_hash" || convert_to(aud_event_canonical(e), 'UTF8')) AS ok
        FROM "audit_event" e WHERE e."chain_key" = ${key} AND e."seq" = ${BigInt(a.seq)}`;
    return !!r && r.ok === true && Buffer.from(r.entry_hash).toString("hex") === a.entryHash;
  }

  private async headSeq(key: string): Promise<bigint> {
    const [r] = await this.db.$queryRaw<{ s: bigint | null }[]>`SELECT max("seq") AS s FROM "audit_event" WHERE "chain_key" = ${key}`;
    return BigInt(r?.s ?? 0n);
  }

  /** Writes the anchor once. A key already written is read back: the same seq and hash is done; another is a mismatch. */
  private async write(key: string, a: Anchor) {
    const k = anchorKey(key, BigInt(a.seq));
    try {
      await this.archive!.put(k, anchorBytes(a), addYears(this.now(), ARCHIVE_YEARS));
    } catch (e) {
      if (!(e instanceof ArchiveKeyExists)) throw e;
      const o = await this.archive!.get(k), there = o ? parseAnchor(key, k, o.bytes) : null;
      if (!there || there.entryHash !== a.entryHash) throw new Mismatch(BigInt(a.seq));
    }
  }

  private detail(key: string) { return { rule: "SA-11-5", ...(UUID.test(key) ? { firmId: key } : {}), entity: "audit_anchor", entityKey: key }; }

  /** One alert per mismatch: the run whose UPDATE claims it raises it. */
  private async alertMismatch(key: string, fromSeq: bigint): Promise<boolean> {
    const won = await this.db.$executeRaw`UPDATE "aud_chain_anchor" SET "mismatch_seq" = ${fromSeq}, "checked_at" = ${this.now()} WHERE "chain_key" = ${key} AND "mismatch_seq" IS NULL`;
    if (won !== 1) return false;
    const head = await this.headSeq(key);
    return this.raise(key, () => this.alerts().raise("audit_chain_break", { ...this.detail(key), fromSeq: safe(fromSeq), toSeq: safe(head > fromSeq ? head : fromSeq) }),
      () => this.db.$executeRaw`UPDATE "aud_chain_anchor" SET "mismatch_seq" = NULL WHERE "chain_key" = ${key} AND "mismatch_seq" = ${fromSeq}`);
  }

  /** One alert per failing spell: cleared by the next write that succeeds. */
  private async alertFailed(key: string): Promise<boolean> {
    const at = this.now();
    const won = await this.db.$executeRaw`UPDATE "aud_chain_anchor" SET "write_failed_at" = ${at}, "checked_at" = ${at} WHERE "chain_key" = ${key} AND "write_failed_at" IS NULL`;
    if (won !== 1) return false;
    return this.raise(key, () => this.alerts().raise("audit_write_failed", { ...this.detail(key), count: ANCHOR_TRIES }),
      () => this.db.$executeRaw`UPDATE "aud_chain_anchor" SET "write_failed_at" = NULL WHERE "chain_key" = ${key} AND "write_failed_at" = ${at}`);
  }

  /** Raises; a throw or a repeat-window answer undoes the claim (so a later run raises it), and a throw is passed on. */
  private async raise(_key: string, go: () => Promise<{ raised: boolean }>, unclaim: () => Promise<number>): Promise<boolean> {
    let raised: boolean;
    try { raised = (await go()).raised; } catch (e) { await unclaim(); throw e; }
    if (!raised) await unclaim();
    return raised;
  }
}

/** A seq as an alert number: past 2^53 it is capped (the alert's fields are safe integers). */
const safe = (n: bigint) => (n > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(n));
