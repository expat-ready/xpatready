# FO-6cs: journey test, reviewer role (30 Nov 2026)

Commit 24484aa60 (PR #4369). Isolated copy `rev_fo6cs` on :4571 (local identity, stopped after). Links come from a real Send and the demo inbox, set up as `tests/check_fo6cs_signing_page_browser.ts` does. Playwright walk script and screenshots are in the session scratchpad (not committed). The builder's scripted check ran 71/71 twice.

## Journeys (persona: Client A, from the firm's "Please sign" email)
1. **Main: sign.** Open the link, then Send me a code, type the code, tick the consent, Continue to sign, Sign in the frame. Expected: the page says it is signed and offers nothing to press. **Held**: the request and retainer read CLIENT_SIGNED (check BR-4; j_61 W2-W3 pass).
2. **Alternate: decline with a reason.** Decline to sign, a reason in Arabic, Japanese and an emoji with a double space, then Decline agreement, clicked twice fast. **Held**: one decline, the reason kept word for word, retainer DECLINED, the door's sentence shown.
3. **Decline with no reason, and with 500 emoji.** **Held**: the counter reads 500 of 500 and the decline is accepted.
4. **Ended links** (signed, updated, withdrawn, signed on paper, declined, expired). **Held**: the door's sentence and the firm, 0 controls (check BR-6).
5. **Tampered, malformed or unknown link.** **Held**: one "This link does not work.", no firm (BR-7).
6. **Recovery: reload at the frame.** **Held**: it opens the frame again with no new code.
7. **Recovery: two tabs.** Tab A is at the frame and tab B declines. **Held**: tab A shows "declined" within 7.8 s, with 0 controls.
8. **Error: the connection is lost on Decline.** **Failed**: the whole page becomes "This page could not be loaded. Please try again." with nothing to press, and the reason is lost (review Important 3).
9. **Boundary: the same browser tab was showing the Studio.** No tab strip appears (held), but `xr.workspace.v1:local` now stores `/sign/<token>` with the token as its title (review Important 1).
10. **Wait at the frame for more than 10 minutes.** Not walked (it takes too long). Read from code: `expiresAt` is unused, so the fake's link expires inside the frame (review Nit 1; the breaker walked it for 11 minutes).

## Accessibility and screen sizes
axe-core (WCAG 2.2 A/AA, all impacts) clean at 400 px, and at 200 % zoom (720 and 512 css px). The builder's check is clean at 375, 1024 and 1440 on every state. No sideways scroll anywhere. Keyboard-only: Tab reaches Send me a code and then Decline to sign with a visible focus ring. The code, consent, frame and decline paths can be done without a mouse (check). Focus moves to each new step heading and back to Decline to sign on Keep. The counter's live region speaks on every keystroke (Nit 2).

## Data underneath
One `fo_signer` row declined, with `decline_reason` exactly as typed. Retainer DECLINED or CLIENT_SIGNED as expected; nothing else changed in the rows read. On a fresh load the silent `GET …/session` answers 401: the browser logs it, and `acceptance/lib/browser.ts` exempts it as a handled 4xx (not a finding).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-3 |
| Next step obvious | 1 | One action per step; Decline is a visible secondary button |
| Plain words | 1 | The door's sentences; page words as in concept §5 |
| Feedback and state | ½ | Busy buttons, role=status, focus moves; the network loss gives a page with nothing to press (8) |
| Correct data | 1 | Journeys 2, 3, 7: one record, values exact |
| Error recovery | ½ | Reload and two tabs held; the network loss drops input (8); frame expiry (10) |
| Accessibility and screen sizes | 1 | axe clean at 375/400/1024/1440 and 200 % zoom, keyboard path |
| Speed | ½ | Felt instant, but not timed against STANDARDS §9 (no LCP or CLS recorded); the signed state can take up to 10 s, by design |
| Visual quality | 1 | Team controls and tokens, one column, phone first |
| Trust and sources | 1 | Firm and version from the door; no AI; legal points marked in code |

**8.5 / 10: pass** (8 or more, no 0). To raise it, most valuable first: keep input and show the network error on the field (8); renew the frame link (10); time the first view and record LCP and CLS with `JOURNEY_STRICT=1`.

## Could not test
A real screen reader; an intended client's unaided walk (D17, D20 stay with the founder); the vendor frame (FO-6v held).
