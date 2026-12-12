# Review: PR #6512, runtime DD-2a (studio npm scripts and generated OpenAPI)

Branch `claude/runtime-dd2a-scripts`, head ed614d2d138c64cdab1c79e80ac57d8454c5b90e, round 1, whole diff against
merge base 145bf8b43a (5 files: studio `package.json` scripts, `tools/test.sh`, `tools/openapi.ts`, generated
`openapi.json`, the PR body file). Reviewer: a fresh Claude Code context that did not build this. Judged against
BACKLOG row DD-2a and the PR body, per root `REVIEW.md`. This is tooling: there is no concept, no screen and no journey,
so no journey-test score is given (not applicable, per the brief). This is not a risky PR (REVIEW.md §5): no money,
permissions, schema, migration or `.github/` change.

**Summary: 2 Important, 1 Nit, 1 Pre-existing**

## What I checked myself (US$0, no suites run, no model call)
| Check | Result |
|---|---|
| `npx tsx tools/openapi.ts --check` | exit 0, "171 schema(s) from 42 contract file(s); 0 part(s) zod could not express" |
| Determinism: generate twice | same sha256 both times (372b292e…); committed file unchanged |
| Locale: `--check` under LC_ALL C, en_US, da_DK, lt_LT, tr_TR, et_EE | exit 0 in each (the `localeCompare` sort is stable here) |
| Contract change without regeneration (`contracts/runtime.ts` first `z.string()` to `z.string().min(1)`) | `--check` exit 1 ("FAIL openapi.json is stale"); reverted, `--check` exit 0 |
| Every zod export found (scratch script over `contracts/*.ts`) | 171 ZodType exports, all registered; 0 exported twice; 0 schemas hidden in exported objects; 86 non-schema exports are functions or strings. Nothing missed or mis-named (`<file>.<export>`) |
| Schema names against `^[a-zA-Z0-9._-]+$` | 171 of 171 match |
| `$ref` targets | 35 distinct, all `#/components/schemas/<name>`, all exist; no `$defs` |
| Document shape | `openapi: 3.1.0`, `info.title`, `info.version`, `paths: {}`, `components.schemas` |
| Each schema against the draft 2020-12 meta-schema (Ajv2020, ajv 8.20.0, already installed) | **fails**: see finding 1 |
| `npm test -- --list` | exit 0; the argument reaches run-suites.sh (1,054 suites listed), c8 summary printed (0/0, as nothing ran) |
| `bash -n tools/test.sh` | exit 0 |
| `npx eslint --pass-on-unpruned-suppressions tools/openapi.ts` | exit 0 |
| Scripts call CI's commands | lint = ci.yml job gates' `npx eslint . --pass-on-unpruned-suppressions` (ci.yml:709, without the JSON report); typecheck = job types' `node "$P/tools/typecheck.mjs"` (ci.yml:635); test = `product/tools/run-suites.sh` (ci.yml:508). No second way. |
| No new dependency, no `.github/` change | yes: zod 4.6.7, c8 12.0.0, tsx 4.23.15 already in package.json; diff touches no `.github/` |
| Row "Deletes" (long-hand commands in README or skills) | grep of `.claude/`, `studio/DEVELOPING.md`, `WAY-OF-WORKING.md`, `STANDARDS.md`: only `.claude/approvals.yml:93` (a path list, not an instruction). Agrees with the PR body |
| Working tree after checks | clean (`git status` empty) |

Not checked by me (the builder's claims, from the PR body): the full fresh-worktree runs of `npm run lint`,
`npm run typecheck` and `npm test` (exit 0 / exit 1 on a broken file), and the coverage figures.

## Findings

1. **Important** - `prototype/studio/tools/openapi.ts:37-41` - bug class: **wrong key deleted, spec-invalid output**.
   The comment says the registry form gives each schema "its own $schema and id" and that both are removed, but zod 4
   emits `$id`, not `id`: `delete rest.id` removes nothing, so all 171 entries in `openapi.json` keep
   `"$id": "#/components/schemas/<name>"` (e.g. `openapi.json:12`). An `$id` with a non-empty fragment is not allowed
   in JSON Schema 2020-12, the dialect OpenAPI 3.1 uses. Ajv2020 shows it:
   `ajv.compile(components.schemas["answer-keys.FamilyBody"])` gives `schema is invalid: data/$id must match pattern "^[^#]*#?$"`.
   So the document claimed as "OpenAPI 3.1" fails the meta-schema for each of its schemas, and DD-2b will carry that
   into CI. **Fix:** `delete rest.$id` (drop the dead `delete rest.id`), run `npm run openapi`, commit the new
   `openapi.json`. Prove it with a check that would have failed: for example `--check` (or a small suite) compiles each
   `components.schemas` entry with `ajv/dist/2020` (already installed, no new dependency) and exits 1 on an invalid one.

2. **Important** - `prototype/studio/tools/openapi.ts:6-7` and the PR body ("0 parts zod could not express", "zod's own
   output expressed every contract") - bug class: **claim the output does not prove (silent loss)**. The header says a
   custom check zod cannot express "is written as {} and named on stdout … none is silent". That is true only for types
   such as `z.custom`. `z.toJSONSchema` drops `.refine` / `.superRefine` / `.check` without calling the
   `unrepresentable` handler. I tested this with zod 4.6.7: `z.string().refine(...)` comes out as `{"type":"string"}` and no
   gap is reported. `contracts/*.ts` has 63 such calls (`grep -cE "\.(refine|superRefine|check)\("`), for example
   `contracts/answer-keys.ts:11`, where the reason must be at most 300 characters on one line and the document says
   only "string". Each is silently missing from `openapi.json`. The row asks the PR to *show* whether zod's own output
   can express the contracts, and the count of 0 measures less than it claims. The conclusion (no new dependency) still
   holds, because a third-party generator cannot express a refine function either. But the comment and the evidence are wrong.
   **Fix:** reword the header and the PR body line to say what is dropped (refinements, and with `io: "input"` the
   output side of transforms), and give the count. Better: have the generator print the number of refinements it
   could not carry, so the gap is visible as the header promises.

3. **Nit** - `prototype/studio/tools/openapi.ts:31` - bug class: **one direction for both shapes**. `io: "input"`
   is right for request bodies, but `contracts/` also holds answer shapes (`runtime.CaseNotesView`,
   `setup-checklist.SetupChecklist`, `runtime.ClientOfferView` …). For those, fields with `.default()` come out as not
   required, though the API always sends them. When the paths table arrives (question 1), emit response schemas with
   `io: "output"`. Until then, say "request (input) shapes" in `info.description`.

4. **Pre-existing** - `prototype/studio/tests/check_w1_start_setup.ts` (the builder's evidence, not re-run by me) - bug
   class: **test reads state outside git**. It fails in a second worktree of the same commit (saved answer replays
   PARTIAL with 0 forms) and passes in the lane copy. The PR shows it fails the same way through `run-suites.sh --only`
   with no npm script. It is not caused by this diff and is logged for a later row (the PR's question 3).

## Questions (left-out work, P-582 / REVIEW.md §1)
* **Done when, "on a fresh clone of main the four commands exit 0":** for plain `npm test` this holds only in the
  lane copy. In the builder's fresh worktree it exited 1 because of finding 4. The tech lead decides whether finding 4's
  row must land before DD-2b relies on `npm test`.
* **OpenAPI `paths` is empty** (PR question 1): no route-to-schema map exists, so the document has components only.
  It needs its own row if wanted.
* **`npm test`'s default** (PR question 2): `--changed origin/main..HEAD`, and any argument replaces it. So
  `npm test -- --list` lists all 1,054 suites, not the default selection. This is documented in `tools/test.sh`.
  DD-2b decides what CI calls.
* `studio/tools/*.ts` (now including `openapi.ts`) is in no tsconfig that `typecheck.mjs` checks, so `npm run
  typecheck` does not cover the generator. Name it for a later tooling row if wanted.

Judgement rules (REVIEW.md §9): 12 (every file in the diff belongs to DD-2a: yes), 80 (no account, key or purchase: yes),
92 (the c8 temp-folder fix names its root cause, commit 71a474a492: yes), 105a: no breach found.

Fixes needed for Approve: findings 1 and 2.


Reviewer: Changes ed614d2d138c64cdab1c79e80ac57d8454c5b90e
Verdict: Changes ed614d2d138c64cdab1c79e80ac57d8454c5b90e

## Round 2

Head 8e828d7a66906f67db56ba292dbee0da3dceb3fe. This is round 2, diff only (REVIEW.md §6.2): `git diff ed614d2d13..8e828d7a66`
(bf9800a2b0 `tools/openapi.ts` + regenerated `openapi.json`; 8e828d7a66 PR body). The reviewer is a fresh Claude Code context with no
earlier round on this PR. I also read the whole diff against merge base 145bf8b43a once. `package.json` scripts and `tools/test.sh`
have not changed since round 1. As in round 1, the PR is not risky (REVIEW.md §5) and gets no journey score (tooling, so nothing to walk).

**Summary: 1 Important, 1 Nit, 0 Pre-existing** (Important = round 1's finding 2, still partly open; this round adds no new Important)

### What I checked myself (US$0, no suites run, no model call)
| Check | Result |
|---|---|
| `npx tsx tools/openapi.ts --check` | exit 0. Output: "171 schema(s) … 0 part(s) zod could not express", "122 zod schema(s) with a custom check …; 105 place(s) marked", "ok openapi.json matches the contracts" |
| `$id` / `$schema` left in `openapi.json` | 0 / 0 |
| Every schema against the draft 2020-12 meta-schema (Ajv2020 from the installed node_modules, `strict: false` for the `x-` key; a local check only) | 0 of 171 invalid (round 1: 171 of 171 invalid). `compile` of a `$ref` into the document resolves |
| Mutation: generator keeps `$id` (`delete rest.$id` removed) | `--check` exit 1, "FAIL 171 problem(s) … $id #/components/schemas/answer-keys.FamilyBody". Restored |
| Mutation: one `$ref` points at a missing name (`nope.Missing`) | `--check` exit 1, "$ref #/components/schemas/nope.Missing does not resolve". Restored |
| Mutation: marker written as `false` | `--check` exit 1 (stale). Restored, then `--check` exit 0 |
| Marker count is honest per schema: for each of the 171 exports, I counted the marks in a standalone `z.toJSONSchema(schema, {io:"input", reused:"inline"})` with the same override and compared them with the marks in `openapi.json` with `$ref`s followed | 0 of 171 differ, so the registry form loses no mark that zod's override places |
| Refinements the override never reaches (scratch walker over the zod defs: custom checks on the side of a pipe that `io: "input"` does not emit) | **3 places**: see Important 2 below |
| `npx eslint --pass-on-unpruned-suppressions tools/openapi.ts` | exit 0 |
| Working tree after checks | clean apart from this review file (scratch scripts were deleted; `git status` shows only this file) |

### Round-1 findings
* **1 (Important, fragment `$id`): fixed** in bf9800a2b0, at the root cause. `tools/openapi.ts:48` now deletes `$id`. The self-check
  at `tools/openapi.ts:67-80` fails the run on any `$id`, `$schema`, unresolved `$ref` or bad name. The mutations above show that it
  catches both the round-1 bug and a dangling `$ref`. The meta-schema check that failed in round 1 now passes for all 171 schemas.
* **2 (Important, silent loss of custom checks): partly fixed, still open.** The marker covers each refinement that zod's
  `override` reaches, and the counts agree with a standalone generation (table above). The claims in the header
  (`tools/openapi.ts:6-9`: "Gaps, none silent … each schema that had one carries x-unexpressed-check") and in the PR body ("each
  place in the document carries `x-unexpressed-check: true`") are still not true where the refinement sits on the **output side
  of a pipe**. With `io: "input"`, zod emits only the pipe's input side, so the output side's `.refine` (and its min, max and
  trim) is dropped without a mark and without a stdout line:
  - `contracts/documents.ts:44-50`, `Reject.reason` = `z.string().transform(…).pipe(z.string().min(1).max(…).refine(…).refine(…))`.
    `openapi.json` gives `documents.Reject.properties.reason` as `{"type":"string"}`: both refinements are lost, with no marker.
  - `contracts/submission-record.ts:37`, `CorrectNumber.uci.uci` = `z.string().pipe(plain("the UCI", 40))`, where `plain`
    (`:8-9`) holds a `.refine`. Emitted as `{"type":"string"}` with no marker (and the max of 40 is lost too).
  - `contracts/submission-record.ts:39`, `CorrectNumber.reason`: `plain(...)`'s inner refine is lost. The field still carries a
    marker, but only because a second `.refine` sits on the outer pipe.
  The header also calls a transform "a part zod refuses … written as {}". In input mode zod does not refuse the transform: it
  takes the input side without a word, which is how the three losses above stay silent. Bug class: **claim the output does not
  prove (silent loss)**, the same as in round 1. This fix treats a symptom: it covers the common shape but not the pipe's skipped side.
  **Fix (either one):** (a) in `override`, when `ctx.zodSchema` is a pipe whose emitted side is `in` (its `in` is not a
  transform), walk `def.out`. If it holds a custom check, set `"x-unexpressed-check": true` on `ctx.jsonSchema` and count it.
  Then regenerate. The marked-place count goes up by the unmarked places (at least `documents.Reject.reason` and
  `CorrectNumber.uci.uci`), which shows the fix works. Or (b) change the header line and the PR body line to name the exception:
  "a refinement or limit on a pipe's output side (`.pipe(...)` after a transform or a plain string) is not emitted and not
  marked: 3 places today", and list them. Option (a) keeps the header's promise. Option (b) makes the claim true at no code cost.
  The row's own conclusion is unaffected: no generator can carry these, so no new dependency is needed.
* **3 (Nit, `io: "input"` for response shapes): answered** in the PR body ("kept … goes with question 1"). I accept the reason:
  without `paths`, nothing says which schema is a response. No more action is needed in this PR.
* **4 (Pre-existing, `check_w1_start_setup.ts` in a second worktree): answered** as PR question 3. It stays logged for a later row.

### New in this diff
5. **Nit**, `tools/openapi.ts:65` and the PR body ("122 zod schemas have one"). Bug class: **count measures the wrong unit**.
   The override counts each zod schema *object* it meets. That includes the intermediate copies a chain of `.refine` calls
   creates: `form-library.AcceptsBody` (`contracts/form-library.ts:93-96`, three chained refines) shows up as separate objects
   at path "" with the same body. So 122 counts neither the refinements in the contracts (63 `.refine/.superRefine/.check(`
   calls in `contracts/*.ts`, some in helpers used many times) nor the places in the document (105). **Fix:** print only the
   number of marked places (that number is checked above), or call the 122 "zod schema objects (a refine chain counts each
   link)".

### Done when (row DD-2a), state at this head
Unchanged since round 1, except for the openapi part. openapi.json is generated: `--check` exit 0, and the committed file
matches. The freshness check exits 1 on a stale document; I re-proved this with the marker mutation, and round 1 proved it
with a contract change. The four-commands and coverage lines rest on the builder's evidence in the PR body, which I did not
re-run here, plus round 1's question on plain `npm test` in a fresh clone (finding 4 / PR question 3, for the tech lead).

Judgement rules (REVIEW.md §9) on this diff: 12 (every file belongs to DD-2a): yes. 80 (no account, key or purchase): yes.
92 (the fix names its root cause): yes for finding 1. For finding 2 the root cause, which part `io: "input"` leaves out, is only
partly named. 105a: no breach found.

Round 2 is the last round (REVIEW.md §6.3), and one Important is still open (finding 2, the pipe output-side gap), so the
verdict is Block and the tech lead decides. Either one-line fix (a) or (b) above closes it. A push after this is round 3 and
needs the tech lead's `Lead allows round 3:` line, or a fresh reviewer.

Reviewer: Block 8e828d7a66906f67db56ba292dbee0da3dceb3fe
Verdict: Block 8e828d7a66906f67db56ba292dbee0da3dceb3fe
