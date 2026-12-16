// QA1321-INVOICE-CASE (R1.56, R1.62; qa QA-1321): the one check of a case named on a money record (a trust request or
// deposit, an invoice draft), moved here from trust/service.ts so that trust and invoice drafts call the same lines,
// never a second copy. A case is taken only when the caller sees it (C5, MoneyVisibilityPort: of this firm, existing, in
// their scope; fail closed, the one 404, also for another firm's or an unknown id) and when it is this client's (422 at
// `caseId`). The client is read from case_client's front-office link (fo_person_id / fo_company_id, "no foreign key,
// contract §1 rule 4"): a plain read, no case-side code imported. It writes nothing.
import { HttpException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { firmScope } from "../platform/firm-scope.ts";
import { FIELD_ERROR_STATUS } from "../platform/http/input.ts";
import { problem } from "../platform/identity/keys.ts";

type Reader = Pick<Prisma.TransactionClient, "$queryRaw">;

/** The case's id (lower case) when `partyId` (a person or company id of the firm) is its client and the caller sees it.
 *  `cases` is the case half of the caller's scope, read before the transaction ("ALL" only from a test's own scope). */
export async function caseOfClient(tx: Reader, firmId: string, cases: readonly string[] | "ALL", caseId: string, partyId: string): Promise<string> {
  const id = caseId.toLowerCase(), none = (): never => problem(404, "Not found", "No such case in your firm.", { code: "NOT_FOUND" });
  if (cases !== "ALL" && !cases.includes(id)) return none();
  const [c] = await tx.$queryRaw<{ party: string | null }[]>`select coalesce(cc.fo_person_id, cc.fo_company_id)::text as party from runtime_case rc join case_client cc on cc.id = rc.client_id
    where rc.firm_id = ${firmScope(firmId).firmId}::uuid and rc.id = ${id}::uuid`;
  if (!c) return none();
  if (c.party !== partyId.toLowerCase()) {
    const message = "This case is another client's. Nothing was saved.";
    throw new HttpException({ type: "https://expatready.local/problems/validation", title: "Some details need fixing", status: FIELD_ERROR_STATUS, detail: message, code: "INVALID", errors: [{ field: "caseId", message }], fields: { caseId: message } }, FIELD_ERROR_STATUS);
  }
  return id;
}
