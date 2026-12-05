// PF-118 part 1: setting or clearing the Demo firm marker crosses into one firm's rows (P-785 (2): declared beside its module).
import { defineBypassUse } from "../firm-scope.ts";

export const DEMO_FIRM = defineBypassUse("platform.console.demo-firm", {
  why: "our Platform Owner or Admin marks one firm as a demo firm or clears it (its marker row, its audit line; PF-118, SA-2-40); that firm's own platform.bypass line",
  routes: [/^POST \/api\/system\/firms\/[^/]+\/demo(\/clear)?$/i], audit: "per-firm",
});
