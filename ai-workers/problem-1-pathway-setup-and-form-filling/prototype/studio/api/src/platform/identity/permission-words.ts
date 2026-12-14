// WORDING-SCREENS (QA-504): a refusal for a missing permission names the action in plain words and who can grant it,
// never the key ("agent/staff:manage" reads "manage staff"). Every platform guard's 403 says it through missingPermission.
// Two word tables: what a key's verb does ({t} is the area's words) and what an area is called. A verb or area with no
// entry still reads as words, never the key; check_wording_screens.ts reads every key literal in api/src through it.
const VERB: Record<string, string> = {
  show: "see {t}", list: "see {t}", read: "see {t}", view: "see {t}", "view.own": "see your own {t}", "view.all": "see everyone's {t}",
  create: "create {t}", edit: "change {t}", manage: "manage {t}", delete: "delete {t}", remove: "remove {t}", export: "export {t}", download: "download {t}",
  run: "run {t}", send: "send {t}", cancel: "cancel {t}", void: "void {t}", publish: "publish {t}", preview: "preview {t}", check: "check {t}",
  toggle: "turn {t} on or off", connect: "connect {t}", invite: "invite {t}", issue: "issue {t}", pay: "pay {t}", review: "review {t}", draft: "draft {t}",
  record: "record {t}", request: "request {t}", reopen: "reopen {t}", suspend: "suspend {t}", reinstate: "reinstate {t}", undo: "undo {t}",
  merge: "merge {t}", share: "share {t}", message: "message {t}", convert: "convert {t}", override: "override {t}", assign: "assign {t}",
  lock: "lock {t}", apply: "apply {t}", lose: "mark {t} as lost", configure: "set up {t}", dispose: "dispose of {t}", sequence: "change the order of {t}",
  bulk: "act on many {t} at once", upgrade: "upgrade {t}", downgrade: "downgrade {t}", impersonate: "act as a firm's staff",
  "configure-availability": "set when {t} can be booked", "form-approve": "approve the forms of {t}", "record-decision": "record decisions on {t}",
  "review-approve": "approve the review of {t}", "bulk-send": "send {t} to many people at once", "resolve-unmatched": "match unmatched {t} to their client",
  "send-email": "send email", "view-access-log": "see who opened {t}", "view-report": "see the reports of {t}", "share-with-client": "share {t} with the client",
  "manage-preferences": "manage {t} preferences", online: "take {t} online", "configure-policy": "set the rules of {t}", "configure-visibility": "choose what {t} shows",
  "request-work": "ask clients for work through {t}", "configure-form": "set up the form of {t}", "configure-pipeline": "set up the stages of {t}",
  "configure-source": "set up the sources of {t}", "log-call": "log calls with {t}", "configure-template": "set up the templates of {t}",
  countersign: "countersign {t}", "offline-sign": "record a paper signature on {t}", "update-card": "change the card for {t}", "dsr-manage": "handle data requests",
  "legal-hold": "place a legal hold", address: "change a firm's address", "approve-change": "approve changes to {t}", "test-send": "send a test of {t}", "view-financial": "see the money figures in {t}", refund: "refund {t} payments",
};
const AREA: Record<string, string> = {
  case: "cases", report: "reports", client: "clients", staff: "staff", note: "notes", task: "tasks", document: "documents", invoice: "invoices", payment: "payments",
  refund: "refunds", expense: "expenses", retainer: "retainers", prospect: "prospects", booking: "bookings", "booking-event-type": "booking types",
  communication: "messages", complaint: "complaints", conflict: "conflict checks", assessment: "assessments", template: "templates", role: "roles",
  portal: "the client portal", notification: "notifications", subscription: "the subscription", "subscription-invoice": "subscription invoices",
  "support-ticket": "support tickets", support: "support", settings: "settings", "firm-profile": "the firm's profile", "firm-capability": "the firm's switches",
  "firm-credential": "the firm's credentials", "firm-data-export": "firm data exports", "data-export": "data exports", "identity-check": "identity checks",
  import: "imports", "integration-mail-receive": "incoming mail", "integration-whatsapp": "WhatsApp", "legal-settings": "the legal settings",
  "payment-rail": "payment methods", "security-policy": "the security policy", audit: "the activity log", "audit-log": "the audit log", billing: "billing",
  analytics: "analytics", breach: "breach records", compliance: "compliance", country: "countries", firm: "firms", integration: "integrations",
  "maintenance-mode": "maintenance mode", plan: "plans", "platform-config": "the platform settings", "platform-user": "platform staff", "signup-link": "sign-up links",
};
/** Whether a key's verb and area both have words of their own (the test reads every key in api/src through it). */
export const hasOwnWords = (key: string) => { const [left, verb = ""] = key.replace(/^(agent|system)\//, "").split(":"); return verb.replace(/\.$/, "") in VERB && left in AREA; };
const words = (s: string) => s.replace(/[-_.]+/g, " ").trim();
/** The plain action a key allows: "agent/staff:manage" → "manage staff", "agent/case:view.own" → "see your own cases". */
export function permissionAction(key: string): string {
  const [left, verbRaw = ""] = key.replace(/^(agent|system)\//, "").split(":");
  const verb = verbRaw.replace(/\.$/, ""), thing = AREA[left] ?? words(left);
  const tpl = VERB[verb];
  return tpl ? tpl.replace("{t}", thing) : `${words(verb)} ${thing}`.trim() || "do this";
}
/** The sentence a person reads when their roles lack the given keys. */
export function missingPermission(keys: readonly string[]): string {
  const acts = [...new Set(keys.map(permissionAction))];
  const who = keys.length && keys.every((k) => k.startsWith("system/")) ? "the Platform Owner" : "your firm's Owner or an Admin";
  return `Your role does not let you ${acts.length ? acts.join(" or ") : "do this"}. Ask ${who} if you need it.`;
}
