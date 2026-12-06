// PF-120 part 1: our console's templates read and write ExpatReady's own template versions, msg_template(_version) rows
// with no firm, which the walls keep from a session with no firm (PF-12: a firm's session only reads them). They touch no
// firm's rows: one firm-less platform.bypass line per call (P-785 (2): declared beside its module).
import { defineBypassUse } from "../../firm-scope.ts";

export const PLATFORM_TEMPLATES = defineBypassUse("platform.console.templates", {
  why: "our staff list, draft, publish and roll back ExpatReady's own templates (PF-120, SA-5-21, SA-5-24): the platform's msg_template and msg_template_version rows (no firm), the catalogue, drafts, notes and our staff's audit line; no firm's rows",
  routes: [/^GET \/api\/system\/templates$/i, /^POST \/api\/system\/templates$/i, /^GET \/api\/system\/templates\/[^/]+$/i, /^PUT \/api\/system\/templates\/[^/]+\/draft$/i, /^POST \/api\/system\/templates\/[^/]+\/(publish|rollback)$/i],
  direct: true, audit: "platform",
});
