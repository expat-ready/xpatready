Title: screens: bulk Minor fixes, group H (accessibility) — QA-394, QA-292, QA-1130, QA-334, QA-1350, QA-1111, QA-1122, QA-385

No migration, no schema, no shared contract, no money or permission change. Shared UI parts touched: the Button's filled variant (`components/ui/controls.tsx`) and the toast list (`lib/api.ts`). Bulk Minor lane H (accessibility: focus order and visible focus, labels and names, keyboard reach, announced errors), started by Founder desk 2 on the founder's "go" (night list 17 Dec, #7475 row 3; the founder's ask of 16 Dec: bulk PRs so the open-bug count moves). Item: none (lead).

Touches: ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/pages/review-items.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/checklist.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/modules/platform/trust/public-trust-page.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/pages/providers-panel.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/pages/workspace/preview.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/components/ui/controls.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/lib/api.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_minor_batch_h_browser.cjs ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-epic-feynman-4pokv2.pr-body.md ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/pages/preview.tsx

`python3 -I tools/touch-overlap.py` on that list: exit 0. GraphQL is refused in cloud sessions, so the 47 open PRs' files were read over REST into TOUCH_PRS (475 files).

## Explainer
What changed: eight open Minor rows of one kind, accessibility, now behave for a keyboard, screen-reader or phone user:
1. QA-394 (To review › New edition): at 375 px the comparison table scrolls sideways inside its panel and held nothing focusable. The panel is now in the tab order, named "Impact: Comparison" (or the tab shown), with the focus ring, so the arrow keys scroll it. axe's `scrollable-region-focusable` (serious) is gone.
2. QA-1130 (/trust, signed out): the ExpatReady logo is a link to the home page and the header offers "Sign in", as the front door's does. Before, the only way on was Back.
3. QA-292 (case page › Documents › a line › Not applicable…, also Waive and Reject): a refused empty Reason moves the focus to the Reason field, which names its message. Before, focus stayed on the button pressed.
4. QA-334 (Visitor visa › Documents › a line's details › Who provides it when shared): a refused empty reason is said once, under its field (not again in a box below), focus goes to the field, and typing clears it.
5. QA-1350 (a combination's Preview): fits a 375 px screen in both views. Documents and Forms no longer push the page to 421 px, and the "Every form field" view's four tabs wrap instead of reaching 393 px.
6. QA-1111 and QA-1122 (the founder's 44 px): below 640 px every filled (primary) button is at least 44 px tall: Programs' "Add combination" and "Open", Configuration's "Add a document", the case page's "Ready to file", "Next", "Record the submission…", and the sign page's buttons. Other variants and wider screens keep their sizes.
7. QA-385 (toasts): a refusal toast closes when a success follows on its page (the corrected try), and is not shown on another page, where it covered that page's buttons for 9 s. Success and info toasts are unchanged.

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
  * QA-334: 7 lines; on main 3 fail (the refusal said twice; focus not on the field; typing does not clear it).
  * QA-1350: 5 lines; on main 3 fail (421, 421 and 393 px wide).
  * QA-1111, QA-1122: 4 lines; on main 3 fail (Programs 36 and 32 px; Configuration 32; case page 32-36).
  * QA-385: 5 lines; on main 2 fail (the refusal beside "Finding acknowledged"; the refusal shown on the next page).
* `run-suites.sh --only` for the touched areas exits 0 (list below).
* Stop after 3 tries on any one bug, then drop it and say why here. No row needed a second try.

US$0, live AI off. Context share: one session, about a third of its context.

(Mutation, checks and results: filled in at the end of step 4.)

## Questions
* Question for the tech lead: QA-437's remaining part (the "Stand-in" chip in the Open a case dialog's tab order). Recommendation: keep the chip focusable (its tip is the only place a keyboard user reads what the stand-in is, P-165) and have qa close the row on its Escape part, or reword it as a decision; this lane did not change it.
