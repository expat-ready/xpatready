// AUD-1c part 1 (map row 97; SA-11-4, AG-13-42): one audit line's canonical form, 'xr-audit-chain/1', and its hash.
// Written twice, here and as SQL (aud_event_canonical and aud_event_canonical_json, migration
// 20261202030000_audit__aud1c_hash_chain); tests/check_aud1c_chain.ts pins both on one shared vector and on random lines.
// entry_hash = SHA-256(prev_hash || UTF-8(canonicalLine(line))), prev_hash = the chain head's entry_hash (32 zero bytes
// for a chain's first line).
//
// The form: a JSON array, no spaces, in this order: the form's name, chain_key, seq, id, workspace_id, at, actor_type,
// actor, action, entity, entity_key, summary, detail, combination_id, firm_id, case_id, correlation_id,
// support_session_id. A missing value is null; uuids are lower case; `at` is UTC to the microsecond
// (2026-12-02T03:00:00.123456Z; a year past 9999 has more digits, as to_char writes it); strings are JSON.stringify's (PostgreSQL's to_json escapes the same characters the same
// way); detail is canonical JSON: every object's keys sorted by their UTF-8 bytes (PostgreSQL's COLLATE "C"), arrays in
// order, a number as JSON.stringify writes it with any exponent written out in full (1e-7 → 0.0000001, 1e+21 → 1 and 21
// zeros), which is how jsonb prints the number JavaScript sent. A number jsonb got from elsewhere in another spelling
// (1.50, written by hand in SQL) reads back as 1.5 here: the verifier recomputes in SQL, so such a line never fails the
// check; only this independent form would differ for it.
import { createHash } from "node:crypto";

export const CANONICAL_FORM = "xr-audit-chain/1";
export const GENESIS_HASH: Buffer = Buffer.alloc(32);

/** One line as the trail stores it. `at` as text in the canonical time form (the database's microseconds), read as
 *  to_char(at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'); never a Date, which has lost the microseconds (a
 *  line read through the client would hash wrong without a word: review round 1, Nit 2). */
export interface ChainLine {
  chainKey: string; seq: bigint | number | string; id: string; workspaceId: string; at: string;
  actorType: string | null; actor: string; action: string; entity: string; entityKey: string | null; summary: string;
  detail: unknown; combinationId: string | null; firmId: string | null; caseId: string | null;
  correlationId: string | null; supportSessionId: string | null;
}

const byUtf8 = (a: string, b: string) => Buffer.compare(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));

/** A JavaScript number in the spelling jsonb prints for it (no exponent). */
export function canonicalNumber(n: number): string {
  if (!Number.isFinite(n)) throw new Error(`audit canonical form: ${n} is not a JSON number`);
  const s = JSON.stringify(n);   // -0 → "0"
  const m = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(s);
  if (!m) return s;
  const [, sign, int, frac = "", exp] = m, digits = int + frac, point = int.length + Number(exp);
  if (point <= 0) return `${sign}0.${"0".repeat(-point)}${digits}`;
  if (point >= digits.length) return `${sign}${digits}${"0".repeat(point - digits.length)}`;
  return `${sign}${digits.slice(0, point)}.${digits.slice(point)}`;
}

/** detail (any JSON value) as canonical JSON. undefined inside an object is left out, as JSON.stringify does. */
export function canonicalJson(v: unknown): string {
  if (v === null || v === undefined) return "null";
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number") return canonicalNumber(v);
  if (typeof v === "boolean") return v ? "true" : "false";
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? "null" : canonicalJson(x))).join(",")}]`;
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort(byUtf8).map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(",")}}`;
  }
  throw new Error(`audit canonical form: a ${typeof v} is not a JSON value`);
}

/** The canonical time form: UTC to the microsecond. */
export function canonicalAt(at: unknown): string {
  if (typeof at !== "string" || !/^\d{4,}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(at)) throw new Error(`audit canonical form: time ${at instanceof Date ? "a Date (no microseconds)" : JSON.stringify(at)} is not UTC to the microsecond as text`);
  return at;
}

const str = (v: string | null | undefined) => (v === null || v === undefined ? "null" : JSON.stringify(v));
const low = (v: string | null | undefined) => (v === null || v === undefined ? "null" : JSON.stringify(v.toLowerCase()));

export function canonicalLine(l: ChainLine): string {
  return `[${[JSON.stringify(CANONICAL_FORM), str(l.chainKey), BigInt(l.seq).toString(), low(l.id), low(l.workspaceId), JSON.stringify(canonicalAt(l.at)),
    str(l.actorType), str(l.actor), str(l.action), str(l.entity), str(l.entityKey), str(l.summary), canonicalJson(l.detail),
    low(l.combinationId), low(l.firmId), low(l.caseId), str(l.correlationId), low(l.supportSessionId)].join(",")}]`;
}

export function entryHash(prevHash: Uint8Array, l: ChainLine): Buffer {
  if (prevHash.length !== 32) throw new Error("audit chain: prev_hash is 32 bytes");
  return createHash("sha256").update(prevHash).update(canonicalLine(l), "utf8").digest();
}
