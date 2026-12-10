Title: runtime: OPS-OUTBOX — read-only outbox-state tool: why an outbox row never reached SES (R1.1, R1.5)

**OPS-OUTBOX (runtime; R1.1 and R1.5 critical path: the staging first-Owner invitation, outbox af58f337, firm 12f4dec8, written 23:39Z 9 Dec, never reached SES).** Live AI is off. Cost: US$0. No migration, no shared contract changed, no app code changed: one new tool and its test.

## Explainer
What changed: a new one-off command, `tools/outbox-state.ts --firm <firm id> --outbox <outbox id>`, run on staging the same way as `tools/first-owner.ts` (`aws ecs run-task`, the service's own image and settings). It prints one outbox row's state and reason, its times, its delivery events, and every `messages.send` job that names it (state, retry count, times, and the error's name and first 200 characters with addresses and links masked), plus the `messages.send` queue's job counts by state.
Why: the invite's file is in S3, SES saw no attempt, the logs are silent and health says the job queue runs. The silent outcomes (the row SUPPRESSED or FAILED, a handler throw that pg-boss keeps on the job, jobs that no worker ever took) are all in the database, and no tool reads them today. This one names which.
What could break: nothing; it writes nothing (its pg-boss connection is also opened read-only), and it prints no address, subject, body, token or link.

## What and why
* `prototype/studio/tools/outbox-state.ts` (new): `argsOf` (both ids must be UUIDs), `maskText` (addresses → `<address>`, links → `<link>`, cut to 200), `outboxState(reads, args)` (the report and exit code). `msg_outbox` and `msg_event` are read through the app's walled client inside `withFirm` with `firmScope` (another firm's row: not found). pg-boss's job table (`platform_jobs.job`) is read by the tool's own SELECT on `DATABASE_URL`, as the job runner connects; jobs are matched on `data.payload.outboxId` and the envelope's `firmId`. Exit 0 found, 2 not found or usage, 1 an error; if pg-boss's table cannot be read, the row's lines are printed first, then the masked cause, exit 1. The how-to-run note is the file's header (Lead 92: not in `deploy/RUNBOOK-deploy.md`, so this PR needs no founder merge).
* `prototype/studio/tests/check_ops_outbox_state.ts` (new): a scratch database with every migration and the Sample firms; QUEUED, SUPPRESSED and FAILED rows written with planted addresses; the real `PgBossJobs` runner (one retry) with a `messages.send` handler that throws a message naming an address and a link, plus one job waiting for tomorrow.

## Done when; stop after 3 tries on any step
* "a QUEUED, a SUPPRESSED and a FAILED row each print their state and reason": the test's `QUEUED`, `SUPPRESSED`, `FAILED` cases pass.
* "a job whose handler threw prints state `failed`, retry count and error name": case "a job whose handler threw" passes (`state failed, retry 1 of 1` after its one retry, `error: Error: provider refused <address> at <link>`).
* "the output never contains the row's address (a planted address fails the test)": case "no address, body, subject or link is ever printed" scans everything printed (the function's lines and the process runs' stdout and stderr) for every planted address, subject/body words and link.
* "another firm's id prints not found, exit 2": cases "another firm's id" (function) and "as a process" (exit 0, exit 2, usage exit 2).
* Also: "read-only" (outbox rows and job table unchanged by every run); "the job read fails" (row lines kept, exit 1); an address planted in a `state_reason` prints `<address>`.
* `tsx --tsconfig api/tsconfig.json tests/check_ops_outbox_state.ts` → **15 passed, 0 failed, exit 0** (round 1: 13/0 on d5b4282343; 14/0 until the fresh review).
* Then on staging after deploy (Desk 22, row af58f337): the tool prints the invite row's state. Not in this PR.

Mutation: with the job SELECT's `firmId` condition removed the function still passes (one firm owns the jobs here), so the firm match is proven by the row read only: the tool prints jobs only after the firm's own row is found. With `maskText` returning its input (run here): the "handler threw", "maskText" and "never printed" cases fail, 10 passed 3 failed, exit 1.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs ("outbox"), main's code (`grep -rln msg_outbox tools`: none) and qa/BUGS.md; none (Lead 92 the same, 10 Dec 05:4x IST).
Docs read: none (no new library API; pg-boss 12.38.0's job table columns as `jobs/stuck-check.ts` already reads them, and its stored failure output `{name, message, stack}` from `node_modules/pg-boss/dist/manager.js`).
Card unchanged: `tools/` is not in a module card; no entry point, table or invariant of a card changes.

## Path and merge (Lead 93, 10 Dec)
The ready-opener holds `prototype/studio/tools/` as gate files on purpose (tools there run in the cloud with the task's rights), so this PR is marked ready and merged by the founder; the path stays beside `first-owner.ts`. The header now records that invite af58f337 was delivered after about 30-40 minutes, so the tool's first run explains that delay.

## Fresh reviewer (whole head 420381b1c5): Changes, fixed
* **I1 (Important): a job pg-boss failed for a timeout printed no cause.** pg-boss 12.38.0 stores its own expiry as `{"value": {"message": "job timed out"}}` (`dist/plans.js` failJobsByTimeout, and the heartbeat variant), and the tool read only `output.name` and `output.message`. That case fits the invite's 30-40 min delay (two 15-minute expiries). Fix: the SELECT reads both shapes. Fail-first: a new case "a job pg-boss failed for a timeout prints its cause" failed on 420381b1c5 (11 passed, 4 failed with the nits' cases) and passes now.
* Nit 1: an address cut short (no `.tld`) was not masked: `maskText` now masks anything around an `@`; tested.
* Nit 2: bad arguments exited 2 (the not-found code); now 1, as the row's "1 error"; the process case asserts it.
* Suites: `run-suites.sh --changed` (38 chosen) at 420381b1c5: 37 PASS; `check_pf4_identity.ts` FAIL in part B only (`database "xr_studio_pf4" does not exist`: it reads the copy its usage line starts on :4541; this copy had none), and it imports nothing this PR adds. The PR's pr-suites check runs it with its copy.
* Fresh reviewer round 2 (68e79b06884d7f8bf7180c08295cdce8bf213abb, the diff since 420381b1c5): Approve, 0 Important, 0 Nit; 15 passed, 0 failed; this head's test against 420381b1c5's tool: 12 passed, 3 failed (each fix proved). The head after it adds only records.

## Questions for the tech lead
1. pg-boss stores every handler failure as `Error` (`pgboss-jobs.ts` `cleanError` rewraps it), so the error *name* line always says `Error`; the masked message carries the real cause (e.g. ProviderRefused's words). Recommendation: keep as is for this diagnosis; if the name matters later, `cleanError` can keep the original name (a one-line runtime change, its own row).

## Review
* Round 1 (d5b4282343ff52796484059f2ed0cfebc4aeb2f9): Approve, 0 Important, 3 Nit (`qa/reviews/claude-runtime-outbox-state.review.md`). Nit 1 (retry count not really tested): the runner now retries once; asserts `retry 1 of 1` and `retry 0 of 1`. Nit 2 (`state_reason` masking untested): an address planted in a reason prints `<address>`. Nit 3 (a failed pg-boss read lost the row's lines): the row's lines print first, then the masked cause, exit 1; new case. Fixed in 4a0e322e32.
* Round 2 (4a0e322e32ff5f9f267df0d54868d58594febe71, the diff since round 1): Approve, 0 Important, 0 Nit; 14 passed, 0 failed. The head after it adds only this body and the review record.
* Reviewer's Lead questions: firm-less (platform account) outbox rows are outside the tool (the staging invite is a firm row); the all-firms queue-counts line is beyond the brief, counts only; the staging run follows the deploy; the `Error` name (Question 1).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqiAweM6fnus9sMtrK
