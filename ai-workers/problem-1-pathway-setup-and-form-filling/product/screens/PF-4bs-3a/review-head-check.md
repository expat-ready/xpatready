# PF-4bs part 3a (R1.5, staff sign-in with two-step): head check of PR #4660

Reviewer: a fresh Opus session, for the tech lead, 2 Dec. A diff-only check that the head moved past the last approved head only by merges of main and records commits.

* Branch: `claude/dazzling-davinci-m5j9me`
* Head checked: `da6cd89f5ba872e33f27606c5b59272c6a70a68f`
* Last approved head: `128af6b77896641c07ffa249159dc16c201f76a5` (fresh reviewer, round 3, `review-r3-fresh.md`)

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## (1) The PR's code is the same as at 128af6b77

`git diff 128af6b77 da6cd89f5` is empty for all four code files under `prototype/studio/`:
* `web/src/modules/platform/password-sign-in.tsx`
* `web/src/modules/platform/frame.tsx`
* `web/src/MODULE.rows/PF-4bs.md`
* `tests/check_pf4bs_signin_page_browser.ts`

`git diff 9200521f1 da6cd89f5 -- prototype/studio` is empty too. So the builder's 30/30 run (exit 0) on 9200521f1 holds for this head, and I did not rerun the suite.

Main's changes since the approved base: the merge base moved from `e298580f5` to `7bdfb33e6`, which is `origin/main` today, over 170 commits. `git diff --stat e298580f5 7bdfb33e6` is empty for each of these:
* `web/src/modules/platform/`
* `api/src/platform/identity/session/`
* `web/src/components/ui/` (the controls)
* `web/src/modules/front-office/sales/contract*` (where `problemOf` lives)

The card's imports still resolve on this head with the same signatures:
* `problemOf(data, status)` in `contract.ts:6`
* `setStaffToken(token, expiresInSeconds)` in `session.ts:28`
* `Input` and `Button` use `forwardRef` in `controls.tsx:34,41`
* `LOCAL_SAMPLE_PASSWORD = "Sample-pass-01"` in `api/src/platform/identity/session/sign-in.ts:79`

## (2) The whole diff against main holds nothing stray

`git diff --stat origin/main...da6cd89f5` lists 9 files, 674 insertions and 6 deletions:
* The 4 code files above.
* 5 records files:
  * `product/qa/reviews/claude-dazzling-davinci-m5j9me.pr-body.md`
  * `screens/PF-4bs-3a/break-report-r2.md`
  * `screens/PF-4bs-3a/journey-test-reviewer-2026-12-02.md`
  * `screens/PF-4bs-3a/review-r3.md`
  * `screens/PF-4bs-3a/review-r3-fresh.md`

There are no migrations, no API files, no CI or merge-rule files, and nothing from `sources/`, `code/` or `archive/`. The branch's own non-merge commits after 128af6b77 are `4b13a1800`, `c1d207ee6`, `defe47dc1` and `da6cd89f5`, all records only. The other commits in `128af6b77..da6cd89f5` came in through the two merges of main and are not in the PR's diff.

## (3) The PR body file matches the code

I read the body file against `password-sign-in.tsx` and the `frame.tsx` diff:
* **The two doors and no bearer token:** its own `fetch` in `door()`, lines 24-33.
* **The password field is emptied after the first door answers:** line 59.
* **ATTEMPT_EXPIRED, SIGN_IN_REFUSED and 429 return to the password step with the email kept:** lines 52 and 83.
* **A wrong code stays on the code step:** line 84.
* **A code that is not 6 digits is refused on the page:** line 72.
* **Focus goes back to the password field after a refusal (break round 2, item m-a):** line 62.
* **A set-up answer needs a key (m-b):** line 64.
* **Copy key says its result (m-d):** line 106.
* **No QR code; the key as text and an `otpauth://` link:** lines 103 and 111.
* **In `frame.tsx`:** the card's `failed` reason is shown once at card level; the stand-in is in its own section labelled "Local stand-in (Sample data only)", with a secondary button.

The suite has 27 `ok(` call sites, two of them in two-item loops, so 29 checks are written out. That differs from the body's 30, so I could not confirm the count from the code alone. The builder's run reported 30/30, and the code is unchanged since then, so I left the count as it is. The body's "3 Dec" matches the commit times in IST (the merge `9200521f1` is at 23:37 UTC on 2 Dec). The review history in the body matches the records files on the branch.

## Journey score

No new journey test: the screen's code is byte for byte the one scored 9.5/10 on 128af6b77 (`journey-test-reviewer-2026-12-02.md`). That score stands for this head.

Verdict: Approve da6cd89f5ba872e33f27606c5b59272c6a70a68f
