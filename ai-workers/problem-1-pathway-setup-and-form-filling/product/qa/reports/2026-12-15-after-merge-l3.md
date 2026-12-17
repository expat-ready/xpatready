# qa after-merge 15 Dec (Lead 3): today's merges #6878, #7010, #7210, #7247, #7249, #7254

**Brief:** the tech lead (Lead 3), 15 Dec. The top priority is open bugs, flat at 221, because a row closes only on retest. Retest QA-1127 first. Close a row only with a fresh run on main at its merge or later. #7254's staging RUNBOOK step 6 is already proven, so it was skipped. One records PR, queued after #7258 (both edit `qa/BUGS.md`). Isolated copies only, never :4400. US$0.

**Tested commit:** main **b3d8c6f56d** (#7254's merge, the newest). It is at or after every merge in scope:

| PR | Merge commit |
|---|---|
| #7249 | a7d022a62f |
| #7247 | c0d8c650a7 |
| #6878 | 083a1aadc2 |
| #7010 | 1b355d6231 |
| #7210 | 5bf59e256b |
| #7254 | b3d8c6f56d |

Cloud qa copy (`lane.sh bind qa` + `setup`). Every check ran on its own fresh isolated copy (ports :4473-:4475), started and stopped in the same command. Settings: AI_LIVE=off, PLATFORM_IDENTITY=local. QA-91's checks use the repository's fake launcher, so no paid call is made. :4400 is not running in this cloud copy and was not touched. Screenshots are in the qa copy only (`product/qa/**` PNGs are git-ignored); each one is replayed by the check named beside it.

## Verdict

**Ready on the rows: no regression found by today's checks.** One caveat: main-smoke on the head is **red**, because part 5 hit its timeout (no failed step; see CI below and Question 3).
* Closed: **QA-1127** (Major).
* Confirmed on fresh copies, twice each, with no reopen: the closures the merged PRs made, QA-91 and QA-108 (#6878), QA-115 (#7010's path), QA-1210 and QA-1211 (#7247).
* **New: QA-1320 (UX · Minor).** It is older than #7210 and was seen on its new screens.
* Bugs: **0 Blocker · 0 Critical · 0 Major · 1 Minor new.**
* Open rows: 221 → **221**. One row closed, one new.
* After merging origin/main 8c1fb3d947 (#7258, the film-path rows QA-1300 to QA-1315, with QA-1311 withdrawn as a duplicate of QA-1128), `qa/BUGS.md` holds **236** open rows: 221 + 15.

## Rows closed with evidence

| Row | Verdict | Evidence (main b3d8c6f56d, fresh copy, exit codes) |
|---|---|---|
| **QA-1127** UX · Major, BIC-19 | **Closed** (row in `BUGS-CLOSED.md`) | `tests/qa/check_qa1127_client_parts.cjs 4473` on qa_1127 (configured checkpoint, Client A, 375 px): **3/3 twice, exit 0**. 200 parts of 200 opened by address, **0 over 5 boxes**, most 5, no page error. Before #7210: 35 of 105 parts over 5, on faf4ac0629. The headed walk (xvfb) is below. |

## Closures made by the merged PRs, confirmed (2 runs each, each run on a new copy)

These rows were already out of `BUGS.md` on main; the open-row count does not change. Under the tech lead's condition of 13 Dec 16:47Z, the next qa after-merge round confirms QA-91 and QA-108, or reopens either.

| Row (PR) | Check | Run 1 | Run 2 |
|---|---|---|---|
| QA-91 (#6878) | `check_qa91_who_can_be_run.ts` (fake launcher) | 21/21 exit 0 | 21/21 exit 0 |
| QA-91 (#6878) | `check_qa91_who_can_be_run_browser.cjs` (fake launcher) | 10/10 exit 0 | 10/10 exit 0 |
| QA-108 (#6878) | `check_s7_load.ts` (Step 6 is its wording line) | 24/24 exit 0 | 24/24 exit 0 |
| QA-112, QA-114 (closed by sweep E1, #6878 re-ran them) | `check_who_fills_browser.cjs`, `check_who_fills.ts` | 27/27, 28/28 exit 0 | 27/27, 28/28 exit 0 |
| QA-116 (same) | `check_w115_slice3_browser.cjs` | 35/35 exit 0 | 35/35 exit 0 |
| QA-117 (same) | `check_qa117_person_sections.ts` | 3/3 exit 0 | 3/3 exit 0 |
| QA-124 (same) | `check_w115_slice2.ts` | 35/35 exit 0 (see note 1) | 35/35 exit 0 |
| QA-115 (sweep E1; #7010 fixed the "Start With an LMIA" path) | `check_qa115_lmia_sample.ts` | 15/15 exit 0 | 15/15 exit 0 |
| QA-1210 (#7247) | `tests/qa/check_qa_gj14_renewal_screens.ts` | 26/26 exit 0 | 26/26 exit 0 |
| QA-1211 (#7247) | `tests/qa/check_qa1211_gj14_expiry_by_screens.ts` (screens only) | 29/29 exit 0 | 29/29 exit 0 |

Note 1: #6878's body says QA-124 gained a new step ("Prospect questionnaire (PQR) on for 1 question", 36/36). `check_w115_slice2.ts` is not in #6878's files, and no test on main has that line, so main's check is 35 lines. QA-124 was closed on main by sweep E1 before #6878 merged, and its 35 lines pass. The step #6878 describes is not on main. This is Question 1.

## The other merges (no open bug row named)

* **#7249 SE-1 (R1.80):** `check_se1_specimens.ts 4474`, which runs part 1 and then `demo-golden.sh` on the copy: **80/80, exit 0** (run 1); run 2 80/80, exit 0. Every received file of the family case has its kind's title and the SAMPLE watermark as page text, and passes the upload door.
* **#7254 STAGING-DKIM-UNBLOCK (PL-4):**
  * `deploy/cdk npm test` **298/298 twice, exit 0**.
  * Synth with no AWS credentials (`node bin/app.ts`, domain lab.expatready.com): `xr-staging` `AppMail492160D2` = `{DkimAttributes:{SigningEnabled:true}, EmailIdentity:"staging.lab.expatready.com", MailFromAttributes:{…}, Tags:[…]}`, with **no `DkimSigningAttributes`**, as the PR says.
  * RUNBOOK §2 step 6 (the live key) was skipped, as briefed.
* **#7010, #6878 C-rows** (C3.10, C4.2, C4.5, C4.9, C4.10, C11.12, all Works): their checks above are green on the head. **Not re-scored:** Works stands with no new GitHub-runner run id (P-339), which was out of this brief's scope. `qa/built/C4.5.md` is from #1005 (5 Nov), not today, and is kept.

## QA-1127 walk (headed under xvfb, then by the check headless)

Client A at 375 × 812 (touch), configured checkpoint, copy qa_w1127 :4475:
* Part 34 "Contact information (1 of 6)" holds "Current mailing address (1 of 2)": Street number, Street name, Apartment or unit (optional), City or town. That is 4 boxes.
* Part 35 holds "(2 of 2)": Province, state or district (optional), Postal code (optional), Country, then E-mail address. That is 4 boxes. Shots `a-…`, `b-part35-2of2.png`.
* Country Canada with postal code "12345", then Save and continue:
  * The page says "Saved: 1 answer needs a fix". The summary and the field note on part 35 read "A Canadian postal code looks like A1A 1A1.".
  * Part 34 shows no problem, so #7210's round-4 I2 holds. Shot `c-part35-bad-postal.png`.
* Parts 8 and 9 ("Personal details: list (1 of 2)", "(2 of 2)"): part 8 is answered "None apply · Confirmed". Part 9 says "No entries yet. Entries are added in the part before this one. With none, press Save and continue." There is no error. This is a suggestion below, not a bug.
* There were no page errors.

## QA-1320 (new, UX · Minor): a wrong postal code turns the whole address red

* **What happens:** on part 35, all three address boxes are red and carry `aria-invalid=true`: Province (empty and optional), Postal code, and Country (Canada, which is correct). The message names the postal code only.
* **Accessibility:** the postal code box's `aria-describedby` points to no message, so a screen reader is not told which box is wrong.
* **Cause:** `web/src/runtime/questionnaire.tsx:325` gives every address box the question's `invalid`. Dates, months and phones are drawn at the same :325; names (:241) and the history list's month and year boxes (:265) do the same.
* **Not a regression:** this was there before #7210. Now that #7210 routes each format problem to its box (`problem_parts`), the box at fault is known.
* **Check:** `tests/qa/check_qa1320_address_piece_invalid.cjs`, new. It runs 3/6, twice, and exits 1. It passes when only the postal code is invalid and described.
* **Owner:** screens lane.

## CI on main (P-85)

* Head b3d8c6f56d push runs:
  * walks 49543241869, item-proof 49543241885, deploy-synth 49543241805, deploy 49543241793 and CodeQL 49543241828: success.
  * **main-smoke 49543241838: failure.** Two jobs are red. `parts (5)` hit its step's 50-minute timeout: "the change's suites, part 5 of 24 … has timed out after 50 minutes". No suite failed an assertion. The last suite to start was `check_staging_content_staff_job.ts`, 2597 s in; the slowest were `check_all_screens_sweep_browser.ts` (~470 s) and `check_pl2_golden.ts` (~490 s). `pr-suites` only rolls up that part. The run's range is 1b355d6231..b3d8c6f56d, so it holds #7210 and #7254. This is not logged as a bug, because there is no failing step (Question 3).
* main-smoke on #7210's merge (49541508892) was **cancelled**, because the next push superseded it.
* main-smoke on #6878 (49533341145), #7010 (49538065598), #7249 (49517269555) and #7247 (49526541015): success.

## Not tested

* Graph (`graph.mjs --write`), c8 coverage and the full `run-suites.sh`: these were not run. This round was the Lead's bug-closing brief, and the PRs' own CI and main's push runs cover the suites.
* The read-only walk on :4400: no demo runs in this cloud copy.
* The 400/1024/1440 replay: QA-1127's bar is the phone width (375).

## Questions for the Lead

1. **#6878 and QA-124:** the PR body claims a new step in `check_w115_slice2.ts` (36/36), but that file is not in the PR and the step is not on main. QA-124 stays closed on sweep E1's proof plus today's 35/35. Should the runtime lane add the step? My recommendation: yes, as a one-line follow-up, because a closed row is better kept by a failing-when-broken line.
2. **QA-1320** affects every multi-box answer (address, name, date). My recommendation: fix all three in one screens item, using #7210's `problem_parts` for the address.
3. **main-smoke on b3d8c6f56d is red because part 5 of 24 hit its 50-minute timeout, not because a check failed.** #7210 doubled the client's parts (105 → 200), and the every-part browser suites may now run longer. My recommendation: re-run part 5 (flaky-rerun or `gh run rerun 49543241838 --failed`). If it times out again, record its per-suite times before anyone raises the timeout or splits the part. My bug closures do not depend on it: each closure rests on my own runs above.

## Suggestions

* *Later · Capability:* a later list piece whose list was answered "None apply" (part 9 after part 8) could be skipped or marked done, so the client does not press through an empty page.
