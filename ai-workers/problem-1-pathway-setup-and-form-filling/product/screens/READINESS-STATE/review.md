# Review: R1.82 READINESS-STATE (readiness as a state, never a percentage), PR #7787

Reviewed head `7b8ca53f0525334ba93369dba36686ecd6c83182` against origin/main `05a5c7bc1`, round 1 (full review).
Reviewer: a fresh Opus context that did not build this. Rules: root `REVIEW.md` (wins on severity and rounds), skill screen-review, skill journey-test.
Concept: no `concept.md` for this row; the brief (`night/briefs/2026-12-18-15.md` on the lead branch) is the concept.
The rules: founder's decision P-1095 (2) and the team's rule AG07-D51 ("Readiness is a state, never a percentage: Not ready, Attention or Ready, with what is blocking it").
Not a risky PR: no money, permissions, schema, migration, CI or merge rules.

**2 Important, 1 Nit, 0 Pre-existing**

Verdict: **Ship after fixes** (Changes). Journey score: **8.5 / 10** (passes the journey bar; Finding 1 still blocks Approve) (`journey-test-reviewer-2026-12-18.md`).

## What I ran (isolated copies on :4499 and :4498, never :4400; live AI off, US$0)
* `tests/check_r182_readiness_state_browser.ts`: 19/19 passed. `check_c710_figure.ts`: 37/37. `check_c76_ready_browser.ts`: 53/53. `acceptance/C7.10-screen.test.ts`: 8/8.
* `check_film_scene10.ts` (golden copy, `PLATFORM_IDENTITY=local`): S1 to S5 PASS. S3a (Attention) and S3b (a "%" put back) fail loudly with a worded line.
* `graph.mjs --check`: G1, G2, G4 and G5 are 0.
* My own probe (Finding 1): a Visitor visa case with its forms validated and signed, and the other CRITICAL lines passed, so that only the representative's review (CRITICAL) holds it.
* axe WCAG 2.2 A/AA on `#overview` and `[data-figure]` at 1440 and 390 px: 0 violations. No sideways scroll.
* Keyboard: Tab reaches "How this is worked out" and Enter opens it.
* "%" search: nothing a person sees in the readiness places. `FigureRow` and `CaseReadinessPill` are used only in `readiness.tsx:182` and `case-overview.tsx:41`; no other screen renders `figures[]` or `case_figure`. `tools/demo-smoke.mjs` is untouched and reads no percentage.

## Findings
1. **Important: what the screen calls "Blocking" is wrong (bug class: wrong data shown; the test proves nothing about it).**
   * Where: `web/src/runtime/readiness-figure.tsx:30-36` (`blockingOf`), and the rule text at `engine/runtime/readiness-figure.ts:41` ("an item not done is what is blocking").
   * The cause: for Not ready, `blockingOf` names the first two items not done, in the item order (forms, documents, facts, review, checks). It does not name the items that make the filing Not ready.
   * Probe case `14821292…`: no blocks; the only CRITICAL line is `representative_review`; the forms carry only plain `hand_write` warnings.
     * The chip and the row read "Not ready · Blocking: IMM 5476 for Sample Client Q; IMM 5257 for Sample Client Q and 4 more".
     * The one real blocker, the representative's review, is hidden in "and 4 more".
     * The two forms named are not blocking under the state rules (only a block or CRITICAL line makes a filing Not ready).
   * This is the common "waits for the representative" state. AG07-D51 asks for "what is blocking it", so the screen states something false on the element this PR adds.
   * Film 1 is not affected: on the golden copy IMM 5257 has a real block (the validated copy), so scene 10's words are true.
   * Builder's Question 1 recommends keeping this as built. I do not accept it: the fix needs no contract break.
   * Fix:
     * In `readinessFigure`, mark each item that a block, a CRITICAL warning or a CRITICAL finding lands on. Use an additive `blocking: boolean` on `FigureItem`; adding a field keeps every existing field.
     * For Not ready, `blockingOf` names those items, then counts the rest ("and 3 more to do").
     * Reword the rule sentence to match.
     * Add a planted step to `check_r182…`: Not ready held only by the review must read "Blocking: The representative's review". Today S2 (line 73) checks only that the first not-done item is named, so it passes on the wrong output.
2. **Important: the 1440 px pictures do not show what the PR body says (bug class: a claim the evidence does not prove).**
   * The pictures: `screens/READINESS-STATE/design/built/scene10-before-1440.png` and `scene10-after-readiness-1440.png`.
   * The PR body says they show "Not ready · Readiness 77% · 7 of 9 done" and "Not ready · Blocking: …". Both show the Forms list (IMM 5257, 5257 SCH1, 5475, 5476 copies), with no readiness row in view.
   * "Before and after pictures of scene 10 are on the PR" is a Done-when line.
   * The 390 px pictures are right: the after-readiness picture shows "Not ready · Blocking: IMM 5257 for Kiran Raman; The representative's review · 7 of 9 done", and the after-overview picture shows the chip.
   * Fix: retake both 1440 pictures with `[data-figure]` centred in the window, as `readinessFrame` does. For "before", use main's screens. My own 1440 frame of the row (taken after S5) shows the change is fine; only the evidence is wrong.
3. **Nit: the Overview check can pass with nothing to check (bug class: vacuous assertion).**
   * Where: `tests/check_r182_readiness_state_browser.ts:68-71`. The test checks `chip.length > 0` and `ready.length > 0` but not `overview.length > 0`, so a missing Overview card passes S1.
   * Fix: add `overview.length > 0`.

## Questions (left-out work, for the tech lead's X-row)
* `api/src/demo-golden-check.ts:115` still treats `score_filing` as a filing "the case header names". The chip now names only `state_filing`. This is harmless while the golden copy has one open filing; the words and logic should follow R1.82 in a later row.

## D1 to D20 (this row's scope only)
| D | Score | Evidence |
|---|---|---|
| D1 Requirement fit | Partly | No "%" anywhere (19/19, my search). The reason is wrong in a common state (Finding 1). |
| D2 Data integrity | Met | No writes. The API fields (`score` and the rest) are kept; S3 of the new test checks this. |
| D4 Rule integrity | Partly | The state rules are unchanged (`check_c710` 37/37). "Blocking" misstates the rule (Finding 1). |
| D5 Stability and recovery | Met | The loading, error and Retry states of the Readiness card are kept (`case-overview.tsx:34-36`). |
| D8 Orientation | Met | The chip names the filing with the lowest state. |
| D9 Flow of information | Partly | It names what to do, but can point at the wrong item (Finding 1). |
| D10 Language and guidance | Met | Plain state words; the rule explains the states; "n of m done" kept. |
| D11 Feedback and state | Met | The state tone and words follow the server; Ready reads "Nothing stands before Ready to file". |
| D12 Visual quality | Met | The ring is gone and the chip wraps cleanly at 390 px (picture `scene10-after-overview-390.png`). |
| D13 Accessibility and responsive | Met | axe 0 at 1440 and 390 px; no "%" in aria-label or title; no sideways scroll; keyboard opens the fold. |
| D14 Looks like the team's product | Met | The same Pill component and tones. |
| D15 Speed | Met | No new request; the same /prepare query. |
| D16 Testability | Partly | It fails on main (by the code: the ring and the row's "%"). The reason check is too weak (Findings 1 and 3). |
| D18 Information provenance | Met | Every state and item comes from the server; nothing is worked out on the page. |
| D19 End-to-end capability closure | Met | Scene 10 passes on the golden copy. |
| D17, D20 | Simulated only | No intended user walked it. |
| D3, D6, D7 | N/A | No fields, no content governance, no AI. |

## BIC scorecard (EXPERIENCE.md §6)
Only a display change to one element, so most checks are N/A.
* BIC-18 (each card draws its loading, empty and error states): Met; the card's states are kept.
* BIC-19 (Not ready is amber, never the error red): Met; the tone is unchanged.
* The checks on reading the state and what blocks it: Partly, because of Finding 1.
* Every other check: N/A, since forms, upload, AI and the client are untouched.

## Could not check
A real screen reader (only aria-label, title and sr-only text were read). 200 % zoom at 1024 px (390 px covers the narrow layout). An intended user's unaided walk (D17 and D20 stay with the founder). CI on GitHub.

Reviewer: Changes 7b8ca53f0525334ba93369dba36686ecd6c83182

## Round 2 (diff only, P-277): `7b8ca53f..57f75e4c`
Reviewed head `57f75e4c1652275a2cb2e4c97fe64e160dd5f3e2`; read only `git diff 7b8ca53f0525334ba93369dba36686ecd6c83182 57f75e4c1652275a2cb2e4c97fe64e160dd5f3e2`. The PR body's answers were checked against the code and my own runs, not taken as proof.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round).

### What I ran (isolated :4496 `rev182b`, never :4400; live AI off, US$0)
* `check_c710_figure.ts`: 42/42. `check_r182_readiness_state_browser.ts`: 24/24 (the new review-only step at 1440 and 390 px included).
* Restarted with `PLATFORM_IDENTITY=local`: `check_ir6_case_overview_browser.ts` 46/46, `check_pl22_k5_case_home_browser.ts` 26/26 (first screen at 1440 px within 120 words), `acceptance/C7.10-screen.test.ts` 8/8.
* Mutation (engine): marking every open line's items `blocking`, not only the state's lines, makes c710 fail 3 lines (the review-only case, the Attention case and the new property). Reverted; tree clean.
* Not rerun: `check_film_scene10.ts` (my run was cut off when the session restarted). The diff leaves its `READINESS` pattern unchanged and only swaps one sample string in S1 for the new chip words; the after pictures show scene 10's row.

### Round-1 findings
1. **I1 ("Blocking" named items not blocking): fixed, root cause.**
   * `engine/runtime/readiness-figure.ts:104-107`: one `critical` predicate is used for both `it.blocking` and `state`, and blocks always count. So the `blocking` flag uses the same test as the state. The items come from the same `targets(l)` that sets `done`.
   * The new property (`check_c710_figure.ts:150`) holds over random filings: Not ready exactly when some item is blocking, and every blocking item is not done. So the "A block is open" fallback cannot be reached on server data.
   * `web/src/runtime/readiness-figure.tsx:32-39`: for Not ready, `blockingOf` names only the `blocking` items. Attention and Ready are unchanged.
   * The rule text (`FIGURE_RULE`) now says what blocking means, and BR-7 checks the new sentence.
   * No existing API field changed. `FigureItem` gains `blocking` and nothing else changes. `score`, `done`, `countable` and `passed` stay (r182 S3). `openapi.json` and `contracts/` have no figure schema to update. The web type marks the field optional.
   * The tests fail on the old behaviour:
     * c710: my engine mutation fails 3 lines.
     * r182 review-only step: with the old `blockingOf` the row reads "Blocking: IMM 5476 …; IMM 5257 … and N more". That fails `row.includes("Blocking: The representative's review")` and the not-followed-by-";"/"and" check (`check_r182…:78`).
     * The `plant … held only by the review` line also checks the server's `blocking` flags directly.
2. **I2 (1440 px pictures without the row): fixed.**
   * `scene10-before-readiness-1440.png` shows main's "Not ready 77% 7 of 9 done".
   * `scene10-after-readiness-1440.png` shows "Not ready Blocking: IMM 5257 for Kiran Raman; The representative's review 7 of 9 done". Both have the row in view.
   * The new before-overview pictures and the after-overview pictures (1440 and 390) show the card without the ring.
3. **Nit (Overview check could pass empty): fixed.** `check_r182…:74` now also needs `overview.length > 0`.

### The change between rounds (the chip without "Readiness:" and "·")
* `readiness-figure.tsx:85-86`: the chip reads "<state> (<filing>)", with the reason on its own line. It sits only inside the Overview card headed "Readiness" (`data-case-figure` is in that one place: IR-6 BR-2). So the state is still labelled.
* Every test that read "Readiness: …" from the chip was updated: `C7.10-screen.test.ts:47,88`, `check_r182…:79` and the S1 sample in `check_film_scene10.ts:38`. A search finds no other reader of the old words.
* PL-22-K5 is within budget (26/26).

### D1 to D20, after round 2
* D1, D4, D9 and D16 go from Partly to Met: the screen names the items that block, and the tests prove it.
* BIC on "what blocks it": Met.
* Everything else is as in round 1.

Journey score: **10 / 10** (round 2 section of `journey-test-reviewer-2026-12-18.md`).

Verdict: **Approve.** No Important is open. This is not a risky PR (no money, permissions, schema, migration, CI or merge rules).

Reviewer: Approve 57f75e4c1652275a2cb2e4c97fe64e160dd5f3e2
