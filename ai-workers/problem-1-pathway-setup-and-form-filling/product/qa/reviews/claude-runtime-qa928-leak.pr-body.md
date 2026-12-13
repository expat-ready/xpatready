Title: runtime: QA928-PF28-LEAK — the input sweep's row counts leave out the Integrations job's table

No migration; no shared contract changed. Test-only: `tests/check_pf28_inputs.ts`.

## Explainer
What changed: the input sweep (`check_pf28_inputs.ts`) no longer counts the Integrations status table (`plat_system_integration`) when it checks that its probes stored nothing, and it gains two steps that prove why that is safe.
Why: QA-928 (Major, bug in the test). In pr-suites run 48124763998 the first try printed `plat_system_integration 0→11` and failed (and DW2, which reads the same count); the retry was green. The cause is neither a probe nor another suite: it is the copy's own Integrations check job (PF-119, every 5 minutes), which writes one row per outside service (11 on a local copy). On a fresh copy the table is empty until the job's first run; when that run falls between the sweep's two counts, the sweep reads it as a probe that stored. The retry was green because the rows were already there (the job overwrites them, so the count stays 11).
What could break: a probe that really wrote `plat_system_integration` would no longer show in the row counts. The new pass step closes that: it fails if any file but `platform/integrations/checks.ts` writes the table, or if anything but the job's handler runs `integrations.runAll()`.

## What and why
QA928-PF28-LEAK. The row offered two causes; the evidence shows a third that is the row's "second writer between `before` and the count":
* On the isolated copy started at 04:46 UTC, `select count(*) from plat_system_integration` was 0 after run 1 (04:49:57) and 11 after run 2 (04:51:38), which spanned the 04:50 job tick; no request in between.
* The table's only writer is `Integrations.runAll` (`api/src/platform/integrations/checks.ts`, upsert per service), and its only caller is the job handler in `api/src/features/platform-integrations.ts` (`jobs.handle(INTEGRATIONS_QUEUE, …)`, cron `*/5 * * * *`). No route calls it.
So no route is fixed and no allow-list line is removed (none named this table). The count is scoped by leaving the job-written table out, as `msg_firm` already is, with its reason in the comment.

## Plan
1. Fail step that forces the cause on main's counting (done). 2. Leave the table out of the counts (`NOT_COUNTED`), with the static writer proof (done). 3. 10 runs on one isolated copy (done, 10 PASS 0 FAIL). 4. Opus reviewer on the head. 5. After merge: the next 5 pr-suites runs, ids posted on this PR.

## Done when (the row's own words); stop after 3 tries
A new fail step forces the cause (the probe that stores, or a second writer between `before` and the count at :285) and FAILS on main 96c929c9b; after the fix `check_pf28_inputs.ts` exits 0 on 10 runs in a row on one isolated copy with "row counts are unchanged" true each time, and the next 5 pr-suites runs show no first-try failure of it (run ids in the PR). Serves: R1.10's input rule (PF-28), merge flow (P-214).

## Checks and results
* **Fail step on main's counting:** `PF-28 QA-928 fail: the Integrations check job writing between the two counts (run 48124763998) does not read as a probe that stored` writes one row as the job does between two counts. With main 96c929c9b's counted tables (the test with only `NOT_COUNTED` set back to main's two tables): `FAIL … ["plat_system_integration 0→1"]`, 53/54 passed, exit 1. With the fix: PASS.
* **Writer proof** (`writerProof`, per method since review round 1, I1): every write of the table in `checks.ts` (a Prisma write verb on `platSystemIntegration`, or the table's name in raw SQL) lies inside `Integrations.runAll`'s body; no other file in `api/src` names the table or its delegate; the only `.runAll(` call is the job's handler line. `PF-28 QA-928 pass: plat_system_integration's one writer is Integrations.runAll …` → PASS `[]`. `PF-28 QA-928 fail (review I1): …` plants three mutations, each refused: a `checkNow` method in `checks.ts` that upserts the table ("a write outside runAll"), `svc.runAll()` in `routes.ts` ("runAll callers"), the delegate aliased in `routes.ts` ("names the table").
* **10 runs in a row on one isolated copy** (at 6e8553267; round 1's fix changed only the static writer proof and the cleanup's `finally`, not the counts; re-run once after it on a fresh copy: exit 0, 55/55) (`runtime_qa928` on :4491, one database for all 10, 04:58-05:17 UTC): **10 PASS, 0 FAIL**; each exit 0, 54/54, and "PF-28 (b) pass: the PF/FO tables' row counts are unchanged after every probe" PASS each time. Run 1 spanned the copy's first Integrations job tick (integration rows 0→11 during the sweep), the exact case of run 48124763998, and still passed; runs 2-10 11→11. The server process was restarted between runs (`isolated.sh restart`: same database and files, new process): run back to back on one process, the public sign-up and booking doors answer 429 from their in-memory per-IP limits (sign-up: 10 per 10 minutes), which CI never meets (one sweep per copy). Before the restarts, 6 back-to-back runs also kept "row counts are unchanged" PASS each time, including the one that spanned the first job tick, and failed only on those 429s.
* **Suites:** `run-suites.sh --changed origin/main..HEAD` exit 0 at 23086097c (54/54) and again after round 1's fix (`check_pf28_inputs.ts` 55/55; `check_screen01_api.ts` quarantined, P-205). `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` exit 0 (413, unchanged).
* **Next 5 pr-suites runs:** after merge; the run ids go on this PR as a comment.

Mutation: NOT_COUNTED without plat_system_integration (main's counting) -> "PF-28 QA-928 fail: the Integrations check job writing between the two counts …" fails (exit 1)
Mutation: integrations/routes.ts also calls platSystemIntegration.deleteMany() -> "PF-28 QA-928 pass: plat_system_integration's one writer is Integrations.runAll …" fails, writers lists routes.ts (exit 1, at 23086097c)
Mutation: checks.ts gains checkNow() upserting the table (a route could call it; review I1) -> writerProof names "a write outside runAll"; planted in the test's own fail step, which passes only because it is refused
Mutation: a second runAll caller under another name (svc.runAll()) or the delegate aliased in another file -> writerProof names "runAll callers" / "names the table" (same fail step)

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (QA928, PF28-LEAK, plat_system_integration), open PRs (title, branch, body: QA928, QA-928, PF28-LEAK), remote branches (qa928, leak; the pf28 branches are the PF-28 parts, not this leak), main's code (plat_system_integration writers); none. The row's own Dup notes (SA4-TAXNUM, RETRY-FIX #6543) do not touch this.
Docs read: none (no new library API)

On the demo: nothing changes (test only).
Cost: US$0, no model call.

## Review
Round 1 (23086097c): Changes. I1 (the writer proof was per file, so a second writing method in checks.ts passed): fixed, per-method proof and its fail step. n1 (cleanup not in finally): fixed. Pre-existing p1 (other jobs, e.g. the messages and scan sweeps, write counted tables when they have work): not seen on a fresh copy in 16 runs here; the 5 post-merge pr-suites runs are the gate; see Questions.

## Questions
Question for the tech lead: review p1 notes that other scheduled jobs (messages sweep every minute, scan sweep, at-risk sweep, billing sweeps) write counted tables when they have work; none fired in 16 runs here. My recommendation: no new row now; if any of the next 5 pr-suites runs shows a first-try leak on another table, a row to pause the job runner during the sweep.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovPGyaqqFEguB4FqJ7
