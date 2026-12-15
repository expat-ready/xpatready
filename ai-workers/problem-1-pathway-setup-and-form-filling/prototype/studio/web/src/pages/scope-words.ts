// C3.16, QA-350: the words of a library field's "Asked about" (its scope), shared by the field page and its checks.
export const SCOPE_PILL: Record<string, string> = { CLIENT_LEVEL: "about each person", CASE_LEVEL: "once for the application", HOUSEHOLD: "once for the household", ORGANISATION: "once for the employer" };
/** QA-350: the placement's "Repeats" choice in the words of the field's "Asked about": a field asked about the household,
 *  the employer or the application is asked once for it, so its per-person choice never says "for each person". */
export const perPersonWords = (scope: string | null | undefined): string => (scope && scope !== "CLIENT_LEVEL" && SCOPE_PILL[scope] ? `${SCOPE_PILL[scope].charAt(0).toUpperCase()}${SCOPE_PILL[scope].slice(1)} (set by Asked about)` : "For each person the forms need");
