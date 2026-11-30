# PF-R3 Reports page (R1.79 part 4) · independent review

Reviewer: a fresh agent that did not build it (skills screen-review and journey-test) · PR #3864 · concept `concept-draft.md` r2 + `challenge.md` + `design/draft-reports.html` (branch `claude/runtime-pfr3-concept`, #3849; Lead 5's answers 1-3) · isolated copies only, never :4400 · 26 Nov 2026.

## Round 2 · commit `2af419e2e07be078159f1874028f91d9f507400c` (diff from `b6b1178` only)
**Verdict: Approve** (skill scale: Ship). All four Majors of round 1 are fixed and tested. One new Minor (r2-m1) and two small Shoulds remain: fix them, or list them in the PR with a follow-up row.

**What I ran**
- `check_pfr3_reports_browser.ts` on a fresh copy (:4741, `pfr3r2`): **35/35**. `j_79.ts` on its own fresh copy (:4742): **12/12**. A second run on the same copy refuses with "STOP … start a fresh copy" (round-1 m9 closed).
- My own walk (Playwright, my script) at 375, 512 (1024 at 200 %), 1024 and 1440 px. Each Major was checked with the query slowed by 2.5 s.

**Round-1 Majors**
- **M1 "What this counts": fixed.**
  - (i) is now a 24 px toggletip. Enter, click or tap shows the words in the page; Escape, blur, a tap elsewhere or a second press hides them.
  - The words equal `source` (new check).
  - The new problem is r2-m1, below.
- **M2 stale figures: fixed.** Mid-load after picking a person, every card is a skeleton, the grid is `aria-busy="true"`, and no badge or Export button shows. The settled card reads "No invoices in this period · Case officer (Sample)'s work".
  - An outside `person=` id is dropped ("Everyone", no `staffId`), and the query waits for the filter context.
- **M3 month picker: fixed.**
  - The Month select lists November 2026 back to December 2025, plus "Custom dates…".
  - A month writes `from`/`to` to the address and hides the date fields; "Custom dates…" shows them prefilled.
  - From after To keeps both dates, shows "The end date is before the start date. Change one of them." on the To field (`aria-invalid`, `aria-describedby` with `role=alert`), and sends no query.
- **M4 tests: fixed.** New checks cover:
  - BR-6's own empty words ("No payments…", "No invoices…");
  - BR-1's "<Name>'s work" over the person's own empty figures;
  - BR-2's Read-only → Case Officer;
  - BR-3's Billing / Finance (All, "You", no `staffId`; the person in the address is dropped);
  - the outside person id;
  - From after To with no query;
  - the keyboard toggletip.

**Round-1 Minors**
- **Closed:**
  - empty table → 422 `NOTHING_TO_EXPORT`, no line;
  - CSV header in the page's words and amounts written as numbers (my Overdue ageing file: `Currency,Current,1-30 days,…` / `CAD,1130.00,0.00,…`);
  - the refusal names WITHHELD apart from a missing key;
  - "(inactive)";
  - no nested table border;
  - Person select capped;
  - Retry `min-h-11` at 375;
  - real dates only and a strict uuid;
  - one export per press (three sequential presses gave three files and three lines, never two at once);
  - the bar list stops at 15 rows with "Show all n".
- **Left as known, with the builder's reasons; I accept them as Minors:**
  - Reports reached only from Home's list, with the path "My account › Reports";
  - audit `detail` stores the filters as sent (a `view.own` viewer never sends a person, and `scope` records the narrowing);
  - `headingOf` mirrors the web's `heading`;
  - table rows 37 px.
- **Billing / Finance defaulting to All** departs from r2's BR-3 ("Individual for others") towards AG-14-32. It is the breaker's m11, recorded in `contract.ts`. Accepted: this is money for the firm.

**New in round 2**
- **r2-m1 (Minor, Should): the toggletip bubble spills off the right edge.** It is `absolute left-0 w-64` (`reports-page.tsx:29`), with no flip or clamp.
  - Opened on the right-hand tile at 1440 (Fees collected), the page scrolls 63 px sideways and the last quarter of each line is off-screen.
  - At 375 it spills 20 px (Fees collected) and 29 px (Overdue ageing); see `tip-open-375.png` in the reviewer's walk.
  - None at 1024 or at 512 / 200 % (measured 0 on every card), so EXPERIENCE §2.12 [M] holds. UXL-10 and BIC-14 are Partly.
  - **Fix:** anchor it `right-0` when the trigger is in the right half, or use the team's Radix popover (collision-aware).
- **r2-m2 (Minor, Should):** with From after To, the cards pulse as skeletons forever and the grid stays `aria-busy`, though nothing is loading (BIC-18: loading uses skeletons only while loading). Show the cards empty, with "Fix the dates to see figures", or drop `aria-busy` while `rangeProblem`.
- **r2-m3 (Minor, Should): M2's own rule has no failing test.** No check switches a filter while an answer is in flight, so removing `stale` (`reports-page.tsx:110-111`) would leave 35/35 green. Add a slowed-route check: switch the person, and assert no badge, no figure and `aria-busy` until the new answer.

## D1–D20 (round 2; independent reviewer, browser and script)
D1 4 every BR met; drill-through deferred by Lead 5 · D2 4 line before file; empty export refused · D3 4 reuses the door, `csvRow`, `auditEvent`; heading words in two places · D4 N/A · D5 4 reload keeps filters; one export per press; Retry; check refuses a used copy · D6 4 audit line with scope and rows, in the Activity log · D7 N/A · D8 3 "My account › Reports", not in the left menu · D9 4 a month is one choice; custom dates on request · D10 4 per-metric empty words, "(inactive)", the right refusal · D11 4 busy skeletons and a field error (r2-m2) · D12 4 calm team look; bubble clip (r2-m1) · D13 4 axe 0 serious at 375, 1024 (custom dates open) and 1440; keyboard path; 200 % clean · D14 4 · D15 5 LCP within budget, one query per view · D16 4 35 checks, a pass and a fail per BR; M2 lacks a mutation test (r2-m3) · D17 simulated only · D18 4 source words reachable; scope always matches the figures · D19 4 J-79 12/12, re-run in round 2 on a fresh copy · D20 simulated only.

## Scorecard (concept 4c: BIC-11, -13, -14, -18, -19, -20 apply; the rest N/A)
| BIC | R2 | Evidence |
|---|---|---|
| 11 | Met | Only Retry is filled; Export and "Show all" are not |
| 13 | Met | From after To: error on the To field with its fix; both dates kept; nothing asked |
| 14 | Partly | Toggletip on Enter, tap and hover; bubble clipped at the right edge (r2-m1) |
| 18 | Partly | Busy skeletons on reload; endless skeleton on a bad range (r2-m2) |
| 19 | Met | One heading per card; red only for the date error |
| 20 | Met | Keyboard-complete; 1024 and 200 % with no sideways scroll; headings in order |

UXL: 01-06 Met · 07, 08, 13 N/A · 09 Met (Retry 44 px at 375) · 10 Partly (r2-m1, only while a bubble is open) · 11 Met · 12 Met · 14 Met.

**Journey score: 9.5/10, pass** (accessibility and sizes ½ for r2-m1; see the journey-test report, round 2).

## Round 1 · commit `b6b1178` · Verdict: Block (in git history)
The Majors were:
1. BR-5 words reachable by hover only (native `title`).
2. Old figures under new scope words while loading.
3. No month picker, and From after To silently undone.
4. Named BR cases untested.

Nine Minors (m1-m9), with the scorecard and D-scores, are in this file at `2af419e2e`'s parent. The round-1 journey score was 7/10.

## Not checked
A real screen reader (the toggletip's `role=status` mounts with its text, so it may not be announced; the button's accessible name carries the words anyway); an intended user's unaided walk (D17 and D20 stay with the founder); the walk video (no ffmpeg).

Reviewer: Approve 2af419e2e07be078159f1874028f91d9f507400c

## Round 3 (fresh reviewer, whole head c209a44)
**1 Important, 2 Nit, 1 Pre-existing.** Reviewer: a fresh context with no earlier round on #3864 (REVIEW.md §6), 30 Nov. I reviewed the whole head `c209a4407695742a1090fb66040ab8540e9c203a` (`git diff origin/main...c209a44`). The branch later gained `939643d`, the breaker's round-3 record only (break-report.md); no code changed. Isolated copy `rv3` on :4741 only, started and stopped in the same command; :4400 never used. Not a risky PR in REVIEW §5's sense (no money writes, schema, migration or CI). It does read permissions, and those were checked.

**What I ran**
- `check_pfr3_reports_browser.ts` on fresh copies: **41/41, exit 0**, three times.
- `j_79.ts` (fresh copy, `PLATFORM_SAMPLE_SEED=on`): **12/12, exit 0**.
- My own Playwright walk (script in the session scratchpad, not committed):
  - widths 375, 512 (1024 px at 200 %), 1024 and 1440;
  - every (i) opened at each width;
  - the export with the network dropped;
  - keyboard Tab from the filters to Export CSV;
  - a Case Officer with an upper-case `person`;
  - the API: an outside staff id, an upper-case staff id, a forged `scope`, no token.

**Round 2's Majors (break report R2-M1, R2-M2): fixed at the root, and each test fails without its fix**
- **R2-M1 (person id in capitals):**
  - `contract.ts:51-52` matches the id case-insensitively and keeps the people list's spelling, so the picker, the badge and the query agree.
  - I ran `readFilters` with an upper-case id: it returns the list's lower-case id.
  - The old line (`out.staffId = staffId`) makes the picker read "", so "BR1 pass (break R2-M1)" (`check…:193-195`) fails.
- **R2-M2 (impossible dates crash the page):**
  - `isDay` (`contract.ts:41`) now tests `Number.isNaN` before `toISOString`.
  - I ran the old form on `2026-13-01`, `2026-11-32`, `2026-00-10` and `2026-11-00`: each throws `RangeError`. The head returns false for each, and `2028-02-29` stays true.
  - Without the fix the page crashes. `open()` then times out, and the outer catch exits 1 (`check…:197`, `:245-248`). The PR says plainly that the named line is not reached.

**Mutation lines:** all six are believable from the code.
- The export key (`routes.ts:73`): without it, the Case Officer's `case_load` export gives 200 or 422, never 403 `MISSING_PERMISSION` (`check…:89`, `:95`).
- The audit line: `lines()` is unchanged, so the check fails.
- People for every viewer: `dC.body.people` is defined, so the check fails.
- The label rule: the inline `csvOf` assertion (`check…:41-42`) fails.

**Permissions, audit and CSV: held**
- **People list:** answered only for view.all (`routes.ts:64`).
- **Export:** needs `agent/report:export`, checked before the body is read. My forged `scope` from the Case Officer got 403 `MISSING_PERMISSION`, and no token got 401.
- **Withheld and unavailable:** WITHHELD gives 403 and UNAVAILABLE gives 503, with no line in either case.
- **Audit line before the file:** the line is committed in its own transaction before `res.send` (`routes.ts:91-96`).
- **Filters:** reuses `MetricFilters` (the real-date check, a uuid for the person, strict), so the file name cannot carry injected text.
- **CSV writer:** a number, or an amount outside column 0, is written raw. Everything else goes through the shared formula-safe `csvRow`.
- **Outside staff id:** answers 422 `NOTHING_TO_EXPORT`. An upper-case staff id gives the same reading as the lower-case one.
- **Not raised:** masking (AG-14-26, AG7-D10).

**Findings**
1. **Important: a failed export connection says nothing and throws a page error.** Bug class: unhandled rejection, missing error state.
   - Where: `reports-page.tsx:117-121`, `:125`.
   - `exportNow` has `try … finally` but no `catch`. When `fetch` rejects (server restarting, network drop), no "Not exported" notice shows, the button simply comes back, and "Failed to fetch" is an uncaught page error.
   - Reproduce: my walk, `route.abort("failed")` on `/export`, gave `errorNotice 0, said 0, pageerror ["Failed to fetch"]`.
   - Breaks: UXL-12 (an error state for every action, "throttle the network; click every action") and the suite's own "no page error" bar. The breaker's round 3 tested a 500 (handled) but not a dropped connection.
   - **Fix:** add `catch { setExportError("The export did not work. Try again."); }` in `exportNow`. Add a check that aborts the route and asserts `[data-report-export-error]` and no page error. That test fails today.
2. **Nit: the "Not counted yet" (i) words cover their own button.** Bug class: fixed offset overlay.
   - Where: `reports-page.tsx:30`.
   - The fixed `top-11` puts the words over the body line. At every width, `elementFromPoint` at the button's centre hits the words, so a second press cannot close them; Escape or a click elsewhere does.
   - Same cause as the breaker's r3-m3: one fix closes both (position below the trigger's row).
3. **Nit: the CSV label rule assumes column 0 is the label.** Bug class: positional assumption. It is the breaker's r3-m1, not repeated here.
   - Where: `export.ts:46-51`.
   - The doc comment's claim is false for per-currency tables, where `currency` is moved first. Not an injection.
   - Fix: guard by column name (the first non-`currency` text column), or reword the claim.
4. **Pre-existing: the shared `Table` shows no cue that it scrolls sideways at 375 px.** Bug class: missing scroll affordance.
   - Where: `components/ui/controls.tsx:177`.
   - UXL-10 says "wide tables … show they scroll". The ageing table is cut at "0.0" (my `tip-375.png`). The page itself never scrolls sideways.

**Not re-raised (breaker's round 3, Minors):** r3-m2 file name for a part-month range, r3-m4 Escape on the words, r3-m5 year 0000, r3-m6 32 px targets at 720 px and wider.

**Questions (left-out work, P-582):** none new. The follow-up rows for drill-through and overdue-by-person are named in the PR.

## D1–D20 (round 3)
- D1 4: every BR met.
- D2 4: line before file.
- D3 4.
- D4 N/A.
- D5 3: export network drop (1).
- D6 4.
- D7 N/A.
- D8 3: "My account › Reports" (accepted, round 2).
- D9 4.
- D10 4.
- D11 3: no error on a dropped export (1).
- D12 4: tip overlay (2).
- D13 4: axe 0 serious at 375, 1024 and 1440; keyboard reaches Export.
- D14 4.
- D15 5: LCP 388 ms.
- D16 4: 41 checks with real mutations; no network-failure check.
- D17 simulated only.
- D18 4.
- D19 4: J-79 12/12.
- D20 simulated only.

## Scorecard (round 3; BIC-11, -13, -14, -18, -19, -20 apply)
| BIC | R3 | Evidence |
|---|---|---|
| 11 | Met | only Retry is filled |
| 13 | Met | From after To: field error, both dates kept, no query |
| 14 | Partly | toggletip by keyboard and tap; "Not counted yet" words cover their trigger (2) |
| 18 | Met | skeletons only while loading; "Fix the dates above" otherwise |
| 19 | Met | one heading per card; red only for errors |
| 20 | Met | keyboard-complete; 1024 and 200 % with no sideways scroll |

**Journey score: 8.5/10, pass** (`journey-test-reviewer-2026-11-30.md`).

**Not checked:**
- a real screen reader;
- an intended user's unaided walk (D17 and D20 stay with the founder);
- the walk video (no ffmpeg);
- the mutations I did not run myself: I confirmed them from the code, and R2-M1 and R2-M2 by running the old and new logic.

**Verdict: Changes.** Fix finding 1, with its failing test first.

Fresh reviewer: Changes c209a4407695742a1090fb66040ab8540e9c203a

### Round 3 re-review (diff c209a44..98487cd)
**0 Important, 0 Nit, 0 Pre-existing new.** This is a diff-only re-review (P-277, P-293). The only code is in `98487cd`; the other commits are records.

**I-1 (a failed export connection was silent): fixed at the root.**
- `reports-page.tsx:121`: `exportNow` now catches any rejection from `exportOnce`. That covers a failed `fetch` and a failed read of the file. It clears "Downloaded" and shows "Not exported" with "The export did not work: the connection was lost. Try again." The guard and the busy state are still reset in `finally`.
- `check_pfr3_reports_browser.ts:137-139`: the new check aborts `/export` and asserts three things: the error notice shows, "Downloaded" does not, and no "fetch" page error is thrown.

**What I ran.** Each run was on my own copy `rv3` on :4741, from a detached scratch worktree at `98487cd`, started and stopped in the same command (:4400 never used). The worktree was removed afterwards.
- At `98487cd`: **42/42, exit 0**.
- With the `catch` removed (in the scratch copy only): **40/42, exit 1**. The I-1 check and "no page error in any tab" both fail, with `["Failed to fetch"]`. So the test fails without the fix.

The earlier Nits (2, 3) and the Pre-existing finding (4) stay as logged and do not block. Nothing else in the diff raises a finding.

**Verdict: Approve.**

Fresh reviewer: Approve 98487cd0a930c1d7cd01dc81310da6cc29ef18de

### Round 3 re-review 2 (diff 212d961..199bebe)
**0 Important, 0 Nit, 0 Pre-existing.** This is a diff-only review (P-293) of the push after my Approve on 98487cd. I read `git diff 212d96170 199bebee6`: five files. `212d961` is a clean merge of origin/main with no conflict.

**The audit line keeps the same fields.**
- `routes.ts:92-94` now writes the object itself, as before: `firmId`, `actor`, `action: "report.exported"`, `entity: "plat_report_export"`, a fresh `entityKey`, `before`/`after` null.
- `exportWords` (`export.ts:63-67`) builds `summary` and `detail` with the same code as the old `exportLine`: metric, scope, rows and the filter strings, never a figure.
- The line is still committed in its own transaction before `res.send`.
- On my copy the stored detail was `{to, from, rows: 2, scope: "financial", firmId, metric}`, with no amount. `firmId` is added by the shared writer to every line (`audit-event.ts:67`), not by this diff.

**Listing the (i) toggletip as a non-fold-out is right.**
- `data-report-tip` is a toggletip: `aria-expanded` says whether one sentence of help is showing. It is not a section of content that folds.
- A fold-out arrow on an (i) would mislead. The entry is narrow (one file, one marker) and gives its reason. BK-2's scan still fails if the marker disappears.

**The launch change is in step with LR-183.** The browser check and j_79 now launch through `launch-options.cjs`'s `chromiumOptions`, which keeps the browser order the checks used inline; headless and slowMo are passed through. No test logic changed.

**Runs at 199bebe:**
- The four guards: `check_aud_values` 14/14, `check_case_feed` 42/42, `check_bk2_fold_outs` 16/16, `check_launch_options` 30/30, each exit 0.
- `check_pfr3_reports_browser.ts`: 42/42, exit 0, on my own copy `rv3` on :4741, started and stopped in one command; :4400 never used.

**Not run by me:** j_79 and the other report suites (PF-R1, CS-R1, PF-R2fo, PF-R2cm). Only the launch line changed in j_79.

**Verdict: Approve.**

Fresh reviewer: Approve 199bebee604589eb68d44b5bd51c8e489ef9921d
