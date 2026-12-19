Fresh reviewer: Changes df0219702e2858e2a5513df1089a6acf5855300c

# Fresh review: SE-5b, the staging reset's step e loads the Visitor visa program (PR #7865)

This is the fresh whole-head review that REVIEW.md §6 allows after the round limit. It covers `git diff origin/main...df0219702e` in full (22 files) and does not rely on the earlier rounds. Sources: the brief `night/briefs/2026-12-19-1.md` (origin/lead/2026-12-18-l21b), the PR body, Lead 21's ruling (issue comment 7859858274) and the 18 judgement rules (`product/rules/review-judgement-rules.md`).

**1 Important, 3 Nit, 0 Pre-existing**

## What I ran (scratch databases on 127.0.0.1:54329, never :4400, US$0, live AI off)
- `bash tests/check_se5b_image_tree.sh df0219702e` (the image's file tree, no Python while step e runs): **32 passed, 0 failed, exit 0**. Proof (a): the job is `STORED#COMPLETED`, with one audit line that says "no reader ran here". Proof (c): a changed SHA-256 is refused in words and nothing is written. Proof (d): a person's `POST /attachments/:id/read` gives 422 "Reading failed" (`LOCAL#FAILED`) and the stored reading is never used.
- `tests/check_se5b_staging_visitor_visa.ts` (with Python): **31 passed, 0 failed, exit 0**. Proof (b): the real reader on `irm0002e.pdf` reports "existing inventory confirmed identical". Step 030 runs `LOCAL` with no stored reading.
- `tests/check_staging_reset_refusals.ts`: **35 passed, 0 failed, exit 0**.
- `SE5B_FROM_NOTHING=1 bash tests/check_se5b_image_tree.sh df0219702e` (no Python, empty workspace): **11 passed, 1 failed** (the check crashes at line 9: `update proposal_item … where id = ''`). A probe (the same tree plus one plain run of `loadProgram`; script in my scratchpad, not committed) shows Important 1.

## Lead 21's ruling: met exactly
1. **Only through the step's own context:** met. `CheckpointContext.storedReading` (`_context.ts:50`) is set at exactly one place, `demo.ts:656` in `loadProgramOnly`. `readCheckedInventory` is called only at `030-irm0002.ts:23`. No controller or route reaches it (grep). `Sources.read` (`sources.ts:236-265`) is byte-for-byte unchanged.
2. **All three SHA-256 values must be equal:** met. Official file vs the reading's summary: `checkedInventoryProblem` (`sources.ts:130-140`), checked before any write at `demo.ts:645-647` and again in the service. The attachment vs the summary: `sources.ts:226`. Otherwise the step stops with a worded 409. I checked the committed summary SHA (`d6e314a7…`) against `sha256sum official-sources/ircc/forms/irm0002e.pdf` and they match. The summary built at `sources.ts:227` has the same keys as `read_form.py:78-81` emits.
3. **No fallback when a reader exists:** met. The condition is `ctx.storedReading && !readerInstalled()`. If the reader is installed and fails, `read` throws 422, with no catch and no second path.
4. **Wording:** met. The job (`mode: STORED`), the attachment status line and the audit line all say "the reading already checked for this exact file was used; no reader ran here". "Read on this computer" is not used.
5. **Proofs (a) to (d):** all present and passing (see above).
6. **PR body statement:** present. It says forms cannot be filled on staging and a PDF upload is refused, and that Done when 2 on staging ends at the case and its questions.

**Nothing is loosened.** The diff does not touch `platform/secret-box/stores.ts` (environTripwire), `demo-off.ts`, `deploy/` or `.github/`. `loadProgramOnly` keeps `need()` for author, sme and approve, plus `isDemoWorkspace()`. Sessions go through `SystemIdentity.authenticate` and the auto-logout check, with a REFUSED audit line. There is no `x-actor`, no SQL in the step, and no model call (`REPLAY` only). `count-any` and the graph check are as stated in the PR body.

## Findings

**1. Important: `api/src/demo.ts:645-652` (and `tools/staging-reset.ts:330`). On a host with no form reader and no Visitor visa yet, step e writes half a program, then fails. The dry run promised "a real run loads it", and the half-made draft then fails the same way on every run.** Bug class: unguarded unsupported state (write before refuse).
- **Why.** The ruling allows the stored reading for step 030's read only. In the from-nothing branch, `loadSix({ only })` puts each Visitor visa form through `Intake.sample`, which runs Python itself (`intake.ts:323`, `read_form_identity.py`) for any file the library does not hold yet. With no reader, every form fails to be recognised, and so does 030's IRM 0002 attach. The pre-write guard at `demo.ts:645` checks only the IRM 0002 reading, so nothing stops the step first.
- **Failing scenario (run on the image tree at df0219702e, `SE5B_FROM_NOTHING=1`, no `.tools`).**
  - The dry run says "Visitor visa program: not here (a real run loads it with releases 1 and 2)".
  - The real run then writes the Visitor visa's Structure names, its combination and a guide attachment, and ends with `ERR Visitor visa has 0 releases … row 10 waiting: … no form is on it yet …; row 3 waiting: IRM 0002 was not attached to the Visitor visa: This file could not be added just now`, with 0 form lines.
  - Afterwards the dry run says "here as a draft with no release and no submission (a real run carries on from it to releases 1 and 2 …)". That is false: the second run fails identically, and `resumeOf` treats this broken draft as one it can carry on from.
  - On staging this happens if the Visitor visa is not there. The PR itself says only that staging "most likely" holds it.
- **The checks miss it.** The tree check's setup always loads the six with Python, so the library already holds every Visitor visa file and no Python call happens. The check's own `SE5B_FROM_NOTHING` mode crashes on the tree instead of reporting.
- **Fix.** In `loadProgramOnly`, before any write: when `!readerInstalled()` and step e would not carry on from an existing draft (`!carry`), refuse in words. For example: "no form reader is installed here and the Visitor visa is not here: its forms need the reader to be added. Nothing was changed." Give the survey's "not here" line the same test, and make the tree check's `SE5B_FROM_NOTHING=1` run assert this refusal and that nothing was written. This is the root cause, not a symptom. It stays inside the ruling: no new stored reading, no Python.

**2. Nit: `tools/staging-reset.ts:36`.** Stale header. It says "a drafted client wording" makes step e refuse before any write. `undecidedWork` (`demo.ts`) deliberately does not count drafted client wording, as the PR body says. Bug class: stale comment. Fix: drop "a drafted client wording" from the header.

**3. Nit: `tools/staging-reset.ts:226-229`.** `loadProgram`'s JSDoc ("SE-5b step e: the three content staff …") sits directly above `refusalWords`' own JSDoc, so editors attach both to `refusalWords` and `loadProgram` has none. Bug class: misplaced doc comment. Fix: move the first block to just above `export async function loadProgram`.

**4. Nit: `api/src/sources.ts:226`.** The attachment-vs-reading SHA check runs after step 030's `Intake.sample` has attached the file. If it ever failed, the attachment row would already be written, which is not quite "write nothing". It cannot be reached today, because the intake hashes the same official file that `demo.ts:646` already checked. Bug class: check after write. Fix (optional): say in the comment that the attach comes first, or look up the library edition's SHA before 030 runs.

## Journey test
Not run as a scored journey. The diff changes no screen, and Done when 2's on-screen walk is a committed script (`tests/walk_se5b_visitor_visa_case.cjs`) on a local copy. On the `PLATFORM_ENVIRONMENT=test` copy the same journey runs through the screens' own calls (check line 8, passed above: the case opens, then shows IMM 5257, IMM 5257 SCH1 and IMM 5476, and questions naming the spouse and the child). Journey score: not applicable (no screen in this PR).

## Questions (left-out work, P-582)
- The form fill and the PDF upload check on staging still need Python (`fill.ts`, `case-checklist.ts`), and so does the security change that would let the image carry a reader (environTripwire, `deploy/RUNBOOK-secrets.md` §1). Both are named in the PR body and in Lead 21's ruling as their own row. They need an X-row or register row if none exists yet.

Fresh reviewer: Changes df0219702e2858e2a5513df1089a6acf5855300c

---

## Round 2 (diff only: `git diff df0219702e2858e2a5513df1089a6acf5855300c fa6f4adbaa544dac8300922d4902183611112760`)

Fresh reviewer: Approve fa6f4adbaa544dac8300922d4902183611112760

**0 Important, 2 Nit, 0 Pre-existing**

This round reads only the commits since df0219702e: fa6df70386 and 34b65ed813 (the answers to round 1), then 8af473a609 (the breaker's M2, m1 and m2 from `break-report-r3.md`), then fa6f4adbaa. The last one is records only: the PR body's answers to the breaker, and `break-report-r3.md`. Its claims match my own runs. Nothing outside that diff is raised.

### Round 1's findings
- **Important 1 (write before refuse): fixed, at the root cause.**
  - **The guard.** With no reader installed, and unless the run carries on from release 1 ("release two"), `Demo.loadProgramOnly` calls `storedReadingProblem` (`api/src/demo.ts:122`) before `undecidedWork` and before any write.
  - **The cases it refuses, in words.** Each is a case where the run would start the reader anyway:
    - the Visitor visa is not here;
    - the committed IRM 0002 reading does not hold (`checkedInventoryProblem`);
    - the library holds no edition with IRM 0002's SHA-256, so the intake would read it (`intake.ts:293`);
    - a file of the Visitor visa has `READ_FAILED`, so `runDraftStep` would read it again.
  - **The ruling still holds.** The same helper replaces the earlier pre-check that covered IRM 0002 alone. The ruling's "same SHA-256, else stop with nothing written" therefore still holds before any write.
  - **The dry run uses the same helper.** It no longer promises "a real run loads it" when no reader is installed.
- **Nit 1 (stale header) and Nit 2 (misplaced JSDoc): fixed** in fa6df70386.
- **Nit 3 (the attachment SHA check comes after the attach): kept.** The PR body's reason is accepted: the check cannot be reached, because the pre-check has already compared the official file's SHA-256.

### Does the fix refuse a case it should allow?
No.
- **No reader, the six's draft:** on the no-Python image tree it still carries on to releases 1 and 2.
- **No reader, release 1 already out:** the run skips the guard on purpose, because step 130 alone reads no form. Line 9's third run proves this with no reader.
- **A reader installed:** `readerInstalled()` is true and the guard is skipped entirely, so the demo and the Python path are unchanged.

### What I ran (scratch databases on :54329, all dropped; never :4400; US$0)
- **At 8af473a, `SE5B_FROM_NOTHING=1` image-tree check (no Python): 5 passed, 0 failed, exit 0.** Step e refuses in words with program and attachment counts unchanged, and the dry run says "a real run refuses it before any write".
- **At 8af473a, plain image-tree check (no Python, the six's draft): 34 passed, 0 failed, exit 0.**
  - New lines: a reading that failed earlier (`READ_FAILED`) is refused with nothing written, and the dry run says so; a library without IRM 0002's file is refused with nothing written.
  - Lines R (a), (c) and (d), and lines 2, 3, 6, 8 and 9 all pass.
- **How I ran them:** from a scratch copy of the tree script that uses 8af473a's own test file, because my working copy was at 34b65ed. fa6f4adbaa changes no code, so these results stand for it.
- **Not rerun by me: the with-Python main check.** The guard and the new `checkedInventoryProblem` branches are not reached when a reader is installed. The builder reports 31/31 and 30/30 at 8af473a.
- **At 34b65ed (the first answer):** the from-nothing tree gave 5/5 and the plain tree 32/32.

### New findings (inside the diff)
**N1. Nit: `api/src/demo.ts:111-122`.**
- **What:** `storedReadingProblem` and its JSDoc were inserted between `undecidedWork`'s JSDoc (line 111) and `undecidedWork` itself (line 133). Two doc blocks now sit stacked on `storedReadingProblem`, and `undecidedWork` has none.
- **Bug class:** misplaced doc comment. It is the same class as round 1's Nit 2, so it is referred to here rather than raised again.
- **Fix:** move the "Review I1 (SE-5b): undecided work…" block down to just above `export async function undecidedWork`.

**N2. Nit: `api/src/demo.ts:128`.**
- **What:** the guard counts only `READ_FAILED`. `Sources.runDraftStep` (`sources.ts:426`) also starts the reader for a file that is still `RECOGNISED` (attached, never read).
- **Why it is only a Nit:** this is not reachable in practice. The six read each file right after its intake, and step 030's stored reading sets `READ` before the replay is launched. A `RECOGNISED` Visitor visa file would remain only if a process died between the intake and the read.
- **Bug class:** incomplete guard.
- **Fix (optional):** use `status: { in: ["RECOGNISED", "READ_FAILED"] }` and leave out irm0002e.pdf, which 030 takes from the stored reading.

Nothing in this diff loosens a rule. It does not touch environTripwire, demo-off, deploy or CI. Duties and session checks are unchanged. The guard only refuses more.

Fresh reviewer: Approve fa6f4adbaa544dac8300922d4902183611112760

---

## Round 3 (diff only: `git diff fa6f4adbaa544dac8300922d4902183611112760 e5b1d7af40b9ad5e3df8879eba5de0b3c7adc066`)

Fresh reviewer: Changes e5b1d7af40b9ad5e3df8879eba5de0b3c7adc066

**1 Important, 0 Nit, 0 Pre-existing**

This round is run at Lead 21's request in PR comment 7860501709: "a diff-only review and breaker pass on the new head". The comment does not carry the literal `Lead allows round 3:` line that REVIEW.md §6 names. That is for the Lead to confirm when the line is posted. Nothing outside this diff is raised. Round 2's N1 (the misplaced `undecidedWork` doc comment, `demo.ts:111` vs `:146`) is still there. The new `lackingSources` function now sits between the two, but this is not raised again.

### The three points asked
- **The demo's six load (no `draft`) behaves exactly as before.** Without `opts.draft`:
  - `reuse` is null and `had` is null.
  - `takeIn` receives `sources.filter(official.has)`, the same list in the same order, and makes the same `intake.sample` and `sources.read` calls under the same `timed` labels.
  - The two run keys are the same strings as before: `sample-six-finder-${c.id}` and `sample-six-drafts-${workspaceId}`.
  - Builder's own run, not repeated here: the b104 configured checkpoint on an isolated copy (still running when I reviewed).
- **The reuse path cannot touch another combination or someone else's draft.**
  - `opts.draft` is only ever `carry.six.combinations[0].id`, the workspace's `vv.single` combination found by `resumeOf`. `resumeOf` runs first and refuses a draft with a release, submission or field-map decision by anyone but the three content staff.
  - `setUp` reuses the draft only when `opts.only === c.key`, and `onlyOf` has already cut the six to `vv.single`.
  - The sample-lines stage skips a form that is already on the combination (`demo.ts`, `if (!had || had.status === "RETIRED")`).
  - The workspace-wide parts of `loadSix` (fillSample, linkSampleGuides, seedReleaseContent) are the same ones the from-nothing path already ran and round 1 accepted.
  - S (b) proves the five streams and the other five combinations unchanged.
- **The partial writes when a take-in fails are not acceptable as built.** See Important R3-1.

### What I ran at e5b1d7a (scratch databases on :54329, mine all dropped; never :4400; US$0)
- `SIX_NO_READER=1 bash tests/check_se5b_image_tree.sh e5b1d7a`: **8 passed, 0 failed, exit 0** (lines S setup, (a), (b) ×3, (c)).
- Plain image tree: **35 passed, 0 failed, exit 0**. This includes the narrowed failed-reading lines:
  - a failed earlier reading of another form is no longer refused;
  - irm0002e's own failed reading is refused, with one dry-run line.
- A probe for R3-1: the S flow plus one forced take-in refusal, then a plain retry. The script is in my scratchpad and is not committed.

### Finding
**R3-1. Important: `api/src/demo.ts:471` with `:511`, `:523` and `:706-710`. After one take-in that fails, step e has written the rest of the six's load and used up its replay key. Every later run then fails with 0 releases, so a stopped run is never finished by the next run.**
- **Bug class:** check after write, plus a reused idempotency key. It is also "a claim the tests do not prove": the PR body (line 37) says "if a file still cannot be attached, step e stops there, in words, and runs no program step", and no check line forces that case.
- **Why.** When `takeIn` refuses a listed file, `setUp` only records it in `missing`. `loadSix` then goes on through the finder replay (`-draft-taken-in` key), the field-map replay (`sample-six-drafts-<ws>-vv.single-draft-taken-in`), the sample form lines and the client wording. The stop at `:710` comes only after all of that. On the next run:
  - the missing file is taken in;
  - `Ai.launch` finds the existing batch under the same key and returns it (`ai.ts`, `if (again) return this.batch(again.id)`), so no saved answer is replayed for the new file;
  - the program steps then run on a form with no field map.
- **Failing scenario** (the image tree, the six loaded with no reader, a reader present for step e; `Intake.sample` refuses `imm5257e.pdf` once with "This file could not be added just now"):
  - Run 1 stops with "its draft lacked 8 of its listed files and 1 could not be attached (imm5257e.pdf …). No program step ran." In the counts (releases/combinations/form lines/program names/audit lines), the form lines went 0 → 7 and the audit lines 253 → 277. Both `…-draft-taken-in` batches exist (finder PARTIAL, drafts COMPLETED).
  - Run 2, with the intake back to normal, gives `ERR Visitor visa has 0 releases … IMM 5257: No form fields mapped yet …`. There are 0 field-map drafts for imm5257e.pdf and no release.
  - Every later run sees no lacking file, carries on from the draft, and fails the same way. The draft is stuck until a person maps IMM 5257 by hand.
- **Fix.** Make the stop happen where the ruling says, "it stops there in words and runs no later step": when `opts.draft` is set and `takeIn` returns a refusal for a listed file, throw from `setUp` straight away. The finder replay, the field-map replay and the sample lines then do not run, and no run key is used up. Alternatively, derive both replay keys from the set of attached files (for example, a hash of their SHA-256 values), so a retry that adds a file starts a new replay. Then add a check line, with a pass and a fail: one forced take-in refusal stops step e with no program step run, and a plain retry ends with releases 1 and 2.

Fresh reviewer: Changes e5b1d7af40b9ad5e3df8879eba5de0b3c7adc066

Reviewer: Approve 5a5e411a736c06bcce19cb8056171c9752951f1c

Round after Approve (diff only, `git diff 5a5e411a73..688f234830`, code 16a5230b79): break r4-M1 is closed. From nothing, `loadProgramOnly` now writes a `started` line before `loadSix` and a `finished` line after it, so a stop between the take-in and the replays is set up again by the next run, with attempt-numbered keys (or refused with no reader). Release-two runs and the demo's own loads write no line. Checked at 688f234: `SE5B_FROM_NOTHING=1` with Python 31/31 (the new line passes; without the fix it fails because no marker is written; line 9 and the third run then finish from the re-set-up draft); `SIX_NO_READER=1` image tree 11/11. No new finding.

Reviewer: Approve 688f234830ee4a7d9262fa7aa4558d2db1e5d8ca
