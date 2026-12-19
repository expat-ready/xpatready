# CL-L (bug cluster L, R1.80) review, round 1

Branch `claude/bug-cluster-l-display-name`, head 455a655b30fa2c4c0c7d11f68171fb9bf09b8450, against origin/main ec1e19bec36a. The reviewer did not build this change.
Bugs: QA-412 (a co-filed sponsor's filing named "A person" or "this") and QA-1114 (the simulated persona "Client A" named instead of the case's client), from `product/qa/BUGS.md`.

**1 Important, 3 Nit, 2 Pre-existing**

**Verdict: Ship after fixes.** The code change in `forms.tsx` and `submission.tsx` is correct and its check passes. The PR body's patch note for the case page would add a new bug if someone applied it as written (I1).
This is a fix PR. For the two pages it touches, it fixes the root cause: one helper now names a person, with no fallback local to each page. QA-1114 stays Open until the case page is changed.

## What I ran (isolated copy rvcll on :4486, configured checkpoint, live AI off, US$0; copy stopped and dropped after)
* `tests/check_cluster_l_display_name.ts 4486`: **33 passed, 0 failed**, exit 0. This repeats the builder's runs on a third, independent copy.
* My own probe at 1440 and 1024 px. `part()`, the check's lookup for a page part, resolves to the `<section>` itself: `aria-labelledby=forms-h` (13,648 chars) and `submission-h` (2,187 chars). It does not resolve to a header wrapper, so the text checks and the axe accessibility scan are scoped correctly. Submission to IRCC really shows the names: "Opens once every filing is Ready to file: Priya Raman (Not started), Arjun Nair …". That makes the check's "never Client A / A person" line non-vacuous. No sideways scroll at 1024. Using the keyboard only, Tab reaches "Add a form to Priya Raman's filing", Enter opens a panel with the same title, and Escape puts focus back on the button.
* `graph.mjs --check`: exit 0 (G1, G2, G4 and G5 all 0).
* Name precedence: `filingDisplayName` (`web/src/lib/display-name.ts:189-193`) follows main's `filingWho` (`runtime/minor-batch-b.ts:52-55`) in the same order: owner among applicants, then the applying person, then the first applicant, then the owner's label. Both read the same keys. The only difference is with blank or whitespace labels. Main returned `""`, because `??` does not skip an empty string, so a button could read "Add a form to 's filing". The new helper skips to the next name and trims. That is an improvement and not a behaviour change for any named filing.
* Capital letter at the start of a sentence: every place in `forms.tsx` or `submission.tsx` where the name starts a sentence or a legend uses `WhoOf` (the name passed through `atStart`): `submission.tsx:183` (toast), `:232` (each list item; the second name in that item is mid-sentence and stays `whoOf`), `:252` (legend) and `:289` (dialog description). The other uses are mid-sentence: `:120` after a colon, `:196` "for X's filing", and `add-form.tsx:37,65` "Add a form to X's filing". No use left reads "the unnamed person" at the start of a sentence.

## Findings
1. **Important: the case-page patch note would add a lower-case "the unnamed person" at the start of a sentence and a title, and it is incomplete.** Bug class: null sentinel lost. File: `product/qa/reviews/claude-bug-cluster-l-display-name.pr-body.md`, section "Waits for the case page", bullets 1-3.
   - Today `runtime/cases.tsx:551` gives `clientName = … ?? null`, and both readers rely on that `null`. `caseTitle` (`runtime/case-overview-rules.ts:12`, `i.client?.trim() || "Client not named yet"`) shows "Client not named yet" and `nextStepOf` (`:76`, `i.client ?? "The client"`) shows "The client".
   - `clientDisplayName` never returns null; with no name it returns `NO_NAME`. Applied as written, the patch changes a case with no name in two places. The page title (h1) would read "the unnamed person · <program>". The next step would read "the unnamed person answers on their phone…".
   - The card lines at `cases.tsx:613-618` change from `{client.name}` to `{clientName}`. They start sentences too, but the note does not wrap them in `atStart`.
   - The note also leaves out the Details client line, `cases.tsx:582`. It has its own fallback chain, `clientOf(c.people)?.label ?? client?.name ?? "not named yet"`, which is the per-page fallback this cluster removes. `:583` ("<persona>'s cases") is not mentioned either.
   - Fix (a text edit of the PR body): keep the null for the title and the next step, for example `const named = clientDisplayName(c, client?.name); const clientName = named === NO_NAME ? null : named;`. Use `atStart(…)` for the card sentences. Add `:582` to the list, and add `:583` to the existing persona question.
   - Why Important: "the PR body lists what waits for the case page" is a Done-when line. The lane that owns `cases.tsx` will apply this list as written.
2. **Nit: two "main" lines cannot fail.** Bug class: test proves nothing. File: `tests/check_cluster_l_display_name.ts:41-42` and `:50-52`. Each line builds a local copy of main's expression and asserts its own output, so it always prints PASS, yet its label says "fails the FIX test". The real fail-on-main evidence is the import and the two WIRED lines (the regex checks that the pages call the helper). Fix: relabel both lines as "documents main's expression", or drop them.
3. **Nit: the capital-letter wiring is not tested.** Bug class: wiring unguarded. If `submission.tsx:252` (or `:183`, `:232`, `:289`) went back to `whoOf`, every check would still pass. Fix: add one WIRED line, for example `/\{WhoOf\(f\)\}’s filing<\/legend>/`.
4. **Nit: the `part()` selector is broader than it needs to be.** Bug class: fragile selector. File: `tests/check_cluster_l_display_name.ts:70`. `div` plus `.last()` lands on the section today (I checked), but it depends on there being no `div` between the `<header>` and the `<h2>`. Fix: `section[aria-labelledby=forms-h]` and `section[aria-labelledby=submission-h]`.
5. **Pre-existing: the case page logs 403 console errors for the case officer.** Bug class: console noise. Every load of the case page as `user-O` logs two 403s on `GET /api/demo/status`. A JOURNEY_STRICT run would fail on them. This diff does not cause them, and they belong to a later row.
6. **Pre-existing: other name lines on the submission page still read the raw label.** Bug class: bypassed helper. `submission.tsx:142,148,155` use `f.label` and `:268` uses `${p.label}’s UCI`. A blank label would read "’s UCI". They are outside this PR's "name lines only" scope and belong to a later row.

## D1-D20 (only what this change touches)
| D | Score | Evidence |
|---|---|---|
| D1 Requirement fit | Partly | QA-412 is met. The QA-1114 parts for forms and submission are met. The case page waits for UI-9 by design, and its patch note is wrong (I1). |
| D2 Data integrity, D3 Reuse, D4 Rule integrity, D6 Freshness, D7 AI trust | N/A | No data, rule or AI change. |
| D5 Stability and recovery | Met | Reload and Escape from the panel work; no page error. |
| D8 Orientation, D9 Flow | Met | Unchanged; the next step reads as before. |
| D10 Language and guidance | Met | Sample names only; "this's" and "A person" are gone from both pages. |
| D11 Feedback and state | Met | Toasts and the missed-receipt list name the filing, with a capital letter at the start of a sentence. |
| D12 Visual quality, D14 Team look | Met | Words only, no layout change. |
| D13 Accessibility and responsive | Met | axe 0 on both parts at 1440 and 390 px; keyboard path checked; no sideways scroll at 1024. I did not check 200 % zoom (words only). |
| D15 Speed | Met | Case page settled in about 3.2 s under networkidle, the same as main. No new request. |
| D16 Testability | Partly | The check fails on main through the import and the WIRED lines. Nits 2 and 3 apply. |
| D17, D20 | Simulated only | No intended user walked it. |
| D18 Provenance, D19 End-to-end closure | N/A | Not touched. |

## BIC scorecard (EXPERIENCE.md §6; only rows this change touches)
BIC-08 (case structure, people by name): **Met.** Each filing is named by its person's Sample name, and the sponsor is named on its co-filed filing.
BIC-13 (errors say what and where): **Met.** The missed-receipt lines name the filing.
BIC-20 (accessible and keyboard-complete): **Met.** axe 0; keyboard path checked.
BIC-01 to 07, 09 to 12 and 14 to 19: N/A, because this change edits name text only.

## Journey score (reviewer's, the one score for this check)
**9/10, pass** (`journey-test-reviewer-2026-12-18.md` beside this file). The half points lost are for error recovery and for the trust and source line. The Record dialog's "no name" path cannot be reached on sample data.

## Questions (work left out, for the Lead's row)
* `filingWho` stays exported in `runtime/minor-batch-b.ts:52`, and only `check_minor_batch_b.ts` uses it now. That leaves a second naming helper with an "A person" fallback. Remove it once that check targets `filingDisplayName`.
* The QA-1114 case-page lines (client card, next step, Details line, hand-off button) wait for UI-9. On my copy the client card still reads "Client A answers on their phone, for everyone travelling."

## What I could not check
I could not open the Record dialog, the correction dialog or the receipt toast in the browser, because no sample filing is Ready to file. I read those in the code. I also did not test with a real screen reader or a walk by an intended user.

**Verdict: Block** until I1 (the PR body's patch note) is fixed. Nits 2-4 are optional.

Reviewer: Changes 455a655b30fa2c4c0c7d11f68171fb9bf09b8450

# Round 2 (diff only: `git diff 455a655b30..984037fee1`)

Head 984037fee173a69cf8c050d12163e8018096a8a8. Under root `REVIEW.md`, round 2 reads only the diff. Apart from this review and the round-1 journey report, the diff changes two files: the PR body (`product/qa/reviews/claude-bug-cluster-l-display-name.pr-body.md`) and the check (`studio/tests/check_cluster_l_display_name.ts`). No app code changed. The pages and the round-1 journey score are unchanged.

**0 Important, 0 Nit, 2 Pre-existing** (P5 and P6 from round 1, still open and unchanged, for a later row)

## Round-1 findings
1. **I1 (case-page patch note): fixed.** This was a root-cause fix to the note: the null sentinel is kept. I checked the new note against `runtime/cases.tsx:551-618` and `runtime/case-overview-rules.ts`.
   - `:551`: `named === NO_NAME ? null : named` gives back the `null` that `caseTitle` (`case-overview-rules.ts:12`, "Client not named yet") and `nextStepOf` (`:76`, "The client") need. `clientDisplayName` (`lib/display-name.ts:20-25`) handles COMPANY first, as main's line does, so a company case keeps its name.
   - `:558` `client: clientName` keeps the QA-1114 fix.
   - `:582` (the Details line) is added and now uses one chain (`clientName ?? "not named yet"`). It no longer has its own fallback.
   - `:613-618`: sentences that start with the name use `clientName ?? "The client"`, and the name inside a sentence uses `?? "the client"`. So no sentence starts with a lower-case "the unnamed person".
   - `:583` is left as is, with a reason that holds: it links to `/cases/clients/<persona>`, the simulated client's own list. It is added to the tech lead question.
   - The test line now also covers the Details line and the title for a case with no person.
2. **N2: fixed.** Both "main" lines are now labelled "evidence, always true". They no longer claim to fail on main.
3. **N3: fixed.** A new WIRED line covers the legend, the toast, the missed-receipt line, the dialog and the `WhoOf = … atStart(` definition. I ran its five regexes against `submission.tsx`: all match. With `{WhoOf(f)}` changed back to `{whoOf(f)}` in the legend, the legend regex fails, so the line guards the wiring.
4. **N4: fixed.** `part()` now uses `section[aria-labelledby=forms-h]` and `section[aria-labelledby=submission-h]`. Each selector matches exactly one element (`forms.tsx:44`, `submission.tsx:90`). These are the elements I found in round 1.
5. **P5, P6 (Pre-existing): not changed, as expected.** The `filingWho` removal is now a tech lead question in the body. That is the right place for it, and this PR does not need to do it.

## What I ran
I ran only static checks: the WIRED regexes, the mutation probe and the selector search. I did not start an app copy this round, because no page code changed. The builder's run (34/34, exit 0, twice, on a fresh isolated copy) is the run evidence. Round 1 had already shown that the section selectors resolve to these elements.

## Journey score
Still **9/10, pass**, from round 1 (`journey-test-reviewer-2026-12-18.md`). This diff changes no screen.

**Verdict: Approve.** No Important is open. This is not a risky PR under LR-133 (the risky-PR rule): it has no money, permission, schema or CI change.

Reviewer: Approve 984037fee173a69cf8c050d12163e8018096a8a8
