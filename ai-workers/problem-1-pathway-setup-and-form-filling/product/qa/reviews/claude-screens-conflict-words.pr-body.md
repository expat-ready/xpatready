Title: screens: conflict panel's status in the firm's words before the first check (QA-1363, Major, Film 1 scene 3)

No migration. No shared contract changed. Live AI off, US$0.

Touches: prototype/studio/web/src/modules/front-office/compliance/conflict/conflict-panel.tsx, prototype/studio/web/src/modules/front-office/compliance/conflict/contract.ts

**CONFLICT-PANEL-STATUS-WORDS (QA-1363, Major, Film 1 scene 3).** Item: R1.80. Before the first conflict check, the prospect page's Conflict check panel printed the gate's refusal word for word, which ends with a legal tag meant for us ("our rule on Code SOR/2022-128 s. 5, 15; Unconfirmed: no counsel"); CANNOT_ACT has the same kind of tag. EXPERIENCE §5: no build note or legal tag on the firm's screens.

## Plan
* `contract.ts` (the module's words file, which already holds the panel's texts): `CLEARANCE_WORDS`, one plain sentence per clearance code (REQUIRED, UNCONFIRMED, CANNOT_ACT, STALE), and `clearanceWords(c)`: the map's words, else the gate's detail for a code the map does not know.
* `ConflictStatus` shows `clearanceWords(list.clearance)`; tone unchanged (CONFLICT_CANNOT_ACT danger, others warn); `data-conflict-status` unchanged.
* The API's texts and codes stay as they are (other checks and the audit read them). Same words with recording mode on or off.

## Done when; stop after 3 tries
* `tests/qa/check_qa1363_conflict_words.cjs` passes on origin/main plus this fix (panel before, dialog and panel after; owner 1440 and staff 1024).
* The existing conflict suites pass under `run-suites.sh --only` (check_fo13s_conflict_browser, j_108, check_qa779_person_email_browser).
* Stop after 3 tries on the same test, then "Question for the tech lead" on this PR.

Mutation: put `title={list.clearance.detail}` back in `ConflictStatus` → `check_qa1363_conflict_words.cjs` fails its "panel before the check" lines (the legal tag returns).

Docs read: none (no new library API)

## Explainer
What changed: the conflict check panel's status box words each refusal in plain words for the firm, with no legal tag.
Why: QA-1363 (Major, Film 1 scene 3): before the first check the panel showed a legal note meant for us.
What could break: the panel's status line before a check, while a check waits for confirmation, after a "cannot act" result, and after the client's details change.

## Checks and results
All on this cloud lane's own isolated copies built from the branch (never :4400), recording on where the check sets it, live AI off, 17 Dec.
* `tests/qa/check_qa1363_conflict_words.cjs`: **12/12, exit 0**, twice on fresh golden copies: owner first (owner 1440 panel before the check reads the new words) and `QA1363_ORDER=staff` (staff 1024 panel before the check reads the new words); dialog and panel after pass for owner 1440, owner 390 and staff 1024. On main the panel-before lines fail (QA-1363 retest #7452).
* `run-suites.sh --only "check_fo13s_conflict_browser.ts check_qa779_person_email_browser.ts"`: exit 0 (41/41, 15/15).
* Journey `tests/journeys/j_108.ts` (conflict check R1.108): 15/15, exit 0.
* `run-suites.sh --changed` picks 500 suites (every browser suite: the panel file has no route), so per the skill only the touched area's suites ran here; the PR's GitHub check runs the rest.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, same as the base.
* Walk at 1440 px: pipeline › Daniel Haddad › Conflict check panel › Run a check › No conflict › Save check: the panel reads "Cleared: no conflict found · <name>, <time>" with no legal tag.

### The panel before the check (screenshot `owner-1440-b-panel-before.png`, kept on the lane's copy; screenshots are git-ignored)
> **Conflict check** ?  — Run a check
> ⚠ Record a conflict-of-interest check for this client first: no retainer is sent and no client is made without one.
> Other parties on cases are not searched.

Before (main, #7452 `run1-owner-1440-b-panel-before.png`): the same line ending "(our rule on Code SOR/2022-128 s. 5, 15; Unconfirmed: no counsel)".

## Review
* Round 1 (`5b0aecd551`): **Approve**, 0 Important, 2 Nit, 1 Pre-existing; journey score 8.5/10 (`qa/reviews/claude-screens-conflict-words.review.md`). The reviewer re-ran the QA-1363 check (12/12), walked recording on (1440) and off (1024) with the same words, keyboard to a "cannot act" result (danger tone, plain words), axe 0 violations, 200 % zoom no sideways scroll.
  * Pre-existing `conflict-panel.tsx:205` `ConvertConflictNote` (the Convert dialog) still prints the gate's detail with its legal tag: left, the row is "ConflictStatus only" and the Convert dialog is not on the film's path. (Corrected: the earlier body said check_fo13s_conflict_browser.ts:162 asserts those words; it does not, that step reads the server's 409 when the list fails to load, so a follow-up is a one-line change.)
  * Nit `check_fo13s_conflict_browser.ts:95` label says "word for word": left (the row touches the panel only); for the follow-up row.
  * Nit no browser check reads the CANNOT_ACT panel words: walked by hand by the reviewer; for the follow-up row.

## Questions for the tech lead
* A follow-up Minor row, CONVERT-NOTE-WORDS: `ConvertConflictNote` uses `clearanceWords(c)` (one line), plus the two Nits' test lines. Recommendation: yes, before any film shows the Convert dialog.
* Whether the API's 409 sentences (`gate.ts:18`, `:20`) should drop their legal tag, keeping the citation in a code comment. Recommendation: decide with the founder; this PR keeps the API's texts as the row asked.

Duplicate check: searched BACKLOG, qa/BUGS.md, open PRs touching conflict-panel.tsx (none; draft #7005 closed by the founder), main's code; origin/main 74ef5a2c38.
