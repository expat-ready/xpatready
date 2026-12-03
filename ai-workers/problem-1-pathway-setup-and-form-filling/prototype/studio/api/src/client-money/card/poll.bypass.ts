// FO-7c part 2b: the hourly card poll's bypass use (P-785 (2): declared beside its module, never on the frozen list).
import { defineBypassUse } from "../../platform/firm-scope.ts";

export const CARD_POLL_BYPASS = defineBypassUse("job:client-money.card-poll", {
  why: "the hourly card poll lists every firm's connected payment account (firm id and account id only), then asks the processor for each account's paid intents and records a missed one in that firm's own scope (FO-7c part 2b, R1.57 DW7)",
  routes: [], outside: true, audit: "per-firm",
});
