# CL-AD2 break report, round 1 (commit b90c0816a7)

Bug cluster AD2 (R1.80): QA-1428 "Not received? Send a new code" on the sign-up "Confirm your email" page, and QA-1429 (the
firm key only) a Copy button. Scope: the PR body's plan (`product/qa/reviews/claude-bug-cluster-ad2-signup-verify.pr-body.md`).
This cluster has no concept.md, challenge.md or build-notes.md.
Run on isolated copy `brk_ad2` :4612 (`PLATFORM_IDENTITY=local`), 18 Dec 17:21–17:37 UTC, now stopped. Live AI off, US$0, demo inbox only.
Caution: while this round ran, the builder was editing the same working tree (uncommitted: `resendPerIp`, a `resending` set,
a new subject per local reissue). The copy ran b90's behaviour: the per-IP limit tripped at 10 (`signupPerIp`), and local
reissue kept the same subject. The uncommitted changes have **not** been broken.

## Findings

### M1 Major: two resends at once send two codes in the same second, and the link in the email that counts carries a dead code
* Steps: sign up; wait 61 s; send two `POST /api/public/signup/resend {token}` calls with the same token in parallel
  (two tabs, a double press across tabs, or a client retry).
* Expected: one new code a minute; exactly one email; that email's link works.
* Actual: one 200 and one 404 NOT_FOUND. **Both "Your new ExpatReady verification code" emails were sent** (the inbox holds
  3 emails within 1 minute). That spends all 3 emails allowed to the address per hour, so the person cannot ask again for an
  hour. With local identity:
  - The live token's email (token aKIZc8…, code 812030) gives 422 CODE_WRONG with its own code, and that try counts toward
    the 5-wrong-code limit.
  - The other email's link gives 404.
  - Only the live token with the *other* email's code (209082) gives 200. No email shows that pair.
  - If the 404 went to the open page, the page closes on "This link has expired or was already used" with "Sign up again",
    although a live sign-up exists.
* Cause:
  - The 60 s check and the email cap run before the email's lock, so both calls pass: `api/src/platform/firms/signup.ts:362-363`.
  - Each call emails a code before the transaction decides a winner (`:365`; the loser gives up at `:370`/`:378` with its
    email already sent).
  - Local reissue overwrites the code under the unchanged subject, so whichever call writes last wins: `api/src/platform/firms/signup-identity.ts:66`.
  - With Cognito, each call gets its own subject. The live email should then work, but two codes still go out.
* Note: the uncommitted `resending` set is held in one process only. Two app instances behind a load balancer would still
  race. Untested.

### m1 Minor: resend racing verify emails a "new code" for a firm that is already made
* Steps: run `resend` and `verify` (old token, right code) in parallel.
* Actual:
  - verify returns 200 and makes the firm.
  - resend returns 404, but "Your new ExpatReady verification code" was still sent, with a code that matches nothing.
  - Rows: one VERIFIED, no stray row, one firm (all good).
  - This email still counts toward the hourly cap.
* Where: `signup.ts:365` (email before the transaction), `:370` (the comment admits it).

### m2 Minor: an old email link opened after a resend tells the person to sign up again
* Steps: resend, then open the first email's link (old token + old code).
* Actual: 404, and the page shows "This link has expired or was already used" with **Sign up again**. Signing up again
  ends the new sign-up too.
* Expected: words pointing to the newest email (the new email says so, but the old link's page does not).
* Where: `web/src/modules/platform/signup/verify-page.tsx:57` and the verify 404 path; the door gives no way to tell "replaced" from "expired".

### m3 Minor: keyboard focus is lost when the page refuses a resend as too soon
* Steps: at 390 px, Tab to "Not received? Send a new code", press Enter within a minute of the last code (a 429
  RESEND_TOO_SOON with waitSeconds 42).
* Actual: the button becomes `disabled` while it has focus, and `document.activeElement` is BODY. The keyboard user's place
  is lost (WCAG 2.4.3).
* Expected: focus kept, for example on the status words or the code field, as on a successful send.
* Where: `verify-page.tsx:121` (`disabled={wait > 0}`). The page does not know the wait on load, so the first press after
  opening the email link soon after sign-up hits this every time.

### m4 Minor: the hourly-cap refusal gives no wait, so the button stays live
* Steps: sign up, then resend at +61 s, +122 s and +183 s.
* Actual: the third answer is 429 RESEND_HOUR_LIMIT ("We have sent 3 emails to this address in the last hour …"). It has
  no `waitSeconds`, so the button stays enabled. Each press is refused again and spends the per-IP allowance.
* Where: `signup.ts:363`.

### m5 Minor: the per-IP resend limit is shared by everyone behind one address
* `ipOf` uses `req.ip` and the API has no trust-proxy setting (`api/src/platform/firms/routes.ts:11`; `front-office/signing/hooks.ts:62`
  says callers can share one address). Behind the load balancer, 10 junk resends in 10 minutes from anyone (including
  malformed bodies: the limit is counted before parsing, `signup.ts:353`) refuse "Send a new code" for every person.
* Unconfirmed: this depends on staging's proxy setup. The sign-up door already had the same pattern.

### m6 Minor: pressing Copy again gives no new announcement
* Steps: press Copy, then press it again.
* Actual: the status text stays the same ("Firm key copied." or "Could not copy …"), so a screen reader says nothing the
  second time.
* Where: `web/src/components/ui/copy-button.tsx:25`.

## What held
* **No account answer:** the door takes only `{token}`. A body with an email gives 422 CHECK_FIELDS. An unknown token
  gives verify's own 404 and words. Tokens exist only for addresses with no account, so no status, words or timing
  depends on an email.
* **One code a minute (one caller):** a resend 1 s after the last gives 429 RESEND_TOO_SOON, waitSeconds 60, and the words.
* **3 emails an hour:** sign-up + 2 resends, then the third resend gives 429 RESEND_HOUR_LIMIT. Exactly 3 emails were sent.
* **Old link and old code:**
  - After a resend, the old link gives 404.
  - The old code on the new token gives 422 CODE_WRONG.
  - The newest code on the newest token gives 200.
* **Wrong-code limit (5):** 4 wrong codes, then a resend (200), then 1 wrong on the new token (422). The right code after
  that gives 404: the count carries over and resend does not reset it.
* **Rows:** never more than one live pending row per email (`platform_signup_pending_one_live`). The race left no stray
  row, no second firm and no 500.
* **Malformed bodies all gave 422 CHECK_FIELDS, never 500:** an extra key, a 44-character token, a numeric token, an
  array body, a non-ASCII token, and a text/plain body. A 6 MB body gave 413, bad JSON gave 400, and `null` gave 400.
* **Page:**
  - At 390 px a real resend shows the sent words in a status region and empties the code. The hint says "Codes from
    earlier emails no longer work". Focus moves to the code field.
  - A 500 shows "Something went wrong on our side. Please try again." and the form stays open.
  - A forged waitSeconds of 1e9 is capped at "60 minutes".
  - A reload gives "Open the link from your email again".
  - No sideways scroll at 1024, 512 (about 200 % zoom), 390 or 320 px. No page errors.
* **Copy:**
  - Without clipboard permission in headless Chromium it reported "Firm key copied." (the fallback copy command).
  - With the clipboard refused *and* the copy command failing it says "Could not copy: select the firm key and copy it
    yourself."
  - Its name is "Copy firm key". It is reached by Tab and pressed with Enter. The long firm key wraps at 390 px.
* **Not run:** resend on an invited (R1.90) sign-up, because there was no staff session on the copy. By reading the code:
  `signupLinkId` is carried to the new row (`signup.ts:372`) and verify checks the link again, so the risk is low.

Screenshots (session scratchpad, not committed): `/tmp/claude-0/s/164742610185/scratchpad/sent-390.png`,
`/tmp/claude-0/s/164742610185/scratchpad/done-390.png`, `/tmp/claude-0/s/164742610185/scratchpad/wait-320.png`.

## Round 2 (head 9bed181aa8)
Run on isolated copy `brk2_ad2` :4614 (`PLATFORM_IDENTITY=local`), 18 Dec 17:49–18:00 UTC, now stopped. Live AI off, US$0,
demo inbox only. Each call came from its own loopback address (127.0.x.y), so the per-IP limit did not hide any result.

### Status of round-1 findings
* **M1 fixed.** Two resends at once: one 200 and one 429 RESEND_TOO_SOON (waitSeconds 60), with 2 emails in total (sign-up + 1).
  Five at once: one 200 and four 429s, 2 emails. Second press 0, 5 or 20 ms later: 429. 60 or 150 ms later: 404 REPLACED.
  The new email's own link gave 200 every time, and its token was the one in the answer. Still not tested: two app instances
  (the `resending` set lives in one process, `api/src/platform/firms/signup.ts:372-374`).
* **m1 open (the builder accepts it).** Resend run alongside verify: verify 200, resend 404 NOT_FOUND, one VERIFIED row, and the dead "new code" email
  still sent (2 emails). Same as round 1.
* **m2 fixed for its case.** Old link after a resend: verify, a wrong code and resend all answer 404 REPLACED. The page shows the "newer code" words
  and no "Send a new link". See N1 for what this leaves.
* **m3 fixed.** After a 429 the focus stays on "Not received? Send a new code" (aria-disabled="true"). Presses during the wait
  send nothing. At 0 the refusal words go, and the next Enter sends a request. See N2.
* **m4 fixed.** The third resend gave RESEND_HOUR_LIMIT with waitSeconds 3408, and 5 s later 3403. The page says "You can ask for
  another code in 57 minutes." and holds the button.
* **m5 open (deferred: it affects the whole app and is outside this PR).** The limit is now 20: 20 malformed bodies from one address gave 422,
  then 429 TOO_MANY, also for a well-formed token. It is still counted before the body is parsed (`signup.ts:360`).
* **m6 fixed.** The status text went "Firm key copied." → "" → "Firm key copied." on each press. Three quick presses
  were announced once. Focus stayed on "Copy firm key".

### New findings
#### N1 Minor: a REPLACED link always points to the "newest email", even when that email is dead, and offers no way on
* Steps:
  - (a) Resend. Confirm with the new email's link (the firm is made). Then open the first email's link.
  - (b) Resend. Type 5 wrong codes on the new token. Then open the first link.
  - (c) Resend in a tab, reload it, and suppose the new email never arrives. Open the first link again.
* Expected: words that fit the case, and a way to a working code: in (a), sign in; in (b) and (c), a new code or a new sign-up.
* Actual:
  - In every case, verify and resend give 404 REPLACED: "We have sent a newer code to this email. Open the link in the newest
    email, or type its code."
  - In (a), the newest link now gives NOT_FOUND ("not valid any more"). In (b), it is also NOT_FOUND.
  - The page closes with only "Already confirmed? Sign in". There is no code field (so nowhere to "type its code") and no
    "Send a new code" or "Send a new link".
  - In (b) and (c) the person is stuck until the row expires (up to 24 h) unless they find /sign-up themselves. "Not received?"
    exists for the case where the email did not arrive.
* Where: `signup.ts:367` and `:414` (REPLACED depends only on the row's own outcome, never on the row that replaced it);
  `web/src/modules/platform/signup/verify-page.tsx:59`, `:84`, `:113` (signUpAgain false). Screenshot:
  `/tmp/claude-0/s/164742610185/scratchpad/r2/replaced-390.png`.

#### N2 Minor: during the wait, the button looks and acts live but does nothing
* Steps: get a 429 (too soon or hour limit), then press "Not received? Send a new code" again with the mouse or the keyboard.
* Actual:
  - The link-style button keeps full colour (rgb(5,78,156)), opacity 1 and a pointer cursor. The `link` variant has no
    aria-disabled style (`web/src/components/ui/controls.tsx:29`; before, `disabled:opacity-50` applied).
  - A press does nothing and nothing is said. The only cue is the wait line below it, which is not a live region.
* Expected: a visible held state (as the other variants' aria-disabled style), or the press repeating the wait words.
  Screenshot: `/tmp/claude-0/s/164742610185/scratchpad/r2/hour-390.png`.

### What held (round 2)
* **REPLACED leaks nothing about accounts or other people:**
  - It is answered only to the holder of a 43-character token sent to that address. Its words name no email, firm or person.
  - After a newer sign-up for the same address by someone else, the old link says only "newer code". The holder gets that
    email too.
  - An unknown token still gets the same NOT_FOUND words from both verify and resend. A link that was used gets NOT_FOUND.
  - REPLACED is checked before the code, so a wrong or right code on a replaced token gives the same answer. Malformed codes are
    still 422 CHECK_FIELDS.
* **Hour-limit countdown:**
  - waitSeconds is real (3408 → 3403) and capped at 3600.
  - The words are "57 minutes" (rounded up) and "3 seconds". At 0 the line goes.
  - No sideways scroll at 1024, 512 (about 200 % zoom) or 320 px. No page errors.
* **Rows:** after every race, one live row (or VERIFIED) per email, and no 500.
