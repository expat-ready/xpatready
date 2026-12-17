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
Pending.

## Notes for the tech lead
* `ConvertConflictNote` (the Convert dialog's reason) still prints the gate's detail word for word: out of this row's scope ("ConflictStatus only"). Recommendation: a follow-up Minor to use `clearanceWords` there too, if the Convert dialog is filmed or seen by the firm (check_fo13s_conflict_browser.ts:162 asserts its current words).

Duplicate check: searched BACKLOG, qa/BUGS.md, open PRs touching conflict-panel.tsx (none; draft #7005 closed by the founder), main's code; origin/main 74ef5a2c38.
