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
