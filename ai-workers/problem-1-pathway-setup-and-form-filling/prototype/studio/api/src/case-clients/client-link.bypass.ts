// CS-W3 part 4 (R1.3, clients): the poller's bypass use for the client-link jobs (P-785 (2): declared beside its module,
// never on the frozen list). The poller (live.ts) lists every firm's clients still waiting for their front-office link
// (firm and client ids only), writes each such firm's platform.bypass line, then queues each firm's link job; the job
// links that firm's clients as its own firm (PlatformJobs: withFirm(job.firmId)), never on this use.
// Not "job:<queue>": asJob never puts the link job itself on the bypass (breaker F2 on #5109).
import { defineBypassUse } from "../platform/firm-scope.ts";

/** The waiting clients' list (live.ts ProspectWonPoll): firm and client ids, at most once each LINK_CHECK_MS. */
export const LINK_WAITING_USE = defineBypassUse("case_clients.link_waiting", {
  why: "the client-link poll lists every firm's clients still waiting for their front-office link (firm and client ids only), then queues each firm's link job, which links them as that firm (CS-K1 part 2; CS-W3 part 4)",
  routes: [], outside: true, audit: "per-firm",
});
