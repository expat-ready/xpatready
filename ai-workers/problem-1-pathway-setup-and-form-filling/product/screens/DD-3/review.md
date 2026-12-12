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
