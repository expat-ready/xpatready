// WORDING-RUNTIME-FORMS: plain words in the client's questions, the case and front-office pages, from qa/BUGS.md (copy
// only). One line per class; each fails on main before this change. Pure (no server, no database), US$0.
//   tsx studio/tests/check_wording_runtime_forms.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { clientQuestion } from "../engine/runtime/client-words.ts";
import { COPY, supportReasonOf } from "../web/src/modules/platform/audit/contract.ts";
import { historyWords } from "../web/src/modules/front-office/assessment/contract.ts";
import { goingColdWords } from "../web/src/modules/front-office/automation/contract.ts";
import { showsPrepareLink, STATUS } from "../web/src/modules/front-office/retainers/contract.ts";
import { acceptedDay, clientReads } from "../web/src/pages/client-words-copy.ts";
import { recorder } from "./runtime/api.ts";
const { ok, summary } = recorder();
const src = (p: string) => readFileSync(join(import.meta.dirname, "..", p), "utf8");

// Class 1, client questions in the client's words (QA-1064, QA-1065, and the two found beside them).
const staff = /\b(?:the subject|the traveller|the form about)\b/i;
for (const self of [true, false]) {
  const who = self ? "you" : "they";
  const v = clientQuestion("person.bg_violent_org_membership", "Member of or associated with a group that engaged in or advocated violence for political or religious aims", { self } as never);
  const c = clientQuestion("relationship.child_relationship_type", "How the child is related to the subject: natural son or daughter, stepchild or adopted child", { self } as never);
  const s = clientQuestion("case.subject_is_principal_applicant", "Whether the subject the form is about is the principal applicant, rather than the principal applicant's spouse, common-law partner or dependent child", { self } as never);
  const t = clientQuestion("case.visit_contact_relationship", "Relationship of the person or institution to be visited to the traveller", { self } as never);
  ok(`WRF-1 (QA-1064, QA-1065; ${who}): the client's questions are questions to ${who}, with no staff words`,
    v.endsWith("?") && new RegExp(`\\b${who}\\b`, "i").test(v) && [c, s, t].every((q) => q.endsWith("?") && !staff.test(q)) && !/\bto they\b/.test(c), [v, c, s, t]);
}

// Class 2, a reason or count said in words, never only in raw data or a wrong count (QA-802, QA-889, QA-894).
ok("WRF-2 (QA-802): a support session's reason reads in words, and the page no longer says sessions are not recorded",
  supportReasonOf({ supportReason: " Ticket 42: fee question " }) === "Ticket 42: fee question" && supportReasonOf({}) === null && supportReasonOf(null) === null
  && !/once support sessions are recorded/.test(COPY.sessions) && /data-audit-reason/.test(src("web/src/modules/platform/audit/activity-log-page.tsx")), COPY.sessions);
ok("WRF-2 (QA-889): History counts one run as \"1 run\"", historyWords(1, false) === "History (1 run)" && historyWords(3, false) === "History (3 runs)" && historyWords(20, true) === "History (20+ runs)", historyWords(1, false));
ok("WRF-2 (QA-894): the going-cold mark says the setting is a floor (\"7 or more open days\"), never the idle count",
  goingColdWords(7) === "No activity for 7 or more open days" && /goingColdWords\(q\.data\.goingCold\.openDays\)/.test(src("web/src/modules/front-office/automation/follow-ups.tsx")), goingColdWords(7));

// Class 3, one name for one thing and a way on (QA-852, QA-853, QA-854).
const page = src("web/src/modules/front-office/retainers/retainer-page.tsx"), declined = src("web/src/modules/front-office/retainers/declined.tsx");
ok("WRF-3 (QA-853): the text names the button it means (\"Edit\"), never \"Edit and resend\"",
  !/data-next-step>Edit and resend/.test(declined) && /data-next-step>Edit makes version/.test(declined) && !/Edit and resend/.test(STATUS.DECLINED.tip + STATUS.EXPIRED.tip), STATUS.DECLINED.tip);
ok("WRF-3 (QA-852, QA-854): a disabled Save says why, and a withdrawn retainer links to its prospect",
  /data-save-hint>Change something above to save version/.test(page) && /data-withdrawn-prospect>Open prospect/.test(page));
ok("WRF-3 (QA-854, review I1): the withdrawn retainer's link shows only to someone who may prepare a retainer, never to a read-only person",
  showsPrepareLink("WITHDRAWN", true, true) && !showsPrepareLink("WITHDRAWN", true, false) && !showsPrepareLink("WITHDRAWN", false, true) && !showsPrepareLink("DECLINED", true, true)
  && /showsPrepareLink\(r\.status, r\.mayChange, can\(me, R_KEY\.draft\)\)/.test(page));

// Class 4, what is shown is what is stored, in the team's date (QA-1163) and a check that says what is wrong (QA-1144 (a)).
const r = clientReads("Where were you born?", "Where were him born?"), same = clientReads("Where were you born?", " Where were you born? ");
ok("WRF-4 (QA-1163): \"The client reads\" shows the stored wording; typed words are a labelled preview; the date reads 13 Dec 2026",
  r.reads === "Where were you born?" && r.preview === "Where were him born?" && same.preview === null && acceptedDay("2026-12-13T10:00:00Z") === "13 Dec 2026" && acceptedDay("2026-09-03T10:00:00Z") === "3 Sep 2026"
  && !/toLocaleDateString\(\)/.test(src("web/src/pages/client-words-panel.tsx")), { r, day: acceptedDay("2026-12-13T10:00:00Z") });
ok("WRF-4 (QA-1144 (a)): the funds check no longer says a negative amount \"is 0\"", !/for the stay is 0\./.test(src("tests/runtime/setup_visitor_visa.ts")));

process.exit(summary() ? 1 : 0);
