Title: screens: MINOR-BATCH-B — ten Minor rows on the case workspace (QA-523, QA-433, QA-313, QA-413, QA-412, QA-288, QA-357, QA-1320, QA-386, QA-1141)

No migration, no schema, no shared contract, no money or permission change. Bulk Minor lane B (web runtime and pages), asked by the tech lead on 16 Dec so the open-bug count moves (the founder's ask of 16 Dec: bulk PRs). Item: none (lead).

Touches: ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/case-decision.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/filing-changes.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/submission.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/forms.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/privacy.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/questionnaire.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/sign-steps.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/MODULE.rows/MINOR-BATCH-B.md ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/minor-batch-b.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_minor_batch_b.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_b115_add_sponsor.cjs ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/runtime/check_runtime_r1c.cjs ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-screens-minor-batch-b-179742377223933.pr-body.md

`python3 -I tools/touch-overlap.py` on that list: exit 0. GraphQL is refused in cloud sessions, so the open PRs were read over REST into TOUCH_PRS (49 open PRs, 561 files). `tests/check_b115_add_sponsor.cjs` and `tests/runtime/check_runtime_r1c.cjs` were checked separately: no open PR changes them (59 open PRs read again at the new branch). This PR stays clear of `runtime/cases.tsx` and `runtime/hand-off.tsx` (#7383, #7410, the film rows). It also stays clear of every file an open PR changes: `pages/programs.tsx` is in #7355, so QA-874 is left out.

**Note for the tech lead (#7418):** this lane's first push held only its PR body file (a record), so the qa PR opener opened #7418 ready (P-915) and Mergify merged it at 5f7ee82fbd with the body alone (no code). The push guard then refused the old branch (P-611, its PR closed), so the ten code commits were cherry-picked unchanged onto this new branch from origin/main b76fe6a13d (no force push, no history rewritten).

## Explainer
What changed: ten small things on the case workspace now say the true thing or keep the keyboard in place:
1. QA-523 (Decision and closing): a refused Reopen no longer names Admin, who cannot reopen. When the decisions read is not available, a withdrawn case no longer shows a "Closed" pill.
2. QA-433 (People and filings): "Add spouse or partner (travelling)" is disabled once the case has its one. Beside it the screen says "The release allows at most 1 spouse or partner (travelling) on a case; this case has 1." Before, the dialog took a name and only then refused.
3. QA-313: after Add filing back, the person's row shows "Added back <day> by <name>: “<reason>”", as it already shows a removal.
4. QA-413 (the 14 Nov part): People and filings' names wrap between words, never inside one ("Stude nt A"). The table still scrolls inside its own box at 400 px.
5. QA-412: a co-filed sponsorship is named by its sponsor: "Sample Sponsor S (Not started)" on Record the submission and "Add a form to Sample Sponsor S's filing" on Prepare application. Before, they read "A person" and "this's".
6. QA-288: each copy's Download and View form say whose form it is: "Download the copy of 16 Dec, 12:10: IMM 5257 for <the principal, Sample>". A screen reader can now tell the 21 apart.
7. QA-357: Client A's card says "<person> is answering on their own link" only while a link works. With no link sent, or after a take back, it says "<person>'s answers are private to them and the firm."
8. QA-1320: a wrong postal code marks only the postal code box, and that box names the message. Before, province and country were red too.
9. QA-386: once a filing is recorded as submitted, its Paper form's "Print and sign in pen" reads Done and "4. Mailed to IRCC" reads "Recorded with the submission to IRCC." It no longer says "not recorded in the product yet".
10. QA-1141: after "Add an entry", focus goes to the new entry's first field. The remove confirm offers Keep first, with the focus on it, and Remove second.

Why: ten open Minor rows of `qa/BUGS.md` in `web/src/runtime/` that no lane held.

What could break: a suite that clicks the second "Add sponsor" or "Add spouse or partner" (B115 and runtime R1c did; each now reads the disabled button and its words, and the refusal from the server), or that reads the old words. The words of each row are in the rows' own qa checks, run below.

## What and why
Duplicate check: searched open PRs (49, records PRs included) for these rows' IDs and files, BACKLOG*.md and history/BACKLOG-done-*.md for the IDs, and `qa/BUGS.md` (the rows themselves). None found: no open PR is a bulk Minor lane for this area (the brief checked on origin/main 4cb1d34531 at 17:09 IST, and I checked again).

Plan, as built (step 1, the map, was done before any edit): each candidate was re-checked on origin/main 4cb1d34531 by reading the code its row cites. Every row kept here still happens there, and so does every row left out below. Each rule is in one small file, `web/src/runtime/minor-batch-b.ts` (no React), so it is tested without a server. Each screen calls its rule. There is one commit per row.

Left out, for qa and the tech lead:
* QA-516, QA-350: their fixes are in MINOR-BATCH-F3 (merged); qa retests.
* QA-874 (`pages/programs.tsx`): open #7355 changes the file.
* QA-434 (`runtime/employer.tsx`): hiding the line conflicts with C11.5's board frame 1. `tests/runtime/check_c115_employer_browser.cjs` asserts that frame ("Not offered: the Visitor visa has no employer facts." on the line). Question below.
* QA-422 (`pages/review.tsx`): dropped after mapping. The author holds the review duty (`api/src/core.ts` user-A: author, review), so the disabled buttons are about state, not duty. `check_bk4b_handoffs_browser.cjs` also waits for Approve and release as the author. It needs a state-by-state design, not a Minor fix.
* QA-436 (`runtime/representative-review.tsx`): its second half (the principal's filing first) needs the round's order from the API (`api/src/review-rounds.ts`).
* QA-847 (`runtime/link-page.tsx`): CP1-UPLOAD-STATE chose "Upload complete" on the status line on purpose. That is a design question.
* QA-800 (`runtime/case-notes.tsx`): a case-open line's type is the bare audit action ("opened", "added"). The line carries no entity, so the web cannot word it without the API (lane A).
* QA-387 (`runtime/questionnaire.tsx`): clearing an answer needs an API route for the client (lane A).
* QA-190 (`pages/job.tsx`): its words are built in `engine/normalize.ts` (forms lane).
* QA-220 (`pages/library-item-actions.tsx`): the Withdraw offer comes from the API's `row_action`, so a web-only fix would close half of it.
* QA-407: open #7005 (ONE-FORMATTER) is the formatter row for times.
* QA-319, QA-320, QA-346, QA-1351: they need API data, a new flow, or `App.tsx` (outside this area).

Card unchanged: the rows file `web/src/runtime/MODULE.rows/MINOR-BATCH-B.md` names the tests; no entry point, invariant or table changes. The screens show only what the server sends: QA-433's limit is the server's own `max` and `has`, and the server still refuses.

Docs read: none (no new library API).

## Done when
* `studio/tests/check_minor_batch_b.ts` exits 0, with 41 lines. Each row has a FIX line, a fail-side line and a WIRED line that reads the screen's source. Most rows also have a "main" line that runs main's own expression and shows it fails the FIX test.
* Each row's own screen check passes on a fresh isolated copy: `tests/qa/check_qa412_cofiled_sponsor_name.cjs` (QA-412, QA-413), `tests/qa/check_qa1320_address_piece_invalid.cjs` (QA-1320), `tests/qa/minor-sweep-e4/check_qa1141_list_focus.ts` (QA-1141), the QA-357 steps of `tests/qa/check_qa357_qa358_c616_words.cjs`, and `tests/check_b115_add_sponsor.cjs` (QA-433).
* Stop after 3 tries on any one bug, then drop it and say why here. No row needed a second try. QA-422 was dropped at mapping, for the reason above.
US$0, live AI off.

Mutation (round 1 head): `check_minor_batch_b.ts` with main 4cb1d34531's seven screen files put back, and this branch's rule file kept: 30/41, exit 1. All 11 failing lines are this PR's: each of the ten rows' WIRED line (QA-413's FIX and fail-side lines instead). The screen files were then restored: 41/41, exit 0.

## Checks and results
* `tests/check_minor_batch_b.ts`: 41/41, exit 0. On main's screen files: 30/41, exit 1 (the Mutation line above).
* qa's own checks on a fresh isolated copy (scr_mbb :4441, branch head):
  * `check_qa412_cofiled_sponsor_name.cjs` on the configured checkpoint: all passed, exit 0. QA-412a "Record the submission names the sponsor's filing by the sponsor's name", QA-412b "Add a form to Sample Sponsor S's filing", QA-413 no sideways scroll at 400 px. qa logged it as failing on main 3896d0d92.
  * `check_qa1320_address_piece_invalid.cjs`: 6/6, exit 0. Only the postal code box is invalid and it carries the message; province and country are not invalid. qa logged it as failing on main.
  * `check_qa1141_list_focus.ts`: PASS, exit 0. Focus is on an INPUT after Add an entry and on BUTTON:Keep after Remove. qa logged it as failing on main, focus BODY, twice.
  * QA-357's two steps of `check_qa357_qa358_c616_words.cjs`: 2/2, exit 0, run from a scratch copy without QA-358's wait. With no link sent, and after a take back, the card does not say "answering on their own link". The check as committed stops (exit 2) at QA-358's step `getByText(/Answered by Client A/)`. That is QA-358's own row (open, not in this batch); its words have moved on main. For qa: that check needs its QA-358 step updated.
  * `check_b115_add_sponsor.cjs`: 20 passed, 0 failed, exit 0. "B115 fail (screen): with its one sponsor, Add sponsor is disabled and says the release allows 1". The server refuses a second sponsor with 422, "The release allows at most 1 sponsor on a case; this case has 1.".
* Walk at 1440 and 400 px as the Case officer on the finished story's SAMPLE-VV-FAMILY-1 (scratch script, not committed):
  * People and filings shows "Add spouse or partner (travelling)" disabled with the limit in words.
  * No name cell is narrower than its longest word at 400 px (8 cells), and the page has no sideways scroll (0).
  * All 21 Download buttons have distinct names, e.g. "Download the copy of 16 Dec, 12:10: IMM 5257 for <the principal, Sample>".
  * No page error.
  * The one Paper block on that story is the youngest child's IMM 5257 (Sample), whose filing is not recorded (NOT_STARTED). Its "To do" and "not recorded" are right there. The recorded-Paper state of QA-386 is not on today's finished story, so QA-386's proof is the rule and WIRED lines.
* `npm run typecheck`: PASS, no new type errors (15 known). It found one in the QA-412 commit (the submission's filing type against fees.tsx), fixed in its own commit.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base. eslint on the changed files: exit 0.
* `run-suites.sh --only` for the touched areas, on 64d9639ee9: exit 0, 10/10 PASS. Results: `check_minor_batch_b.ts` 41/41, `check_b115_add_sponsor.cjs` 20/0, `check_csc1s_decision_browser.cjs` 52/0, `check_c613_filing_changes_browser.cjs` 14/14, `check_a24_3_client_principal_browser.ts` 41/41, `check_c612_fees_browser.ts` 58/58, `check_c82_record_browser.ts` 41/41, `check_b170d1_view_form_browser.ts` 64/0, `check_c616_privacy_browser.cjs` 50/50, `check_c81_sign_browser.ts` 58/58.
* `tests/runtime/check_runtime_r1c.cjs` after the I1 fix, on a fresh isolated copy (scr_r1c :4442, setup_visitor_visa exit 0): 147/147, exit 0. Its two changed lines are "officer fail (screen): with its one spouse, Add spouse or partner is disabled and says the release's limit" and "officer fail: a second spouse is refused with the release's limit, nothing added". On the reused copy :4441 (after the configured checkpoint and the finished story) two of its other lines failed, so that run does not count.
* `check_minor_batch_b.ts` after N2: 42/42, exit 0.

## Review round 1 (64d9639ee9196bb50d980ba3c84910df7176701c): Reviewer Changes
* I1 (`tests/runtime/check_runtime_r1c.cjs:94-95` clicks the now-disabled Add spouse): fixed in fc4480b3f0, the same way as B115: the screen line and the server's refusal are read directly. 147/147 on a fresh copy.
* N1 (QA-413's comment and fail-side line claimed a long unbroken name still breaks): fixed in 62038c6097. The comment and line now say what break-word does in a table: the column widens to the longest word and the table scrolls inside its box.
* N2 (QA-386's header could read Done over a pen step that no longer counts): fixed in 62038c6097. The header reads Done only when the filing is recorded and every pen step counts; there is a new line for this in `check_minor_batch_b.ts`.
* P1 (focus after Keep or after a remove drops to the page) and P2 (`qa_sweep_s1_walk.ts` still looks for "1 of 1" for QA-284): pre-existing, left for qa. P2 is the reviewer's question below.

On the demo: after merge, at :4400, sign in as the Case officer and open the family case. In People and filings, "Add spouse or partner (travelling)" is disabled with the limit beside it. In Prepare application, each Download's name names its form and person (read it with a screen reader, or hover). As Client A on the questionnaire, type 12345 as a Canadian postal code: only that box turns red.

Cost: US$0 (no model call). Context: about a third of the session.

## Questions
* QA-434: hide "Relies on an employer case" where it can never apply (the row's ask), or keep C11.5's board frame 1 (the line with its reason)? Recommendation: hide it on the case page only and keep it in Open a case. The tech lead rules, then a row.
* #7418 merged with this body alone (above). Recommendation: nothing to undo (a record file only). Lanes could make their first push a code commit together with the body, so the opener opens a draft.
* The reviewer's question: is QA-284 the same as QA-433 (the second spouse offered and then refused), so that qa closes it with QA-433? Recommendation: yes, if qa's retest of QA-433 also covers QA-284's steps.
