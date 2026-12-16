Title: runtime: STAGING-SEED part 2b — the wall job's default firm is sample-demo, which has a free seat (R1.1, R1.4)

**What and why.** Lead 11 (12 Dec 17:3x IST) gave a ruling after the first dry run of `staging-wall-user` (run 48969884616) was refused. The refusal was "the firm's plan has no free seat" on `WALL_FIRM=sample-solo`. The Sample Solo plan has 1 seat, and the seed's one staff member holds it. Following the ruling:
- `tools/staging-wall-user.sh`: the defaults are now `WALL_FIRM=sample-demo` and `WALL_EMAIL=wall-owner@sample-demo.example.com`.
- `tests/check_staging_wall_owner.ts`: the real path (dry run, real run, rerun, the token checks) now runs on `sample-demo`. The seat count is checked first. The `sample-solo` seat refusal stays as a test case, in both the real and the dry form.
- `tests/check_staging_wall_user_job.ts`: the job's default firm and email follow the new default.
- `deploy/RUNBOOK-deploy.md`: the one line that named the default firm.

Nothing changes in plans, seats, invitations, the seed or the workflow file. `.claude/approvals.yml` does not list `staging-wall-user.sh` as a gate file; I checked before editing.

**The firm, read from the seed code (not from staging).** The seat count is the app's own (`entitlements/limits.ts` `seatsUsed`): ACTIVE and SUSPENDED staff, plus invitations that are not accepted, not revoked and not expired. The limit is the live plan's `seats_limit`.

| Sample firm (seed) | Plan (migration) | Seat limit | Seed staff (active / suspended) | Seed invitations | Free | Staff sign in? | Qualifies |
|---|---|---|---|---|---|---|---|
| `sample-firm` (`samples/firms.json`) | Team (Sample) | 5 | 3 / 0 | 0 | 2 | yes: the smoke user's firm | no |
| `sample-solo` (`samples/firms.json`) | Solo (Sample) | 1 | 1 / 0 | 0 | 0 | no | no: no free seat |
| `sample-demo` (`seedDemoFirm`, QA-871) | Internal (Sample) | 20 | 0 / 0 | 0 | 20 | no: it has no staff | **yes** |

Sources: plan limits in `prisma/migrations/20261114015002_pf3_platform_tables` (solo 1, team 5) and `20261205213000_shared__pf118_analytics` (internal 20; `active=false` hides the plan from the public plan list, but the seat check reads a firm's live subscription whatever that flag says, `platform_entitlement_limit`). Staff from `samples/firms.json`. The Demo firm has no staff and no cases (`seed-sample-firms.ts`).

**Caveat for the dry run.** Only the start-up seed (`identity/sample-seed.ts`, `PLATFORM_SAMPLE_SEED=on`) adds `sample-demo`. AWS never sets that (`deploy/cdk/lib/service-checks.ts` refuses it). A one-off run of `seed-sample-firms.ts`, or the demo reset, adds only `sample-firm` and `sample-solo`. So `sample-demo` may not be on staging. If it is not, the dry run ends with exit 3 ("sample-demo is not on staging") and I stop and ask on #6466. No seat is added.

**Plan.** Change the defaults, point the tests at them, run the checks, have the reviewer read it, and after the merge the founder clicks the next dry run.

**Checks and results** (each command and its exit code; this copy, live AI off, US$0):
- `tsx --tsconfig api/tsconfig.json tests/check_staging_wall_owner.ts`: 23/23 (was 22; +1 for the default firm's seat count), exit 0
- `tsx --tsconfig api/tsconfig.json tests/check_staging_wall_user_job.ts`: 34/34, exit 0
- `node product/tools/typecheck.mjs`: PASS, no new type errors (15 known), exit 0
- `npx eslint` on both tests: clean, exit 0
- `bash -n tools/staging-wall-user.sh`: exit 0

**Review round 1** (Opus reviewer, at ead4ecfa; `screens/STAGING-SEED-2/review.md`, "Part 2b (Lead 11), round 1"): **Approve**, 0 Important, 2 Nit, 1 Pre-existing.
- The reviewer confirmed, from the code, the seat limits and the seat count, and that the Internal plan's `active=false` is never read by the seat check. Nothing in `--accept-in-task`, `firstOwner()` or the accept path needs an existing Owner or reads the Demo marker.
- Nit 1: the job test pins the default `--firm` but not the default `--email`. Nit 2: the owner test's seat SQL could call `seatsUsed` instead. Pre-existing: `check_staging_wall_owner.ts:103` calls sample-solo "the smoke user's firm", but the smoke user is on sample-firm. All three are left for a later change, so the approved head stays as it is.
- The reviewer's note for the tech lead: expect exit 3 on the next dry run, not just "may". Staging never runs the start-up seed, and that seed is the only one that adds sample-demo.

**Before and after:** nothing visible.

**On the demo:** nothing.

**Cost:** US$0.

**Risk:** low. Only defaults and tests change. If `sample-demo` is missing on staging, the dry run says so (exit 3) and writes nothing. If it is there, the wall user becomes the Demo firm's first Owner, so the firm the Platform console can mark Demo gains one staff member (Sample).

**How to revert:** revert this PR.

**Explainer**
What changed: the staging wall-user job now picks the Sample Demo firm by default instead of the Sample Solo firm.
Why: the Solo plan's only seat is taken, so the first dry run was refused; the Demo firm's plan has 20 free seats and no one signs in there.
What could break: if staging does not hold the Demo firm, the dry run stops with exit 3 and nothing is written.

Mutation: staging-wall-user.sh WALL_FIRM default back to sample-solo -> tests/check_staging_wall_user_job.ts fails (exit 1, 25/34)

**Questions** (each with your recommendation): none. If the dry run ends with exit 3, I will ask on #6466. My recommendation then: run the start-up seed's Demo firm step once on staging; that is the tech lead's call.

**Done when:** the defaults name `sample-demo`, the tests pass, and the sample-solo seat refusal is still tested. After the merge: the founder's dry run reports `sample-demo` (exit 0), or exit 3 is asked on #6466.

Duplicate check: no open PR changes `staging-wall-user.sh` or the two checks (open PRs of this repository searched by title for "wall" and "STAGING-SEED": none).
