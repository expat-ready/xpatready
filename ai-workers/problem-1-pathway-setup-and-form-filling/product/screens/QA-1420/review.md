# QA-1420 review: staff change their own password (PR #7741)

Reviewed commit `c1fb6319a7eb027c01f25536099ac601f122bf2f` (branch `claude/runtime-qa1420-change-password`, base origin/main), round 1, fresh context (screen-reviewer). Risky class: permissions and sign-in (REVIEW.md §5).

**1 Important, 2 Nit, 1 Pre-existing**

Verdict: **Ship after fixes** (Reviewer: Changes). Fix type: root cause (there was no staff change route; now there is one, with a screen).

## What I ran
- `tsx studio/tests/check_qa1420_change_password.ts`: 30 passed, 0 failed (local over HTTP plus the Cognito recorded fake).
- Isolated copy `rev_qa1420` :4433 (PLATFORM_IDENTITY=local), `check_qa1420_change_password_browser.ts 4433 xr_studio_rev_qa1420`: 19/19. Copy stopped.
- My own walk (scratch Playwright, same copy): keyboard only at 1024 px, Tab reaches Change password, Enter opens it, focus is on Current password, Tab order current › Show › new › Show › Save › Cancel; typed and Enter submits; the live region reads the success words and focus returns to Change password; one `platform.staff.password_changed` line (actor the person, detail `via local`, no password, email or token). 512 px wide (1024 at 200 % zoom): no sideways scroll. Six wrong current passwords: the sixth shows "Not changed · Too many tries. Wait 15 minutes and try again."
- `graph.mjs --check`: exit 0.

## Brief and claims, checked
| Claim | Result |
|---|---|
| Needs the current password; same rule as sign-up (`passwordBreaksRule`, `PASSWORD_RULE_WORDS`) | Met (code and tests: six rule breaks, each 422 PASSWORD_RULE) |
| Local stand-in and Cognito; Cognito uses ChangePassword with the session's own access token, never Admin | Met. The bearer the guard checks is the Cognito access token (as `cognito-passkey.ts` uses it); the fake refuses any other operation and the check asserts no Admin op |
| Other sessions end (AG-1-67), this one goes on | Met on success (revocation at authTime − 1 ms; guard, refresh and `inFirm` all refuse at or before it; test: older 401, this 200). Not met on an unknown provider outcome: Important 1 |
| One trail line; refusal line on wrong current password | Met (one line each, no secrets; checked in the DB) |
| Plain-word refusals: wrong current, rule, too many tries | Met, each on its field; 429 in a notice |
| Screen: My account › Profile, rule first, Show password on both, focus handling | Met (1440, 1024, 390, keyboard); axe 0 serious/critical at 1440 and 390 |
| Fails on main | Accepted: the API check cannot import `change-password.ts` on main; the browser check stops at the Password row |

## Findings
1. **Important** · `api/src/platform/identity/session/change-password.ts:123` (with :149 and :154) · bug class "fail-open on unknown outcome". The provider call is last inside the transaction, so any provider error rolls back the session ending and the trail line. For Cognito that is right when Cognito says no, but not when the outcome is unknown: the 3 s deadline (`COGNITO_DEADLINE_MS`) aborts after Cognito has applied the change, or a 5xx/InternalError arrives after it. Then `mapProviderError` answers 503 "The sign-in service could not be reached. Try again in a minute." Scenario: a person who suspects a stolen session changes their password; Cognito is slow; the password is changed at Cognito, the other (attacker's) sessions stay live, no `password_changed` line is written, and the screen tells them nothing changed. Their retry with the old password is then refused as "That isn't your current password" and counted as a try. This breaks AG-1-67 / SA7-D67 (5) and the brief's "signs out the other sessions or says why not". Fix: when the outcome is unknown (AbortError or TimeoutError, no HTTP status, or a 5xx), fail closed: still write the `password-changed` revocation (ending other sessions is always safe) and one trail line saying the outcome was unknown, and answer in plain words, for example "We could not confirm that your password was changed. Your other sessions were ended to be safe. Sign in next time with your new password; if it does not work, use your old one and change it again." Add a failing test first: `fakeCognitoChangePassword` applies the change, then answers a timeout or 500. Expect the other sessions ended, one line written and the new words shown.
2. **Nit** · `web/src/modules/platform/account/change-password.tsx:73` · bug class "duplicate text". The rule is shown first (the brief's ask) and again as the New password hint, and the form is also `aria-describedby` the rule. A screen reader hears it two or three times (visible in my 1024 px shot). Fix: drop the hint, or drop the form's `aria-describedby` and keep the hint for the field.
3. **Nit** · `web/src/modules/platform/account/change-password.tsx:66` · bug class "static ARIA state". `aria-expanded={false}` is constant, and the opener is removed while the form is open, so it never reads expanded and its `aria-controls` points to an id that does not exist yet. Fix: keep the button rendered with `aria-expanded={open}`, or drop both attributes, since focus moves into the form.
4. **Pre-existing** · `api/src/platform/identity/session/sign-in.ts:99` (AG1-RECOVER's file, not touched here) · bug class "stand-in accepts a shared password". On the local stand-in the Sample password still signs in after a person changes theirs. A change made after an AG1-RECOVER `resetTo` would also not be read. This is local only (Cognito has no stand-in) and is the builder's Question 2. Log it for a follow-up after #7700 merges.

## Questions (left-out work, P-582)
- The builder's Q3 is fair. Cognito's NotAuthorizedException is read as a wrong current password, so a token Cognito refuses would count as a try. Confirm it in the staging walk with a real pool.
- The Cognito branch of `features/platform-change-password.ts` `passwordChangeFrom` is not exercised by a check (the check builds `CognitoPasswordChange` directly). Low risk, reading only.

## D1–D20 (one line each; D17 and D20 simulated only)
D1 job fit 9 (does what the row asks) · D2 concept fit 9 (row's Expected met) · D3 words 9 (plain, field-level) · D4 layout 8 (in-place row; rule repeated, Nit 2) · D5 states 7 (empty, error, busy, done, 429; unknown-outcome state wrong, Important 1) · D6 keyboard 9 (walked) · D7 a11y 8 (axe 0; Nit 3) · D8 responsive 9 (390, 512, 1024, 1440) · D9 errors 8 · D10 authz 9 (@AnyStaff, own account only, current password needed, unknown field refused) · D11 data 9 (one revocation, one line) · D12 concurrency 8 (firm lock, `inFirm` re-check; Important 1) · D13 secrets 9 (none in lines or output; the check scans its own output) · D14 audit 9 · D15 tests 9 (each rule pass and fail; mutation stated) · D16 perf 9 · D17 user walk simulated only · D18 team look 9 · D19 docs/cards 9 · D20 founder walk simulated only.

BIC-01–20 (`EXPERIENCE.md` §6): N/A. My account is not a case-side screen.

## Journey score: 8 / 10
The person journeys pass: open, wrong current, rule, too many tries, Cancel, change, still signed in, new password signs in. They pass at 1440, 1024 and 390 px and keyboard only. Marked down for the unknown-outcome path (Important 1). No criterion is at 0.

## Could not check
- A live Cognito pool (US$0; recorded fake only).
- CI status on the head: GitHub GraphQL is not reachable from this session.
- Breaker findings: not mine to give.

Reviewer: Changes c1fb6319a7eb027c01f25536099ac601f122bf2f
