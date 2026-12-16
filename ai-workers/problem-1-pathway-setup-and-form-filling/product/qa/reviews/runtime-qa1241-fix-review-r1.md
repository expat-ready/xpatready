# Review r1: PR #7370, QA-1241-FIX (C9.5 adopt a published update: only filings not yet submitted move)

Reviewed commit: 395241faa75491fddb6c5176611c7a525b39e18a (branch `claude/runtime-qa1241-fix`), round 1, full review per root `REVIEW.md`.
Read: `git diff origin/main...395241faa7` (13 files), the PR-body file, the `QA-1241-FIX` row in `BACKLOG.md`, QA-1241 and QA-1242 in `qa/BUGS.md`, decision P-1021 (founder scope decision: on adopting a new release only filings not yet submitted move), `api/src/submission.ts` Record submission (lock and version check), `storedVersion`, the Prisma schema for `pinnedAt` / `recordedAt` / `FilingFormAddition`.
Ran: `npx tsx --tsconfig api/tsconfig.json tests/check_c95_release_update.ts` → **42/42 passed**. No server or browser run (per the brief); the browser check's 65/65 is the builder's result.
Risky PR (REVIEW.md §5)? No: no schema, migration, permission, money or CI change. The contract change is additive.

## Summary

4 Important, 1 Nit, 0 Pre-existing

The core of the fix is right and fixes the root cause, not the symptom. The `recorded` refusal is gone, a submitted filing's release comes from the pin chain (`pinAt`), and Prepare reads the edition per filing. The race reasoning holds (below). Four things still need fixing. (1) The move still writes to a submitted filing's added forms. (2) Prepare still reads the case's newest release for some parts of a submitted filing, so the PR's "nothing Prepare shows of it changes" goes further than the code and tests do. (3) A stray screenshot is committed in the app folder. (4) One "Done when" line of the row (assessment-only refusal unchanged) has no test.

## Findings

1. **Important: the move still writes to a submitted filing** (bug class: write outside the allowed set). `api/src/release-update.ts:213-215`: `over = (c.formAdditions ?? []).filter((a) => !a.removedAt && held.has(a.formKey))` takes every addition of the stage. The `updateMany` at :214 then sets `removedAt` on them, including additions on filings recorded as submitted. Before this PR that could not happen, because any recorded filing refused the move. Now it can. This breaks P-1021 and the PR body's claim at `pr-body.md:12` ("A submitted filing is never written to").
   It also changes what Prepare shows of that filing after the move. `runtime.ts:106` loads only `removedAt: null` additions. `case-prepare.ts:345` builds the held filing's snapshot as `withAdditions(on.snapshot, additionsOf(c.formAdditions))`, so the added form drops out of the submitted filing's Release 7 view. The toast at :215/:227 also tells the officer that "X, added for <submitted person>, is now Release 8's own form".
   The golden case has no added form, so the byte-equal check does not catch this.
   *Fix:* keep only additions whose `filingId` is in the open filings read under the lock (`open` from `refusal`) in `over`, the `updateMany` `where` and `takenOver`. Add a fail check: an added form on a submitted filing that the target release holds keeps `removedAt` null, and Prepare shows that filing the same before and after the move.
   Root cause of this finding: the move's second write was not scoped to the open filings.

2. **Important: Prepare still reads the case's release for parts of a submitted filing, and the claim goes further than the test** (bug class: partial derivation / claim not proved). `pr-body.md:12` says the submitted filing's "forms, edition, copies, out-of-date marks and review are read on that release, so nothing Prepare shows of it changes when the case moves". Some per-item reads in `api/src/case-prepare.ts` still use the case's newest release `s` / `view` / `curLabel` for a held person:
   * `:453` `sheetOf(i, s, …, view, …)`: the answer sheet of an Online form on a submitted filing. If the new release changes that form's sections, the sheet shows the new release's sections next to the old edition label from `editionOf`.
   * `:458` `addedOn(s, …)`.
   * `:496`: the signed-copy words name `${curLabel}` (the case's new release) where the compare beside them now uses `onOf(subject)`. It should be `onOf(i.subjectId).label`.
   * `:361` / `:572`: the lines, channel and signing (`lines`, `notNeededForms(s, …)`).

   The PR's Notes name the lines, channel and signing as a known limit, but the claim above is not narrowed. The byte-equal check proves the claim only for a release that changes one PDF edition (Release 8 changes only IMM 5476's edition). It would not fail on any of the reads above.
   *Fix:* pass `sOf(i.subjectId)` / `viewOf(i.subjectId)` at :453 and :458 and `onOf(i.subjectId).label` at :496 (three one-line changes, the same pattern as the rest of the diff). Then narrow the claim at `pr-body.md:12` to what is read per pin, and name the rest (`:361` lines and channel, `:572` not-needed) under Questions as left-out work, so the tech lead adds a row.

3. **Important: stray screenshot committed in the app folder** (bug class: out-of-scope artifact). `prototype/studio/fam.png` (120,878 bytes, added in c6fd36bae5) is an ad-hoc 1440 px capture of the family case's Overview. Nothing references it and no ignore rule covers it. It is outside the row's touch list ("nothing else" in the brief), and the PR-body "Files beyond the row's list" does not name it. It also contradicts the PR body's own "Screenshots stay on the lane's copy … git-ignored". It shows only the fictional Sample family, so this is not a privacy breach.
   *Fix:* `git rm` `prototype/studio/fam.png`.

4. **Important: one "Done when" line of the row has no test** (bug class: claim not proved). The shaped row's Done when lists "an assessment-only release → still `assessment_only` (unchanged refusals)". The PR's Done when leaves it out without saying so. The diff restructures exactly that path: `api/src/release-update.ts:170-178` now reads the filings first and returns `{ open, why }`. No test in the repository asserts the move's `assessment_only` refusal. The search of `tests/` and `acceptance/` for `assessment_only` alongside `release-update` finds only `check_as2a_cited_gates.ts`, and that file checks the configurator gate, not the move.
   *Fix:* add one fail line, for example in `acceptance/C9.5.test.ts`: a case moved toward an assessment-only release → 409 `assessment_only`, no pin, no audit line. Or name an existing test that proves it. Or record in the PR why it is out.

5. **Nit: the PR's race wording is inaccurate** (bug class: inaccurate claim). `pr-body.md:19` says the move refuses "if they differ from the list the person read". `before.open_ids` comes from the POST's own `compute()` at `api/src/release-update.ts:181`, not from the person's earlier GET list. So :206 guards the gap between that read and the lock. That is enough for correctness (finding-free below), but the words should say so. *Fix:* "if they differ from the open filings read at the start of the move".

## Evidence on the questions asked

**1. Done when → named test that fails without the change**
* Kiran's open filing moves and reads Release 8 / IMM 5476 (11-2025). `check_c95_release_update_browser.ts` checks "QA-1241 pass: the list no longer refuses…", "Move is on…", "Kiran's open filing is on Release 8…". On main these fail: `refused.code === "recorded"`, and `moves` / `stays` are not sent. The mutation result in the PR body (13 of 30 fail) matches.
* Priya, Arjun and Meera byte-equal, on Release 7, IMM 5476 (11-2021): the `shown` / `stored` byte-equal check and the `filedEditions` check. These would fail without the `case-prepare.ts` / `readiness-inputs.ts` change, because `editionOf` would give (11-2025). They prove the edition path only (finding 2).
* Ready to file stops asking Kiran to adopt: two checks, one on the API and one on the screen. Setup proves the line was there before.
* A submitted filing never moves: proved by the byte-equal check. The "crafted request" only proves that `ReleaseMove` strips unknown keys (the body never named filings). That is acceptable as a guard.
* Every filing submitted gives `nothing_open`: the pure BR-7 fail check, C9.5-10 in `acceptance/C9.5.test.ts`, and the browser API and screen checks, with pins and audit counted.
* `fill_running` unchanged: the browser check (stand-in queued copy) and the pure check. `assessment_only`: no test (finding 4).
* Thin case moves as before: `withoutPeople(x, new Set()) === x` (same object), and the existing C9.5 checks are unchanged.

**2. Correctness of the derivation and the move**
* Race between Record submission and the move: holds. Both transactions lock the case row first (`submission.ts:180` `FOR NO KEY UPDATE`, `release-update.ts:195` `FOR UPDATE`). If the move commits first, Record's `storedVersion` includes `~r<revision>` (`case-prepare.ts:1035-1038`), so Record refuses as stale and never records on the old pin after a move. If Record commits first, the move's `open` under the lock differs from `before.open_ids`, which was read before the move's transaction began, so the move answers `stale`. A record that committed before `before` was read has `recordedAt` earlier than `pinnedAt`, and `pinAt` correctly gives the old pin. Equal timestamps cannot both commit (one of the two refusals fires). `pinAt` sorts by revision, not by input order. Its fallback to the oldest pin is only for a record older than every pin, which cannot happen.
* `open_ids` comparison: sound. It is never sent (`view()` deletes it). The id sets match: `compute` → `refusal` reads `filing` where `stage.state = CURRENT`, so the list and the lock read the same filings.
* Open filings and cases never moved: unchanged. In `case-prepare.ts` the record read and the held maps run only when `pins.length > 1`. A filing recorded after the newest move is skipped (`on.id === pin.configReleaseId`). With no held subject, `onOf` returns the case pin with index 0. `pins.slice(1).find` matches the old `pins.find` because pins[0] was already excluded by `rel !== on.id`. `before = pins[1] = prev` in the entered-marks block. `newestCopy` filters to `pin.configReleaseId`, and `editionOf` falls back to `s`. So an open filing or a never-moved case reads exactly as before.
* Still reading the newest release for a held person: finding 2.
* `lastMove`: a filing recorded after the move counts as moved (`pinAt(...).revision >= cur.revision`). Correct.

**3. Authorisation and exposure**
The routes, `@CaseRead()`, `reach(..., "officer")`, `can_move` and `ReleaseMove` are unchanged. The body still takes no filing. The new fields are filing ids, labels, the release label and the filed date, all of which the officer already sees on Prepare. `open_ids` is stripped from GET. The contract is additive (`moves`, `stays`, `moved`, `stayed`, type `ReleaseStay`; nothing removed). The refusal code `recorded` is replaced by `nothing_open`. The web client only shows `refused.reason`, so no client keys on the old code.

**4. House rules**
* Names: the only names in tests and records are the golden Sample family's fictional people. No real people.
* Screen words: plain ("Which filings move", "Stays on Release 7, filed 16 Dec", the `nothing_open` sentence).
* Immigration values: none invented. The accepted-until date 2026-03-12 is the qa report's step-13 value, used on an isolated copy.
* `fam.png`: finding 3.

## Journey test (reviewer role)

Not run, so no journey score in this round. The lead's brief for this review forbids starting servers or isolated copies and running the browser check. The builder's screen walk and its 1440 / 1024 px and axe results are in the PR body but were not re-run here.

## Questions (left-out work, for the tech lead to row)

* The not-moved release reads named in finding 2 (lines and channel at `case-prepare.ts:361`, not-needed at `:572`) and the answers' type check on every person (PR Notes). If they are not fixed here, they need a row.
* `case-prepare.ts:347` marks a person as held for any submitted filing they are on. `groupsOf` in `release-update.ts:65-67` leaves out only people on no open filing. `FilingApplicant` is unique per (filing, subject), so the schema allows a person on two current-stage filings (for example `declared_only` on a submitted principal's filing plus their own open filing). For such a person the panel says they move, while Prepare reads them on the old pin. The planner (`engine/filing-modes.ts:103`) puts each person on one filing, so this is not raised as a finding.
* Readiness lines on a submitted filing (PR Notes: "Adopt update" still shown on a filed filing whose edition date has passed). This is the builder's open question, and the founder decides it.

**Verdict: Changes** (no Approve): fix Important 1-4, then ask for a round-2 review of the diff only.

Reviewer: Changes 395241faa75491fddb6c5176611c7a525b39e18a
