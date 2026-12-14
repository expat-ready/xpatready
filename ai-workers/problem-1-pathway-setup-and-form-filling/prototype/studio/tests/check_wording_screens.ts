// WORDING-SCREENS (qa/BUGS.md plain-words rows): a person reads words, never a key, code or decision number. One pass and
// one fail line per class: QA-504 (a missing permission names the action and who grants it, never the key), QA-169 (the
// change-set check names no raw key), QA-870 (the Activity log names a setting and a switch in words), QA-890 (the Usage
// table and CSV name a feature in words), QA-1116 (the finished story's result reads without codes in brackets), QA-809
// (the booking page claims no send it cannot promise), QA-393 (c) (the Review page's refusal names the firm's staff).
// No server, no database (US$0).
//   tsx studio/tests/check_wording_screens.ts
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { missingPermission, permissionAction } from "../api/src/platform/identity/permission-words.ts";
import { renderLine, type Row } from "../api/src/platform/audit/firm-read/render.ts";
import { featureName } from "../api/src/platform/analytics/feature-names.ts";
import { withoutCodes } from "../web/src/runtime/plain-words.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 1500)}` : ""}`); };
const ROOT = new URL("..", import.meta.url).pathname;
const src = (p: string) => readFileSync(ROOT + p, "utf8");
const KEY = /\b(agent|system)\/[a-z-]+:[a-z.-]+/;

// ------------------------------------------------------------------------------------------------ QA-504: permissions
const staff = missingPermission(["agent/staff:manage"]), sys = missingPermission(["system/platform-config:manage"]);
ok("QA-504 pass: a missing agent/staff:manage reads \"Your role does not let you manage staff. Ask your firm's Owner or an Admin if you need it.\"",
  staff === "Your role does not let you manage staff. Ask your firm's Owner or an Admin if you need it.", staff);
ok("QA-504 pass: a platform key names the Platform Owner; see, see your own and see every read as words",
  /manage platform config\. Ask the Platform Owner/.test(sys) && permissionAction("agent/case:view.own") === "see your own case" && permissionAction("agent/lead:view.all") === "see every lead" && permissionAction("agent/invoice:show") === "see invoice", sys);
const grepKeys = (() => { try { return execFileSync("grep", ["-rn", "permission this needs (", ROOT + "api/src"], { encoding: "utf8" }); } catch { return ""; } })();
ok("QA-504 fail: no refusal in api/src prints the key (\"the permission this needs (agent/…)\"), and no sentence the helper makes holds a key",
  grepKeys === "" && ![staff, sys, missingPermission(["agent/case:edit", "agent/case:view.all"])].some((s) => KEY.test(s)), grepKeys.slice(0, 400));

// ------------------------------------------------------------------------------------------------ QA-169: change sets
const cs = src("engine/change-set.ts");
ok("QA-169 pass: the change-set check says \"This field is not in the shared library\" for an item it cannot find",
  cs.includes('`This ${it.kind === "section" ? "section" : "field"} is not in the shared library: choose one from the library\'s list.`'));
ok("QA-169 fail: no change-set refusal starts with the raw key (\"${it.key} is not in the shared library\")", !cs.includes("`${it.key} is not in the shared library"));

// ------------------------------------------------------------------------------------------------ QA-870: activity log
const row = (o: Partial<Row>): Row => ({ id: "1", at: "2026-12-01T10:00:00Z", actor: "staff:x", actor_type: "FIRM_STAFF", action: "platform.setting.change", entity: "platform_firm_setting", entity_key: null, case_id: null, correlation_id: null, support_session_id: null, summary: "", detail: null, ...o });
const sw = renderLine(row({ summary: "Firm sample-firm: setting case.at_risk_marks changed", detail: { key: "case.at_risk_marks", from: true, to: false } }), new Map());
ok("QA-870 pass: a switch change reads \"Setting changed: At-risk marks\" and \"At-risk marks: On → Off\"",
  sw.summary === "Setting changed: At-risk marks" && sw.changes[0]?.words === "At-risk marks: On → Off" && (sw.advanced.detail as { key: string }).key === "case.at_risk_marks", [sw.summary, sw.changes]);
ok("QA-870 fail: neither the line nor its change shows the key, the firm's key or true/false",
  !/case\.at_risk_marks|sample-firm|\btrue\b|\bfalse\b/.test(`${sw.summary} ${sw.changes.map((c) => c.words).join(" ")}`), sw);

// ------------------------------------------------------------------------------------------------ QA-890: usage
ok("QA-890 pass: the three counted features read as words (\"Invite a staff member\", \"Open a case\", \"Upload a document\")",
  featureName("staff_invite") === "Invite a staff member" && featureName("case_open") === "Open a case" && featureName("document_upload") === "Upload a document" && featureName("portal") === "Portal");
ok("QA-890 fail: the Usage table shows no code cell, and the CSV writes the feature's name, not its code",
  !src("web/src/modules/system/business-page.tsx").includes("<code>{u.feature}</code>") && src("api/src/platform/analytics/routes.ts").includes('csvRow(["Usage", featureName(u.feature)'));

// ------------------------------------------------------------------------------------------------ QA-1116: finished story
const told = withoutCodes("Every form waits on no fact (C9.5). Fields are named on Ready to file (QA-165). Checks pass (C6.1–C6.3, C6.18), with a reason (P-46, P-171); one action (BR-11): each.");
ok("QA-1116 pass: the finished story's words read without codes in brackets",
  told === "Every form waits on no fact. Fields are named on Ready to file. Checks pass, with a reason; one action: each.", told);
ok("QA-1116 fail: a bracket of words or an edition is kept (\"IMM 5257 (09-2023)\", \"(release 2 is row 9)\"), and the page reads every line through withoutCodes",
  withoutCodes("IMM 5257 (09-2023) (release 2 is row 9)") === "IMM 5257 (09-2023) (release 2 is row 9)" && /withoutCodes\(s\.shows\)/.test(src("web/src/components/demo-finished-story.tsx")) && /withoutCodes\(s\.why\)/.test(src("web/src/components/demo-finished-story.tsx")));

// ------------------------------------------------------------------------------------------------ QA-809, QA-393 (c)
const booking = src("web/src/modules/front-office/booking-public/type-page.tsx");
ok("QA-809 pass: the booked page says \"We will email the details to …\"", booking.includes("We will email the details to {email}."));
ok("QA-809 fail: it never claims \"We have sent the details\" (the email is sent later by a job, and can be refused)", !booking.includes("We have sent the details"));
const review = src("web/src/runtime/review.tsx");
ok("QA-393 (c) pass: a client on the Review page reads \"This page is for the firm's staff\"", review.includes(`<Notice title="This page is for the firm's staff">`));
ok("QA-393 (c) fail: it no longer names only the case officer (the representative of record works the case too)", !review.includes(`<Notice title="This page is for the case officer">`));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
