// FO-98c (R1.98 clause 2 as narrowed by P-916; QA-905; concept product/screens/fo-4-sales/addendum-fo-98c.md r2 S1, BR-4):
// a COMPANY client's contacts, as the case side shows and checks them. One read for the client page, the "Open a case?"
// offer, the opening's principal check (BR-1, inside its transaction) and the case header (S3), so all four agree.
// A direct read of FO-2b's fo_company_contact, always scoped to the client's own firm (the case side reads, never writes
// a front-office row; as clients.ts reads fo_prospect). Live means valid_to is null. fo_company_contact holds one role per
// row, so rows are grouped by person: the person with a live PRIMARY row first, then by their earliest row.
import type { Prisma } from "@prisma/client";
import type { CompanyContact } from "../../../contracts/runtime.ts";

type Reader = Pick<Prisma.TransactionClient, "foCompanyContact">;
const ORDER = ["PRIMARY", "SIGNATORY", "HR", "BILLING", "OTHER"] as const;
/** The person's name as stored, joined; "" when they have none (review r1 I1: never a placeholder as data, so the opening's
 *  2-character check refuses a nameless contact; the screens show "(no name)"). */
const nameOf = (p: { givenNames: string | null; familyName: string | null }) => [p.givenNames, p.familyName].map((x) => x?.trim()).filter(Boolean).join(" ");

/** The live contacts of `companyId` in `firmId`, grouped by person (none when either id is missing). */
export async function companyContactsOf(q: Reader, firmId: string | null, companyId: string | null): Promise<CompanyContact[]> {
  if (!firmId || !companyId) return [];
  const rows = await q.foCompanyContact.findMany({ where: { firmId, companyId, validTo: null }, orderBy: [{ validFrom: "asc" }, { id: "asc" }],
    select: { personId: true, role: true, person: { select: { givenNames: true, familyName: true } } } });
  const by = new Map<string, CompanyContact & { at: number }>();
  rows.forEach((r, i) => {
    const one = by.get(r.personId) ?? { personId: r.personId, name: nameOf(r.person), roles: [], at: i };
    if (!one.roles.includes(r.role)) one.roles.push(r.role);
    by.set(r.personId, one);
  });
  const primary = (c: CompanyContact) => (c.roles.includes("PRIMARY") ? 0 : 1);
  return [...by.values()].sort((a, b) => primary(a) - primary(b) || a.at - b.at)
    .map((c) => ({ personId: c.personId, name: c.name, roles: [...c.roles].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y)) }));
}
