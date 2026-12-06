// PF-118 part 2: the nightly Business numbers read every firm's rows to count them (P-785 (2): declared beside its module).
import { defineBypassUse } from "../firm-scope.ts";

/** The job's own use (asJob finds "job:<queue>"): counts only leave it, each firm counted gets its platform.bypass line. */
export const ANALYTICS_NIGHTLY_USE = defineBypassUse("job:platform.analytics.nightly", {
  why: "the nightly Business numbers count every firm's statuses, subscriptions, staff sign-ins, module rows and feature-usage events (counts only, no row leaves; demo firms left out) and write one snapshot row per number (PF-118 part 2, SA-9-21)",
  routes: [], outside: true, audit: "per-firm",
});
