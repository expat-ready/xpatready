// WORDING-SCREENS (qa/BUGS.md plain-words rows): a person reads words, never a key, code or decision number. One pass and
// one fail line per class: QA-504 (a missing permission names the action and who grants it, never the key), QA-169 (the
// change-set check names no raw key), QA-870 (the Activity log names a setting and a switch in words), QA-890 (the Usage
// table and CSV name a feature in words), QA-1116 (the finished story's result reads without codes in brackets), QA-809
// (the booking page claims no send it cannot promise), QA-393 (c) (the Review page's refusal names the firm's staff).
// No server, no database (US$0).
//   tsx studio/tests/check_wording_screens.ts
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { hasOwnWords, missingPermission, permissionAction } from "../api/src/platform/identity/permission-words.ts";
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
  /manage the platform settings\. Ask the Platform Owner/.test(sys) && permissionAction("agent/case:view.own") === "see your own cases" && permissionAction("agent/prospect:view.all") === "see everyone's prospects" && permissionAction("agent/invoice:show") === "see invoices", sys);
// Review r1 I2: every key literal in api/src reads as words of its own, never the key and never a hyphenated verb.
const grepOut = (args: string[]) => { try { return execFileSync("grep", args, { encoding: "utf8" }); } catch { return ""; } };
const allKeys = [...new Set((grepOut(["-rhoE", String.raw`"(agent|system)/[a-z-]+:[a-z.-]+"`, ROOT + "api/src"]).match(/(agent|system)\/[a-z-]+:[a-z.-]+/g) ?? ([] as string[])).concat(["agent/report:view.own", "agent/report:view.all", "agent/report:view-financial", "agent/report:export"]))];
const unworded = allKeys.filter((k) => !hasOwnWords(k) || KEY.test(permissionAction(k)) || /[:/]|\{t\}/.test(permissionAction(k)));
ok(`QA-504 pass (review r1 I2): all ${allKeys.length} key literals in api/src have words of their own ("share notes with the client", "set when booking types can be booked")`,
  allKeys.length > 140 && unworded.length === 0 && permissionAction("agent/note:share-with-client") === "share notes with the client" && permissionAction("agent/booking-event-type:configure-availability") === "set when booking types can be booked", unworded);
ok("QA-504 fail: an unknown verb or area still reads as words, never the key", permissionAction("agent/new-area:do-thing") === "do thing new area" && !hasOwnWords("agent/new-area:do-thing"));
// Review r1 I3 and Pre-existing 1: no 403 MISSING_PERMISSION line in api/src builds its words from a key. One named
// exception: front-office/booking/service.ts:122, held by open PR #6796 (it is changed once that PR merges).
const keyed = grepOut(["-rn", "MISSING_PERMISSION", ROOT + "api/src"]).split("\n").filter((l) => /permission this needs \(|This needs the permission \$|no report permission \(|needs \$\{REPORT_KEYS/.test(l) && !l.includes("front-office/booking/service.ts"));
ok("QA-504 fail: no refusal in api/src prints the key (the guards, reports, the booking feed and consult), and no sentence the helper makes holds a key",
  keyed.length === 0 && ![staff, sys, missingPermission(["agent/case:edit", "agent/case:view.all"])].some((t) => KEY.test(t)), keyed.map((l) => l.slice(ROOT.length, ROOT.length + 160)));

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

const notSwitch = renderLine(row({ action: "x.y", entity: "case", detail: { paid_from: false, paid_to: true } }), new Map());
ok("QA-870 fail (review r1 Nit 1): a field that is not a setting keeps its true/false", notSwitch.changes[0]?.words === "paid: false → true", notSwitch.changes);

// ------------------------------------------------------------------------------------------------ QA-890: usage
ok("QA-890 pass: the three counted features read as words (\"Invite a staff member\", \"Open a case\", \"Upload a document\")",
  featureName("staff_invite") === "Invite a staff member" && featureName("case_open") === "Open a case" && featureName("document_upload") === "Upload a document" && featureName("portal") === "Portal");
ok("QA-890 fail: the Usage table shows no code cell, and the CSV writes the feature's name, not its code",
  !src("web/src/modules/system/business-page.tsx").includes("<code>{u.feature}</code>") && src("api/src/platform/analytics/routes.ts").includes('csvRow(["Usage", featureName(u.feature)'));

// ------------------------------------------------------------------------------------------------ QA-1116: finished story
// Review r1 I4: the real stage titles and lines of api/src/finished-story.ts, read from the file.
const story = src("api/src/finished-story.ts");
const titles = [...story.matchAll(/await stage\("[^"]+", "([^"]+)"/g)].map((m) => m[1]);
const shownTitles = titles.map(withoutCodes), codeLeft = shownTitles.filter((t) => /\((?:C\d|P-|QA-|BR-)/.test(t));
ok(`QA-1116 pass (review r1 I4): the ${titles.length} stage titles read without codes ("The family case moves to release 2")`,
  titles.length >= 8 && codeLeft.length === 0 && shownTitles.includes("The family case moves to release 2") && shownTitles.includes("Facts answered and confirmed by the right people"), shownTitles);
ok("QA-1116 fail: the page reads the title through withoutCodes; a short real code in brackets (\"(T4)\", \"(IMM5257)\") is kept (review r1 Nit 2)",
  /withoutCodes\(s\.title\)/.test(src("web/src/components/demo-finished-story.tsx")) && withoutCodes("a slip (T4) and (IMM5257)") === "a slip (T4) and (IMM5257)");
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
