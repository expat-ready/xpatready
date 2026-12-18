# Review: AG1-RECOVER (staff "Forgot your password?"), PR #7700

Branch `claude/ag1-recover`, head ff3a56a0dc0aeb67f64c242a7a77e9687c0514eb, round 1 (full diff `git diff origin/main...HEAD`, 17 files).
Fresh reviewer (screen-reviewer role); did not build or break this row. Risky PR (sign-in), REVIEW.md §5.

**0 Important, 3 Nit, 2 Pre-existing**

## What I ran
* `tests/check_ag1_recover.ts`: **43 passed, 0 failed** (exit 0).
* `tests/check_ag1_recover_browser.ts`: **26 passed, 0 failed** (exit 0; web/dist current, `web-fresh.sh ensure`).
* Not run: `run-suites.sh` (as told). The builder's suite list is taken as stated; CI is the gate.
* Environment note: the cloud copy had no `psql`/`createdb`/`dropdb` under `/opt/homebrew/opt/postgresql@18/bin` (the path the checks use), so I linked them to `/usr/lib/postgresql/18/bin`. That folder is outside the repository and the links are still there. The checks used the Postgres already listening on :54329. I started no server of my own.

## The brief, line by line
1. **"Forgot your password?" → a page for the email, with the same words, status and timing class for any email; the code goes through the custom sender.**
   Met. `password-sign-in.tsx` shows the link on the firm card only. `recover.ts:86-97` decides the 200 `{sent, words}` before any work. `issue()` (who the person is, ForgotPassword, the mail, the audit line) is detached and floored at 400 ms. The only other answer is the per-address 429, which is the same for any email. The stand-in mails through `handleCustomEmail` with `CustomEmailSender_ForgotPassword` ("Reset your password"). The Cognito fake hands the code to the same sender. Proved by (1) pass/fail, the 700 ms slow-provider timing check and the stand-in lines.
2. **Code + new password under the pool policy (ConfirmForgotPassword); every session ends; the authenticator is not reset.**
   Met. The rule is checked first and the code stays usable (`recover.ts:119`). `passwordBreaksRule` matches `deploy/cdk/lib/service.ts:259`. Every email then goes to ConfirmForgotPassword. On success the door writes a `password-reset` revocation row under the person's row lock, plus one audit line, and the provider signs the person out everywhere. Proved: the other tokens get 401, there is no refresh token at the fake, and the next sign-in asks for the code (step `code`, not `set-up`).
3. **The Owner/Admin `reset-two-step` makes the next sign-in ask to set up; no route sets another person's password.**
   Met on the fake. A non-Owner gets 403. Before the two-step reset the step is `code`; after it the step is `set-up` with a new key. The AG-1-11 scan has a planted-route fail case. The setter/caller allow-list pins `AdminSetUserPassword` and `ConfirmForgotPassword` to the two adapters, called only from the callback, sign-up and the reset door.
4. **Tests, and no weakened test.**
   - `check_forms_qa53.ts` adds the two doors to the reviewed list with their exact 503s. The list is longer, so the check is stricter.
   - `check_pf4b_session_reads.ts` changes the controller count from 5 to 6, which matches the new controller.
   - `check_pf19r_every_sender.ts` adds `recover.ts` to SENDERS with counts `{}`. It also adds a named, one-file exemption (`CALLERS_CLASSIFIED`). That exemption applies only while `recover.ts` is itself classified in SENDERS. The S1 "unclassified caller" rule stays for every other file.
   None of the three is weakened.

## Breaker findings: are the claims true?
* **B1 (Major), fixed at the root.** The unknown/deactivated shortcut is gone. `recover.ts:129-134` asks ConfirmForgotPassword for every email with a 6-digit code. The person's state is applied only after the answer. The fail checks are the 700 ms slow-provider timing check and the forced LimitExceeded/TooManyRequests check. Both pass, and the PR body says each fails with the fix reverted. The remaining real-Cognito question is in Questions 1.
* **B2 (Minor), fixed.** Over the per-email limit the answer is 429 TOO_MANY_TRIES. It is counted for unknown emails too (`recover.ts:122`), so it is the same for everyone and no longer says "That code didn't work". It has a fail check.
* **B3 (Minor), fixed at the root.** The sealed attempt now carries `t` (`sign-in.ts:282`). The code step refuses 401 ATTEMPT_EXPIRED when there is a revocation row at or after `t`, other than `another-device` (`sign-in.ts:319-321`). Every other revocation reason (sign-out, sign-out everywhere, two-step reset, deactivation, firm lock, closure) ends all sessions at the guard, so refusing the open attempt is consistent with them. Old attempts without `t` fall back to `x - ATTEMPT_MS`. It has a fail check.
* **B4 (cosmetic), the reason is accepted.** The title truncation at 200% zoom comes from the shared `Frame` header. See Pre-existing 2.

## Findings

### Nit
1. **`api/src/platform/identity/session/sign-in.ts:229-231`. Bug class: misplaced doc comment.** `endedSince` was inserted between `personOf`'s JSDoc ("The person an attempt was opened for…") and `personOf` itself. Editors now show that text on `endedSince`, and `personOf` has none. Fix: move `endedSince` (and its own comment) above line 229, or below `personOf`.
2. **`api/src/platform/identity/session/recover.ts:134`. Bug class: misleading refusal after a side effect.** Take a person whose firm was locked, or who was deactivated, after a code was sent. If they submit a valid code, Cognito has already changed the password and used up the code, but the door answers "That code didn't work". It writes no `password_reset` line and ends no sessions; deactivation and the lock already ended them. Nothing leaks and the person cannot sign in either way. Fix: add a comment saying the provider has already changed the password here, or write a distinct audit line ("reset refused after the provider accepted the code") so support can see what happened.
3. **`api/src/platform/identity/session/sign-in.ts:129-130` (stand-in only). Bug class: claim narrower than worded.** On `PLATFORM_IDENTITY=local`, `LOCAL_SAMPLE_PASSWORD` still signs in after a reset. "The old password no longer signs in" is proved on Cognito only. The stand-in is local, so this is safe to leave; one comment line would say so.

### Pre-existing
1. **`deploy/cdk/lib/service.ts:274` with `accountRecovery: EMAIL_ONLY` at `:260` (on main). Bug class: control bypass via the public client.** The App client has no secret and its id is public, so anyone can call Cognito's ForgotPassword and ConfirmForgotPassword directly, without our door. A reset done that way changes the password but skips our `password-reset` revocation row, the global sign-out and our per-email limits. Only the code-holder can do it, so it is not a takeover, but "every session ends" holds only through our door. This was already possible on main; this PR does not make it worse. A later row: a Cognito trigger on `PostConfirmation_ConfirmForgotPassword` that ends sessions, or another route to the same effect.
2. **The shared `Frame` header (`web/src/components/frame`). Bug class: truncation at zoom.** The title is cut ("Reset your pa…") at 200% zoom (breaker B4). The truncation is in the shared component. The card's own heading says the title in full and axe is clean.

## Questions (left-out work, P-582)
1. **Real Cognito's attempt limit and unknown emails.** The B1 check forces LimitExceededException for both a staff email and an unknown one. Whether a real pool with preventUserExistenceErrors ever answers "Attempt limit exceeded" for an email nobody has (rather than CodeMismatch every time) is not verified. If it does not, a staff email shows 429 after Cognito's limit while an unknown one shows 401, which is an enumeration path at the provider. Suggest the staging walk tries 6 wrong codes on a staff email and on an unknown one, and compares the answers. If they differ, map "slow" to the same answer as our per-email limit, with a floor.
2. **Silent mail drop.** The forgot door's limit of 3 mails per email per 15 minutes can be used up by anyone. The answer still says "sent" (breaker B2, second half). This is kept by design, for no enumeration. Worth one line in the row or the register so support knows.
3. The builder's touch-list question (`cognito-sign-in.ts` and `recover.ts` instead of `cognito.ts` and `routes.ts`) is for the tech lead. I agree with "keep".

## Journey score (journey-test, reviewer role): 8/10
* The scripted journeys pass: link, forgot, reset (wrong code, weak password, mismatch), success, sign-in again with the authenticator, keyboard-only, axe-clean, and no secrets in the address or storage.
* Data underneath is checked: revocation row, audit lines, provider sign-out.
* Points off: I walked no visible-browser journey of my own in this cloud copy, and the provider behaviour is proved on the fake only (Questions 1).
* No criterion scores 0.

## Product words
"Forgot your password?", "Send code", "Change password", "Send a new code", "two-step sign-in", "authenticator code" and "Reset your password" match the row and the sign-in card's existing words. There are no personal names, and the Sample limits are labelled.

Reviewer: Approve ff3a56a0dc0aeb67f64c242a7a77e9687c0514eb

## Round 2 (diff only, P-277): `git diff ff3a56a0..f53ca5cc43cb8d26cec7b63c034f37e47535975d`
Fresh reviewer (screen-reviewer role), no earlier round on this PR. Read only the diff: `recover.ts` (+3/-2), `sign-in.ts` (comment moved), `tests/check_ag1_recover.ts` (+7), the PR body and the round-1 report.

**0 Important, 0 Nit, 0 Pre-existing**

Round 1 had no Important to check. Its Nit 1 (misplaced `personOf` doc comment) is fixed: `sign-in.ts:236` now sits on `personOf`, and `endedSince` keeps its own comment. Nits 2 and 3 are answered in the PR body with a reason (kept); that is accepted.

### The fix: root cause
* **`recover.ts:105-107`.** `issue()` is detached from the request (`forgot` answers before it finishes), and the no-session door has no request firm. `MessagesMail.send` (`messages/send/mail.ts:35-41`) writes a firm's outbox row in a plain `$transaction`, so under the walls (PF-12, firm-scoped database access) it ran as no firm and was refused. The send, including its `dispatch()` after the commit, now runs inside `withFirm(p.firmId, …)`. This fixes the root cause, not a symptom: it supplies the missing firm context at the one write in the detached work that lacked it.
* **Complete.** I checked the other work in `issue()`. `signIn.person(email)` is the door lookup, unchanged and outside this diff. `LocalSignIn.forgot` is in memory only (`sign-in.ts:109-112`). The audit line `this.line(...)` already wrapped itself in `withFirm` (`recover.ts:157-158`). On the `reset` path, `endSessions` and `refusedLine` already use `withFirm`. No other database write in this door runs without a firm. The firm is `p.firmId`, the same value `firmOf` returns to `handleCustomEmail`, so the mail cannot be written for another firm.

### The new test is meaningful
* `check_ag1_recover.ts:78-80` wraps the fake `mail.send` to record `currentFirm()` at each send. `:308-309` asserts exactly one send to the person's address, made as their firm (`firmOf(Q)`).
* **It fails without the fix.** I checked out f53ca5cc in a throwaway worktree, put round 1's `recover.ts` back and ran the check: `43 passed, 1 failed`. The new line FAILed with `[false]`, meaning the send ran with no firm. The worktree was removed afterwards, and nothing tracked was changed.
* **On the head:** `44 passed, 0 failed`, exit 0.
* **No test weakened.** The diff only adds lines to the check. The earlier "unknown email gets no mail" and sender-words assertions are unchanged.
* Limit: the fake proves that the firm context is present. It does not prove that the real `MessagesMail` accepts the row under the walls. The builder's 1440 px walk on an isolated copy with the real MailPort covers that (PR body: first walk exit 1, then exit 0). I did not re-walk it.

### PR body
The claims match the diff: 44/0, the round-1 summary, the walk, and the new Questions 2 (no custom email sender trigger wired in `deploy/cdk`, so staging sends Cognito's default reset mail) and 3 (the staging attempt-limit comparison, from round 1 Question 1). Question 2 is left-out work for the tech lead (P-582). It is named, and no deploy file changes.

Reviewer: Approve f53ca5cc43cb8d26cec7b63c034f37e47535975d
