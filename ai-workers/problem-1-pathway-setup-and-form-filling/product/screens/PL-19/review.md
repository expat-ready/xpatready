# PL-19 NUMBERS-AGREE: Fresh reviewer (whole head 61d795dd31)

**0 Important, 1 Nit, 0 Pre-existing.** Journey score **9.5 / 10** (passes; `journey-test-reviewer-2026-12-08.md`). **Verdict: Approve** (Ship).

I had no earlier round on this PR (REVIEW.md §6, fresh reviewer). I read the whole change, `git diff 8dcbd81389 f214cdf0f5` (api, contracts, engine, web, tests). `git diff --stat f214cdf0f5..61d795dd31` touches only three records files (the PR body, `review.md`, the journey report): the code at the head is f214cdf0f5's. Not a risky PR (§5): no money, permissions, schema, migration, CI or merge rules.

## What I ran (own isolated copy `rev6_pl19` on :4437, runtime range; live AI off, `STUDIO_AI_LIVE` unset, US$0; copy stopped)
* `tests/check_pl19_numbers_browser.cjs 4437`: **14/14**. The six give 7, 0, 0, 1, 0, 0; 18 next-step links followed.
* `tests/check_setup_checklist.ts 4437 xr_studio_rev6_pl19`: **87/87**.
* `check_uxa2_to_review_browser.cjs` **56/56**, `check_qa119_next_step_browser.cjs` **29 passed, 0 failed**, `check_uxa1_counts_browser.cjs` **47/47**, `check_x1_overview_strip_browser.cjs` **29/29**, `check_x1_tabs_focus_browser.cjs` **47/47**. The two X1 checks timed out when run after other checks on the same copy (they expect the default sample); on a fresh copy, run first, both pass. A test-order matter, not this PR.
* `graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0; G3 415 and G6 23 are workspace-wide).
* My own walk (script in my scratchpad), Visitor visa on the six, as the configuration author (user-A), approver (user-B) and expert (user-C).

## Done-when, checked
1. **One count everywhere.** The definition is one: `counts.blocking` = draft errors other than a missing field map + a missing form or document line (`engine/setup-checklist.ts:163`). The tab badge (`combination.tsx:89`), step 5 (`summaryOf`), the Overview tile (`overview.tsx`), and Review's card and list (`review.tsx`) read it. To review's row is `blockers.n` = the same two lists (`api/src/programs.ts:300`). Live, all read 7 on Visitor visa: tab "Review and release 7 to fix", step 5 "Not released yet · 7 problems block release", card "7 draft changes; 7 problems block release · 7 forms to map", list "6 other problems block release · 7 forms to map · 1 warning" plus one "No document line" box, To review "7 problems to fix before release". Proved by `check_pl19_numbers_browser.cjs` rule 1 (six combinations). The engine-to-list parity on every started sample is in `check_setup_checklist.ts`. To review's number = the badge is proved by `check_uxa2_to_review_browser.cjs:86` (see Nit 1).
2. **No next step names a page or control that does not exist.** `doable()` drops `NO_CONTROL_YET` (the checklist page) from the next step and from the strip's current step. The strip prints those items as words with no link. Rule 2 of the browser check, plus five engine checks (the mutation in the PR body fails 5).

## The tech lead's three answers, checked against the code
1. "Nothing to release yet" is not counted. `emptyProblem` is never added to `releaseHolds` or `blockers`. Review shows it in its own box (`data-nothing-to-release`), and the card reads "nothing to release yet". Submit still refuses it (`contentProblems` in `studio.problems`). Matches.
2. "Confirm who can apply" is the author's step: `actsOn` returns `author` whatever the tier, and `NO_SCREEN_YET` still keeps it off To review. Live: the author gets the button, which opens Forms on `people:card` (keyboard Tab and Enter). The approver and the expert read "Waiting for the configuration author: Confirm who can apply". The approver saving the people list by API gets 403. Matches.
3. The follow-ups are later rows. No code in this PR starts them. Matches.

## Findings
1. **Nit: Done-when 1 leans on a test the PR does not name.** Bug class: proof not named. The PR's Done-when lists five places, but the row's Done-when also names To review's row. That row's number is proved only by the older `tests/check_uxa2_to_review_browser.cjs:86` ("the row's number is the Review and release tab's to fix", Visitor visa). `blockers.n` (`api/src/programs.ts:300`) and `counts.blocking` (`engine/setup-checklist.ts:163`) are built twice from the same lists. Fix: name that check under Done-when 1 in the PR body, or read `checklist.counts.blocking` in `programs.ts:300` so there is one sum.
* Earlier Nits stand; I refer to them and do not raise them again: fresh-1fcde81 Nit 1 ("no problem blocks release · N forms to map") and fresh-f214cdf Nit 1 (the box's Find forms does not focus the Find control). The PR records both as follow-ups (answer 3).

## Scorecard (screen-review)
D1 requirement fit Met (one count in six places, tested) · D2 data integrity Met (87/87 API parity) · D5 stability Met (no page or console error) · D8 orientation Met · D9 flow Met (header to Forms `people:card`) · D10 words Met (To review's "to fix before release" is an agreed later row) · D11 feedback Met (rule removal refreshes without reload, tested) · D12 visual Met · D13 accessibility Met (axe clean on Review at 1440/1024/400 px and on the empty draft; keyboard reaches the next step) · D14 team look Met · D15 speed Met (summary 21 ms) · D16 testability Met (the mutations in the PR body fail the checks) · D19 closure Met · D3, D4, D6, D7, D18 N/A · D17, D20 simulated only.
BIC-01 to BIC-20 (EXPERIENCE §6): N/A. This is a Studio content screen, not a case-side one.

## Questions (left-out work, P-582)
* The expert's own "Confirm who can apply" screen (P-176 Q1) still needs its own row (answer 2 keeps it open).

## Could not check
* Scripted headless Chromium only; no real screen reader, 200 % zoom or intended-user walk (D17/D20 stay with the founder).
* I did not run mutations myself (no code edits allowed); I rely on the PR body's mutation list plus my reading of the tests.
* `studio.problems` (the Review list) and the summary's rows build draft problems in two places. They agree on every sample (tested), but I did not build an edge case such as a Live, unchanged pathway whose answer-key gate fails.
* Not re-run: `check_b83_undo_withdraw.ts`, `check_screen01_browser.cjs`, `check_f8*`, the full `run-suites.sh --changed`.

## Earlier rounds
* Round 1, 67f96a4f69: reviewer Changes (I1-I3), breaker Changes (M1-M3, m1); all fixed in 7518d273ac and 054cfaabf2.
* Round 2, 054cfaabf2: Block (Live read "Nothing to do"); fixed in 1fcde81ee2.
* Fresh 1fcde81ee2: Approve. Fresh 644331f3b0: Request changes (empty draft I1), fixed in f214cdf0f5. Fresh f214cdf0f5: Approve, 9.5/10.
* This fresh review, whole head 61d795dd31 (code = f214cdf0f5): Approve, 0 Important.

Reviewer: Approve 61d795dd31339e01c2a7c216e1f317af775f204d
