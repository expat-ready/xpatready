# PF-20f round 1 review: the automation engine's part-1 follow-ups (R1.36 "Simple automation, message many with consent")

**1 Important, 3 Nit, 0 Pre-existing.** Not a risky PR (no money, permissions, schema or CI; Lead 18: no breaker).

Reviewed head `0073ec6a3663a8d86d113e79af97924836dc1f53` (branch `claude/nifty-heisenberg-kfm66t`). Diff `d6413ce7d..0073ec6a3`: `engine.ts`, `registry.ts`, `tests/check_pf20_engine.ts`, `MODULE.rows/PF-20f.md`. Checked against task-spec PF-20f (Done when n1-n4, n6), AG-2-31 (follow-up recipes: who is enrolled, what ends a run), AG-2-33 (consent checked at send), AG-2-59 (imported people stay quiet), root `REVIEW.md` and the judgement rules. No screen, so screen-review applies only to code, rules and tests. The journey score covers the engine's scripted journeys, as in #3646's round 2.

**What I ran (at 0073ec6a3):**
* `run-suites.sh --only "check_pf20_engine.ts check_pf19b_sending.ts check_pf12_walls.ts"`: 57/0, 42/0 and 110/0, exit 0.
* `check_aud_values.ts` (14/0) and `check_case_feed.ts` (42/42). These sweep every audit caller for before/after and the area entity.
* A probe: a copy of the pf20 suite with one extra block, kept in the scratchpad (`probe.mts`), never in the repository. It is the Important below.
* Two mutations on copies of `engine.ts`:
  * m1, the Conductor's run lock removed (`engine.ts:249`): the suite dies on `40P01 deadlock detected`. This confirms the builder's n2 mutation.
  * m2, `#lockRunning` without `FOR UPDATE`/`ORDER BY` (`engine.ts:207-210`): "n2 fail" goes red with 40P01, 56/1.

## Important

**I1. n1 (switch-off withdraws a message held by the daily limit) is not met when the held step is the run's last step. The same race still sends the message after the switch-off.** Bug class: missed case / incomplete fix. The fix treats the symptom, not the root cause.
* **Cause:** `engine.ts:216-217`. `#endRuns` reaches handed steps only through runs that are still `RUNNING`, and returns early when there are none. `engine.ts:223` reads `SUCCESS` steps only of those runs.
* **What happens:**
  1. The Conductor sends a recipe's last step (or its only step) while holding the run lock.
  2. It finishes the run (`engine.ts:265-267`, ENDED "last step done") and commits.
  3. The switch-off's `FOR UPDATE … state = 'RUNNING'` re-checks the row, now ENDED, and drops it. `runs` is empty and nothing is withdrawn.
* **Reproduced** with the suite's own `test.bare` (one SERVICE step) and `slowSend(1000)`, off 0.3 s in:
  * `PROBE race last step SUCCESS {"endedRuns":0,"cancelledSteps":0} [["QUEUED",null]]`
  * after the limit lifts: `[["SENT",null]]`.
  * The same holds without a race (step finished, then off): `SENT`.
* **Why the tests miss it:** "n1 fail/pass" (`tests/check_pf20_engine.ts:274-286`) uses the two-step `test.race`, so the run stays RUNNING. The case the PR body describes ("a step sent meanwhile is seen and its message … is withdrawn") is proved only for a step that is not last. The four lead recipes have one to three steps, so every run's last step can hit this.
* **Already on main:** the no-race part was in the base too. The race part is exactly the miss n1 was raised for.
* **The run lock is what drops it:** with m2 (no run lock) the race case was withdrawn (`SUPPRESSED "CANCELLED: recipe switched off"`), because the unlocked read still saw the run RUNNING.
* **Fix:** for a switch-off (`{ recipeId }`), do not return early on no running runs. After the run locks, look for handed steps across the recipe's runs whatever their state (`auto_step_run` join `auto_run` on `recipe_id`, `state = 'SUCCESS'`, `outbox_id IS NOT NULL`). Bound it, for example to steps done in the last few days. Pass them to `withdrawQueued`, which already leaves sent rows alone, and count them in `cancelledSteps`.
* **Test, failing first:** a one-step recipe, its message held by the daily limit, switched off (a) during the send and (b) after the run finished. Each must end `SUPPRESSED "CANCELLED: recipe switched off"`, `endedRuns 0`, `cancelledSteps 1`, and never SENT.
* The Lead accepted n1 as built. This case is not in the PR body, so the Lead may also resolve it with a one-line reason or an X-row.

## Nit
* **N1.** `engine.ts:125`: `setOn` cancels only `stepJobKey`, not `stepDueJobKey`. The PR body says "Ending a run cancels both jobs". Today the left job is harmless: it finds the step CANCELLED and returns. Bug class: claim wider than the code. Fix: `await this.cancelJobs(out.cancelled)`.
* **N2.** `engine.ts:183-184` with `:234`: `endRunsFor`'s free `reason` goes unchecked into the run-end audit summary (max 600 characters, `ports/audit.ts`). A long reason throws a ZodError and rolls back the caller's whole transaction. Bug class: unbounded input. Fix: check `reason` up front (short words, as `EnrolShape` does) or slice the summary as the skip line does (`:258`).
* **N3.** `engine.ts:200`: the quiet check is fail-closed only when no check is registered. A check that resolves `undefined` or `null` (for example a person row not found) reads as "not quiet". Bug class: fail-open on a falsy answer. Fix: `=== false ? null : STEP_REASON.QUIET`, so only an explicit "not quiet" sends.

## Done when, line by line
| Line | Proved by | Holds? |
|---|---|---|
| n1 | "n1 fail/pass" `:284-286`; mutation red (builder) | Only for a step that is not last (I1) |
| n2, 50 repeats | "n2 fail/pass" `:309-310`; m1 and m2 red (mine) | Yes for a switch-off against the Conductor. "Runs in id order" is not exercised: each switch-off in n2 ends one run. This is harmless today, since one running run per recipe and person means two lockers share at most one row |
| n3 | `:319-338`: early job → `:due` job at its time → sends; the `:due` job early again throws; `endRunsFor`+`cancelJobs` cancels it | Yes. The key is in pg-boss's envelope (`pgboss-jobs.ts:53`), so `j.key` is real outside the fake |
| n4 | `:344-353` | Yes (test-only, as the part-1 code) |
| n6 xr_app and walls | `:400-415` (`current_user` = xr_app; no firm → row rule refuses; firm B sees none) | Yes |
| n6 quiet | `:363-377`: refused in both a marketing and a service recipe; skipped at step time; no check → refused | Yes, against the requirement text (below) |
| n6 audit | `:383-390` plus `check_aud_values` | Yes. Actor: `by` for enrol and the switch-off's run ends, `system:automation` for the Conductor and `endRunsFor`. `before`/`after` on each line; detail has ids only |

**The quiet rule (no Lead ruling yet):** the builder is right on the requirement text. AG-2-59 rule 2 says no client-facing action reaches a quiet record, "not the new-lead recipe, any other recipe". Rule 17 says the skip applies when "the person it goes to is quiet". AG-2-31 rule 4 says "a quiet person is never enrolled in a client-facing step", and its §11 says "Given a quiet person, then no step is sent". Every Release 1 step is a message to the person, so refusing service recipes too follows the source (AGENTS rule 2). The row's "but is in a service one" should be corrected.

**Lock order, every path:**
* The Conductor locks run, then step (`:247-250`). `#endRuns` locks runs in id order, then updates steps, then outbox rows (`withdrawQueued`), then runs. `setOn` locks recipe, then runs. `enrol` locks recipe FOR SHARE, then writes new rows.
* The messages side never touches automation rows. `send` takes a per-key advisory lock and inserts. `deliverFirm` takes outbox row, then send counter. `withdrawQueued` takes outbox rows only. I found no cycle.
* `endRunsFor` inside a caller's transaction is safe with today's paths. The Conductor locks no consent, lead or person row; `allows` is a plain read.

## Questions (left-out work, P-582)
1. **The lock order `endRunsFor`'s callers must keep** (FO-12b adds the first caller): call it before taking row locks the Conductor's path takes (outbox rows, or a person row if FO_PERSON's quiet check ever locks one). Recommendation: one line in its doc comment with FO-12b.
2. **An "Ask me first" step for a quiet person** goes to AWAITING_APPROVAL (`:275` comes before the quiet check at `:277`). Part 2's approval must re-check quiet before it sends.
3. **n3 with more than about 3.5 minutes of clock skew:** the `:due` job uses up pg-boss's retries (30/60/120 s) and lands in the dead-letter list with its step QUEUED. Part 2's lost-job sweep should also pick up QUEUED steps past their time with no waiting job.
4. **The same gap as I1 for `endRunsFor`** (a goal met after the last step was handed but held). Recommendation: the Lead decides whether a reply also withdraws a held last message (AG-2-31 rule 8 "a run never keeps going after the goal is met").

## Journey score (reviewer; engine journeys, no screen)
`journey-test-reviewer-pf20f-2026-12-02.md`: **6 of 8 applicable = 7.5/10, below the pass line** (correct data ½ for I1; error recovery ½ because the lost-job sweep is still deferred). Fixing I1 raises it to 8.75.

**Could not check:** pg-boss's real retries and dead-letter path (fake jobs only), any HTTP route (none in this diff), and a screen.

Reviewer: Changes 0073ec6a3663a8d86d113e79af97924836dc1f53

**Verdict: Block** 0073ec6a3663a8d86d113e79af97924836dc1f53. To fix: I1, a switch-off must withdraw a held last-step message (`engine.ts:216-223`), with a failing test first.

Pack on an isolated copy (builder, 2 Dec): isolated.sh runtime_pf20f 18431 from head 0073ec6a3663a8d86d113e79af97924836dc1f53, health 200, tsx tests/check_pf20_engine.ts 57 passed 0 failed, exit 0, copy stopped.
