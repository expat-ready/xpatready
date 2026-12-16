// CORP-FILTERS (R1.80, P-1040): the Clients and Cases lists' "All / Individuals / Corporate" filter, over the data the
// lists already hold. No new table, no new column.
// * A client is Individual when it is a Person, Corporate when it is a Company (case_client.display_kind).
// * A case is Corporate when it is an employer's file or linked to one: its client is a Company (display_kind is COMPANY
//   whenever the case's Pathway is CORPORATE, cases.prisma), or it holds an LMIA file's job (corp_job), or an LMIA
//   position names it as the worker's own permit case (corp_position.linked_case_id), or an LMIA file links to it as a
//   worker's permit case (corp_case_link, kind WORKER_PERMIT). Every other case is Individual.
// * The filter is offered only when the firm's plan allows corporate cases: its ACTIVE_CORPORATE_CASES limit is not 0
//   (null is Unlimited; no live plan reads 0, platform/entitlements/limits.ts).
import type { Prisma } from "@prisma/client";
import type { ListKind } from "../../contracts/runtime.ts";
import { PgEntitlements, type LimitsClient } from "./platform/entitlements/limits.ts";

const CORPORATE_CASE: Prisma.CaseWhereInput = { OR: [
  { client: { is: { displayKind: "COMPANY" } } },
  { corpJob: { isNot: null } },
  { corpPermitOf: { some: {} } },
  { corpLinksTo: { some: { kind: "WORKER_PERMIT" } } },
] };

/** The case list's filter for one kind ({} for none). A plan that does not offer the filter filters nothing (breaker
 *  m2): the caller passes the kind only when `corporateOffered` says so. */
export const caseKindWhere = (kind: ListKind | undefined): Prisma.CaseWhereInput => kind === "corporate" ? CORPORATE_CASE : kind === "individual" ? { NOT: CORPORATE_CASE } : {};

/** The client list's filter for one kind ({} for none): a Company is Corporate, everything else Individual. */
export const clientKindWhere = (kind: ListKind | undefined): Prisma.CaseClientWhereInput => kind === "corporate" ? { displayKind: "COMPANY" } : kind === "individual" ? { NOT: { displayKind: "COMPANY" } } : {};

/** Whether the firm's plan allows corporate cases (`firm`: its id, or its key on the case side). */
export async function corporateOffered(db: LimitsClient, firm: string | null): Promise<boolean> {
  if (!firm) return false;
  return (await new PgEntitlements(db).limitOf(firm, "active_corporate_cases")).limit !== 0;
}
