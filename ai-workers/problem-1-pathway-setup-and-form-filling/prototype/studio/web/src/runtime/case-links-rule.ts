// RQ-07 part 2: the kind "New case from this case" presets, a pure rule (no React), so a node check reads it as it is.
import type { CaseDecisionsView, LINK_FROM_KINDS } from "../../../contracts/runtime.ts";

export type LinkFromKind = (typeof LINK_FROM_KINDS)[number];

/** AG-7-1 r9(b), P-492 (2): "re-application of" when the earlier case is closed, withdrawn or one of its filings has a
 *  decision; else "related" (a new engagement while the first is still under way). Staff may change it. */
export function presetKind(d: { case: Pick<CaseDecisionsView["case"], "status" | "withdrawnAt">; filings: Pick<CaseDecisionsView["filings"][number], "latest">[] } | undefined): LinkFromKind {
  if (!d) return "RELATED";
  return d.case.status !== "OPEN" || !!d.case.withdrawnAt || d.filings.some((f) => !!f.latest) ? "REAPPLICATION_OF" : "RELATED";
}
