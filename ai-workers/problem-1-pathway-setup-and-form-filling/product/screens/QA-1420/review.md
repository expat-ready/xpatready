# QA-1420 review, round 2: staff change their own password (PR #7741)

Reviewed `git diff c1fb6319a7eb027c01f25536099ac601f122bf2f..0ed4e3b16a9016707b385daf93203eada9494203` only (REVIEW.md §6, round 2 is diff only). Branch `claude/runtime-qa1420-change-password`. Same reviewer as round 1. Risky class: permissions and sign-in (REVIEW.md §5).

**1 Important, 1 Nit, 0 Pre-existing** (new in this round; round-1 findings are below by number)

Verdict: **Block**. Under REVIEW.md §6, an Important still open after round 2 is a Block, and the tech lead decides. The fix is small: see finding 5.

## What I ran
- `tsx studio/tests/check_qa1420_change_password.ts`: 36 passed, 0 failed.
- Mutation in a throwaway worktree (scratchpad, since removed; the clone is untouched):
  - With `lockPerson` removed, the B1 check fails: `{"changed":true,...}`.
  - With the `PASSWORD_CHANGE_UNCONFIRMED` branch disabled, the three fail-safe checks fail.
  - So both fixes are proved by tests that fail without them.
- Isolated copy `rev_qa1420` on :4433 (PLATFORM_IDENTITY=local), `check_qa1420_change_password_browser.ts 4433 xr_studio_rev_qa1420`: 19/19. The copy is stopped.
- My own walk of the new warning state, on the same copy at 1440 and 1024 px (scratch Playwright):
  - The local port cannot produce the state, so I routed POST /me/password to the server's 503 PASSWORD_CHANGE_UNCONFIRMED body and wrote the `password-unconfirmed` revocation row.
  - The result is under finding 5. Screenshot: scratchpad `walk/unconfirmed-1024.png`.

## Round-1 findings, checked
| # | Round 1 | Now |
|---|---|---|
| 1 | **Important**: an unknown Cognito outcome failed open | **Fixed, root cause** (`change-password.ts:134`, `:188-199`). An AbortError, TimeoutError, no status or a 5xx now gives 503 PASSWORD_CHANGE_UNCONFIRMED. In its own transaction, under the person's row lock, it writes a `password-unconfirmed` revocation at max(now, last sign-in, this session's sign-in time). That ends every session, this one included, and writes one `platform.staff.password_change_unconfirmed` line with no secrets. A 4xx refusal (ForbiddenException, a throttle) still ends nothing. This is proved by the 500, the abort past the deadline, this session's later 401, and the throttle cases. |
| 2 | Nit: the rule was read 2–3 times | Fixed. The form's `aria-describedby` was dropped, so a screen reader hears the rule once, as the field hint. It still shows twice on screen, which is the brief's "rule first" plus the hint, and is acceptable. |
| 3 | Nit: `aria-expanded` was static | Fixed: the attribute and `aria-controls` are removed, and the browser check no longer asserts them. |
| 4 | Pre-existing: the stand-in still accepts the Sample password | Unchanged. It is the builder's Question 2, local only. |
| B1 | Breaker: the change raced a sign-in elsewhere | Fixed (`:155-159`, `:173`). The change now takes the person's row `FOR UPDATE` and reads the newest revocation again under that lock. A session ended meanwhile gets 401 SESSION_REVOKED and nothing changes. The check replays `recordSignIn` in psql, and it fails without the lock. |
| B3 | Breaker: an impossible current password got the new-password rule | Fixed (`:174`). A current password over 256 characters, or with a space at either end, is now a counted wrong current password, and Cognito is never asked. The check covers it. |

## Concurrency: what the fixes could have broken
- **Lock order, change path.** It takes the firm row `FOR NO KEY UPDATE` (`inFirm`), then the person's row `FOR UPDATE`, then the inserts. The inserts take `KEY SHARE` on the firm and person rows.
- **Lock order, `recordSignIn`** (`service.ts:211`). It takes the person's row `FOR UPDATE`, does a plain read of the firm, then the inserts take `KEY SHARE` on the firm. `KEY SHARE` never conflicts with `NO KEY UPDATE`.
- **Result: no deadlock.** The two paths meet only on the person's row. The order is the one `PlatformSession.endSessions` (`session/service.ts:77-81`) already uses.
- **Unconfirmed path.** It takes the person's row, then `KEY SHARE`, which is the same shape as `recordSignIn`.
- **Lock waits.** The person's lock inherits `lock_timeout` 1.5 s from `lockFirm`, so a long sign-in gives FIRM_BUSY, never a hang. A sign-in for the same person now waits behind the Cognito call (3 s or less), within its transaction limit.
- **Revocation time on the unconfirmed path.** It is the same formula as `endSessions`, so a later local sign-in is dated after it and lives. A Cognito re-sign-in within the same second could be refused, but that is the existing `endSessions` behaviour, and a real re-sign-in takes longer than that.

## New findings (in this diff)
5. **Important** · `web/src/modules/platform/account/change-password.tsx:59` and `:76` · Bug class: "state contradicts screen; claim the tests do not prove".
   - On PASSWORD_CHANGE_UNCONFIRMED, the page shows "Not confirmed … we signed you out everywhere, this device too … Sign in again". The server has ended this session.
   - The page still shows the whole signed-in app, with its header and Sign out. The form stays open with both typed passwords still in the fields (14 and 18 characters) and Save enabled.
   - The notice has no sign-in action, and focus stays on Save. Only a reload or the next call (a 401) brings the sign-in card.
   - The PR body says "The screen shows it as a 'Not confirmed' warning", but no browser check covers the state: the browser diff only drops the `aria-expanded` assertion.
   - This is a fix PR. The API fixes the root cause; the screen handles only the symptom.
   - Fix: on that code, clear both fields and end the session here (`session.ts:124 endSession`, with a reason whose words the sign-in card shows), so the sign-in card opens. Or at least close the form and give the Notice an `action` "Sign in again" that does this.
   - Add a browser check: route the 503 as I did and expect the fields cleared and the sign-in card (or the action).
6. **Nit** · `api/src/platform/identity/session/change-password.ts:134` · Bug class: "fail-open on a 2xx".
   - A 2xx whose body the SDK cannot read (a deserialization error carries `httpStatusCode` 200) falls through to `mapProviderError`. That means a 502 with nothing ended, although Cognito changed the password.
   - It is unlikely, since the body is `{}`.
   - Fix: `status >= 500 || status < 300` joins the unknown-outcome branch.

## Questions (left-out work, P-582)
- The builder's Question 4 is accepted with its reason. A sign-in that Cognito authenticated before the change but that we record after it keeps its session (and ends this one). Following it up with GlobalSignOut after a change is a fair register row for the Lead.
- If the unconfirmed transaction itself fails (the database is down), its error replaces the 503 and nothing is revoked. That is a double fault, so no finding, but worth one line in the follow-up.

## D1–D20 (changes from round 1 only; D17 and D20 simulated only)
- D5 states: 7, unchanged. The unknown outcome is now safe on the server but contradicted on screen (5).
- D9 errors: 9 (B3).
- D12 concurrency: 9 (B1 lock and fail-safe; lock order checked above).
- D15 tests: 9 (mutations fail).
- The others are as in round 1.
- BIC-01–20: N/A (My account is not case-side).

## Journey score: 8.5 / 10
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Change, wrong current, rule, Cancel, and the new password signs in (19/19) |
| Next step obvious | ½ | Unconfirmed state: "Sign in again" with no way to do it (5) |
| Plain words | 1 | The new 503 words are plain and say what to try first |
| Feedback and state | ½ | The warning shows (role status, tone warn), but the page still looks signed in, with the passwords kept (5) |
| Correct data | 1 | One revocation and one line per outcome; no secrets (API check) |
| Error recovery | 1 | A reload gives the sign-in card; the race gives 401 |
| Accessibility and sizes | 1 | axe 0 at 1440 and 390 (builder) and on my unconfirmed state at 1440 and 1024 |
| Speed | 1 | No step over 1 s locally, except the deliberate race wait |
| Visual quality | 1 | Team look (screenshot) |
| Trust and sources | 1 | Sample banner; no AI |

No criterion is at 0. Pass on the score, but finding 5 is open.

## Could not check
- A live Cognito pool. The recorded fake only, at US$0.
- CI on this head.
- A real screen reader.

Reviewer: Block 0ed4e3b16a9016707b385daf93203eada9494203
