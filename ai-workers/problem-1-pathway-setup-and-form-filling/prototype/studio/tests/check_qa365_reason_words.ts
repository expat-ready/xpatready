// QA-365 (bulk Minor lane I, validation and limits): a finding's reason (acknowledge, waive, dismiss) needs words, as a
// pass's reason on Ready to file does: "..." and "---" are refused on the reason field; a reason in words is accepted.
// Pure contract check: no server, no database, no model call (US$0).
//   tsx studio/tests/check_qa365_reason_words.ts
import { FindingReason } from "../contracts/findings.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 200)}` : ""}`); };
const refusedOnReason = (reason: string) => { const r = FindingReason.safeParse({ reason }); return !r.success && r.error.issues.some((i) => i.path[0] === "reason"); };

ok("QA-365 fail case: \"...\" (no letter or digit) is refused on the reason field", refusedOnReason("..."));
ok("QA-365 fail case: \"---\" is refused on the reason field", refusedOnReason("---"));
ok("QA-365 fail case: \"- - - -\" is refused on the reason field", refusedOnReason("- - - -"));
ok("QA-365: the refusal says the reason needs words", (FindingReason.safeParse({ reason: "..." }).error?.issues[0]?.message ?? "").includes("words"), FindingReason.safeParse({ reason: "..." }).error?.issues[0]?.message);
ok("QA-365 pass case: a reason in words is accepted", FindingReason.safeParse({ reason: "Checked against the passport (Sample)" }).success);
ok("QA-365 pass case: a short reason with letters (\"x y z\") still passes, as before", FindingReason.safeParse({ reason: "x y z" }).success);
ok("QA-365 pass case: a reason in another script is words too", FindingReason.safeParse({ reason: "पासपोर्ट देखा" }).success);
ok("unchanged: an empty reason is still refused", refusedOnReason("   "));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
