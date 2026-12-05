# Review: PF-121 part 2 (R1.121 firm capability switches, screens), round 1

3 Important, 3 Nit, 1 Pre-existing

* Reviewed: `git diff origin/main...6cf528953` (base 0d7984712), branch claude/screens-pf121-advanced, head 6cf528953b702c48beae2431b0e69777dbd9de74. Independent reviewer; did not build it. No concept.md for PF-121: the row (task-spec PF-121, part 2) is the concept.
* Risky PR (REVIEW.md §5, permissions): it adds a server read route behind a permission key and the case scope. Every Important is fixed, or resolved with a one-line reason, before Approve.
* Journey score (reviewer role, the one score for this check): **9 / 10, pass**. Report: `screens/pf-121/journey-test-reviewer-2026-12-04.md`.

## What was run
* `tests/check_pf121_switches_browser.ts 4652 xr_studio_pf121b`: **23/23, exit 0**, twice (re-run safe, not flaky).
* My own Playwright walk at 1024 px, 640 css px at 2x (200 % zoom) and 1440, as the Owner (user-R) and a Case Officer (user-O), with console errors recorded. axe on the **whole page** at 1024 (list, filter, case page, Advanced as Owner and as Officer): 0 violations. No console error or warning. Nothing scrolls sideways at 200 %. The list and its filter showed in 414 ms.
* API probe of `GET /api/runtime/cases/:id/at-risk`: Owner, Officer and Case Manager of the firm 200; the other Sample firm's Owner (sample-solo) **404**; `not-a-uuid` 404; no session 401.
* Double click on the Escalation switch: one change, one audit line (`audit_event` from true to false), then my single click put it back (one more line).
* `node product/tools/graph.mjs` exit 0; `--check` exit 0 (see P1).

## Findings
1. **Important: the At-risk filter with a search hides matching cases** (bug class: filter drops matches). `web/src/runtime/cases.tsx:164` filters the at-risk rows by **case number only**, but the search box's own hint (`SEARCH_HELP`, :119) promises "a person's name, your own reference or an IRCC application number". Walk: filter on, type the at-risk case's client name "Sample Client PF121R-mx8h2wio" and you get "No at-risk case matches …" (:205). Under All cases the same search finds 1 row. That is a wrong empty answer on the screen. Fix: when `q` is set, match the at-risk rows on the same rule the server search uses. Either keep the rows whose `caseId` is in the server's result for `q` (with every page of that result, not only the first), or let `/runtime/at-risk` take `q`. Add a pass/fail line that searches a client's name under the filter.
2. **Important: "axe-core clean at 1024 and 1440" is not proved** (bug class: test proves less than claimed). Every `axe()` call in `tests/check_pf121_switches_browser.ts` (:120, :124, :132, :149, :154) runs at the 1440 viewport, because `tab()` (:84) opens at 1440 and `fits()` (:96) ends back at 1440. Also, the case-page scan includes only `[data-gov-steps]` (:132), so the header mark it names ("the case page's header mark") is never scanned. My whole-page runs at 1024 were clean, so only the test needs fixing: run axe inside `fits()` at each width, and include `main` (or `h1`) on the case page.
3. **Important: the new read route's scope is untested** (bug class: untested auth boundary). `GET /api/runtime/cases/:id/at-risk` (`api/src/features/case-at-risk.ts:82-91`, controller :115) claims "another firm's or an unseen case: the one 404" in the PR's Plan (4) and in both module rows, but no test calls it with another firm's session. Removing `caseScopeWhere` from `ofCase` would fail nothing. It behaves correctly today (my probe above). Fix: a pass line (firm A Owner gets 200 with the mark) and a fail line (sample-solo Owner gets 404 and no body data) in the browser check, or in `check_pf121_switches.ts`.
4. Nit: `web/src/modules/platform/routes.tsx:49-50`. The `// PF-31: one office's edit at its own address` comment was moved off its route onto the new Advanced line. Put it back on `/platform/offices/:id`.
5. Nit: `advanced-page.tsx:61` says "In Settings: Advanced." while the breadcrumb and menu say **My account › Advanced** (D8 orientation). Use the menu's words, or drop the phrase.
6. Nit: the PR body draft's Checks still says `SUITES_PLACEHOLDER`. Fill it in before opening.
* P1 **Pre-existing**: `product/tools/graph.mjs` misses this file's routes (bug class: route parser gap). `qa/graph.json` has no `GET /runtime/at-risk`, `GET /platform/firm-switches` or the new GET from `features/case-at-risk.ts`. It also lists `PUT /platform/firm-switches/:switchName` under G3 (untested, no page), although `advanced-page.tsx` and both PF-121 checks call it. So the graph cannot show this screen's API coverage. For a later tools row; not this PR's.

## Concept fit (row part 2)
Every element is present: two `role="switch"` controls, each with its plain line; read-only with "Only an Owner or Admin can change this."; no reason asked; a toast on change; the server's `canChange` decides. The case list has the "At risk" word plus icon, never colour alone, and an `All cases | At risk (n)` filter kept in the address. The case page has the header mark (it links to Government steps and moves focus there) and the step's line "Marked at risk on … : the due date of … passed." With the switch off: no filter, no row mark, an old `?filter=at-risk` address falls back to the whole list, and old marks stay on the case page (AG-16-37). The one gap is finding 1.

## D1–D20 (1–5)
D1 4 (all part-2 lines met; F1) · D2 4 (read-only route; one change per double click) · D3 5 (one `AtRiskMark` for list, header and step) · D4 N/A · D5 4 (stored value re-read after a refusal; `?filter` with switch off falls back) · D6 4 (audit line per change, PF-3) · D7 N/A (no AI) · D8 4 (breadcrumb; N5) · D9 5 (header mark goes to the step) · D10 4 (plain; "(Sample wording)" in part 1's Escalation line) · D11 5 (aria-checked, busy, toast, alert in place) · D12 5 (team tokens, Pill, screenshots) · D13 4 (keyboard and axe clean in my walk; F2 is the test) · D14 5 · D15 5 (414 ms; one list call, one call per case page, no per-row requests) · D16 3 (F2, F3) · D17 simulated only · D18 4 (mark dated, due date named) · D19 4 (switch to list to case to history; event not in Notes and timeline, Q2) · D20 simulated only.

## BIC scorecard (EXPERIENCE.md §6)
Applies only in part: no client questions, documents or filing here.
| Check | Score | Evidence |
|---|---|---|
| BIC-01–07, 09, 10, 12, 15–17 | N/A | no answers, documents, people moves, tasks, signing, filing or review on these screens |
| BIC-08 Case structure at a glance | Met | header mark next to the status (`r-case-1024.png`) |
| BIC-11 One primary action per panel | Met | Advanced has none (switches); the list keeps "Open a case" |
| BIC-13 Errors what and how, where | Met | refusal in `role="alert"` under the switch (`advanced-page.tsx`) |
| BIC-14 Help in place | Met | mark's title names the date; header link's label says where it goes |
| BIC-18 States drawn and teaching | Partly | the empty filter teaches ("marked at risk when one of its government due dates passes"), but F1 shows a false empty |
| BIC-19 Low load by layout | Met | 1024 and 1440 screenshots, one heading per panel |
| BIC-20 Accessible, keyboard-complete | Met | keyboard path in the check; whole-page axe clean at 1024 (my walk); F2 is about the test only |

## Questions (left-out work, P-582)
* Q1 (builder's Q1, the test's name): agree, keep the row's name.
* Q2 (builder's Q2): the at-risk event shows only as the step's line, not in Notes and timeline, and the read route sits outside the Touch list. Agree; the Lead adds the timeline row if the founder wants it.
* Q3 (builder's Q3): no `Completes: R1.121` until a J-row exists. Agree.
* Q4: with the switch off, the case **list** hides earlier marks, while the case page keeps them. That reads AG-16-37 ("stay in history") narrowly. The founder should confirm it is intended. Not a finding.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); LCP and CLS (the check does not use `acceptance/lib/browser.ts` JOURNEY_STRICT); the 5xx path on a switch change (read in code only).

Reviewer: Changes 6cf528953b702c48beae2431b0e69777dbd9de74
Verdict: Changes 6cf528953b702c48beae2431b0e69777dbd9de74

---

# Round 2 (diff only, REVIEW.md §6; P-277)

0 Important, 3 Nit, 0 Pre-existing

* Reviewed: `git diff 6cf528953b702c48beae2431b0e69777dbd9de74 6f07a2e544ec5012ebe4f8d9e44a78c42fa4a6cf` only (cases.tsx, milestones.tsx, advanced-page.tsx, routes.tsx, the browser check, the records). Nothing outside that diff is raised.
* Risky PR (§5, permissions): every round-1 Important is fixed (below), each with a pass/fail line.
* Journey score (reviewer role, the one score for this check), round 2: **9.5 / 10, pass** (correct data ½ → 1; plain words ½ stays only for part 1's Escalation line, which is outside this diff). Report: `journey-test-reviewer-2026-12-04.md`, "Round 2".

## What was run (on :4652, the builder's copy, never :4400)
* `tests/check_pf121_switches_browser.ts 4652 xr_studio_pf121b`: **35/35, exit 0** (axe now runs on `main` at 1024 and 1440 on every view; W5 and break M1 lines pass).
* My own Playwright walk (scratchpad script, Owner user-R) at 1024 and at 640 css px 2x (200 %):
  * Under the At-risk filter, search for a still-marked case by its own reference `PF121R-mx8hdejg`, by its number `C-2026-00028` and `c-2026-00028`, and by the client's name in mixed case: **1 row each** at both widths. A text that matches no case gives "No at-risk case matches …". Nothing scrolls sideways. About 1.5 s from typing to the answer, including the 300 ms debounce.
  * Switch off through the API, open `/cases?filter=at-risk`: the notice "The At-risk filter is switched off … All cases are shown." with "Show all cases"; axe on `main` 0 violations at 1024 and 200 %; no sideways scroll. "Show all cases" is reached by Tab (8 presses) and Enter drops `?filter`. Focus then falls to `<body>` (N8). Switch put back on (200).
* Code read: `/runtime/cases` accepts `take` ≤ 100 and `after` (contracts/runtime.ts:636-641), so the loop's pages are valid. `AT_RISK_KEY` starts `["pf","case-at-risk",caseId]`, so break M1's invalidation (milestones.tsx refresh) hits the header query. `filterOff` keys on the API's own `FEATURE_OFF` code.

## Round-1 Importants
1. **I1 (filter drops matches): fixed, root cause.** `cases.tsx:165-172` no longer has a second match rule. It keeps the at-risk rows whose id is in the server's own search result, all pages. W5 pass (client's name finds it) and W5 fail (the calm case's name finds none) would both fail under the old number-only rule. My walk above confirms the reference, number and name.
2. **I2 (test proves less than claimed): fixed.** `fits()` runs axe on `main` at each width (check :101). The case page is now scanned whole, the header mark included (6 axe lines, all pass).
3. **I3 (untested auth boundary): fixed.** W5 lines: firm A's Owner 200 with `atRisk`, one standing mark; sample-solo's Owner 404, and the body does not name the case. The builder reports the mutation (scope removed from `ofCase`) fails it. That fits: the fail line asserts the status.
* Round-1 Nits 4–6: 4 and 5 fixed (routes.tsx:49-50; advanced-page.tsx:61 "In My account: Advanced"). For 6, the PR body is filled at opening.
* Break M1 (cancel leaves the header mark): fixed, root cause (the refresh reads the marks again); the line "break M1" proves it. Break m5: fixed (notice). Break m2/m4: one rule, `markShown`; see Q5. Break m6: outside this diff, the builder lists it for the tech lead (Q6).

## New findings (in the diff only)
7. Nit: `web/src/runtime/cases.tsx:168`, a silent page cap (bug class: silent truncation). The search reads at most 50 pages of 100. Past 5,000 matches, an at-risk case on a later page is dropped without a word, and the screen can say "No at-risk case matches". That is far beyond Sample sizes. Fix: say so when the cap is hit, or (later) let `/runtime/at-risk` take `q`.
8. Nit: `web/src/runtime/cases.tsx:194`, focus lost when its button goes (bug class: focus lost on removal). "Show all cases" removes the notice that holds it, and focus falls to `<body>`, so a keyboard user starts again from the top. Fix: after `setOnly(false)`, move focus to the search box or the list's heading.
9. Nit: `web/src/runtime/milestones.tsx:32-34`, a comment saying more than the code (bug class: comment/code drift). The comment says "for a step still standing", but `markShown` checks only `marking` and the open case. Standing is checked by its callers (`atRisk`, `markOf`, not cancelled). Fix: drop that phrase or name where it is checked.

## Questions (left-out work, P-582)
* Q5 (from break m2/m4 and round-1 Q4): with the switch off, the page now hides the "At risk" pill (header and step) but keeps the step's "Marked at risk on …" line, the same as the list. This reads AG-16-37 ("stay in history") as the history line only. It is consistent and tested (W3 line). The founder may prefer the pill kept on the page. That is for the tech lead or founder, not a finding.
* Q6: break m6 (part 1's PUT race, two from-false-to-false audit lines) is outside this diff. The tech lead adds the follow-up row.

Reviewer: Approve 6f07a2e544ec5012ebe4f8d9e44a78c42fa4a6cf
Verdict: Approve 6f07a2e544ec5012ebe4f8d9e44a78c42fa4a6cf
