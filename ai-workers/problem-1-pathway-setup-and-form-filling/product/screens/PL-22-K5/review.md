# PL-22-K5 review, round 1: the case page becomes a case home

**Reviewed:** `claude/screens-k5-case-home` at 7fa10e08a87a74c4373832b00fdbe623ccec171c against origin/main 767d3bee7. The reviewer did not build this screen. I read root `REVIEW.md`, the screen-review and journey-test skills, the row, `concept.md`, the PL-22a audit and method, and the rubric. I ran my own isolated copy (`k5rev`, port 4472, golden load PASS) and walked the family case as the case officer (user-O) at 1440, 1024, 720 (200 % zoom), 375 and 320 px, by mouse and by keyboard. `check_pl22_k5_case_home_browser.ts 4472 xr_studio_k5rev` passed 21/21. The copy is stopped.

**Summary: 1 Important, 3 Nit, 2 Pre-existing.** Risky PR (REVIEW §5): no (layout and tests only; no schema, permissions, money or CI).

## Findings
1. **Important: the per-case Details state goes stale on in-app moves between cases** (bug class: stale component state, missing key). `web/src/runtime/cases.tsx:288` renders `<CaseDetails caseId={c.id}>` without `key`, and `case-overview.tsx:192` reads localStorage only in the `useState` initialiser. The `:id` route (`cases.tsx:90`) keeps `CasePage` mounted, and an already-cached case view draws without the loading branch, so the old case's open state carries over. Measured: case A stored open → in-app move to case B → browser Back to A: Details shows **closed**. With B open and A stored closed, Back to A shows **open**. This breaks the row's "its state kept per case". The test cannot see it because it uses only `page.goto` and `reload`. **Fix:** `key={c.id}` on `CaseDetails` (or a `useEffect` on `caseId`), plus a check in the K5 suite that moves between two cases in the app (pushState or a Link) and asserts each case's own state.
2. **Nit: the summary reads "Details· IDs, client, team, questions" with no space before the dot** (bug class: whitespace collapsed by flex). `case-overview.tsx:199` has a leading space inside the second span, and `inline-flex` on the summary (`:200`) trims it. Seen in every shot. Fix: put `ml-1` on that span, or `{" "}·`.
3. **Nit: the Overview line's questionnaire state words were removed, not moved, and the concept does not say so** (bug class: undisclosed removal). `cases.tsx` (old 401-404, `QUESTIONNAIRE_WORDS`, and the `data-overview-questionnaire` hook). The row says "nothing removed, only moved". The facts survive in two places: the Next step card (Confirm the answers / Prepare the forms) and Details ("0 to confirm"). The client card shows the same line for the `confirm` and `prepare` states. Fix: add one line to `concept.md` §Rules giving the reason, or show the state in the client card.
4. **Nit: `peopleLine` is now dead code** (bug class: unused export). `case-overview-rules.ts:21` has no caller left. Delete it, or keep it with a note.
5. **Pre-existing: sideways scroll of 15 px at 320 px** (bug class: reflow, WCAG 1.4.10). It comes from the case index links and the People and filings table, not from K5's elements. 375 px is clean. For D11 / UX-9.
6. **Pre-existing: off-scale type sizes on the page** (bug class: type scale, BIC-19). 11 px on 165 elements and 13 px on 631 (`measure-after-1440.json`). The new people cards follow IR-6's `text-[13px]` (`case-overview.tsx:127-128`). Owner: K2 / the token row.

## Questions for the tech lead (left out or in conflict; not findings)
* **Clicks:** the row's "closed by default" and "same clicks or fewer" cannot both hold. Case team, the client's cases link, the release pill, Choose employer case and the To-confirm tab links each take one more click the first time on a case. The builder states this openly in `concept.md` §Clicks.
* **Min-height (the design choice):** at 1440×900 the home area is 700 px, and about 330 px of empty space sits under the people cards with the index cut at the bottom edge. Without the min-height the first viewport holds **206** words (measured). So the ≤ 120 pass comes from that empty space. That literally meets the row's "holds only". I accept it as the row's intent, but it costs D1 (empty space that groups nothing; it grows with `svh` on taller screens). Lead to confirm.
* **V-numbers:** the row lists them among the IDs that fold into Details. They stay in People and filings, now below the first viewport. This meets the row's intent but not its text.
* **D3 cap:** on K5's own measures D3 is 8. Rubric §5 caps it at 6 while BIC-19 fails (finding 6), and the PL-22a method applies that cap (see S-C in `PL-22a/audit.md`). The Done-when "D3 ≥ 8" is therefore met only if the Lead rules that the type-scale cap belongs to K2.

## S-D re-score (rubric D1–D14, PL-22a method: measure first, then score; before = `PL-22a/audit.md` S-D before, checked against `shots/*before*`)
| Dim (w) | Before | After | Evidence (after) |
|---|---|---|---|
| D1 Polish (2) | 5 | 6 | One focal point, title + pill alone, uniform cards. Capped at 6 by BIC-19 (finding 6); ~330 px of empty space under the cards |
| D2 Next step (3) | 5 | **8** | 1 filled button in view ("Prepare the forms") in the Next step card; the header's release pill, client link and Case team no longer compete; found at a glance |
| D3 Cognitive load (3) | 3 | **6** (8 uncapped) | 111 words in view at 1440 (before 260), 71 at 375; no IDs or CICC number in view; counts labelled; Details closed. §5 BIC-19 cap |
| D4 Forms (3) | 5 | 5 | Carried (K7) |
| D5 Errors (2) | 6 | 6 | Carried; card error states unchanged |
| D6 Feedback (1.5) | 5 | 5 | Carried; finding 1 is a small stale-state fault |
| D7 Help (1.5) | 6 | 6 | Carried; the summary says what is inside |
| D8 Consistency (1.5) | 4 | 6 | Home uses one card style and the app's one fold-out (BK-2); 5 button heights remain below (K2) |
| D9 Navigation (2) | 6 | 6 | Crumbs unchanged (K1); index row at the first viewport's edge |
| D10 Accessibility (1.5) | 7 | 7 | axe 0/0 at 1440 (open and closed) and 375; Details by Tab/Enter/Space with a 3 px focus ring; carried round-2 focus findings |
| D11 Responsive (1) | 5 | 6 | 375: no sideways scroll, home stacks cleanly; 1024 and 200 %: clean; 320: 15 px (finding 5); chrome above the title unchanged (K1) |
| D12 Speed (1) | 4 | 4 | Carried; page settled in 2.9 s on my copy |
| D13 Empty/loading (1) | 6 | 6 | Carried; "No people on this case yet" empty state added |
| D14 Trust (2) | 6 | 6 | Carried; Sample band unchanged |
| **Weighted (÷26)** | **5.1** | **6.0** (6.3 with D3 uncapped) | |

D15–D20 (QUALITY): not scored. D17 and D20 are simulated only; no intended user walked it.

## BIC (EXPERIENCE §6), changed by this diff only; the rest are as IR-6's review found them
BIC-08 Partly (people cards give name and role; status and filings stay in People and filings) · BIC-11 Met (one filled button in view) · BIC-14 Met (unchanged) · BIC-18 Met (cards keep their skeletons; people empty state) · BIC-19 Not met (off-scale sizes, finding 6, pre-existing) · BIC-20 Met at 1024 and 200 % (keyboard: Details reachable and operable; no sideways scroll). Shots: `shots/S-D-after-1440.png`, `S-D-after-1024.png`, and my own walk.

## Done when
D2 ≥ 8: yes · D3 ≥ 8: see the Question on the cap · words ≤ 120 at 1440: 111 · axe serious/critical 0 at 1440 and 375: yes · no sideways scroll at 375: yes · a test that fails on a missing or mouse-only Details field: yes (`check_pl22_k5_case_home_browser.ts:60,77-78,84-87`). It does not cover in-app navigation (finding 1). Graph: no new route or API; GRAPH.md has no K5 entry to check.

## Not checked
A real screen reader; an intended user's unaided walk (D17/D20, the founder's); the mutation run itself (I read the guards instead); origin/main at 320 px (finding 5's cause is read from the overflowing elements).

Journey test: `journey-test-reviewer-2026-12-12.md`, **8/10, pass**.

**Verdict: Block** (one open Important, clear fix: finding 1). Approve after the fix and its test.
Reviewer: Changes 7fa10e08a87a74c4373832b00fdbe623ccec171c

## Round 2 (diff only: `git diff 7fa10e08a8..5c831837e2`; b0b0e4f195 is records only)
**0 Important, 0 Nit, 0 Pre-existing new.** I read only the diff and started no copy: the change is one `key`, one class and test lines, and the code shows enough to judge each one.
* **Finding 1 (Important): fixed, root cause.** `cases.tsx:461` adds `<CaseDetails key={c.id} caseId={c.id}>`, so a new case remounts the fold-out and its `useState` initialiser reads that case's own key. The K5 suite (`check_pl22_k5_case_home_browser.ts:97-109`) now moves inside the app with pushState/popstate and Back. Its third and fourth checks run with both cases already loaded, which is the exact path I reproduced in round 1, so they fail without the key.
* **Nit 2: fixed.** `case-overview.tsx:111` puts `whitespace-pre` on the hint, so the space survives inside the flex item. The hint can no longer wrap. From my round-1 375 shot the summary is about 250 px wide, which fits the 288 px column at 320 px, so it causes no new overflow.
* **Nit 3: resolved.** `concept.md` §Rules now names both removed word sets and where each state is still shown.
* **Nit 4: answered.** `peopleLine` is kept for its IR-6 unit lines, and `concept.md` says so. Accepted.
* **Pre-existing 5 and 6:** left to K1/K7 and K2, to be listed in the PR. Accepted.
* **Suite edits:** IR-6 now reads `textContent` on the closed Details body, and FO-98c opens Details first. Neither weakens an assertion: the values and hooks checked are unchanged.
* **Still with the tech lead:** the round-1 Questions (clicks, min-height, V-numbers, the D3 cap). The S-D scores stand as in round 1.

**Verdict: Approve.**
Reviewer: Approve 5c831837e2670cb72c07ea2bd79c13a0dfe91735

## Fresh reviewer (whole head 60be249e94)
**Reviewed:** the whole head `60be249e9464e2419c54f312fa7e74e5cbadab61` against origin/main 767d3bee7 (REVIEW §6), in a fresh context with no earlier round on this PR. I read the app diff (`case-overview.tsx`, `cases.tsx`), the K5 suite, the helper and all 26 edited suites. I also searched the suites the PR did not edit for the moved header items. I ran my own copy (`k5fresh`, port 4473, golden load PASS, now stopped): the K5 suite passed **26/26** (`JOURNEY_STRICT=1`), C9.5 ran **35/36**, and I walked the page at 1024 px. Journey: `journey-test-fresh-reviewer-2026-12-12.md`, **8/10, pass**. Risky PR (§5): no.

**Summary: 1 Important, 1 Nit, 0 Pre-existing new** (round 1's Pre-existing 5 and 6 stand; I do not repeat them).

**F1. Important: two live suites the PR did not update still read the moved items from the h1, so they fail** (bug class: stale suite after a move; "the case-page suites still pass" is not proved).
* `tests/check_c95_release_update_browser.ts:116` checks `/Release \d+/` in `p.locator("h1").innerText()`. The release pill has moved from the h1 to Details (`cases.tsx:461-462`). Run on my copy: `FAIL  C9.5 BR-1: the case header now reads the new release`, 35/36.
* `tests/runtime/check_runtime_r1c.cjs:89` waits for a visible level-1 heading named `R1C-<run>` (the reference, no longer in the h1, which now holds only the title from `caseTitle`) and a visible `[data-case-release]` (now hidden in closed Details). Run on my copy, it fails at this line. My visitor-visa setup was only partial, so the other R1c fails I saw are noise. This line fails on the code alone.
* Neither suite is quarantined (`run-suites.sh:145`). Both are in run-suites (R1 group `:446-451`; C9.5 by name). The PR's run list and "Not re-run" list name neither. `pr-suites` was skipped on this head, so CI has not caught them either.
* **Fix:** C9.5:116: open Details (`caseDetails.openCaseDetails(p)`) and read `[data-case-release]`. R1c:89: check the reference in `[data-case-own-reference]` after `openCaseDetails(o)`, keeping the release check. Then run both by their usage lines and list them with exit codes in the PR body.

**F2. Nit: the closed Details body has `hidden`, so find-in-page cannot open it** (bug class: hidden content not findable). `case-overview.tsx:113` sets `hidden={!open}` on the body inside the native `<details>`. Chrome opens a closed `<details>` when Ctrl+F matches text inside it, but not text inside an element marked `hidden`. Before this PR the case number was in view. Now an officer who searches the page for it finds nothing. **Fix:** drop `hidden={!open}`. The `<details>` already hides its content, and the `toggle` handler keeps the saved state in step. Not tested by hand; this is read from the code and the HTML rule.

**Checked and holding (no finding):**
* The app: the `key={c.id}` fix (`cases.tsx:461`), no new request or endpoint, every old header hook inside Details once, and the hand-off unchanged. `peopleLine` is kept on purpose. The `[data-overview-people]` checks that expect 0 in x1, qa77 and w1 are on `/c/:id/overview`, a different page.
* The 26 edited suites: none weakens an assertion. Selectors scoped to the h1 became page-wide (A24-2 "no reference" is now stricter). `textContent` reads the same values on closed Details. IR-6 now waits on notes without `.catch`, and asserts the people-card count `=== 4`. The `openCaseDetails` helper fails loudly if Details does not open.
* The K5 suite fails without each rule it names (round 1's reading, re-checked on this head).

**Questions for the tech lead:** round 1's four questions stand (clicks, min-height, V-numbers, the D3 cap). The S-D scores stand as in round 1.

**Verdict: Block** until F1 is fixed (clear fix, no change to the app needed).
Fresh reviewer: Changes 60be249e9464e2419c54f312fa7e74e5cbadab61

### Fresh reviewer, follow-up (diff only: `git diff 60be249e94..08faba91c8 -- …/prototype/studio`)
**0 Important, 0 Nit, 0 Pre-existing new.** I read only the diff (two test files, 4 lines each) and started no copy.
* **F1 (Important): fixed, root cause.** `check_c95_release_update_browser.ts:117-118` opens Details and reads `[data-case-release]`, still checking for `/Release \d+/` and that the notice is gone. `check_runtime_r1c.cjs:90-91` opens Details and checks the reference in `[data-case-own-reference]` and the release pill, both visible. No assertion is weakened: each line checks the same value where it now lives. The builder reports C9.5 36/36 exit 0. R1d 98/98 and R1a 100/100. R1c 142/143, its one FAIL the speed budget (`check_runtime_r1c.cjs:533`, case page first view 1133 ms at load 3.2 on 4 cores). That budget times the Agent view's heading, a part K5 does not touch, and the machine was close to the busy line. I do not raise it as a finding, but the quiet re-run's result belongs in the PR body before merge. The builder's sweep of h1 reads in tests/ and acceptance/ agrees with mine (only `acceptance/C7.10-screen.test.ts`, which takes screenshots).
* **F2 (Nit): not taken. Reason accepted, as a Nit does not block.** Without `hidden` the words-in-view measure would count the closed content. The PR names the trade (find-in-page does not open Details). For a later row: the measure could skip text inside a closed `<details>`, and then `hidden` could go.

**Verdict: Approve.**
Fresh reviewer: Approve 08faba91c8b8c81979c8a63601c8f201f7e45e09
* **Last diff-only check (`08faba91c8..9938854a91`):** product files only (this review and the PR body), no app or test code. The body records the tech lead's answers (Lead 16, comment 7654734812). It also states plainly that the R1c speed line still misses inside a full run (1046, 1048 and 1075 ms against 1 s), beside a same-data comparison in which the branch is not slower than origin/main (best 580 / median 701 ms against 640 / 733 ms). No budget is weakened. These figures are as the builder reports them; I did not re-measure. **Approve.** Fresh reviewer: Approve 9938854a912241071702fa5ef89b312a4ec7831f
* **Diff-only check (`e58ea5882c..646065fd3e`, the CI `parts (7)` fix):** three test files get one added `openCaseDetails` call before an existing wait on the "Client: <name>" line: `check_csk1s_clients_browser.ts` in 3 places, `check_fo8f3_offer_principal_browser.ts:175` and `journeys/j_72.ts:146`. Each also gains its import. No assertion, wait or timeout is changed or removed, so nothing is weakened. The rest of the diff is records (PR body, comments). It is the same class as F1 (a suite left reading the moved header) and is fixed the same way, at its root. The builder reports csk1s 33/33, fo8f3 19/19 and J-72 31/31 on fresh copies, exit 0; I did not re-run them. **Approve.** Fresh reviewer: Approve 646065fd3e5dcebdd459b457a7481f7989633ea5
* **Diff-only check (`fb6dd44f1e..9db57982bc`, merge queue `shard (6)`):** `tools/demo-smoke.mjs:129` is the one code line. It now finds the visible `[data-case-home]` that holds the h1 and whose text holds the story's reference, which since K5 sits in the folded Details; before, the reference had to be in the h1. `screen()` still waits for it to be visible (`demo-smoke.mjs:56`). The check still fails on a missing page, a page with no h1 or a different case, so it identifies the same thing and is not weakened. This is the same kind of problem as F1, fixed at its root. The rest of the diff is records. The builder reports M4 13/13, exit 0, on a fresh copy; I did not re-run it. **Approve.** Fresh reviewer: Approve 9db57982bcbc218b884c2c701f30c7252d510ca1
* **Diff-only check (`b5002e45b2..5342bb3dc2`, merge queue C6.5-24):** `acceptance/C6.5-screen.test.ts:49` waits up to 20 s for the first "Fill this from documents" button before the count. The `.catch` only ends the wait, so a button that never comes still leaves the count at 0, and `buttons > 0` fails as before. The assertion and the client's fail case (count 0) are untouched. The rest of the diff is records. This fixes a symptom (a count read before the Agent view had drawn), not a cause in K5, which does not touch the Agent view; the cause is load timing on CI. I did not re-run it; the 33/33 is the builder's. **Approve.** Fresh reviewer: Approve 5342bb3dc2fe3ff7443189e30d34bd0e34870566
