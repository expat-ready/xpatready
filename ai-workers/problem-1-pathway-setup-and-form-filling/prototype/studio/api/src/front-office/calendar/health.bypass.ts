// FO-3s4 (3), (4): the calendar health check's bypass use (P-785 (2): declared beside its module, never on the frozen list).
import { defineBypassUse } from "../../platform/firm-scope.ts";

export const CALENDAR_HEALTH_BYPASS = defineBypassUse("job:front_office.calendar_health", {
  why: "the calendar health check lists every firm's calendar connections (firm id and connection id only), then checks each, and drops a deactivated person's, in that firm's own scope (FO-3s4 (3), (4); AG-4-43)",
  routes: [], outside: true, audit: "per-firm",
});
