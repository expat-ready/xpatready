**What and why.** R1.5 (staff sign-in with two-step), PF-4bs part 3b, the Lead's two rulings on #4738 (Lead 6, 3 Dec 12:2x IST):
* **QA-831 (Major):** after 5 wrong passwords for one email from one address, the right password was told "That email and password don't match." for 15 minutes. Now every password refusal (unknown email, wrong password, a try over the limit) gives one neutral answer, "That didn't work. If you're sure of your password, wait 15 minutes and try again." (OWASP Authentication Cheat Sheet: generic responses). The limit stays hidden from a guesser, and nobody is told a right password is wrong.
* **QA-833 (Minor):** a wrong or old authenticator code wrote no audit line. Now each one writes `platform.staff.sign_in_refused` with reason `wrong_code` or `old_code`, as a wrong password does. The code itself is never written.

**Not in this PR (question 1 below):** the set-password page on `/sign-in/callback` and the "Send a new set-password link" button. Both need part 4's API, which is not on main: `POST /api/platform/session/callback` takes only `{code}`, and there is no `POST staff/:id/set-password-link`. The 3a split on #4660 placed 3b after part 4's API.

**Plan.**
* `api/src/platform/identity/session/sign-in.ts`: `SIGN_IN_WORDS.refused` uses the neutral words. `CodeAnswer.why` adds `"old-code"`. The stand-in calls a code "old" when it is one the app showed in the last 5 minutes or one already used. The code door looks up the attempt's person (`personOf`) and writes the refusal line with `wrong_code` or `old_code`.
* `api/src/platform/identity/session/cognito-sign-in.ts`: Cognito's `ExpiredCodeException` maps to `"old-code"`. The recorded answers give `CodeMismatchException` for a reused code, so on Cognito, wrong and old share one reason unless Cognito says expired.
* `ports/contracts/sign-in-port.contract.ts`: a used code is refused as `"code"` or `"old-code"` (both adapters pass).
* `tests/check_pf4bs_sign_in.ts`: QA-831 and QA-833 checks on the stand-in, plus a QA-833 check on the Cognito adapter.
* `tests/check_pf4bs_signin_page_browser.ts`: the new words, and qa I's W5 (`tests/qa/check_qa_r1_5_signin_walk.ts` on #4738) as a test. Six wrong passwords, then the right one from one address: every answer is the neutral words, with no code step and no session. Another address still reaches the code step.

**Checks and results** (on fb5f969a9 unless named):
* `tsx studio/tests/check_pf4bs_sign_in.ts`: 94/94, exit 0; 95/95, exit 0 after the review r1 fix (a check for Cognito's `ExpiredCodeException`). 96/96, exit 0 after the #4754 review fixes (a replayed accepted code 6 minutes later is `old_code`). On main's `sign-in.ts` and `cognito-sign-in.ts` with these tests, it is 89 passed and 5 failed, exit 1: the 5 new QA-831 and QA-833 checks fail before the change and pass after it.
* `zsh studio/tools/isolated.sh runtime_pf4bs3b 4573 start --ttl 60 PLATFORM_IDENTITY=local && tsx studio/tests/check_pf4bs_signin_page_browser.ts 4573 xr_studio_runtime_pf4bs3b`: 32/32, exit 0. On main's door code it is 27/32, exit 1: the W5 test fails, and so do the checks that now expect the neutral words.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (a shared port contract changed). Per `/next` §4, the suites that use the touched files ran instead (the two above). `check_forms_qa53.ts` checks only these doors' 503 status, which did not change. The PR's GitHub check runs the rest.
* `tsc -p studio/api/tsconfig.json --noEmit` ran out of memory in this cloud container (exit 134, not a type error); CI's typecheck covers it.
* Review r1 (Opus screen-reviewer, `screens/PF-4bs-3b/review.md`): Changes, with 1 Important, 3 Nits and 1 Pre-existing. I1: nothing tested the Cognito `ExpiredCodeException` → `old-code` mapping. It is fixed with a DW8 check that fails without the mapping (exit 1) and passes with it. Two of the Nits are fixed: the comment now gives the real span, and the no-code-in-audit check is scoped to the person. Nit `personOf` (a third copy of the staff lookup) is left as is: it mirrors `samePerson`, and a refactor of the door belongs in its own row. Pre-existing: `service.ts:228/234` (the local stand-in door) still has the old words; it is not this door and goes to a later row.
* #4754 reviews (Copilot 3 findings, Claude Code Review 1 Nit; Claude approved): every one is fixed; each answer is in a PR comment. The stand-in's old-code window now covers an attempt's whole 15 minutes, so a replay after 10 steps is `old_code`. The check for it fails with the old 12-step window (exit 1) and passes with the new one. The `sign-in.ts` and `cognito-sign-in.ts` headers now match the code.
* `node product/tools/graph.mjs --check`: exit 0. `node studio/tools/count-any.mjs --against origin/main`: 415 at base 415, exit 0.

**Before and after:** before, a wrong password said "That email and password don't match.", and so did the right password over the limit. After, every refusal says "That didn't work. If you're sure of your password, wait 15 minutes and try again." A wrong or old code now leaves an audit line.

**On the demo:** at http://localhost:4400 sign out. On the sign-in card, type a staff email and a wrong password: the neutral words show. Then try the Sample password `Sample-pass-01` and a wrong 6-digit code: the audit has a `sign_in_refused` line with reason `wrong_code`.

**Cost:** US$0. No network, no AWS, no model call.

**Risk:** medium (a sign-in PR counts as risky, REVIEW.md §5). Only words and audit lines change; the limits and answers' codes are unchanged. What a person could notice: a first wrong password now also says "wait 15 minutes" (the Lead's ruling: one answer for all, so the limit is not visible).

**How to revert:** revert this PR. No migration, no data.

**Explainer**
What changed: one neutral message for every refused password, and an audit line for each wrong or old authenticator code.
Why: QA-831 found that a locked-out person was told their right password was wrong; QA-833 found wrong codes left no trace (Lead 6's rulings on #4738).
What could break: a test or page that expects the old words; the suites that use them are updated and pass.

**Questions** (answered by Lead 6, 3 Dec 12:5x IST):
1. Part 3b's web half needs part 4's API. **Answer:** this PR (QA-831, QA-833 and the W5 browser test) merges first. Part 4's API is its own next PR, and the web half of 3b goes on top of it. The hand-over is in `qa/reviews/claude-runtime-pf4bs-3b.handover.md`.
2. Cognito and a reused code. **Answer:** if a real pool answers `CodeMismatchException`, mapping it to `wrong_code` is acceptable, because the person sees the same answer. **To confirm on staging** with the founder's AWS session; it stays as it is here.
3. QA-832 (the fifth wrong code says "That took too long"). **Answer:** it is fixed with the web half, not here.

**Done when** (each a pass and a fail):
* QA-831: after the 5-tries limit the right password, a wrong password and an unknown email give one identical neutral 401 body, and no refusal says "don't match" (`check_pf4bs_sign_in.ts` DW3 "QA-831"; `check_pf4bs_signin_page_browser.ts` "QA-831 (qa W5)"). Both fail on main and pass here.
* QA-833: a wrong code writes `sign_in_refused` with `wrong_code` (stand-in and Cognito), and a used code writes `old_code`. The code value is in no audit line (`check_pf4bs_sign_in.ts` DW2 and DW8 "QA-833"). These fail on main and pass here.
* ci green.

Stop after 3 tries on any one failing check, then a "Question for the tech lead" comment.

Docs read: none (no new library API; the AWS SDK's existing `ExpiredCodeException` name, already listed in cognito-sign-in.ts's header)

Mutation: the neutral words reverted to "That email and password don't match." -> `check_pf4bs_sign_in` "QA-831 pass" and "QA-831 fail" fail (exit 1)
Mutation: Cognito's `ExpiredCodeException` → `old-code` mapping removed -> `check_pf4bs_sign_in` "QA-833 fail→line on Cognito (review I1)" fails (exit 1)
Mutation: the stand-in's old-code window cut back to 12 steps -> `check_pf4bs_sign_in` "QA-833 fail→line (PR #4754 Copilot)" fails (exit 1)
Mutation: the refusal line on a wrong code removed -> `check_pf4bs_sign_in` "QA-833 fail→line" (three checks) fail (exit 1)

Duplicate check: read origin/main fb3168220 (c2ed00c1e and after) on 3 Dec. PF-4bs parts 1, 2a, 2b and 3a are merged. Open PRs: #3214 (the concept only), #4738 (qa records and the W5 walk), and `claude/runtime-pf4pa-signin` (R1.62's client portal sign-in, which applies the same QA-831 rule in `client-identity/` with no shared files). No other open PR touches `identity/session/`. `qa/BUGS.md`: QA-831 and QA-833 are owned by PF-4bs 3b. None found.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo3gsBZJ4HibJtkJZX
