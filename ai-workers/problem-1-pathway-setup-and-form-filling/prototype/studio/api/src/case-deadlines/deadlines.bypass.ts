// CS-W3 part 4 (R1.3; Lead 26 on #5094): the two deadline sweeps' bypass uses (P-785 (2): declared beside their module,
// never on the frozen list). Each lists the open cases of every firm (case and firm ids only), writes each such firm's
// platform.bypass line, then does each case's work as that case's own firm (withFirm), so the walls hold for the work.
// Breaker F2: the names are not "job:<queue>", so asJob does not put the whole sweep on the bypass; only the listing is.
// Breaker F1: a firm whose line fails is skipped and logged, the other firms go ahead, then the run fails (P-607).
import { defineBypassUse } from "../platform/firm-scope.ts";

/** The reminders sweep (reminders.ts): the open cases with a deadline to arm, then each case armed in its own firm. */
export const REMINDER_SWEEP_USE = defineBypassUse("case_deadlines.sweep_list", {
  why: "the deadline reminders sweep lists every firm's open cases with a stage deadline on a cited route or an open government step (case and firm ids only), then arms each case's reminders as its own firm (CS-DL1 part 2, CS-DL3; CS-W3 part 4)",
  routes: [], outside: true, audit: "per-firm",
});

/** The at-risk sweep (at-risk.ts): the open steps past due with no mark yet, then each firm's marks made in its own firm. */
export const AT_RISK_SWEEP_USE = defineBypassUse("case_deadlines.at_risk_list", {
  why: "the at-risk sweep lists every firm's open government steps past their due date with no mark yet (step, case and firm ids and the due date), then marks each firm's in its own firm scope (PF-121 part 1; CS-W3 part 4)",
  routes: [], outside: true, audit: "per-firm",
});
