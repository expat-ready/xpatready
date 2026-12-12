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
