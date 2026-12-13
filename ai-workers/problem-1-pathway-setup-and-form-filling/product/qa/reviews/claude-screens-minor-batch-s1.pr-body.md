Title: screens: MINOR-BATCH-S1 — QA-118, QA-123, QA-136, QA-140, QA-141, QA-147, QA-158 fixed; QA-142 closed with proof

**Shared contract changed (additive): `contracts/runtime.ts` `OpenableRelease` gains `label` and `demo`; `api/src/studio.ts` (additive only) gains `draft.waiting_library`.** No migration, no schema, no money or permission change. Screens minor batch (WAY-OF-WORKING: "Minor bugs go in one PR per area per day"), asked by the tech lead as MINOR-BATCH-S1.

## Explainer
What changed: seven small things a person meets in Content and on cases now work or read right:
1. Copy/Remove a line (C1.5): a condition typed as "if using an authorized representative" now reads "only if using an authorized representative", not "only if if …" (QA-147). The same goes for "only if …" and "When …".
2. Review and release (C5.1): when a new library item (here a new document type) still waits for a second person on To review, the tab says so in a warning box with "Open To review". "Approve and release" stays off until then. Before, the approver saw only warnings, pressed Approve and was refused (QA-141).
3. To review › Proposals (C3.2): after Reject, the notice says "Rejected 1 proposal · Nothing was added to the library." Before, it said a new library item waits for a second person (QA-136).
4. Open a case (C6.1): the release is named "Release 7", the Studio's number, as the case page already says. Before, the dialog said "release 2", the combination's own version (QA-140).
5. Demo release (C5.6): a Demo release now carries its "Demo release" mark in Open a case (in the list and under the choice) and beside the release on the case page (QA-158).
6. Every side panel and dialog (C4.2 and all): on close, focus goes back to the button that opened it. Before, panels opened without a Radix trigger dropped focus to the page body (QA-123; the same fix serves QA-110 and QA-437, which stay open for qa's own retest).
7. Line drawer (C1.8): typing 3 in Copies and pressing Enter saves to the draft, as Save to draft does (QA-118). It is opt-in: the panel names `onEnter` and only fields marked `data-enter-saves` trigger it (Copies, From age, the condition's words). Enter in a panel opened over the drawer (its Sources), or in the rule builder's suggestion box, never saves the line.

Why: eight Minor findings in `qa/BUGS.md` assigned to screens. QA-142 already worked on main and is closed with its proof instead of a code change.

What could break: (a) a suite that expects focus on the page body after a panel closes. None was found; `check_x2b_dialog_browser.cjs` passes. (b) A caller that sets focus itself after a close: `returnFocus` still wins over the opener. (c) `OpenableRelease` readers: two required fields were added. Its only readers are `web/src/runtime/cases.tsx` and `stages.tsx`, and it has one producer (`api/src/runtime.ts`). (d) The Review and release tab now disables Approve while a library item waits. The server already refused the release in that case, so no release that used to work is blocked now.

## What and why
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md for the eight IDs and their words ("only if if", "Decided 1 proposal", "returnFocus", "Demo release" on cases, "release {c.version}"); open PRs (#6833 PL22-K5-PLAIN touches case-home files `checklist.tsx`, `employer.tsx`, `filing-changes.tsx`, `release-update.tsx`, `help-tip.tsx`: none of this PR's files); main's code at e57e8e959; qa/BUGS.md (QA-110 and QA-437 are the same class as QA-123: same fix, left open for qa). None.

Re-check on main e57e8e959 first (isolated copy, configured checkpoint):
* QA-118 still happens (Enter does nothing; copies stay 1).
* QA-123 still happens (focus on BODY after Escape and Cancel).
* QA-136 still happens ("Decided 1 proposal · Any new library item waits for a second person").
* QA-140 half fixed: G13 already put "Release 7" on the case page; the Open a case dialog still says "release 2". No founder choice is needed, because `releaseLabel` is the agreed wording.
* QA-141 still happens (no word on the tab; Approve enabled; 409 refusal).
* QA-142 **no longer happens**: the row says "Approve or return the new document type". Closed in `qa/BUGS-CLOSED.md` with the proof line.
* QA-147 still happens ("only if if using an authorized representative" when a line's words start with "if").
* QA-158 still happens (no mark in Open a case or on the case page).

Plan, as built: `api/src/lines-bulk.ts` `onlyIfWords`; `api/src/studio.ts` `draft.waiting_library` (the refusal's own `unapprovedWhy`) plus `web/src/pages/review.tsx` notice and disabled Approve; `web/src/pages/proposals.tsx` rejected flag; `api/src/programs.ts` (newestReleases includes packVersion), `api/src/runtime.ts` (openable `label`/`demo`, case `release.demo`), `contracts/runtime.ts`, `web/src/runtime/cases.tsx` (dialog option, demo line, case pill mark), `web/src/runtime/questionnaire.tsx` (type); `web/src/components/ui/controls.tsx` `useOpener` (Panel and Dialog) and `onEnter` (Panel); `web/src/pages/workspace/forms.tsx` line drawer `onEnter`. Not touched: font sizes (lane F1, QA-1110) or the case page's plain labels and tooltips (#6833).

Card unchanged: wording, focus and keyboard fixes inside existing screens; no module's paths, tables or entry points change.

Docs read: none (no new library API; Radix Dialog's `onCloseAutoFocus` and React refs are already used in `controls.tsx`).

## Done when
`studio/tests/check_minor_batch_s1.ts` exits 0 on a fresh isolated copy (19 lines). The 17 lines of round 1 fail on main e57e8e959 (2/17: only the QA-142 proof line and the unchanged refusal pass). The two lines added in round 2 fail on round 1's head 3bde7a7ff, as both reviewers reproduced:
* QA-147: the preview reads "only if using an authorized representative" and never "only if if"; a "When …" condition reads "only if the client appoints …".
* QA-141: the API's `draft.waiting_library` names the item; the approver sees `[data-waiting-library]` and Approve is disabled; the release is still refused in the same words.
* QA-142 (proof): the To review row says "Approve or return the new document type".
* QA-136: after Reject, "Rejected 1 proposal" with no "waits for a second person".
* QA-140: openable `label` is "Release <pack>" for every row; the dialog's option reads "Release 7" and no "release 2".
* QA-158: openable `demo` true; the case's `release.demo` true; the dialog's `[data-open-case-demo]`; the case page's `[data-case-demo-release]`.
* QA-123: Escape and Cancel on a Questionnaires details drawer, and Save on the line drawer, return focus to the opener.
* QA-118: 3 then Enter in Copies saves copies = 3 to the draft and closes the drawer.
* Review I-1: Enter in the Sources panel over the line drawer saves no new version of the line; both panels stay, and the typed address is kept.
* Review I-2: a returned item's notice says "returned to the author" and nowhere "waits for a second person".
US$0, live AI off. Stop after 3 tries on the same failing test, then "Question for the tech lead" here.

Mutation: the whole check was run on main's code (stash, rebuild, fresh copy mb1): 2/17. Every fix line failed with main's words ("only if if …", "Decided 1 proposal …", "release 2", focus BODY, copies 1).

## Checks and results
* `tests/check_minor_batch_s1.ts` on the branch (fresh copy, rebuilt web): 19/19 exit 0, then 19/19 again on the same copy. On main's code (round 1's 17 lines): 2/17 exit 1.
* Round 2 found two races in the check's own setup, both fixed. (1) On a fresh copy, a refetch rebuilds the Questionnaires details drawer while it is open (its key holds the row's version), so it lost its opener. It now finds its row's Details button (`data-fact-details`). (2) The QA-147 step could edit the combination that QA-141 submits, because combination ids differ on each load.
* Fresh reviewer, whole head 6d296ae16: Approve (0 Important; N-1 above; N-2 fixed in records: the QA-123 row; P-1 pre-existing: `GET /api/demo/status` 403 in the console for the approver and case officer). Journey 9.5/10.
* Review round 1 (3bde7a7ff): reviewer Changes (I-1, I-2; N-1, N-2), breaker Changes (B1 = I-1, B2; m1–m6). Fixed: I-1/B1, I-2/m4, B2, m5, m6, N-1, N-2. Not changed: m1–m3. In each, focus is lost because the opener left the page (a ⋯ menu item, a removed row, Open case moving to the case page); main does the same. Records: `product/screens/MINOR-BATCH-S1/`.
* `npm run typecheck`: PASS, no new type errors (15 known). `graph.mjs --check` exit 0. `count-any.mjs --against origin/main` exit 0 (413 = base).
* `run-suites.sh --changed` selects ALL (shared contract and `controls.tsx`), so the suites of the touched screens were run by `--only`. The PR's own check runs the rest.
  * Run on df5d048: x2b_bulk_preview 67/67, x2b_bulk_apply 97/97, x2b_dialog 43/43, c18_copies 13/13, s6_queue 35, bk4b_handoffs 45, pl22_k5_case_home 26/26, a24_2_case_list 39/39, minor_batch_s1 19/19. Three failed:
    * v3b1_openable and s5_slice2 asserted the old option words "· release N", which QA-140 changes on purpose. Both were updated to the "Release N" label (`tests/check_v3b1_openable.ts`, `tests/check_s5_slice2_browser.cjs`).
    * c617_stages M3 was a real regression: focus after Start next stage went back to the Start button instead of the Stages heading the page focuses itself. Fixed: the opener fallback acts only when focus was lost (on the body or on a node that left the page).
  * Re-run after the fix, exit 0: c617_stages 42/42, minor_batch_s1 19/19, v3b1_openable 25/25, x2b_dialog 43/43, c18_copies 13/13; s5_slice2 63/63 on the run before.

On the demo: after merge, at :4400, Cases › Open a case shows "Visitor visa · Release N · Demo release". On a combination's Smart questionnaire tab, open a question's Details and press Escape: focus returns to its button. On Forms › Change a form › Copies, type 3 and press Enter. Cost: US$0, live AI off. Context share: about 45%.

Nit left as a follow-up (fresh reviewer N-1 on 6d296ae): the Review and release notice says "Release waits" in its title and again at the start of its body (`api/src/studio.ts` `waiting_library`). Fixing it would change app code after the approval. Follow-ups, not in this PR (found by the breaker; each also happens on main, so none is caused here): m1–m3 (focus lost when the opener has left the page: a ⋯ menu item, a removed row, Open case moving to the new case); n1, a form's "only if" rule with an empty value saves through either Save button, because its builder warns about empty values only on eligibility rules; plain words that are empty or over 5,000 characters save; reopening a line within a second of a save gives a 409.

## Questions
Question for the tech lead: QA-118's row says "every drawer". This PR adds the opt-in `Panel onEnter` and uses it only on the line drawer named in the finding. A blanket Enter-saves for every panel could press the wrong button in panels that hold several actions. My recommendation: keep it opt-in and let qa name other drawers as their own Minors.

Question for the tech lead: QA-141's fake state. The check simulates the waiting document type by setting the checkpoint's accepted `provincial_nomination_certificate` change back to WAITING in SQL, on the isolated copy only. Building one through Proposals would need an AI checklist run. My recommendation: accept it as a stand-in; the refusal it checks against is the server's own.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKov93xtKhsNxSKG8BJ6
