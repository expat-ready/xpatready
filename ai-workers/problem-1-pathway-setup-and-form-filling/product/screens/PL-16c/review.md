# PL-16c review: client wording and IRCC's country lists as release content (CR-363)

Head d57f237f0eaffcde6e7f9c3c1ff1bda92df41695, branch claude/compassionate-johnson-21chh9, round 1 (full). Risky PR (migration):
REVIEW.md §5 applies. Reviewer did not build it. Journey test: `journey-test-reviewer-2026-12-12.md`, **8.5 / 10 (pass)**.

**Summary: 1 Important, 2 Nit, 1 Pre-existing.** Verdict Changes: one clear fix in `engine/validate.ts`.

## What I ran (isolated copy `rev_pl16c` on :4444, stopped after)
* `tests/check_pl16c_release_words.ts 4444 xr_studio_rev_pl16c`: 33/33, exit 0.
* PL-16's check, unchanged, on a fresh copy: `tests/check_pl16_client_words.ts`: 60/60, exit 0.
* `tests/runtime/check_case_engine.ts`: 86/86, exit 0. `graph.mjs --check`: exit 0.
* `diff()` probe (scratch tsx) and an older-release simulation on the copy (below, I1).

## Findings
**I1 (Important): older releases now always show a change; class "snapshot key not covered by the change list".**
`engine/validate.ts:466`: `diff()`'s completeness guard lists every snapshot key it handles. The PR adds two top-level
keys (`engine/snapshot.ts:293-295`, `:348`, `:359`) but not to `covered`. The fingerprint correctly ignores
`client_words_from_release` (`snapshot.ts:109`, `:322`), but `diff()` does not, so any release made before PL-16c gives the
line `{kind:"Configuration", key:"client_words_from_release", label:"client_words_from_release changed", needs_sme:true}`.
* Probe: `diff(base, {...base, client_words_from_release:true})` returns that line; with `country_lists` added, also
  "country_lists changed".
* On the copy: I set one release's snapshot to the draft's own content minus the mark (same sha256). The combination
  route then gives `matches_release: true` with **1 change**: the bogus line.
* Effects: `api/src/programs.ts:213` counts `diff(...).length`, so every Live combination released before this deploy reads
  as having draft changes (status, next step, the draft's problems judged, the shared draft list at `programs.ts:451`).
  If something else changes, the line goes into the change summary the expert signs (`studio.ts:1069`). This breaks the
  row's "older releases behave as before" and the PR's claim "no release reads as changed". The check only tests the
  fingerprint (`check_pl16c_release_words.ts` "fingerprint" lines), not `diff()`.
* Fix: add `"client_words_from_release"` to `covered`. Show `country_lists` as a worded change, e.g. "IRCC country list
  for <field name>: version n (IMM 5257 (09-2023))", not under its raw key (rule 99, business language). Add a test where
  `diff(oldRelease, sameContentWithMark)` is `[]` and fails without the fix.

**N1 (Nit): seed writes without the field lock; class "lost update".** `api/src/library-client-words-seed.ts:30`
updates the newest row by id, outside `lockItem(…"field"…)`. An accept running at the same moment (it locks and
`revise` updates the same DRAFT row in place) can be put back to DRAFTED. Only Demo and the checkpoint run the seed, so the
risk is small. Fix: run each update in a transaction under `lockItem(tx, ws, "field", [key])`, and read the row again first.

**N2 (Nit): the PR body still has placeholders.** `qa/reviews/claude-compassionate-johnson-21chh9.pr-body.md` "Checks and
results" says `RESULT_A` and `RESULT_B`. Fill in 33/33 and 60/60 with their exit codes.

**P1 (Pre-existing): errors as a toast, not on the field; class "errors not on the field".** `web/src/lib/api.ts:108`
`useAction` shows every refusal as a toast. The new panel (`client-words-panel.tsx:20`) inherits this. In the journey, the
brace refusal covered the Accept button (EXPERIENCE.md §10 [M], BIC-13). This is library-wide; log it for a later row.

## Looked at and holds
* Fingerprint: `snapshotHash` and `assemble` leave out the mark the same way. An ACCEPTED wording is fingerprinted. A
  DRAFTED one never reaches the snapshot (`snapshot.ts:338`). There is no other structural reader of snapshot keys apart
  from validate.ts (grep `section_titles`).
* Older releases: with no mark, `frozen` is false and there is no `client_question`, so the DRAFTED table is read as before;
  with no `country_lists`, the engine's list is used (`case.ts:213-214`). Tested in the pure section.
* Seed on PUBLISHED rows in place: it only touches columns the snapshot leaves out when DRAFTED, so no fingerprint moves.
  There are no immutability triggers on `section_question`. `row_versions` holds version and status only.
* Accept route: the author only (`need`), under the field lock, retired fields refused, `revise` makes one DRAFT. Two
  accepts at once gave one v2 row. The lineage is picked by `updatedAt` while the page shows `placements[0]` by version
  (`studio.ts:618`). These could differ only for a field with two lineages; every writer uses lineage = field key
  (`studio.ts:702`, `engine/import.ts:63`), and I found none on the copy.
* Migration: additive, nullable, CHECK constraints, IF NOT EXISTS, rollback in one transaction; the check runs it twice,
  rolls back and runs it again. Rollback loses drafted and accepted wordings (stated in rollback.sql).

## D1–D20 (library panel and engine read)
D1 fit: met except I1 · D2 data: met (constraints, lock, one draft) · D3 reuse: met (lists as answer lists) · D4 rules: met
· D5 recovery: met (reload, double accept) · D6 governance: met (by, at, audit line) · D7 AI trust: met (Sample, drafted
marked) · D8 orientation: met (field page breadcrumb) · D9 flow: met · D10 words: Partly (raw keys in I1's line) · D11
state: met · D12 visual: Partly (toast over button, P1) · D13 a11y: met (axe 0, 1024/400 px, keyboard) · D14 team look:
met (house controls) · D15 speed: met (0.96 s) · D16 testability: Partly (`diff()` untested, I1) · D17: simulated only ·
D18 provenance: met (IMM 5257 citation on the lists) · D19 closure: met (accept → release → case) · D20: simulated only.

BIC-01–20 (EXPERIENCE §6): N/A. This is a set-up screen. The client views it feeds are unchanged (PL-16 check 60/60).

## Questions (left-out work, for the Lead)
* Only Load sample six and the checkpoint seed the country lists and drafted wordings. A workspace never seeded builds
  releases with the mark but no lists, so its cases fall back to the engine's lists at render time (not frozen), and they
  show the rule-made wording for all 43 drafted facts. Is a seed for every workspace (migration or start-up) a follow-up row?
* An author can edit the `ircc_country.*` lists in Shared library › Answer lists. A new version would copy `source_note`
  while its values no longer match the cited edition.

## Not checked
A real screen reader; 200 % zoom by hand (400 px width as a stand-in); an intended user's walk (D17, D20).

Verdict: Changes d57f237f0eaffcde6e7f9c3c1ff1bda92df41695
Reviewer: Changes d57f237f0eaffcde6e7f9c3c1ff1bda92df41695

## Round 2 (diff only: d57f237f..4dd388bd, then 4dd388bd..853e600f)
Read only `git diff d57f237f 4dd388bd` (7 code files, the PR body, the round-1 records) and `git diff 4dd388bd 853e600f`
(the PR body only: results filled in, questions renumbered; it changes no code and nothing judged below). Journey score
unchanged at **8.5 / 10** (not re-run: the panel diff is the request body and one wrap class, covered by the check's browser lines).

**Summary: 0 Important, 1 Nit, 1 Pre-existing.** I1 fixed; one new Nit (N3, latent); P1 stays pre-existing.

### What I ran
* Pure part of `tests/check_pl16c_release_words.ts`: 14/14 PASS, including "change list (review I1) … lists no change"
  (`[]`) and its fail case (worded "Client wording" and "Country list" lines, no raw key).
* Isolated copy `rev2_pl16c` on :4446 (stopped after): full check **40/40, exit 0** at 4dd388bd.
* Postgres 18.3, `standard_conforming_strings` on: the migration's class
  `[[:cntrl:]­…​-‏ -‮⁠-⁤⁦-⁩ㅤ﻿ﾠ]` matches U+200B, U+200D,
  U+202E, U+2064, U+3164, U+FEFF, U+00AD, tab, new line; does not match U+2065 (outside the ranges), plain English or
  accented text, the literal text `​` or `-`. The `\uXXXX` escapes work inside the bracket (ARE keeps `\` special there).
* Scratch probe: all **43** drafted wordings (`DRAFTED`) pass the stricter `clientWordsProblem` and the database class
  (0 refused), so checkpoint step 107 still accepts every one (the release line shows 23 accepted on vv.single's release).

### Round-1 findings
* **I1 (change list): fixed.** `engine/validate.ts:165` covers `client_words_from_release` and `country_lists`;
  `:151-160` names an accepted wording and a list's edition and size in words. Test with fail case and a stated mutation.
  Note: after the seed, a combination released before PL-16c shows three "Country list added" lines; that is real
  release content (the next release freezes the lists), named in words, so it is correct, not I1 again.
* **N1 (seed outside the lock): answered** with a one-line reason (only Demo's load and the checkpoint run it, before
  anyone edits). Accepted as a Nit left open.
* **N2 (placeholders): fixed** at 853e600f (40/40 and 60/60 with exit codes; no `RESULT_`/`FINAL_RUN` left).
* **P1 (refusals as a toast): Pre-existing**, unchanged; logged for a later row.
* **Breaker M1, m1:** `UNSEEN` (`library-client-words-seed.ts:67`) and the database check refuse invisible, format,
  direction and filler characters; verified above. The app is stricter than the database (it also refuses a no-break
  space and double spaces), which is the safe direction.
* **m2:** "?" and at least two words of letters (`:79`). **m3:** `text` required (`library-client-words.ts:102`).
  **m4:** `seen` compared under the field lock, 409, nothing saved (`:123`; tested). **m5:** every current lineage
  revised (`:125`). **m6:** each CHECK branch starts with IS NOT NULL tests (`migration.sql:183-187`; tested with the
  NULL-status row). **m7:** `[overflow-wrap:anywhere]` on the preview (`client-words-panel.tsx:32`). **m8:** with I1.

### New finding
**N3 (Nit): the stale check compares against rows the page does not show; class "conflict check against a different
row than the one shown".** `api/src/library-client-words.ts:123` refuses with 409 if *any* current lineage's text differs
from `seen`, but the panel sends `seen` from `placements[0]` only (`api/src/studio.ts:618`, `web/src/pages/library.tsx:178`).
If a field ever had two current lineages with different stored text (for example, a new lineage placed after one was
accepted), every accept from the panel would be 409 and reloading would not help. Latent today: every writer uses
lineage = field key (round 1), so no field has two lineages. Fix: compare `seen` with the newest-version current row
(the one the page shows), or have the page send the texts it shows per lineage.

Verdict: Approve 853e600fdbf9ad7f1481de26f8ad41b4fd19ae75
Reviewer: Approve 853e600fdbf9ad7f1481de26f8ad41b4fd19ae75

## Round 3 (diff-only, 8a09e2bd)
Scope: `git diff 75aedc83a6 8a09e2bdfa` only (2 files, +14/-4: `engine/snapshot.ts`, `web/src/pages/client-words-panel.tsx`).
This is a push after Approve, so it is reviewed diff-only and counts as a round (P-293). It is a lint fix for the CI
`gates` check, so the question is whether it fixes the cause or only the symptom: it fixes the cause (the unused names
and the effect are gone, not suppressed).

0 Important, 0 Nit, 0 Pre-existing.

1. **Release fingerprint unchanged.** `hashedPart()` (`engine/snapshot.ts:108-112`) spreads the snapshot and deletes
   exactly `row_versions`, `mode`, `held_conditions` and `client_words_from_release`. Those are the same four keys the
   old rest-destructuring dropped, and the result has the same set of own keys. Both callers use it: `snapshotHash`
   (`:116`) and `assemble` (`:329`). Key order does not matter: `canonical()` sorts the keys
   (`prototype/contracts/rules.ts:11`). So every release sha256 stays the same. The input is not changed, because the
   delete runs on a copy.
2. **Panel state.** `client-words-panel.tsx:19-22` uses React's documented "adjust state when a prop changes" pattern.
   It calls setState during render only when `shown !== stored`, and the next render then has `shown === stored`, so
   it does not loop. The box refills when the stored wording changes, and the user's typing is kept otherwise (`text`
   is not touched while `stored` stays the same). It starts from `stored`, where it used to start from `""` and be set
   by an effect, so the end state is the same with one render fewer. Hooks still run in the same order (the early
   `return null` still comes after `useAction`).
3. **Checks I ran at 8a09e2bd.** `npx eslint --pass-on-unpruned-suppressions engine/snapshot.ts
   web/src/pages/client-words-panel.tsx`: exit 0, no findings. Without the flag, eslint exits 2 only because the
   suppressions file has entries for files outside a two-file run. That is not a finding, and the full gate run by the
   builder passed. `npx tsx tests/runtime/check_case_engine.ts`: 86/86 passed. No browser tests; port 4400 not used.
4. **Migrations.** No migration file changed between 75aedc83a6 and 8a09e2bdfa.

Earlier open items: none was Important. N3 (Nit) stays as recorded in round 2 and is outside this diff.

Verdict: Approve 8a09e2bdfa9e27ca5a229626237a3b9502c5befe
Reviewer: Approve 8a09e2bdfa9e27ca5a229626237a3b9502c5befe

## Round 4 (diff-only, 615dd4d6)
Scope: `git diff 34671158 615dd4d6d6` only (3 files, +15/-2: `api/src/demo.ts`, `api/src/library-client-words-seed.ts`,
`tests/check_s6_p149.ts`). Cause: CI `parts (19)` failed at C3.6 P-149 (one door for new library items) on the seed's
`answerList.create`. The tech lead chose option A on the PR (Lead 7, comment 7645501544). This fixes the root cause in
the way the Lead decided: an exception for the one file, tied to the citation. It is not a looser scan.

Rounds: this is the 4th round. REVIEW.md §6 asks for a `Lead allows round 3:` line beyond round 2. Lead 7's comment
says "Push, get a diff-only review", which allows this round in substance, but it is not that exact line. If
`review-rounds.py` counts it, the Lead (or a `Fresh reviewer:` line) has to clear it. That is a process point, not a
finding against the code.

0 Important, 1 Nit, 0 Pre-existing.

**Condition 1 (one ALLOW line, that file only, the exact comment): met.** `tests/check_s6_p149.ts:398-399` has one
entry with `file: "library-client-words-seed.ts"`. Its comment matches the Lead's text word for word. The scan compares
the file name exactly (`a.file === h.file`, `:408`), so there is no folder or pattern. Planted case: the same cited
line in `other-seed.ts` is still caught (`:422`).

**Condition 2 (only SOURCE_BACKED with a citation, plus a check): met.**
- `CITED_LIST` (`:393`) needs `answerList.create({ data: {` followed on the same line by both
  `sourceBasis: "SOURCE_BACKED"` and `sourceNote: source\b`.
- I checked it by hand. It accepts the one real create (`library-client-words-seed.ts:47`). It rejects a create with no
  `sourceNote`, one with `ILLUSTRATIVE`, one with `sourceNote: sourceless`, and any `createMany`.
- A create split over several lines would fail on its first line, so it too would be caught.
- The planted fail cases (`:420-422`) each expect 1 hit and are not exempted, so they fail if the regex or the file
  match is loosened.
- The seed-file check (`:418-419`) needs at least one create line and every one to match `CITED_LIST`.
- The guard `if (!source.trim()) throw` (`seed.ts:36`) refuses an empty or blank citation. `source` is
  `seed.source ?? COUNTRY_LIST_SOURCE`, so an empty string passed in reaches the guard.

**Condition 3 (`loadSix` comment): met.** `api/src/demo.ts:333-334` names the exception, IMM 5257 (09-2023), P-170 and
P-149.

**Migrations:** no migration file changed between 34671158 and 615dd4d6. I did not rerun the database test (the
builder reports 95 PASS / 0 FAIL on an isolated copy). The parts this diff changes are a static source scan, and I
checked those directly. Port 4400 was not used.

**N4 (Nit): the citation guard runs after the wording writes; class "check after a partial write".**
`api/src/library-client-words-seed.ts:36` throws only after the client-wording loop (`:25-32`) has already updated rows
(not in a transaction). So a blank citation leaves the drafted wording saved and no lists written. Latent: today's only
caller passes the constant citation. Fix: move the guard to the top of `seedReleaseContent` (after `:19`).

Earlier open items: none was Important. N3 (Nit) stays as recorded in round 2.

Verdict: Approve 615dd4d6d6c747aa3f6d1d1ae83690e4086ac68d
Reviewer: Approve 615dd4d6d6c747aa3f6d1d1ae83690e4086ac68d

## Round 5 (diff-only, d34cd6d8)
Scope: `git diff 615dd4d6 d34cd6d8` only (3 files: this review.md with round 4, `api/src/library-client-words-seed.ts`,
`tests/fixtures/bk16/other-combinations-main.json`). Cause of the fixture change: CI `parts (4)` failed because the
BK-16 frozen capture of main 92507436d no longer matched the four other combinations' releases. PL-16c changes those
releases on purpose.

Rounds: this is the 5th round. The authority for it is Lead 7's "Push, get a diff-only review" (comment 7645501544).
The comments on #6513 still contain no line in the exact `Lead allows round 3:` form (REVIEW.md §6), so this is
recorded for the Lead.

1 Important, 0 Nit, 0 Pre-existing.

**N4: fixed (root cause).** The citation guard now runs before any write: `library-client-words-seed.ts:22`, straight
after the defaults on `:19` and before the wording loop.

**Fixture diff: only what was claimed.** It changes 8 lines (4 × `release_fingerprint`, 4 × `snapshot_sha256`) and adds
`recaptured_pl16c`. `about`, `captured_from`, the placements, sections, forms and `status_may_differ` are all
untouched. The readable placement, section and form lines are still compared, and BK-16 passes 30/0 (builder). So the
re-capture hides no change to those lines.

**Proof logic: sound.** `bk/strip.mts` takes each latest release and deletes only `country_lists`,
`client_words_from_release` and `placements[].client_question`. It then checks that the result equals the 92507436d
values for both hashes: `releaseSha` over the whole snapshot (with the fixture's own `status_may_differ`) and
`snapshotHash`. An exact match proves that those three are the only differences from main. It also checks
`storedMatchesHash`. Two limits on what I could check:
- The script reads the fixture from the working tree, so it proves the claim only when run before the hashes were
  replaced. That is the order the builder describes.
- I could not rerun it: no isolated copy with the checkpoint is up (the local studio databases have no
  `config_release`), and I did not build one. I rely on the builder's run for the four true/true results.

No migration file changed between 615dd4d6 and d34cd6d8.

**I1-R5 (Important): the fixture note cites a proof that is not in the repository or the PR; class "record claims
evidence that does not exist" (P-557, always committed).**
- `tests/fixtures/bk16/other-combinations-main.json:3` says "Proof kept in the PR". But the PR body and the comments
  on #6513 have no strip script and no results.
- The script exists only at `/tmp/claude-0/s/970708459422/scratchpad/bk/strip.mts`, a session scratchpad that a reboot
  clears.
- The fixture's own `about` says a re-capture must be justified ("say why in that row"). Without the proof, a later
  reader cannot tell this re-capture from one that hides a regression.

Fix (no code change needed): post the script and its per-combination output on #6513 (key, client_question count,
country-list count, strippedSnapshotIsMain, strippedFingerprintIsMain, storedMatchesHash), run before the hashes were
replaced. Or commit the script under `tests/` and point the note at it. If it is posted as a PR comment, the head SHA
does not change. A one-line confirmation then closes this, with nothing more to review in the code.

Earlier open items: N3 (Nit) stays as recorded in round 2. N4 is fixed.

Verdict: Block (open: I1-R5)
Reviewer: Changes d34cd6d883317eb4ab8b464f02e780b7c70e9523

**I1-R5 closed (d8af1710):** PR comment 7645751018 holds the strip script (the same as the scratchpad copy, byte for byte)
and its output from before the hashes were replaced: true/true/true for all 4 combinations, with client_question counts
23/15/7/9 and country lists 3/3/3/2. Its 8 new hashes equal the fixture at d8af1710, and `git diff d34cd6d8 d8af1710` is
review.md only. 0 Important open.

Verdict: Approve d8af17103cd4c632bbe397c45f42c998d36767b6
Reviewer: Approve d8af17103cd4c632bbe397c45f42c998d36767b6
