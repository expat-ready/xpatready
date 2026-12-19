# Review, round 1: CL-AD2 (bug cluster AD2, item R1.80): sign-up "Confirm your email"

**3 Important, 1 Nit, 1 Pre-existing**

Reviewed `b90c0816a7ca1e276a12b997dc401ecf5b983d1e` (`git diff origin/main..b90c0816a7`). The branch head `c7dd02b626f77c6f410eb79178e860584b41345b` changes only the PR body file, so this verdict covers that head's code too.
Risky PR (REVIEW §5): it adds a public route on the sign-up door. Each Important must be fixed, or resolved with a one-line reason the reviewer accepts, before Approve.
Concept: there is no `concept.md` for a bug cluster, so I judged against the brief (`night/briefs/2026-12-18-5.md`, refreshed 21:04 IST) and the rows QA-1428 and QA-1429.
Fix PR: QA-1428 is a missing capability and this PR builds it (**root cause**). QA-1429 is done for the firm key only. The case, client, lead and prospect numbers stay open, as the brief says and the PR body records.

## Verdict
**Ship after fixes.** The approach is right: the body carries the token only, the old row ends as REPLACED, the old expiry is kept, the wrong-code count carries over, the limits are shared, and verify's 404 is reused. Three Importants have clear fixes.
**Verdict: Block** until I1–I3 are fixed. In REVIEW.md §4's words this is **Changes**, not a rework.

## What I ran (isolated copy `rev_ad2` :4611, `PLATFORM_IDENTITY=local`, never :4400; stopped after, its database dropped)
* `npx tsx tests/check_cluster_ad2_signup_verify.ts 4611 xr_studio_rev_ad2`: run 1 gave **28/28, exit 0**; run 2, on a fresh database, gave **28/28, exit 0**.
* My own API probes and a browser walk (scratchpad, not committed; journey report beside this file). Results:
  * Holds: the expiry is unchanged across a new code (same `expires_at`). After a new code, 4 earlier wrong codes plus 1 more ends the sign-up (then the right code gives 404).
  * Holds: a sign-up ended by 5 wrong codes gives 404 on resend. `{token, email}` gives 422.
  * **Breaks:** two resends at once, see I1.
* `graph.mjs`: exit 0. `POST /public/signup/resend` is listed under G3 ("no page uses it") only because the tool cannot see the page's `call()` helper. It lists `signup/verify` the same way, so this is not a finding.

## Findings
**I1. Important: race; the provider emails before the row is claimed.** `api/src/platform/firms/signup.ts:184-202`, `api/src/platform/firms/signup-identity.ts:124-133`.
* What happens: two "Send a new code" requests for one sign-up (two tabs, or a retried request) both pass the one-minute check on the same old row, and both call `identity.reissue`, which emails a code. Only one wins the `updateMany`.
* On the local identity, `reissue` overwrites the code on the **same subject**, so the loser's code replaces the winner's.
* Probe after 62 s, two parallel POSTs:
  * the answers were `404` and `200`, and 2 emails were sent;
  * the losing email's link gives 404;
  * the winning email's link with its own code gives **422 CODE_WRONG**.
* **Neither email works.** The tab that got the 404 shows "This link cannot be used" and tells the person to sign up again.
* On Cognito (staging) the subject is new each time, so the winner's email works but the other email is dead. The page says to use the newest email, and that may be the dead one.
* The comment at `:194` accepts a dead email only when the row was confirmed meanwhile, not for this case.
* Fix (root cause):
  1. Claim before sending: keep an in-process set of pending ids being resent, and answer `RESEND_TOO_SOON` to a second request while one is in flight.
  2. Make `LocalSignUp.reissue` return a **new subject**, as Cognito's does, so only the row's subject decides which code works.
  3. Add a check line that fires two resends at once: exactly one email, and its link and code confirm.

**I2. Important: focus lost (EXPERIENCE §2 item 12 [M], keyboard path for every task; WCAG 2.4.3).** `web/src/modules/platform/signup/verify-page.tsx:552`.
* Pressed by keyboard within the minute, the button gets `disabled={wait > 0}` while it has focus. Focus drops to `<body>`, and the next Tab starts again from the top of the page (walk: "too soon: focus is on BODY").
* The builder's check only clicks and then asserts `isDisabled()`, so it cannot see this.
* Fix: use `aria-disabled` while the wait runs (`sendNew` already returns when `wait > 0`), or move focus to the status line. Add a check line that focus is still on the button after a refusal.

**I3. Important: test proves nothing for four claims (sign-in path, risky).** `tests/check_cluster_ad2_signup_verify.ts`.
* The PR body and `MODULE.rows/CL-AD2.md` claim the following, and no check line fails if they are removed:
  * (a) "the wrong-code count carries over" (`signup.ts:203-204`): without it, every new code gives 5 more guesses;
  * (b) "keeps the old row's end time, a new code never extends the 24 hours" (`:197`);
  * (c) the per-IP limit on resend (`:177`);
  * (d) `CognitoSignUp.reissue` (`cognito-signup.ts:69-76`), which is **staging's** identity. The new subject must confirm, the old must not, and the held password must stay under the same id so no set-password link is needed.
* My probes show (a) and (b) hold today on the local identity. (d) only reads right in the code.
* Fix:
  * add check lines for (a) and (b): compare `expires_at`, and do 4 wrong codes, a new code, 1 wrong code, then the right code gives 404;
  * add a line for (c);
  * add a Cognito `reissue` case beside `check_pf5cog_signup.ts`'s fake admin: the new code confirms, the old code is refused, `holds(newSubject)` is true, and `provision` sets the password.

**N1. Nit: stale words.** `verify-page.tsx:554`. When the countdown reaches 0 the button is enabled again, but the status line still says "A new code was sent less than a minute ago. Wait a minute, then ask again." Fix: when `wait` reaches 0, set a `refused` state back to `idle`.

**P1. Pre-existing: focus lost on a disabled button (same class as I2).** `web/src/modules/platform/signup/signup-page.tsx:196`. "Send it again" on "Check your email" is disabled while it has focus. Log it for a later row; do not fix it here.

## Checked and fine
* **No account answer.** `ResendBody` is a strict `{token}`. Unknown, used, expired and closed tokens all get verify's one 404 with the same words. The success, too-soon and hour-limit answers name no email. Only someone who holds the token learns about the cap.
* **Database rules.** The old row ends once (`usedAt`/`REPLACED` with the `usedAt: null, expiresAt > at` guard, so the trigger is satisfied). The new row is created under the email's advisory lock, so the one-live-row index holds. `expiresAt - now ≥ 60 s` keeps `expires_at > created_at`. `signupLinkId` and the terms are carried over.
* **PF-12 (firm walls) bypass lines.** The read writes one firm-less `signup.resend` line before any refusal (the pending id, never the email). The write writes one more, keyed by the new id.
* **Limits.** The minute is measured from the live row's `createdAt` (so it is reset by each send). `perEmail` is shared with sign-up and runs after the minute check, so a too-soon press costs no email.
* **Cognito held password.** It is keyed by the registration id `m[1]`, which `reissue` keeps.
* **Page.** The status line is present before any message. The countdown is not a live region. After a send, focus goes to the emptied code field. The firm key's Copy button is named "Copy firm key" and is reached by Tab after the heading. There is no sideways scroll at 1024, 720 (200 % zoom) or 390 px. axe shows 0 problems on every state.

## D1–D20 (public sign-up page; D17 and D20 simulated only)
| D | Score | Evidence |
|---|---|---|
| D1 Requirement fit | Met | Every brief line is present: the wait in words, the limit, no account answer, the old code's rule, Copy for the firm key |
| D2 Data integrity | Partly | One live row, REPLACED and the expiry kept; but I1 (two parallel sends) |
| D3, D4, D6, D7, D18, D19 | N/A | No library content, rules, AI or provenance in this change |
| D5 Stability and recovery | Partly | Double click guarded; two tabs leave dead emails (I1) |
| D8 Orientation | Met | "Confirm your email" heading and place line |
| D9 Flow | Met | One next action under the code field |
| D10 Language | Met | Plain words; "Only the newest code works" |
| D11 Feedback and state | Partly | Status line for sent and refused; stale words afterwards (N1) |
| D12, D14 Look | Met | Team link button, divider, muted helper text (`rev-too-soon-1440.png`) |
| D13 Accessibility | Partly | axe 0, 44 px targets, zoom fine; focus lost (I2) |
| D15 Speed | Met | Answers under 1 s on the copy |
| D16 Testability | Partly | 28 lines, pass and fail per row, fails on main per the PR; I3's claims untested |
| D17, D20 | Simulated only | My own walk; the founder's walk decides |

**BIC-01–BIC-20 (EXPERIENCE §6):** N/A. §6 covers case-side screens, and this is the public sign-up page.

## Questions (left out, for the Lead's row)
* The PR body's "Mutation: … (to run)" line is still open.
* QA-1429's case, client, lead and prospect numbers stay open (rank Could, files held by other lanes): they need an X-row or register row.
* The PR body asks about `RESEND_WAIT_SECONDS` (Sample 60 s). I agree with keeping it.

## Could not check
A real screen reader; Cognito end to end (there is no pool here); CI on GitHub; an intended user's unaided walk.

Reviewer: Changes b90c0816a7ca1e276a12b997dc401ecf5b983d1e

---

# Review, round 2: CL-AD2, diff only (P-277: round 2 reads only the diff)

**0 Important, 1 Nit, 0 Pre-existing**

Reviewed `9bed181aa8b0f917889e2f949e27ee973af711fb`, reading only `git diff b90c0816a7..9bed181aa8 -- …/prototype` on the branch's side. `95293cb402` is a merge of origin/main, so the QA-1420 change-password files are left out. Branch commits: `2c709c141e` (review fixes) and `3b12fab8ae` (break fixes m2, m4, m6). Risky PR (REVIEW §5, public sign-up door): every round-1 Important is fixed below, so none needs a one-line reason.

## Round-1 findings
| # | Status | Evidence |
|---|---|---|
| I1 race (Important) | **Fixed, root cause** | `signup.ts:372-374`: an in-process `resending` set, checked and filled with no `await` between, answers a second press `RESEND_TOO_SOON`. `signup-identity.ts:60-73`: `LocalSignUp.reissue` makes a new subject, so the row's subject alone decides which code works (as Cognito's does). Check line "two at once" passed (`r1 200, r2 429, emails 1, confirm 200`). My own probe sent the second request 0, 4, 10, 20 and 35 ms after the first. Each time there was exactly 1 new email and the winner's code confirmed. At 0-20 ms the loser got 429 RESEND_TOO_SOON; at 35 ms (after the first was done) it got 404 REPLACED with the "newest email" words. |
| I2 focus (Important) | **Fixed** | `verify-page.tsx:126`: `aria-disabled` instead of `disabled` during the wait. `sendNew` (`:86`) still returns while `wait > 0`. While a press is being answered, `busy` still disables the button, but `useFocusKeptWhileBusy` (`controls.tsx:41`) gives focus back. Check line "after the refusal, focus stays on Send a new code" passed after a keyboard Enter. One side effect is N2 below. |
| I3a wrong codes carry over (Important) | **Fixed** | Check: 3 wrong codes, a new code, 2 more wrong, then the right new code gives 404 and no firm is made. Without the carry-over it would give 200, so this line fails if the carry-over is removed. |
| I3b end time kept (Important) | **Fixed** | Check: `count(distinct expires_at)` over the 2 rows is 1. |
| I3c per-IP limit (Important) | **Fixed** | `resendPerIp: 20` (Sample, `signup.ts:51`). Check: refused 429 TOO_MANY within 21 tries (on my run at try 9, because the check's earlier resends count too). With no limit the line fails. It cannot tell 20 from 10, but the claim was only that a limit exists. |
| I3d Cognito reissue (Important) | **Fixed** | `check_pf5cog_signup.ts:222-236`: a new subject with the same registration id (`[2]`) and the same end (`[3]`). The new code confirms on it; the old code is refused on the new subject, and the new code is refused on the old one. `holds(newSubj)` is true, and no email carries the password. I asked for `provision` too; `holds` on the same registration id is what `provision` reads (`cognito-signup.ts:76`), so I accept this. I did not run this file (the builder reports 28/28). |
| N1 stale words (Nit) | **Fixed** | `verify-page.tsx:47`: a timed refusal goes back to idle when `wait` reaches 0. Check line (N1) passed. |
| P1 (Pre-existing) | Still open, as agreed | Not in this diff. |

## Break-report fixes in this diff (checked, no finding)
* **m2 REPLACED** (`signup.ts:367`, `:412`; `verify-page.tsx:57`, `:84`). Only a row ended as REPLACED and not yet past its end gets the new 404. Its words name no email or account, and only the token's holder sees them. The page shows no "Send a new link", which would have ended the live sign-up. Expired, used and wrong-count rows keep the one 404. Check lines passed for the API and for the 1440 page.
* **m4 the hour limit gives its wait** (`signup.ts:377`, `perEmailWait` `:527-531`). The wait runs until the oldest email this hour is an hour old (check: more than 3000 and at most 3600 s). The page caps it at 3600 and gives it in minutes (`waitWords`, `verify-page.tsx:31`).
* **m6 Copy announced again** (`copy-button.tsx:26`). The status line is emptied, then filled 50 ms later. A MutationObserver check line passed.

## New findings
**N2. Nit: during the wait the button looks the same as when it works (feedback and state, D11).** `web/src/modules/platform/signup/verify-page.tsx:126`, with `components/ui/controls.tsx:29`.
* The `link` variant has no `aria-disabled:` styles. Before this fix, `disabled:opacity-50` made the button look unavailable during the wait.
* Probe at 1440, after a too-soon press: `aria-disabled="true"`, but opacity 1, colour `rgb(5, 78, 156)` and a pointer cursor, the same as before the press. A mouse press during the wait does nothing and shows nothing new. The countdown line under the button is the only sign.
* Fix: add `aria-disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:hover:no-underline` to that button's `className`. The default variant already styles `aria-disabled` this way.
* Not blocking: the countdown and the refusal words are on screen.

## Checked and fine (in the diff)
* **Another email after a stale read.** Request B can read the old row before A commits and check the set after A has finished. B would then email a dead code and answer the generic 404. That window is a few ms, and my 0-35 ms probe never hit it. m1 already accepts one dead email in this kind of case. No finding.
* The `resending` set is cleared in `finally`, so a failed `reissue` does not lock out the sign-up. The answer to a second press says 60 s, which is a little more than the real wait; that is harmless.
* `LocalSignUp`: the old subject's code stays in memory until the process restarts. That is a stand-in only, and the row no longer points to it.
* The I3c line runs last, as its comment says, because it uses up this IP's resends on that copy. The other caller of `signup/resend`, `check_forms_qa53.ts:92`, only lists the route.

## What I ran (isolated copy `rev2_ad2` :4613, `PLATFORM_IDENTITY=local`, never :4400; stopped after, its database dropped; live AI off, US$0)
* `npx tsx tests/check_cluster_ad2_signup_verify.ts 4613 xr_studio_rev2_ad2`: **35/35, exit 0**.
* Probe script in the scratchpad (not committed), after a `restart` of the same copy so the per-IP counters started at zero: the staggered race above, and the computed style of the button in the wait state.
* Not run: pf5_signup_billing, pf5cog, pf12b, pf5v and typecheck (the builder reports them green); CI on GitHub; a real screen reader; Cognito end to end.

## Journey test (reviewer role, diff only)
**9.5 / 10.** Round 1 was 8. Correct data, error recovery, and accessibility and screen sizes rise from ½ to 1. Feedback and state stays at ½ because of N2 (the stale words are fixed). Details are in round 2 of `journey-test-reviewer-2026-12-18.md`.

## Verdict
No Important is open. N2 can be fixed in this PR or in a later row.
**Verdict: Approve**

Reviewer: Approve 9bed181aa8b0f917889e2f949e27ee973af711fb
