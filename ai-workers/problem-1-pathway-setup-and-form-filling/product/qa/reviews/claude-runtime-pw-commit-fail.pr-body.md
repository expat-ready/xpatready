Title: runtime: PASSWORD-CHANGE-COMMIT-FAIL — a password change whose own commit fails after the sign-in service took it ends every session and keeps one line

No migration, no schema, no money, no shared contract changed. Identity path (a staff member's own password change, QA-1420): fresh reviewer and breaker. Live AI off, US$0.

## For the founder (three lines)
1. When staff change their password and the sign-in service accepts it but our own save then fails, they are now signed out everywhere and told to sign in again with the new password.
2. Before, their other sessions stayed open and nothing was written in the firm's history.
3. The normal change, and every refusal, work exactly as before.

## Explainer
What changed: `prototype/studio/api/src/platform/identity/session/change-password.ts`, plus its test.
* `StaffPasswordChange.change` calls the provider (`port.change`) last inside its transaction, so a refusal rolls the revocation and the line back. But a failure after `port.change` returned (the COMMIT itself: a constraint, a lost connection, the transaction's limit, P2028 turned into FIRM_BUSY by `inFirm`) fell into the last `else` of the `catch`: the try given back, the raw error thrown (a 500, or "try again" for FIRM_BUSY, which then fails as a wrong current password), the other sessions open and no audit line, while the provider already held the new password.
* Now a local `changed` flag is set as `port.change` returns; any failure after it takes the existing fail-safe path (the `PASSWORD_CHANGE_UNCONFIRMED` branch): under the person's row lock a `password-unconfirmed` revocation that ends every session, this one too; one `platform.staff.password_change_unconfirmed` line whose detail carries `why: commit-failed` and whose summary says the sign-in service changed it but our record failed; one server log line with no password, token or email; then the same 503 PASSWORD_CHANGE_UNCONFIRMED words ("… try your new password first …"), never the raw database error.
Why: row PASSWORD-CHANGE-COMMIT-FAIL in BACKLOG.md (Lead 21's diff read of #7741, 18 Dec).
What could break: the unknown-outcome branch is shared; its existing lines (Cognito 5xx, timeout, garbled 200, a row held 7 s) still pass unchanged, and their line's detail is unchanged (`why` is added only for commit-failed). Callers searched: `PlatformPasswordController` (the only caller), `check_qa1420_change_password.ts`, `check_qa1420_change_password_browser.ts` (the screen already shows the 503's words).

## Plan
1. Test first: a deferred constraint trigger on the check's scratch database refuses the changed line at COMMIT (so after ChangePassword returned); expect 503 unconfirmed, every session ended, one unconfirmed line with `commit-failed`, this session then 401.
2. `changed` flag after `port.change`; the fail-safe branch also when `changed`; answer `unconfirmed()` for commit-failed.

## Done when
* "a test makes the commit fail after the change and finds every session ended and one audit line": the three `PASSWORD-CHANGE-COMMIT-FAIL fail→safe` lines in `tests/check_qa1420_change_password.ts` (503 in plain words with Cognito asked once; one `password-unconfirmed` revocation and one `password_change_unconfirmed` line naming commit-failed, the rolled-back changed line absent; this session then 401 SESSION_REVOKED).
* Stop after 3 tries: passed on the first try.

## Mutation
* The new test against main's `change-password.ts`: **38/41, exit 1**, the three new lines FAIL (`DriverAdapterError: commit refused for the check`, no session ended, no line). On the branch: **41/41, exit 0**.

## Checks
* `run-suites.sh --changed origin/main..HEAD` chose 97 suites (3 files changed); stopped at the 580 s foreground limit after 14 suites, no FAIL before the stop. As `/next` §4 says, the touched files' suites ran by their usage lines: `run-suites.sh --only "check_qa1420_change_password.ts check_qa1420_change_password_browser.ts"` **exit 0** (41/41, 22/22). The PR's check runs the rest.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* No walk at 1440 px: the change is a server failure path a person cannot trigger by screens; the browser suite (22/22) walks My account › Profile › Change password unchanged.

## Review
* Round 1, a fresh screen-reviewer on 9d68a6d554296cdd3454239e5317636127808ae7: **Approve**, 0 Important, 1 Nit, 1 Pre-existing (re-ran 41/41; main's `change-password.ts` with the branch's test 38/41). Breaker on the same head: **Approve**, 0 Blocker, 0 Major, 3 Minor (its probes: a lost connection at COMMIT, a sleep past the 12 s limit, i.e. P2028 as FIRM_BUSY, and the local stand-in port all took the fail-safe: 503, one revocation, one line). Notes not committed.
  * Reviewer Nit 1 (no test for a coded failure after the change): the breaker's P2028/FIRM_BUSY probe showed the path holds; not added as a suite line (a 12.5 s sleep per run). Kept as stated.
  * Reviewer Pre-existing 1 = breaker Minor 1 (the fail-safe's own transaction fails too → raw 500, sessions stay open): the same gap is on main's unknown-outcome path; the 503's words say "we signed you out everywhere", so the fix needs other words for "not signed out". Under Questions as a follow-up row.
  * Breaker Minor 2 (the words say the service did not confirm, while here it did): the row asked for the existing path; under Questions (recommendation unchanged).
  * Breaker Minor 3 (the log line does not name the failure's kind): left; the error class is the only safe extra, a follow-up row may add it.
  * Both noted: a commit that succeeded with its acknowledgement lost records both lines and two revocations; safe, only noisy.

Duplicate check: searched BACKLOG.md (only PASSWORD-CHANGE-COMMIT-FAIL names it), history/BACKLOG-done-*.md, open and closed PRs ("PASSWORD-CHANGE-COMMIT-FAIL": none; the one open PR touching `identity/session/`, #7700 AG1-RECOVER, touches `sign-in.ts`, `recover.ts`, `cognito-sign-in.ts`, not `change-password.ts`), main's code (the last `else` of the `catch` still there) and qa/BUGS.md; none.

Docs read: none (no new library API: Prisma's interactive `$transaction` and the Cognito SDK calls are unchanged; the test's deferred constraint trigger is plain PostgreSQL SQL in the scratch database).

Card unchanged: api-platform (`api/src/platform/MODULE.md`, QA-1420 fragment) lists `check_qa1420_change_password.ts` and the route already; no entry point, table or test file changes.

Touches: `prototype/studio/api/src/platform/identity/session/change-password.ts`, `prototype/studio/tests/check_qa1420_change_password.ts`.

On the demo: no visible change in the normal path; on :4400 My account › Profile › Change password works as before.

Cost: US$0.

Questions:
* For the tech lead: the 503's words ("We couldn't confirm the change with the sign-in service …") are reused for commit-failed, as the row says; what the person must do is the same (sign in again, new password first). Recommendation: keep one message; the line's `why` tells the cases apart for the firm.
* For the tech lead: a follow-up row PASSWORD-CHANGE-FAILSAFE-FAIL (runtime, identity): when the fail-safe transaction itself fails, answer a 503 whose words do not claim the sign-out, log "sessions NOT ended" with the error's class name, and test it with a trigger that refuses the fail-safe line. Recommendation: Should, before production (pre-existing on main).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
