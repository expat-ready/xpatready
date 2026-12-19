// CORP-FILTERS (R1.80, P-1040): the Clients and Cases lists' "All / Individuals / Corporate" filter, over the data the
// lists already hold. No new table, no new column.
// * A client is Individual when it is a Person, Corporate when it is a Company (case_client.display_kind).
// * A case is Corporate when it is an employer's file or linked to one: its client is a Company (display_kind is COMPANY
//   whenever the case's Pathway is CORPORATE, cases.prisma), or it holds an LMIA file's job (corp_job), or an LMIA
//   position names it as the worker's own permit case (corp_position.linked_case_id), or an LMIA file links to it as a
//   worker's permit case (corp_case_link, kind WORKER_PERMIT). Every other case is Individual.
// * The filter is offered only when the firm's plan allows corporate cases: its ACTIVE_CORPORATE_CASES limit is not 0
//   (null is Unlimited; no live plan reads 0, platform/entitlements/limits.ts), and (CORP-HIDE-RETAIL, P-1121) the firm's
//   switch "We also work for employers" (corporate.work, on by default) is on. The switch hides menus and choices only:
//   it is no permission and changes no rule on who may see a record (features/corporate-work.ts changes it).
// The case rule's filter itself is in runtime.ts (`caseKindWhere`), beside the list that uses it: it reads case_client
// through a relation, which CS-W4's wall census allows only in a file proven to run inside its firm (check_csw4_walls).
import type { Prisma } from "@prisma/client";
import type { ListKind } from "../../contracts/runtime.ts";
import { z } from "zod";
import { PgEntitlements, type LimitsClient } from "./platform/entitlements/limits.ts";
import { readSetting, registerSetting } from "./platform/settings.ts";

/** CORP-HIDE-RETAIL (P-1121): "We also work for employers". On for every firm by default, so no firm changes by itself;
 *  an Owner or Admin turns it off (agent/firm-capability:manage, PF-3's grants) for a firm that serves only people and
 *  families. */
export const CORPORATE_WORK = registerSetting({
  key: "corporate.work", ownerModule: "case-delivery", changePermission: "agent/firm-capability:manage",
  description: "We also work for employers (CORP-HIDE-RETAIL, P-1121): off hides the corporate menus and choices for a firm that serves only people and families. Hides menus and choices only; no permission.",
  schema: z.boolean(), default: true,
});

/** The client list's filter for one kind ({} for none): a Company is Corporate, everything else Individual. */
export const clientKindWhere = (kind: ListKind | undefined): Prisma.CaseClientWhereInput => kind === "corporate" ? { displayKind: "COMPANY" } : kind === "individual" ? { NOT: { displayKind: "COMPANY" } } : {};

/** Whether the firm offers corporate work: its plan allows corporate cases AND its switch is on (`firm`: its id, or its
 *  key on the case side). `now`: the clock the plan read uses (the employer reads pass the clock port's). */
export async function corporateOffered(db: LimitsClient, firm: string | null, now?: () => number): Promise<boolean> {
  if (!firm) return false;
  const l = await new PgEntitlements(db, now).limitOf(firm, "active_corporate_cases");
  if (l.limit === 0 || !l.firmId) return false;
  return readSetting<boolean>(db, l.firmId, CORPORATE_WORK.key);
}
