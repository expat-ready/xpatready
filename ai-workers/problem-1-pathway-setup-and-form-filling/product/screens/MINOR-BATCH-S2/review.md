# MINOR-BATCH-S2: review round 1

Branch `claude/elegant-fermat-izzody`, head 04e043c549d79ecebd075da0e98c0efdc369511a, against origin/main e57e8e959.
Reviewer: a fresh context that did not build it. Rules: root `REVIEW.md` (wins on severity and rounds), screen-review and journey-test skills.
Not a risky PR (no money, permissions, schema, migration, CI or merge rules).

**2 Important, 3 Nit, 1 Pre-existing.** Verdict: **Ship after fixes (Changes)**. Both Important findings are about tests and records, not product code. Each has a small, clear fix.

## What I ran
* Isolated copy `rv_mb2` on :4443 (never :4400), web built from the head. `npx tsx studio/tests/check_minor_batch_s2.ts 4443 xr_studio_rv_mb2` gave **16/16, exit 0**: QA-186 "3 draft changes across 1 combination and 73 library changes" (server 76 = 3 + 73); Programs "Needs you 5 combinations"; To review "Needs you · 10 items"; QA-304 focus on `DIV#a-…-person-passport_number`; QA-178 "In Release 8 · draft matches the release" with no reload; QA-177 field empty with the hint for 18; Reset to the six 19.9 s. I stopped the copy afterwards.
* My own probe as the author and the approver at 1440, 1024 and 400 px on Programs, To review and Review and release. No sideways scroll anywhere. axe (WCAG 2.2 A/AA) found 0 violations on the Needs you chip and the "Show items" group. No console or page errors. The units read as plain words ("Waiting for others · 1 item", singular correct). Screenshots are in the reviewer's scratchpad (git-ignored).
* I grepped `tests/`, `acceptance/` and `product/tools/` for readers of the two labels. Only `check_w1_programs_r3.cjs:69` (exact text) and `check_uxa2_to_review_browser.cjs:158` (number at the end) read them as a bare number, and both are updated. `check_setup_card_browser.cjs:102` strips non-digits. `check_screen02_slice1.cjs:134`, `check_forms_c212_to_review_browser.cjs:76` and `qa/check_qa_m2_journeys.cjs:184` match on a prefix and still pass. `check_catalogue_scale.cjs:44` reads the old `/content` grid, not To review. Nothing else breaks.
* Leave-open reasons. The baton files of the three open PRs hold (checked with `gh api …/pulls/<n>/files`): #6833 changes `web/src/runtime/filing-changes.tsx` (QA-313, where the add-back row is); #6885 changes `api/src/runtime.ts` (the "It fills …" toast at :932) and `questionnaire.tsx` (QA-319); #6883 changes `web/src/runtime/forms.tsx` (where "Generate a copy" is, :205) (QA-320). QA-185 (which counts become one number is a product choice) and QA-187 (about 30 routes, shared `problemFromZod`, #6888 open) are fair Questions for the tech lead, not batch work.
* QA-186 fixes the root cause on the page: the sentence sums `rows[].changes`, and the release guard still sends the server total (`expectedChanges`). QA-177 fixes the root cause: the panel uses the server's own `statesValue` (the server's quote test, `api/src/source-register.ts:117`), so a filled-in quote can no longer be refused on Save. QA-179 fixes the finding as written: each label now names its unit.

## Findings

**1. Important: weakened check (review m6's "filled in" side is no longer tested through the panel).**
* Where: `tests/check_g1_source_register_browser.cjs:76-79` and `tests/check_minor_batch_s2.ts:178-185`.
* What: G1's fixture number (wp.family, value 5) has the item quote "Include a letter of explanation … why you can't get a valid travel document." I read it from the API on my copy. That quote does not state 5, so G1's m6 line now asserts only an empty field. The only "filled in" test left is `itemQuoteFor(...)` called directly. Nothing walks `draftOf` (`web/src/components/source-panel.tsx:83`) or the hint's "Filled in from the item's own quote" branch (`:182`). Mutation test: replace `itemQuoteFor(n)` with `""` in `draftOf` and every check in this PR still passes.
* Fix: in `check_minor_batch_s2.ts`, use `sql` (as the QA-177 set-up already does) to give one missing number an item quote that states its value. Open its Source panel and assert two things: the words field equals that quote, and the hint reads "Filled in from the item's own quote…". Then show that line failing with `draftOf` returning `""`.

**2. Important: the claim is not proven, and the record is wrong (QA-172's provisional close).**
* Where: `product/qa/BUGS.md` QA-172 row; `tests/check_minor_batch_s2.ts:157-175`.
* What: the finding has two halves: a raw section key (`intended_work`), and "a question labelled with its meaning text". The proof lines check only the first half, by a snake_case regex. The row says "no code", but QA-172 was fixed in code on 3 Nov (b0544c4e74, 0fab07310c). The fix has its own check, `tests/check_qa172_plain_titles_browser.cjs`. That check covers both halves (library title for `intended_work`; short name "Has children", never the meaning) on the reported state (released Visitor visa plus IMM 5476), with failing cases, at 1440 and 1024 px, and with axe.
* Fix (records and test only): cite that check and those commits in the row, run it on a fresh copy and give the result (it calls the Mac's psql path, so run it there or note why not), and change "no code" to "fixed 3 Nov in b0544c4e74; row left Open". Either keep the regex lines as extra cover, or drop them.

**3. Nit: the test copies a rule instead of importing it** (`check_g1_source_register_browser.cjs:78`). `stated5` is a hand-written regex. It does not accept number words, but `statesValue` does ("five years" states 5). If the fixture's quote ever says "five", G1 expects an empty field while the panel fills it in. Fix: reuse the engine's rule (shell out to `tsx`, or read the expected value the way `check_minor_batch_s2.ts` does) instead of a second regex.

**4. Nit: the hint is now stale** (`web/src/components/source-panel.tsx:182`). The panel now fills in a quote only when it states the number, so "It must state N; if it does not, copy the page's words that do." warns about a case that can no longer happen. Fix: "Filled in from the item's own quote, which states N. Check it against the page."

**5. Nit: one run cannot show a race has gone** (QA-178 row; `check_minor_batch_s2.ts:121-135`). The finding was "timing, not reproduced", and a single passing run proves little either way. Fix: before qa confirms, run that section a few times (for example 5) and give the count in the row.

**6. Pre-existing: page text left inside official quotes (sample import).** The checkpoint's IMM 5476 item quote reads "Use of a representative (IMM 5476) **(opens in a new tab)** (if using an authorized representative)". That is link text from the web page, not the official words. Seen in the QA-177 set-up output and in `GET /combinations/<vv>/sources`. Log it for the forms or library import, not this PR.

## Questions (left-out work, P-582)
* QA-185 and QA-187: I agree with the PR's Questions. The Lead adds the rows (a founder-agreed unit list per screen; API-WORDS after #6888).
* The baton: MINOR-BATCH-S3 for QA-313, QA-319 and QA-320 once #6833, #6885 and #6883 merge.
* QA-179's "held files shown on both or named apart": the unit words now separate "items" (held files included) from "combinations". qa should confirm that this answers the clause.
* The PR body's `run-suites.sh --changed` result is still "running". It must be filled in before the label (CI `pr-suites` enforces it).

## Journey test (reviewer role; the one score for this check)
Journeys:
1. The approver reads Review and release on the checkpoint.
2. The author scans Programs, then To review, for what needs them (author and approver; 400, 1024 and 1440 px).
3. The author opens a number with no source whose item quote does not state it, and sees an empty field and the hint.
4. The approver uses Approve and release, and the header turns over with no reload.
5. The case officer follows the case check's link to an unconfirmed answer, and focus lands on it.
6. The author runs Reset to the six, timed.

Journeys 1 to 6 ran through the check plus my probe, headless. I did not walk them in a visible browser, did not walk them keyboard-only, and did not run JOURNEY_STRICT.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 16/16 on :4443 |
| Next step obvious | 1 | empty field plus "Copy the words from the page that state 18." |
| Plain words | 1 | "Needs you 5 combinations", "Waiting for others · 1 item" |
| Feedback and state | 1 | header "In Release 8 · draft matches the release" with no reload |
| Correct data | 1 | 3 + 73 = 76 matches `/draft`; the view counts match the page |
| Error recovery | ½ | Save refusal and retry on the Source panel not walked by me |
| Accessibility and screen sizes | ½ | axe 0, no sideways scroll at 400, 1024 and 1440; keyboard-only not walked by me |
| Speed | 1 | Reset to the six 19.9 s (dialog says about half a minute) |
| Visual quality | 1 | chip and view buttons fit at 400 px; screenshots taken |
| Trust and sources | ½ | Finding 1 (the "filled in" side is not tested); Finding 6 |

**8.5 / 10, pass (8 or more, no 0).** To raise it: fix Finding 1, then walk the Source panel save keyboard-only.

Not checked: a real screen reader; an intended user's unaided walk (D17 and D20 stay with the founder); the GRAPH and BIC scorecard (wording-only changes inside existing pages, no new element or route).

Reviewer: Changes 04e043c549d79ecebd075da0e98c0efdc369511a
