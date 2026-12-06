// PF-120 part 3a: "Send me a test" reads ExpatReady's own template rows (no firm) and writes one platform account email
// (PF-19p: no firm) to the caller's own address, with our staff's audit line, in one transaction. It touches no firm's
// rows: one firm-less platform.bypass line per call (P-785 (2): declared beside its module).
import { defineBypassUse } from "../../firm-scope.ts";

export const TEMPLATE_TEST_USE = defineBypassUse("platform.console.templates.test", {
  why: "our staff send themselves a test of one of ExpatReady's own templates (PF-120 part 3a, SA-5-78): reads the catalogue, the draft and the platform's msg_template_version rows (no firm) and writes one platform account email (PF-19p's outbox row, no firm) to the caller's own address and our staff's audit line; no firm's rows",
  routes: [/^POST \/api\/system\/templates\/[^/]+\/test-send$/i], direct: true, audit: "platform",
});
