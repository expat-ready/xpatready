**What and why.** R1.36 "Simple automation, message many with consent" (map row 36) is built in six parts (#3646's plan). Part 1, the automation engine (PF-20 part 1), merged in #3646. Its round-2 reviewer carried five minors (n1-n4, n6) into part 2, "fixed first, with fail tests", and they were kept only in a PR comment. This PR is row **PF-20f**, those follow-ups. It is part 2's first PR, before FO-12b's four lead recipes.
* **n1 (a held message missed by a switch-off):** ending runs now cancels their steps first and only then reads which steps were handed to the outbox, so a step sent meanwhile is seen and its message, held by the daily limit, is withdrawn. The ended-run count comes from the UPDATE's own result.
* **n2 (a deadlock between a switch-off and an "unsubscribed" end):** every path locks a run before its steps, and runs in id order (`#lockRunning`). The Conductor (the step worker) locks its run, then its step. A switch-off and the Conductor now wait in line, never in a circle.
* **n3 (an early step job used up):** a job that comes before its step's time queues one more job at that time (key `auto.step:<id>:due`; the outbox key stays `auto.step:<id>`). If that one is early too (a few seconds of clock skew), it throws, so the runner retries it. Ending a run cancels both jobs.
* **n4:** tests for the stricter-class rule and the "no steps" refusal (the code was already there).
* **n6:** (a) the engine runs as `xr_app` under PF-12's walls (a test proves it). (b) A quiet person ("Not started", AG-2-59) is enrolled in no recipe, and a person made quiet after enrolment gets no step: SKIPPED "QUIET: not started". The module that owns a kind of person registers its quiet check (`AutomationRegistry.registerQuiet`); a kind with no check is never enrolled and never sent to (fail closed, "quiet state unknown"). (c) One audit line each for an enrolment (`automation.run.enrolled`), a refused quiet enrolment (`automation.enrol.skipped`), a skipped step (`automation.step.skipped`) and a run's end (`automation.run.ended`, with its reason). `enrol`'s `by` must now be an audit actor (`staff:<id>`, `system:<door>`); anything else is refused before any SQL runs.

Item: R1.36. Wave: open (Lead 16's brief: `waves.py allow R1.36` exit 0 at 22:49 IST, 1 Dec).

**Plan (this part).** engine.ts (lock order, #endRuns order, early job, quiet, audit lines) → registry.ts (quiet checks) → tests in `tests/check_pf20_engine.ts`, each with a pass and a fail → mutations, one per fix → review.

**Done when:** `tests/check_pf20_engine.ts` passes each PF-20f line, with a pass and a fail each (n1, n2 over 50 repeats, n3, n4, n6 quiet, xr_app and audit lines), and each fix's test turns red when that fix is removed (Mutation, below). R1.36 as a whole: `walks.yml` journey j_36 exits 0 on main (part 6). Stop after 3 tries on any step and ask the Lead.
Mutation: n2, the Conductor's run lock removed (its step locked before its run) -> check_pf20_engine.ts "n2 fail" and "n2 pass" fail with a real deadlock from updateManyAndReturn (exit 1)
Mutation: n1, the run lock removed and the steps' UPDATE moved back after the withdrawal -> "n1 fail" (the held message stays) and "n1 pass" (cancelledSteps 1, not 2) fail (exit 1)
Mutation: n3, the early job not queued again at its time -> "n3 fail" and "n3 pass" fail (exit 1)
Mutation: n3, the job at its time no longer throws when still early -> "n3 fail (throws so the runner tries again)" fails (exit 1)
Mutation: n3, cancelJobs no longer cancels the job at its time -> "n3 fail: ending a run cancels its step's job at its time too" fails (exit 1)
Mutation: n6, enrolment's quiet check removed -> "n6 fail (AG-2-59 rules 2, 17 …)" fails (exit 1)
Mutation: n6, the step's quiet check removed -> "n6 fail (AG-2-31 rule 5)" fails (exit 1)
Mutation: n6, the run-end audit line removed -> "n6 pass: each enrolment wrote one line …" fails (exit 1)
Mutation: n6, the skip audit line removed -> "n6 fail (AG-2-31 rule 5)" and "n6 pass: each enrolment …" fail (exit 1)
Mutation: n6, the enrolment audit line removed -> "n6 pass: the same person, started, is enrolled" and two audit lines fail (exit 1)
Mutation: review I1, the switch-off's early return restored (no running run → nothing withdrawn) -> "I1 fail" fails (exit 1)
Mutation: none: n4 adds tests only; the stricter-class rule and the no-steps refusal were built and mutation-checked in part 1 (#3646)

**Checks and results** (head: below, in the review line)
* `run-suites.sh --only "check_pf20_engine.ts"` → **62 passed, 0 failed** at 8ee49372c, exit 0 (the 36 before all still pass; 26 new). Round 1 (0073ec6a3): pack on an isolated copy :18431 57/57, exit 0; reviewer Changes, 1 Important (I1), 3 Nits, all fixed in 7d868e0f9 + 8ee49372c. Ten mutations run, each red; graph.mjs --check exit 0; count-any 415 at base and head; module-cards pr PASS.
* tsc over the api project: no error in `platform/automation/`.

**Before and after:** nothing visible (engine only; no route or screen until FO-12b and FO-12s).

**On the demo:** nothing yet (no route; the Automatic messages page comes with part 5).

**Decisions taken within the contracts (founder A574; Lead 18 accepted n1-n3):**
* Review I1: a switch-off also withdraws a held message from a run that already ended, its last step sent ("last step done"). It searches the recipe's runs of the last 14 days (`HELD_WINDOW_DAYS`, Sample). Why: the daily limit holds a message only until the next day's sweep, so 14 days covers a long outage and keeps the search bounded. The withdrawal goes through the messages module's own `withdrawQueued` (no new contract).
* Review N1-N3: the switch-off cancels both job keys. `endRunsFor` refuses a reason that is not one line of 1-200 characters (named, before any SQL). A quiet check counts as "not quiet" only on an explicit false.
* Not decided here (a product question, round-1 question 4): whether a goal met (a reply) should also withdraw a held last message. AG-2-31 rule 8 says "no later step sends"; a step already handed over is not "later". Left as is; for FO-12b.

**Explainer:** an Owner who switches an automatic follow-up off now also stops a message that was being sent at that moment and is waiting on the daily limit. Two things finishing a run at once (the off, and a person unsubscribing) no longer block each other. A step whose job comes early still goes at its time. A person the firm has not started ("Not started", e.g. an import) is never added to a follow-up and never gets one of its messages. Each addition, each skipped message and each run's end is in the Activity log.

**Cost:** US$0 (no model call, no live send; local email adapter, scratch database).

**Context share:** ~45% of this session.

**Questions** (each with my recommendation):
1. **Question for the tech lead: the row's quiet rule differs from its source.** PF-20f's Done when says "a quiet person is not enrolled in a marketing recipe but is in a service one". AG-2-59 rule 2 says a quiet record gets "no client-facing action: not the new-lead recipe, any other recipe" (the new-lead recipe is SERVICE), rule 17 says "a client-facing action is skipped if … the person it goes to is quiet", and AG-2-31 rule 4 says "a quiet person is never enrolled in a client-facing step". Every step of a Release 1 recipe is a message to the person, so I followed the requirement (AGENTS rule 2: the requirement comes first): a quiet person is enrolled in neither, and the test proves both. Recommendation: correct the row's wording. Internal steps (a staff notice), which AG-2-59 rule 3 lets run, come with a later step kind.
2. **n3 differs from the row's "throw":** with pg-boss's retry policy (`DEFAULT_RETRY`: 3 tries, 30 s backoff, at most 1 h), a step job that throws when hours early would end in the dead-letter list, with its step left QUEUED. So the first early job queues one job at the step's time, and only that one throws (skew of seconds). Recommendation: keep it.
3. **This PR does not meet the brief's whole Done when, and should not:** "message-many skips those without it" is FO-12c (part 3, its own tables and breaker), and the routes and recipes are FO-12b. Both stay their own PRs (one row per PR). The consent part of the brief, "a recipe sends at its time only to people with the purpose's consent", is DW1 (from part 1), still green.
4. Fail closed with no quiet check: in the app no module registers one yet (the front office registers FO_PERSON's with FO-12b), so until then the engine enrols no one. Nothing enrols today (no route), so nothing changes for a person. Recommendation: keep it, so FO-12b cannot forget the check.
5. A switch-off of a recipe with many people in it writes one audit line per run that ended (as AG-2-31 rule 8 asks: "each end is logged with its reason"), plus its summary line. A bulk write is for later if the numbers need it.
6. The reviewer round-2 report of #3646 (`review-round2.md`) was to come with part 2's first commit. Only its summary exists (the PR comment on #3646), so it is quoted there and not recreated here.

Duplicate check: read origin/main d6413ce7d (Lead 16, 23:24 IST 1 Dec: no open PR or running lane on this part); searched BACKLOG*.md (PF-20f is the only row holding n1-n6), open PRs (none names PF-20f, R1.36, automation or recipe at 23:3x IST), main's code (`api/src/platform/automation/` only from #3646; no quiet state anywhere in `api/src` or `prisma/schema`), `qa/BUGS.md`; none.

Docs read: none (no new library API; Prisma's `updateManyAndReturn` and `$queryRaw` were already used in this file).

Touch: `api/src/platform/automation/engine.ts`, `api/src/platform/automation/registry.ts`, `tests/check_pf20_engine.ts` (the row's three files only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda5pGJTNjiRf9yAm4hg
