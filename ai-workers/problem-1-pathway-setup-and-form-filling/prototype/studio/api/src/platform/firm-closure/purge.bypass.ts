// PF-11c part 2: the purge step's bypass use (P-785 (2): declared beside its module, never on the frozen list).
import { defineBypassUse } from "../firm-scope.ts";

export const PURGE_BYPASS = defineBypassUse("job:platform.firm.purge", {
  why: "the purge step lists every closed (DELETED) firm with no deletion record, then removes each one's live data in its own firm scope (PF-11c part 2, SA-2-21)",
  routes: [], outside: true, audit: "per-firm",
});
