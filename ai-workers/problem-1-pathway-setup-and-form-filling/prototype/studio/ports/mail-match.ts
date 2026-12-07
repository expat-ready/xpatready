// PF-19mi part 1 (R1.52, map row 52; AG-10-10, AG-10-12, AG-10-69, SA-11-37): MailMatchPort, how a module tells the
// mailbox sync which of its records an incoming email belongs to. zod and types only (case-side contract v0.1 §1 rule 3):
// no Prisma, Nest or app import.
//
// The order (AG-10-10, AI off; AG-10-39 "deterministic matching with AI off is the rule"):
//  1. thread: the provider thread or In-Reply-To ties the email to one already filed → that record (the sync's own rule,
//     api/src/platform/messages/mailbox/sync/sync.ts);
//  2. a reference in the subject and 3. addresses of people linked to a case: the case side's matcher (not built here;
//     a case-side lane registers it);
//  the front office registers its leads' and prospects' addresses (api/src/front-office/mail-match/); an address a
//  person linked from Unmatched ("Add this address to [record]?") is the sync's own "learned-address" rule.
//  Every module's candidates are pooled: exactly one record → filed; several → Unmatched with all of them suggested
//  ("duplicate beats a miss", AG16-60); none → Unmatched (a firm mailbox) or not brought in (a personal one, AG-10-69
//  rule 4). The email's domain is never used (AG-10-10 rule 6): a matcher gets whole addresses only.
//
// What every matcher promises:
//  * it reads only the firm it is given and answers records of its own kinds only;
//  * it compares whole addresses, lower case (never a domain, never a name);
//  * it never logs the addresses or the subject (SA-11-37) and never writes anything.
import { z } from "zod";

/** A record kind as msg_email.filed_kind and msg_address_link.record_kind hold it: `fo-lead`, `fo-prospect`, `case`. */
export const MailRecordKind = z.string().max(64).regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, "a record kind: lower-case words joined by -");
/** A matching rule's name as msg_email.filed_rule holds it (the audit names it; never content). */
export const MailRuleName = MailRecordKind;
const Uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "a uuid").transform((v) => v.toLowerCase());

/** One record an email can be filed to (AG-10-69 rule 1: one record, never people). */
export const MailRecord = z.strictObject({ kind: MailRecordKind, id: Uuid });
export type MailRecord = z.infer<typeof MailRecord>;

/** What a matcher is asked: the firm, and the email's outside addresses (sender and recipients, the firm's own connected
 *  mailboxes left out), whole and lower case. The subject is given only for the case side's subject-reference rule. */
export type MailMatchQuery = { firmId: string; addresses: readonly string[]; subject: string | null };

/** One candidate a matcher found, with the rule that found it. */
export const MailCandidate = z.strictObject({ record: MailRecord, rule: MailRuleName });
export type MailCandidate = z.infer<typeof MailCandidate>;

/** PF-19ms (challenge M3): who is asking to see records: the firm, the person and their permission keys. */
export type MailViewer = { firmId: string; staffId: string; keys: readonly string[] };
/** A record the viewer may open, with the words a screen shows for it ("Prospect · Client A (P-0001)"). */
export type MailRecordLabel = { record: MailRecord; label: string };

export interface MailMatcher {
  /** The record kinds this module owns (a link from Unmatched to one of them asks this matcher whether it exists). */
  readonly kinds: readonly string[];
  /** Every record of this module the email fits, each once. */
  match(q: MailMatchQuery): Promise<MailCandidate[]>;
  /** Whether the record is one of the firm's own (a link from Unmatched names only a real record of the firm). */
  exists(firmId: string, record: MailRecord): Promise<boolean>;
  /** Which of these records of its own kinds are still open, so an address learned for one files to it only while it is
   *  (AG-10-10 rule 3 "exactly one open case"; edge case "an address linked to a closed case only → Unmatched"). */
  open(firmId: string, records: readonly MailRecord[]): Promise<MailRecord[]>;
  /** PF-19mi part 3 (AG-10-11, AG-10-69's ladder): who owns this record of its own kinds now (a staff id; null when it
   *  has none), the notification kind its rung sends (AG-10-69 rule 9: `lead-replied` on the lead and prospect rungs,
   *  `new-inbound-message` otherwise) and the item that names the record (kinds of ports/notifications.ts). Optional: a
   *  module without it notifies nobody when its records are filed to. */
  owner?(firmId: string, record: MailRecord): Promise<MailOwner | null>;
  /** PF-19ms (challenge M3): which of these records of its own kinds the viewer may open, by the module's own read rule
   *  (its show key and own-versus-all), each with its label, in the order given; any other is left out. Unmatched's
   *  suggestions, its link and a record's email thread all ask this one call. */
  visible(viewer: MailViewer, records: readonly MailRecord[]): Promise<MailRecordLabel[]>;
}

/** A record's owner as a matcher answers it: the staff member, the notification kind to send, and the item kind naming the record. */
export type MailOwner = { staffId: string; notice: string; itemKind: string };

export interface MailMatchPort {
  /** Adds a module's matcher; one per module, and a record kind belongs to one module only. */
  register(module: string, matcher: MailMatcher): void;
}

/** How the candidates decide (pure): one record → filed by that rule; several → Unmatched with each suggested. */
export type MailDecision = { outcome: "filed"; record: MailRecord; rule: string } | { outcome: "unmatched"; suggestions: MailRecord[] };
/** At most this many suggestions are kept (msg_unmatched's check allows 20). */
export const MAX_SUGGESTIONS = 20;
export function decide(candidates: readonly MailCandidate[]): MailDecision {
  const seen = new Map<string, MailCandidate>();
  for (const c of candidates) { const p = MailCandidate.parse(c), k = `${p.record.kind}:${p.record.id}`; if (!seen.has(k)) seen.set(k, p); }
  const all = [...seen.values()];
  if (all.length === 1) return { outcome: "filed", record: all[0].record, rule: all[0].rule };
  return { outcome: "unmatched", suggestions: all.slice(0, MAX_SUGGESTIONS).map((c) => c.record) };
}

/** An address as matching compares it: trimmed, lower case, the display name dropped ("A <a@x.example>" → "a@x.example");
 *  null when it is not one address. */
export function mailAddress(v: string): string | null {
  const inner = /<([^<>\s]+)>\s*$/.exec(v)?.[1] ?? v;
  const a = inner.normalize("NFC").trim().toLowerCase();
  if (/[\u0000-\u001f\u007f]/.test(a)) return null;
  return /^[^\s@<>()",;]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(a) && a.length <= 320 ? a : null;
}

/** A matcher registry: what the sync asks. Throws on a second matcher for a module or a kind already owned. */
export class MailMatchRegistry implements MailMatchPort {
  private readonly byModule = new Map<string, MailMatcher>();
  register(module: string, matcher: MailMatcher): void {
    if (!/^[a-z][a-z0-9-]{0,40}$/.test(module)) throw new Error(`mail-match: "${module}" is not a module name`);
    if (this.byModule.has(module)) throw new Error(`mail-match: ${module} already has a matcher`);
    for (const k of matcher.kinds) {
      MailRecordKind.parse(k);
      for (const [m, x] of this.byModule) if (x.kinds.includes(k)) throw new Error(`mail-match: ${k} already belongs to ${m}`);
    }
    this.byModule.set(module, matcher);
  }
  matchers(): MailMatcher[] { return [...this.byModule.values()]; }
  ownerOf(kind: string): MailMatcher | null { return [...this.byModule.values()].find((m) => m.kinds.includes(kind)) ?? null; }
  /** PF-19ms: the records the viewer may open, each asked of the module that owns its kind, in the order given (a kind
   *  no module owns is left out). */
  async visible(viewer: MailViewer, records: readonly MailRecord[]): Promise<MailRecordLabel[]> {
    const out = new Map<string, MailRecordLabel>();
    for (const m of this.byModule.values()) {
      const mine = records.filter((r) => m.kinds.includes(r.kind));
      if (mine.length) for (const v of await m.visible(viewer, mine)) out.set(`${v.record.kind}:${v.record.id}`, v);
    }
    return records.map((r) => out.get(`${r.kind}:${r.id}`)).filter((v): v is MailRecordLabel => !!v);
  }
}

/** A matcher for tests: answers from a fixed address book. */
export function fakeMailMatcher(kinds: readonly string[], book: Record<string, MailRecord[]>, rule = "fake-address"): MailMatcher {
  return {
    kinds,
    async match(q) { return q.addresses.flatMap((a) => (book[a] ?? []).map((record) => ({ record, rule }))); },
    async exists(_f, r) { return Object.values(book).some((rs) => rs.some((x) => x.kind === r.kind && x.id === r.id)); },
    async open(_f, rs) { return rs.filter((r) => Object.values(book).some((xs) => xs.some((x) => x.kind === r.kind && x.id === r.id))); },
    async visible(_v, rs) { return rs.filter((r) => Object.values(book).some((xs) => xs.some((x) => x.kind === r.kind && x.id === r.id))).map((record) => ({ record, label: `${record.kind} ${record.id.slice(0, 8)}` })); },
  };
}
