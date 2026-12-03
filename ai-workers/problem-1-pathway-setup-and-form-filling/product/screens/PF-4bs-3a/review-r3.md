# PF-4bs part 3a (R1.5 staff sign-in card): reviewer round 3, diff only

0 Important, 3 Nit, 0 Pre-existing

**What I reviewed.** The diff `2165219ba..128af6b77` only, under REVIEW.md §6 (P-277, P-293: a push after Approve gets a diff-only review of that push). Two commits: eb225679a (the PR body draft, `product/screens/PF-4bs-3a/pr-body.md`) and 128af6b77 (the round 2 breaker's minors m-a, m-b, m-d in `web/src/modules/platform/password-sign-in.tsx`, one new check in `tests/check_pf4bs_signin_page_browser.ts`, the break report). I raised nothing outside that diff.

**The branch has moved past 128af6b77.** It now has a merge of main (49746f2b0) and 4b13a1800, which changes the PR body only. The merge touches none of this PR's files: `git diff --quiet 128af6b77 HEAD` on `web/`, the suite and `api/src/platform/identity` is clean. I read 4b13a1800 only to avoid raising points it already fixes. It replaces "29/29 at 2165219ba" with 30/30 on 128af6b77, and fills in the breaker result and the four mutations. It is not reviewed here.

## Earlier findings
No round 1 or round 2 Important is open (round 1 I1 and I2 were fixed in c2e614889, and round 2 approved 2165219ba). This round checks the breaker's round 2 minors:
* **m-a (focus lost after a refusal sent with Next): fixed at the root.** `password-sign-in.tsx:61-62`: the cause was focus left on a button that is disabled while busy. The fix moves focus to the password field, which is only read-only while busy, so it can take focus. `check_pf4bs_signin_page_browser.ts:108-109` clicks Next (through `typePassword`, line 83) and reads `document.activeElement`. The builder's mutation (the focus line removed) makes this check fail. My own run with Enter instead of Next also ends on the password field.
* **m-b (a set-up answer with an empty key): fixed at the root.** `password-sign-in.tsx:64` now requires a non-empty key, refuses in the shared words, and puts focus back on the password field. Probe: a faked `{step:"set-up", attempt:"x", key:""}` shows "The server answered in a way this page does not understand. Try again.", no code step, and focus on the password field. No check covers this (Nit 1).
* **m-d (Copy key gave no feedback and was not announced): fixed at the root.** `password-sign-in.tsx:88` and `:104-106`: a `role="status"` span that is always in the page says "Key copied." or "Could not copy: type the key instead.", and the button keeps the name "Copy key". Probe at 375 px with clipboard permission: "Key copied.", the clipboard holds the key, and nothing scrolls sideways. In this headless Chromium the copy works even without the permission, so I saw the failure words only in the code (`catch { setCopied("no") }`). No check covers this (Nit 1).
* **m-c (Arabic-Indic and full-width digits are refused): I agree with leaving it.** The words "Type the 6 digits your authenticator app shows." say what to do, nothing is sent, and authenticator apps show ASCII digits. This is not a finding.

## Findings
1. **Nit: m-b and m-d have no check (bug class: fix without a test).** The cause is at `password-sign-in.tsx:64` and `:88`/`:104-106`. The suite adds a check only for m-a (`check_pf4bs_signin_page_browser.ts:108`), so taking out either fix fails nothing. Fix: add two checks. (a) Fake the first door's answer as `key: ""` and check the words, that no code step appears, and that focus is on the password field. (b) Make `navigator.clipboard.writeText` reject (an `addInitScript` override) and check that `[data-copy-status]` says "Could not copy: type the key instead."
2. **Nit: the PR body calls a sign-in PR "low" risk (bug class: wrong risk label).** `pr-body.md:25` says "**Risk:** low". REVIEW.md §5 counts any PR that touches sign-in as risky, and this one changes the staff sign-in card. It does not change this verdict, because no Important is open. Fix: write "risky (sign-in, REVIEW.md §5); web only, the doors unchanged" and keep the rest.
3. **Nit: a stale count in the PR body (bug class: stale claim).** `pr-body.md:6` still says "29 checks". The suite has 30, and 4b13a1800 still says 29 on that line. Fix: change it to 30.

**PR body accuracy, the 3a/3b split (eb225679a).** I checked it against the draft PF-4bs row (records commit bf40ed196, #4625):
* The row's part 3 test list has three bullets: password then code, with a wrong code keeping the code field; the set-up step with "Install an authenticator app first", the text key and the link, and no QR; keyboard only and axe clean. This PR covers all three, as the body says.
* The row's part 3 scope also includes set-password on `/sign-in/callback` and the new-link button. The body names both as part 3b, with their own "Done when" lines and an `after part 4's API` dependency. The row's part 4 owns `POST /api/platform/session/callback` and the set-password-link route, so that order holds.
* The name changes (`password-sign-in.tsx` and `check_pf4bs_signin_page_browser.ts` instead of `sign-in-card.tsx` and `check_pf4bs_sign_in_browser.ts`) and the "built before 2b" reasoning are stated and correct.
* The Lead's rule "PF-4br (28-day refresh cookie) in BACKLOG before part 3 merges" is raised as Question 1. That is right.

## Evidence (run by me on 128af6b77's code, fresh isolated copy `runtime_pf4bs3r` on :4575, `PLATFORM_IDENTITY=local`)
* `npx --prefix studio tsx studio/tests/check_pf4bs_signin_page_browser.ts 4575 xr_studio_runtime_pf4bs3r`: 30/30 passed, exit 0. This includes the new m-a check, axe clean at 1440 and 375, and no sideways scroll at 375.
* A throwaway Playwright probe (deleted afterwards, nothing committed) checked m-b, m-d (copy allowed) and m-a by Enter, with the results above.
* I did not rerun the builder's four mutations or the pf6 and csc1s suites. I accept them as reported, because the diff does not touch those files.

## Journey score (reviewer, the one score for this check; kept to this diff because this is a diff-only round)
Journey: a staff member types a wrong password and recovers with the keyboard. Then, on first sign-in, the set-up step and Copy key, at 1440 and 375.
| Criterion | Score | Evidence |
|---|---|---|
| task completed | 1 | suite 30/30; sign-in and set-up end signed in |
| next step obvious | 1 | after a refusal, focus is on the password field (m-a) |
| plain words | 1 | "Key copied." / "Could not copy: type the key instead." |
| feedback and state | 1 | the copy result is in a status region; the refusal words show |
| correct data | 1 | no password or attempt in storage (suite) |
| error recovery | 1 | an empty-key answer is refused in words with focus back (m-b) |
| accessibility and screen sizes | 1 | axe clean at 1440 and 375; the status region is announced; no sideways scroll |
| speed | 1 | each step answered within the suite's waits |
| visual quality | ½ | I did not look at a screenshot of the new status line this round |
| trust and sources | 1 | the stand-in is still marked "Sample data only" |
**Score: 9.5/10, pass.** Not tested: a real screen reader reading the status region, and an intended user walking it unaided (D17/D20 stay with the founder). Copy-failure words were seen in the code only.

## Questions
* **Round count (REVIEW.md §6).** The previous reviewer approved 2165219ba in round 2. Under §6 a push after Approve, once two rounds are used, is round 3 and needs the tech lead's `Lead allows round 3:` line. I found no such line in `screens/PF-4bs-3a/` or in the PR body. Recommendation: the tech lead adds that line for this verdict. Otherwise a fresh reviewer reviews the whole head (4b13a1800 or later) and posts `Fresh reviewer: <verdict> <sha>`.
* **Left out (P-582).** The m-b and m-d checks (Nit 1), if the builder does not add them in this PR.

Reviewer: Approve 128af6b77896641c07ffa249159dc16c201f76a5 (diff 2165219ba..128af6b77; the PR's files are unchanged at 4b13a1800)

Verdict: Approve
