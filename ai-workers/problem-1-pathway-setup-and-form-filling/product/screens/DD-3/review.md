# DD-3 review, round 1: compiled production image (CR-713, row DD-3, BACKLOG.md line 1221)

Branch `claude/runtime-prodimage`, head reviewed **e5c321c5fb8b56fec18a6e9f244c7f4a93fb1d05** (full diff `origin/main...e5c321c5fb`).
The first head was 7b95a08e59. Moving to e5c321c5fb changed no app code. It reverted `.github/workflows/deploy.yml` to main
and added `qa/reviews/claude-runtime-prodimage.deploy-yml.patch`. I reviewed that patch as the deploy.yml part. Its +/- lines
are the same as the 7b95a08e59 workflow diff, and `git apply --check` on main 145bf8b43a is clean.
This is a risky PR (pipeline: the deploy workflow patch, `studio/deploy/`, the migration image), so REVIEW.md §5 applies.

**Summary: 1 Important, 2 Nit, 0 Pre-existing**

## Findings

### 1. Important: template work fails in the compiled image (runtime `.ts` path the PR missed)
* **Where:** `prototype/studio/api/src/front-office/retainers/docx.ts:169`
  `new Worker(new URL("./docx-worker.ts", import.meta.url), …)`.
* **Bug class:** hard-coded source extension at run time (the same class the PR fixed in `features.ts` and `firm-scope.ts`).
  `rewriteRelativeImportExtensions` rewrites import specifiers only. It does not rewrite a `new URL(...)` string, so the
  compiled `docx.js` still starts the worker from the `.ts` source.
* **Effect:** in the image, plain Node 24.21 loads `docx-worker.ts` with its built-in type stripping. That file imports
  `./docx.ts`. `docx.ts:25` (`class UnreadableDocx`) uses parameter properties (`constructor(readonly why …)`), which
  strip-only mode refuses. So every docx job fails, and so does every caller:
  * retainer templates (`front-office/retainers/service.ts`)
  * the consultation agreement (`booking/consultation-agreement/service.ts`)
  * the assessment client copy (`assessment/client-copy-template.ts`)
  * the Gotenberg render path (`front-office/render/gotenberg.ts`)
* **Evidence (run here):**
  * In the builder's pruned tree (`…/scratchpad/img/…/studio`, Node v24.21.0), `import("./api/src/front-office/retainers/docx.js")`
    then `placeholdersOf(buildDocx(["Hello {client.name}"]))` fails with
    `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX TypeScript parameter property is not supported in strip-only mode`.
  * `node api/src/front-office/retainers/docx-worker.ts` in that tree points at `docx.ts:25`.
  * Control: the same call under tsx in the source copy returns `tags: [ 'client.name' ]`.
* **Why the PR's checks miss it:** the PR says "the smoke run is the check" for any other `.ts` place. `skeleton-smoke.sh`
  checks only health, the first page, its bundle and `/api/platform/me`. No step starts a worker.
* **Fix:**
  * Choose the worker file by the loaded kind. For example, in `docx.ts`:
    ``new URL(`./docx-worker${extname(fileURLToPath(import.meta.url))}`, import.meta.url)``, or import `SRC_EXT` from
    `features.ts`.
  * Add a test that fails without the fix. Either a compiled-tree check that runs one docx `placeholdersOf`, or a
    guard that refuses a `new URL("./….ts", import.meta.url)` / `new Worker(` with a literal `.ts` under api/src, engine,
    ports, contracts, p2 and p5.
  * Searched for other cases: api/src, engine, ports, contracts, ../p2, ../p5 and ../contracts, all 1198 compiled files.
    I looked at every `new Worker`, `new URL(…, import.meta.url)`, `spawn`/`execFile`/`fork`, dynamic `import(` and
    `readdirSync` filter.
    * `engine/xfa/index.ts:187` spawns `run-engine.mjs`. That is fine: it is `.mjs`.
    * `sources.ts:62` and `p2/policy.ts:101` still name `launch.ts` and `draft.ts`. That path is the live-AI launcher.
      The Dockerfile says it does not run in the image, and live AI is off in every deployed stage.
    * I found no other runtime `.ts` load.

### 2. Nit: wrong claim that the `.ts` sources cannot run in the image
* **Where:** `prototype/studio/Dockerfile:27` ("never run: no tsx or TypeScript is here") and `Dockerfile:74` ("nothing
  here can run them"). The PR body says the same.
* **Bug class:** inaccurate safety claim.
* **Detail:** Node 24.21 runs erasable-syntax `.ts` files with no flag. Finding 1 shows this: Node did try to run them.
* **Fix:** say that plain node strips types from `.ts` files with erasable syntax. Optionally set
  `NODE_OPTIONS=--no-experimental-strip-types` in the `run` stage, so a stray `.ts` load fails at once and plainly.

### 3. Nit: misleading error text in the compiled image
* **Where:** `prototype/studio/api/src/features.ts:55`.
* **Bug class:** misleading error text.
* **Detail:** in the compiled image the "another kind" error still says "a step folder holds .ts files only". There, the
  rule is "a `.js` step with its `.ts` source beside it". I checked the behaviour itself and it is right: a
  `020-b.ts` with no `.js` beside it is refused, and `checkpoint` (25 steps), `checkpoint/combination` (17) and
  `placement` (2) all load from the compiled tree.
* **Fix:** use `${SRC_EXT}` in the message.

## Checked and fine
1. **Run-time loaders.** `registerFeatures`, `featureSteps`, `loadBypassUseFiles` and the `defineBypassUse` caller check
   each read their own kind. Under tsx nothing changes: the builder ran `check_features_registry` 27/27 and
   `check_bypass_uses` 52/52. Paths worked out from `import.meta.url` stay the same, because tsc writes each `.js` beside
   its `.ts` (no outDir).
2. **Prune stage.**
   * I listed all 113 `devOptional` lockfile paths: the prisma CLI tree, typescript, the visx/d3 dev charts, mysql2,
     postgres, valibot, effect, lodash and others.
   * Nothing in the compiled API imports any of them.
   * Production packages reach some of them only as optional imports that are never called: `@hookform/resolvers`
     valibot/effect (web only) and `docxtemplater/js/inspect-module` lodash (not used, as `docx-worker.ts` says).
   * `npm ls --omit=dev` passes, and the generated client is kept in `node_modules/.prisma`.
   * The env/node `../node_modules` (ajv) is not touched.
3. **deploy.yml patch.**
   * Both digests are checked against `^sha256:` and must differ from each other.
   * Staging's and production's repositories must match, for both images.
   * Each stage's migration copy checks `MIGRATE_DIGEST` and still runs by digest.
   * Production's "refuse a digest staging does not run now" still compares the serving digest. The migrate digest
     comes from the same run's build job, so it travels with it.
   * `tools/rollback.sh` matches `^(App)?ImageDigest[A-F0-9]*$` only, so it keeps `AppMigrateImageDigest…` with
     UsePreviousValue. Rollback still changes the serving digest only.
   * No ECR lifecycle rule counts images, so two images per run cuts no rollback history.
4. **cdk.**
   * `imageFindings` still demands the one repository, in CDK's exact URI form, by digest, for every container
     (re-break RC-1 kept).
   * It now also demands exactly the two digest parameters, the service at ImageDigest and the migration at
     MigrateImageDigest.
   * The new pass and fail tests cover the swap both ways and a third parameter.
   * `node --test test/*.test.ts`: 276 pass, 0 fail (run here).
5. **Smoke step 6.**
   * `bash -n` is clean, and the JS uses no single quotes or `$` inside the bash single quotes.
   * I ran the probe body on the pruned tree. Output `21 5` (21 devDependencies, 5 kept because production needs them,
     none left over) parses into a pass.
6. **Security.**
   * Both `migrate` and `run` set `USER node`.
   * No ARG or ENV carries a secret, and DATABASE_URL is given at run time (compose, cdk Secrets Manager).
   * The migrate image is the build stage: it holds dev packages, but it runs only as a one-off task.

## Journey test
Not applicable. This is an infrastructure row with no screen and no change a person sees (the web build served is the
same `web/dist`), so I gave no journey score.

## Questions (left-out work, for the Lead)
* **Merge order.** This PR breaks the next staging deploy unless the deploy.yml patch is applied with or before it (the
  migration step would run `prisma` from the serving image). The founder merges this PR (`studio/deploy/` path), so the
  order depends on that person. Recommendation: apply the patch in the same founder merge, and name it in the merge
  record.
* The founder's next hand `cdk deploy` needs `MigrateImageDigest`. The builder asked for a RUNBOOK-deploy.md line, and
  I agree.
* The row's real image build, its size and one staging deploy run id are still to come (the skeleton workflow and the
  merged deploy).

Reviewer: Changes e5c321c5fb8b56fec18a6e9f244c7f4a93fb1d05

---

# Round 2 (diff only): `git diff e5c321c5fb 8a294eded1`

Head reviewed: **8a294eded13dc67525814bb738396975f0516a7d**. I read only the diff since round 1's head (e5c321c5fb).
The code fixes are in 9facb9371f. 8a294eded1 adds only this review and the PR body's answers.

**Summary: 0 Important, 0 Nit, 0 Pre-existing** (no new findings)

## Round-1 findings
* **1 (Important), fixed. It fixes the root cause.**
  * The change: `docx.ts:172` now starts the worker as ``./docx-worker${extname(fileURLToPath(import.meta.url))}``.
    The worker file is now picked by the extension `docx.ts` was loaded with, not a hard-coded `.ts`.
  * New sweep: `tests/check_dd3_compiled_paths.ts` refuses a hard-coded `.ts`, `.tsx` or `.mts` file name inside
    `new URL(` or `new Worker(` across the code the API compiles. So the same kind of bug is caught elsewhere too, not
    only in this one file.
  * The test, run here in a worktree of 8a294eded1:
    * 7 passed, 0 failed.
    * With round 1's `docx.ts` put back: 5 passed, 2 failed. The failures name
      `docx.ts: new Worker(new URL("./docx-worker.ts"`.
  * The compiled tree, run here: the builder's replayed tree was rebuilt at 9facb9371f, and its `docx.js` holds the new
    file name. A probe ran with `NODE_OPTIONS=--no-experimental-strip-types` (the run stage's setting):
    * `placeholdersOf` returns `['client.name']`.
    * `renderDocx` returns 1007 bytes.
    * It exits 0.
* **2 (Nit), fixed.**
  * The Dockerfile comments (lines 27 to 28 and 75) are corrected.
  * The run stage sets `NODE_OPTIONS=--no-experimental-strip-types`. With it, `node docx-worker.ts` stops at once with
    `ERR_UNKNOWN_FILE_EXTENSION`, so a stray `.ts` load fails loudly.
  * The setting is only in the `run` stage. The `migrate` target (built FROM build) does not get it.
* **3 (Nit), fixed.** `features.ts:55`'s message now names `${SRC_EXT}`.

## Journey test
Not applicable: this row has no screen (as in round 1).

Reviewer: Approve 8a294eded13dc67525814bb738396975f0516a7d

---

# Round 3 (whole head 10541d8f47)

`Fresh reviewer` (REVIEW.md §6): a reviewer context with no earlier round on this PR read the whole diff
`git diff origin/main...10541d8f47a614e78b64861eeb58beefb9f8d6d1`. That covers the Dockerfile targets,
api/tsconfig.build.json, features.ts, docx.ts, firm-scope.ts, the cdk lib and tests, compose.test.yml,
container-entry.mjs, skeleton-smoke.sh, tests/check_dd3_compiled_paths.ts, and the proposed deploy.yml patch. The PR is
risky (pipeline and deploy paths), so §5 applies.

**Summary: 1 Important, 2 Nit, 0 Pre-existing**

## Findings

### 4. Important: the documented one-off tasks on the serving image need tsx, and the image no longer has it
* **Where:**
  * `prototype/studio/api/tsconfig.build.json:10` compiles only `src/**/*.ts`.
  * `Dockerfile:80-85`: the prune stage removes tsx and the run stage sets `NODE_OPTIONS=--no-experimental-strip-types`.
  * The tools that still say to run tsx inside the service's image:
    * `tools/first-owner.ts:2-5`: "Run once by the founder as the service's own image (`aws ecs run-task` with a
      command override) … `tsx --tsconfig api/tsconfig.json tools/first-owner.ts …`".
    * `tools/outbox-state.ts:11-12`: "`aws ecs run-task` on the service's task definition with a command override …
      `tsx --tsconfig api/tsconfig.json tools/outbox-state.ts`".
  * The runbook steps that depend on them: `deploy/RUNBOOK-deploy.md:50` (SEC-1's wall user, made with
    `tools/first-owner.ts` as a one-off task) and `:94` (`first-owner.ts --resend`).
* **Bug class:** a removed runtime dependency that still has a consumer nobody named.
* **Effect:** after this merges, the deployed serving image has no `./node_modules/.bin/tsx`. `node tools/first-owner.ts`
  is refused by `--no-experimental-strip-types`, and no `tools/*.js` is compiled. So the staging Owner invitation and
  resend, the SEC-1 wall user, and the OPS-OUTBOX diagnosis all stop working on the deployed image. These tools need the
  service's own settings (Cognito pool, secret-box keys, STUDIO_PUBLIC_URL). The migration task definition has only the
  owner's DATABASE_URL, so "run it on the migrate image instead" does not work as documented. The PR body's
  "What could break" and Questions do not name this. (`secrets-live-check.ts:146` runs `tools/sealed-store-report.ts` with
  tsx on the **migration** task definition. That still works, because the migrate image is the build stage and keeps tsx.)
* **Evidence (run here):**
  * I added `../tools/first-owner.ts`, `../tools/outbox-state.ts`, `../tools/sealed-store-report.ts` and
    `../tools/audit-chain-verify.ts` to a copy of tsconfig.build.json in a scratch export of the head. tsc exits 0.
  * `NODE_OPTIONS=--no-experimental-strip-types node tools/outbox-state.js` prints its usage line, so the fix is small.
* **Fix (either one):**
  * (a) Add the service-image one-off tools (at least first-owner.ts and outbox-state.ts) to
    `api/tsconfig.build.json`'s include. Change their usage lines and RUNBOOK-deploy.md:50/:94 to
    `node tools/<name>.js`. Add a check (smoke step 6 or check_dd3_compiled_paths.ts) that each documented service-image
    tool has a `.js` in the build output.
  * (b) Name it under "What could break", and give the runbook a migrate-image copy of the service task definition for
    these tools.
* **Root cause or symptom:** (a) fixes the root cause.

### 5. Nit: the image build ignores tsc's exit code
* **Where:** `Dockerfile:58`.
  `n=$(tsc -p api/tsconfig.build.json --listEmittedFiles | grep -c '^TSFILE: ') && test "$n" -gt 100`.
* **Bug class:** a swallowed error in a pipe.
* **Detail:** the pipeline's status is grep's, so a tsc error does not stop the build. tsc emits on error, so code with
  a real error (a JSON import without its attribute, for example) ships, and only the smoke test can catch it.
* **Fix:** run tsc on its own first (`tsc -p … --listEmittedFiles > /tmp/emit`, exit checked), then count the files.

### 6. Nit: the cdk README still describes one digest parameter
* **Where:** `deploy/cdk/README.md:71` says "the template parameter `ImageDigest`". The stack now also has
  `MigrateImageDigest`, with no default, which a hand `cdk deploy` must pass.
* **Bug class:** stale documentation.
* **Fix:** add one sentence. It belongs with the RUNBOOK-deploy.md line the PR already asks the Lead about.

## Checked and fine (run here, scratch export of 10541d8f47 in /tmp; Node 24.21.0; no docker build, no port 4400)
* **Compile.** With env/node's packages at `prototype/node_modules` (as the Dockerfile puts them),
  `tsc -p api/tsconfig.build.json` exits 0 and emits 1198 files.
* **Folder loaders under plain node** (`NODE_OPTIONS=--no-experimental-strip-types`):
  * `SRC_EXT` is `.js`.
  * `registerFeatures` loads 177 features, the same count as the 177 `.ts` files.
  * `loadBypassUseFiles` loads 32, the same as the 32 `.bypass.ts` files.
  * `featureSteps(checkpoint)` loads 25 steps, all `.js`.
  * A planted `999-stray.ts` with no `.js` beside it stops start-up with the `.js files only` message.
  * The compiled docx worker: `placeholdersOf(buildDocx(["Hello {client.name}"]))` returns `["client.name"]`.
* **Compiled server.** PostgreSQL 18 scratch cluster, `prisma migrate deploy` ("All migrations have been successfully
  applied"), `vite build`, then `node deploy/container-entry.mjs` on 4493/8093 with the run stage's NODE_OPTIONS:
  `/api/health` returns 200. `PLATFORM_ME=required tools/skeleton-smoke.sh http://127.0.0.1:8093` passes all its steps.
* **Tests.**
  * `tests/check_dd3_compiled_paths.ts`: 7 passed, 0 failed.
  * `check_features_registry.ts`: 27 passed, 0 failed.
  * `check_bypass_uses.ts`: 52 passed, 0 failed.
  * The cdk suite `node --test test/*.test.ts`: 276 passed, 0 failed.
* **Prune.** Walking package-lock.json, none of the 113 `devOptional` paths can be reached from a production dependency
  or optional dependency. So the extra `rmSync` drops no production package today.
* **cdk.**
  * The migration container uses `MigrateImageDigest`, the service uses `ImageDigest`, and both point at the same
    repository by digest.
  * `imageFindings` requires exactly those two parameters.
  * `rollback.sh:50`'s `^(App)?ImageDigest` does not match `AppMigrateImageDigest…`, which keeps UsePreviousValue.
* **deploy.yml patch.**
  * `.github/workflows/deploy.yml` at the head is identical to origin/main 6150ccbc54, and `git apply` of the patch is
    clean there.
  * With the patch applied, `check-deploy-trigger.sh` passes 39 of 39 and the YAML parses.
  * The patch builds `--target migrate` as `<tag>-migrate`. It checks that the migrate digest has the right shape,
    differs from the serving one, and matches between staging and production. Both stages' migration copies swap in
    `MIGRATE_DIGEST`.
  * The PR body's first paragraph states the merge order: merge only together with, or after, the deploy.yml change.
* **compose.test.yml.** `migrate` uses `target: migrate`, `app` uses `target: run`, and the healthcheck's `node -e`
  works with the run stage's NODE_OPTIONS.
* **Smoke step 6.** Its output parsing handles an empty "left over" list and refuses a non-numeric probe result.
* **Decorator metadata.** The row asked to keep it. The PR emits none and says so openly in its body (same as tsx today).
  That is a stated deviation, not a finding.

## Journey test
Not applicable: an infrastructure row with no screen. The compiled server serves the same `web/dist`.

## Questions (left-out work, for the Lead)
* The two earlier questions still stand: the merge order of the deploy.yml patch, and `MigrateImageDigest` in the hand
  `cdk deploy` runbook line.
* RUNBOOK-restore.md:42 says to run `prisma` and `tools/audit-chain-verify.ts` from "the image's own" one-off task. After
  DD-3 that has to be the migration task definition (the migrate image). One clarifying line, with finding 4's runbook
  edit.

Fresh reviewer: Changes 10541d8f47a614e78b64861eeb58beefb9f8d6d1

---

# Round 4 (diff only): `git diff 10541d8f47 a8f6c77b6a`, head 9475f8b643044880aae2e89036919eced44f4be7

**Why this round is allowed.** The fresh reviewer's round 3 started a new count (REVIEW.md §6), and this is the one round
§6 allows after it. I read only `git diff 10541d8f47 a8f6c77b6a`. It holds:
* 29cae0676c: the deploy.yml patch, applied by the Lead.
* 651f2ef18e and 6a98ff2fa9: the round-3 fixes and their records.
* a8f6c77b6a: the PR body.

**What changed outside that diff.**
* Before 10541d8f47: a records-only file (609fd1e9ce) and a pure merge of main (10541d8f47). My earlier `git diff --stat`
  of 609fd1e9ce..10541d8f47 over `prototype` and `.github` shows only a qa check from main
  (`tests/qa/check_qa_ir12_after_merge.ts`), none of DD-3's files.
* After a8f6c77b6a: the head moved to 9475f8b643, claude[bot]'s merge of origin/main.
  * `git diff a8f6c77b6a 9475f8b643` touches 36 files, and none of them is a file DD-3 changes (the `comm` of the two
    file lists is empty).
  * `git diff origin/main 9475f8b643` lists 23 files, all of them DD-3's own.

**Summary: 0 Important, 0 Nit, 0 Pre-existing** (no new findings)

## Round-3 findings
* **4 (Important), fixed. It fixes the root cause.**
  * `api/tsconfig.build.json` now compiles `../tools/first-owner.ts` and `../tools/outbox-state.ts`.
  * Both tools name `node tools/<name>.js` for the deployed image.
  * `RUNBOOK-deploy.md:50` and `:94` now say `node tools/first-owner.js`, as a one-off task on the service's own task
    definition.
  * The new check `serviceImageToolGaps` (in `tests/check_dd3_compiled_paths.ts`) reads each tool's header. A tool that
    says it runs on the service's own image must be in the build's include and must carry a `node tools/<name>.js`
    usage line.
  * Evidence (run here):
    * In a worktree of a8f6c77b6a the check gives 11 passed, 0 failed.
    * With `outbox-state.ts` taken out of the include: 10 passed, 1 failed, naming
      `outbox-state.ts: not in api/tsconfig.build.json's include`.
  * The builder's replayed tree matches the head's `first-owner.ts` and holds `tools/first-owner.js` and
    `tools/outbox-state.js`. Neither has a `.ts"` literal left.
  * With `NODE_OPTIONS=--no-experimental-strip-types`:
    * `node tools/first-owner.js` loads its whole import graph and prints its usage line (exit 0).
    * `node tools/outbox-state.js` with two well-formed UUIDs gets past its dynamic imports to the Prisma query. It
      stops there only because the scratch database is no longer running.
  * Other tools: only these two describe running on the service's task definition. The fresh reviewer's
    RUNBOOK-restore.md question is answered at `RUNBOOK-restore.md:42`: use the migration task definition, which keeps
    the prisma CLI and tsx.
* **5 (Nit), fixed.** `Dockerfile:58-59` now runs tsc on its own, with its output in a file, so a tsc error stops the
  `&&` chain before the file count.
* **6 (Nit), fixed.** `deploy/cdk/README.md:71` names `MigrateImageDigest`, and says a hand `cdk deploy` passes both
  digests.

## deploy.yml (29cae0676c)
Its changed lines are identical to `product/qa/reviews/claude-runtime-prodimage.deploy-yml.patch` (a line-by-line diff
of the two shows nothing). So round 1's check of the patch holds, and round 1's merge-order question is resolved.

## Journey test
Not applicable (no screen).

Reviewer: Approve 9475f8b643044880aae2e89036919eced44f4be7

---

# Round 4b (fresh reviewer, whole head 9475f8b643)

*Two reviews of the same head ran at once from two lane sessions: the diff-only round 4 above (Approve) and this fresh whole-head review (Changes, Important 7). The worse verdict stands: Changes on 9475f8b643. Important 7 is fixed in a5f8e64378, and the next head needs its own review.*

`Fresh reviewer` (REVIEW.md §6): a reviewer context with no earlier round on this PR read the whole diff
`git diff origin/main...9475f8b643044880aae2e89036919eced44f4be7`, formed its view, and only then read rounds 1 to 3.
The PR is risky (the deploy workflow, `studio/deploy/`, the migration image), so §5 applies.

**Summary: 1 Important, 0 Nit, 1 Pre-existing**

## Earlier findings
* **4 (Important), fixed. It fixes the root cause.** `api/tsconfig.build.json:10` compiles `tools/first-owner.ts` and
  `tools/outbox-state.ts`; their usage lines and RUNBOOK-deploy.md:50/:94 say `node tools/<name>.js` on the service's
  own task definition. Checked under plain node in a scratch worktree of the head (Node 24.21.0, studio
  `node_modules` in studio/, env/node's at `prototype/node_modules` as the Dockerfile puts them,
  `NODE_OPTIONS=--no-experimental-strip-types`):
  * `tsc -p api/tsconfig.build.json --listEmittedFiles` exits 0 and emits 1200 files, `tools/first-owner.js` and
    `tools/outbox-state.js` among them.
  * `node tools/first-owner.js` (static imports: the whole graph loads) runs to the settings loader
    (`ConfigRefused … PLATFORM_ENVIRONMENT`), and `node tools/outbox-state.js --firm <uuid> --outbox <uuid>` loads its
    dynamic `import("../api/src/core.ts")` (rewritten to `.js`) and stops at Prisma's "Can't reach database server".
    No `ERR_UNKNOWN_FILE_EXTENSION`.
  * No bare import in the emitted files names a devDependency (env/node's ajv and @anthropic-ai/sdk come from
    `prototype/node_modules`).
  * The new check catches the gap: with `first-owner.ts` taken out of the include, `check_dd3_compiled_paths.ts` gives
    10 passed, 1 failed, naming it.
  * No other tool, script or runbook runs tsx on the serving image: `sealed-store-report.ts`, `audit-chain-verify.ts`
    and `secrets-live-check.ts:146` all run on the migration task definition (see finding 7 for that one).
* **5 (Nit), fixed.** `Dockerfile:55-56`: tsc's output goes to a file in its own `&&` step, so its exit code stops the build.
* **6 (Nit), fixed.** `deploy/cdk/README.md:71` names `MigrateImageDigest` and says a hand `cdk deploy` passes both.

## Findings

### 7. Important: the stack's migration task definition no longer follows the deploy, but the runbooks still run on it
* **Where:**
  * `deploy/cdk/lib/service.ts:195` and `:352`: the stack's migration container now runs `MigrateImageDigest`.
    Before this PR it ran `ImageDigest`, which every deploy moved forward.
  * `tools/rollback.sh:60`: the deploy's service step changes `ImageDigest` only and keeps every other parameter
    (`UsePreviousValue`), so `MigrateImageDigest` changes only on a hand `cdk deploy`.
  * `.github/workflows/deploy.yml:204-229` (and :320-345): the migration runs on a copy in the separate family
    `xr-<stage>-migrate-deploy`, which is deregistered afterwards. The patch also drops the old comment
    "CloudFormation's own revision gets the digest in the service step", which was true until now.
  * Who still runs one-off tasks on the stack's own migration task definition:
    * `deploy/RUNBOOK-restore.md:42` (changed in this PR to send it there): `migrate status`, `migrate diff` and
      `tools/audit-chain-verify.ts`.
    * `deploy/cdk/bin/secrets-live-check.ts:82,143-146`: S6 (the serving image's `Cmd` on the migration task
      definition) and S7 (`tools/sealed-store-report.ts` with tsx).
    * `deploy/RUNBOOK-secrets.md:63` (the sealed-store report).
* **Bug class:** a deploy parameter that nothing advances (stale pinned image).
* **Effect:**
  * After the founder's hand `cdk deploy`, every automatic deploy moves the service forward and leaves the migration
    task definition on the migrate image of that hand deploy. The restore drill's `migrate status` and `migrate diff`
    then compare the database against an older migrations folder, and fail or mislead.
  * The secrets live check's sealed-store report then counts with an older `STORES` list, and the S6 start check runs
    older code, while the evidence file names the serving image's digest. A store added since then is missed without
    any message.
  * Before that hand `cdk deploy`, the old template keeps the migration container on `ImageDigest`. The first deploy
    then moves it to the compiled serving image, which has neither prisma nor tsx, so these one-off tasks fail outright.
* **Fix (either one):**
  * (a) Make the deploy move both digests. `rollback.sh` gets an optional `--migrate-digest` and sets
    `MigrateImageDigest` when the stack's parameters include it. The deploy's service step passes `$MIGRATE_DIGEST`.
    `--current` can print both, so the way back restores the pair.
  * (b) Make each one-off user register a copy at the current migrate digest, as deploy.yml does. That means
    secrets-live-check, plus a command in RUNBOOK-restore and RUNBOOK-secrets.
  * Either way, add a test that fails today. For (a): a `rollback.sh --dry-run` case whose `update-stack` names
    `AppMigrateImageDigest…` with the new value. For (b): a check in secrets-live-check's test that the task definition
    it runs uses the stage's current migrate digest.
* **Root cause or symptom:** (a) fixes the root cause.

### 8. Pre-existing: fixing forward after a failed migration runs an image that lacks the failed migration
* **Where:** `deploy/RUNBOOK-deploy.md:82` runs `prisma migrate resolve --rolled-back <name>` from "the migration task
  definition".
* **Bug class:** a runbook step on the wrong image.
* **Detail:** after a failed migration the service step never ran. So even before DD-3, the stack's migration task
  definition was on the earlier image, whose `prisma/migrations` does not hold the new migration. Prisma refuses
  `migrate resolve` for a migration it cannot find locally (P3017). The step needs a copy at the failed run's digest,
  as the deploy makes. This is not caused by this PR: log it for a later row. Fix (a) of finding 7 would not cover it.

## Checked and fine (run here; scratch worktree of the head in /tmp, removed afterwards; no docker build, no port 4400)
* **Tests**, run from prototype/ with `--tsconfig studio/api/tsconfig.json` in the clean checkout:
  * `check_dd3_compiled_paths.ts`: 11 passed, 0 failed.
  * `check_features_registry.ts`: 27 passed, 0 failed.
  * `check_bypass_uses.ts`: 52 passed, 0 failed.
  * `check_ops_outbox_state.ts`: 15 passed, 0 failed.
  * The cdk suite (`npm test` in studio/deploy/cdk): 276 passed, 0 failed.
  * `product/tools/check-deploy-trigger.sh`: 39 passed, 0 failed.
* **deploy.yml (29cae0676c).**
  * Its +/- lines against origin/main are exactly the staged patch's (sorted diff empty), and the YAML parses.
  * The migration copy swaps in `MIGRATE_DIGEST` through the same `@sha256:` substitution, so it works on the old
    template (container on `ImageDigest`) and on the new one (`MigrateImageDigest`).
  * The build refuses a missing migrate digest, one equal to the serving digest, and different digests between staging
    and production.
  * Rollback: `rollback.sh:50`'s `^(App)?ImageDigest` does not match `AppMigrateImageDigest…`, so the way back changes
    the serving digest only. An earlier serving image on a newer schema is the existing additive-migration rule.
* **cdk.** The service container is on `ImageDigest` and the migration container on `MigrateImageDigest`.
  `imageFindings` holds exactly those two parameters, and its fail tests cover both swaps and a third parameter.

## Journey test
Not applicable: an infrastructure row with no screen. The compiled server serves the same `web/dist`.

## Questions (left-out work, for the Lead)
* The merge order and the hand `cdk deploy` with `MigrateImageDigest` (rounds 1 and 3) still stand. Finding 7 changes
  the second: with fix (b), the runbook has to say which migrate digest to pass, and keep passing it.

Fresh reviewer: Changes 9475f8b643044880aae2e89036919eced44f4be7

---
# Round 5 (fresh reviewer, whole head 2ca41a33f6)
Head `2ca41a33f67fcfcc64582fe9438f11eb837a70fe`, scope `git diff origin/main...2ca41a33f6` (25 files). A fresh reviewer
context with no earlier round on this PR (REVIEW.md §6). Risky PR: deploy workflow and deploy paths (§5). I formed my
view from the diff before reading rounds 1 to 4b.

**Summary: 1 Important, 2 Nit, 0 Pre-existing**

## Earlier findings
* **1, 4 (Important), still fixed; no regression.** `docx.ts` names its worker of its own kind, and the service-image
  tools are compiled and run with `node tools/<name>.js` (`check_dd3_compiled_paths.ts` 12/12).
* **2, 3, 5, 6 (Nit), still fixed.**
* **7 (Important): fixed at the root cause on a stack that has the parameter, but with a gap. Finding 9 below is that gap.**
  `rollback.sh:63-92` moves `MigrateImageDigest` in the same update as `ImageDigest`. Effect 3 of finding 7 is the window
  before the hand `cdk deploy`: the old template keeps the migration container on `ImageDigest`, so the first deploy
  after the merge moves it to the compiled image. That window is still open. I accept it as resolved (§5) for one reason:
  the one-off tasks then fail loudly (no prisma, no tsx), and nothing gives a wrong answer without a message. A Question
  below asks for one line in the merge steps.
* **8 (Pre-existing):** unchanged and still open; it is the Lead's question.

## Findings

### 9. Important: when the ECR tag lookup fails, rollback.sh reports "built before DD-3" and leaves the migrate digest stale
* **Where:**
  * `studio/tools/rollback.sh:78`: the tag list call ends in `2>/dev/null || true`, and so does the `<tag>-migrate`
    lookup at `:80`. Any AWS error (throttling, AccessDenied, network) gives an empty list.
  * `:83` then prints "has no -migrate image … (built before DD-3)", and `:91-92` keeps `MigrateImageDigest` with
    `UsePreviousValue`. The script exits 0.
  * `:87`: when `NOW` already equals `DIGEST` (a re-run), an empty `MDIGEST` counts as "nothing to do", so a stale migrate
    digest is never brought in line.
  * `.github/workflows/deploy.yml:246` and `:362`: the deploy has this run's `$MIGRATE_DIGEST` in its environment, but it
    calls `rollback.sh "$DIGEST"` without `--migrate-digest`. So the tag lookup is the only path, and it fails silently.
* **Bug class:** error swallowed as absence. The script says "the pair always comes from one build" (`:13-16`), and a
  transient error breaks that with exit 0.
* **Proof (run here, fake `aws` on PATH whose `imageTags` call exits 254 with ThrottlingException):**
  * Stack on `D_OLD`/`M_OLD`, `rollback.sh D_NEW --stage staging`: exit 0, the note "built before DD-3", and
    `update-stack` sent `ParameterKey=AppMigrateImageDigest1234ABCD,UsePreviousValue=true`.
  * Stack already on `D_NEW`: "nothing to do", exit 0, and the migrate digest stays `M_OLD`.
  * `check_dd3_rollback_pair.sh` has no case for a failed lookup, so it passes.
* **Effect:** this is finding 7's stale migration task definition again, now with a log line that says it is expected.
  `RUNBOOK-restore.md:42` (`migrate status`/`migrate diff`), the secrets live check's S6/S7
  (`secrets-live-check.ts:143-146`) and `RUNBOOK-secrets.md:63` would run an older build's migrations and `STORES`, with
  no message.
* **Fix:** in `rollback.sh`, tell "the call failed" apart from "no such image":
  * A non-zero exit from the `imageDigest=$DIGEST` tags call refuses with exit 1 before `update-stack`.
  * In the `imageTag=$t-migrate` lookup, only `ImageNotFoundException` counts as absent. Any other error refuses.
  * Add a fail case to `check_dd3_rollback_pair.sh`: the fake's `imageTags` call errors, and the test expects exit 1
    with no update. Today it gets exit 0 plus an update.
  * Optional, but it removes the dependency on tags: deploy.yml's two service steps pass
    `--migrate-digest "$MIGRATE_DIGEST"`. The founder merges workflow files.
* **Root cause or symptom:** the rollback.sh change fixes the root cause.

### 10. Nit: the dry run prints a different update from the one a real run sends
`rollback.sh:74-76` never sets `MDIGEST` in a dry run, so the printed `update-stack` (`:91-92`) shows
`ParameterKey=AppMigrateImageDigest,UsePreviousValue=true`. A real run sends the new migrate digest. Bug class:
dry run not faithful. Fix: in a dry run, put a placeholder `ParameterValue=sha256:<the -migrate image of each tag>` for
`MKEY`, as `NOW` does at `:59`.

### 11. Nit: the usage line leaves out the new option
`rollback.sh:35`'s usage message omits `--migrate-digest`, which the header at `:4` lists. Bug class: stale usage text.
Fix: add `[--migrate-digest <sha256:digest>]`.

## Checked and fine (run here on the head checkout; no docker build, no port 4400; no tracked file changed)
* **Tests:**
  * `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_dd3_compiled_paths.ts` from prototype/: 12 passed,
    0 failed.
  * `bash studio/tests/check_dd3_rollback_pair.sh`: 11 passed, 0 failed.
  * cdk `npm test`: 276 passed, 0 failed.
  * `product/tools/check-deploy-trigger.sh`: 39 passed, 0 failed.
* **Parameter keys.** `CfnParameter(this, "MigrateImageDigest")` inside the `App` construct gives
  `AppMigrateImageDigest<8 hex>`. `:57`'s `^(App)?ImageDigest[A-F0-9]*$` cannot match it (the text after `App` is
  `Migrate…`), and `:64`'s `^(App)?MigrateImageDigest…` cannot match `AppImageDigest…`. Exactly one serving key is
  required (`:58`). More than one migrate key is refused (`:65`). A stack without the key is updated as before.
* **ECR output.**
  * Several tags: each `<tag>-migrate` is tried in turn and the first digest is taken.
  * Tags ending `-migrate`, and the literal `None` (no tags), are skipped (`:79`).
  * IAM: `deploy-access.ts:64-65` grants `ecr:DescribeImages` on the stage's repository to both roles.
  * Tags are immutable (`service.ts:181`), and no ECR lifecycle rule expires the extra `-migrate` images.
* **"Nothing to do."** It holds only when the serving digest matches and the migrate digest either matches or was not
  found. The second half is finding 9.
* **bash 3.2.**
  * Array append `+=()` and `"${params[@]}"` (never empty) both work on 3.2.
  * `tr -s '[:blank:]'`, `grep -c .` and `case` are all 3.2-safe.
  * Nothing uses `mapfile`, `${x,,}` or associative arrays.
* **deploy.yml.**
  * The build pushes `<tag>-migrate` to the same repositories. It refuses a missing migrate digest, one equal to the
    serving digest, and different migrate digests between staging and production.
  * The migration copy runs `MIGRATE_DIGEST`, on the old and the new template alike.
  * The smoke-failure rollback to `$PREVIOUS` (`:258`, `:373`) looks up `$PREVIOUS`'s own `-migrate` image. A pre-DD-3
    `$PREVIOUS` keeps the new migrate digest. That is safe: migrations are additive and were already applied.
  * A re-run (`PREVIOUS = DIGEST`) is still refused at `:256`.
* **`--current`** is unchanged: it prints the serving digest alone and refuses `--migrate-digest`. So the callers at
  `deploy.yml:187,297,303` and `load-sec3.yml:95,115` read what they read before.
* **Users of the migration task definition.** With finding 9 fixed, `RUNBOOK-restore.md:42`,
  `secrets-live-check.ts:82,143-146` and `RUNBOOK-secrets.md:63` all run the current build's migrate image.
  * That image is the `build` stage, which holds tsx, the prisma CLI and the compiled `.js`.
  * So S6 (the serving image's `Cmd`, `node deploy/container-entry.mjs` → `main.js`) and S7 (tsx with
    `sealed-store-report.ts`) both run there.

## Journey test
Not applicable: an infrastructure row with no screen. The served `web/dist` is the same build, so I give no score.

## Questions (left-out work, for the Lead)
* Merge steps (`qa/reviews/claude-runtime-prodimage.pr-comments.md` step 5) say only "before the founder's next hand
  `cdk deploy`". Add one line: do the hand `cdk deploy` with `MigrateImageDigest` soon after the merge, and before any
  restore drill or secrets live check. Until then the stack's migration task definition runs the compiled image
  (finding 7, effect 3).
* Finding 8's row and the staging run id and image size are still to come, as rounds 4 and 4b say.

Important open: 9.

Fresh reviewer: Changes 2ca41a33f67fcfcc64582fe9438f11eb837a70fe

---
# Round 6 (fresh reviewer, whole head 18c601220e)
Head `18c601220e010922a581fe4a50308809e9d92234`, scope `git diff origin/main...18c601220e` (25 files). This is a fresh
reviewer context with no earlier round on this PR (REVIEW.md §6). It is a risky PR (deploy workflow and deploy paths,
§5). I formed my view from the diff and the runs below before reading rounds 1 to 5.

**Summary: 0 Important, 1 Nit, 0 Pre-existing** (new findings only; finding 8 stays open as Pre-existing from round 4b)

## Earlier findings
* **9 (Important): fixed, at the root cause.** `tools/rollback.sh:45-53` adds `ecr_`. Each branch was checked:
  * **Exit codes inside `$(...)`.** `out=$(aws_ ecr "$@" 2>"$err"); code=$?` is a plain assignment, because `local`
    is on its own line. So `code` is the CLI's exit status, not `local`'s. The return of `ecr_` is the exit status of
    the command substitution at `:92` (`tags=$(ecr_ …) || refuse`) and at `:96` (`m=$(ecr_ …); rc=$?`).
  * **The tags call (`:92-93`).** Any non-zero result refuses with exit 1 before `update-stack`. That includes 3: the
    digest was found at step 1, so its disappearance is not absence either.
  * **The `-migrate` lookup (`:97-98`).** Only 3, which means ECR's `ImageNotFoundException` in stderr, moves on to the
    next tag. Every other non-zero result refuses with exit 1. A zero result must also be a digest (`:99`).
  * **Re-runs.** A refused lookup exits before the "nothing to do" check at `:105`, so a re-run whose lookup fails can
    no longer say "nothing to do".
  * **`set -uo pipefail` without `-e`.** No path depends on `-e`, and every status is tested explicitly.
  * **bash 3.2.** It uses only `local`, `$(...)`, `return N` and `+=()`; no 4.x feature.
  * **The temp file.** It is removed on every path. If `mktemp` fails, `2>""` fails the redirection, and the code
    returns 1 and refuses. That is the safe direction.
  * **The dry run.** It never reaches `ecr_`.
* **Test proof.** `check_dd3_rollback_pair.sh`'s three new cases would fail without the fix:
  * The tags call is throttled: exit 1, no update, and the error named.
  * The `-migrate` call is throttled: exit 1, no update.
  * A throttled re-run never prints "nothing to do".

  Under the code before 433904a64e, each of these exited 0: an update in the first two, "nothing to do" in the third.
  The fake's throttle exits 254, as `ImageNotFoundException` does, so only the message tells them apart, which is the
  point. The pre-DD-3 case (real `ImageNotFoundException`) still passes: the migrate digest is kept and the script says
  so.
* **10 (Nit): fixed.** The dry run now sets a placeholder `MDIGEST`, so the printed `update-stack` names
  `ParameterKey=AppMigrateImageDigest,ParameterValue=sha256:<…-migrate image>`, as a real run does. I ran it here.
* **11 (Nit): fixed.** The usage line (`:36`) lists `[--migrate-digest <sha256:digest>]`.
* **1, 4, 7 (Important): still fixed, no regression.** 7's pre-cdk-deploy window has its line in merge step 5 of
  `qa/reviews/claude-runtime-prodimage.pr-comments.md`, as round 5's Question asked.
* **2, 3, 5, 6 (Nit): still fixed.**
* **8 (Pre-existing):** unchanged. It is the Lead's to log.

## Findings

### 12. Nit: an ECR error in the two existence checks is reported as "not in the repository"
`tools/rollback.sh:57-58` (the serving digest) and `:83-84` (`--migrate-digest`) still send the CLI's output to
`>/dev/null 2>&1`. A throttle or AccessDenied there refuses, which is safe: exit 1, nothing updated. But the message
says the digest "is not in xr-<stage>-studio", which sends the operator to look for a missing image during a rollback.
Bug class: misleading error text. Fix: call `ecr_` there too, and keep "not in" for return 3 only.

## Checked and fine (run here on the head checkout; no docker build, no port 4400; no tracked file changed)
* **Test runs:**
  * `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_dd3_compiled_paths.ts`, from prototype/: 12 passed,
    0 failed.
  * `bash studio/tests/check_dd3_rollback_pair.sh`: 14 passed, 0 failed.
  * `shellcheck -S warning studio/tools/rollback.sh`: clean.
  * cdk `npm test`: 276 passed, 0 failed.
  * `product/tools/check-deploy-trigger.sh`: 39 passed, 0 failed.
* **Dry runs.** `rollback.sh <digest> --dry-run --stage staging` exits 0 and calls nothing. So does the same command
  with no `aws` on PATH (the default stage).
* **deploy.yml.** Its +/- lines are identical to the staged `claude-runtime-prodimage.deploy-yml.patch`.
  * The build pushes `<tag>-migrate` with the same immutable tag scheme, to both repositories.
  * It refuses a missing migrate digest, one equal to the serving digest, and a staging/production mismatch.
  * The migration copy runs `MIGRATE_DIGEST`, whichever template the stack has.
  * The service step (`:246`, `:362`) and the smoke-failure way back (`:258`, `:373`) go through `rollback.sh`, which
    now moves the pair or refuses.
* **Dockerfile, loaders, cdk.** Nothing changed here since round 5.
  * The `migrate` target is the `build` stage. The `run` stage copies `prune`, with `NODE_OPTIONS=--no-experimental-strip-types`.
  * The `SRC_EXT` and `KIND` loaders and the docx worker name are as before.
  * `imageFindings` requires exactly `ImageDigest` and `MigrateImageDigest`, each on its own task definition.

## Journey test
Not applicable: an infrastructure row with no screen. The served `web/dist` is the same build, so I give no score.

## Questions (left-out work, for the Lead)
* Optional, as in round 5: deploy.yml's service steps could pass `--migrate-digest "$MIGRATE_DIGEST"`, so the deploy
  does not depend on the tag lookup. It is a workflow file, so the founder merges it. This is not a finding.
* Finding 8's row, the staging run id and the image size are still to come (merge step 6).

Important open: none.

Fresh reviewer: Approve 18c601220e010922a581fe4a50308809e9d92234
