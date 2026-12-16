# NF-2 review: R1.98 and R1.100 journeys green again (fresh reviewer, round 1)

Head reviewed: `c0b256c31c92422a413dbf3cdce1473b72df61d8` (branch `claude/funny-babbage-mgtuji`, diff vs main `6076ff2fbb`).
Scope: test-only, `tests/journeys/j_98.ts` and `tests/journeys/j_100.ts` plus the PR body. Not risky (REVIEW.md §5: no money,
permissions, schema, CI or merge rules). Fix PR: both changes fix the **root cause** (a wrong locator; a stale expected value).

**Summary: 0 Important, 2 Nit, 1 Pre-existing**

Verdict (screen-review words): **Ship**. Journey score (reviewer, the one score for this check): **8.5/10, pass**
(`journey-test-reviewer-2026-12-10.md` beside this file).

## The three questions
1. **"The check was wrong, not the page": right.** R1.100 (recorded acceptance of our terms) Done when, J-100 W4: "Settings →
   Terms shows who accepted which version and when" (`j_100.ts:16-17`; PF-5t row, `history/BACKLOG-done-2026-11-28.md:91`).
   `acceptances-page.tsx:31` renders `versionWords(a.version)`, linked to the document, since #5788 (`git log` on the file:
   `d03544a673`). My own walk's W4 screenshot shows Who, Terms, Version "15 Nov 2026" (a link), For, Accepted with time on
   all three rows. "Which version" is still shown, worded as its date; an undated version shows its raw id (W5 row
   `sample-j100-…`, PASS). The old check compared the raw id `sample-2026-11-15`, so it was stale, not the page.
2. **`inWords` is a faithful, independent judge for every real date.** I ran both functions over 2 190 ids (2024, 2026,
   2028, every month, days 01-31, with and without `sample-`): equal for every real calendar date, leading-zero days
   included (`2026-11-05` → "5 Nov 2026" in both). It differs only on impossible dates (`2026-02-30`, `2026-13-01`) and an id
   with surrounding spaces, where it expects something the page never shows, so the check fails closed, never passes a
   wrong page (Nit 1). It is written out, not imported, so it stays the page's judge. The builder's mutation (version one
   day off → W4 FAIL, 26/27) shows the check fails when the rule breaks.
3. **The j_98 scoping still proves the screen path.** `form[data-add-contact]` is the Add contact form inside its `Panel`
   (`company-contacts.tsx:71-77`), opened by the page's own Add contact button (`company-contacts.tsx:119`); a page-wide
   `owner.locator` reaches it in the panel. Labels match exactly: "Email" (`:81`), "Role" (`:83`); "Given names" and
   "Family name (optional)" match the unanchored `/Given name/i`, `/Family name/i`. The submit stays the panel footer's
   "Add contact" (`:75`, `j_98.ts:124`, unchanged). My run: W2 screen check PASS with `added: true`, so Omar was added
   through the screen, not the API stand-in (no stand-in note for W2 in the log).

## Findings
| # | Tag | Where | Bug class | Finding and fix |
|---|---|---|---|---|
| 1 | Nit | `j_100.ts:147` | judge stricter than page | `inWords` skips `versionWords`' `.trim()` and its real-date check (`contract.ts:27-29`), so an impossible date or a padded id gives an expected text the page never shows. Fails closed, no wrong PASS. Optional fix: `version.trim()`, and return `version` when `MONTHS[+m[2]-1]` is undefined or the day is past the month's end. |
| 2 | Nit | PR body `qa/reviews/claude-funny-babbage-mgtuji.pr-body.md`, "Checks and results" | wording (shell expansion) | "live AI off, US/bin/bash" should read "US$0": `$0` was expanded by the shell when the body was written. Fix the line. |
| 3 | Pre-existing | `acceptances-page.tsx` (Accepted column) | mixed date formats | One row shows the version as "15 Nov 2026" and the time accepted as "12/10/2026, 3:39:15 PM" (numeric, day and month order ambiguous). Not caused by this PR; log for a later row (Questions). |

## Checks run (this reviewer, isolated copies, never :4400)
* `node studio/tests/journeys/walk.mjs j_98 <scratch>` → copy :4478, **12/12 PASS**, exit 0.
* `node studio/tests/journeys/walk.mjs j_100 <scratch>` → copy :4436, **27/27 PASS**, exit 0; W4 row text
  "owner.j100.… Terms of service 15 Nov 2026 … 12/10/2026, 3:39:15 PM".
* `git diff e9cf578475 c0b256c` is the PR body only: the builder's runs were on the same test code.

## Screen-review items
No screen, concept or app code changed, so D1-D20, the BIC table, the [M] lines and the graph are N/A for this PR; the
two journeys are the evidence. Capability, not scaffolding (P-33): j_98 W2 passes through the screen (above).

## Questions (left-out work, P-582)
* Pre-existing 3 (the Accepted time's date format next to the worded version) needs a row if the Lead wants one.

## Could not check
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); a second run of each journey (one
run each here; the builder reports two in a row).

Reviewer: Approve c0b256c31c92422a413dbf3cdce1473b72df61d8
