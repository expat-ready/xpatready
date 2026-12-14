# Review: claude/runtime-test-waits (TEST-WAITS, records only), round 1

Head reviewed: `5d82c482becf8f68c037392a17b1f33506f7d995` (base origin/main `3bc0a01d70`). Root `REVIEW.md` and
`rules/review-judgement-rules.md` applied. Not a fix PR (records only), so root cause or symptom does not apply.
No screen and no journey here: the journey test (journey-test skill) has nothing to walk on a records-only change, so it gives no score.

**1 Important, 2 Nit, 0 Pre-existing**

## What was checked, independently of the body
* **Scope (rule 12):** `git diff --stat origin/main..5d82c482be` shows 3 files: 7 rows out of `qa/BUGS.md` (7 deletions, nothing
  else), 7 rows into `qa/BUGS-CLOSED.md`, and the PR body. No app or test code.
* **Columns kept:** for all 7 rows, the Type · Severity, Capability and Found cells in `BUGS-CLOSED.md` are byte-identical to
  the rows in `git show origin/main:…/qa/BUGS.md` (compared field by field with a script). The "What happens", Lane and
  Status cells are replaced by the closed table's "Closed on" and "How it was retested", as that table's header defines.
* **Each check on this commit waits on a condition, not a retry or a sleep alone:**
  * QA-814, `check_fo7s5_statements_browser.ts:132-137`: the panel `waitFor` detached, then `waitForFunction` until
    `document.activeElement` has `data-send-statement` (5 s). Addresses the row's race (focus read before the close finishes).
  * QA-815, `check_w1_structure_browser.cjs:213-216`: `waitFor({state:"detached"})` on the used Undo (5 s), the result
    counted in the step. Addresses the row's race (page read before the used Undo is removed).
  * QA-752, `check_aud4s_activity_log_browser.ts:408-411`: waits for the export refusal to detach and `waitForFunction`
    for the status words to be empty (10 s each), instead of `settled()` alone. This is exactly the fix the row asked for.
  * QA-753, `check_fo8_prospect_won.ts:6-11`: the usage line starts the copy with `PROSPECT_WON_POLL_MS=3600000`.
    It reaches CI: `run-suites.sh:404` takes the first line naming `studio/tests/check_fo8_prospect_won.ts` (line 11),
    and the regex at `run-suites.sh:417` matched it when I ran it here (`env= PROSPECT_WON_POLL_MS=3600000`, tool `tsx`).
    `run-suites.sh:424` passes it to `isolated.sh start`, which puts it in the server's environment
    (`isolated.sh:90`), and `api/src/case-clients/live.ts:26` reads it (clamped to 1 hour at most). The check is not on
    the skip or quarantine lists; `pr-suites-quarantine.txt:13-15` records its earlier exit (fix 843d2d3b5, no first-try
    failure since). This removes the cause, so a condition wait is not needed.
  * QA-624, `check_c83_review_browser.cjs:146-154`: a double animation frame so the focus scroll lands before Tab, then one
    auto-waiting `getByRole("tooltip").filter({hasText})…waitFor` instead of `waitFor` followed by a second `innerText`.
    Addresses the row's two-call read.
  * QA-515 and QA-519, `check_forms_qa206_name_browser.cjs`: the wait is at **lines 86-88** (the first panel detached, then
    a bounded 30 s poll until exactly one "Unnamed section" row is left) before the second part is opened; line 99 waits
    20 s for the "joins" words. Lines 76-77 hold every `GET /api/review/proposals` 1.5 s on every run, so the stale list
    that caused the "joins" timeout is forced each run. This covers QA-519's timeout (the same `getByText` wait at old
    line 85, failing on a loaded shard) and QA-314's. QA-515 names only "TimeoutError after its setup lines passed" and its
    first-try log is not kept, so tying it to the same step is an inference; but its own Status ("retest on the next run
    that shows it green on the 1st try three times") is met by the PR's 3 first-try runs.
* **My own run (ports 4436 only, started and stopped in one command):** `isolated.sh rv_qa206 4436 start && CPU=4 node
  studio/tests/check_forms_qa206_name_browser.cjs 4436 xr_studio_rv_qa206` gave 16 passed, 0 failed, exit 0, with the CPU
  throttled 4x and the 1.5 s hold; copy stopped after (nothing listening on 4436).
* **Open PRs:** #6884 (open) closes QA-314, QA-929 and QA-931 among 19 rows; #6898 (open) closes QA-514 as Superseded among
  25 rows. Neither touches any of this PR's 7 rows (checked against each PR's `BUGS*.md` patch). The body's table is right on these.

## Findings

1. **Important · claim the code does not show (wrong evidence statement).** `qa/BUGS-CLOSED.md` rows QA-515 and QA-519
   (lines 12-13) and the body's QA-515 row say the qa206 check "runs with CPU throttled 4x" / is waited for "against the
   held 1.5 s list read and 4x CPU throttle **on every run**". The code throttles only when `CPU` is set
   (`check_forms_qa206_name_browser.cjs:25`, `if (Number(process.env.CPU) > 1)`); the usage line (line 8) does not set it,
   nothing in `.github/` or `run-suites.sh` sets it, and the body says the 3 runs used the usage-line settings, so none of
   the 3 proving runs was throttled. Two smaller misstatements in the same text: the rows cite lines 24 and 73-78 (the
   throttle switch and the hold) as the wait, but the wait is lines 86-88; and aa40113201 is called "QA-314's fix", while
   its own commit message says the race was fixed on main on 20 Nov and aa40113201 only adds the forcing hold.
   **Fix:** in both rows and the body, say "the 1.5 s hold on every run (lines 76-77); the wait is lines 86-88 (fixed on
   20 Nov; aa40113201 forces the race each run); with CPU=4 it also passed (reviewer run, 16/0)". Or run CPU=4 three times
   yourself and cite those runs. Either way, drop "CPU 4x on every run".

2. **Nit · wrong line cited.** The QA-624 row and the body cite `check_c83_review_browser.cjs` "line 152", which is the
   comment; the auto-waiting read is line 154 (with the scroll settle at line 146). **Fix:** cite 146 and 154.

3. **Nit · inference stated as fact.** The QA-515 row says "the same TimeoutError this row names", but QA-515's text does not
   name a step and its first-try log (`suite-retries-7`) is not kept. **Fix:** add "step not named in the row; closed on its
   own retest rule (three first-try greens)".

## Questions (left-out work, P-582)
* QA-314 (Major) stays open in `qa/BUGS.md` until #6884 merges; these two rows rest on the same wait. If #6884 is
  changed or dropped, QA-515 and QA-519 should be looked at again with it.
* The body's Question 1 (parked branch `claude/runtime-minor-batch-r3`, and `check_runtime_r1c.cjs` failing on a fresh
  copy for QA-1146) needs a row from the tech lead; this PR rightly does not act on it.

## Verdict
Changes: one open Important (finding 1). It is a wording fix in two rows and the body; no test or code change is needed.
Findings 2 and 3 can be fixed in the same push.

Reviewer: Changes 5d82c482becf8f68c037392a17b1f33506f7d995

---

# Round 2 (diff only)

Head reviewed: `06417372adc3b152b84f9e6edde7ae8f247cdb44`. Read only `git diff 5d82c482be..06417372ad` (REVIEW.md §6):
`qa/BUGS-CLOSED.md` (rows QA-624, QA-515 and QA-519 reworded), the PR body, and this review file committed as written.
No test, app or `qa/BUGS.md` change; the Type, Capability and Found cells of the three edited rows are unchanged.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round)

* **Finding 1 (Important): fixed.** QA-515 and QA-519 now cite the wait (`check_forms_qa206_name_browser.cjs:86-88`), the
  hold (76-77) and Enter on Accept (98), which match the file. They date the race fix to 20 Nov and give aa40113201 only as
  the hold. The "CPU 4x on every run" claim is gone from the rows and the body. The CPU=4 pass is given as the reviewer's
  single run (16/0, exit 0), which is what was run.
* **Finding 2 (Nit): fixed.** QA-624 and the body cite lines 146 and 154.
* **Finding 3 (Nit): fixed.** QA-515 says it names no step, kept no log, and closes on its own rule (three first-try greens).
* The body's new round-1 answers paragraph matches the findings above. Its "Stop after 3 tries (2 used)" is consistent with
  one fix round. Its line "`run-suites.sh --changed origin/main..HEAD` on 5d82c482be: exit 0" is the builder's own run; I
  did not re-run it, and it does not change the closure evidence.

## Verdict
Approve: no open Important; both Nits fixed. Not a risky PR (records only, REVIEW.md §5).

Reviewer: Approve 06417372adc3b152b84f9e6edde7ae8f247cdb44
