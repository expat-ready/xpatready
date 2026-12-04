// AUD-1c part 2: the audit-chain checker's two bypass uses (P-785 (2): declared beside its module, never on the frozen list).
import { defineBypassUse } from "../../firm-scope.ts";

export const CHAIN_CHECK_USE = defineBypassUse("job:platform.audit.chain_check", {
  why: "every 30 minutes the audit-chain checker reads each chain's new audit lines (every firm's, the platform's, the demo's) to recompute their hashes, and writes only its own state (AUD-1c, SA-11-4, SA-11 BR-2); one firm-less line per run, as the support queue (it spans firms)",
  routes: [], outside: true, audit: "platform",
});

export const CHAIN_FULL_USE = defineBypassUse("job:platform.audit.chain_full", {
  why: "weekly the audit-chain checker reads every chain's audit lines from the first (every firm's, the platform's, the demo's) to recompute their hashes, and writes only its own state (AUD-1c, SA-11-4, SA-11 BR-2); one firm-less line per run",
  routes: [], outside: true, audit: "platform",
});
