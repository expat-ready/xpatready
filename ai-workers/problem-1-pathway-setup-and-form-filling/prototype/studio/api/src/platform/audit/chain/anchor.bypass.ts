// QA-844 (R1.97): the audit-chain anchor's bypass use (P-785 (2): declared beside its module, never on the frozen list).
import { defineBypassUse } from "../../firm-scope.ts";

export const CHAIN_ANCHOR_USE = defineBypassUse("job:platform.audit.chain_anchor", {
  why: "every 30 minutes the audit-chain anchor reads each firm's and the platform's chain head and the line its last anchor names, recomputes their hashes, writes the advanced head to the write-once archive, and writes only its own state (SA-11-5, NFR5-08); one firm-less line per run (it spans firms)",
  routes: [], outside: true, audit: "platform",
});
