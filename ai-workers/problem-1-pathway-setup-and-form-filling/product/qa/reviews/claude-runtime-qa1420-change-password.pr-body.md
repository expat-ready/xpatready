Title: runtime: QA-1420 — staff change their own password on My account › Profile (current, new with Show, the rule first); other sessions end; one trail line

Fixes QA-1420

**What and why.** qa's BASICS-AUDIT (18 Dec, A639) logged Major QA-1420: "Staff cannot change their own password." The client portal had a change; staff had none. OWASP ASVS 4.0.3 2.1.5 (L1) says users can change their password. AG-1-67 / SA7-D67 (5) says a password change ends the person's other sessions. Founder decision (Founder desk 6, 18 Dec, "Yes, all four now"): a lane outside the 14-PR cap.

**As built.**
- **API**: `POST /api/platform/me/password {currentPassword, newPassword}`, any signed-in staff member (@AnyStaff). New file `api/src/platform/identity/session/change-password.ts`, wired by the new `api/src/features/platform-change-password.ts`. No other feature file is edited.
  - **Refusals before anything changes**, each a 422 on its own field in plain words:
    - current password missing: "Enter your current password.";
    - new password missing: "Enter a new password.";
    - new password breaks the sign-up rule: `PASSWORD_RULE_WORDS` with code PASSWORD_RULE. It is the same `passwordBreaksRule` that sign-up and set-password use;
    - the same as the current one;
    - the email address, in any case.
  - **Tries:** 5 wrong current passwords per person in 15 minutes (Sample, as the portal's), then 429 TOO_MANY_TRIES: "Too many tries. Wait 15 minutes and try again." A rule refusal is not counted.
  - **One transaction under the firm's lock** (`PlatformSession.inFirm`, which re-checks that the person is active, not signed out and has the same roles):
    1. One revocation row 1 ms before this session's sign-in time, reason `password-changed`. Every older session ends, both its token and its refresh cookie. This session goes on.
    2. One `platform.staff.password_changed` line on the firm's trail. It holds no password, no email and no token.
    0. First the person's own row lock (`FOR UPDATE`, the lock a sign-in elsewhere takes) and the newest revocation read again under it: a session ended meanwhile gets 401 SESSION_REVOKED and nothing changes (breaker B1).
    3. The provider's change, last. If the provider refuses, steps 1 and 2 roll back.
  - **Unknown outcome (review r1 Important, breaker B4):** if Cognito times out (3 s deadline, no retry) or answers 5xx, the password may have changed. We then end **every** session, this one too (reason `password-unconfirmed`, under the same row lock, at or after the latest sign-in), write one `platform.staff.password_change_unconfirmed` line, and say 503 PASSWORD_CHANGE_UNCONFIRMED: "We couldn't confirm the change with the sign-in service, so we signed you out everywhere, this device too, to be safe. Sign in again: try your new password first; if it is refused, use your current one." The screen closes the form (nothing typed kept) and shows a "Not confirmed" warning with these words and a "Sign in again" button that opens the sign-in card. The fail-safe has its own lock wait (15 s) and transaction time (20 s), and a 2xx the SDK cannot read counts as unknown too.
  - **A current password no password can be** (over 256 characters, a space at either end) is a wrong current password before Cognito is asked (breaker B3).
  - **Left as is, with a reason:** a sign-in that Cognito authenticated before the change but that our server records after it can survive (the Cognito tokens were issued with the old password; closing it needs Cognito's GlobalSignOut, an extra call; Question 4). Breaker B2 (a refused token reads as a wrong password) is Question 3.
  - **A wrong current password** writes one `platform.staff.password_change_refused` line.
  - **Local stand-in:** the sign-in port itself checks the current password (`LocalSignIn.password`, the sign-in page's rule). `LocalIdentityAdmin.changePassword` keeps the new one. That method is the one addition to `provider.ts`.
  - **Cognito:** `ChangePassword {PreviousPassword, ProposedPassword, AccessToken}` with the session's own access token. There is no Admin call. Errors are mapped by name only:
    - NotAuthorizedException → wrong current password;
    - InvalidPasswordException or InvalidParameterException → the rule;
    - PasswordHistoryPolicyViolationException → "Choose a password you have not used before.";
    - LimitExceededException or TooManyRequestsException → 429;
    - anything else → `mapProviderError` (busy, not set up, unreachable, provider error).
    - Cognito's own message is never passed on.
- **Screen**: My account › Profile gets a **Password** row (`web/src/modules/platform/account/change-password.tsx`, plus 2 lines in `account-page.tsx`).
  - "Change password" opens the form in place. The rule comes first ("Your new password: Use 12 to 256 characters…"), then Current password and New password, each with Show password, then Save new password and Cancel.
  - A refusal shows the server's words on its field, and that field gets focus (a wrong current password is also cleared). Other refusals show in a notice.
  - Success is announced in a live region: "Your password was changed. You've been signed out on your other devices; this one stays signed in." The form closes and focus returns to Change password.
- **Show password field** (`web/src/components/ui/password-input.tsx`): byte-identical to #7678 SHOW-PASSWORD's file (git blob ff003d3205), so when both PRs merge, git sees two identical adds and they do not conflict. See Questions.

**Checks and results** (this cloud copy, 18 Dec):
- `tsx studio/tests/check_qa1420_change_password.ts`: exit 0, 38 passed, 0 failed (round 2 adds a 200 the SDK cannot read and the fail-safe waiting out a 7 s row hold; round 1 added 6: the race with a sign-in elsewhere, the unknown outcome twice, this session ended after it, the throttle, an impossible current password).
  - Local over HTTP:
    - no session → 401;
    - each field refusal, with an unknown field refused too;
    - a wrong current password (one refused line, nothing ended);
    - the right one (one changed line; an older live session ended, 401; this session 200);
    - the new password signs in and the old one does not; a second change;
    - 5 wrong tries, then 429 even with the right password, then a change 15 minutes later;
    - rule refusals not counted.
  - Cognito, through the recorded fake (`tests/fixtures/qa1420-cognito/fake-change-password.ts`, new; AG1's fixture is untouched):
    - one ChangePassword with the session's own AccessToken and no Admin call;
    - NotAuthorized, InvalidPassword, PasswordHistory, LimitExceeded and InternalError each mapped, with the line and the session ending rolled back.
  - Nothing printed holds a password or a token.
- `tsx studio/tests/check_qa1420_change_password_browser.ts 4431 xr_studio_runtime_qa1420` on an isolated copy (PLATFORM_IDENTITY=local): exit 0, 22/22 (round 2 adds the "Not confirmed" state at 390 with a played 503, axe 0, and Sign in again).
  - At 1440 a person:
    - signs in with password and code, then sees the Password row and Change password (aria-expanded);
    - sees the rule first, in the server's exact words;
    - has focus on the current password, with the autocomplete values current-password and new-password;
    - uses Show and Hide on each field (aria-pressed).
  - The refusals in the browser:
    - a new password that breaks the rule is refused on its field before anything is sent;
    - a wrong current password shows the server's words on its field (cleared, focused) and writes one line;
    - Cancel closes the form and sends nothing.
  - The success at 1440:
    - the live region says the password changed, focus returns and one line is written;
    - the page is still signed in;
    - the new password passes the password step.
  - axe 0 serious or critical with the form open and an error, at 1440 and at 390. No sideways scroll at 390, Show is 36 px tall, no page error.
- `run-suites.sh --changed` selected every suite, because a new feature file is imported by no suite. As the skill says, I ran the suites of the touched files: `run-suites.sh --only` on 8 suites, exit 0, all PASS:
  - `check_qa1420_change_password` 38/0 and `check_qa1420_change_password_browser` 19/19;
  - `check_features_registry` 27/0, `check_pf4b_session_reads` 57/0, `check_pf4bs_callback` 35/0;
  - `check_pf4bp_passkey_page_browser` 42/42, `check_pf4bp_passkey_list_browser` 22/22, `check_pf4bs_signin_page_browser` 32/32.
- **Fails on main** (`7a08605c`, the same test files copied into a worktree of main):
  - the API check exits 1 with ERR_MODULE_NOT_FOUND for `change-password.ts` (no route);
  - the browser check, on an isolated copy of main (:4432), exits 1 at "Profile has a Password row with a Change password button".
- Type check (`product/tools/typecheck.mjs`, as CI): exit 0, "no new type errors (15 known, 0 fixed)".
- `graph.mjs --check`: exit 0. `count-any --against origin/main`: 413 → 413. `tools/safety/route-sweep.ts`: exit 0 (the new route is @AnyStaff on /api/platform).

Done when: `tests/check_qa1420_change_password.ts` and `tests/check_qa1420_change_password_browser.ts` pass twice on a fresh isolated copy and fail on main; CI green on the head; a reviewer Approve on the head; the breaker has no open Must. Stop after 3 tries on any step.

Mutation: in `change-password.ts`, dropping the `platformSessionRevocation.create(…)` line turns `check_qa1420_change_password.ts` red: 26 passed, 4 failed, including "QA-1420 pass (AG-1-67): the person's older session is ended (401), this session goes on (200)" with `{"older":200,"now":200}`.

Explainer: staff could not change their own password. Now My account › Profile has Change password. You type your current password and a new one that meets the rule, which is shown first. Your other sessions end, and this one stays signed in.

**Before and after:** before, Profile listed name, email, roles, licence, two-step and passkeys, with no password control (qa's `shots/firm-account-1440.png`). After, a Password row with Change password. Screenshots on this copy (git-ignored): `product/screens/QA-1420/screenshots/change-password-error-1440.png`, `change-password-done-1440.png`, `change-password-390.png`.

**On the demo:** at :4400, sign in as any staff member, open My account › Profile, choose Change password, try a wrong current password, then the Sample password and a new one such as "Harbour-light-2026".

**Cost:** US$0. No model call and no AWS call (recorded answers only). Live AI off.

**Round 1** (reviewer Block at c1fb6319, breaker 1 Must): Important 1 / B4 unknown outcome → fixed (fail-safe, above); B1 race → fixed (row lock, fail test "QA-1420 fail (breaker B1)…" was red before); B3 → fixed with a test; Nit rule read 2–3x / B5 → `aria-describedby` dropped, the rule is read once as the field hint; Nit static `aria-expanded` → removed; Pre-existing Sample password → Question 2; B2 → Question 3.

**Round 2** (reviewer Block at 0ed4e3b1: Important 5, Nit 6; breaker: no Must): Important 5 / N5 (the page looked signed in after "Not confirmed") → fixed with a browser check; Nit 6 (a 2xx the SDK cannot read) → fixed with a test (red without the fix); breaker N2 Minor (the fail-safe lost to Prisma's 5 s default under a held row) → fixed with a test (red without the fix); N1 Major (a sign-in begun with the old password finishes after the change) → Question 5, it lives in `sign-in.ts` (AG1-RECOVER's file); N3 Minor (two Cognito sign-ins in one second, older than this PR) and N4 Minor (FIRM_BUSY words when one's own sign-in holds the row; `inFirm`'s shared words) → listed for the follow-up, not changed here; B5 remainder (the rule paragraph and the hint show the same words on screen; read once) → kept, the brief asks for the rule first.

**Questions** (each with my recommendation):
1. **Question for the tech lead: the shared Show password field.** #7678 SHOW-PASSWORD (open) adds `components/ui/password-input.tsx`. This PR adds the same file byte for byte (blob ff003d3205), because a builder does not build on an unmerged PR. If #7678 changes that file before it merges, whichever PR merges second gets a conflict on that one file, settled by taking #7678's version. Recommendation: keep it as is. The other way: I wait for #7678 and drop my copy.
2. **Question for the tech lead: the local stand-in's Sample password.** On a local server, `LocalSignIn` accepts the Sample password beside a person's own password (`sign-in.ts`, which is AG1-RECOVER's file, so I did not touch it). After a local change, the old *own* password stops working, but "Sample-pass-01" still signs in. Cognito has no such stand-in. AG1-RECOVER (#7700) also adds `resetTo` in `LocalSignIn`, which takes precedence over `LocalIdentityAdmin.passwordOf`. So on the stand-in, a change made after a reset would not be read until the next reset. Recommendation: after #7700 merges, a small follow-up in `sign-in.ts` makes a local change also update `resetTo` (or clear it), and stops accepting Sample once a person has set their own password. That is local only, so not a blocker here.
3. **Question for the tech lead: Cognito's NotAuthorizedException.** Cognito uses this one error both for a wrong previous password and for a refused token, and we never read its message. The guard has already checked the token and our revocation rows, so this PR reads it as a wrong current password (counted as a try, with a refusal line). Recommendation: confirm in the staging walk with a real pool. Unconfirmed against a live pool, and so is which error a pool sends after repeated wrong tries.

4. **Question for the tech lead: a sign-in in flight during the change.** One authenticated at Cognito before the change but recorded after it keeps its session. My recommendation: accept for now (narrow window, same person) and file a follow-up for GlobalSignOut after a change.
5. **Question for the tech lead: a sign-in begun before the change (breaker r2 N1, Major, not Must).** The password step's attempt lives 15 minutes and the code step does not check for a password change since (`sign-in.ts:141`, `:265-301`, AG1-RECOVER's file). My recommendation: a follow-up row after #7700 merges — the code step refuses an attempt older than the person's latest `password-changed` revocation.

Duplicate check: searched open PRs ("change password", "QA-1420", "my-account": #7700 AG1-RECOVER is forgot-password, #7678 SHOW-PASSWORD is the toggle, #7572 and #7591 touch the account page for other rows), branches (none), `BACKLOG*.md` (no row), `main`'s code (no staff change route; the portal's `client-identity/password.ts` is for clients only) and `qa/BUGS.md` (QA-1420 itself); none. AG1-RECOVER's files (`recover.ts`, `sign-in.ts`, `cognito-sign-in.ts`, `recover-pages.tsx`, `password-sign-in.tsx`, `routes.tsx`, `tests/fixtures/pf4bs-cognito/fake-sign-in.ts`) are not touched. `account-page.tsx` is also touched by #7591 (2 added lines here, an import and a row), and `features/platform-staff-read.ts` and `session/routes.ts` are left alone.

Docs read: @aws-sdk/client-cognito-identity-provider@3.1161.0 ChangePasswordCommand (the installed package's `dist-types/commands/ChangePasswordCommand.d.ts` and `models_0.d.ts` ChangePasswordRequest)

Card changed: `api/src/platform/MODULE.rows/QA-1420.md` (api-platform), `web/src/MODULE.rows/QA-1420.md` (web-shell), `web/src/components/MODULE.rows/QA-1420.md` (web-components).

Card unchanged: api-features (one new feature file by its rules; no entry point, invariant, table or test of the card moves). Pre-existing on main, not this PR: `api/src/MODULE.cases.md` is 41 lines, over module-cards' 40.

Permissions: a new staff route on any signed-in person's own account only (no other person, no role or key change). The Lead reads the diff before the label.

Size: about 700 changed lines across 14 files. Most are the two checks and the Cognito fake.
