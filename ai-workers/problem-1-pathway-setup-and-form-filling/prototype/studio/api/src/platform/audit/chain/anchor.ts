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
// never anchored; committed lines in no chain are the checker's 'unsealed'). The chains are those with lines, those our
// state table names, and those the archive's index names (`audit-chain-index/<chain>.json`, written once with a chain's
// first anchor): a chain whose every line was deleted, or respelled, is still checked against its anchor (breaker B1).
//  1. The chain's latest anchor is read from the archive itself: `audit-chain/<chain>/head-<seq, 19 digits>.json`, the
//     highest seq. Our table's last anchored seq is only where the listing starts (list's startAfter, so a run never
//     pages through the chain's whole history): a lowered seq still lists the newer anchors, and a raised one, or an
//     archive that lists no anchor at or after it, or none at all for an indexed chain, is a mismatch (breaker M2).
//  2. Check: the line at the anchored seq exists, its stored entry_hash is the anchored hash, and its content still
//     gives that hash (recomputed in the database with the trigger's canonical form). Otherwise the chain no longer
//     matches its anchored head: AlertPort's audit_chain_break (rule SA-11-5, entity audit_anchor, the anchored seq and
//     the chain's head as the range; seq numbers only, never a line's content) on every run it lasts, and an error line
//     audit_chain_anchor_mismatch each time. No de-duplication is kept in the database (its owner could forge it, breaker
//     N1; Lead 26's ruling (a) on #5054): the alert adapter's repeat window (ALERT_REPEAT_MS) spaces the pages. The check
//     runs every run whatever the table says; the chain is not anchored while it fails (a rewrite is never blessed), and
//     anchoring resumes only when the chain is restored to match.
//  3. Advance: when lines other than the audit jobs' own platform.bypass lines (this job's, the checker's) were written
//     after the anchored seq, or any line once the last anchor is 6 hours old (OWN_LINES_ANCHOR_MS), the lines from the anchor to the head are verified, linked from the anchored hash
//     (verify.ts); intact, the head is written once (put, kept ARCHIVE_YEARS, the closure copy's keep period; on staging PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS days, AUD-2s). Nothing
//     is written when the head did not move, or moved only by those jobs' own lines (so 'platform' is not anchored
//     every run by the run itself; its own lines are anchored at most 6 hours late). A segment that does not link is held (the checker raises its break).
//  4. A write (or the archive's list or read) that fails is tried 3 times in the run; still failing, AlertPort's
//     audit_write_failed (rule SA-11-5, entity audit_anchor), once for the failing spell and again each day it lasts,
//     cleared by the next run whose archive steps all succeed, and the error is logged each run: never a silent pass.
//     A key already written (another run, the same head) is read back: the same seq and hash is a success, a
//     different one is a mismatch (2).
// Not covered (SA-11-5's limit, stated): lines written after the last anchor (about 30 minutes; the audit jobs' own
// lines up to 6 hours) can be rewritten before a run anchors them; a newer anchor forged by someone who may write to the
// bucket hides the older ones from this check (only the app's task role may PutObject, AUD-2c); a database owner who
// deletes a new chain's lines and its state row between its first anchor and a failed index write; and a state row
// planted for an unknown chain makes the index read as short, so no chain gets its first anchor (loud: audit_write_failed
// on 'platform' each day and an error line each run, never silent).
// Expired, not tampered (AUD-2s, R1.97; breaker M1, Lead 36 on #5338): on a capped archive only (archive.keepDays set:
// staging, whose bucket removes each object keepDays + 1 days after it is written; the task role is denied every delete
// and the lock holds each object keepDays, so the lifecycle, oldest first, is what removes objects there):
//  * a chain's head is expired only when its anchored line is at least keepDays + 1 days old AND the chain's whole folder
//    in the archive lists nothing (round 2, breaker M1: the line's time and the hint are the database's, which its owner
//    can change; the archive's own listing is not: an older head still listed while the hinted one is gone cannot be the
//    lifecycle, oldest first, so it stays a mismatch), and never while a break is open on the chain (breaker m1);
//  * an index entry is dated by the chain's first line; index entries lapse there routinely (written once, at a first
//    anchor or after a lapse), so on a capped archive the short-index guard holds only in a chain's first keepDays + 1
//    days: the head rule above is what keeps a chain from starting afresh (review round 2, I1, stated).
// Expired: logged audit_chain_anchor_expired, the chain is verified from genesis and a fresh head and index entry are
// written. Otherwise, and always on an uncapped archive (production), a missing anchor is a mismatch (audit_chain_break).
// Not covered on a capped archive (stated): someone allowed to delete from the bucket (not the app's task role) who
// removes all of a chain's objects after their lock and keepDays + 1 days after its anchored line.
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
import { archiveKeepUntil } from "../../firm-closure/closure.ts";
import { verifyChain } from "./verify.ts";

/** Every 30 minutes, at :15 and :45 UTC (between the checker's :00 and :30; Sample: SA-11-5 says "when it has advanced"). */
export const CHAIN_ANCHOR_QUEUE = "platform.audit.chain_anchor", CHAIN_ANCHOR_CRON = "15,45 * * * *", CHAIN_ANCHOR_ZONE = "UTC";
/** Tries per archive step in one run, and the waits between them. */
export const ANCHOR_TRIES = 3;
export const ANCHOR_WAITS_MS = [500, 2000] as const;
export const ANCHOR_PREFIX = "audit-chain", ANCHOR_INDEX = "audit-chain-index";
/** A failing spell still true is raised again after a day (Sample: no source names a repeat). A mismatch is raised every run. */
export const ANCHOR_REALERT_MS = 24 * 3600_000;
/** The audit jobs' own platform.bypass lines on 'platform', which alone count as an advance only once the last anchor
 *  is OWN_LINES_ANCHOR_MS old (Sample: 6 hours, so 'platform' is anchored at most 4 times a day for them, breaker N5). */
export const OWN_LINES_ANCHOR_MS = 6 * 3600_000;
export const OWN_JOB_USES = ["job:platform.audit.chain_anchor", "job:platform.audit.chain_check", "job:platform.audit.chain_full"] as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CHAIN = /^(platform|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const MAX_SEQ = 9223372036854775807n;

/** The archive key of one chain's anchor at a seq, and of the chain's index entry. */
export const anchorKey = (chainKey: string, seq: bigint) => `${ANCHOR_PREFIX}/${chainKey}/head-${seq.toString().padStart(19, "0")}.json`;
export const indexKey = (chainKey: string) => `${ANCHOR_INDEX}/${chainKey}.json`;
/** The seq an anchor key of this chain names, or null for any other key (another folder, a nested one, another width). */
function seqOfKey(chainKey: string, key: string): bigint | null {
  const p = `${ANCHOR_PREFIX}/${chainKey}/head-`;
  if (!key.startsWith(p) || !/^\d{19}\.json$/.test(key.slice(p.length))) return null;
  const n = BigInt(key.slice(p.length, p.length + 19));
  return n >= 1n && n <= MAX_SEQ ? n : null;
}

/** What an anchor object holds: the chain, the seq and its entry_hash (hex). No line content. */
export type Anchor = { v: 1; chainKey: string; seq: string; entryHash: string; anchoredAt: string };
export const anchorBytes = (a: Anchor) => Buffer.from(JSON.stringify({ v: 1, chainKey: a.chainKey, seq: a.seq, entryHash: a.entryHash, anchoredAt: a.anchoredAt }));

function parseAnchor(chainKey: string, seq: bigint, bytes: Buffer): Anchor | null {
  try {
    const o = JSON.parse(bytes.toString("utf8")) as Anchor;
    return o?.v === 1 && o.chainKey === chainKey && typeof o.seq === "string" && /^\d{1,19}$/.test(o.seq) && BigInt(o.seq) === seq
      && typeof o.entryHash === "string" && /^[0-9a-f]{64}$/.test(o.entryHash) ? o : null;
  } catch { return null; }
}

export type AnchorRunResult = {
  /** false when no archive is bound (nothing read, nothing written). */
  on: boolean;
  chains: number;
  /** Chains whose head was written this run. */
  anchored: string[];
  /** Chains that do not match their anchored head, and those alerted by this run. */
  mismatched: string[];
  /** Chains whose archive step failed after its tries ("index" when the index could not be read), and those alerted. */
  failed: string[];
  alerted: string[];
  /** Chains not anchored because the lines since the anchor do not link (the checker's break). */
  held: string[];
};

type State = { anchoredSeq: bigint; mismatchSeq: bigint | null; mismatchAt: Date | null; failedAt: Date | null };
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
    const lines = (await this.db.$queryRaw<{ k: string }[]>`SELECT DISTINCT "chain_key" AS k FROM "audit_event" WHERE "chain_key" IS NOT NULL`).map((r) => r.k);
    const rows = await this.db.$queryRaw<{ k: string; seq: bigint }[]>`SELECT "chain_key" AS k, "anchored_seq" AS seq FROM "aud_chain_anchor"`;
    const kept = rows.map((r) => r.k);
    let indexed = new Set<string>(), alertError: unknown = null;
    try {
      indexed = new Set((await this.tries("index", () => this.archive!.list(`${ANCHOR_INDEX}/`))).map((k) => /^audit-chain-index\/([a-z0-9-]+)\.json$/.exec(k)?.[1] ?? "").filter((k) => CHAIN.test(k)));
      // An index that lacks a chain our table saw anchored is not trusted (a short or empty listing): no chain starts afresh
      // this run; on a capped archive an entry whose chain began keepDays + 1 days ago or earlier is expired instead (AUD-2s).
      for (const r of rows.filter((x) => BigInt(x.seq) > 0n && !indexed.has(x.k))) {
        if (!(await this.expired(r.k, "first"))) throw new Error(`audit anchor: the archive's index lists no entry for a chain anchored before`);
        log().write("warn", "audit_chain_anchor_expired", { chainKey: r.k, what: "index" });
      }
    } catch (e) {   // without the index a chain with no lines left could go unseen: alerted on 'platform', the others still run
      out.failed.push("index");
      log().write("error", "audit_chain_anchor_failed", { chainKey: "index", tries: ANCHOR_TRIES, error: e });
      try { if (await this.alertFailed("platform")) out.alerted.push("platform"); } catch (a) { alertError ??= a; }
    }
    const keys = [...new Set([...lines, ...kept, ...indexed])].filter((k) => CHAIN.test(k)).sort();
    out.chains = keys.length;
    for (const key of keys) {
      try {
        await this.chain(key, out.failed.includes("index") ? "unknown" : indexed.has(key), out);
      } catch (e) {
        alertError ??= e;
        log().write("error", "audit_chain_anchor_chain_failed", { chainKey: key, error: e });
      }
    }
    log().write("info", "audit_chain_anchor", { chains: out.chains, anchored: out.anchored.length, mismatched: out.mismatched.length, failed: out.failed.length, held: out.held.length });
    if (alertError) throw alertError;
    return out;
  }

  /** One chain. `indexed`: the archive's index names it, so an empty listing is a mismatch ("unknown": the index could not be read). */
  private async chain(key: string, indexed: boolean | "unknown", out: AnchorRunResult) {
    await this.db.$executeRaw`INSERT INTO "aud_chain_anchor" ("chain_key", "checked_at") VALUES (${key}, ${this.now()}) ON CONFLICT ("chain_key") DO NOTHING`;
    const [st] = await this.db.$queryRaw<State[]>`SELECT "anchored_seq" AS "anchoredSeq", "mismatch_seq" AS "mismatchSeq", "mismatch_at" AS "mismatchAt", "write_failed_at" AS "failedAt" FROM "aud_chain_anchor" WHERE "chain_key" = ${key}`;
    const hint = st ? BigInt(st.anchoredSeq) : 0n;
    let latest: Anchor | null = null, written: Anchor | null = null;
    try {
      latest = await this.tries(key, () => this.latest(key, hint, indexed, st?.mismatchSeq != null));
      if (latest && !(await this.matches(key, latest))) throw new Mismatch(BigInt(latest.seq));
      if (st?.mismatchSeq != null) await this.db.$executeRaw`UPDATE "aud_chain_anchor" SET "mismatch_seq" = NULL, "mismatch_at" = NULL WHERE "chain_key" = ${key}`;   // restored: it matches again
      const from = latest ? { seq: BigInt(latest.seq), hash: Buffer.from(latest.entryHash, "hex") } : { seq: 0n, hash: GENESIS_HASH };
      const old = !latest || this.now().getTime() - Date.parse(latest.anchoredAt) >= OWN_LINES_ANCHOR_MS || Number.isNaN(Date.parse(latest.anchoredAt));
      if (old ? (await this.headSeq(key)) > from.seq : await this.advanced(key, from.seq)) {
        const v = await verifyChain(this.db, key, from);
        if (!v.intact) { out.held.push(key); log().write("warn", "audit_chain_anchor_held", { chainKey: key, fromSeq: String(v.fromSeq) }); return; }
        if (v.lastSeq > from.seq) {
          const a: Anchor = { v: 1, chainKey: key, seq: v.lastSeq.toString(), entryHash: v.lastHash.toString("hex"), anchoredAt: this.now().toISOString() };
          await this.tries(key, () => this.write(key, a));
          written = a;
          // Recorded at once, before the index entry: an index write that fails next leaves this row naming an anchored
          // chain the index lacks, which the next run reads as a short index and heals (breaker N2).
          await this.db.$executeRaw`UPDATE "aud_chain_anchor" SET "anchored_seq" = GREATEST("anchored_seq", ${v.lastSeq}) WHERE "chain_key" = ${key}`;
        }
      }
      if ((latest || written) && indexed !== true) await this.tries(key, () => this.putOnce(indexKey(key), Buffer.from(JSON.stringify({ v: 1, chainKey: key }))));
    } catch (e) {
      if (e instanceof Mismatch) {
        out.mismatched.push(key);
        log().write("error", "audit_chain_anchor_mismatch", { chainKey: key, fromSeq: String(e.fromSeq) });   // every run it lasts, as a failure is
        if (await this.alertMismatch(key, e.fromSeq)) out.alerted.push(key);
        return;
      }
      out.failed.push(key);
      log().write("error", "audit_chain_anchor_failed", { chainKey: key, tries: ANCHOR_TRIES, error: e });
      if (await this.alertFailed(key)) out.alerted.push(key);
      return;
    }
    if (written) out.anchored.push(key);
    const keepSpell = key === "platform" && out.failed.includes("index");   // the unreadable index's spell lives on 'platform' (review 6, breaker N4)
    await this.db.$executeRaw`UPDATE "aud_chain_anchor" SET "write_failed_at" = CASE WHEN ${keepSpell} THEN "write_failed_at" ELSE NULL END, "checked_at" = ${this.now()},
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

  /** The chain's latest anchor in the archive (the highest seq at or after the hint), or null when it has none. */
  private async latest(key: string, hint: bigint, indexed: boolean | "unknown", broken = false): Promise<Anchor | null> {
    const prefix = `${ANCHOR_PREFIX}/${key}/`;
    const listed = hint > 0n ? await this.archive!.list(prefix, anchorKey(key, hint - 1n)) : await this.archive!.list(prefix);
    const bad = listed.find((k) => seqOfKey(key, k) === null);
    if (bad !== undefined) throw new Mismatch(hint > 0n ? hint : 1n);   // an object under the chain's folder that is no anchor of it
    const seqs = listed.map((k) => seqOfKey(key, k)!).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const top = seqs.at(-1);
    if (top === undefined) {
      // AUD-2s: removed by a capped archive's lifecycle, not tampered: the chain's whole folder empty, never with a break open
      if (hint > 0n && !broken && (await this.expired(key, hint)) && (await this.archive!.list(prefix)).length === 0) {
        log().write("warn", "audit_chain_anchor_expired", { chainKey: key, what: "head", seq: String(hint) });
        return null;
      }
      if (hint > 0n || indexed === true) throw new Mismatch(hint > 0n ? hint : 1n);   // anchored before, but the archive lists none (from there)
      if (indexed === "unknown") throw new Error("audit anchor: the archive's index could not be read, so a first anchor is not written");
      return null;
    }
    const o = await this.archive!.get(anchorKey(key, top));
    if (!o) throw new Error(`audit anchor: ${anchorKey(key, top)} was listed but could not be read`);
    const a = parseAnchor(key, top, o.bytes);
    if (!a) throw new Mismatch(top);
    return a;
  }

  /** AUD-2s: on a capped archive, whether the line an archive object stands for (the anchored seq, or the chain's first
   *  line) was written at least keepDays + 1 days ago, so its object may have been removed by the bucket's lifecycle.
   *  Uncapped (production), or no such line: never. */
  private async expired(key: string, seq: bigint | "first"): Promise<boolean> {
    const days = this.archive?.keepDays;
    if (typeof days !== "number") return false;
    const cutoff = new Date(this.now().getTime() - (days + 1) * 86_400_000);
    const [r] = seq === "first"
      ? await this.db.$queryRaw<{ ok: boolean }[]>`SELECT COALESCE((SELECT "at" <= ${cutoff} FROM "audit_event" WHERE "chain_key" = ${key} ORDER BY "seq" LIMIT 1), false) AS ok`
      : await this.db.$queryRaw<{ ok: boolean }[]>`SELECT EXISTS (SELECT 1 FROM "audit_event" WHERE "chain_key" = ${key} AND "seq" = ${seq} AND "at" <= ${cutoff}) AS ok`;
    return r?.ok === true;
  }

  /** The line at the anchored seq is there, holds the anchored hash, and its content still gives it. */
  private async matches(key: string, a: Anchor): Promise<boolean> {
    const [r] = await this.db.$queryRaw<{ entry_hash: Uint8Array; ok: boolean }[]>`
      SELECT e."entry_hash", e."entry_hash" = sha256(e."prev_hash" || convert_to(aud_event_canonical(e), 'UTF8')) AS ok
        FROM "audit_event" e WHERE e."chain_key" = ${key} AND e."seq" = ${BigInt(a.seq)}`;
    return !!r && r.ok === true && Buffer.from(r.entry_hash).toString("hex") === a.entryHash;
  }

  /** A line after `seq` that is not one of the audit jobs' own platform.bypass lines. */
  private async advanced(key: string, seq: bigint): Promise<boolean> {
    const [r] = await this.db.$queryRaw<{ n: boolean }[]>`SELECT EXISTS (SELECT 1 FROM "audit_event" WHERE "chain_key" = ${key} AND "seq" > ${seq}
      AND NOT ("action" = 'platform.bypass' AND "firm_id" IS NULL AND "entity_key" = ANY(${[...OWN_JOB_USES]}::text[]))) AS n`;
    return r?.n === true;
  }

  private async headSeq(key: string): Promise<bigint> {
    const [r] = await this.db.$queryRaw<{ s: bigint | null }[]>`SELECT max("seq") AS s FROM "audit_event" WHERE "chain_key" = ${key}`;
    return BigInt(r?.s ?? 0n);
  }

  /** Writes a key once; a key already there is left as it is (the index entry). */
  private async putOnce(k: string, bytes: Buffer) {
    try { await this.archive!.put(k, bytes, archiveKeepUntil(this.archive!, this.now())); } catch (e) { if (!(e instanceof ArchiveKeyExists)) throw e; }
  }

  /** Writes the anchor once. A key already written is read back: the same seq and hash is done; another is a mismatch. */
  private async write(key: string, a: Anchor) {
    const seq = BigInt(a.seq), k = anchorKey(key, seq);
    try {
      await this.archive!.put(k, anchorBytes(a), archiveKeepUntil(this.archive!, this.now()));
    } catch (e) {
      if (!(e instanceof ArchiveKeyExists)) throw e;
      const o = await this.archive!.get(k), there = o ? parseAnchor(key, seq, o.bytes) : null;
      if (!there || there.entryHash !== a.entryHash) throw new Mismatch(seq);
    }
  }

  private detail(key: string) { return { rule: "SA-11-5", ...(UUID.test(key) ? { firmId: key } : {}), entity: "audit_anchor", entityKey: key }; }

  /** A mismatch is raised on every run it lasts: no de-duplication is kept in the database, whose owner could forge it
   *  (breaker N1, Lead 26's ruling (a) on #5054); the alert adapter's repeat window (ALERT_REPEAT_MS) spaces the pages. The
   *  row's mismatch_seq and mismatch_at only record what the last run saw. An alert that could not be raised throws. */
  private async alertMismatch(key: string, fromSeq: bigint): Promise<boolean> {
    const at = this.now();
    await this.db.$executeRaw`UPDATE "aud_chain_anchor" SET "mismatch_seq" = ${fromSeq}, "mismatch_at" = ${at}, "checked_at" = ${at} WHERE "chain_key" = ${key}`;
    const head = await this.headSeq(key);
    return (await this.alerts().raise("audit_chain_break", { ...this.detail(key), fromSeq: safe(fromSeq), toSeq: safe(head > fromSeq ? head : fromSeq) })).raised;
  }

  /** One alert per failing spell, and again each day it lasts; cleared by the next run whose archive steps succeed. */
  private async alertFailed(key: string): Promise<boolean> {
    const at = this.now(), stale = new Date(at.getTime() - ANCHOR_REALERT_MS);
    await this.db.$executeRaw`INSERT INTO "aud_chain_anchor" ("chain_key", "checked_at") VALUES (${key}, ${at}) ON CONFLICT ("chain_key") DO NOTHING`;
    const won = await this.db.$executeRaw`UPDATE "aud_chain_anchor" SET "write_failed_at" = ${at}, "checked_at" = ${at}
      WHERE "chain_key" = ${key} AND ("write_failed_at" IS NULL OR "write_failed_at" <= ${stale} OR "write_failed_at" > ${at})`;
    if (won !== 1 && await this.claimed(key, stale, at)) return false;
    return this.raise(() => this.alerts().raise("audit_write_failed", { ...this.detail(key), count: ANCHOR_TRIES }),
      () => this.db.$executeRaw`UPDATE "aud_chain_anchor" SET "write_failed_at" = NULL WHERE "chain_key" = ${key} AND "write_failed_at" = ${at}`);
  }

  /** The row holds a live failing-spell claim stamped inside the last day (a claim a trigger swallowed is none). A write
   *  failure is not tampering, so this claim may space its alerts; a forged one still leaves an error line every run. */
  private async claimed(key: string, stale: Date, at: Date): Promise<boolean> {
    const [r] = await this.db.$queryRaw<{ ok: boolean }[]>`SELECT "write_failed_at" > ${stale} AND "write_failed_at" <= ${at} AS ok FROM "aud_chain_anchor" WHERE "chain_key" = ${key}`;
    return r?.ok === true;
  }

  /** Raises; a throw or a repeat-window answer undoes the claim (so a later run raises it), and a throw is passed on. */
  private async raise(go: () => Promise<{ raised: boolean }>, unclaim: () => Promise<number>): Promise<boolean> {
    let raised: boolean;
    try { raised = (await go()).raised; } catch (e) { await unclaim(); throw e; }
    if (!raised) await unclaim();
    return raised;
  }
}

/** A seq as an alert number: past 2^53 it is capped (the alert's fields are safe integers). */
const safe = (n: bigint) => (n > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(n));
