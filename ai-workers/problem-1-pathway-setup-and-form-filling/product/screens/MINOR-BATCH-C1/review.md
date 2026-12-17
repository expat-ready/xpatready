# MINOR-BATCH-C1 review: round 1 (PR #7425, head 7f532b44006d64cfb0b2a1068239dced3a6cd3f7, base cd6477f66c)

**0 Important, 3 Nit, 1 Pre-existing.** Verdict: Ship (Approve). Journey score (reviewer, the one score for this check): **9/10, pass**
(`journey-test-reviewer-2026-12-16.md`).

This is a bulk batch of Minor bug fixes, not one screen. So the screen skill's D1–D20 and the BIC (case-side scorecard)
table are N/A: no concept, no new element. I judged each fix against its `qa/BUGS.md` row, the house rules and its check.
REVIEW.md wins on severity and rounds.

## How it was checked
* `git diff cd6477f66c..7f532b4400` read in full (11 source files, 4 new helpers, 8 checks).
* The six pure checks pass on the head. **Fail before:** I put them on a base worktree. QA-190, QA-254 and QA-281 fail on main's
  page files. QA-220, QA-259 and QA-264 fail on import, so I also reverted only the logic line and kept the new exports: each one
  still fails (QA-264: 3 lines, QA-259: 2, QA-220: 1). These are real fail-before/pass-after tests.
* `check_minor_batch_c1.ts 4491 xr_studio_c1`: 12/12 PASS. I did not run QA-217's step in `check_qa196_check_landers.ts`, so I
  judged it by reading the code.
* My own API walk on :4491: an education row from 2015-01 to 2010-06 is flagged on its end (`row` matched). That is the list
  case the row names, which the builder's check does not cover.
* Browser walk on :4491 (see the journey report). `graph.mjs --check`: G1/G2/G4/G5 0.

## Per row
| Row | Fixes what the row says? | Could it break something? | Check |
|---|---|---|---|
| QA-1143 province names | Yes. The select reads Alberta … Yukon. Picked by keyboard, the stored value stays `yt`. | Low. Every `optionsOf` caller (`case-prepare.ts:91,998`, `runtime.ts:705`) matches on the key, never the label. The rename only fires when there are 10 or more labels and all are in the 13. | live, 4 lines |
| QA-1142 period end before start | Yes for "ends before it starts", on the question, in the section summary and on list rows. The row's "not in the future" half is left open, and the PR says so. | **Engine rule P-319 (no combination key, form number or program-specific branch in engine code):** met. Pairing by the library's key suffixes (`_to`, `_to_date`, `_end_date`) is generic. It is not a program branch, and both fields must be date-typed. The answer is still saved. See Nit 1. | live, 5 lines |
| QA-238 PQR pick (pre-qualification question pick) vs unresolved | Yes. It is Check with that reading's note. This applies to new runs only: picks already waiting keep their stored `ready`. | Safe direction: a false match only moves a pick from Ready to Check. | live, 3 lines with controls |
| QA-217 Ready vs unmapped form fields | Yes, in the chosen group. `chosen` is the `groups` map's own object, so the group list count for that group moves too (`review-proposals.ts:86`). | Other groups' counts still count such items as Ready until they are opened (named in the PR). Bulk accept stays safe: `decide()` still refuses. See Nit 2. | live step in qa196 |
| QA-259 merged fact by name | Yes. Both fields are named, no key. | None. | pure, 4 lines |
| QA-264 who-fills change on a withdrawn field | Yes at the release (`who-fills.ts:119`): WITHDRAWN with a note, not listed as released. **Symptom fix, not root cause:** between the field's withdrawal (`library-changes.ts:384` deletes the draft field) and the next release, the change still reads APPROVED. The root fix would end it at withdrawal, as `dropFactFromChanges` does for supplies. The row's complaint, the false RELEASED, is gone. The status change carries no `decidedAt` and no audit line (see Questions). | Only APPROVED who-fills changes whose key has no `canonical_field` row at all change. A released field always has one. | pure, 4 lines |
| QA-220 approved field row | Yes. The note reads "New: approved, released with the next release". No Withdraw is offered. **Your question:** nothing else expects WITHDRAW for an APPROVED change. `row_action` is read only by `library-item-actions.tsx:45,47,65,68`, and `check_c119_library_items.ts:57,168` asserts WITHDRAW only for WAITING changes. The server's withdraw (`library-changes.ts:345`) already refused APPROVED. | The row now falls through to a disabled Delete or Retire with `APPROVED_WHY`. `RowAction` blocks `onAction` while `why` is set (`components/lifecycle/index.tsx:37`). See Nit 3. | pure, 6 lines |
| QA-190 key in the button | Yes. Every `normalize.ts:78–114` template uses only key-shaped tokens, so the `KEY` regex replaces only keys. The button wraps (`whitespace-normal`). | None seen. | pure, plus a page-text line |
| QA-281 double download | Yes. The flag is set synchronously before the first await, and it is released in `finally` (a failed press does not hold the button). | None. | pure, plus a page-text line |
| QA-254 double full stop | Yes. `endSentence` keeps `.`, `!`, `?` and `…`, and keeps a closing quote or bracket after them. | None. | pure, plus a page-text line |

## Findings
**Nit 1** — `engine/runtime/case.ts:250` (bug class: over-broad suppression). `periodStartOf` drops the period check when *any*
check applies to the end field, not only an end-after-start check. A later required-when or format rule on, say,
`person.employment_to_date` would silently switch QA-1142 off for that field. Fix: suppress only a check that also reads the
start (or the matching length fact), or name the check family. No such check exists today (c1: only `VV_VISIT_END_AFTER_START`).

**Nit 2** — `tests/check_qa196_check_landers.ts:134` (bug class: claim not asserted). The comment says "the edition's count says so
too" and the step reads `counts`, but the step never asserts it. Fix: assert `counts.ready` and `counts.check` against the bands'
lengths.

**Nit 3** — `web/src/pages/library-item-actions.tsx:65` with `api/src/library-items.ts:249` (bug class: wording mismatch). An
approved new field's row shows a greyed **Delete**, and its reason says "…so there is nothing to withdraw". The reason names an
action the row no longer shows. Fix: word `APPROVED_WHY` for the action shown, for example "Approved on To review: it takes effect
with the next release; change it after that release."

**Pre-existing 1** — Client questionnaire, every part on :4491: `GET /api/demo/status` answers 403 for the client actor, which
logs a console error. Under `JOURNEY_STRICT=1` (LR-125, strict journey run: any console error fails it) a journey would fail.
The diff does not touch this. It goes on a later row.

## Questions (left-out work, P-582: name what the PR leaves out so the Lead can add a row)
* QA-1142: "not in the future for a start that has happened" is not done (the PR names this). Is it a new row, or does it stay inside QA-1142?
* QA-217: the second point (a form field captioned only "*") is not done (the PR names this).
* QA-264: the root-cause half (end the who-fills change when its field is withdrawn, with `decidedAt` and an audit line) is
  not done. Between the withdrawal and the release the change still reads APPROVED.
* QA-238: picks saved before this change keep `ready`. A re-run, or qa's retest on a fresh run, shows the fix.

## What I could not check
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). QA-217's live step. The Library and
To review rows and the Preview double click in a browser: for these I relied on the pure checks plus code reading.

Reviewer: Approve 7f532b44006d64cfb0b2a1068239dced3a6cd3f7

## Round 2 (diff only, P-277: 7f532b4400..5d03c0dee2)

0 Important, 1 Nit, 0 Pre-existing

Read only `git diff 7f532b44006d64cfb0b2a1068239dced3a6cd3f7..5d03c0dee2cba34825a6f1b5ffb87905226c3b38`. Round 1 had no open Important.
Code change is only `prototype/studio/tests/check_minor_batch_c1.ts`; the other four files are records (PR body, PR comments,
journey-test report, this review).

- **Usage line:** `zsh studio/tools/isolated.sh minor_batch_c1 4493 start && tsx studio/tests/check_minor_batch_c1.ts 4493 xr_studio_minor_batch_c1`
  matches the run-suites.sh regex (`product/tools/run-suites.sh:419`): name `[a-z0-9_]+`, port, `start`, no env, `tsx`, args
  `4493 xr_studio_minor_batch_c1`, which the prefix rewrite renames. It is the first line containing `studio/tests/check_minor_batch_c1.ts`
  (the `grep -m1` at :406), so the runner picks it.
- **Ignoring setup_vv_m3.ts's exit:** cannot hide a failure the steps need. Every step asserts a positive outcome on the case
  (names offered, key kept, Check vs Ready, one note), so anything the M3 setup failed to configure turns a step FAIL, not PASS;
  `setup_visitor_visa.ts` failing still stops with exit 2, and `vv.single` is re-checked after setup. Evidence: 12/12 on a fresh
  copy (`prototype/studio/var/suites/check_minor_batch_c1.log`).
- Nothing else changed in app or test code.

**Nit 2** — `prototype/studio/tests/check_minor_batch_c1.ts:31` (bug class: silent catch / diagnosability). The empty `catch`
also swallows a timeout or crash of `setup_vv_m3.ts`, and its stdout (where its FAIL lines go) is ignored, so a later step failure
would not point at the setup. Fix: in the catch, print one line, e.g. `console.error("NOTE  setup_vv_m3.ts exited non-zero (expected while M3-0/M3-8 are not built)")`.
Not blocking.

Verdict: Approve 5d03c0dee2cba34825a6f1b5ffb87905226c3b38
