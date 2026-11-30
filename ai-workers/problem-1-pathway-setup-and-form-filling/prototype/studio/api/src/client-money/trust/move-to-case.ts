// FO-7tm (R1.58 W3; BACKLOG FO-7tm; FO-7t's sources AG-6-59..62, -69; P-607, P-694; legal reading Unconfirmed: no
// counsel): move a client's money held before a case to one of that client's cases. Nothing leaves trust: the move is
// FO-7ts part 2's pair of MOVE_TO_CASE entries, − on the person with no case and + on the case naming the − half
// (moved_from_entry_id), written in one transaction with one audit line, under the person's trust lock
// (money_trust_lock, FO-7lk's one order), so two moves at once read the same truth and the second sees the first.
// * Available = what the person holds before a case in the currency, never more than their whole balance (a reversal
//   elsewhere can leave it lower: P-634, P-694), so no move takes trust below zero (P-607). The database keeps the same
//   rule (money_trust_entry_write); the check here comes first only so a person reads "Only CAD 400.00 is available".
// * The case: one the caller sees (MoneyVisibilityPort, C5: 404) and of this person (case_client's front-office link,
//   read through CS-MV1's caseLinks: 422). The person: of the firm (404) and seen by the caller (404).
// * The idempotency key (required) names the − half: its id is derived from the firm and the key, so the same key twice
//   writes once (the second answers the move already made, 200) and a key used for another move is 409 KEY_USED. No
//   schema: the id is the entry's own primary key. The key matches the money (person, case, currency, amount), not the
//   reason: a retry with other words answers the move already made, whose audit line keeps the first reason (break N1).
// * The reason (required) is kept on the audit line: the ledger's reason column is for refunds and corrections only
//   (money_trust_entry_reason_check).
// * Trust that does not show (not YES, nothing held) → 404, as every trust route. Trust NO with money held still moves:
//   a move brings no money in.
import { createHash } from "node:crypto";
import { HttpException } from "@nestjs/common";
import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { AuditPort } from "../../../../ports/audit.ts";
import { MINOR_MAX, MoneyCurrency } from "../../../../ports/client-money.ts";
import type { MoneyVisibility } from "../../../../ports/money-visibility.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { problem, type StaffContext } from "../../platform/identity/keys.ts";
import { MONEY, UUID, badField, notFound, parse } from "../invoices/drafts.ts";
import { liveParty } from "../live-party.ts";
import { trustShows } from "../reads/common.ts";
import { labelsOf } from "../reads/parties.ts";
import { caseLinks } from "../visibility-adapter.ts";
import { partyOf } from "./service.ts";

type Tx = Prisma.TransactionClient;
const refuse = (code: string, detail: string, extra: Record<string, unknown> = {}): never => problem(409, "Not possible now", detail, { code, ...extra });
const id = (what: string) => z.string().regex(UUID, `${what} is not an id.`).transform((v) => v.toLowerCase());

export const MoveIn = z.strictObject({
  personId: id("The person"), caseId: id("The case"), currency: MoneyCurrency,
  amountMinor: z.number({ error: "The amount (in cents) must be a whole number." }).int("The amount (in cents) must be a whole number.").min(1, "The amount is at least 1 cent.").max(MINOR_MAX, `The amount is at most ${MONEY(MINOR_MAX)}.`),
  reason: z.string().trim().min(1, "The reason is needed.").max(200, "At most 200 characters.").refine((v) => ![...v].some((ch) => { const c = ch.codePointAt(0)!; return c < 0x20 || c === 0x7f || c === 0x2028 || c === 0x2029; }), "One line, no tabs or control characters."),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9:._-]{8,200}$/, "8 to 200 letters, numbers, or : . _ -"),
});
export const CasesQuery = z.strictObject({ personId: id("The person") });

export type MoveView = { fromEntryId: string; toEntryId: string; personId: string; caseId: string; amountMinor: number; currency: string; beforeCaseMinor: number; onCaseMinor: number; replayed: boolean };

/** The − half's id: a v4-shaped uuid from sha256(firm, key), so one key in a firm names one move. */
export const moveEntryId = (firmId: string, key: string) => {
  const h = createHash("sha256").update(`fo7tm-move-to-case\u0000${firmId.toLowerCase()}\u0000${key}`).digest();
  h[6] = (h[6] & 0x0f) | 0x40; h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
};

export class TrustMoveToCase {
  constructor(private readonly db: PrismaClient, private readonly audit: AuditPort<Tx>, private readonly scopeOf: (ctx: StaffContext) => Promise<MoneyVisibility>) {}

  /** GET /trust/moves-to-case/cases?personId=: the person's cases the caller sees, with their case numbers (the
   *  "Move to a case" picker). Trust that does not show, a person not of the firm or not seen: 404. */
  async cases(ctx: StaffContext, query: unknown) {
    const q = parse(CasesQuery, query), f = firmScope(ctx.firmId).firmId, seen = await this.scopeOf(ctx);
    if (!(await trustShows(this.db as unknown as Tx, f))) notFound("trust record");
    const who = await partyOf(this.db, f, q);
    if (!seen.parties.includes(who.id)) notFound("person");
    await this.db.$transaction((tx) => liveParty(tx, f, who.id, seen));   // break N2: a merged-away client offers no case (409 PARTY_MERGED)
    const rows = seen.cases.length ? await this.db.$queryRaw<{ case_id: string }[]>`select l.case_id::text as case_id from (${caseLinks(f)}) l
      where l.pid = ${who.id}::uuid and l.case_id = any(${seen.cases}::uuid[]) order by l.case_id` : [];
    const labels = await labelsOf(this.db, f, rows.map((r) => ({ personId: null, companyId: null, caseId: r.case_id })));
    return { items: rows.map((r, i) => ({ caseId: r.case_id, caseLabel: labels[i].caseLabel })).sort((a, b) => (a.caseLabel ?? "").localeCompare(b.caseLabel ?? "")) };
  }

  /** POST /trust/moves-to-case. 201 for a new move, 200 (replayed) for the same idempotency key again. */
  async move(ctx: StaffContext, body: unknown): Promise<MoveView> {
    const m = parse(MoveIn, body);
    const seen = await this.scopeOf(ctx);   // read before the transaction (FO-7t's breaker r9-M1)
    try { return await this.write(ctx, m, seen); } catch (e) {
      // The same new key on two people at once: both lock their own person; the primary key refuses the later one. Once
      // more: it now finds the first's move (another person's: KEY_USED).
      if ((e as { code?: string }).code !== "P2002") throw e;
      return this.write(ctx, m, seen).catch((e2) => { if ((e2 as { code?: string }).code === "P2002") refuse("KEY_USED", "This idempotency key already recorded a different move. Nothing was moved."); throw e2; });
    }
  }

  private async write(ctx: StaffContext, m: z.infer<typeof MoveIn>, seen: MoneyVisibility): Promise<MoveView> {
    const f = firmScope(ctx.firmId).firmId, by = `staff:${ctx.staffId}`, cur = m.currency, fromId = moveEntryId(f, m.idempotencyKey);
    return this.tx(async (tx) => {
      if (!(await trustShows(tx, f))) notFound("trust record");
      const who = await partyOf(tx, f, { personId: m.personId });
      if (!seen.parties.includes(who.id)) notFound("person");
      if (!seen.cases.includes(m.caseId)) notFound("case");
      const [c] = await tx.$queryRaw<{ pid: string | null }[]>`select l.pid::text as pid from (${caseLinks(f)}) l where l.case_id = ${m.caseId}::uuid`;
      if (!c) notFound("case");
      if (c.pid !== who.id) badField("caseId", "This case is another client's. Nothing was moved.");
      await tx.$executeRaw`select money_trust_lock(${f}::uuid, ${who.id}::uuid, ${cur}::"MoneyCurrency")`;
      // The key, under the person's lock: a double click or a retry answers the one move, never a second.
      const [had] = await tx.$queryRaw<{ kind: string; person_id: string | null; currency: string; amount_minor: number; to_id: string | null; to_case: string | null }[]>`
        select e.kind::text, e.person_id::text, e.currency::text, e.amount_minor, p.id::text as to_id, p.case_id::text as to_case
        from money_trust_entry e left join money_trust_entry p on p.firm_id = e.firm_id and p.moved_from_entry_id = e.id where e.firm_id = ${f}::uuid and e.id = ${fromId}::uuid`;
      if (had) {
        if (had.kind !== "MOVE_TO_CASE" || had.person_id !== who.id || had.currency !== cur || had.amount_minor !== -m.amountMinor || had.to_case !== m.caseId || !had.to_id)
          refuse("KEY_USED", "This idempotency key already recorded a different move. Nothing was moved.");
        const now = await this.figures(tx, f, who.id, cur, m.caseId);
        return { fromEntryId: fromId, toEntryId: had.to_id!, personId: who.id, caseId: m.caseId, amountMinor: m.amountMinor, currency: cur, ...now, replayed: true };
      }
      await liveParty(tx, f, who.id, seen);   // FO-9b part 2m: never money moved on a merged-away client, under its lock
      const [t] = await tx.$queryRaw<{ ok: boolean }[]>`select money_text_ok(${m.reason}, 200::int) as ok`;
      if (!t.ok) badField("reason", "This needs a visible letter, number or punctuation, with no hidden or direction-changing characters. Nothing was moved.");
      const [h] = await tx.$queryRaw<{ before_case: string; whole: string }[]>`select
          (select coalesce(sum(e.amount_minor), 0) from money_trust_entry e where e.firm_id = ${f}::uuid and e.person_id = ${who.id}::uuid and e.currency = ${cur}::"MoneyCurrency" and e.case_id is null)::text as before_case,
          coalesce((select e.balance_after_minor from money_trust_entry e where e.firm_id = ${f}::uuid and e.person_id = ${who.id}::uuid and e.currency = ${cur}::"MoneyCurrency" order by e.seq desc limit 1), 0)::text as whole`;
      const available = Math.max(0, Math.min(Number(h.before_case), Number(h.whole)));
      if (m.amountMinor > available) refuse("NOT_AVAILABLE", `Only ${cur} ${MONEY(available)} is available before a case. Nothing was moved.`, { availableMinor: available });
      const before = await this.figures(tx, f, who.id, cur, m.caseId);
      await tx.moneyTrustEntry.create({ data: { id: fromId, firmId: f, personId: who.id, caseId: null, kind: "MOVE_TO_CASE", amountMinor: -m.amountMinor, currency: cur, createdBy: by }, select: { id: true } });
      const to = await tx.moneyTrustEntry.create({ data: { firmId: f, personId: who.id, caseId: m.caseId, kind: "MOVE_TO_CASE", amountMinor: m.amountMinor, currency: cur, movedFromEntryId: fromId, createdBy: by }, select: { id: true, balanceAfterMinor: true } });
      const after = await this.figures(tx, f, who.id, cur, m.caseId);
      await this.audit.record(tx, { firmId: f, actor: by, action: "trust_money.moved_to_case", entity: "money_trust_entry", entityKey: to.id,
        summary: `${cur} ${MONEY(m.amountMinor)} moved from before a case to a case for ${who.name}.`,
        detail: { fromEntryId: fromId, toEntryId: to.id, personId: who.id, caseId: m.caseId, amountMinor: m.amountMinor, balanceAfterMinor: to.balanceAfterMinor, idempotencyKey: m.idempotencyKey },
        before: { beforeCaseMinor: before.beforeCaseMinor, onCaseMinor: before.onCaseMinor }, after: { beforeCaseMinor: after.beforeCaseMinor, onCaseMinor: after.onCaseMinor, reason: m.reason } });
      return { fromEntryId: fromId, toEntryId: to.id, personId: who.id, caseId: m.caseId, amountMinor: m.amountMinor, currency: cur, ...after, replayed: false };
    });
  }

  /** What the person holds before a case and on the case, in the currency. */
  private async figures(tx: Tx, f: string, personId: string, cur: string, caseId: string) {
    const [r] = await tx.$queryRaw<{ b: string; c: string }[]>`select
        coalesce(sum(amount_minor) filter (where case_id is null), 0)::text as b, coalesce(sum(amount_minor) filter (where case_id = ${caseId}::uuid), 0)::text as c
      from money_trust_entry where firm_id = ${f}::uuid and person_id = ${personId}::uuid and currency = ${cur}::"MoneyCurrency"`;
    return { beforeCaseMinor: Number(r.b), onCaseMinor: Number(r.c) };
  }

  /** One writing transaction; a rule the database refused (its own words) is a 409, never a 500. P2002 goes back to move(). */
  private async tx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    try { return await this.db.$transaction(fn); } catch (e) {
      if (e instanceof HttpException || (e as { code?: string }).code === "P2002") throw e;
      const said = /money_[a-z_]+: ([^\n]{1,300})/.exec(e instanceof Error ? e.message : "");
      return said ? refuse("MONEY_RULE", `The money rules refused this: ${said[1].replace(/\s*\(.*$/, "")}. Nothing was moved.`) : Promise.reject(e);
    }
  }
}
