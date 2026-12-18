// CL-S (bug cluster S, Add-person limits and filing rows; Lead 19's brief and answer, 18 Dec): the rule behind QA-248,
// kept without React so `tests/check_cluster_s_add_person_limits.ts` reads it without a server. QA-433, QA-284 and
// QA-313, the cluster's other rows, were fixed on main by MINOR-BATCH-B (`minor-batch-b.ts`: addRoleOffer, rowChange).

/** QA-248: the Lead's words (18 Dec 16:1x IST), shown where the step is blocked: Add person asks only a name, so a
 *  person added there has no date of birth and their biometrics step waits for it (engine `biometricsWaits`). No date
 *  of birth field is added in this cluster (a data change; its own follow-up row, P-1114). */
export const BIOMETRICS_WAITS = "Biometrics waits for the date of birth";

/** The line the Add person dialog shows, or null when it would not be true: never for a sponsor (a co-filing sponsor
 *  gets no biometrics step, case-prepare's break M2), and only on a case whose release gives a biometrics step (GET
 *  …/prepare lists one: the biometrics step is the only item of kind "step"). */
export function addPersonBiometricsLine(role: string, items: readonly { kind: string }[] | undefined): string | null {
  if (role === "sponsor" || !items?.some((i) => i.kind === "step")) return null;
  return `${BIOMETRICS_WAITS}. Only the name is asked here: their biometrics step cannot start until their date of birth is answered in their questions.`;
}
