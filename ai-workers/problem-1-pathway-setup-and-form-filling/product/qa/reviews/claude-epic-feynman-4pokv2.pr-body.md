Title: screens: bulk Minor fixes, group H (accessibility) — QA-394, QA-292, QA-1130, QA-1350, QA-1111, QA-1122 fixed; QA-334, QA-385 in part

No migration, no schema, no shared contract, no money or permission change. Shared UI parts touched: the Button's filled variant (`components/ui/controls.tsx`) and the toast list (`lib/api.ts`). Bulk Minor lane H (accessibility: focus order and visible focus, labels and names, keyboard reach, announced errors), started by Founder desk 2 on the founder's "go" (night list 17 Dec, #7475 row 3; the founder's ask of 16 Dec: bulk PRs so the open-bug count moves). Item: none (lead).

Touches: ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/pages/review-items.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/checklist.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/modules/platform/trust/public-trust-page.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/pages/providers-panel.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/pages/workspace/preview.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/components/ui/controls.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/lib/api.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_minor_batch_h_browser.cjs ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-epic-feynman-4pokv2.pr-body.md ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/pages/preview.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_w1_structure_path.ts

`python3 -I tools/touch-overlap.py` on that list: exit 0. GraphQL is refused in cloud sessions, so the 47 open PRs' files were read over REST into TOUCH_PRS (475 files).

## Explainer
What changed: eight open Minor rows of one kind, accessibility, now behave for a keyboard, screen-reader or phone user (six whole; QA-334 and QA-385 in their accessibility part, the rest named under Questions):
1. QA-394 (To review › New edition): at 375 px the comparison table scrolls sideways inside its panel and held nothing focusable. The panel is now in the tab order, named "Impact: Comparison" (or the tab shown), with the focus ring, so the arrow keys scroll it. axe's `scrollable-region-focusable` (serious) is gone.
2. QA-1130 (/trust, signed out): the ExpatReady logo is a link to the home page and the header offers "Sign in", as the front door's does. Before, the only way on was Back.
3. QA-292 (case page › Documents › a line › Not applicable…, also Waive and Reject): a refused empty Reason moves the focus to the Reason field, which names its message. Before, focus stayed on the button pressed.
4. QA-334, in part (Visitor visa › Documents › a line's details › Who provides it when shared): a refused empty reason is said once, under its field (not again in a box below), focus goes to the field, and typing clears it. Its two other parts are wording, named under Questions; the row stays open.
5. QA-1350 (a combination's Preview): fits a 375 px screen in both views. Documents and Forms no longer push the page to 421 px, and the "Every form field" view's four tabs wrap instead of reaching 393 px.
6. QA-1111 and QA-1122 (the founder's 44 px): below 640 px every filled (primary) button is at least 44 px tall: Programs' "Add combination" and "Open", Configuration's "Add a document", the case page's "Ready to file", "Next", "Record the submission…", and the sign page's buttons. Other variants and wider screens keep their sizes.
7. QA-385, in part (toasts): a refusal toast closes when a success follows on its page (the corrected try), so it no longer sits over Ready to file's Pass buttons for 9 s after the reason was accepted; it is also not shown on another page. Success and info toasts are unchanged, so "Finding acknowledged" (4.5 s) can still cover a button at 400 px: where the stack sits is `components/frame.tsx` (#7355). The row stays open for that part.

Why: eight open Minor rows of `qa/BUGS.md` of this lane's kind that no open PR holds.

What could break: a suite that reads a filled button's height at phone width; a suite that expects a refusal toast after navigating away (none found: no screen pushes a refusal and then navigates). The suites of the touched screens are run below.

## What and why
Duplicate check: searched the 47 open PRs' titles and bodies (records PRs included), every origin `claude/` branch's `qa/reviews/*.pr-body.md` (2180 branches), `BACKLOG*.md` and `qa/BUGS.md` for these rows' IDs; none found. No open PR is bulk Minor lane H or of this kind (brief: origin/main 7f7b7946ff at 06:05 IST 17 Dec; mapped again on 492972bc0c). None of the eight rows is named by an open PR or an unmerged branch's body (bulk lanes D #7449, F #7450 and G #7453 name none of them).

Plan, as built (step 1, the map, before any edit): each candidate row was re-checked on origin/main 492972bc0c, by its own qa check where one exists (`tests/qa/check_ux_uxf25_edition_axe.cjs` for QA-393 and QA-394: 6 lines fail on main) or by a probe on an isolated copy; every row kept still happens there. One commit per row (QA-1111 and QA-1122 share one fix: qa marked QA-1122 its duplicate), each with its lines in one browser check, `tests/check_minor_batch_h_browser.cjs`, that fail on main and pass with the fix.

Eight rows, not 10 to 15: every other open Minor row of this kind is already fixed on main awaiting qa's retest, held by an open PR's files, or not a fix this lane can make. Left out, for qa and the tech lead:
* Already fixed on main, waiting for qa's retest: QA-288, QA-1141, QA-1320 (MINOR-BATCH-B, merged), QA-847 (`runtime/minor-batch-e.ts`: the status line is empty once the file's own line says "Uploaded ✓"), QA-420 (its flaky step's fix is on main; the row's rest is taking it off QUARANTINE in `tools/run-suites.sh`, a tech lead file).
* An open PR changes the file the fix needs: QA-874 (`pages/programs.tsx`, #7355), QA-393 (its Studio part is in `App.tsx`, #7355; its other parts need `runtime/cases.tsx` and `runtime/representative-review.tsx`, so the row cannot close without App.tsx), QA-426 and QA-1331 (`components/frame.tsx`, #7355), QA-505 (`staff/team-page.tsx`, #7449), QA-1290 (`find/find-box.tsx`, #7443), QA-852 (`retainers/retainer-page.tsx`, #7007).
* QA-437: its Escape part is fixed on main (QA-123's fix); its rest is the "Stand-in" chip in a dialog's tab order. The chip is focusable on purpose, so its tip (what the place does today and what replaces it, P-165) can be read by keyboard. Question below.
* QA-130: the guided path's link would need the Forms tab to open one form from `?form=` (`engine/form-progress.ts`, `forms.tsx`): a forms-lane feature, not an accessibility fix.

Card unchanged: `web/src/MODULE.md` (web-shell) and `components`: no entry point, invariant, table or listed test changes; `lib/api.ts` adds one exported helper (`toastsShown`) beside the toast provider.

Docs read: none (no new library API).

## Done when
* `tests/check_minor_batch_h_browser.cjs` exits 0 on a fresh isolated copy with the configured checkpoint. Each row's lines, and the lines that fail on main 492972bc0c's code (each row checked with only its own fix taken out):
  * QA-394: 6 lines; on main 2 fail (axe `scrollable-region-focusable`; the panel has no name).
  * QA-1130: 3 lines; on main 3 fail (the first Tab stop is "See what is covered"; no Sign in; no way home).
  * QA-292: 4 lines; on main 1 fails (focus stays on the dialog, not the Reason field).
  * QA-334 (in part): 7 lines; on main 3 fail (the refusal said twice; focus not on the field; typing does not clear it).
  * QA-1350: 5 lines; on main 3 fail (421, 421 and 393 px wide).
  * QA-1111, QA-1122: 4 lines; on main 3 fail (Programs 36 and 32 px; Configuration 32; case page 32-36).
  * QA-385 (in part): 6 lines; on main 3 fail (the refusal beside "Finding acknowledged"; still there on Ready to file; shown on the next page).
* `run-suites.sh --only` for the touched areas exits 0 (list below).
* Stop after 3 tries on any one bug, then drop it and say why here. No row needed a second try; QA-385 needed one more check line after review.

US$0, live AI off. Context share: one session, about a third of its context.

Mutation (LR-138), on head ae74ee51d0: `check_minor_batch_h_browser.cjs` with main 492972bc0c's eight web files put back and this branch's check kept: 17/35, exit 1. All 18 failing lines are this PR's "pass" lines, every row among them (QA-394 2, QA-1130 3, QA-292 1, QA-334 3, QA-1350 3, QA-1111 3, QA-385 3). With the files restored: 35/35, exit 0.

## Checks and results
* `tests/check_minor_batch_h_browser.cjs` on isolated scr_h :4441 (configured checkpoint): 35/35, exit 0, on ae74ee51d0 (34/34 on 9e5fa9f1ec before round 1 added QA-385's journey line).
* `run-suites.sh --only` for the touched areas, on 9e5fa9f1ec: exit 0, 25/25 PASS: `check_minor_batch_h_browser.cjs` 34/0, `check_c91_impact_browser.cjs` (edition review) all passed, `check_screen02_slice2_browser.cjs` all passed, `check_ir8_trust_browser.ts` 40/40, `check_pl5_trust_extras.ts` 29/0, `check_pl11_a11y.ts` 250/250, `check_pl14_proof_numbers_browser.ts` 31/31, `check_preview_sets_browser.cjs` 24/0, `check_c46_preview_channels_browser.cjs` 25/25, `check_s7_preview_forms_row_browser.cjs` all passed, `check_csd5_preview_browser.ts` 54/54, `check_minor_batch_r2_browser.ts` 25/25 (toasts), `check_pl16c1_field_error.ts` 10/10, `check_bk4a_browser.cjs` 48/48, `check_qa424_425_documents_browser.cjs` 12/0, `check_w1_qa51_52_54.cjs` 21/21, `check_s6_queue_browser.cjs` 35/0, `check_c614_providers.ts` 33/33, `check_pl13_pay_sign_mobile_browser.ts` 50/50 (sign page at phone width), `check_pl22_k5_case_home_browser.ts` 26/26, `check_pl22_k5_plain_browser.ts` 20/20, `check_pl22_tokens_guard.ts` 21/0, `check_pl22b_components.ts` 20/0, `check_bk3_frame_browser.cjs` 431/431. (`--changed` selects all 595 suites, a shared part; the PR's GitHub check runs the rest.) The round-1 commit changes only the toast list's drop rule and the check; `check_minor_batch_h_browser.cjs` 35/35 on it.
* Contrast and axe on the touched shared parts (the night list's note after bulk B): axe WCAG 2.0-2.2 A/AA 0 violations and no sideways scroll on Programs, Configuration › Documents, the case page, Preview and Cases, light and dark, 375 and 1440 px. No colour changed.
* `npm run typecheck`: no new type errors (15 known, api only; web 0). eslint on the changed files: exit 0. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base.
* `module-cards.py pr`: 0 modules touched; it fails only on `api/src/MODULE.cases.md` at 41 lines, which fails on main too (open #6958, MODULE-CASES-TRIM).
* Walk like a person, by the check's own browser steps at 1440, 400 and 375 px: To review › New edition by keyboard; /trust by Tab and Enter; the case page's Documents › Not applicable… by keyboard; Visitor visa's Documents drawer; Preview in both views; Review › Acknowledge refused then accepted, then on to Ready to file. No page error.

## Review round 1 (9e5fa9f1ec0805cd88234722123df02823d7c386): Reviewer Changes (3 Important, 3 Nit, 1 Pre-existing)
* I1 (QA-385 partly fixed; the check walked another page): the check now walks the row's own journey at 400 px (Review, then on to Ready to file, no refusal left), in ae74ee51d0; the body claims QA-385 in part and names the success toasts' place (`frame.tsx`, #7355) under Questions.
* I2 (QA-334's other parts not named): QA-334 is claimed in part; its two other parts are named under Questions.
* I3 (no Mutation line, no suite results): both above.
* N3 (hidden refusals still took a place among the four toasts): fixed in ae74ee51d0.
* N1 (a 36 px Cancel beside a 44 px primary at 375 px): left: the founder's 44 px and QA-1111 name filled buttons; widening it to every variant changes every toolbar's icon and ghost buttons. Question below.
* N2 (refusals recognised by their words): left: that match is main's own (`reasonError`, `providers-panel.tsx:36`), this PR only reuses it.
* P1 (a 403 in the console on the case officer's case screens): QA-1351, open; not this PR.

## Queue fix (b7ef3841e4): `check_w1_structure_path.ts`, a race on main
* The first merge-queue test (run 49959602489, test PR #7515, shard 5) failed this API-only suite on both tries, a different refusal line each time. Every failed line had the right status and title and `written: 0`.
* Run alone in an isolated copy, live AI off, it passed 28/28 on this head `a9e064424d`, on main `e5ed1f100b`, and on main with this branch merged in.
* Cause, on main: `refused()` counted every `audit_event` row before and after the request. After the sample load, the prospect-won catch-up job (`case-clients/live.ts`, `PROSPECT_WON_POLL_MS`) writes a SYSTEM `platform.bypass` line a few seconds later. Locally it landed 4 s after the load; on a slow machine it can fall inside a refusal's count. This PR's new check file most likely moved which suites share shard 5 and when this test started.
* Fix: `lines()` leaves out SYSTEM lines, so a refusal must still write no line of its own. The tech lead's answer on this PR (Lead 8, 09:4x IST): "fix what is red on your head, get a fresh reviewer's Approve on the exact head, and push".
* Check, fail before and pass after:
  * With a loop writing a SYSTEM line every 20 ms, the old test failed 3 of 3 runs (13, 12 and 7 FAIL lines) and the new one passed 28/28 in 3 of 3.
  * With a loop writing a staff line, the new one still fails (17/28), so the guard holds.
  * With no noise, 28/28.
  * Mutation for this commit: the old `lines()` under the SYSTEM loop, as above.

## Questions
* Question for the tech lead: QA-385's rest, where toasts stack at 400 px (they can still cover a button for 4.5 s), is `components/frame.tsx`'s Toaster (#7355 changes the file). Recommendation: a follow-up Minor once #7355 merges: at phone width the stack sits at the top, or a success toast closes on the next scroll.
* Question for the tech lead: QA-334's two other parts are wording, not accessibility: "Provided by: The client" (who sends the file: the client or the firm, `pages/workspace/documents.tsx:209`) sits above "Who provides it when shared: Not set" (which person) in one drawer, and the release line the expert signs is cut with "…". Recommendation: a wording row (rename the first "Sent by", show the release line whole); qa keeps QA-334 open for them.
* Question for the tech lead: review N1, should the 44 px rule at phone width cover every button variant (Cancel, ghost, icon) or only filled ones, as QA-1111 says? Recommendation: filled only for now (this PR); a design row if all.
* Question for the tech lead: QA-437's remaining part (the "Stand-in" chip in the Open a case dialog's tab order). Recommendation: keep the chip focusable (its tip is the only place a keyboard user reads what the stand-in is, P-165) and have qa close the row on its Escape part, or reword it as a decision; this lane did not change it.
