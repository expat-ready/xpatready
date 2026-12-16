# PF-4bp part 4 PR 2: break report (Profile › Passkeys list and Remove)

Commit afa8d45e73 on `claude/charming-ride-gciq2r`. Scope: concept r2.1 §3 BR-3, §4 (Profile › Passkeys row), §5 (GET and
DELETE me/passkeys), §6. Isolated copy `screens_brk` on :4444, `PLATFORM_IDENTITY=local`; it was stopped afterwards, and
the working tree is clean. Chrome CDP virtual authenticators were used. Live AI was off; cost US$0. My own script was kept
in the scratchpad, not in the repository.

**Verdict: Approve (afa8d45e73).** No Blocker and no Major. The six Minors below can wait for a follow-up.

## Baseline
`tests/check_pf4bp_passkey_list_browser.ts 4444 xr_studio_screens_brk`: **19/19 passed**.

## Findings
| # | Attempt | Expected | Actual | Sev | Where |
|---|---------|----------|--------|-----|-------|
| m1 | Two passkeys added in the same minute (the local stand-in has no name, and Cognito may give two devices the same `FriendlyCredentialName`). Read the Remove buttons' accessible names | Each Remove names its own passkey | Both read "Remove Passkey, added 8 Dec 2026, 04:48". The confirm says the same thing, so a screen-reader user cannot tell which one will go. The suite's own run shows this too (`before` array) | Minor | account-page.tsx:35 (`named`), :101 |
| m2 | Keyboard: Remove on row 2, then Escape or Cancel on the confirm | Focus goes back to the Remove that opened it (WCAG 2.4.3) | Focus goes to "Add a passkey". `focusAfter` overrides Radix's return to the trigger. Same after a removal and after Cancel on "Confirm it's you" | Minor | account-page.tsx:51, :110-112 |
| m3 | Browser without WebAuthn (`PublicKeyCredential` deleted), remove every passkey with the keyboard | Focus stays on a sensible control | After the last one goes there is no Add button and no list, so focus falls to `BODY` | Minor | account-page.tsx:51 |
| m4 | GET me/passkeys stubbed to answer 503 PASSKEYS_NOT_SET_UP, 500 (empty body or HTML), a bad shape (`{passkeys:[{id:1}]}`, `[]`) | The words, announced, and a way to try again | The words are right: the server's detail, "Something went wrong on our side. Please try again.", or "Could not load your passkeys. Try again later.", and the session is kept. But the error `<p>` has no role and is not in a live region; it replaces the `role=status` loading line, so a screen reader hears nothing. There is no Try again (`retry:false`), so "Please try again" means reloading the page | Minor | account-page.tsx:93 |
| m5 | The replay after "Confirm it's you" is itself refused with STEP_UP_REQUIRED (stubbed) | Words that the person can act on | There is no loop (2 DELETEs in all) and no second dialog, but the live region says "Confirm it's you: sign in again, then try once more…" and nothing on screen offers a sign-in | Minor | account-page.tsx:60, :64 |
| m6 | GET stubbed with a name of 300 characters and no spaces, at 375 px; confirm opened | The name wraps | The list wraps it (`overflow-wrap:anywhere`). The confirm's description (`DialogPrimitive.Description`, shared Dialog) does not, so the name runs past the card and is cut off. See `confirm-long-375` (scratchpad). Unlikely with real names from Cognito | Minor | account-page.tsx:111 → controls.tsx:93 |

## What held
* **Another person's passkey:** A sent DELETE for B's id and got 404 PASSKEY_NOT_FOUND; B still has 1. The Owner sent DELETE for B's id: 404, nothing changed. No token: 401.
* **Odd ids at the door:** 1401 characters, `a%2Fb`, `..%2F..%2Fx`, `%00`, `ü€`, and 1400 × `a` all got 404 PASSKEY_NOT_FOUND. A's passkeys were untouched.
* **Odd ids on the page:** the ids `a/b?c#d%e`, 1400 × `x` and `😀ü` came from a stubbed list. Each DELETE URL was encoded correctly
  (`/me/passkeys/a%2Fb%3Fc%23d%25e`), and each answer showed the PASSKEY_NOT_FOUND words. **The replay after step-up sent the
  same encoded URL again**, so the `decodeURIComponent`/`encodeURIComponent` round trip holds.
* **Replay with a different person:** the stand-in's sign-in was swapped to B at "Sign in again". No DELETE was replayed (`takeWaiting` is
  keyed by staffId), and A's 2 passkeys stayed.
* **Step-up Cancel:** nothing was sent and no waiting change was left behind; a reload replayed nothing.
* **Double removal:** a real `dblclick` on "Remove passkey" and Enter Enter by keyboard each sent exactly one DELETE (204) and one
  "Passkey removed.". Two `click()` calls in the same JS task did send 2 DELETEs. The second got 404, the person still saw
  "Passkey removed." and only one passkey was removed. No person can do this, so it is not a finding.
* **Removing without a fresh sign-in (page, stubbed 401 as in the suite):** "Confirm it's you" with "After you sign in, the passkey is
  removed for you." and nothing removed. After the sign-in, one DELETE and one audit line.
* **Confirm words:** "Your other passkeys stay." for one of several, and the password-and-code line for the last. Escape and the
  X are ignored while a removal is busy.
* **GET 401:** the session ends and the sign-in card shows, as intended.
* **375, 1024 and 720 px (200 % of 1440):** no sideways scroll. axe found nothing (wcag2a/aa, 21aa) with long names, RTL names and
  an invalid `addedAt` (the date is left out, with no "Invalid Date"). Names containing HTML are shown as text.
* No page errors in any browser.

## Not attacked (outside this PR)
Concept §5's server rules (BR-4 clean-up, audit lines) were checked only where the page shows them. The real 5-minute step-up
cannot be tested on the copy because its clock cannot move; the page path was stubbed, as the suite does.
