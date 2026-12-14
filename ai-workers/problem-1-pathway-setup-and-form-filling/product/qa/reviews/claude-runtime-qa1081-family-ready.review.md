# Review: PR #6765, QA1081-FAMILY-READY (R1.80 forms filled, R1.82 readiness), round 1

Head reviewed: 72c774bce6996f9f2dfb2856303b18a89b898419 (branch claude/runtime-qa1081-family-ready), against origin/main.
Kind: a runtime fix to the demo story. It adds no screen, no schema change, no money and no permissions, so the PR is not risky under REVIEW.md §5. The screen skill's concept, D1–D20 and BIC parts do not apply (there is no `screens/NN/`). That is why this review lives here.

**1 Important, 2 Nit, 0 Pre-existing**

## What I checked
* **Root cause, not symptom (for the forms half).** On release 1, the configured checkpoint copies every form. After the move, the "forms" stage made new copies only for the non-Online forms (`finished-story.ts:252`), so the newest copy of each Online IMM 5257 was still the release-1 copy. The new loop (`finished-story.ts:256-257`) makes the copy through the product's own generate route as the case officer, which is the same call "Generate a new copy" makes. The Online copy is "a copy, not for filing" (P-145). Generating it does not validate anything, and `needsValidate` applies only to the PDF_UPLOAD and PAPER channels (`engine/runtime/readiness.ts:228`). **Nothing simulates Validate (P-46, P-171): met.**
* **The out-of-date read matches what Forms shows** (`web/src/runtime/forms.tsx:156-157,140-147`). Forms shows a pill for `latest = copies[0]` and for the newest locked copy. A form that no longer applies shows "Kept, never filed" ahead of "Out of date". `outOfDateCopies` (`demo-golden-check.ts:62-69`) reads only applying forms, their `copies[0].out_of_date`, and a locked copy when it is `stale`. That is stricter than the screen, because the screen shows "Stale" for a locked copy, not "Out of date". Copies are newest first (`fill-case.ts` `copies: mine.map(...)`, the same list the screen uses). I checked these by running the code (scratch tsx, `.mts`): a stale locked copy is named; a form with no copy is not named.
* **`missing_signature` on the same barcode item belongs to the validated-copy line.** This is a fair reading. B132 orders the paper steps: `penRefusal` refuses "Printed" until the validated copy is read back, and refuses "Signed in pen" until the form is printed (`engine/runtime/sign-order.ts:31-37`). So the pen signature cannot be given before Validate. The exemption covers only a `missing_signature` whose `item` also has a `barcode_not_validated` block (`demo-golden-check.ts:85,88`). I ran it: a signature line on another item, or on an item without that block, is counted as Must fix. See Nit 1 for the remaining width.
* **Calling its own routes from `demo-golden.ts` via `routesAt()` is safe.** `routesAt` reads `STUDIO_PORT` the same way `main.ts:240` listens, and the checkpoint features already call it from inside the server (`features/checkpoint/200-finished-story.ts:16`, `125-thin-case.ts:17`). The calls are GET only, on 127.0.0.1, with a 120 s timeout. The path is reachable only past `goldenRefusal` (local and the demo workspace). It fails closed in two ways. A refused read turns into "Forms could not be read" or "Ready to file could not be read", so `ok` is false. A network error rejects, so `finish` returns 5xx and `demo-golden.sh` prints FAIL and exits 1. `checkGolden` without `read` (unit use) keeps the old result; the server always passes `read`.
* **Fail twins.** The unit twins (`check_pl2_golden.ts:47-60`) use the routes' own shapes: copies newest-first; readiness lines `{code, item, words, severity}` (`readiness.ts:129-131`); the case figure from `lowestOf`. Each twin would pass if its rule were removed. The builder's mutation (the Online loop removed, so `forms: out of date … FAIL`, exit 1) shows that read (1) fails on the wrong live state.
* `check_c102_copy_values.ts:118` is loosened only to allow ONLINE IMM 5257 copies on the filed release. Every copy is still read back.
* No personal names in the diff (tests use "Client A"; the PR body uses placeholders). AGENTS rule 4: no immigration values are added. §9 rule 12: `demo-golden.ts`, `demo-golden.sh` and `check_c102_copy_values.ts` are outside the row's Touch list, but each is needed by the row's own reads. Not a finding.

## Findings

1. **Important: the PR claims step (2) fails on main, but neither the tests nor main's state show that** (bug class: claim the tests do not prove). `product/qa/reviews/claude-runtime-qa1081-family-ready.pr-body.md:25` says "both FAIL on main's story (mutation above)" and "PASS 5 / FAIL 0". The mutation at `:16` shows only read (1) failing.
   * Main's family case already reads the way step (2) wants. The rehearsal on main (`qa/reports/demo-rehearsal-20261212.md:28`, `qa/BUGS.md` QA-1081) lists:
     * one open filing, the fourth;
     * the `barcode_not_validated` block;
     * "Must fix: the representative has not reviewed this filing".
   * Under this PR's reading, all three are allowed. So the readiness step passes on main, and the row's "Both steps FAIL on main" cannot be met for (2). The PR body's own `:5` concedes this ("the story working as designed"). The live fail twin (`check_pl2_golden.ts:127`, the thin case) fails only because four filings are open. It does not exercise a stray Must fix on real data.
   * **Fix (records only, no code):** in the PR body, mark Done-when (2)'s "FAIL on main" as **not met, by design**: the readiness half is the designed state, and Validate stays a person's step (P-46, P-171). Ask the tech lead to accept it, as Question 2 does for the pen line. Give the score as "PASS 4 / not met 1 (accepted?)" rather than 5/0. Do not deviate silently (CLAUDE.md).
2. **Nit: the signature exemption does not check how the form is signed** (bug class: over-wide exemption). `api/src/demo-golden-check.ts:88` exempts any `missing_signature` on an unvalidated barcode item. That includes the "how it is signed is not set on the form line yet" line (`readiness.ts:210-212`), which staff must fix whether or not Validate happens. Fix: also require the line's words to name "signed in pen" (the line has no `how` field), or leave it as is with a comment.
3. **Nit: the live fail twin proves little** (bug class: weak fail twin). `tests/check_pl2_golden.ts:127`: the thin case fails `familyReads` only on `open.length === 1`. The mutation that proves read (1) on real data is in the PR body, not in the suite. Fix (optional): assert `thinReads.readiness.open.length > 1` explicitly, so the step says why it fails.

## Questions for the tech lead (left-out work, P-582)
* **Earlier copies still show "Out of date".** Each release-1 copy, under the closed "Earlier copies (n)" fold, still shows an "Out of date" pill (`forms.tsx:146`, rendered in compact `CopyLine`). The PR reads "no form copy Out of date" as "no newest or locked copy". I think that is right, because copies are kept as they were (P-65). The Lead may want the row's wording to say so.
* **The out-of-date banner is not checked.** The read does not look at the C9.2 "Out of date (n): changed after they were finished" banner on Forms (`out-of-date.tsx:21-46`, Prepare items with `state: "out_of_date"`). For the open filing, such an item would surface as an `out_of_date` CRITICAL and so as a Must fix. For the three submitted filings nothing would catch it. The row does not ask for this; if wanted, add an X-row.
* **Demo script words (builder's Question 1).** The demo script (`product/design/demo-script-2026-12.md:37,39`) still says "after the move to Release 7, the forms marked out of date (QA-1081)". After this PR that is no longer what the screen shows. The rehearsal check passes on step success, not on the script's words (`check_demo_rehearsal_20261212.ts` verdict at its line ~253). So "pass on the script's first words" is also mechanical. The Lead re-words scenes 8 and 10 in a records PR.
* **Pen line (builder's Question 2).** I agree: under B132 the pen signature follows the validated copy.

## Journey test (reviewer role, `.claude/skills/journey-test/SKILL.md`)
Not walked by me in a browser this round. The caller waived the 10-minute golden reset, and I started no isolated copy. The score below therefore rests on the builder's rehearsal capture (12 of 12 scenes on a fresh copy at 1440 px) and on this code read. Treat it as provisional.

Journeys:
1. **Main path.** Case officer: reset, then open the family case. Forms shows "Generated" on each Online IMM 5257, with the release-1 copy under Earlier copies.
2. **Readiness.** Ready to file shows the fourth filing waiting for the validated copy and for the representative.
3. **Error.** A reset whose story leaves a copy out of date prints `forms: out of date: …` and FAIL, and exits 1 (builder's mutation).

| Criterion | Score | Evidence |
|---|---|---|
| task completed | 1 | the golden reset exits 0 twice (PR body); 12/12 scenes |
| next step obvious | ½ | the fourth filing names what it waits for; the script still says "forms marked out of date" (Questions) |
| plain words | 1 | `forms: no copy out of date`, `readiness: open: …; waits for the validated copy and the representative's review` |
| feedback and state | 1 | each failing read is named in the output, not a bare FAIL |
| correct data | 1 | copies come from today's facts through the product's route; no Validate simulated |
| error recovery | 1 | fails closed on a refused read or an unreachable port |
| accessibility and screen sizes | ½ | not run by me (no axe, 400 or 1024 px, keyboard) |
| speed | ½ | not measured by me; three more copies per reset |
| visual quality | 1 | no screen change |
| trust and sources | 1 | the "for checking, not for filing" copy is labelled (P-145) |

**Score: 8.5/10, provisional.** No criterion is at 0. Not tested here: a browser walk, axe, widths, a screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).

## Verdict
Changes (REVIEW.md §4: an open Important with a clear fix; the approach is sound). Important 1 is open. It is a records fix with no code change: correct the Done-when (2) "FAIL on main" claim in the PR body and put it to the tech lead.

Verdict: Changes 72c774bce6996f9f2dfb2856303b18a89b898419

Reviewer: Changes 72c774bce6996f9f2dfb2856303b18a89b898419

# Round 2

Head reviewed: 8089b90bb4f6c1a95fc5a7f95a83de30e1ea21d7. Diff only: `git diff 72c774bce6..8089b90bb4` (REVIEW.md round 2; P-277, P-293), 5 files. Not a risky PR (REVIEW.md §5).

**0 Important, 0 Nit, 0 Pre-existing** (nothing new; each round-1 finding checked below)

## Round-1 findings
1. **Important 1 (the body claimed step (2) fails on main): fixed** (symptom of a records claim; the fix is to the claim, as asked). `product/qa/reviews/claude-runtime-qa1081-family-ready.pr-body.md:25` now says that read (1) fails on main's story and that read (2) does **not**: on main the case already had one open filing waiting for the validated copy and the representative. It scores the result "PASS 4 / FAIL 0 / not met by design 1". Question 3 (`:53`) puts the reading to the tech lead with a recommendation. The section "Review round 1" (`:55-59`) answers each finding. Nothing deviates silently now.
2. **Nit 2 (over-wide signature exemption): fixed.** `api/src/demo-golden-check.ts:88` now also requires `/signed in pen/i` on the line's words. I checked it against the producer, `engine/runtime/readiness.ts:209-212`:
   * The PEN line reads "… must be signed in pen …", so it is still excused.
   * The "not set" line reads "signed (how it is signed is not set …)". It does not match, so it stays a Must fix.
   * The HAND_SCANNED line ("signed by hand and its scan uploaded") does not match either, so it also stays a Must fix. That is right, because that line does not depend on Validate.
   
   Matching on the words means that if the wording changes, the line is counted as a Must fix and the golden check fails. It never passes wrongly. The doc comment (`:74-75`) says so. The new fail twin (`tests/check_pl2_golden.ts:60-61`) feeds the "not set" line on the barcode item and asserts one Must fix and not finished. The pass fixture (`:54`) now carries the real PEN words, so the pass twin exercises the regex.
3. **Nit 3 (weak live fail twin): fixed.** `tests/check_pl2_golden.ts:129` asserts `thinReads.readiness.open.length > 1`, and its label says why the step fails.

The other files in the diff are records. `pr-comments.md` holds the round-1 `Reviewer:` line for the Lead to post (P-911). The round-1 review is now committed on the branch as written. Neither file raises anything.

Not re-run by me: `tests/check_pl2_golden.ts` (the builder is running it on a fresh isolated copy of this head). I checked the regex and the twins by reading them against `readiness.ts`.

## Journey test (reviewer role)
The journeys are unchanged from round 1. The diff changes no screen and no story step, only the check's exemption and the tests. **Score: 8.5/10, provisional**, for the same reasons as in round 1: no browser walk, axe, widths or speed measured by me. No criterion is at 0.

## Verdict
Approve. No Important is open. Question 3 (Done-when (2) is not met on main, by design) and the round-1 questions are for the tech lead; they do not block this PR. The approval holds only if the builder's re-run of `check_pl2_golden.ts` on this head is green.

Verdict: Approve 8089b90bb4f6c1a95fc5a7f95a83de30e1ea21d7

Reviewer: Approve 8089b90bb4f6c1a95fc5a7f95a83de30e1ea21d7

# Fresh reviewer (whole head)

Head reviewed: a1554dee24e3070b5b052e373c59369051865640 (branch claude/runtime-qa1081-family-ready). This is a whole-head review by a reviewer with no earlier round on this PR (REVIEW.md §6). It reads `git diff origin/main...a1554dee24`. I formed my view before reading rounds 1 and 2. The PR adds no screen, schema change, money or permissions, so it is not risky under §5. There is no `screens/NN/`, so the screen skill's concept and D-checks do not apply.

**0 Important, 3 Nit, 0 Pre-existing**

## What I checked
* **The cause is right, and the fix is in the story, not the screen. It fixes the root cause.** The "forms" stage (`api/src/finished-story.ts:241`) made new copies only for items with `channel !== "ONLINE"` (`:252`). The newest copy of each Online IMM 5257 was therefore the release-1 copy from the checkpoint. Forms shows that copy `out_of_date` (`fill-case.ts:315`; copies are ordered `createdAt desc`, `:220`). The new loop (`:257`) calls `copyOf` (`:378`): the product's own `POST …/forms/:form/:subject/generate` as the case officer, which is what "Generate a new copy" calls. No screen file changes.
* **Validate is not simulated (P-46, P-171: Validate in Adobe is a person's step, never simulated).** The new copies are Online "copies, not for filing" (P-145). `needsValidate` and its block apply only to PDF_UPLOAD and PAPER (`engine/runtime/readiness.ts:228`). The "paper" stage still reads back a validated copy only when a real file is found on the Mac (`finished-story.ts:227`), and otherwise ends "partial" with its words. Nothing in the diff calls `/validated` or the sign steps.
* **Read (1) matches Forms.** Forms shows a pill on `copies[0]` and on the newest locked copy (`web/src/runtime/forms.tsx:156`). The pill order is Stale, then Locked, then "Kept, never filed" for a form that no longer applies, then Out of date (`:143-146`). `outOfDateCopies` (`api/src/demo-golden-check.ts:63`) reads the same two copies, for applying forms only. Naming a stale locked copy makes it slightly stricter than the screen, which is safe.
* **Read (2) matches Ready to file and the header.** A "Must fix" is what `isMustFix` tags: `severity === "critical"` (`web/src/runtime/plain-words.ts:6`). A block shows "Blocks: fix it" (`readiness.tsx:50`). `familyReadiness` counts blocks, plus warns with `severity === "critical"`. Open filings are `figures[].submitted` falsy, which is how `CaseReadinessPill` counts them (`readiness-figure.tsx:61`). The filings it names are `case_figure.state_filing` and `score_filing`, labelled from `filings[]` (`:59`). Without `figures`, every filing counts as open, so the read fails closed.
* **I ran it on the producer's real lines** (scratch `.mts`, `npx tsx --tsconfig api/tsconfig.json`, built with `engine/runtime/readiness.ts filingReadiness`). The input was a PAPER, PEN, barcode IMM 5257, not validated, not signed, not reviewed. It gives one `barcode_not_validated` block and two critical lines: `representative_review`, and `missing_signature` on the same item ("CRITICAL: IMM 5257 for … must be signed in pen."). The result was `mustFix: []`, `waitsFor: [validated copy, representative's review]`, and `familyReads` true. With signature `NONE`, the "how it is signed is not set" line is a Must fix, and `familyReads` is false. With `figures` missing, the result is false.
* **The fail twins fail for the right reason.**
  * The unit twins (`tests/check_pl2_golden.ts:47-62`) use the routes' own shapes, and each asserts what is named, not just false.
  * The live thin-case twin (`:124-130`) reads the thin case from the load that the reset just made. It asserts that both routes answered, so a 404 can no longer pass it.
  * The live pass steps read the server's own `golden.check` and the command's printed lines.
  * The builder's mutation (Online loop removed) gives `forms: out of date … FAIL` and exit 1.
  * Read (2) does not fail on main. This is by design and stated in the body (Question 3, round-1 Important 1). It is not raised again.
* **Server reads its own routes.** `demo-golden.ts` uses `routesAt()`, the same mechanism the story stages use, so it works wherever the load works. The calls are GET only and run only after `goldenRefusal`. A refused read becomes "could not be read", so `ok` is false. A network error makes `finish` return 5xx, and the script prints FAIL.
* **House rules.** No personal names: I grepped the added lines; the only placeholders are "Client A" and "Filing 1". The diff adds no immigration values. Rule 12 (every file in the diff belongs to the row): `demo-golden.ts`, `demo-golden.sh` and `check_c102_copy_values.ts` are outside the row's Touch list, but each is needed by the row's own reads or by the new copies. Not a finding.

## Findings
1. **Nit (bug class: weakened setup check).** `tests/check_c102_copy_values.ts:118`: `onRelease.length > 0 && onRelease.every(PDF_UPLOAD || ONLINE IMM 5257)`. Before this change, the step needed at least one PDF upload on the filed release. Now the Online copies for checking alone satisfy it. Fix: add `&& onRelease.some((c) => c.channel === "PDF_UPLOAD")`.
2. **Nit (bug class: over-wide exemption).** `api/src/demo-golden-check.ts:87` excuses any `representative_review` line by its code. That includes the "representative of record has left the firm" line, which staff owe (`engine/runtime/readiness.ts:253`, `owes: "staff"`). That is not the representative's review the row allows. The story never raises it today. Fix: excuse the line only when its `owes === "representative"`; the route sends `owes`.
3. **Nit (bug class: plain words, rule 99 "Business language").** On FAIL, `tools/demo-golden.sh:40` prints each Must fix as `<filing>: CRITICAL: <words>` (`demo-golden-check.ts:89` keeps the server's raw words). IR-9 shows these lines as "Must fix" plus a plain sentence, never "CRITICAL:". Fix: strip the `^CRITICAL: ` prefix when building `mustFix`, as `plainWords` does.

## Questions for the tech lead (left-out work, P-582)
I am not repeating these. They are the round-1 questions and they still stand:
* the C9.2 "Out of date (n)" banner (Prepare items) is not read for submitted filings;
* earlier copies under the fold still show "Out of date";
* the demo script words for scenes 8 and 10 (builder's Question 1);
* the pen line (builder's Question 2) and Done-when (2) failing on main (builder's Question 3).

I agree with the builder's recommendations on all of them.

## Journey test (reviewer role, `.claude/skills/journey-test/SKILL.md`)
I did not walk it in a browser. This container has no running PostgreSQL, and the caller waived the 10-minute golden run. No isolated copy was started, and :4400 was not used. The score rests on:
* the code read and the producer-backed unit run above;
* the builder's results: `check_pl2_golden.ts` 32/32 at 84dc60d541, and rehearsal 12/12 scenes at 1440 px.

Commits after 84dc60d541 are records only: I checked `git diff 84dc60d541..a1554dee24 --stat`, and it touches only the qa/reviews files.

Journeys: (1) The case officer resets, then opens the family case. Forms shows "Generated" on each Online IMM 5257. (2) Ready to file shows three filings submitted and the fourth waiting for its validated copy and the representative. (3) Error: a story that leaves a copy out of date prints `forms: out of date: …` and FAIL, and exits 1.

| Criterion | Score | Evidence |
|---|---|---|
| task completed | 1 | the reset exits 0 twice (PR body); the reads agree with the screens' own rules (above) |
| next step obvious | ½ | the fourth filing names what it waits for; the script's scene 8 words are still old (Questions) |
| plain words | ½ | PASS lines are plain; FAIL lines print "CRITICAL:" (Nit 3) |
| feedback and state | 1 | each failing read is named in the output |
| correct data | 1 | copies come from today's facts through the product's route; no Validate simulated |
| error recovery | 1 | a refused or unreachable read fails closed |
| accessibility and screen sizes | ½ | not run by me |
| speed | ½ | not measured by me (three more copies per reset) |
| visual quality | 1 | no screen change |
| trust and sources | 1 | the Online copy is labelled "not for filing" (P-145) |

**Score: 8/10, provisional.** No criterion is at 0. Not tested: a browser walk, axe, widths, a screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).

## Verdict
Approve. No Important is open. The three Nits and the round-1 questions do not block.

Fresh reviewer: Approve a1554dee24e3070b5b052e373c59369051865640

## Fresh reviewer (3341f559, QA-391b test)

0 Important, 1 Nit, 0 Pre-existing.

Scope (REVIEW.md §6, diff only): `git diff a1554dee24..3341f559b0`. It changes one test file, `prototype/studio/tests/check_qa391_kept_forms_browser.cjs:44-55` (12 added lines, nothing removed). The other three files are this PR's records. I read the whole test to check the later steps.

**Does the test still prove QA-391b's rule?** Yes. Neither assertion changed (lines 73 and 75). Line 73 says no "Copy, not for filing" row tells the user "to file it". Line 75 says at least one such row reads "Facts changed since this copy was made", and every such row says "generate a new copy to check the current answers". `onlineOld.length > 0` is still required, so an empty set still fails, as it did in CI part 20. The fix supplies the out-of-date Online copy that the story used to leave behind as a side effect of the QA-1081 bug. It does not loosen the rule. Making the state inside the test is the right root-cause fix: the old step depended on the bug this PR removes.

**Are the routes used as a person would?** Yes.
* The case officer (`user-O`) changes the open filing's Paper IMM 5257 to Online with a reason and the plan's `version`, through `PATCH /runtime/items/:id/channel` (`case-prepare.ts:1024`).
* The case's own client actor (`kase.client`, which is `clientActorId`, `runtime.ts:525`) changes an existing answer with `expectedId`, through `PUT answers`.

There are no SQL writes in this part, and the new set-up step (line 55) fails if either call is refused or if no Paper IMM 5257 or no fitting question is found (status 0).

**Can the fact filter pick something odd?** It allows only a single text answer that already exists. It excludes group rows, hidden questions, option lists and phone numbers, and any fact matching email, UCI, number, passport or name. It never picks a deciding Yes/No or option question, so no form's applicability changes, and QA-391a/c ran before this step in any case. An odd pick fails rather than passing falsely: a refused value fails line 55, and a fact the copy does not read leaves `onlineOld` empty, which fails line 75. See Nit 1.

**Does it disturb the later steps?** No.
* The thin-case child (M2) is on a different case.
* The Partner steps (M1, M3) re-read the forms after this step. If the open filing is the Partner's, their IMM 5257 is now Online and its copy is out of date. That copy is still `GENERATED`, unlocked and has no by-hand fields, so `toLock` can still choose it. Once the Partner is not travelling it is still a kept row, and M1 and M3 assert only the reason, "never filed" and the by-hand words. They do not assert channel or freshness.

Run by me: a fresh isolated copy of 3341f559 (`tools/isolated.sh rv6765 4463 start`, stopped on exit, never :4400), running `node tests/check_qa391_kept_forms_browser.cjs 4463 xr_studio_rv6765`. Result: **25 PASS, 0 FAIL, "all passed"**, including the new `QA-391b setup` and `QA-391b pass` lines. This matches the builder's run.

Findings:
1. **Nit**, `tests/check_qa391_kept_forms_browser.cjs:53` (test robustness). The question filter does not require a fact that the IMM 5257 copy actually reads. It takes the first fitting text answer of that person in questionnaire order. If the questionnaire is reordered, the change could land on a fact the copy does not use. The failure would then show at line 75 with only row keys, not at the set-up step that names the fact (line 55 prints `fact` only on failure). Fix: prefer a fact the form reads, or have line 75's failure detail include `q.fact`. It fails closed, so it does not block.

Journey test: no screen or product code changed in this push. The journey score above (8/10, provisional) stands for the product. This push only restores a regression check that guards it.

Verdict: Approve 3341f559b013dc9acd62abd8c0c652eb10ee42d3
Fresh reviewer: Approve 3341f559b013dc9acd62abd8c0c652eb10ee42d3
