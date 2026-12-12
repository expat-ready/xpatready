Title: runtime: STAGING-DEMO-FIRM — the wall job's task adds the Sample firm sample-demo through seedDemoFirm when staging lacks it (R1.5)

**What and why.** #6625 makes `sample-demo` the staging wall-user job's default firm. Staging most likely has no `sample-demo`, though. Only the start-up seed calls `seedDemoFirm` (`api/src/platform/identity/sample-seed.ts`, under `PLATFORM_SAMPLE_SEED=on`), and `deploy/cdk/lib/service-checks.ts:75` refuses that setting on AWS (#6625 review, Part 2b round 1). So the job's dry run would stop at exit 3, and R1.5's last clause (Works 110) would be blocked again. The founder, through Desk 25, asked that this "doesn't become a blocker again" and that one click should go all the way.

What changes: `tools/first-owner.ts --accept-in-task`, the task the wall job already runs, now handles a missing `sample-demo` itself:
- **Real run, firm missing:** it first adds the firm through `seedDemoFirm` itself (internal plan, no staff, no cases; idempotent; no hand SQL), then goes on to the first Owner as before.
- **Dry run, firm missing:** it says a real run would add the firm, writes nothing, and exits 0. It no longer exits 3.
- **Production:** refused, writing nothing. The new `demoFirmStep` refuses it, and so does the task's existing settings guard (`PLATFORM_ENVIRONMENT` must be `test`).
- **Any other firm key:** unchanged (exit 3 when missing).

**Why this route** (the row asked for a route that needs no new AWS grant, and the reason):
- The wall job already registers a task definition copy under family `xr-staging-wall-owner` and runs `first-owner.ts` in it with a command override. That is the run grant `deploy/cdk/lib/deploy-access.ts` already gives. This change puts the step inside that same command, so it needs **no new AWS grant, no workflow change and no gate file**.
- The other route, a seed CLI `--demo-firm` step run as its own one-off task, would need a second dispatch path. That means either a new workflow (a gate file) or a hand `aws ecs run-task` (not one click).
- The change does not touch `tools/staging-wall-user.sh` or the two wall checks, which are in #6625's diff. So it builds alongside #6625 and conflicts with nothing. It takes effect for the job once #6625's default (`WALL_FIRM=sample-demo`) is on main and staging runs an image with this commit.

**Plan.** (1) Add the step to `acceptInTask`, with the production refusal in `demoFirmStep`. (2) Write a new check on a scratch database migrated with every migration, covering each line of the row's Done when with a pass and a fail. (3) Run the suites and have the reviewer read it.

**Checks and results** (this copy, live AI off, US$0):
- `tsx --tsconfig api/tsconfig.json tests/check_staging_demo_firm.ts`: 10/10, exit 0. What it covers:
  - production refused, nothing written (both the route and the task)
  - dry run with the firm missing: exit 0, nothing written
  - the route adds `sample-demo` once (internal plan, no staff, free seats), and a second run adds nothing
  - `sample-firm`'s and `sample-solo`'s `seatsUsed` and seat limits are unchanged, and so are their staff, invitations, subscriptions and grants
  - the wall job's dry run on `sample-demo` then exits 0
  - one real run from "firm missing" adds the firm and its first Owner (exit 0), and running again gives exit 4
- `bash product/tools/run-suites.sh --changed origin/main..HEAD` at 8a44482 (46 suites chosen, because `tools/first-owner.ts` is imported widely): 44 PASS, 1 quarantined (`check_screen01_api.ts`, P-205), 1 FAIL, exit 1. The failure is `check_pf4_identity.ts` part B, which reads its isolated copy as `xr_studio_pf4`, but in this lane the runner names copies `runtime_*` ("database xr_studio_pf4 does not exist"). Run by its own usage line (`isolated.sh pf4 4541 start PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on && tsx tests/check_pf4_identity.ts 4541`) it gives 121/121, exit 0. Not caused by this change.
- `node product/tools/graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0)
- `node prototype/studio/tools/count-any.mjs --against origin/main`: 413 explicit any, the same as the base (no rise)

Mutation: first-owner.ts without the `a.firm === DEMO_FIRM_KEY` step -> tests/check_staging_demo_firm.ts fails (dry run and one-dispatch lines, exit 1)

**Founder's or Desk 25's one step after the staging deploy** (once this PR and #6625 are merged and the deploy has put the image on staging): Actions → **staging-wall-user** → Run workflow on `main`, with **dry_run unticked (false)**. That one dispatch:
1. adds `sample-demo` if it is missing;
2. makes the wall user its first Owner;
3. sets the password and authenticator;
4. writes the `wall` field into `xr/staging/SMOKE_STAFF_TOTP`.

If a dry run is wanted first (Lead 6 (e)), dispatch it with dry_run ticked. It now exits 0 with "sample-demo is not here yet; a real run first adds it", not exit 3.

**Before and after:** nothing visible.

**On the demo:** nothing. The demo copy is not touched. The step runs only in the wall job's staging task, never at start-up.

**Cost:** US$0.

**Context share:** about 35% of this session.

**Risk:** low. The step runs only for the key `sample-demo`, only on the `--accept-in-task` path (which already requires PLATFORM_ENVIRONMENT=test, Cognito and the stack's own staff pool), and never in production. It writes only `seedDemoFirm`'s own two rows (the firm and its internal subscription), and only once.

**How to revert:** revert this PR. A `sample-demo` already added on staging stays, which is harmless: it is a Sample firm with no staff.

**Explainer**
What changed: the staging wall-user job's task now adds the Sample Demo firm itself when staging does not have it yet.
Why: staging never ran the seed step that adds that firm, so the job would stop at "firm not on staging" and need another hand step.
What could break: nothing outside staging. In production the step refuses, and for any other firm key the task behaves as before.

Docs read: none (no new library API)

Card unchanged: tools/first-owner.ts is in no module card's paths; the new suite carries its own usage line.

Duplicate check: searched BACKLOG*.md on origin/main (no STAGING-DEMO-FIRM row yet; it is in the Lead's records PR #6628), open PRs by "STAGING-DEMO-FIRM" and "sample-demo" (only #6625, which changes the job's default firm, not the firm's presence), and remote branches naming demo or staging; none.

**Questions** (each with a recommendation): none.

**Done when:** a check on a scratch database migrated with every migration shows all of these:
- the route adds `sample-demo` once, and a second run adds nothing (pass);
- with the environment set to production it refuses and writes nothing (fail);
- `sample-solo`'s and `sample-firm`'s seat counts are unchanged;
- the wall job's dry run on the scratch copy then exits 0 on `sample-demo`.

The PR body names the founder's or Desk 25's one step after the staging deploy (above). Stop after 3 tries.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSccCyn32X2LRYGFhc
