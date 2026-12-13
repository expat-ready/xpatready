# L-PIPE11 STAGING-RESET: review round 1

Head reviewed: `3450c46fef6cae8b726c1c3c1a053874c5f86aaf` (branch `claude/brave-mccarthy-u6hmox`). The diff is
`git diff origin/main..3450c46fef`: `prototype/studio/tools/staging-reset.ts` (new, 202 lines) and
`prototype/studio/tests/check_staging_reset_refusals.ts` (new, 90 lines). No PR was open when I reviewed.
Root `REVIEW.md` applies. Risk: not a risky PR under §5 (no money, permissions, schema, CI or merge rules), although the
tool writes to staging.

**2 Important, 2 Nit, 0 Pre-existing**

Journey test: not applicable. This is a tooling row with no screen, so there is no journey score. The caller agreed this.

## What I checked (independently)
* **The refusals run before any database open or write, in the CLI too.** At module load the only imports are node
  built-ins, a type-only Prisma import and `provincial-streams-load.ts`, which uses fs only. `core.ts`/`Db` is imported
  dynamically (`staging-reset.ts:194`), and only after `stagingResetRefusal` passes at `:192-193`. `stagingReset` checks
  again (`:97-98`) before the steps factory is built. The test proves that no step is built or called for each of the
  three refusals, and that the process exits 2 on `PLATFORM_ENVIRONMENT=production`. I re-ran it: **27 passed, 0 failed,
  exit 0**.
* **Account and role come from ECS's container credentials endpoint.** The code keeps only `RoleArn` (`:75`). The keys
  are never assigned, logged or returned. A parse or network error leaves the value null and the run is refused; nothing
  is printed. `rel.startsWith("/")` keeps the host fixed at 169.254.170.2. A CDK role name in stack `xr-staging`
  (`deploy/cdk/lib/app.ts:15`) contains "staging", and a role in `xr-production` matches `/prod/i`, so check 3 fits the
  real names. With all three checks, one operator mistake is not enough to run on production.
* **The env scrub does not break the loopback server.** `platformConfig()` deletes secret settings from `process.env`
  (`settings.ts:315`). If that ran in the tool's process before `spawn`, `main.ts` under `test` would refuse to start. I
  ran steps a-c on an isolated copy (`rv_pipe11`, :4473) with marker secrets in the environment. The secrets were still
  present after each step, so nothing in a-c loads the configuration.
* **The loopback server binds 127.0.0.1.** `main.ts:263` listens there, and `container-entry.mjs` (the 0.0.0.0:8080
  forward) is not used by the tool. The child gets `STUDIO_PORT` on a free port. A 2 GB task (`service.ts:292`) has room
  for two node processes.
* **Sample data only; nothing emptied or deleted.** `samples/firms.json` holds `sample-firm` and `sample-solo` only.
  `resetSampleFirmSettings` touches those keys only. The staging wall firm `sample-demo` is not touched. No delete call,
  no `/api/demo/*` call (DEMO-OFF, the rule that every `/api/demo/*` route answers 404 off a local copy, Lead 43 on
  #5518). The streams carry official quotes with page, quote and date, and their fact wording is labelled Sample (AGENTS
  rule 4).
* **The dry-run survey reads correctly through the walled `Db` (xr_app, row security).** On the isolated copy it printed
  both Sample firms and five "not released" lines.

## Findings

**I1 (Important): a failure in step d (the streams) is unnamed and drops the lines from steps a-c. The obvious fix would
print the owner database password.**
Bug class: unhandled step failure, and a secret in argv.
* `tools/staging-reset.ts:105`: `await s.streams()` sits outside the per-step `try` that guards a-c (`:101-104`).
  * `loopbackServer` can throw (`:129`, `:135`), and so can `syncSql` (`execFileSync`, `:118`). Either error escapes
    `stagingReset`.
  * The CLI catch (`:200`) prints only `staging reset failed (Error)`, and the lines for a-c are never printed.
* I reproduced this on an isolated copy by making the child server fail to start. The output was
  `staging reset failed (Error)`. The real words, "the service's server stopped while starting (exit 1)", were hidden.
* The header (`:26`) says "1 a step failed (its words name it)". That is not true for step d, and the test covers a
  failure in `frontOffice` only.
* Do not fix this by just moving step d into the same catch: that catch prints `e.message`.
  * `syncSql` embeds `DATABASE_URL` in the `-e` source (`:115`).
  * Node's `execFileSync` error message is `Command failed: <node> -e <code>`. I checked: it includes the full
    connection string within the first 300 characters.
  * On staging, `DATABASE_URL` is the owner's address with its password (`deploy/cdk/lib/service.ts:220`).
* **Fix:**
  1. In the child, read the address from its inherited environment (`process.env.DATABASE_URL`). Then the `-e` text
     holds no secret.
  2. Wrap `s.streams()` like a-c: `FAIL provincial streams: <message>`, exit 1, with a-c's lines kept.
  3. Add a test where `streams` throws, and assert that the earlier lines are kept and the failure is named.

**I2 (Important): the Done-when cannot be met as written, and the PR does not say so.**
Bug class: Done-when unprovable.
* The row's Done-when has three parts:
  1. the reset runs on staging (task id quoted);
  2. "check_qa908_demo_streams against the staging URL passes 8/8";
  3. a test shows each of the three refusals.
* Part 3 is met. Part 1 is by design a by-hand run from main after merge. Part 2 cannot be met by any run of this tool
  without changing the check:
  * `tests/qa/check_qa908_demo_streams.ts:20-22` builds `http://localhost:<port>` and reads through local `psql` by
    database name.
  * `:46-47` signs in through `/api/platform/session/local`. That sign-in exists only under `PLATFORM_IDENTITY=local`,
    which `settings.ts:221` refuses off local.
  * `:43-45` needs a Sample lead owned by `user-R`. This tool adds none, and staging has no Cognito user for `user-R`.
* The builder's proof (`proof.sh`) shows this. It ran under `PLATFORM_ENVIRONMENT=local` / `PLATFORM_IDENTITY=local` and
  inserted the lead by hand with `psql`.
* **Fix (no new scope):** add `product/screens/L-PIPE11/challenge.md` (or the same in the PR body) that:
  * names the three blockers above;
  * proposes Done-when wording the Lead can accept. For example: the tool's `--dry-run` on staging prints the five
    streams "released" (task id quoted), plus the founder's or qa's by-hand Assess on a Sample lead on staging. Or a
    follow-up row for a staging-capable QA-908 check;
  * says that part 1 is pending the by-hand run after merge.

  This is resolved once the Lead's answer, or that recorded challenge, is in place. The code does not need to change for
  I2.

**N1 (Nit): the loopback server is the whole app, not only HTTP.** `staging-reset.ts:19-21, :127`.
Bug class: undocumented side effect.
* `main.ts` also starts the pg-boss job worker (`platform-jobs.ts:49-53`) and the stuck-job cron. While the streams
  load, the one-off task works staging's background jobs (outbox sends and reminders) next to the service.
* pg-boss is built for several workers, and production runs 2 tasks, so this is safe. It is also the opposite of
  `first-owner.ts:10` ("this one-off task runs no job worker").
* Fix: say so in the header.

**N2 (Nit): the "read door" accepts more than reads.** `staging-reset.ts:117`.
Bug class: weak guard.
* `/^\s*select\b/i` admits `select 1; delete …`, and pg's simple query protocol runs both statements.
* The inputs are ids from the repository's files and the app, so this cannot be exploited today.
* Fix: refuse `;`, or run the child's query in a read-only transaction (`options: "-c default_transaction_read_only=on"`).
  Then the guard is true by construction.

## Questions (left-out work, for the Lead)
* **Sample firms on AWS for the first time.** `sample-firm` and `sample-solo`, with their Sample staff and acceptances,
  would appear on staging. `deploy/cdk/lib/service-checks.ts:75` words its rule as "no Sample firms on AWS". It enforces
  that only against the start-up switch `PLATFORM_SAMPLE_SEED`, and `first-owner.ts` already adds `sample-demo` by hand.
  The row asks for "the Sample firm data", so this is in scope. Please confirm that the CDK rule means the switch only,
  so the next reader does not see a contradiction.
* **The row's "Deletes" line.** It says "the PR says so": the Mac demo's reset becomes an offline backup only, with no
  second staging reset path. The PR body should carry that line.

## Verdict
Open: I1 and I2.
To fix:
* **I1:** read the address from the environment in the child, not the `-e` text. Catch and name a step-d failure, keeping
  the earlier lines. Add a test where `streams` throws.
* **I2:** record the Done-when challenge: part 2 cannot reach staging as written. Propose wording, and state that part 1
  is the by-hand run after merge.

Reviewer: Changes 3450c46fef6cae8b726c1c3c1a053874c5f86aaf

**Verdict: Block**

---

# Round 2 (diff only)

Diff read: `git diff 3450c46fef..e04c88f817af7dd565de419db40ff503fe2dccfc` only (REVIEW.md §6). Head:
`e04c88f817af7dd565de419db40ff503fe2dccfc`.

**0 Important, 1 Nit, 0 Pre-existing** (new in this round; round 1's I1 and I2 are closed below)

Re-run at head: `tests/check_staging_reset_refusals.ts` gives **31 passed, 0 failed**. Its four new checks pass:
* I1, named failure: a `streams` throw is named and the a-c lines are kept.
* I1, nothing leaks: a message with a URL on its second line leaks nothing.
* N2: one select passes the read door.
* N2: `;`, a non-select and a CTE that deletes are refused.

The builder's `proof2.log` shows check_qa908 at 8/8 twice, exit 0 (local copy).

## Round-1 findings
* **I1: fixed, at the root cause.**
  * The child reads `DATABASE_URL` from its environment: `READ_CHILD` (`staging-reset.ts:122`) holds no address, and
    `env: { ...process.env, DATABASE_URL: url }` is set at `:129`. So an `execFileSync` error no longer quotes a secret.
  * `syncSql` also replaces any child error with plain words (`:130`).
  * Step d is wrapped in `stagingReset` (`:109-111`). It prints `FAIL provincial streams: <first line>` with exit 1,
    and the a-c lines are kept.
  * The test at `tests/check_staging_reset_refusals.ts:61-65` would fail on the round-1 code, where the throw escaped
    `stagingReset`.
* **I2: resolved, with a reason I accept.**
  * The Done-when's staging half is a row-wording question, not a code fault. `screens/L-PIPE11/challenge.md` gives the
    evidence (check_qa908's local URL and psql, the local-only sign-in, no lead) and proposes wording for the Lead.
  * The PR body (`qa/reviews/claude-brave-mccarthy-u6hmox.pr-body.md`) says "not done in this lane" for the staging run.
    It also raises the wording as Question 1.
  * The Lead decides the wording. Nothing in the code is open.
* **N1 (Nit): done.** The header now says the loopback server also works staging's jobs (`:21-23`).
* **N2 (Nit): done.** `readOnlySql` (`:124-126`) refuses `;` and anything but a select. The child also runs the query in
  `begin transaction read only`.
* **Questions:**
  * Sample firms on AWS: now Question 5 in the PR body.
  * The "Deletes" line: now at PR body line 21.

## New in this diff
**N3 (Nit): the error message points to a log that does not have the answer.** `tools/staging-reset.ts:130`.
Bug class: misleading message.
* The words say "its database answer is in the task's log". But the child's stderr is `"pipe"` (captured and then
  dropped), so the database's answer reaches no log.
* Fix, either one:
  * reword the message to "the read failed (rerun with --dry-run to check the database)";
  * write the child's stderr (it holds no address now) to `process.stderr` before throwing.

## Verdict
No Important finding is open. The Lead decides the Done-when wording in challenge.md, and the staging run follows by
hand after merge, as the row says.

Reviewer: Approve e04c88f817af7dd565de419db40ff503fe2dccfc

**Verdict: Approve**
