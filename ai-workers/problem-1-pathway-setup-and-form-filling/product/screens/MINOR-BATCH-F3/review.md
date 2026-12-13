# MINOR-BATCH-F3: review round 1 (forms lane; branch claude/amazing-tesla-pzaerc)

Head reviewed: 8f184e641bd338d45556fbbef8c099eaccec3748 · base origin/main 9f1516ae9 · reviewer: fresh context, did not build it.
Rules: root `REVIEW.md` (wins on severity, rounds, stopping). The PR is not risky under §5: no money, permissions, schema, migration or CI files.

**2 Important, 3 Nit, 0 Pre-existing** · Journey score (reviewer role, the only one for this check): **7.5 / 10**, below the pass line of 8. Report: `journey-test-reviewer-2026-12-13.md`.

## What I ran
* `tsx tests/check_forms_minor_batch_f3.ts`: 17/17 on the head.
* My own isolated copy on :4455 (`isolated.sh rvf3 4455`, stopped afterwards): `check_forms_minor_batch_f3_browser.ts 4455 xr_studio_rvf3` gave 9/9 (QA-404 and QA-516, 1440 px).
* I walked a Household field's page at 1024 px: no sideways scroll, no page error.
* `optionsOf` from main and from the head, run over every field of all 16 `prototype/p2/config/c1-draft-1-*.json` snapshots and the `screen01` fixture, with the outputs diffed (scripts in the scratchpad, not committed). No stored key changed anywhere. The labels that changed are listed under I2.
* `originOf` on a `checked_against_document` answer (see I1).

## Findings

**I1. Important: wrong provenance label; the claim is contradicted.** `engine/runtime/answer-sheet.ts:80`
* **Bug:** `/document/.test(a.channel)` also matches `checked_against_document`. That channel is the officer's "checked against a document" on the client's own value (`api/src/case-documents.ts:700`): the value is copied from the current answer, and it can be recorded when the document's read gave no value at all.
* **Effect:** such an answer now says Source "Document" on the answer sheet. On main it said "Client".
* **Proof:** `originOf([{ channel: "checked_against_document", origin: { channel: "questionnaire" } }])` returns "checked_against_document", and `sourceOf` gives "Document".
* **Rules broken:** the PR's own words ("a value whose current version came from a document … any other answer still names the channel that first gave it") and P-242 (provenance). The product itself keeps the two channels apart (`web/src/runtime/questionnaire.tsx:886`: "read from a document" against "checked against a document").
* **Test proves nothing for this case:** no line in `check_forms_minor_batch_f3.ts` covers it.
* **Fix:** test `a.channel === "document_read"`, not `/document/`. Add a check line: a client answer checked against a document still names Client.
* **Root cause or symptom:** the QA-348 lookup itself fixes the root cause; this regex is a new bug beside it.

**I2. Important: choice labels misread (a heuristic misclassifies; the test proves nothing for this case).** `engine/runtime/case.ts:198`, `:201`, `:207`
* **Bug:** in a code-first pair (`1=appoint`), the right-hand side is the form's own label. `said()` still rejects it when it is one lowercase word (`CODE_LIKE`). The choice then falls back to its numeric key.
* **The studio's own IMM 5476 field-map run** (`p2/runs/studio-fieldmap-imm5476e-2021-…json`: `code_list:imm5476.representative_action (1=appoint, 2=update contact information, 3=cancel, 4=cancel and appoint new, 5=withdraw role)`) now offers: `1`, `update contact information`, `3`, `cancel and appoint new`, `withdraw role`. On main all five read as digits.
* **Same pattern in a snapshot:** `c1-draft-1-live-fieldmaps.json` `case.representative_form_purpose` gives `1`, `updating contact information`, `3`, …. In both lists the person cannot tell "appoint" from "cancel", and those are opposite actions.
* **Mixed casing:** a label taken straight from a list is not sentence-cased, so lists mix casing. For example `representative.representative_type` gives "Friend or family member" beside "law society member or student-at-law", and `information_release_action` gives "authorize release" lower case. The check gets "Authorize release" only because its sample goes through the `other` path.
* **Rule broken:** the PR claims QA-442 (stored codes shown as choices) is fixed except IRM 0002 (an IRCC form whose choices are written as one text). `check_forms_minor_batch_f3.ts:76` tests only label=code lists.
* **Fix:**
  * Mark pairs read code-first as worded, and skip `CODE_LIKE` for them.
  * Pass every list label through `sentence(words(…))`.
  * Add check lines for `1=appoint, 2=update contact information, 3=cancel`, expecting "Appoint", "Update contact information", "Cancel" with keys 1, 2, 3.
* **Root cause or symptom:** for the label=code lists in QA-442, the root cause is fixed. For the code-first lists, the fix is incomplete.

**Nits**
1. `web/src/pages/field-scope.tsx:14`: the doc comment of the moved `SCOPE_PILL` is left orphaned above `FieldScopePanel`. Move it to `scope-words.ts` or delete it.
2. `web/src/runtime/forms.tsx:131`: the line reads "Not recorded: … Nothing was recorded." (the same fact twice). Drop the prefix, or the server's last sentence.
3. `web/src/pages/library.tsx:172`: on a Household or Application field, Repeats offers both "Once per case" and "Once for the household (set by Asked about)". These are two "once" choices with different stored values and no word on how they differ. QA-350 asked for one clear state; consider hiding the second choice or making it read-only.

## Checked and held
* **QA-379 (`api/src/case-prepare.ts:943-945`):** a box about "case" now reads the filing subject's answer, and its vouch fallback also uses the filing subject. That matches `caseView`, whose sections use real subject ids. Root cause fixed.
* **QA-362 (`engine/form-steps.ts`):** the step says "type the number by hand" only when no North American number part is written. With the parts written, the old words stay (tested). The three IMM 5257 phone steps now differ (Question 3 telephone, Question 4 alternate, Question 5 fax). The writer still writes no parts for a "+1" number, but that is QA-361, out of scope.
* **QA-404 (`engine/qd-conditions.ts`):**
  * It uses the lander's own comparison (`sameTree`, tree only).
  * The step's snapshot goes through `withHeldConditions` (`api/src/draft-qd.ts:208`, `:306`), so a held condition still counts as in force.
  * A condition the two readings disagree on stays proposed.
  * The browser check fails on main.
* **QA-516 (`web/src/runtime/forms.tsx`):** the refusal stays on the line until the next upload, and a counted read-back says "Barcodes 5 of 5 read". Both were reproduced on :4455.
* **QA-350:** per-person fields keep "For each person the forms need".
* **Keys:** no stored key changed in any snapshot I diffed (QA-442: "keys must not change").
* **Checks fail without their fixes:** the builder showed 12 FAIL lines with main's files. For QA-404 and QA-516 I read the browser check: on main they would find no in-force reason and no `data-validated-*` element.
* **QA-405 and QA-406, rightly left open:**
  * QA-405 (questionnaire part titles are form section names): its titles are made in `client-parts.ts`, which open #6758 changes.
  * QA-406 ("will accompany" asked for people the case lists as travelling): it is a product choice (is "travelling" the same as "accompanying"?), and AGENTS.md rule 2 says not to settle such a choice silently. The PR asks it as a question.

## Questions (left-out work to name, P-582: left-out work is named)
* QA-442's rest: re-keying the IRM 0002 list needs its own row (the builder's question). I2's code-first single-word lists belong in this PR, not in that row.
* PR body: three results still read `RESULT_PENDING` (browser check, `run-suites --changed`, graph and count-any). My browser run on :4455 gave 9/9.

**Verdict: Changes 8f184e641bd338d45556fbbef8c099eaccec3748** (REVIEW.md §4: open Important findings with clear fixes; under the screen-review wording this is a Block until they are fixed, so no `review: approved` label). Fix I1 and I2, each with a check line that fails first, then ask for round 2 (diff only).

---

# Round 2 (diff only, P-277: `git diff 8f184e641b..c9811ed35d`)

**Summary: 0 Important, 0 Nit, 0 Pre-existing.** Both round-1 Important findings are fixed at the root. Nothing outside this diff is raised (P-293).

## Round-1 findings
* **I1 (source shown as Document), fixed, root cause.** `engine/runtime/answer-sheet.ts:82` names Document only when the channel is exactly `document_read`. Across `api/src` and `engine`, the only answer channels written that contain "document" are `document_read` and `checked_against_document` (`case-documents.ts`). The second now keeps its first channel. New check line `check_forms_minor_batch_f3.ts:36`: a client's date of birth checked against a document names Client. With round 1's regex it would read Document, so the line fails first.
* **I2 (code-first choice labels), fixed, root cause.** `engine/runtime/case.ts:198`: a code-first pair is marked `words: true`. `said()` (`:202`) skips `CODE_LIKE` for those pairs only, so label=code lists still drop stored codes (the QA-442 "no stored code" line still passes). Both return paths now go through `sentence(words(…))` (`:208`, `:211`), so the mixed casing is gone too. New check line `:79`: `1=appoint, 2=update contact information, 3=cancel` gives Appoint / Update contact information / Cancel with keys 1/2/3 unchanged. With round 1's `said()`, "appoint" and "cancel" fell back to `1` and `3`, so the line fails first.

## Nits
* **Nit 1, fixed:** the orphaned comment is removed (`field-scope.tsx`).
* **Nit 2, fixed:** `forms.tsx:131` shows the server's words alone.
* **Nit 3, not changed, accepted.** The builder's reason holds: these are two separate stored repeats values the author may choose, and the row asked only that the per-person choice not say "for each person". It is a Nit and does not block.

## Checks run
* `tests/check_forms_minor_batch_f3.ts`: **19/19** at c9811ed (re-run by the reviewer).
* No browser re-run. The only UI changes in this diff are a removed comment and a removed prefix. The round-1 browser run gave 9/9 on :4455.

## Journey score
**9 / 10** (round 1: 7.5). Re-scored in `journey-test-reviewer-2026-12-13.md` under "Round 2 re-score". Plain words, Correct data, and Trust and sources each move from ½ to 1, because I1, I2 and Nit 2 are fixed. Not re-tested: axe, 400 px width, timings (none are in this diff).

**Verdict: Approve c9811ed35d627d9eb8399f299d94138fc624a27e.** No open Important finding (REVIEW.md §4). This PR is not a risky path (no money, permissions, schema, migration or CI rules), so LR-133 adds nothing. Any push after this approval is reviewed as a diff-only round (P-293).

---

# Fresh reviewer (§6) on f89f623e4eccbaf03ac2957df6830bb4e9fed598

Whole current head against origin/main (`git diff origin/main...f89f623e4e`). I had no earlier round on this PR; I read the rounds above for context only. The PR is not risky under REVIEW.md §5: no money, permissions, schema, migration or CI files.

**1 Important, 1 Nit, 0 Pre-existing.** Journey score (reviewer role, the one score for this check): **8.5 / 10**, no 0. Report: `journey-test-reviewer-2026-12-13.md`, section "Fresh reviewer (§6)".

## What I ran
* `tsx tests/check_forms_minor_batch_f3.ts`: 19/19, exit 0. `tsx tests/check_qa182_no_box_words.ts`: 8/8, exit 0 (the "form fields" wording in f89f623e4e passes).
* An isolated copy `rvf3b` on :4456 (started and stopped in one command; web bundle rebuilt by `isolated.sh`): `check_forms_minor_batch_f3_browser.ts 4456 xr_studio_rvf3b` gave **9/9**.
* My own probe on the same copy (scratchpad script, not committed): refusal on the line at 400, 1024 and 1440 px, no sideways scroll; axe WCAG 2.2 A/AA on the case page with the refusal showing: 0 violations; then "Generate a new copy" (finding F1 below).
* `optionsOf` from main and from the head over every field of the 16 `p2/config/c1-draft-1-*.json` snapshots (134 fields with choices): **no stored key changed**. Changed labels: IMM 5476 actions, representative type, release action, residence statuses `01`..`09`, phone types, languages: each now reads the form's own words where main showed a digit code. None read the wrong words.
* `personSteps` on the real `p1/inventory/imm5257e.inventory.json` with all three Canada/US switches ticked: "Question 3, the telephone number", "Question 4, the alternate telephone number", "Question 5, the fax number", each saying to type the number by hand. The new names hold on the real form, not only on the test's fixture.

## Findings

**F1. Important: stale component state (a refusal shown on a copy that was never sent).** `prototype/studio/web/src/runtime/forms.tsx:108`, `:207`
* **Bug:** `refused` is local state of `ValidatedState`, and `ValidatedState` is mounted with no `key` (`<ValidatedState caseId={caseId} c={latest} … />`). When "Generate a new copy" makes a new `latest`, React keeps the same component and its state, so the old copy's refusal stays on the new copy's line.
* **Proof (on :4456):** IMM 5257 on Paper, upload the copy unchanged (refusal shows), click "Generate a new copy". The API lists 2 copies; 3 s later the line still reads "This is the copy the product made, unchanged: it was not validated. … Nothing was recorded." beside a copy nobody uploaded.
* **Effect:** the line states a fact about this copy that is not true (P-46, feedback and state). The PR's claim "until the next upload" does not hold: it stays until the next upload *or forever on later copies*. The same state also outlives the copy going out of date (the button hides, the refusal stays).
* **Test proves nothing for this case:** `check_forms_minor_batch_f3_browser.ts` never makes a second copy.
* **Fix:** mount it per copy (`<ValidatedState key={latest.id} …>`), or clear `refused` when `c.id` changes. Add one browser check line: after "Generate a new copy", `[data-validated-refused]` is gone. It fails on this head.
* **Root cause or symptom:** QA-516's root cause (refusal only in a toast) is fixed; F1 is a new bug beside it, one line to fix.

**Nit**
1. PR body, QA-516 row: says the line reads "Not recorded: …". Since c9811ed35d (round-1 Nit 2) it shows the server's words alone. Update the row's words (bug class: stale record).

## Checked and held
* **QA-348, QA-379 (`engine/runtime/answer-sheet.ts:75-84`, `api/src/case-prepare.ts:943-945`):** root cause fixed. A box about "case" reads the filing subject's answer; only the exact channel `document_read` names Document (`case-documents.ts` writes only that and `checked_against_document`). Round-1 I1 stays fixed.
* **QA-404 (`engine/qd-conditions.ts:277`, `:280`):** the in-force test is the lander's own `sameTree` (`api/src/question-condition.ts:36`, `:49`) over the same `predicateJson` the snapshot carries (`engine/snapshot.ts:297`), so a dropped item is exactly one whose Accept would answer 409. A condition the readings disagree on stays proposed. Browser check 3/3 on :4456.
* **QA-362 (`engine/form-steps.ts:82-110`):** true words when no number part is written; old words kept when they are; real inventory checked (above).
* **QA-442 (`engine/runtime/case.ts:184-221`):** keys unchanged everywhere; labels feed only display and the answer sheet's copy words (`case-prepare.ts:90`, `:963`); `runtime.ts:697` reads keys only. IRM 0002 rest rightly left open with a question.
* **QA-350 (`web/src/pages/scope-words.ts`, `library.tsx:172`):** held; round-1 Nit 3 is answered, not repeated.
* **QA-405, QA-406:** rightly left open with reasons (held file in #6758; a product choice, AGENTS.md rule 2).
* The two CI commits after the round-2 Approve (null guards in the browser check; "form fields" in the QA-362 step) change no behaviour.

## Questions (P-582: left-out work is named)
* Answer sheet, Confirm & use **agreeing** with a client's unconfirmed answer (`case-documents.ts:600-604`) writes a `document_read` version that keeps the client's typed value. Such answers now say Document where main said Client. This matches the PR's stated rule and the agent view's "read from a document", so it is not a finding; the tech lead may want it written into C7.3 so qa does not report it as a regression.
* QA-442 rest (IRM 0002 re-keying) and QA-406 (product choice): as the builder asks.

**Verdict: Block** for `review: approved` (screen-review wording): fix F1 with its failing check line first, then a diff-only round.

Fresh reviewer: Changes f89f623e4eccbaf03ac2957df6830bb4e9fed598
