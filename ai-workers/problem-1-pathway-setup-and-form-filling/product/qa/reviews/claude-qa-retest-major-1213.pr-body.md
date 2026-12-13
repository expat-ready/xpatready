Title: qa: capability retest W3-1 — Majors QA-1074, QA-1077, QA-1078 closed; QA-1059 open (needs staging); new QA-1086 (Minor)

Records only, plus one qa check. Tested on main 1ddfa8c570; main's head 728e4decd6 has no app, test or schema change since then. Every run was on a fresh isolated copy, never :4400. Live AI was off, US$0.

## Verdicts
| Bug | Verdict | Proving run (exit code) |
|---|---|---|
| QA-1074 booking manage page: times under the sticky bar | **Closed** | `walk.mjs j_42` twice, both after 23:17 Toronto time (the hour the nightly went red): 33/0 exit 0 each; `check_fo3w_manage_browser.ts` 52/52 exit 0 |
| QA-1077 a sign-up firm's case stops the demo reset | **Closed** | qa p5 18/0 exit 0; `check_qa1077_demo_reset_signup.ts` 22/22 exit 0; `check_qa1077_reset_off_demo.ts` 6/6 exit 0 |
| QA-1078 passkey session lost on a page load (staging) | **Closed** | staging-walk run 49064158368 (main 96c929c9be): "reloaded: still signed in"; `check_qa1078_staging_passkey_session.sh` 3 PASS exit 0 |
| QA-1059 the decoy on the real Cognito pool | **Open: not retested, needs staging** | no run calls `session/passkey/start` for an unknown email on staging; local decoy checks 15/15 and 42/42 |

**QA-1074 passes on main:** #6568 fixed it. No QA1074-SLOTS lane is needed for the bug itself (question 2).

## Changed files
* `product/qa/BUGS.md`:
  * QA-1074, QA-1077 and QA-1078 are removed. They are moved word for word to `product/history/qa-bugs-closed-2026-12-13.md`.
  * QA-1059 gets its retest note.
  * New row QA-1086 (Bug · Minor): `check_csw3_firm_scope.ts` DW7 still fails after `check_ij2_firm_from_platform.ts` on one copy (164/165). This is test order, split from QA-1077's side note.
* `product/qa/reports/2026-12-13-capability-retest-majors.md`: the report.
* `studio/tests/qa/check_qa_6464_ij2_after_merge.ts`: p5 now expects the sign-up firm to be kept and its cases gone, per Lead 4's ruling on #6521, which supersedes Lead 3's "remove the firm too". Under the old expectation p5 was 17/1, failing only on "the firm left: 1".

## Question for the tech lead
1. QA-1059: the decoy probe on Cognito needs staging, which no run reaches. Should it become a runtime row (a deploy-smoke check calling `session/passkey/start` for 4 or more unknown emails)? Can QA-1059 drop to Minor until then?
2. QA1074-SLOTS: the bug is fixed by #6568. The row's other half (j_42 takes its day from a fixed clock) is not done. Retire the row, or keep it for that half only?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowiVent99YcDaVVyRh
