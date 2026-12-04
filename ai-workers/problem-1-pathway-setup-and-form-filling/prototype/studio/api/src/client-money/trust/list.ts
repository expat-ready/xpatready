// FO-7s3r part 1 (R1.60 j_60 W4; FO-7s3a's brief, "Missing routes" (1), the FO-7q list addition; AG-6-60 §8, AG-6-61,
// AG-6-62; Lead 3's "total due = amount + estimated tax", 7269055139 on #3681; C5 as ruled by Lead B on #1878): a client's
// trust requests, `GET …/trust/requests?party=<person|company>:<id>&case=&status=&pageSize=&after=` (key agent/invoice:show,
// routes.ts). Only the requests the reader sees by C5 (reads.ts `seen`: through their case, or with no case their person
// or company); a reader who sees none gets an empty page, never another client's request; a party of another firm is 404
// (partyOf); while trust does not show, 404 (trustShows), as every trust read. Newest first (created_at, then id), one
// cursor, at most 50 a page. The status is derived from facts in the request read's own words and order
// (Cancelled > Waiting/Prepared > Paid > Part paid > Sent), never stored; the filter takes only those six words.
import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { MoneyVisibility } from "../../../../ports/money-visibility.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { parseInput, query as queryOf } from "../../platform/http/input.ts";
import type { StaffContext } from "../../platform/identity/keys.ts";
import { UUID, notFound } from "../invoices/drafts.ts";
import { bad, cursorOf, cursorText, Stamp, trustShows } from "../reads/common.ts";
import { seen, type ScopeOf } from "./reads.ts";
import { partyOf } from "./service.ts";

type Tx = Prisma.TransactionClient;
export const REQUEST_STATUSES = ["Waiting", "Prepared", "Sent", "Part paid", "Paid", "Cancelled"] as const;
export const LIST_PAGE_DEFAULT = 50, LIST_PAGE_MAX = 50;
const PARTY = /^(person|company):([0-9a-fA-F-]{36})$/;
const Cursor = z.strictObject({ t: Stamp, id: z.string().regex(UUID) });
/** PF-28 (STANDARDS §6): the list's query, strict as every PF-28 door (an unknown key is a 422 naming it; a repeated key,
 *  ?status=a&status=b, is "This must be text."). The values' own rules follow below. */
const KNOWN = ["party", "case", "status", "pageSize", "after"] as const;
export const ListQuery = queryOf(...KNOWN);

function pageSizeOf(s: string | undefined): number {
  if (s === undefined) return LIST_PAGE_DEFAULT;
  const n = /^\d{1,3}$/.test(s) ? Number(s) : NaN;
  return n >= 1 && n <= LIST_PAGE_MAX ? n : bad("pageSize", `pageSize is a whole number from 1 to ${LIST_PAGE_MAX}.`);
}

export class TrustRequestList {
  constructor(private readonly db: PrismaClient, private readonly scopeOf: ScopeOf) {}

  async list(ctx: StaffContext, query: unknown) {
    const known = new Set<string>(KNOWN);
    // An unknown name is echoed cut to 40 characters before the schema names it (break part 1 Minor 2: never a caller's
    // long text in full; the shared rule cuts at 64).
    for (const k of Object.keys(query ?? {})) if (!known.has(k)) { const shown = [...k].length > 40 ? `${[...k].slice(0, 39).join("")}…` : k; bad(shown, `${shown} is not a filter of this list.`); }
    const q = parseInput(ListQuery, query ?? {});
    const partyText = q.party, caseText = q.case, status = q.status;
    const m = partyText ? PARTY.exec(partyText) : null;
    if (!m || !UUID.test(m[2])) return bad("party", "Name one client as party=person:<id> or party=company:<id>.");
    if (caseText !== undefined && !UUID.test(caseText)) bad("case", "case is a case id.");
    if (status !== undefined && !(REQUEST_STATUSES as readonly string[]).includes(status)) bad("status", `status is one of: ${REQUEST_STATUSES.join(", ")}.`);
    const pageSize = pageSizeOf(q.pageSize), after = cursorOf(q.after, Cursor), f = firmScope(ctx.firmId).firmId;
    const scope: MoneyVisibility = await this.scopeOf(ctx);
    return this.db.$transaction(async (tx: Tx) => {
      if (!(await trustShows(tx, f))) notFound("trust record");
      const who = await partyOf(tx, f, m[1] === "person" ? { personId: m[2] } : { companyId: m[2] });
      // The party's own column, so the (firm_id, person_id) / (firm_id, company_id) indexes serve it (break part 1 Minor 1).
      const own = who.personId ? Prisma.sql`q.person_id = ${who.id}::uuid` : Prisma.sql`q.company_id = ${who.id}::uuid`;
      const where = [Prisma.sql`q.firm_id = ${f}::uuid`, own, seen(scope, "q")];
      if (caseText) where.push(Prisma.sql`q.case_id = ${caseText.toLowerCase()}::uuid`);
      const rows = await tx.$queryRaw<{ id: string; t: string; number: string | null; status: string; amount: number; tax: number | null; paid: string; currency: string; purpose: string; version: string | null; caseId: string | null }[]>`
        with r as (
          select q.id, q.created_at, q.number, q.amount_minor, q.estimated_tax_minor, q.currency, q.purpose, q.retainer_version_id, q.case_id,
            (select coalesce(sum(p.amount_minor), 0) from money_payment p where p.firm_id = q.firm_id and p.trust_request_id = q.id) as paid,
            q.cancelled_at is not null as cancelled, q.sent_at is not null as sent, q.prepared_at is not null as prepared
          from money_trust_request q where ${Prisma.join(where, " and ")}),
        s as (select r.*, case when r.cancelled then 'Cancelled' when not r.sent then (case when r.prepared then 'Prepared' else 'Waiting' end)
            when r.paid >= r.amount_minor + coalesce(r.estimated_tax_minor, 0) then 'Paid' when r.paid > 0 then 'Part paid' else 'Sent' end as status from r)
        select s.id::text as id, to_char(s.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US') as t, s.number, s.status, s.amount_minor as amount,
          s.estimated_tax_minor as tax, s.paid::text as paid, s.currency::text as currency, s.purpose, s.retainer_version_id::text as version, s.case_id::text as "caseId"
        from s where ${status ? Prisma.sql`s.status = ${status}` : Prisma.sql`true`}
          and ${after ? Prisma.sql`(s.created_at, s.id) < (${after.t}::timestamp at time zone 'UTC', ${after.id}::uuid)` : Prisma.sql`true`}
        order by s.created_at desc, s.id desc limit ${pageSize + 1}`;
      const page = rows.slice(0, pageSize), last = page.at(-1);
      return {
        items: page.map((r) => ({ id: r.id, number: r.number, status: r.status, amountMinor: r.amount, currency: r.currency, estimatedTaxMinor: r.tax, totalMinor: r.amount + (r.tax ?? 0),
          paidMinor: Number(r.paid), purpose: r.purpose, retainerVersionId: r.version, caseId: r.caseId, createdAt: `${r.t}Z` })),
        pageSize, next: rows.length > pageSize && last ? cursorText({ t: last.t, id: last.id }) : null,
      };
    });
  }
}
