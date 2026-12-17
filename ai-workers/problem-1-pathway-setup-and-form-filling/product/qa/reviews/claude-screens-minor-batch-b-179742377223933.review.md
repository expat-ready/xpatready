# Review round 1: MINOR-BATCH-B (claude/screens-minor-batch-b-179742377223933)

Reviewer: Changes 64d9639ee9196bb50d980ba3c84910df7176701c

1 Important, 2 Nit, 2 Pre-existing

Reviewed: `git diff origin/main...HEAD` (base b76fe6a13d, head 64d9639ee9196bb50d980ba3c84910df7176701c), against the PR body
and the ten BUGS.md rows. Rules read: root `REVIEW.md`, `product/rules/review-judgement-rules.md`, `web/src/runtime/MODULE.md`.
Ran: `studio/tests/check_minor_batch_b.ts` from `prototype/`: 41/41, exit 0. I started no server and wrote nothing but this file.
Not risky (REVIEW.md §5): no money, permission, schema, migration, CI or merge-rule change.

Journey test (reviewer role): **not run, not scored.** My brief limits me to GET reads on :4441, with no servers and no
scripts. The journey-test skill needs an isolated copy started on my own port and Playwright scripts written and run
(skill §2-§3), so I could not run it inside that limit. The builder's walk (1440 and 400 px, SAMPLE-VV-FAMILY-1) is in the PR body. A journey score
would need a lane allowed to start a copy.

## Important

**I1. A suite in the runtime group still clicks the second "Add spouse or partner". That button is now disabled, so the suite stops.**
`prototype/studio/tests/runtime/check_runtime_r1c.cjs:94-95`. Bug class: suite reads changed control (regression in a neighbour suite).
Line 92 adds Sample Spouse C. Line 94 then clicks `getByRole("button", { name: "Add spouse or partner" })` again, fills
"Sample Spouse D" and expects "at most 1 spouse" in the dialog (line 95, "officer fail: a second spouse is refused with the
release's limit, in the dialog"). QA-433 (`web/src/runtime/filing-changes.tsx:61-63`) now disables that button when
`has >= max`. Playwright's click waits for an enabled button, so line 94 times out and the script throws before its
remaining ~140 steps. This suite is in the runtime group that `run-suites.sh` and `select-suites.mjs` pick for
`web/src/runtime/` changes (`product/tools/select-suites.mjs:72`, `run-suites.sh:253`). The PR body's
`run-suites.sh --only … running; result to follow` has no result yet, so no test proves the "What could break" claim (only B115 was updated).
Fix: change lines 94-96 as `check_b115_add_sponsor.cjs` was changed. Assert that `[data-add-full]` says "at most 1 spouse" and
that the button `isDisabled()`. Then POST the second spouse to `/api/runtime/cases/:id/people` and check the server's 4xx
words and that nothing was added. Drop the `Cancel` click on line 96 (no dialog opens). Rerun the runtime group and put the
result in the PR body.

## Nit

**N1. QA-413's comment and its "fail side" line claim more than the class does.** `web/src/runtime/minor-batch-b.ts:44-46`
(and the matching QA-413 "fail side" line in `tests/check_minor_batch_b.ts`). Bug class: test proves nothing.
The comment says "a long name with no space still breaks so the table keeps to its own scroll box". In an auto-layout table,
`overflow-wrap: break-word` does not reduce the cell's min-content width. A long unbroken name widens the column, and the
table scrolls inside its `overflow-x-auto` box. That outcome is acceptable and matches the row's expectation, but nothing
breaks inside the name. The test line only reads a class string. Fix: reword the comment ("…widens the column; the table
scrolls inside its own box"), and either drop that line or rely on qa's 400 px check, as the PR body already does.

**N2. QA-386: the header can read "Done" while Printed or Signed in pen reads not done.** `web/src/runtime/minor-batch-b.ts:88-90`,
used at `web/src/runtime/sign-steps.tsx:261`. Bug class: two states for one thing.
`paperHeader` returns Done whenever `recorded` is true, whatever the step rows show. On a barcode form whose validated copy is
no longer current after the record (`sign-steps.tsx:289`, `counts` false), rows 1-2 are not ticked under a Done header. This
is an edge case: readiness normally needs `sign_in_pen` before the record (`api/src/readiness-inputs.ts:181`). Fix: give Done
only when `recorded` and every pen step's `rec(k)` is set. Otherwise keep the server's `st` and the mail-step wording. Root
cause for the row's own state (a finished story with steps 1-3 done): fixed.

## Pre-existing

**P1. QA-1141 (neighbour): after Keep, focus drops to the page.** `web/src/runtime/questionnaire.tsx:230`. Bug class: focus lost on unmount.
Pressing Keep unmounts the Keep button (`setRemoving(null)`), and focus goes to BODY. A completed Remove does the same. Main
already behaved this way, and the row asks only for focus on Keep, so this is not this PR's fault. For a later row: send focus
back to the entry's Remove (trash) button after Keep, and to the next entry or "Add an entry" after a remove.

**P2. The QA-284 check in a qa walk still reads for "1 of 1".** `prototype/studio/tests/qa/qa_sweep_s1_walk.ts:30-33`. Bug class: check reads old words.
QA-284 is the same bug as QA-433 for Add sponsor. This PR fixes it with a disabled button plus "this case has 1". The walk
passes only with no button or with "1 of 1", so it will still report QA-284 as failing. Not a suite. For qa: update that
step to `isDisabled()` plus `[data-add-full]`, and close QA-284 with QA-433.

## Checked, no finding
* **QA-523** (Decision and closing): the API needs `agent/case:reopen` for reopen and `agent/case:record-decision` for
  decide, withdraw and close (`api/src/features/case-close.ts:22-32`). `check_csc1_close.ts:205,254-256` shows Admin holds the
  second and not the first, so "An Owner or Case manager can" for reopen is right. The pill keeps Open from the case's own
  status and takes Closed or Withdrawn only from the read. While the read loads or fails, the pill is hidden.
  `j_77.ts` and `check_csc1s_decision_browser.cjs` read the pill after the read loads: unaffected. Root cause.
* **No permission decided in the browser** (module card, "Do not"). QA-433's disable uses the server's own `can_add[].max`
  and `.has` (`api/src/runtime.ts:546`, the same count the server refuses on), and the server still refuses (B115 proves the 4xx).
  The 403 words exist only after the server refused. QA-386 uses the server's filing status and `read_only`
  (`api/src/submission-record.ts:71`: `read_only` is set only on a recorded filing).
* **QA-313 order:** `GET …/filing-changes` sorts by `changedAt desc, id desc` (`api/src/filing-changes.ts:168-170`), so
  `mine[0]` is the newest. A not-travelling row still shows its last removal (same as main). A travelling row shows the
  add-back only when it is the newest of that person's changes. `check_c613_filing_changes_browser.cjs:97` (`getByText("Own
  application")`) does not collide with the new "Added back …" line.
* **QA-412:** `filingWho` puts owner-among-applicants first. That is what `forms.tsx` already did, and on
  `submission.tsx` it moves "applying" to second. Prepare filings carry `owner` (`api/src/submission-record.ts:128`). Root cause.
* **QA-288:** the names still start "Download the copy of", and the View form button still starts "View form, " / "Close view, ".
  `check_b170d1_view_form_browser.ts:196,207,215,335` still match. `person` is the subject's label (`api/src/fill-case.ts:253`).
* **QA-357:** `PersonLinkState.state` values (`contracts/person-link.ts:65`): only sent and accepted are a working link.
  `check_c616_privacy_browser.cjs:139` runs after the partner confirmed on their own link (accepted), so it still sees both
  sentences. The fallback card at `questionnaire.tsx:570` (privacy read not loaded) has no `link` prop and says "…'s answers are
  private to them and the firm". That is true in every state.
* **QA-1320:** `invalidBoxes` uses the same rule as the engine's `inPiece` (`engine/runtime/client-parts.ts:55-58`). An
  unknown message falls back to every box, as main did.
* **QA-1141 focus helper:** it tries 21 times, 50 ms apart (about 1 s), and stops once a new `[data-entry]` appears beyond
  the count taken before the add. It never focuses an older entry (tested), and a stray timer after unmount is harmless
  (`root()` returns null). `check_runtime_r1c.cjs:188-190` uses `Remove` with `exact` and `.last()`, so the button order
  does not matter.
* **B115 change:** reads the disabled button, its reason, and the server's refusal. It is sound.

## Questions (left-out work, P-582)
* QA-284 (Add sponsor offered when full) is fixed by QA-433's change but not named in the PR. Should it be closed with QA-433 (see P2)?
* The PR body's left-out list (QA-434 and others) is complete as written; the Lead adds rows for it.

Reviewer: Changes 64d9639ee9196bb50d980ba3c84910df7176701c

# Review round 2: MINOR-BATCH-B (head d443fdaa24cbb34eeddd42cdae8f31d234716fd6)

0 Important, 0 Nit, 0 Pre-existing

Read: only `git diff 64d9639ee9196bb50d980ba3c84910df7176701c..HEAD` (P-277, round 2 is diff only): `check_runtime_r1c.cjs`,
`minor-batch-b.ts`, `sign-steps.tsx`, `check_minor_batch_b.ts` and the PR body. Ran: `studio/tests/check_minor_batch_b.ts`
from `prototype/`: 42/42, exit 0. `node --check` on `check_runtime_r1c.cjs`: OK. I started no server. Its 147/147 on a fresh
isolated copy (scr_r1c :4442) is the builder's report; I did not rerun it. Journey test: not run, not scored (same limit as round 1).

## Round 1 findings
* **I1: fixed (root cause).** `tests/runtime/check_runtime_r1c.cjs:94-98` no longer clicks the disabled button. It reads
  `[data-add-full]` for "at most 1 spouse" and checks that `isDisabled()` is true. Then it POSTs the second spouse through
  the file's own `call` helper (actor user-O, `caseId` from line 89) and checks for a 4xx with the release's words and
  exactly one `spouse_or_partner` on the case. This is the same pattern as `check_b115_add_sponsor.cjs:115-117`. The words
  match on both sides: the screen's `addRoleOffer` (`minor-batch-b.ts:24`) and the server's refusal (`api/src/runtime.ts:647`)
  both say "The release allows at most 1 spouse or partner …". The `Cancel` click is gone, so no dialog is left open for
  the next step. The PR body now has the runtime suites' result (10/10) and the R1c run. It also explains why the :4441
  run did not count.
* **N1: fixed.** `minor-batch-b.ts:44-45` and the QA-413 fail-side line in `check_minor_batch_b.ts:64` now say what
  break-word does in a table.
* **N2: fixed (root cause).** `sign-steps.tsx:352` passes `recorded && PEN_STEPS.every((k) => !!done[k])`. `done` is `{}`
  when the steps do not count (line 286), so a recorded barcode form whose validated copy is no longer current keeps the
  server's `st` and does not read Done. The mail step still uses `recorded` alone, which is right: the submission was
  recorded. A new line in `check_minor_batch_b.ts:121` holds the wiring. The `paperHeader` doc comment says what the caller must pass.

The fixes add nothing new. P1 and P2 stay pre-existing and go to qa. The question about QA-284 is in the PR body, for qa and the Lead.

**Verdict: Approve**

Reviewer: Approve d443fdaa24cbb34eeddd42cdae8f31d234716fd6
