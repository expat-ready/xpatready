# PF-4bs3b review, round 1 (set-password page on /sign-in/callback; R1.1, R1.5)

Commit reviewed: 18c9ed3fba8be0622f077f6e07bbc48c734ec74c (branch claude/nice-einstein-6dn6gj), diff `origin/main..18c9ed3fba`.
Risky PR (sign-in, REVIEW.md §5): each Important is fixed, or resolved with a one-line reason, before Approve.

**2 Important, 1 Nit, 0 Pre-existing**

## Tests run (on this commit, prebuilt web/dist; port 4400 not used)
* `tests/check_pf4bs3b_set_password_page.ts`: 20 passed, 0 failed (row checks a, b, c, d; axe at 1440 on 4 states; no page errors).
* `tests/check_pf4bs_callback.ts`: 35 passed, 0 failed. The new check (code alone after the password is set gives 401 SIGN_IN_CODE_REFUSED) fails without the `provider.ts` change, because `redeem` used to return the person and the callback answered 200 `{step:"set-password"}`.

## The two changes outside the touch list: both are right
* `api/.../session/provider.ts:312` `redeem` now refuses unless the Cognito status is FORCE_CHANGE_PASSWORD. This uses nothing up: it is the same read, and `setFirstPassword` checks the status again under the lock (`:323`). The new rule matches `pending` at `:334`. Its only callers are `service.ts:199` and `:216`, and both already end in 401 for a person who is no longer pending. This is the root-cause fix for row check (c).
* `web/src/components/workspace.tsx:136` drops the `#…` from a public page's tab path before it goes to sessionStorage. Without this, `#code=` was stored, and row check (d) asserts that it is not. The fix is right and narrow: SIGN_LINK pages are still dropped entirely, and staff paths are untouched.

## Findings
1. **Important** · concept gap / missing state (row (2)) · `web/src/modules/platform/callback-page.tsx:63`. The row says: "on 401 SIGN_IN_CODE_REFUSED **or an expired code**, USED plus 'Ask your firm's Owner to send a new set-password link'". A set-password link opened after its 60 minutes is refused at the first `{code}` post (`provider.ts:309`, `c.x <= now`). That goes through line 63, which never sets `askOwner`. So the most common dead-link case (an invite email opened late) shows only "…Sign in again." above a sign-in card that the person cannot use, because they have no password yet. `askOwner` is set only on the second post (`:80`). The test's first (c) check (`check_pf4bs3b_set_password_page.ts`, "the link opened again after success") does not assert `[data-ask-owner]`. Fix: when the first post answers 401 SIGN_IN_CODE_REFUSED, also show ASK_OWNER (on Cognito every callback link is a set-password link). Add a browser check with an expired code (the clock past 60 min), asserting `[data-ask-owner]`.
2. **Important** · error conflation after a side effect · `callback-page.tsx:138` and `:140`. The `{code,password}` post runs two steps (`routes.ts`: `setPassword`, then `door.password`). Once the password has been set, a failure in the door step still reaches the page:
   * 401 FIRM_LOCKED or SIGN_IN_REFUSED is shown as "link used, ask your Owner for a new set-password link". The Owner cannot send one, because the person is no longer pending (`first-owner.ts:76-79`, `service.ts:230`).
   * 429 TOO_MANY_TRIES or 503 SIGN_IN_PROVIDER_UNREACHABLE is shown under the title "Password not set" (`:155`). That is false: Cognito already says CONFIRMED, and a retry then gives 401, which again says "ask your Owner".

   The row asks for USED only on `401 SIGN_IN_CODE_REFUSED`. Fix: branch on `p.code`. SIGN_IN_CODE_REFUSED → `onRefused()`. PASSWORD_RULE → the field. Any other 401, 429 or 5xx → the server's detail under a neutral title such as "Could not finish signing in", plus "If your password was set, sign in with it below" (show the sign-in card), and never ASK_OWNER. Add one browser check: the fake fails InitiateAuth after AdminSetUserPassword succeeds, and the page must not say "Password not set". This is a symptom-level fix in the web layer; the API needs no change.
3. **Nit** · duplicated constant · `callback-page.tsx:23` copies `PASSWORD_RULE_WORDS` from `provider.ts:45`. The test compares against the API's copy, so drift would be caught, but only on this one page. Leaving it is fine.

## D1–D20 (short; this is one form inside an existing page)
D1 concept fit: partly. Items (1) and (3) are met; (2) is missing the expired-link state (#1). · D2 flow: met; set-password → authenticator set-up → /home, in one page, using PasswordSignIn's own step (`start`). · D3 words: plain and per the row; "sign-in link" on the used notice is existing wording. · D4 errors: partly (#1, #2); the 422 rule sits beside the field with role=alert, and the mismatch is said and nothing is sent. · D5 a11y: axe clean at 1440 on 4 states; labels, focus on load and after 422, show/hide is a real checkbox. · D6 sizes: max-w-md card, so 400/1024 px should hold; I did not measure it. · D7 security: the code is kept only in a ref, the hash is stripped, stored tab paths lose the hash, the password is cleared after each answer, and nothing is in a URL (checked by the test). · D8 server authorisation: the `{code}` call is unchanged, the lock and status re-check are kept, and the audit line is unchanged. · D9 performance: one post per step. · D10 team look: the outside Frame and existing controls (screenshots). · D11–D16: N/A (no data lists, AI, sources, money). · D17, D20: simulated only. · D18 tests fail when the rule is removed: yes for the redeem rule and for (d); no for #1. · D19 retrofit: the MODULE.rows/PF-4bs3b.md entry point is recorded.
BIC-01–20 (EXPERIENCE.md §6): N/A, because this is a staff sign-in page, not a case-side screen.

## Journey test (reviewer role, the one score for this check)
Journeys: the invited Owner opens the link → sets a password → sets up the app → /home (held) · a password that breaks the rule, then the same link works (held) · mismatched passwords (held) · the link reopened after success (USED shown, without ask-owner) · the link used in another tab during the form (USED + ask-owner, held) · the link opened after 60 minutes (by code reading: no ask-owner, #1) · the door failing after the password is set (by code reading: false "Password not set", #2).

| Criterion | Score | Evidence |
|---|---|---|
| task completed | 1 | (a) passes; lands on /home as First Owner |
| next step obvious | 1 | "Your password is set. Now add ExpatReady…" (set-up-after-password-1440.png) |
| plain words | 1 | rule in words, "Type the password again" |
| feedback and state | 1 | busy button, field error with role=alert |
| correct data | 1 | fake Cognito shows FORCE_CHANGE_PASSWORD, then CONFIRMED; B's password is the first one set |
| error recovery | ½ | #1, #2 |
| accessibility and screen sizes | ½ | axe clean at 1440 only; 400/1024 px and keyboard-only not walked |
| speed | 1 | the test's waits are well under budget; no slow step seen |
| visual quality | 1 | screenshots consistent with the sign-in card |
| trust and sources | 1 | N/A for content; the Sample banner is shown |

**Score 9/10. Pass (8 or more, no 0).** Raising it: fix #2, then #1.

## Could not check
I did not walk a headed browser, try keyboard-only, or measure 400/1024 px and 200% zoom (I used the builder's test run and screenshots). There was no real Cognito, and the staging smoke step stays with the desk. `qa/GRAPH.md` has no entry for `/sign-in/callback` or `session/callback`; `graph.mjs` ran but gave nothing to check for this page. I did not run the JOURNEY_STRICT LCP/CLS timings.

## Questions (left-out work, P-582)
* Self-service "send a new link" is DD-7a (after R1), as the row says. No new row is needed.

**Verdict: Changes.** Fix #1 and #2, each with a failing check first.

Reviewer: Changes 18c9ed3fba8be0622f077f6e07bbc48c734ec74c

# Round 2 (diff only: `18c9ed3fba..999b8c4a9141f68583300f7b7b3aa2a82ba1b57f`)
0 Important, 0 Nit, 0 Pre-existing.

Tests: `check_pf4bs3b_set_password_page.ts` 24/24 on 999b8c4a with the prebuilt web/dist, run on its own ephemeral port (port 4400 not used).

## Earlier findings
1. **#1 (expired link, no ask-Owner): fixed, root cause.** `callback-page.tsx:69` sets `askOwner` on the first post's 401 SIGN_IN_CODE_REFUSED. I checked that this does not mislead other links: both adapters issue `/sign-in/callback` links only as `kind: "set-password"` (`provider.ts:63`, `:258`; nothing else in `api/src` produces that path). So a refused callback code is always a dead set-password link. A bare visit (`decide()`) still shows no ask-Owner. New check "(c) fail (review I1)" moves the server clock 61 min and asserts `[data-ask-owner]`, no form, and the user still FORCE_CHANGE_PASSWORD. By reading, it would fail on 18c9ed3, where line 63 set no `askOwner` (not run there).
2. **#2 / break B-M1 (failure after the password is set): fixed, root cause in the web layer.** `:148-153` branches on status and `p.code`: SIGN_IN_CODE_REFUSED → used + ask-Owner; PASSWORD_RULE → beside the field; 409 (the lock, nothing set) → the form stays; anything else → refused state with the server's words, MAYBE_SET and the sign-in card, never ask-Owner and never "Password not set". "May" stays true for refusals that come before the set (429, 503). New check "fail (review I2)" fails AdminInitiateAuth after the set and asserts CONFIRMED, the words, no ask-Owner, no "Password not set" and the sign-in card.
3. **#3 Nit (copied rule words): kept, reason accepted.** The comment at `:22-23` names the check that fails when the two copies differ.

Breaker items in the diff: m1 (`:54`, `:137`), m3 (no `maxLength`, a 300-character check) and n1 (body read inside the `try`) are correct as written. m2, m4, m5 and m6 are left with reasons, outside this diff, and I raise nothing on them.

## Journey test (reviewer role), round 2
The round 1 journeys again, the two by-code-reading ones now run in the browser: the expired link shows USED + ask-Owner (held), and the failure after the set says "may already be set, sign in below" (held). Error recovery goes from ½ to 1. Accessibility and screen sizes stays ½ (axe at 1440 only; 400/1024 px not walked). **Score 9.5/10. Pass.**

**Verdict: Approve** (no open Important).

Reviewer: Approve 999b8c4a9141f68583300f7b7b3aa2a82ba1b57f
