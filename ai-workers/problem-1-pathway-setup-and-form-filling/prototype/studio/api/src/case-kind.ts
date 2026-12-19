// CORP-FILTERS (R1.80, P-1040): the Clients and Cases lists' "All / Individuals / Corporate" filter, over the data the
// lists already hold. No new table, no new column.
// * A client is Individual when it is a Person, Corporate when it is a Company (case_client.display_kind).
// * A case is Corporate when it is an employer's file or linked to one: its client is a Company (display_kind is COMPANY
//   whenever the case's Pathway is CORPORATE, cases.prisma), or it holds an LMIA file's job (corp_job), or an LMIA
//   position names it as the worker's own permit case (corp_position.linked_case_id), or an LMIA file links to it as a
//   worker's permit case (corp_case_link, kind WORKER_PERMIT). Every other case is Individual.
// * The filter is offered only when the firm's plan allows corporate cases: its ACTIVE_CORPORATE_CASES limit is not 0
//   (null is Unlimited; no live plan reads 0, platform/entitlements/limits.ts), and (CORP-HIDE-RETAIL, P-1121) the firm
//   shows corporate work: its switch "We also work for employers" (case_delivery.corporate_work, on by default) is on, or a corporate
//   record is on file (employers.ts corporateShown). It hides menus and choices only: no permission, no record rule.
// The case rule's filter itself is in runtime.ts (`caseKindWhere`), beside the list that uses it: it reads case_client
// through a relation, which CS-W4's wall census allows only in a file proven to run inside its firm (check_csw4_walls).
import type { Prisma } from "@prisma/client";
import type { ListKind } from "../../contracts/runtime.ts";
import { corporateShown } from "./case-delivery/corporate/employers.ts";
import { PgEntitlements, type LimitsClient } from "./platform/entitlements/limits.ts";

/** The client list's filter for one kind ({} for none): a Company is Corporate, everything else Individual. */
export const clientKindWhere = (kind: ListKind | undefined): Prisma.CaseClientWhereInput => kind === "corporate" ? { displayKind: "COMPANY" } : kind === "individual" ? { NOT: { displayKind: "COMPANY" } } : {};

/** Whether the firm offers corporate work: its plan allows corporate cases AND it shows corporate work (CORP-HIDE-RETAIL:
 *  its switch is on, or a corporate record is on file). `firm`: its id, or its key on the case side. */
export async function corporateOffered(db: LimitsClient, firm: string | null): Promise<boolean> {
  if (!firm) return false;
  const l = await new PgEntitlements(db).limitOf(firm, "active_corporate_cases");
  if (l.limit === 0 || !l.firmId) return false;
  return corporateShown(db, l.firmId);
}
