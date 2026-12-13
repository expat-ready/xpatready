# claude/pensive-newton-xweu2q-demo — PR comments (NIGHTLY-RED-1211, main red on check_demo_script)

## Cause (P-502, evidence)
- Every merge-queue batch since 17:29 UTC 13 Dec fails shard (22): "DEMO-SCRIPT mutation: a Partial capability (R1.5) on scene 6 fails the check — it passed" (draft #6894 job 151165907258; draft #6895 job 151166122062). Reproduced on main 9675287cec: FAIL, exit 1.
- The mutation leaned on R1.5 really being Partial in CAPABILITIES.md; #6852 (140e6f2b43, qa: R1.5 Works) changed that. An out-of-date check.

## Fix
- The Partial mutation judges against a copy of the capabilities with R1.5 marked Partial; the real check and the other five mutations are unchanged.

## Evidence
- check_demo_script.ts on the fix: 7 passed, 0 failed. Typecheck PASS (15 known). run-suites --changed --modules: every chosen suite PASS, retries 0.

## Review (P-303)
- Fresh reviewer: Reviewer: Approve c021637737fd01d55caa04869e5ef089f7fbf0ec. Nits, not taken (optional): the forced copy's failure text says "on origin/main"; nothing now tests readCaps on a real Partial row (a small inline-table case would).

## For the Lead
- This unblocks the queue (#6845, #6856 and others). Separate: batch #6895's shard (16) S4 failure is #6887's (tests/qa/check_qa_client_link_explore_1213.ts, tests/qa/qa_cl_stale.ts write their own /opt/pw-browsers rule).
