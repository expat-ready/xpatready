# Review: WORDING-RUNTIME-FORMS (runtime lane, copy only), round 1

Branch `claude/runtime-wording-forms`, head `50ee2930365fd165e075ee70d37f05b17cce4236`, diff `origin/main...50ee2930`.
Reviewer: a fresh context that did not build it. Rules: root `REVIEW.md` (severity, rounds), `screen-review` and `journey-test` skills.

**1 Important, 3 Nit, 1 Pre-existing**

**Verdict: Ship after fixes**: one Important, a small one: a read-only person is told to prepare a new retainer.
Not a risky PR (REVIEW §5): no money, permissions, schema or CI change. Journey score **8/10** (pass, no 0): `journey-test-reviewer-2026-12-14.md`.

## What I ran
* `npx tsx tests/check_wording_runtime_forms.ts`: 9/9, exit 0.
* An isolated copy `rev_wrf` on :4431 (never :4400), stopped afterwards: `tests/check_fo5sd_declined_browser.ts 4431`: **20/20**
  (the browser suite the PR changed; axe 0 serious at 1440 and 375; the read-only person gets no next-step line and no Edit).
* My own walk (scratch Playwright, owner and READ_ONLY, 1440 and 1024): declined, then Edit, then the hint and Save; withdrawn, then the link. Results are in the journey report.
* Word counts and you/they output of the four new DRAFTED wordings (scratch script against `clientQuestion`).

## Findings
1. **Important: wrong-role prompt (missing permission gate).** `web/src/modules/front-office/retainers/retainer-page.tsx:158`: the
   QA-854 link reads "Open prospect P-00002 to prepare a new retainer" to a READ_ONLY person. Walked: READ_ONLY on a
   withdrawn retainer at 1440 and 1024 saw the link. The gate is `r.mayChange`, which is visibility only (`service.ts:522`,
   `visible(ctx, id, true)`), not the right to prepare. The same page keeps the "Edit makes version n" line from people who
   may not edit (`declined.tsx:36`, "review I1: only to who may edit", proved by fo5sd's read-only line). The prospect card
   offers Prepare only on `can(me, R_KEY.draft)` (`retainer-card.tsx:40`). Fix: add `&& can(me, R_KEY.draft)` to the
   condition, or word it "Open prospect P-…" for someone without that right. Add a test line: the read-only person sees no
   `[data-withdrawn-prospect]`, which fails if the gate is removed. Root cause, not symptom, once gated.
2. **Nit: date format drift.** `web/src/pages/client-words-copy.ts:3` `acceptedDay`: `toLocaleDateString("en-GB", {month:"short"})`
   gives "13 Sept 2026" in September (checked: Node ICU 78.3). The team writes "Sep", and `platform/terms/contract.ts:30`
   already adds `.replace("Sept", "Sep")`. Fix: the same replace, plus one test case for a September date.
3. **Nit: one name for one thing; meaning drift.** `engine/runtime/client-words.ts:122` `case.visit_contact_relationship`:
   the official "person or institution" becomes "person or place". The question just above it in the same row
   (`setup_visitor_visa.ts:74`) says "person or organisation". Fix: "How is the person or organisation you will visit in
   Canada related to you?" (14 words). Hard-coded "you" is right here: case-level facts are always asked as self (`case.ts:471`, role "case").
4. **Nit: unfilled evidence.** PR body `qa/reviews/claude-runtime-wording-forms.pr-body.md:41` ends in the placeholder
   `SUITES_RESULT`, so the Done-when clause "the touched pages' suites pass" has no recorded result. Fix: write the result.
   (I ran fo5sd: 20/20. The rest go through CI `pr-suites`.)
5. **Pre-existing: date format drift.** Many `en-GB` short-month dates in `web/src` show "Sept" (for example
   `modules/platform/audit/contract.ts:84`, `tasks/contract.ts:135`). Only `terms/contract.ts:30` corrects it. This is for a later row, not this PR.

## The points I was asked to check
* **Four DRAFTED wordings** (`client-words.ts:103,121,122,126`): all 20 words or fewer (20, 14, 14, 15; MAX_CLIENT_WORDS = 20,
  the library refuses more at `library-client-words-seed.ts:72`). Each is labelled Sample by the table's header (P-170).
  - The violent-group one is word for word the same as its two sister facts. It reads "Have you" and "Have they".
  - The child one uses `{them}`: "related to you" and "related to them" (never "to they"). Its meaning is kept.
  - `case.subject_is_principal_applicant` is case-level, so it is always "you". QA-400 already retired it from being asked.
    These words are harmless and keep the official meaning.
  - On `case.visit_contact_relationship`, see finding 3.
* **`supportReasonOf`** (`audit/contract.ts:40`): it returns a trimmed string or null and is rendered as a React text
  child (`activity-log-page.tsx:51`), so nothing in it can run as HTML. Only the server writes `detail.supportReason`
  (`observability/hook.ts:51`). The reason was already visible to the same readers under the raw "Advanced" detail. Safe.
* **Save hint**: shown only while `!changed`, inside the edit form. Walked: disabled Save with "Change something above to
  save version 2." The hint goes and Save turns on after a change. Read-only users never reach the form. Correct.
* **Withdrawn link**: right state (WITHDRAWN only, with a prospect), wrong people (finding 1). Keyboard reaches it and Enter opens the prospect.
* **Client-words preview** (`client-words-copy.ts:6`, panel `:47-48`): "The client reads:" shows the stored text. A typed
  or refused text appears only on its own line, "Preview of your change, not yet accepted:", and only when it differs from
  the stored text. That fits qa's own check `check_qa1160_qa1164_m3_ui.cjs:52-53`, which reads the "The client reads:" `<p>`.
* **Dates**: "13 Dec 2026" (P-407), except September (finding 2). UTC is used, as `audit/contract.ts:84` and `terms` do.
* **Going cold** (QA-894): `openDays` really is the firm's setting n (`going-cold.ts:36`), so "n or more" is true. Every other screen
  is unaffected: the only use is `follow-ups.tsx:69`.

## Does each test line prove its fix?
* WRF-1 (you/they, no staff words, no "to they"): proves it. Reverting `{them}` or removing a key fails it.
* WRF-2 QA-802, QA-889, QA-894: proved through the pure helpers. The activity-log wiring is only a source grep for `data-audit-reason`. That is acceptable for copy.
* WRF-3 and WRF-4 QA-1144 (a): **source greps**. They prove the words exist, not when they show. The browser suite and my
  walk cover the declined text and the hint's state. No test covers who sees the withdrawn link (finding 1 asks for one).
* WRF-4 QA-1163: proves both the preview split and the date. A mutation back to `toLocaleDateString()` fails it.
* Every line fails on main (the imports are new). I re-did none of the mutation runs. The PR's notes match what the assertions read.

## Could not check
Activity-log reason and the client wording panel in a browser: no support session or configured checkpoint loaded; pure lines only.
Assessment History and Going cold were not walked. BIC scorecard (EXPERIENCE §6): N/A. This is a copy row spread over pages, not one
case-side screen, and there is no concept.md. D1–D20: N/A for the same reason. D17 and D20 stay with the founder.
Graph (P-86): no new page, route or capability. The PR reports `graph.mjs --check` exit 0, and I did not re-run it.

## Questions (left-out work, P-582)
The PR body lists QA-358, QA-108, QA-1119, QA-1143, QA-1144 (b, c), QA-1116 and QA-891 as skipped because open PRs hold their files.
The tech lead should keep a row for the follow-up PR.

**Verdict: Block** until finding 1 is fixed (REVIEW §4 calls this "Changes").

Reviewer: Changes 50ee2930365fd165e075ee70d37f05b17cce4236

---

## Round 2 (diff only, P-277: `git diff 50ee2930365fd165e075ee70d37f05b17cce4236..1744f2a4a294c51de4766ce21e52a4ce98808de8`)

**1 Important, 0 Nit, 0 Pre-existing**

Read only the two commits since round 1 (22b448f955, 1744f2a4a2). `npx tsx tests/check_wording_runtime_forms.ts` from
`prototype/studio`: **10/10 passed**, exit 0. No browser check: the diff changes one condition, which the pure test
line covers. The page wiring is pinned by the line's source match. Journey score: the round-1 **8/10** stands. Nothing in this
diff changes a journey step except the read-only case of finding 1, which is now closed.

### Round-1 findings
* **Finding 1 (I1), withdrawn link shown to a read-only person: fixed, root cause.** `retainers/contract.ts:50`
  `showsPrepareLink(status, mayChange, mayDraft)` asks for WITHDRAWN, `mayChange` and the draft permission. `retainer-page.tsx:158`
  passes `can(me, R_KEY.draft)`, the same permission the prospect card's own Prepare asks (`retainer-card.tsx:40`, `mayPrepare`)
  and the same one `mayEdit` uses (`retainer-page.tsx:102`). The old `r.status === "WITHDRAWN"` test now lives inside the helper,
  so no other status gains the link. Test line "WRF-3 (QA-854, review I1)" checks all four cases and that the page calls the
  helper with `can(me, R_KEY.draft)`. Dropping the permission from either place fails it.
* **N1 "Sept": fixed.** `client-words-copy.ts:3` adds `.replace("Sept", "Sep")`. This holds on ICU builds with either form.
  WRF-4 now asserts "3 Sep 2026".
* **N2 "person or place": fixed.** `engine/runtime/client-words.ts:122` now reads "person or organisation".
* **N3 PR body placeholder: fixed.** `SUITES_RESULT` is replaced with named suite counts, the I1 mutation and a Review section that answers each finding once.

### New in this diff
1. **Important: stray test-run output committed** (bug class: run artefact committed). Commit 1744f2a4a2 adds
   `var/pl16c1-field-error-long-1440.png` and `var/pl16c1-field-error-slot-1440.png` at the **repository root**. They are
   screenshots that `tests/check_pl16c1_field_error.ts:52,61` writes to a cwd-relative `var/`. Running the suite from the repo root put them
   outside the ignored `**/studio/var/` (`.gitignore:32`). Neither is on main, and the PR body does not claim them. They are about 310 KB of
   binary output that has nothing to do with the row (AGENTS.md rule 1: no logs or run output in the repository). **Fix:** `git rm var/pl16c1-field-error-*.png`
   on the branch. The test's path is outside this diff and is not raised here.

### Verdict
Each round-1 finding is fixed correctly and completely. One new Important remains: the two committed screenshots. It is a
one-command fix that does not touch code. Under REVIEW §6, an Important still open after round 2 is a Block, and the tech lead decides.

**Verdict: Block**. To fix: remove `var/pl16c1-field-error-long-1440.png` and `var/pl16c1-field-error-slot-1440.png` from the branch.

Reviewer: Block 1744f2a4a294c51de4766ce21e52a4ce98808de8

## Round 2 (fresh count) on f193c57296bc358b77897f04497867e172a085ea (diff only since the fresh reviewer's Approve of f72e45566f, REVIEW.md §6)

**0 Important, 1 Nit, 0 Pre-existing**

Scope: records `git diff f72e45566f..f193c57296 -- ':!…/studio'` (for this PR's files: the PR body, the staged comments, the `.approve` line); app: the PR's own change before (`git diff origin/main...f72e45566f`) against after (`git diff origin/main f193c57296`), origin/main = 5aebbcb22b, merged in 4a3032eeeb. Nothing outside that interdiff is raised.

### What I ran
* `npx tsx tests/check_wording_runtime_forms.ts` (from `prototype/studio`): **9/9**, exit 0.
* `npx tsc --noEmit -p web/tsconfig.json`: no errors. `npx eslint` on follow-ups.tsx, automation/contract.ts, assessment/{assessment-panel.tsx,contract.ts}, audit/{activity-log-page.tsx,contract.ts} and the test: exit 0.
* No demo, no isolated copy (the `--only` suite run is in another process, as asked); :4400 not touched.

### The merge resolution
* **Interdiff of the PR's app change is exactly the intended removal.** Before: 17 files; after: 14. Dropped from the PR: `automation/contract.ts` (`goingColdWords`), `automation/follow-ups.tsx` (its import and call), `tests/qa/check_qa_r1_36_walk.ts` (the "or more" pattern). Those three files are now byte-identical to main. In the test file, only the `goingColdWords` import and the WRF-2 QA-894 line went, and a comment was updated. Every other file's change is the same as at f72e45566f.
* **Nothing is left from the branch's going-cold wording.** `git grep "goingColdWords\|or more open" f193c57296 -- studio` finds nothing. `follow-ups.tsx:69` is main's "No activity for {openDaysMore ? "more than " : ""}{openDays} open days". There is no dead import (tsc and eslint pass).
* **Main's behaviour is unchanged.** The PR now touches no API or automation file, so MINOR-BATCH-R3's (ff0ccc4a03) server count, its `openDaysMore` flag and its walk check are main's as they are.
* **Auto-merged files.** Since the merge base 3bc0a01d70, main changed `assessment-panel.tsx:127` (disclaimer `rounded-md` → `rounded-lg`) and `activity-log-page.tsx:316` (crumb "Security & your data" → "Your data"). Neither touches this PR's lines (`historyWords` in the History fold-out; the Reason row and `supportReasonOf` import). Main did not change `assessment/contract.ts` or `audit/contract.ts`. Both merge cleanly, compile and read correctly.
* **P-1019 (films show no "Sample" word or internal codes on screen).** The merge adds no on-screen text. The PR's visible strings carry no "Sample" word and no internal code. QA-, WRF- and P- codes appear only in code comments and test names. The "Sample wording" pill in the assessment disclaimer comes from main, and recording mode hides it.

### PR body
It is accurate on the points that changed: 15 strings and 9 bugs (QA-1064, 1065, 802, 853, 852, 854, 889, 1163, 1144 (a)). The title drops "follow-ups". The touch list, plan and mutation list drop the going-cold helper and its test line. The "Merge with main" section names the conflict, main's commit and what was removed.

### Findings
1. **Nit: stale lines in the PR body (record out of date).** `qa/reviews/claude-runtime-wording-forms.pr-body.md:6` still says "Two were updated:", but only one suite's words change now, and the line has a stray " ;". `:55` says the `--only` results come "below once done", which is a placeholder until the run ends. The "Checks and results" suite list (`:41`) shows counts from 22b448f955, including fo12s_automation_browser and "wording_runtime_forms 10/10". It names that SHA, so it is true as history. **Fix:** "One was updated: … (`qa/check_qa_r1_36_walk.ts` is back to main's)". When the `--only` run ends, replace "below once done" with its counts on f193c57296.

### Earlier findings
The fresh reviewer's Nits 1 to 3 (on f72e45566f) are outside this diff and are not raised again. The round-1 and round-2 Importants stay closed: `git ls-tree f193c57296 -- var` is empty.

### Journey score
**8/10 (pass, no 0), carried over, not re-walked.** The evidence is still the round-1 walk (`journey-test-reviewer-2026-12-14.md`, isolated :4431). This diff only removes this branch's going-cold words in favour of main's, which main's own walk check covers. No other journey step reads differently. I was asked not to start an isolated copy, so I did not walk the merged going-cold line in a browser.

**Verdict: Approve.** No open Important. Not a risky PR (REVIEW.md §5).

Reviewer: Approve f193c57296bc358b77897f04497867e172a085ea

## Round 3 (Lead allowed) on 6892d8413e080939c0b0186ac4d249f725c09315 (diff only since f193c57296, REVIEW.md §6)

"Lead allows round 3: since f193c57296bc358b77897f04497867e172a085ea". Scope: `git diff f193c57296..6892d8413e` (commits 28a8eeb03e, bfd46ba7d9, 6892d8413e): the records (`qa/reviews/claude-runtime-wording-forms.{approve,pr-body.md,pr-comments.md}`, this file's round-2 section) and one test fixture, `studio/tests/fixtures/bk16/other-combinations-main.json`. Nothing outside that diff is raised.

**0 Important, 1 Nit, 0 Pre-existing**

### What I checked
* **The fixture diff is exactly four hash values and one note.** The changes are `vv.single` and `wp.lmia_inside` `release_fingerprint` and `snapshot_sha256`, plus a trailing comma and a new `recaptured_wrf` key. `pnp.express_entry`, `fs.spouse`, and every `placements`, `sections`, `forms` and `status_may_differ` list are byte-identical to f193c57296. The earlier `recaptured_pl16c` and `recaptured_qa439` notes are unchanged.
* **The builder's snapshot dumps show one added line per release.** `diff main-<c>.json head-<c>.json` in the builder's scratchpad differs only in the `sha256` line and one added `client_question` line for each release. For vv.single that line is "How is the person or organisation you will visit in Canada related to you?". For wp.lmia_inside it is "How is this child related to {them}: natural son or daughter, stepchild or adopted child?".
* **The hashes recompute with the test's own functions.** I ran `npx tsx recap.ts` from `prototype/studio`. It uses `snapshotHash` from `engine/snapshot.ts` and `releaseSha` from `tests/lib/release-snapshot-compare.ts`, the same functions `check_bk16_family_forms_api.ts:64,67` uses, with each combination's `status_may_differ`.
  * Main 299205aa54 gives vv.single 6db2582e… / ca842146… and wp.lmia_inside e4970c6d… / 387974a1…. Each equals the old fixture values (`git show f193c57296:<fixture>`).
  * The branch gives ddaa3dbf… / 050edc3f… and be147c0b… / 4648fab8…. Each equals the new fixture values.
  * `snapshotHash(snapshot) === sha256` holds on all four dumps.
* **The two client wordings are this PR's own.** `git diff 299205aa54 6892d8413e -- engine/runtime/client-words.ts` adds `case.visit_contact_relationship` and `relationship.child_relationship_type` at `client-words.ts:122` and `:126`, word for word as in the dumps. That code was approved earlier and is not re-reviewed here.
* **The `recaptured_wrf` note is accurate.** Each claim checks out: which two combinations, the cause (one more `placements[].client_question` each), the two field names, main 299205aa54's values matching the earlier ones, and the parts left unchanged. It follows the PL-16c (#6513) `recaptured_pl16c` precedent for the same cause.
* **P-1019 (films show no "Sample" word or internal codes on screen).** The diff adds no on-screen text. The two client wordings it hashes carry no "Sample" word and no internal code. `{them}` is the runtime's person placeholder (`client-words.ts:89`), approved earlier.
* **Records.** The PR body's new "BK-16 fixture re-captured" section and its touch-list entry match the diff. The round-2 Nit (body `:6` "Two were updated" and the "below once done" placeholder) is fixed: the body now says "One was updated" and lists the `--only` counts on f193c57296.
* **Not risky (REVIEW.md §5).** A test fixture is not a CI workflow or merge rule. I did not re-run BK-16, as asked. The builder reports main 30/30, branch before 25/30, after 30/30.

### Findings
1. **Nit: stale approve reference (record out of date).** `qa/reviews/claude-runtime-wording-forms.pr-comments.md:81` says "(head 28a8eeb03e adds records only)", and `.approve:1` names f193c57296. The head now also changes a test fixture. **Fix:** stage this round's line `Reviewer: Approve 6892d8413e080939c0b0186ac4d249f725c09315` in `.approve` and the comments file, and drop or update the "adds records only" remark.

### Earlier findings
The round-1 and round-2 Importants stay closed. The round-2 Nit is fixed, as noted above.

### Journey score
**8/10 (pass, no 0), carried over, not re-walked.** This diff changes no screen: it changes records and the hashes in one test fixture. The evidence is still the round-1 walk (`journey-test-reviewer-2026-12-14.md`). I was asked not to start an isolated copy or the demo.

**Verdict: Approve.** No open Important. Not a risky PR.

Reviewer: Approve 6892d8413e080939c0b0186ac4d249f725c09315

## Round 4 (Lead allowed) on 23dfa88a7d6385eb0d24c8a57ca3589fa61c9f43 (diff only since 6892d8413e, REVIEW.md §6)

The tech lead posted "Lead allows round 4: since 6892d8413e…" on #7007. Scope: `git diff 6892d8413e..23dfa88a7d`, two commits. 608498ce6d is records only (`.approve`, `pr-comments.md`, `pr-body.md` and this file's round-3 section). 23dfa88a7d changes `studio/tests/runtime/check_runtime_r1c.cjs:160` and the PR body. Nothing outside that diff is raised.

**0 Important, 0 Nit, 0 Pre-existing**

### What I checked
* **The range changes only that line and records.** In `check_runtime_r1c.cjs:160`, only the regex changes, from `/money.*is 0/i` to `/money.*must be more than 0/i`. The step's name, its other three conditions and its evidence object are unchanged. All other changed files are under `product/`.
* **The new pattern matches only the funds link.** The words come from `tests/runtime/setup_visitor_visa.ts:293`, the `VV_FUNDS_ABOVE_ZERO` check on `case.funds_available_cad`: "The money available for the stay must be more than 0. Enter the amount you will have." That text was changed by this PR's QA-1144 (a) fix, approved earlier.
  * `git grep "must be more than 0"` at 23dfa88a7d finds only that seed and this test line.
  * The link is looked up inside the "Check these answers" alert, which holds two checks (the next step asserts `v.checks.length === 2`). The other one is the visit-end link, which does not contain "money". So the pattern can match only the funds link.
* **No test still uses the old words.** I ran `git grep "is 0"` across `studio/tests` at 23dfa88a7d. Nothing else looks for the funds message by "is 0". The only funds-related hits are two negative guards that assert the old words are gone: `check_wording_runtime_forms.ts:48` and `qa/check_qa_client_link_explore_1213.ts:35`. The other hits are unrelated: refunds, limits, tax, report counts and comments.
* **PR body.**
  * "What could break" now says "Two were updated" and names `check_fo5sd_declined_browser.ts` and `runtime/check_runtime_r1c.cjs`. That is accurate: these are the two suites whose expected words this PR changes.
  * The new `check_runtime_r1c.cjs` section matches the diff: the CI job (`parts (17)` on 608498ce6d), the old and new pattern, and the page text. I did not re-run the builder's reported 148/148, as asked.
  * The "Review round 3" line correctly records my round-3 verdict.
* **Records.** `.approve` and the comments file now carry `Reviewer: Approve 6892d8413e…`, and the stale "adds records only" remark is replaced. That fixes the round-3 Nit. This file's round-3 section is byte-identical to what I wrote.
* **P-1019 (films show no "Sample" word or internal codes on screen):** the diff adds no on-screen text.
* **Not risky (REVIEW.md §5):** a test pattern and records.

### Earlier findings
The round-3 Nit is fixed. No Important was open.

### Journey score
**8/10 (pass, no 0), carried over, not re-walked.** This diff changes no screen: it changes one test pattern to match words this PR already changed, plus records. The evidence is still the round-1 walk (`journey-test-reviewer-2026-12-14.md`).

**Verdict: Approve.** No open Important.

Reviewer: Approve 23dfa88a7d6385eb0d24c8a57ca3589fa61c9f43
