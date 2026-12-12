# PR comments for branch claude/runtime-cp1-password (CP1-PASSWORD) — the Lead posts these

Comment 1 (the review line: a new fresh reviewer, REVIEW.md §6, no earlier round on this PR; whole head f19c13a1ff against main; 0 Important, 1 Nit, journey 9/10; check_cp1_password 55/55, check_forms_qa53 53/53 on a fresh isolated copy, browser 27/27 with JOURNEY_STRICT=1):

Fresh reviewer: Approve f19c13a1ffad25d946ecbd85cd6d37a1c42040de

Its record (the head commit after f19c13a1ff changes only this file):


# Fresh reviewer 2, whole head f19c13a1ff

Scope: the whole head against main (`git diff origin/main...f19c13a1ff`, 28 files), with the newest commit (the qa53 door
lists, CI `parts (11)`) read line by line. Risky PR (sign-in and a schema migration, REVIEW.md §5, LR-133).

**0 Important, 1 Nit, 0 Pre-existing**

Runs (this reviewer, this head, never :4400):
* `tests/check_cp1_password.ts` (API): 55 passed, 0 failed, exit 0.
* `tests/check_forms_qa53.ts 4468 xr_studio_qa53fr` on a fresh isolated copy: 53 passed, 0 failed, exit 0; PF-4p (client
  portal) "routes answer 401 or their exact door status, never data" and "the sign-in doors in the code are exactly
  PORTAL_DOORS" both PASS (7 reads, 7 writes).
* `tests/check_cp1_password_browser.ts 4469 xr_studio_cp1fr` (local sign-in, `JOURNEY_STRICT=1`): 27 passed, 0 failed.
* curl on the not-local copy :4468: forgot → 202 `{"sent":true,"message":"If an account uses that email, …"}`; POST
  reset (literal `:firmKey/:token` and a real-shaped token) → 401 `SIGN_IN_NOT_SET_UP`; GET reset → 404 `RESET_LINK_DEAD`;
  an extra body field → 422 (input-dependent only); empty email → 422 on `email`.

**The new qa53 rule (`tests/check_forms_qa53.ts:125-152`), judged as asked:**
* Statuses are the real ones: `password.ts:157` returns `NOT_SET_UP()` (401) before the link or body is read when the
  credential is not local; `password.ts:222` turns the literal `:token` (fails `TOKEN`) into the one 404; the forgot door
  is `@HttpCode(202)` (`:262`) and returns before any branch that could differ. My curl matches each status.
* No data can pass: `doorWrong` (`:151-152`) compares the whole body with `JSON.stringify` against one constant object,
  so any added key (an email, an id, an expiry) or changed value fails, and it is stricter than `platformWrong` (the
  forgot door no longer needs a problem-only key set it could never meet). The sentence is read from `password.ts:58`;
  a missing or reshaped constant gives `"(not found)"`, which fails closed. The GET reset door stays under
  `platformWrong`, so a live-link answer (`firmKey`, `expiresAt`) on this copy would fail it. The exact-list check
  (`PORTAL_DOORS` equals the `@PortalSignIn` writes) still catches a new door. Not a weakened check.

**Whole head (no new Important beyond earlier rounds):** the reset token is stored as SHA-256 only, 43-char base64url
checked before any read, firm resolved first and the door run under PF-12 (the firm wall) with forced row security on the
new table; reset and change take the person's advisory lock then `for update` the account, re-check the link under it,
end every session, void other links; sign-in refuses when the credential's `set_at` moved while scrypt ran (with its
audit line); sign-out of all devices never moves `sessions_ended_at` backwards. Migration is additive (one empty table),
with a tested rollback. `activation.ts` change is a pure extraction (`NewPassword`, `loosePassword`), same rules, so
check_pf4pa_activation (portal activation) and walk j_62 are untouched by this diff (neither file is in it).

Findings:

1. **Nit, comment drift (comments attached to the wrong door).** `tests/check_forms_qa53.ts:129`: the PF-4pa (portal
   activation) part 1 and part 2 comments, which explain the activate 404 and the sign-in 401, now trail the reset line,
   so the reset line reads as if three rules applied to it. Fix: move each trailing comment back to its own door line.

Earlier findings 1-7 and the first fresh reviewer's Nits 1-2: not repeated; Nit 2 (a throwing send) is fixed at this
head (`password.ts:106`, same 202). The timing question (round 1 Questions, line 71) stands as a question, not a finding.

**Journey score (reviewer, the one score for this check): 9/10, pass.** My own walk (Playwright, house launch options)
on the local copy at 1024 px, 512 px CSS (1024 at 200 % zoom) and 400 px: Sign in → "Forgot your password?" reached by
Tab and Enter; empty send gives "Enter your email address." on the field; a send shows "Check your email" with focus on
the heading in about 0.8 s; no sideways scroll; a dead reset link shows "This link no longer works" with "Ask for a new
link"; `/account` signed out goes to Sign in; only console error is the dead link's own 404. Plus the browser check's
journeys (axe WCAG 2.2 A/AA at 375 and 1440 px) and the API suite's data checks. Task completed 1, next step obvious 1,
plain words 1, feedback and state 1, correct data 1, error recovery 1, accessibility and screen sizes 1, speed 1, visual
quality ½ (headless, screens not inspected by eye), trust and sources ½ (30 minutes is Sample, shown as fact).
Not tested: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder).

**Verdict: Approve** (risky path; no Important open).

Fresh reviewer: Approve f19c13a1ffad25d946ecbd85cd6d37a1c42040de
