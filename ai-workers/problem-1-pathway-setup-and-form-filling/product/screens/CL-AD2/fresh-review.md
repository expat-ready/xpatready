# CL-AD2 fresh review (REVIEW.md §6): sign-up "Confirm your email", QA-1428 + QA-1429 (firm key)

PR #7817, head 262f5621502cfa033b47b4ebd590233384f927a9, whole change `6182d114..262f5621`. Fresh reviewer context (no earlier round);
the earlier review.md and break-report.md were read only after my findings were written down.
Risky PR (REVIEW.md §5: a sign-up door, so permissions and sign-in): each Important has to be fixed, or resolved with a one-line reason, before Approve.

**1 Important, 2 Nit, 0 Pre-existing.** Verdict: **Changes** (Ship after fixes). The fix is small and clear.

## Done when (brief 2026-12-18-5, newest Refreshed block)
| Line | Result |
|---|---|
| The check passes twice on a fresh isolated copy, 1440 and 390 px | Run 1 `fresh_ad2 :4615`: **36/36, exit 0**. Run 2 (fresh database): **36/36, exit 0** |
| The check fails on main | Not rerun by me. The route `signup/resend` and the button do not exist on 6182d114, so the API lines cannot pass. The PR body reports exit 1 on ec1e19bec3 |
| axe shows 0 problems | 0 on six states in each run. My own probe at 1024 px and at 1024 px with 200 % zoom also found 0 on the form, the too-soon state and Email confirmed |
| "Fixes QA-1428"; what of QA-1429 stays open | Both are in the PR body (the case, client, lead and prospect numbers stay open, with an X-row question) |
| Mutation | PR body: removing the one-minute wait makes the check exit 1. Not rerun by me |

## Findings
**I1 Important: the page replaces "Email confirmed" (the firm key) with "This link has expired".**
- Bug class: stale async state overwrite (a race). Code added by this PR.
- Where:
  - `web/src/modules/platform/signup/verify-page.tsx:57-60`: `sendNew`'s catch has no `if (done.current) return`.
  - `verify-page.tsx:70`: `confirm` does not refuse while a send is in flight.
- What happens:
  1. A person presses "Not received? Send a new code".
  2. Before that answer comes back, they press Confirm my email with the filled-in code. The server emails first (`signup.ts:379`) and writes the row afterwards, so this window lasts as long as an email send.
  3. Verify makes the firm, and the page shows the firm key.
  4. Resend's `updateMany` matches 0 rows, so it answers 404. The page then sets the closed view: "This link has expired or was already used · Send a new link".
- The rule it breaks: the page's own break-m1 rule, "nothing replaces the done view once the firm key is shown" (`verify-page.tsx:64`).
- What the person loses: the firm key, its Copy button and any set-password link on screen. "Send a new link" sends them to a sign-up that will say they already have an account.
- Reproduced on my own copy (`fresh_ad2r :4616`) by holding the resend request in the browser:
  - before the resend answer: `done view shown, firm key: sample-race-firm-bae75b3d`;
  - after it: `view after the resend answer: closed | … This link has expired or was already used. / Send a new link`.
  - Script: `/tmp/claude-0/s/164742610185/scratchpad/race.mts`.
- Not covered earlier: breaker m1 (accepted) covers only the server side (one dead email, one firm). Nobody checked the page.
- Fix (root cause):
  - In `sendNew`, return at once when `done.current` is set, on success and in the catch.
  - Make `confirm` ignore a submit while a send is in flight. Use a ref, as `inFlight` does: `sending` state is stale inside the closure.
  - Add a check line that holds the resend answer (as the script does) and asserts the done view stays.

**N1 Nit: a local copy whose sign-up codes were lost gives a 500 on resend.**
- Bug class: unmapped error.
- Where: `api/src/platform/firms/signup-identity.ts:65` (`throw new Error("no live registration")`).
- When: after the API restarts, `LocalSignUp`'s in-memory codes are gone, so `reissue` throws. The door answers 500 ("Something went wrong on our side") where verify's one 404 is expected.
- Scope: only the local stand-in. Cognito parses the subject, and the door refuses links with under 60 s left first.
- Fix: map that error to `notFound()` in `resendWork`.

**N2 Nit: the too-soon words talk about a "new code" that was never sent.**
- Bug class: wording (rule 99).
- Where: `api/src/platform/firms/signup.ts:59`.
- `RESEND_TOO_SOON` says "A new code was sent less than a minute ago". On the first press only the first email has gone out, so no new code was sent.
- Fix: "We sent you a code less than a minute ago. Wait a minute, then ask again."

Accepted earlier and not raised again: breaker m1 (one dead email when resend races verify) and m5 (`req.ip` behind a proxy, app-wide). The in-process-only one-send-at-a-time guard is recorded in the PR body.

## Code read (REVIEW.md §1)
- **No account answer.** Resend takes the token only (`ResendBody`, strict), so it never says whether an address has an account. The answer carries no email address, and an unknown token gets verify's one 404 with the same words.
- **Authorisation and route lists.** The route is public by design, with the token as the only key. It is listed in `route-sweep.ts` and in `check_forms_qa53` PUBLIC_DOOR_WRITES, and runs inside `asBypass` with firm-less `touchPlatform` lines.
- **Concurrency.**
  - The row ends under the email's advisory lock with a guarded `updateMany` (`usedAt: null, expiresAt > now`), and the new row is created in the same transaction.
  - The end is kept (`expiresAt: pending.expiresAt`). The wrong-code count carries over to the new row.
  - The one-minute wait is measured on database time, from the newest row's `createdAt`.
- **Schema.** No schema or migration change. REPLACED is an existing outcome, also used by sign-up (`signup.ts:238`).
- **Tests prove the rules.** The check has fail lines for: too soon, the hourly cap, an unknown token or an email in the body, two presses at once, wrong codes carrying over, the old link and the old code, the newest-email words ending once the firm is made, and the per-IP limit. Cognito's `reissue` has its own lines in `check_pf5cog_signup.ts`.
- **CopyButton.**
  - A native button whose name is "Copy firm key" and whose visible word starts the name (WCAG 2.5.3).
  - The result is said in a `role="status"` line, emptied first so a second press is announced again.
  - It falls back to the copy command where the clipboard is not allowed, and never logs the value.

## Journey test (reviewer role; the one score for this check)
I wrote the journeys first, then walked them with Playwright on isolated copies :4615 to :4617 (local identity, demo inbox).

Journeys:
- J1, main path, Owner at 1440 px: open the link from the email, wait for the minute, send a new code, type the newest code, confirm, copy the firm key. This is the check's walk, passed twice.
- J2, too soon: refused with the wait in words; focus stays on the button, which looks unavailable.
- J3, an old link after a new code: "newest email", or the one 404 once that newest sign-up is confirmed or has ended.
- J4, an old code typed after a new one: "That code is not the one we sent."
- J5, keyboard only at 390 px: Tab from Confirm reaches Send a new code, Enter sends it; the targets are at least 44 px.
- J6, 1024 px and 1024 px at 200 % zoom: Tab order goes code field › Confirm › Send a new code › Sample banner. There is no sideways scroll, axe finds 0, and the first Tab on Email confirmed reaches Copy.
- J7, double press or two tabs: one email, and its code works.
- J8, recovery: send a new code, then confirm before the answer comes back. **This journey fails (I1).**

Data underneath, checked by the check's SQL:
- one live row per address, with the old row marked REPLACED;
- the end is not extended;
- the firm is made once;
- no fourth email after the hourly cap.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 passed twice (36/36) |
| Next step obvious | 1 | The button sits under the code, and the hint names the newest email |
| Plain words | 1 | The wait is in words ("1 minute", "59 seconds"); N2 is wording only |
| Feedback and state | ½ | Sent and refused are said in a status line, but I1 replaces the done state with a wrong "expired" |
| Correct data | 1 | Rows, end and counts are correct; one firm |
| Error recovery | ½ | Old and closed links each get the right page, but in I1 the person ends on a dead end ("Send a new link" leads to "already have an account") |
| Accessibility and screen sizes | 1 | axe 0 at 390, 1024 (also at 200 %) and 1440 px; keyboard path works; focus kept |
| Speed | 1 | Answers under 1 s on the copy |
| Visual quality | 1 | Team link button with a divider; the waiting button is half opacity (shot `form-1024-z2.png`) |
| Trust and sources | 1 | "Only the newest code works"; no hint about accounts; Sample banner shown |
| **Total** | **9 / 10** | Pass (8 or more, no 0). Fixing I1 would raise both ½ criteria |

## Could not check
- A real screen reader (the status lines were read from the DOM only).
- Cognito end to end (no user pool; its `reissue` only through `check_pf5cog_signup.ts`, which I did not rerun).
- Two app processes (the in-memory guard).
- CI on the head.
- An intended user's unaided walk (D17 and D20 stay with the founder).
- JOURNEY_STRICT budgets.

Fresh reviewer: Changes 262f5621502cfa033b47b4ebd590233384f927a9
