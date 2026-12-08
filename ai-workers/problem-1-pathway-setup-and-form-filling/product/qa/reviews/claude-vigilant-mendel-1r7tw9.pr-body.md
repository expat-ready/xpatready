Title: evidence: AG7109 build rows: ready row texts from the AG7109-0 spike §5 (records only)

Records only: no app code, no migration, no BACKLOG edit, no shared contract changed. Live AI off, US$0.

## Explainer
What changed: one new file, `product/design/ag7109-build-rows-2026-12-09.md`. It holds ready row texts for the Lead, one row per build part of AG-7-109 (in-browser editing, P-955). The rows are: AG7109-E1 edit store (1.5 lane-days), AG7109-E2 typing into the form (1.5), AG7109-E3 buttons and the form's own message boxes (1), AG7109-E4 re-open, lock and the switch on (1), so Edit is 5 lane-days in four rows of 1.5 or less. Then B170f Check form (1.5), AG7109-AD Approve & download (2) and AG7109-ER edit record (1.5). B170h Validate-in-app is listed as NOT shaped (P-475, Unconfirmed: no counsel).
Why: the Lead asked for §5 of the AG7109-0 spike report (#5902) to be turned into ready row texts. #5902 is not merged, so the report was read on its branch `claude/admiring-mayer-4ln231`.
What could break: nothing runs. The risk is in the row texts. A row that touched `web/src/runtime/form-viewer/` before B170d-1 merges, or touched `api/src/case-prepare.ts`, would collide with other work. Each row's touch list and waits-on line rule that out.

## What and why
* Each row has a duplicate check (checked on `origin/main` at `61c5ced2`: there are no Edit, Edit record, Approve & download or B170f rows, and no `editForm` switch), a touch list, a waits-on line, the named test file and its size in lane-days.
* The rows rest on P-955, P-464..P-476 (each engine feature behind its own switch, failing closed and saying why), P-470 (no widening of the engine: IMM 5257 and IMM 1295 only) and P-475 (B170h is not shaped).
* AD departs from the spike in two places (review round 1, I-1 and I-2). (1) The approved edited copy is a new version in an insert-only table in E1's area file, with its own `factsHash` for out of date. It is not a `ValidatedCopy`, because an engine-made copy counted as Adobe-validated would be B170h. It is not a new `FormInstance` either, because `snapshotId` is `@unique`. (2) The engine's save of edited copies sits behind a new switch `approveDownload`. P-469 (our writer, `engineWriter` off) is named. Questions 1 and 3 are on the PR.

## Done when; stop after 3 tries on any step
* The file is merged with one row per build part, each naming its test file and lane-days.
* A fresh Opus reviewer's `Reviewer: Approve <full sha>` names the head.

## Checks and results
* Records only: `git diff --name-only origin/main` shows the rows file and this PR body only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotJJmr5seCv6ui1Mv2
