# Review: AG7109 build rows (records only), head 7150fae7fff58a72bf8c2708d2f0f78bdcd97cd8

Round 1, fresh reviewer, full review of the head. Base `origin/main` at `61c5ced2`.

**2 Important, 2 Nit, 0 Pre-existing**

## What I checked
* The diff: two new files only (`design/ag7109-build-rows-2026-12-09.md`, `qa/reviews/claude-vigilant-mendel-1r7tw9.pr-body.md`); no BACKLOG edit, no app code.
* Spike §5 on `origin/claude/admiring-mayer-4ln231` (`design/ag7109-spike-2026-12-08.md`): every row maps to a §5 row; Edit's 5 lane-days are split E1 1.5 + E2 1.5 + E3 1 + E4 1 = 5; with B170f 1.5, AD 2, ER 1.5 = 10, plus B170d-1's 3 = 13, as §5 says. Correct.
* Decisions: P-955 in `product/DECISIONS.md` (line 21; the "never shown as editable" quote is accurate); P-464..P-476 in `product/decisions/DECISIONS-P-1-to-P-764.md` (P-469, P-470, P-475 read in full).
* Dup check against `product/BACKLOG.md` on `origin/main`: B170 at 1181, B170d-1 at 1412, AG7109-0 at 1418; `B170f|B170h|editForm|form-copy-edits|Edit record|Edits list|Approve & download|edited in app` hit only line 1181. Claim holds.
* `engine/xfa/index.ts` `XFA_SWITCHES`: `formCheck`, `barcodeCheck`, `viewForm`, `validateInApp`, `engineWriter`, all false; no `editForm`. Claim holds.
* Touch paths under `prototype/studio` on main: `api/src/fill-case.ts` (routes `form-copies/:id`, `/validated`, `/lock`, `/file` at 629-632), `sample-validated.ts`, `review-stamp.ts`, `platform/identity/audit.ts`, `prisma/schema/audit.prisma` (`AuditEvent`), `answers.prisma` (`FormInstance` with `lockedKind`, status GENERATED; `ValidatedCopy`), `web/src/runtime/forms.tsx`, `tools/read_validated.py`, `samples/xfa-forms.json` all exist. `api/src/form-copy-edits.ts`, `prisma/schema/form-copy-edits.prisma`, `web/src/runtime/form-viewer/` are absent and correctly called new / created by B170d-1. Newest migration `20261207193500_…`.
* Test names: `tests/check_<row>_<what>.ts` and `…_browser.cjs` match the folder (851 `.ts`, 132 `.cjs`, e.g. `check_b170c_xfa_adapter.ts`, `check_b106_gates_browser.cjs`).
* Form-viewer rule: every row touching `form-viewer/` (E2, E3, E4, B170f, AD's button) waits on B170d-1 directly or through E2→E3→E4. E1 and ER do not touch it. No row touches `api/src/case-prepare.ts`. No row patches `packages/xfa-engine`; scope is IMM 5257 and IMM 1295 (P-470). B170h is not shaped, `validateInApp` stays off, "Unconfirmed: no counsel" present (P-475).
* No personal names; no immigration values beyond the spike's measured facts.

## Findings

### I-1 (Important) AG7109-AD silently departs from P-469 and has no switch. Bug class: unnamed decision conflict.
`ag7109-build-rows-2026-12-09.md` line 39 (AD row): "The server takes the engine's `download` bytes and keeps them as a new copy row". That makes the engine's writer produce the file a person downloads. P-469 (11 Nov): "PDF writer: keep ours, trial later ... switch only if theirs wins clearly" (row B170i, switch `engineWriter`, off). The "Rests on" block cites P-464..P-476 but never names P-469, and AD names no switch, while P-464 says each engine functionality "is switched on only where our tests prove it" and the block itself says "Each engine feature sits behind its own switch". P-955 may well supersede P-469 for edited copies, but that is the Lead's or founder's call, and the house rule is "never deviate silently".
**Fix:** in AD, cite P-469, name the switch that gates engine-made bytes (e.g. AD stays behind `editForm`, or a new `approveDownload: false`; state that `engineWriter` stays off because it means generation, not edits), and add question 3 for the Lead: "engine `download` bytes for edited copies vs P-469; or our writer re-fills from the edited values (spike §6 condition 1, about +2 lane-days)".

### I-2 (Important) AD's "additive column" schema plan does not fit `FormInstance`. Bug class: unchecked schema claim.
`prisma/schema/answers.prisma` line 215: `snapshotId String @unique`. A new `FormInstance` row "linked to the copy it came from" cannot reuse its parent's `snapshotId`, so either a new `AnswerSnapshot` is made (of which facts? the edited values differ from the case facts) or the unique constraint is relaxed, which is not additive. Also, "a later fact change marks it out of date (P-171 (1))" today rests on `ValidatedCopy.factsHash`; `FormInstance` has no such field, so the row needs a second new column or another mechanism. AD's touch list and 2 lane-days do not cover this.
**Fix:** in AD, say how the new row gets its snapshot (and fact fingerprint for out-of-date), list the extra columns or table in the touch list (still additive), and fold it into question 1 so the Lead rules on placement and size together; re-size AD if needed.

### N-1 (Nit) Parallel collisions not flagged.
B170f can run beside E3/E4 (it waits only on E2), and B170f, E2 and E4 all change `engine/xfa/index.ts` and `form-viewer/`. Not a rule break, but one line in "Order and lanes" ("B170f and E3/E4 touch the same viewer files: one at a time, or rebase") saves a lane a conflict. **Fix:** add that line.

### N-2 (Nit) Dup check covers `origin/main` only.
The spike says AG7109-0 was shaped on `lead/2026-12-08`. I searched every remote branch's BACKLOG and `design/` for `AG7109-E1|AG7109-AD|editForm`: only the spike branch and this one hit, so there are no duplicates today, but the file does not say other branches were checked. **Fix:** add one line saying open branches were searched too.

## Questions
* None beyond the PR's two, plus the one I-1 asks for.

## Verdict
Changes: two Important findings, both with one-paragraph text fixes in the AD row. The rest (sizes, dup check, touch paths, form-viewer and case-prepare rules, P-470/P-475 handling, test names) checks out.

Reviewer: Changes 7150fae7fff58a72bf8c2708d2f0f78bdcd97cd8

## Round 2

Diff only: `git diff 7150fae7..494cc3a5` (rows file, PR body; my round-1 file is unchanged in the head). **0 Important, 0 Nit, 0 Pre-existing.**

* **I-1 fixed.** "Rests on" names P-469 (`engineWriter` stays off; it means generation). AD saves edited copies behind a new switch `approveDownload` (added off, turned on in AD's PR; mutation case "`approveDownload` off gives today's behaviour" in the API test). `engine/xfa/index.ts` is in AD's touch list for that switch only. Question 3 puts engine bytes vs our writer re-filling (+2 lane-days) to the Lead. Root cause fixed: the conflict is named, not just hidden behind a switch.
* **I-2 fixed.** AD no longer adds a `FormInstance` row. The version goes in a new insert-only table in E1's area file `prisma/schema/form-copy-edits.prisma`, with an additive migration. `answers.prisma` is struck from the touch list, and the row states the `snapshotId @unique` reason. Re-checked against `prototype/studio`: `fill-case.ts` already sets `ValidatedCopy.factsHash` to `inputHash(cov?.facts ?? [])` (line 571) and compares it with today's `inputHash` for out of date (lines 297, 492, 612). So "reuse `inputHash` and the out-of-date check" is accurate. The area file is created by E1, and AD waits on E4 → E3 → E2 → E1, so it exists before AD starts. The size note (+0.5 if question 1 goes the other way) is fair.
* **N-1 fixed:** the "Same files in parallel" line names `form-viewer/` and `engine/xfa/index.ts` and the rule (one at a time, or merge main before push). It correctly adds AD to the `index.ts` list.
* **N-2 fixed:** the open-branch search is recorded, and it matches my own search.
* The PR body's "What and why" now describes both departures and questions 1 and 3. Sizes are unchanged (13 lane-days). No new touch of `form-viewer/` before B170d-1, none of `case-prepare.ts`, and no engine patch. Rules held: no personal names, "Unconfirmed: no counsel" kept.

Reviewer: Approve 494cc3a500b04c94a62a77f1b469eb144c4ee3e4
