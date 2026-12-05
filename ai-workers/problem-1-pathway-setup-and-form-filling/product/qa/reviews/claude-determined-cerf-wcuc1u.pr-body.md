**What and why.** QA-J1 (founder decision P-919, word for word: "Nightly walk now, fixes 2-3 after 7 Dec (Recommended)"). Lead 25's brief, 5 Dec. Design: journey scorecard §C-4 on #5058. Today a Works capability's journey (its end-to-end walk by screens) is walked only when a PR touches it or at an item's last merge, so a Works capability can quietly break. From this PR on, the full nightly run walks the journey of every R1 row qa marks Works, every night.

**Change (touch list: walk-plan.mjs, nightly.yml, check_walk_plan.ts).**
1. `studio/tools/walk-plan.mjs --event nightly --capabilities qa/CAPABILITIES.md`: every R1 row with Status Works, mapped with item-proof.mjs `journeyOf` (R1.40 -> j_38; rows sharing a journey walk once). A Works row with no `j_<n>.ts` is a plan entry that FAILs ("no journey", P-405), never skipped, **except the 14 rows with no journey today** (Lead 26's ruling, 5 Dec): a frozen `NO_JOURNEY_YET` list, named in the nightly summary as "no journey yet: <rows>", not walked, not failing; a row that becomes Works later without a journey is still a FAIL, and a listed row whose journey lands walks as usual. No cap on the plan; batches of 20. On main today: 81 Works rows -> 66 walked journeys in 4 batches (20, 20, 20, 6) + 14 "no journey yet".
   New sub-commands: `verdict --walk walk.json` (PASS only with exit 0 and no FAIL step; exit 1 otherwise) and `nightly-report` (walks-nightly.json rows: row, journey, verdict, run id, sha, red_nights).
2. `.github/workflows/nightly.yml` gains three jobs on the full nightly only (schedule, or Run workflow with no capabilities): `walks-plan` (self-test, then the plan), `walks` (one machine per batch of 20, walks run one after another on their own copies, `JOURNEY_STRICT=1`, no continue-on-error: a FAIL step, a crash or a missing journey fails the job, unlike walks.yml on push; recordings uploaded whatever the verdict), `walks-report`. I added new jobs rather than calling walks.yml as a reusable workflow: walks.yml is one job per journey with push-only rules and its own plan, so calling it would mean 80 set-ups and new inputs there; the batch loop is smaller and walks.yml stays untouched.
3. **Results: an artifact, not a commit.** nightly.yml holds no write token (every job is `contents: read`) and commits nothing today, so `walks-report` uploads `walks-nightly.json` as the artifact `walks-nightly` (kept 90 days), plus a table in the run summary. qa reads the artifact. Giving nightly a push token to main would be a new write path on a scheduled job: not done without a decision. So `product/qa/walks-nightly.json` is not added to the repository.
4. **Red 2 nights running:** `walks-report` downloads the previous nightly run's `walks-nightly` artifact (`actions: read`), counts `red_nights` per row, lists every row red two nights running in the summary with an error annotation, and fails its job. The existing nightly red path is "qa writes the qa/BUGS.md row" (WAY-OF-WORKING, "Where checks run"; Lead 21: no GitHub issue), so this PR opens no issue; nightly-watch.py already names any failed nightly job to the Lead. Only qa changes Status (P-314).

**Plan.** (1) walk-plan nightly mode + self-test T20-T24; (2) nightly.yml jobs; (3) check_walk_plan.ts W15-W17; (4) review; (5) ready.

Done when: `tests/check_walk_plan.ts` passes with the nightly pass case (W15: every Works row on main -> its journey, batches of at most 20; self-test T20: 45 Works rows -> 44 journeys, batches 20/20/4) and the fail cases (T21/W15: a Works row with no journey is in the plan as a FAIL entry; T23/W17: a FAIL step with exit 0 fails the verdict, exit 1; W16: the walks job has no continue-on-error and exits non-zero on a FAIL verdict); `walk-plan.mjs selftest` passes; my own reviewer (Opus) approves the exact head; Copilot's findings answered; ci and pr-suites green. Stop after 3 tries on the same failure and ask.

**Copilot (review 6200585855) and CI on 88735fe81, answered in the head after df9b6fce4:**
* `types` red, "nightly exports missing from walk-plan.d.mts": real. Fixed: the declaration now has NightlyPlan/Entry/Batch/Report, worksRows, NO_JOURNEY_YET, nightlyPlan, walkVerdict, nightlyReport, previousNight and a nightly overload of walkPlan. `typecheck.mjs`: no new type errors (15 known).
* "Verdict treats journeys with held steps as passing": real (P-405: a HELD line is never green). Fixed: walkVerdict gives `FAIL (held)` for any HELD step; T23 covers it.
* "Batch timeout can prevent all journeys from being walked": real (walk.mjs may run up to 40 min; 4 hung walks pass 150 min). Fixed in 7b26a0cd1 (the tech lead applied the lane's `product/qa/reviews/claude-determined-cerf-wcuc1u.patch`, which also updates check-select-suites.sh's nightly.yml expectation): each walk capped at 15 min by `timeout`, job limit 330 min (20 x 15 + set-up), plus the batch number through env and the walks-report headline counting "no journey yet". `git apply --check` clean; `check_walk_plan.ts` 18/0 with and without it applied.
* `fast` red (check-queue-rules 6 FAIL): this PR's own, fixed in df9b6fce4 (see Checks).

**Review.** Round 1 on ea731b37d: Changes (2 Important: uploads not overwriting on a re-run; "previous night" counted any run and fell back across gaps). Both fixed in 8013f6ba7: `overwrite: true` on every fixed-name upload; new `walk-plan.mjs previous-night` (T25) takes only the newest scheduled run, 12-36 h old, no fall-back; one server log per walk; a marker so results always upload. Round 2: `Reviewer: Approve 8013f6ba7ea20c12a343424840269f0deb4ccf31`. Round 3 (Lead 26's ruling, 448cd940d): Approve, 0 Important. Round 4 (the CI fix, df9b6fce4): Changes, 1 Important (W18 vacuous), fixed in 81e942722. Round 5 (448cd940d..7b26a0cd1): Approve. `fast` then flagged a hidden && list in the walks loop (ci-and-lists, P-376 (3)); the tech lead applied the lane's second patch (one command per line) as 5030548730. Round 6 (7b26a0cd1..5030548730): `Reviewer: Approve 5030548730a969f17133ad094ace8f1b70f70069`. nightly.yml unchanged since 8013f6ba7. Open Nits, for a follow-up: the walks-report headline should add "N no journey yet" (nightly.yml); N1 age measured at report time (a 20 h late schedule shows red-twice a night late, never lost); N2 `${{ matrix.b.batch }}` in run: (a number walk-plan writes; env would be tidier). Pre-existing: nightly's `cache: npm` (#2133 class), a later row for nightly as a whole. 

**Checks (this head).**
* `node studio/tools/walk-plan.mjs selftest`: PASS, T1-T26 hold (exit 0).
* `tsx studio/tests/check_walk_plan.ts`: 19 passed, 0 failed (exit 0; W18a pins Lead 26's 14 rows and fails if the list is emptied or unwired, review round 4); W18 = Lead 26's ruling (the 14 listed, a made-up new Works row with no journey still a FAIL). W15/W18 run on a capabilities table built from the tree's journeys, never the live `qa/CAPABILITIES.md` (a suite reading it made every qa verdict PR "code": `fast` red, fixed in df9b6fce4).
* `check-queue-rules.py` 107/0; `check-gate-b.mjs` 236/0 (both red before df9b6fce4 for that reason); `select-suites.mjs` on a CAPABILITIES.md change: smoke only.
* `tsx studio/tests/check_pf8r_nightly_job.ts`: 6/6 (exit 0). `test-spd-2.sh`: 103 passed (exit 0).
* nightly.yml parses (PyYAML); action pins are the ones already used in this repository.

Mutation: removing `st=1` from the walks loop's verdict line, or adding `continue-on-error` to the walks job, turns W16 red; changing walkVerdict to ignore `fail` turns T23 and W17 red; skipping rows with no journey in nightlyPlan turns T21 and W15 red.

Explainer: not needed (pipeline only; no screen, no capability Status change).

Duplicate check: searched open PRs and branches for "nightly walks", "walk-plan nightly", "QA-J1", BACKLOG*.md, qa/BUGS.md; found only #5085 (the Lead's records PR recording P-919), none building it.

Docs read: GitHub Actions upload-artifact@v4 / download-artifact@v4 (pattern, merge-multiple) and `gh run download -n` (https://github.com/actions/download-artifact, https://cli.github.com/manual/gh_run_download); no new library API in code.

On the demo: nothing changes at :4400 (pipeline only). After the merge the Lead or the desk dispatches one nightly run; I do not.

Cost: US$0 (public repository, GitHub's runners; live AI off; no paid AI). About 80 journeys x 2-4 min on 4 machines a night.

**Questions for the tech lead.** (the nightly.yml / stop-hook question is answered by Lead 26: the file at 8013f6ba7 stands.)
1. Results as an artifact (above), not a commit to `qa/walks-nightly.json`: recommend keeping it so (no write token on a scheduled job). If you want the file in the repository, a follow-up PR can have the report job open a records PR instead.
2. "Red 2 nights running" counts nightly runs that produced a walks-nightly artifact, so a full-set dispatch the same day counts as a night. Recommend accepting that (dispatches of the full set are rare).

Founder merges (pipeline file).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTeS7esqCb1YqQHomn
