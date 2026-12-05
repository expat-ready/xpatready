# Review: PF-4bs part 3b (R1.5 staff sign-in with two-step), branch `claude/runtime-pf4bs-3b`

Round 1, full review of head `be842830dcc07b0cff62a40b123eb9984db5d3b3` against base `origin/main` fb3168220 (REVIEW.md §6.1).
Risky PR (sign-in, REVIEW.md §5): every Important is fixed, or resolved with a one-line reason, before Approve.
Rulings implemented (Lead 6 on #4738): QA-831 (one neutral answer for every password refusal), QA-833 (a wrong or old
authenticator code writes `platform.staff.sign_in_refused` with reason `wrong_code` / `old_code`, never the code).

**Summary: 1 Important, 3 Nit, 1 Pre-existing**

## What I ran
* `studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf4bs_sign_in.ts` (from `prototype/`):
  **94 passed, 0 failed**, exit 0, 58 s.
* Browser suite not run (the caller's instruction; the builder reports 32/32, exit 0).
* Journey test (`journey-test` skill, reviewer role): **not scored**. This PR changes an API door's words and audit lines,
  not a screen; the caller scoped the browser run out. The qa walk W5 is now a scripted browser check in
  `tests/check_pf4bs_signin_page_browser.ts:224-246`, which I read but did not run.

## Checked, no finding
* **Enumeration through the new audit write (`sign-in.ts:268-270`).** The extra lookup (`personOf`) runs only on the code
  door, after the attempt was opened. `a.p` comes from the attempt that the server sealed, which it issues only after the
  right password, so the caller cannot choose it. A caller who reaches this branch already knows the email and password.
  The answer body and status are unchanged (`CODE_REFUSED` for both reasons), so the extra DB round trip tells nobody
  anything new. The password door (`password()`) has no new lookup, and its `settle(since)` floor still covers every refusal.
* **No code value in any log or audit row.** `refusedLine` writes `detail: { staffId, why }` and a summary built only from
  `why` (`sign-in.ts:199-201`). `why` is one of two literals (`old_code` / `wrong_code`, `sign-in.ts:270`), and the code
  is never interpolated into it. The Cognito adapter's error path maps only the error *name* (`cognito-sign-in.ts:153`).
* **Old-code detection in the local stand-in (`sign-in.ts:100-104`).** The new check runs only when the code was refused.
  It looks at steps `at+1` down to `at-10`. The accepted window (`at-1..at+1`) is in that range, but a code there only
  reaches the check when its step is `<= last` (already used). That makes "used" give `old-code`, and an earlier-window
  code also gives `old-code`. A random wrong code collides with one of the 12 steps about 12 times in a million, and only
  the audit reason would be wrong. Each refused code costs at most 12 HMACs, and the existing per-attempt, per-person and
  per-address limits cap that. Sound.
* **QA-831.** One string for the unknown email, a wrong password and a try over the limit
  (`sign-in.ts:151`, `refused()`); the API check compares whole bodies (`check_pf4bs_sign_in.ts:176-181`). The 429
  `slow` (per address, not per email) and the inactive and locked answers (after the right password only) are unchanged
  and leak no email. Pass and fail are both present.
* **QA-833 tests.** Stand-in wrong code gives +1 `wrong_code` (`check_pf4bs_sign_in.ts:136-140`). A replayed code gives +1
  `old_code` and no `wrong_code` (`:151-155`). Cognito wrong code gives +1 `wrong_code` (`:372-375`). Each would fail
  without the change (the PR body's mutation lines; consistent with my reading).
* Rule 12 (every file belongs to the row): the 5 code files and the PR-body record all belong to PF-4bs 3b.

## Findings

1. **Important — untested branch (a claim the tests do not prove).**
   `api/src/platform/identity/session/cognito-sign-in.ts:153`. The PR's Plan says Cognito's `ExpiredCodeException` now
   maps to `"old-code"`, so the audit line says `old_code`. No test makes the Cognito fake answer `ExpiredCodeException`:
   `tests/fixtures/pf4bs-cognito/fake-sign-in.ts:124` only answers `CodeMismatchException`. If someone deleted the new
   ternary, every check would still pass. The only Cognito check (`check_pf4bs_sign_in.ts:375`) covers `wrong_code`.
   **Fix:** give the fake a one-shot hook that answers `ExpiredCodeException` for the next `AdminRespondToAuthChallenge`
   (keep the recorded `CodeMismatchException` as the default). Then add a DW8 check: the answer is 401 `CODE_REFUSED` with
   `SIGN_IN_WORDS.code`, `old_code` goes up by 1 for `C.id`, and `wrong_code` stays the same. Alternatively, drop the
   mapping and say so in the PR, since the recorded answers never produce it.

2. **Nit — missing filter, copied lookup.** `api/src/platform/identity/session/sign-in.ts:192-198`. `personOf` is the
   third copy of the staff-to-firm lookup (`person()` at `:182-190`, `samePerson()` at `:205-217`), and it leaves out
   `person()`'s `firm.status === "DELETED"` filter. A refusal line can then be written into a closed firm's audit if the
   firm was closed between the two steps. **Fix:** share one helper with `person()` that keeps the DELETED filter.

3. **Nit — wording vs code.** `sign-in.ts:101` and the PR body say "a code the app showed in the last 5 minutes". The
   loop covers `at+1 .. at-10`: the next step plus about 5.5 minutes back. **Fix:** say "the last 5 to 6 minutes (12
   steps)", or loop `at-10 .. at+1` and state the steps.

4. **Nit — check could flake.** `tests/check_pf4bs_sign_in.ts:140`. The "code is in no audit line" check runs
   `detail::text like '%<6 digits>%'` over the **whole** `audit_event` table. A 6-digit run inside an unrelated UUID,
   timestamp or number in any other row would fail it by chance. **Fix:** limit it to `action =
   'platform.staff.sign_in_refused' and detail->>'staffId' = O.id`, or compare `detail` to exactly `{staffId, why}`.

5. **Pre-existing — refusal words not updated.** `api/src/platform/identity/service.ts:228` and `:234`.
   `localSessionAfterCode` still answers "That email and password don't match." when the person's firm or the sign-in
   record is missing. That happens after the right password *and* code, which is the "a right password is called wrong"
   case that QA-831 names. This diff did not cause it; log it for a later row.

## Questions (left-out work, P-582)
* 3b's web half (set-password page on `/sign-in/callback`, "Send a new set-password link") and QA-832 ("That took too
  long" on the fifth wrong code) are named as left out in the PR body. The Lead should add the rows.
* On a real Cognito pool, a reused code may come back as `CodeMismatchException` (the recorded answers) and so be logged
  as `wrong_code`, not `old_code`. Nobody has checked this against a real pool (`fake-sign-in.ts:31-33`). The QA-833
  ruling's `old_code` may never appear in production audits. A register row for the real-pool check is suggested.

Reviewer: Changes be842830dcc07b0cff62a40b123eb9984db5d3b3
