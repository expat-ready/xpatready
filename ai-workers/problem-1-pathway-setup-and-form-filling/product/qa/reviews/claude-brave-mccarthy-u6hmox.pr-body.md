Title: runtime: L-PIPE11 STAGING-RESET — a staging-only Sample-data reset tool that refuses production by environment, account and role (P-951)

**What and why.** P-951 makes staging the founder's one place to test and demo, and names the follow-up "L-PIPE11 (a staging-safe sample-data reset, never production)". It is the base for showing the finished story on staging (Major bugs QA-1080, QA-1081, QA-1082). This PR adds the tool and its refusal test. The lane never runs it on staging: that run is by hand from main.

`tools/staging-reset.ts` runs as a one-off task on the service's own image and settings, like `tools/first-owner.ts`:

`tsx --tsconfig api/tsconfig.json tools/staging-reset.ts --expect-account <12 digits> --expect-role <task role name> [--dry-run]`

- **Refusals first, before the database is opened** (exit 2, "Nothing was written"), each read from the task's own facts, never from a flag alone:
  1. **environment:** `PLATFORM_ENVIRONMENT` must be `test` (staging). `production`, `local` and unset are refused.
  2. **account:** the AWS account in the task role's ARN must equal `--expect-account`.
  3. **role:** the task role's name must equal `--expect-role`, must say staging, and must never say prod. A flag naming the production role is refused even when it matches.
  The account and role come from ECS's container credentials endpoint. Only `RoleArn` is kept; the keys in that answer are dropped and never printed. No endpoint (not an ECS task) means not readable, so the run is refused.
- **Then the steps, Sample data only (AGENTS rule 4), each the app's own code as the demo's reset and start.sh run it:**
  - (a) the Sample firms, staff and grants (`seedSampleFirms`, idempotent);
  - (b) their front office (`seedSampleFirmsFrontOffice`);
  - (c) their seed settings (`resetSampleFirmSettings`, each change audited "demo reset");
  - (d) the five provincial streams through the app's own endpoints and people (`loadStream`, as `tools/demo-provincial-streams.ts` does on the Mac). The service's own server is started inside the task on 127.0.0.1 only, on a free port, and stopped after. A stream already released is left alone.
  A failed step stops the run (exit 1) and names the step.
- **`--dry-run`:** the refusals, then reads only (which Sample firms are there, which streams are released). It writes nothing.
- **Not done (deliberate):** no configuration is emptied, no case is deleted, and the six are not reloaded. DEMO-OFF (Lead 43 on #5518) keeps Demo › Reset off staging. P-951 makes the Mac demo's reset an offline backup only, so no second staging reset path is kept (the row's "Deletes" line).

**Plan.** (1) The refusal guard as a pure function, called by the CLI before the database is opened. (2) The steps reuse the existing seeds and `loadStream` and add no seed code. (3) A refusal test, plus a local proof on an isolated copy that the real steps make check_qa908 pass.

**Checks and results** (live AI off, US$0):
- `tests/check_staging_reset_refusals.ts`: **31 PASS / 0 FAIL**, exit 0. Each of the three refusals exits 2 and builds no step. A real run calls the steps in order. A dry run only reads. A failed step stops the run. The ARN is parsed for account and role only. With no endpoint, the run is refused. A streams failure (step d) is named and keeps the earlier steps' lines, with no command line or address shown (review I1). The read door takes one select only (review N2). The tool's own process with `PLATFORM_ENVIRONMENT=production` and a database that does not exist exits 2 with the refusal, so it never opened the database.
- Local proof on an isolated copy (`isolated.sh runtime_reset 4471 start --ttl 60 PLATFORM_SAMPLE_SEED=off PLATFORM_IDENTITY=local`, stopped by trap in the same script), run in this order:
  - Demo › Reset to the six: 201.
  - The tool's real steps twice, with staging-like facts injected. Both runs exit 0, all five streams load, and the second run is idempotent.
  - One Sample lead inserted, as `check_qa908 --setup` does.
  - `tests/qa/check_qa908_demo_streams.ts 4471 xr_studio_runtime_reset` twice: **8/8 PASS, exit 0** both times.
- `run-suites.sh --changed origin/main..HEAD`: 19 suites chosen (the new tool is reached by the shared-contract graph), 19 PASS, exit 0. The local proof was re-run after the review fixes: streams all loaded twice, check_qa908 8/8 twice, exit 0.
- `node product/tools/graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0).
- `count-any.mjs --against origin/main`: 413, the same as the base.

Mutation: `stagingResetRefusal` with its role check disabled → `check_staging_reset_refusals.ts` 21 PASS / 6 FAIL, exit 1.

**Done when** (the row's own words): "the reset runs on staging (task id quoted), then check_qa908_demo_streams against the staging URL passes 8/8 (run quoted); the same tool pointed at a production account, role or environment name refuses before any write (a test shows each of the three refusals). Stop after 3 tries"
- The three refusals before any write: **PASS** (`check_staging_reset_refusals.ts`, 31/31).
- The staging run with its task id, then check_qa908 8/8 against the staging URL: **not done in this lane** (the run is by hand from main). Locally the equivalent passes 8/8 twice (above). See Questions 1 and 2: check_qa908 cannot target staging unchanged.

**Done when, as Lead 3 changed it (13 Dec, answer to Question 1):** the three refusals before any write (**met**, above), plus a staging `--dry-run` listing (the desk's by-hand run after merge, below). The staging 8/8 of check_qa908 moves to the follow-up row that gives the check a staging mode.

**Review round 1** (3450c46fef, `screens/L-PIPE11/review.md`: Changes, 2 Important, 2 Nit), each answered once:
- I1 (a step-d failure lost its words; the database URL was in the read child's command line): fixed in the next commit. The child reads `DATABASE_URL` from its environment, step d's failure is named with the earlier lines kept, and there is a test.
- I2 (the Done when's staging half cannot be met as written): `screens/L-PIPE11/challenge.md` gives the evidence and proposes Done-when wording for the Lead (Question 1 below).
- N1 (the loopback server also works staging's background jobs): said in the tool's header.
- N2 (`select 1; delete …` passed the read door): fixed. One statement only, and the read runs in a read-only transaction.
- The reviewer's question on `deploy/cdk/lib/service-checks.ts:75`: that check refuses the start-up switch `PLATFORM_SAMPLE_SEED` on AWS, while this tool puts `sample-firm` and `sample-solo` on staging by hand. This is Question 5.

**Review round 2** (diff 3450c46fef..e04c88f817af7dd565de419db40ff503fe2dccfc): **Approve** e04c88f817af7dd565de419db40ff503fe2dccfc, 0 Important, 1 Nit. N3 (step d's read-failure words pointed to a log the child's error output never reaches) is fixed in the next commit, which also carries the review file. That changes only the message's words. Because the approval is on e04c88f8, the head after it needs the Lead's `Lead allows round 3:` line, or a fresh reviewer's whole-head review, before the label (REVIEW.md §6).

**Questions for the tech lead** (each with a recommendation):
1. `check_qa908_demo_streams.ts` signs in through the local stand-in (`/api/platform/session/local`, refused when `PLATFORM_IDENTITY` is cognito) and reads its lead and Owner through local psql. So it cannot run "against the staging URL" as written, and changing it is outside this row's touch list. **Recommendation:** a small follow-up row gives the check a staging mode: the wall user's Cognito sign-in from `xr/staging/SMOKE_STAFF_TOTP`, as deploy-smoke check 8 does, and the lead found through the API.
2. The check needs one lead of the Sample firm. The tool does not add IR-2c's six demo leads (`seedDemoFrontOffice` needs the front office's Nest services, which only the demo reset builds), and it writes no hand SQL. **Recommendation:** one more step in this tool in a follow-up, building those services in an application context. Or else QA1082-WON-PROSPECT / SE-5 carry the leads to staging.
3. Step (d) needs staging to have the six's Provincial nominees program (`provincial_nominees`). If it is missing, the stream fails with its own words (exit 1) and nothing else changes. Whether staging has it is not known here. **Recommendation:** the first by-hand run is `--dry-run`, which lists what is there.
5. `service-checks.ts:75` words its rule as "no Sample firms on AWS" but enforces it only against the start-up switch. **Recommendation:** P-951 (staging is the founder's demo place) and STAGING-DEMO-FIRM (`sample-demo` is already added by hand on staging) read it as "never at start-up, never in production"; confirm, and this tool stands.
**Lead 3's answers (13 Dec, took over from Lead 2 at 10:31 IST):**
- **Q1:** yes. A follow-up row gives check_qa908 a staging mode: the wall user's Cognito sign-in, as deploy-smoke check 8 does, with the lead found through the API. This row's Done when changes as written above.
- **Q2:** QA1082-WON-PROSPECT (lane W4-1) carries the Sample leads to staging. There is no extra step here.
- **Q3:** yes. The first by-hand run is `--dry-run`.
- **Q4:** no workflow here. The desk runs `aws ecs run-task` in the founder's AWS session (P-978), dry run first.
- **Q5:** confirmed, the rule means "never at start-up, never in production". This tool stands.
- **Round 3:** Lead 3 posts `Lead allows round 3` on this PR once the opener opens it (the change after e04c88f8 changes only a message's words).

4. The by-hand run needs a task definition copy and a run grant, as `staging-wall-user` has (deploy-access.ts). No workflow is added here, because pipeline files are merged by the founder. **Recommendation:** the founder's AWS session runs it with `aws ecs run-task` and a command override, dry run first.

**Before and after:** nothing visible.

**On the demo:** nothing. The tool refuses anywhere but `PLATFORM_ENVIRONMENT=test`; :4400 is not touched.

**Cost:** US$0.

**Context share:** about 45% of this session.

**Risk:** low. It is a new file that nothing imports, it runs only by hand, it refuses production three ways before any open, and it writes only through the existing idempotent Sample seeds and the app's own release path.

**How to revert:** revert this PR. Sample data already seeded on staging stays, and it is all Sample.

**Explainer**
What changed: a new by-hand tool puts the Sample firms and the five provincial streams back on staging.
Why: staging is the founder's one place to test and demo (P-951), and the Mac demo's reset is off there.
What could break: nothing in the app. The tool is never imported and refuses to run unless it is the staging task under the staging role and account.

Docs read: none (no new library API; node:http, node:net and child_process as already used in tools/)

Card unchanged: tools/staging-reset.ts is in no module card's paths; the new suite carries its own usage line.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md, open PRs (title, body and branch) for "L-PIPE11" and "STAGING-RESET", remote branches, `git log --grep` on main, and studio/tools; none.

Stop after 3 tries.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotyp4uz24k28NoMNy6
