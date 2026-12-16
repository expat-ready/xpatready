## Explainer
What changed: the case page of the finished-story family case now shows its Overview in 0.8 s and finishes every call in 1.7 s (it was 1.4 s and 3.7 s on the same machine and check; 10.4 s on the founder's Mac in the audit). Two parts. (1) The root cause on the server: one case read did the same whole-case work again and again, so `/prepare`, `/forms` and `/release-update` each spent most of their time repeating it; it is now done once per read. (2) The page loads its Overview first and each section below it when it is opened (scrolled to, or named in the address), or once the Overview's own reads have answered, with a skeleton for each section until then.
Why: PL-1 (G1, "case page under 2 s"), the first production-look row by investor impact (BACKLOG "Third track"; design/production-look-research-2026-12-08.md §3).
What could break: (1) the shared render is kept per read (the answers array of one request) and reused only for the same release snapshot, people, rows, answer count and day, so a new read, an added answer or another day always works it out again; the unit check proves each coverage equals a fresh read's. (2) A section below the Overview now appears up to about 1 s after the Overview instead of with it; a journey that reads a lower panel still finds it (Playwright waits), and an address with `#section` loads everything at once as before.

## What and why
PL-1 (G1) only: how the case page loads and the server work under its reads. IR-6's Overview content is untouched (its cards, words and order are as merged); only when the sections below it load.

## Root cause (P-502), found with a CPU profile of the API (`node --cpu-prof`, 8 `/prepare` reads on the finished-story case)
1. **Shared work, N × M: `formCoverage` (engine/runtime/forms.ts) rendered the whole case (every form for every person, plus `knownOf`) to read one form × person.** `/prepare` asks it once per form × person (and readiness asked again for `unverifiedOf`), so a family case rendered the whole case dozens of times per read. Now `caseRender` works it out once per read and every form × person reads the same render. `/prepare`'s `unverifiedOf` uses the view's own per form × person coverage (`covOf`) instead of a second one.
2. **`factsOf` (engine/resolver.ts) split every key of the case's facts on every condition** (~170 ms of each `/prepare`): now a prefix read, same keys, same order, same result.
3. **`shapeOf` / `optionsOf` (engine/runtime/case.ts) scanned all ~2,800 map entries of the release for each field** of each question: now an index of entries by fact, made once per list of maps (made again when the list or its entry count changes).
4. **`isOathBox` (engine/form-steps.ts) worked the oath block out again for every box** of a copy (every field against every field): now a set per form field list.
5. **Three panels read `/prepare` again under an actor-suffixed key** (Forms' Online row, How each form is filed, Out of date): the actor already resets every query when it changes (`setActor` → `resetQueries`), so they now share the page's one Prepare read.

Timings (isolated copy on this cloud machine, 4 cores, load ≤ 1.4; the finished story's family case; each read alone, warm):

| read | before | after |
|---|---|---|
| `GET …/prepare` | 0.59-0.78 s | 0.27-0.29 s |
| `GET …/forms` | 0.72 s | 0.16 s |
| `GET …/release-update` | 0.83 s | 0.34 s |
| `GET …/questionnaire` (each mode) | 0.13-0.16 s | 0.10 s |

The page, `check_pl1_case_page_speed_browser.ts` (median of 3 loads after a warm-up, 1440 px, case officer):

| | before (main's app files, same copy) | after |
|---|---|---|
| Overview usable (readiness, next step and deadline cards out of loading) | 1.44 s (1.36, 1.60, 1.44) | **0.80 s** (0.80, 0.92, 0.78) |
| every call done | 3.66 s (3.62, 3.68, 3.66) | **1.72 s** (1.63, 1.72, 1.85) |
| `/prepare` reads | 2 | 1 |

## Plan
1. Profile `/prepare` and the slow reads; fix the shared work (above), one exact equivalent each, with a unit check against the old way.
2. `web/src/runtime/case-lazy.tsx`: `useOpenSections(settled, hash)` and `LazySection`. The case page passes the Overview's reads (the case, the client's questionnaire, Prepare, review rounds, stages); each section below (People and filings, Documents, Forms, Review, Submission, Steps, Notes, the Agent view) and the release notice and people's links wait until those answered (at the latest 1.5 s), or until the person scrolls it near the screen, or load at once when the address names a place on the page. Each keeps its wrapper, ids and index stop, and draws a skeleton (`role="status"`, "Loading <section>") until then.
3. A browser check with the budget line and the deterministic checks; the mutation run.

## Done when; stop after 3 tries on any one failing check
Done when: a browser check on the finished-story case shows the Overview usable at ≤ 1.0 s and all calls done at ≤ 2.0 s (isolated copy, median of 3 runs); a CI budget line fails a later change that slows it; mutation: removing the lazy load fails the check.
* Budget: `tests/check_pl1_case_page_speed_browser.ts` **PL1-S1** Overview ≤ 1.0 s and **PL1-S2** all calls ≤ 2.0 s, through `tests/speed_budget.cjs` (judged on a quiet machine and on the nightly run, P-184/P-215; a later change that slows the page fails there). PASS 0.80 s / 1.72 s.
* Judged on every machine: **PL1-D1** no section call starts before the Overview's reads answered (or 1.5 s); **PL1-D2** one `/prepare` read; **PL1-D3** a skeleton per section while the Overview reads, every section drawn after; **PL1-D4** `#forms` loads everything at once and lands there.
* Root cause: `tests/runtime/check_pl1_shared_render.ts` **PL1-R1** one render for a read's 4 form × person coverages (was 4); R2-R6 a new read, an added answer, another day, the firm-record variant render again; **PL1-R7** each coverage equals a fresh read's; **PL1-F1-F6** factsOf, shapeOf, optionsOf, isOathBox give the old answers, and an entry or box added later counts.

Mutation: case-lazy.tsx `useOpenSections` open from the start (sections load at once) -> PL1-D1 fail "no section below the Overview reads anything before the Overview's reads answered" fails (12 section calls at 443 ms, Overview reads done at 1139 ms) and PL1-S1 fails (Overview 1.12 s) (exit 1)
Mutation: forms.ts caseRender memo never reused -> PL1-R1 "one read's 4 form × person coverages render the case once" fails (4 renders) and R2-R5 fail (exit 1)
Mutation: main's app files (no fix at all) -> PL1-S1 (1.44 s), PL1-S2 (3.66 s), PL1-D1 and PL1-D2 (2 reads) fail (exit 1)

## Checks
* `tsx studio/tests/check_pl1_case_page_speed_browser.ts 4471` (isolated copy, finished story loaded by the check after a reset): 13 passed, 0 failed (exit 0).
* `tsx studio/tests/runtime/check_pl1_shared_render.ts`: 15/15 (exit 0). `check_case_engine.ts` 86/86, `check_bk23_phone_and_compared.ts` 28/28, `check_qa289_rep_phone.ts` 17/17 (exit 0 each).
* `run-suites.sh --only` 39 suites: the case page's browser suites and every suite of the files touched (IR-6, IR-2d, C6.9 page, C9.2 out of date, C11.6 channels, C6.13, QA-427, QA-417, CS-C1s, CS-NT1d, BK-4a/4b, A24-2, C7.6, C9.5, C6.5, C8.1, C8.3, M3-S4, QA-866, the form-fill suites, SH-3, AS-2d1/2d2, CS-W4, QA-165, PL-1): 37 PASS, 2 FAIL, both not from this change:
  * `check_ir6_case_overview_browser.ts` 44/46: BR-3 and BR-4 read "due today" where they expect "overdue". The check records the step due "yesterday" in UTC (`ymd(-1)`), and the run crossed 00:00 UTC (log at 00:01 UTC) while the firm's day was still 7 Dec, so the server rightly said "due today". **Pre-existing:** the same two fail on main's app files at 00:34 UTC (`run-suites.sh --only check_ir6_case_overview_browser.ts`, exit 1, the same two lines). A time-zone window in the check (00:00 to about 05:00 UTC); the other 44 IR-6 checks pass with the lazy load. Question for the tech lead below.
  * `check_fo7r_statement.ts` (client money; it matched my search only through a local name `factsOf`): S8's 300 ms route budget read 318 ms while 4 copies ran at once; run alone on this branch: 46/46 PASS (exit 0), and on main's files 46/46.
* Module cards: `module-cards.py pr` reports `api/src/MODULE.cases.md: 41 lines, over 40`, the same on main (41 lines at 62b057775); this PR adds only the row files.
* `typecheck.mjs` (CI's step, 12 GB heap): PASS, no new type errors (api 15 known, web 0).
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `run-suites.sh --changed origin/main..HEAD` selects every suite (engine files are shared); I ran the suites of the files I touched (above) and the PR's check runs the rest.

## Deviations (said, not silent)
* "the other tabs when opened": the case page has no tabs; it is one page of sections behind the in-page index (IR-6). Each section loads when opened (scrolled to, or named in the address) **or once the Overview's own reads have answered** (at the latest 1.5 s). Loading strictly only when scrolled to would break the browser suites and journeys that open a case page and act on a lower panel without scrolling (82 suites open a case page; Playwright finds only what is drawn), and a person scrolling down would meet skeletons; the Overview still gets the server first, which is what makes it 0.8 s.
* Measured as the simulated case officer (as the IR-2d and IR-6 browser checks), without a staff sign-in, so the notes and tasks reads are not in the 21 calls (the audit's 27 included them); they belong to the Notes and Submission sections, which now load after the Overview.
* Timings are this cloud machine's (4 cores), not the founder's Mac; the before row is the same check on main's app files on the same copy.
* ci fast on 3f3273dc (run 47970076866): the UTC-day check (LR-138) flagged the memo key in `engine/runtime/forms.ts` (`today.toISOString().slice(0, 10)`, a line of this PR, so merging main would not help, P-270). It is not "the firm's day": it is half a cache key beside the local day (`toDateString()`), so the memo misses when either day changes, and `render` still gets `today` itself; `localDate(zone, clock.now())` does not fit (no zone or clock here, and the key must not change what render reads). The line now carries the check's own `// utc-day: <why>` reason. `utc-day-check.py origin/main` exit 0; `check_pl1_shared_render.ts` 15/15 (exit 0).
* Queue `gates` lint on the head merged with main (Lead 72): `web/src/runtime/case-lazy.tsx:18` react-hooks/set-state-in-effect (`setOpen(true)` called in an effect body). `useOpenSections` now latches open while rendering (`if (!open && (settled || hash.length > 1)) setOpen(true)`, React's "adjust state when a prop changes"); only the 1.5 s timer's callback sets state. Same behaviour: once open it stays open. On this head merged with origin/main e865cd8ef3: `npx eslint . --pass-on-unpruned-suppressions --format json` + `eslint-report.py` PASS, 0 findings beyond the baseline (exit 0); mutation: the old line back -> the same error at 18:59. `check_pl1_case_page_speed_browser.ts 4475` 13 passed, 0 failed (exit 0; Overview 0.73 s, all calls 1.58 s, median of 3).
* Merge queue (batch #6086, run 48130962475, shard 24): `check_qa317_sheet_browser.ts` failed twice at "Enter on the link opens the sheet's own page for that item". The cause is this PR: the case page's `/prepare` read lost the user from its cache key, but `web/src/runtime/answer-sheet.tsx` kept the old key. So the sheet no longer reused the page's read, and its heading first drew with no person (`IMM 5257 answer sheet · `). The sheet now uses the same key (setActor clears the cache when the user changes, as for the other panels). On an isolated copy: before the fix, 33 passed and 1 failed (exit 1); after it, 34 passed and 0 failed (exit 0). `check_pl1_case_page_speed_browser.ts` on this machine (4 cores, load 1.1 to 1.4): every check passes except the S2 budget. S2 also fails at the code head without the fix (all calls 2.02 s against 2.36 s, Overview 0.99 s and 0.98 s; both are this machine's speed, and the earlier machine measured 1.58 s). The budget lines are judged only on a quiet machine or the nightly run (P-184/P-215). CodeQL `Analyze (*)` in that batch: "Code Scanning could not process the submitted SARIF file" (configuration error), no code cause.

## Review findings, each answered once
Round 1: the fresh reviewer agent on this branch's head after these records were pushed; its verdict and any finding are in the lane's answer to the Lead (Lead 56, 8 Dec: review last, nothing pushed after the Approve).
Reviewer: Approve 54131fd2b4ba55e6f1316963bd2dae692c31a6d8

## Questions
* Question for the tech lead: `check_ir6_case_overview_browser.ts` BR-3/BR-4 fail between 00:00 and about 05:00 UTC on main too (UTC "yesterday" is the firm's "today"). Recommendation: a small screens-lane fix row: date the step in the firm's zone (or two days back). Not touched here (IR-6's suite, another lane's).

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (speed, performance, lazy, PERF-CASE, PL-1, "under 2 s": only the PL-1 row itself and FO-5f2's unrelated "under 2 s"), open PRs (perf, speed, lazy, case page, PL-1, prepare: none), main's code (`IntersectionObserver`, `lazy`, a render memo in `formCoverage`: none) and qa/BUGS.md (none); none.
Docs read: none (no new library API: TanStack Query keys and `useApi` as across `web/src`; the browser's `IntersectionObserver`; Playwright's `page.route`, `waitForFunction` as in the other browser checks).
Cost: US$0 (no model call; live AI off).
On the demo: the case page's Overview draws first; the sections below fill in under it within about a second, each with a grey skeleton until then.
Card unchanged: the row's items are in `web/src/runtime/MODULE.rows/PL-1.md` and `api/src/MODULE.cases.rows/PL-1.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovHN2nAcHFY72hWytf
