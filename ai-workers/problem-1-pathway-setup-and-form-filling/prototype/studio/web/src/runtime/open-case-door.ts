// R1.72 (SELF-SERVE-CASE-DOOR): what the Cases page's "Open a case" does. Its panel opens a case through
// POST /api/runtime/cases, the simulated person's door, which createCase refuses off a local copy (SIMULATED_PERSON_REFUSED,
// QA-621). So off a local copy the button goes to Clients, where a signed-in staff member opens a case from the client's
// page (the offer card, New case); a local copy keeps its panel. Nothing is offered while the copy is not known yet.

/** The line beside the button off a local copy. */
export const OPEN_FROM_CLIENT = "Open a case from the client's page.";

/** `local`: useLocalCopy()'s answer (undefined while it is asked). */
export function openCaseDoorOf(local: boolean | undefined): "panel" | "clients" | null {
  return local === true ? "panel" : local === false ? "clients" : null;
}
