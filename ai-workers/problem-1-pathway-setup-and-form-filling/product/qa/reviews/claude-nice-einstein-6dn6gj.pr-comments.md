<!-- PF-4bs3b (branch claude/nice-einstein-6dn6gj, PR https://github.com/expat-ready/xpatready/pull/6242): for the qa PR opener, the Lead or the Founder desk. A lane cannot mark ready or label (hook P-911), so those are staged here. -->

1. Review round 1 (18c9ed3fba): screen-reviewer Changes (2 Important, 1 Nit); screen-breaker not ready (1 Major, 6 Minor, 1 note). Reports: product/screens/PF-4bs3b/review.md and break-report.md. Fixed in 13fb0047c5 and 999b8c4a91; answers in the PR comment "Reviewer: Changes 18c9ed3fba…".
2. Review round 2 (diff only since 18c9ed3fba, at 999b8c4a91): Approve, 0 Important, journey 9.5/10. a28c52cd4c adds only review.md; the reviewer re-confirmed at a28c52cd4c. The staged line is in claude-nice-einstein-6dn6gj.approve. The commit that stages it changes only these two files and names its parent (P-964).
3. Checks at a28c52cd4c (run-suites.sh --only, exit 0): check_pf4bs3b_set_password_page 24/24, check_pf4bs_callback 35/35, check_pf6f_callback_browser 11/11, check_pf4bs_signin_page_browser 32/32, check_pf4bp_passkey_page_browser 42/42, check_pf6a_frame_browser 52/52, check_pf31_multitab_browser 76/76. Also at 18c9ed3fba: check_pf4bs_sign_in 96/96. graph.mjs --check exit 0; count-any 413 (base 413).
4. Lead read owed (lead-read-paths.txt): `api/src/platform/identity/session/provider.ts`, where `redeem` adds one condition (refuse unless FORCE_CHANGE_PASSWORD). Also outside the row's touch list: `web/src/components/workspace.tsx` (one line: a public tab's #secret is not kept in sessionStorage). Both are explained in the PR body's Explainer, items 3 and 4.
5. Then: mark ready, label `review: approved`.

6. After the Lead's ready (10 Dec 02:08 UTC), Copilot found that the password's lock timeout answers 503 FIRM_BUSY, not 409 (https://github.com/expat-ready/xpatready/pull/6242#discussion_r4866540664). It is fixed in aa7b47af7b: FIRM_BUSY keeps the form and the link. The check holds the advisory lock for real; it fails without the fix (22/23) and passes 26/26 with it. That push came after the Approve with two rounds used, so a fresh reviewer (REVIEW.md §6, no earlier round on this PR) reviewed the whole head. It is staged in claude-nice-einstein-6dn6gj.approve (this commit changes only the two review files and names its parent, P-964). The line for the Lead to post:

Fresh reviewer: Approve aa7b47af7bce2d7716a85dd8d64ff6feb9667fe4

7. The fresh reviewer's section, kept here (screens/PF-4bs3b/review.md is unchanged, so the staging commit holds only the review files). Its two Nits are not fixed, each answered:
   * Nit 1: a link opened again after the password is set also says "Ask your firm's Owner…". The row asks for this line on every refused code. A wording follow-up could be "If you have not set your password yet, ask…".
   * Nit 2: the read-only email looks editable. This is a visual follow-up, not a push on the critical path.


## Fresh reviewer (whole head aa7b47af)
Whole change `61c19eec..aa7b47af`, read before the rounds above (REVIEW.md §6). Risky PR (sign-in, §5).

**0 Important, 2 Nit, 0 Pre-existing**

Tests at aa7b47af (prebuilt web/dist, ephemeral ports, never 4400): `check_pf4bs3b_set_password_page.ts` 26/26, `check_pf4bs_callback.ts` 35/35. Reviewer probe (a scratch copy of the page check, screenshots kept outside the repo): the form at 400 and 1024 px has no sideways scroll and axe is clean (WCAG 2.2 A/AA, serious and critical); focus starts on New password; Tab order is email > password > confirm > Show password > Set password.

What holds, checked against the code:
* `provider.ts:312` `redeem` needs FORCE_CHANGE_PASSWORD. That is the same read as before, nothing is used up, and `setFirstPassword` (`:323`) checks again under the lock. Both callers (`service.ts:199`, `:216`) already ended in 401 for a person no longer pending. New check `check_pf4bs_callback.ts:191`. Root cause of row check (c).
* `callback-page.tsx:142-150`, the refusal mapping. 503 FIRM_BUSY comes only from `busyOnLockTimeout` around `setPassword` (`firm-lock.ts:29`, `service.ts:228`). I read `sign-in.ts` (the door step that runs after the set): it answers 401, 429, 502 and 503 SIGN_IN_NOT_SET_UP but never 409 or FIRM_BUSY. So "form kept, nothing set" is true for both branches. The 409 SIGN_IN_ACCOUNT_MISMATCH from `find` also comes before any set. The FIRM_BUSY check would fail without `:148`, because the answer would fall to MAYBE_SET.
* The code is kept only in a ref. It is cleared on every final answer and on a newer link (m1). The stored tab path drops a public page's `#…` (`workspace.tsx:136`). The password is emptied after every answer. Row checks (a) to (d) are each proved by a named check.

Findings:
1. **Nit** · misleading guidance (wording) · `callback-page.tsx:69` with `:98`. A link opened again *after* the password was set gets the same 401 as an expired link, so it shows ASK_OWNER as well. The Owner cannot send that person a link (`first-owner.ts:76-79` refuses anyone no longer pending). The row asks for this line on every 401, and the server rightly does not say which case it is, so this is wording only. One possible fix: "If you have not set your password yet, ask your firm's Owner to send a new set-password link."
2. **Nit** · read-only field looks editable · `callback-page.tsx:163`. The email box is drawn like an input you can type in (my form-400.png), with no read-only cue. One possible fix: the muted read-only style, if `controls.tsx` has one, or show the email as text.

I am not repeating answered points: the copied rule words (round 1 #3), and "may already be set" for refusals that come before the set (round 2 #2).

## Journey test (reviewer role, fresh)
Journeys run on this head through the page check plus my probe: the Owner opens the link, sets a password, sets up the app and reaches /home · a password the rule refuses, then the same link works · passwords that differ · a password over 256 characters · the link opened again after success · the link used meanwhile · the link past 60 minutes · a failure after the set · the lock timeout, then a retry · the code in neither the address nor storage · 400 and 1024 px · keyboard order.

| Criterion | Score | Evidence |
|---|---|---|
| task completed | 1 | (a) lands on /home as First Owner |
| next step obvious | 1 | "Your password is set. Now add ExpatReady…" |
| plain words | 1 | the rule in words; Nit 1 only |
| feedback and state | 1 | busy button; field error; FIRM_BUSY says try again |
| correct data | 1 | fake Cognito FORCE_CHANGE_PASSWORD, then CONFIRMED; nothing set on 422 or 503 |
| error recovery | 1 | 422, 503 and the mismatch keep the form and the link; dead link → ask the Owner |
| accessibility and screen sizes | 1 | axe clean at 400, 1024 and 1440; no sideways scroll; focus and Tab order sensible |
| speed | 1 | no slow step in the run |
| visual quality | ½ | Nit 2 |
| trust and sources | 1 | Sample banner; N/A otherwise |

**Score 9.5/10. Pass.** Not checked: 200% zoom, a real screen reader, real Cognito (the staging smoke stays with the desk), JOURNEY_STRICT LCP/CLS.

**Verdict: Approve** (no open Important).

Fresh reviewer: Approve aa7b47af7bce2d7716a85dd8d64ff6feb9667fe4
