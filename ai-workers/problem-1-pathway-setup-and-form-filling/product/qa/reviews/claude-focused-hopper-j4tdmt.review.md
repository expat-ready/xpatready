# Review, round 1: PR #7411, FILM-RECORDER-RETAINER (item R1.80, bug QA-1360 Blocker)

Branch `claude/focused-hopper-j4tdmt`, head `dfce1eda9feafb31ff7f56d6ff98ed59960c618b`, diff `git diff 9ffecf842b..dfce1eda9f`
(one commit; two files: `prototype/studio/tests/demo/capture-demo.ts` +13 −22, and the PR body record).
Reviewed by reading the code against the app, per root `REVIEW.md`. Not a screen, so no screen-review checklist and no
journey score (the recorder is the walk; the caller asked for the 8-minute recorder not to be re-run here; the builder's
results are taken as reported below).

**0 Important, 2 Nit, 0 Pre-existing**

## What the row claims, and whether it is shown
Row (BACKLOG FILM-RECORDER-RETAINER): the recorder's set-up uses the golden copy's "Standard retainer" instead of adding its
own (or picks it by name), and scene 4 prepares the retainer. Done when: `capture-demo.ts` on an isolated copy passes scenes
1 to 12, and the scene 4 step names the template it used.

* **Root cause, not symptom.** The second template came from the recorder's own set-up upload ("Standard retainer (Sample)").
  The PR removes that upload (the cause) and also picks the template by name in scene 4, so the scene keeps working if the
  firm later has more than one template. Both of the row's options are done.
* **Golden copy seeds "Standard retainer".** `studio/samples/demo-front-office.json:5` `"retainerTemplate": { "name": "Standard retainer" }`,
  written by `api/src/demo-front-office.ts`; `tests/check_ir2c_demo_front_office.ts` checks it. Matches `TEMPLATE` at `capture-demo.ts:113`.
* **API path and shape.** `GET /api/front-office/retainer-templates` exists (`api/src/front-office/retainers/routes.ts:45`,
  `agent/retainer:list`, which the Owner holds); `service.ts:292-294` returns an array of `{ id, name, kind, version, active, … }`.
  The recorder's filter `t.active && t.kind === "RETAINER"` (`capture-demo.ts:116`) is the same filter the dialog uses
  (`web/src/modules/front-office/retainers/retainer-card.tsx:23`; contract `Templates`, `contract.ts:24`).
* **Option text.** The dialog renders `{t.name} (version {t.version})` (`retainer-card.tsx:79`); the recorder's anchored
  regex `^Standard retainer \(version \d+\)$` (`capture-demo.ts:166`) matches it and cannot match the old "(Sample)" name.
  `selectOption({ label: used })` uses the exact text read from that option.
* **Waits fail loudly.** The option wait is 30 s with no `.catch` (`:167`); `waitForURL` 15 s (`:170`) as before. A renamed
  template fails scene 4 at the Template field with a clear timeout, not later on the retainer page.
* **Nothing left depends on what was removed.** `staffInit` has no other use (grep: none); the recording flag it also set is
  set on the film context at `:122`; the film signs in by its own `sessionStorage` call at `:144`. No other "(Sample)" template
  reference remains in the file. `token` is still used by the set-up read.
* **Done when.** Builder's run on isolated copy `rt_filmret` :4487 (not :4400): PASS 12 of 12, exit 0, scene 4 note
  `prepared from the template "Standard retainer (version 1)"`. Mutation: main's unchanged recorder on `rt_filmmut` :4488
  fails scene 4 (`waitForURL` timeout) and scene 5 (no signing link), exit 1. So the recorder run proves the fix and would
  fail without it. Typecheck and eslint exit 0 (CI enforces these; not re-judged).
* **Scope.** One file, set-up block and scene 4 only; the header comment is updated to match. Small, as asked for the scene 7
  lane that follows. Not risky under `REVIEW.md` §5 (no money, permissions, schema, CI or merge rules).
* **Judgement rules (§9).** Rule 12 (every file belongs to the row): yes. Rule 92 (root cause with evidence): yes, a mutation
  run is given. The PR body's founder lines are in plain words (rule 99).

## Findings

1. **Nit** (bug class: set-up read not checked) `capture-demo.ts:115-117`. The set-up read ignores the HTTP status and does
   not stop when "Standard retainer" is missing: a 401 or an empty list is written as `none` in `capture.json` and the run
   carries on to fail 30 s later inside scene 4, after scenes 1 to 3 are filmed. Fix: if the status is not 200 or `names`
   lacks `TEMPLATE`, print `FAIL  set-up: …` and `process.exit(3)`, as the sign-in check at `:106` does.
2. **Nit** (bug class: unescaped input in a regex) `capture-demo.ts:166`. `TEMPLATE` goes into `new RegExp` unescaped. Safe
   for "Standard retainer" today; a later name with `(`, `.` or `+` would mismatch. Fix: escape it
   (`TEMPLATE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")`) or match with `hasText: \`${TEMPLATE} (version\`` plus a `startsWith` check.

## Questions (left-out work, P-582)
* None found: the row asked for nothing beyond this file. The cloud image's missing Playwright ffmpeg 1013 (the PR's Checks
  section) is an environment limit, not part of this row; the Lead may want a row for it if cloud lanes are to record video.

Reviewer: Approve dfce1eda9feafb31ff7f56d6ff98ed59960c618b
