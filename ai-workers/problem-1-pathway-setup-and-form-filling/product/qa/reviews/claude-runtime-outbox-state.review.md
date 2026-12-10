# Review: OPS-OUTBOX, read-only outbox-state tool (branch claude/runtime-outbox-state)

Round 1 (full review) of head `d5b4282343ff52796484059f2ed0cfebc4aeb2f9`, done by an independent reviewer under `REVIEW.md`.
Diff: `git diff origin/main...HEAD`, three new files: `prototype/studio/tools/outbox-state.ts`,
`prototype/studio/tests/check_ops_outbox_state.ts`, `product/qa/reviews/claude-runtime-outbox-state.pr-body.md`.
Risky PR (REVIEW.md §5)? No. It touches no money, permissions, sign-in, schema, migration, CI or merge rules. It is a read-only tool and its test.

**0 Important, 3 Nit, 0 Pre-existing**

## What I ran
* The test as the brief says (from `prototype/studio`):
  `node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_ops_outbox_state.ts` gave **13 passed, 0 failed, exit 0** in about 11 s.
  The scratch database was made and dropped.
* Mutation runs. Each mutation went into a throwaway detached worktree of this commit (nothing in the PR was edited), then the same test ran:

| Mutation of `tools/outbox-state.ts` | Result |
|---|---|
| exit code always 0 (`process.exitCode = 0`) | **caught** (12/1: "as a process") |
| error line removed | **caught** (12/1: "a job whose handler threw") |
| job SELECT's firm condition removed | **caught** (the SELECT breaks), but see the PR body's own note on the firm match |
| `firmScope` removed from both msg reads **and** `withFirm` removed | **caught** (11/2: "another firm's id", "as a process") |
| `firmScope` where removed only | survives: the row-level wall alone still hides firm B's row (it is a second layer, not a gap) |
| `withFirm` removed only | survives: the `firmScope` where alone still hides it (the same) |
| `retry ${retry_count} of ${retry_limit}` hard-coded to `retry 0 of 0` | **survives**: Nit 1 |
| `maskText` dropped on `state_reason` | **survives**: Nit 2 |
| `maskText` dropped on the job key | survives (the key is `msg.send:<firm>:<outbox>`, ids only, see `messages.ts:241`, so this is harmless) |
| `default_transaction_read_only=on` dropped | survives (the tool sends no write; the before/after snapshot shows nothing changed) |

## Checks the tech lead asked for
* **SQL against pg-boss 12.38.0** (`node_modules/pg-boss/package.json`). The `job` table, `retry_count`, `retry_limit`, `created_on`, `start_after`, `started_on`, `completed_on`, `data` and `output` are the columns `jobs/stuck-check.ts:29-34` already reads.
  The match `data->'payload'->>'outboxId'` and the envelope `firmId` follow the envelope `{key, firmId, payload}` (`pgboss-jobs.ts:53,262`) and the firm send's enqueue (`messages.ts:241`).
  `output->>'name'` and `output->>'message'` read pg-boss's stored `{name, message, stack}`; the stack is never read.
  The schema name passes `ident()` as in stuck-check. Proven against a real runner: the test's job comes from `PgBossJobs` (not a hand-written row) and is found with state `failed`.
* **The firm wall.** `msg_outbox` and `msg_event` are read only through `Db` (`walledPool` → `appDatabaseUrl`, which is the app role) inside `withFirm`, with `firmScope` on both wheres (`outbox-state.ts:61-66`).
  With both removed, the "another firm" cases fail, and either layer alone holds. So the wall really applies through the app role in this test, not only by the where clause.
  The pg-boss read uses `DATABASE_URL` directly, the same URL the job runner uses (`platform-jobs.ts:45`). That table has no firm wall; the tool's own firm condition and the prior row gate cover it.
  The staging target is a firm row: the first-Owner mail goes through `MessagesMail.sendIn` with a firm (`mail.ts:78`), so `--firm <id>` will find it.
* **Nothing personal printed.** The tool never selects `address`, the rendered file, the subject or the body. The error message, its name, `state_reason` and the key all pass `maskText`, which masks before it cuts, so a cut can never leave half an address.
  The test plants addresses in every row and in the thrown error, plus a subject, body words and a link, and scans everything printed: the function's lines and the process runs' stdout and stderr.
* **Read-only.** There are SELECTs only. The pg-boss pool is also opened with `default_transaction_read_only=on`. The test compares `msg_outbox` (state, reason, updated_at) and the job table (count, id, state) before and after every run.
* **Exit codes.** 0 found, 2 not found or another firm's row, 2 usage (as `tools/first-owner.ts:47` does), 1 any thrown error (masked). The process run proves 0, 2 and usage 2.
* **Done-when lines.**
  * (1) QUEUED, SUPPRESSED and FAILED print their state and reason: proved.
  * (2) A thrown handler error prints `failed`, the retry count and the error name: proved, but the retry value is weakly proved (Nit 1).
  * (3) A planted address fails the test: proved.
  * (4) Another firm's id prints not found with exit 2: proved, both in the function and as a process.
  * (5) The staging run after deploy is outside this PR, and the PR body says so.
* **House rules (REVIEW.md §9).** Rule 12 (stage paths by name; every file in the diff belongs to the row): `diff --stat` shows the row's files only. The RUNBOOK paragraph is in the tool's header, which is the tech lead's stated deviation, accepted. No names, no cost, no new technology.
* **Journey test.** Not applicable: there is no screen and no person-facing journey. This is a one-off command-line task, so there is no journey score.

## Findings

### Nit 1: the retry count's value is not proved (test proves less than it claims)
`tests/check_ops_outbox_state.ts:89` runs the runner with `retryLimit: 0`, so every job shows `retry 0 of 0`. Hard-coding the printed text to `retry 0 of 0` at `tools/outbox-state.ts:86` still passes all 13 cases.
Done-when line 2 asks for the retry count. The column read is plainly right by inspection, so this does not block.
Fix: give the throwing job one retry (`retryLimit: 1, retryDelay: 0`) and assert `retry 1 of 1` once it settles `failed`.

### Nit 2: masking of `state_reason` is untested (untested guard)
`tools/outbox-state.ts:71` masks `state_reason`, but the planted reasons (`NO_CONSENT: MARKETING`, `send failed`) hold no address, so dropping the mask survives.
Today's writers (`gateReason`, `countRefusal`, `withdrawQueued` in `messages.ts`) write no address, so this is a guard for later.
Fix: plant an address (and a link) in one row's reason, for example the SUPPRESSED one, and assert it prints `<address>`.

### Nit 3: a failed job read hides the row's state (lost diagnostic output)
`tools/outbox-state.ts:68-92` collects the row lines and prints them only after the pg-boss SELECTs succeed, in the CLI at `:103`. If `platform_jobs` cannot be read (for example "no worker ever started", or a permission issue), the run exits 1 with one masked error line, and the row's state, the very thing staging needs, is never printed.
Fix: print the row lines before the job read, or catch the job read and print `messages.send jobs: unreadable (<masked error>)` while keeping exit 1.

## Questions (left-out work, REVIEW.md §1)
1. **Firm-less (PLATFORM_ACCOUNT) outbox rows** are outside the tool: `--firm` is required, and their jobs carry `platform: true` and no `firmId`. The staging invite is a firm row, so the row is met. If sign-up verification mails ever need the same diagnosis, that is a later row.
2. **The queue-counts line** (`messages.send` counts by state, across all firms, `tools/outbox-state.ts:89-90`) is beyond the brief. It prints counts and oldest times only, no ids, and it is useful for telling "no worker" apart. I note it rather than flag it.
3. **The staging step** of the Done-when (the tool prints the invite row's state after deploy) is still to do after merge, and the PR body says so.
4. **The error name is always `Error`**, because `cleanError` in `pgboss-jobs.ts:337-342` rewraps every failure. The PR body raises this as its own question, and I agree it is a separate one-line runtime row if the name ever matters.

**Verdict: Approve** (no open Important).

Reviewer: Approve d5b4282343ff52796484059f2ed0cfebc4aeb2f9

## Round 2

Round 2 (diff only, REVIEW.md §6, P-277 round-2 diff-only rule) of head `4a0e322e32ff5f9f267df0d54868d58594febe71`, by an independent reviewer.
Diff read: `git diff d5b4282343ff52796484059f2ed0cfebc4aeb2f9 4a0e322e32ff5f9f267df0d54868d58594febe71`. It changes four files: the tool, its test, the PR body, and this review file (added with round 1's text).
Risky PR (REVIEW.md §5)? Still no.

**0 Important, 0 Nit, 0 Pre-existing**

### What I ran
* From `prototype/studio`: `node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_ops_outbox_state.ts` gave **14 passed, 0 failed, exit 0** in about 11 s. The scratch database was made and dropped.

### Round 1 nits
* **Nit 1 (retry count not proved): fixed.** The runner now runs with `retryLimit: 1` (`tests/check_ops_outbox_state.ts:40`). The setup case waits for `failed`, which comes only after the one retry. The asserts are now `retry 1 of 1` for the thrown job (in the function at `:78` and as a process at `:101`) and `retry 0 of 1` for the waiting job (`:70`). Round 1's mutation, which hard-coded `retry 0 of 0`, now fails three cases. Hard-coding `1 of 1` fails the QUEUED case. So `retry_count` really is read and printed.
  (A hard-coded `of 1` would still survive, because both jobs share one limit. The column read is plain, so this is not raised.)
* **Nit 2 (`state_reason` masking untested): fixed.** The SUPPRESSED row's reason now carries its planted address (`:48`). The test asserts `state_reason: NO_CONSENT: MARKETING (<address>)` (`:72`), and the final scan for planted text covers it too.
* **Nit 3 (a failed job read hid the row's state): fixed.** `outboxState` builds the row lines first, then calls `jobLines` inside a try (`tools/outbox-state.ts:79-83`). On a failure it appends `messages.send jobs: pg-boss's job table could not be read (<masked name>: <masked message>)` and returns code 1 with every line kept.
  The CLI prints `out.lines`, then sets `process.exitCode = out.code`, so the result is exit 1 with the row's state on stdout. The new case (`:81-85`) throws an error naming a planted address and asserts code 1, `state: FAILED`, `msg_event: 1` and the masked cause with `<address>`. Its lines go into `printed` for the final scan.

### New problems checked (none found)
* **Nothing personal printed.** The new error line masks both the name and the message. The refactor into `jobLines` changes no SELECT column and no mask: the key, the error name and the message still pass `maskText`, and the stack is still never read.
* **Exit codes.** The return type widens to `0 | 1 | 2`. Not found still returns 2 before any job read. A failure in the firm-scoped msg read still throws to the CLI's catch, which gives exit 1. The process case still proves 0, 2 and usage 2. If the counts query fails after the per-job lines, those lines are kept and the failure line follows. That is correct.
* **The refactor.** `jobLines` appends to the same array in the same order as before, so the output for a good read is unchanged. Every earlier case still passes with its earlier regexes, apart from the retry values above.
* **Read-only.** There is no new write. The read-only before/after case still passes.
* The PR body's Done-when and Review lines now match the code and the 14/0 run.

### Journey test
Not applicable, as in round 1: this is a command-line tool, with no screen and no person-facing journey.

**Verdict: Approve** (no open Important; all three round 1 nits fixed).

Reviewer: Approve 4a0e322e32ff5f9f267df0d54868d58594febe71
