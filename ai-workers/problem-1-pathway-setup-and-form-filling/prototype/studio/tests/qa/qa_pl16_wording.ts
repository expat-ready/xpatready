// qa after-merge 10 Dec (PL-16-RELAND #6041; QA-1064, QA-1065): two client questions the client-words rules leave in
// staff words. Found by reading all 410 distinct client questions on every configured pathway (family of three).
//   QA-1064: person.bg_violent_org_membership (IMM 1294, a Yes/No) reads as a statement, not a question to "you"/"they";
//            its two sister facts already read "Have you ever been a member of or linked with a group that ...?".
//   QA-1065: relationship.child_relationship_type says "the subject" (staff word) to the client.
// Pure (no server). Fails today; passes when the client words cover both.  tsx studio/tests/qa/qa_pl16_wording.ts
import { clientQuestion } from "../../engine/runtime/client-words.ts";
import { recorder } from "../runtime/api.ts";
const { ok, summary } = recorder();
const VIOLENT = "Member of or associated with a group that engaged in or advocated violence for political or religious aims";
const CHILD = "How the child is related to the subject: natural son or daughter, stepchild or adopted child";
for (const self of [true, false]) {
  const who = self ? "you" : "they";
  const v = clientQuestion("person.bg_violent_org_membership", VIOLENT, { self });
  ok(`QA-1064 (${who}): the Yes/No on a violent group is asked as a question (${who})`, v.endsWith("?") && new RegExp(`\\b${who}\\b`, "i").test(v), v);
  const c = clientQuestion("relationship.child_relationship_type", CHILD, { self });
  ok(`QA-1065 (${who}): the child's relationship never says "the subject" to the client`, !/\bthe subject\b/i.test(c), c);
}
process.exit(summary() ? 1 : 0);
