# PF-10s fresh review: the Programs step (AG18-CLOSEDa, R1.35) — PR #6425

0 Important, 1 Nit, 0 Pre-existing

I am the fresh reviewer the tech lead chose after round 3 (root `REVIEW.md` §6): I had no earlier round on this PR. I
reviewed the whole head `c6f3ff79d21e51fbf58f2c8b24d838d429822346` against main (`git diff $(git merge-base HEAD
origin/main)..HEAD`, 31 files), and paid most attention to the change since `e3ab774a`. This is not a risky PR (§5). It
adds no schema, no migration, no money, no CI or merge rule, and no new permission key: the new route uses the existing
`agent/prospect:edit`. Every file in the diff belongs to the row (rule 12). Journey score for this check: **9.5 / 10**,
in `journey-test-reviewer-2026-12-11-ag18-closeda-fresh.md` in this folder.

## What I ran (Node 24.21.0; `prisma generate` never run, and the shared client is dated 06:10:14 UTC, before my runs)
* `tests/check_ag18_closeda_program_map.ts` → **41 passed, 0 failed** (own scratch database).
* `isolated.sh ag18r4 4771 … IMPORT_CHECK_TARGET=1 PLATFORM_IDENTITY=local` with a trap stop, then
  `tests/check_ag18_closeda_browser.ts 4771 xr_studio_ag18r4` → **26/26 passed**, no page error.
* My own walk on a second copy, `ag18r4w`, port 4772, started and stopped in one command. The script is in the session
  scratchpad and is not committed. It covers the journeys in the report, plus a **live race**: a 1,500-row file mapped
  to the Visitor visa (Sample) program. 1.5 s into the job, `update combination set retired_at = now()` ran on that
  program. The update waited 8 ms for the row in progress. Rows 1-52 were created, with 52 check-only matter lines. Rows
  53-1500 are ERROR `program_gone`. The batch ended PARTIAL, and the whole job took 7.2 s (about 5 ms a row).
* `node product/tools/graph.mjs --check` → exit 0. No gap names an import or services route.

## The change since e3ab774a (review r3 I3, I4, N4): all fixed, at the root cause
* **I3, one configuration read per run.** `import-programs.ts:24-26` (`offeredCheck`) reads `newestReleases()` once, and
  `engine.ts:335` calls it once per `work()`. Each row then runs one indexed `select … for share` in its own `tx`: the
  service row at `:29`, or the program's not-retired `combination` row at `:32`. A key that is not startable, or not
  known, returns false before any query (`:30-31`). The fix holds on three counts:
  * **Speed.** The 1,500-row live job above took about 5 ms a row; round 3 measured about 390 ms a row.
  * **The retirement race is closed.** A retirement waits for the row in progress, and every row after it is gone.
  * **A gone target fails closed.** With no port, `offered` is null, so every picked row is `program_gone`.
* **The `program_gone` path is right.** `engine.ts:346-349` restores `seen` from `before0` and writes one ERROR row,
  and nothing else in the row's transaction is written. A resumed job decides the same way, because an ERROR row does
  not claim its key (`:338`).
* **Deadlock.** The row takes its locks in a fixed order: the advisory lock, then the read, then the shared lock on
  the combination or service row, then the writes to person, audit and import row. A retire or switch-off takes none of
  the import's locks, so it cannot wait on the row in a cycle.
* **The narrower promise is said out loud.** A program that stops being startable for another reason, such as a new
  release missing a form, is seen at the next run (`ports/import-target.ts` `offeredCheck` comment). That is what round 3
  proposed, and the comment no longer over-promises.
* **I4, the lock is proved.** In `check_ag18_closeda_program_map.ts:253-263`, while a row's transaction is open, both
  `update fo_service … active=false` and `update combination … retired_at` hit a 500 ms `lock_timeout`, and both go
  through after the commit. Without `for share` the case fails, as the PR body's mutation says. `:264-267` covers a
  retirement after the read, and a key that was never startable.
* **N4.** `:270-272` asserts PARTIAL with 5 ERROR rows.

## The whole head: what held (concept addendum §3 BR-1 to BR-7, §4, §6b)
* **BR-1, BR-2.** "Visitor visa" and "VISITOR VISA." form one group. "Fed Skilled Worker" and "FSW" form one group, with
  no chip. "Нотариус" stands alone. "Not this group" splits a name off.
* **BR-3, BR-5.** An Exact suggestion is pre-selected but never pre-confirmed. Preview runs with a group left
  unconfirmed, and the count line reads "4 rows: No program or service: not imported as a case (their clients are still
  imported)." All 6 clients are made; matter lines are written only for the 2 confirmed rows.
* **BR-4.** Another firm's service, and a program that is not startable, get one 404 wording (DW3, DW7).
* **BR-6.** The service writer (`services.ts`) checks the key with PF-4's guard and takes the firm from the session. It
  serialises adds with a per-firm advisory lock, compares names in NFC lower case, and writes one audit line.
* **BR-7.** A second file from the same source gets the banner, and its groups come back confirmed.
* **Hash.** The program map is in `canonical()`, so Import with a stale code is refused (DW9).
* **Scaffolding (P-33, capability or scaffolding).** `IMPORT_CHECK_TARGET` is refused in production. It is named as
  scaffolding, and AG18-CASE removes it. The demo on :4400 is unchanged.
* **Roles.** The Case officer and the second representative get 403 on `GET /programs`.
* **Double click on Import.** It writes each row once (6 RUN rows).

## Findings

**N5 (Nit): the "error on Preview (the group named)" state names no group when a mapped program or service goes away
between loading the step and Preview.** Bug class: error without its subject. `engine.ts:135-136` answers
`404 "No such program or service in your firm."` and the step shows that line (`import-flow.tsx` ProgramsStep `err`).
The person is not told which of the groups to choose again; concept §4 lists "error on Preview (the group named)". This
is a rare race, and the page recovers on a fresh load of the step, so it does not block. *Fix:* name the group's first
name in the 404 detail (as `PROGRAM_MAP_REFUSED` does at `:139`), or mark the group `gone` on the step.

Not raised again (known, and listed as follow-ups in the PR body): reload on Programs lands on Columns and drops the
unsaved choices (round-1 break report, Minor 8). An in-file duplicate is imported when its earlier row is gone, and the
step indicator follows unsaved columns (round-3 break report, Minors 3 and 4). Full case folding, and names over 1,000
characters counted as UTF-16 units (round 2: N2, N3).

## D1-D20 (one line each; D17 and D20 simulated only)
D1 Requirement fit 5: each BR has a pass and a fail test · D2 Data integrity 5: live race, double click, 404s ·
D3 Reuse 4: the port reuses `newestReleases` · D4 Rule integrity 5 · D5 Stability and recovery 4: reload on Programs
drops choices (known) · D6 Governance 5: audit lines · D7 AI trust N/A: no AI · D8 Orientation 5: four steps, breadcrumb ·
D9 Flow 5 · D10 Language 4: N5 · D11 Feedback 5: footer count, stale reason · D12 Visual 5 · D13 Accessibility 5:
keyboard, axe 0, 400 px with no sideways scroll · D14 Team look 5 · D15 Speed 5: step 0.8 s, job about 5 ms a row ·
D16 Testability 5: mutations stated · D17 4 (simulated) · D18 Provenance 4: Exact and Near chips · D19 N/A: AG18-CASE ·
D20 4 (simulated).

**BIC scorecard (EXPERIENCE §6):** N/A. This is a platform import step, not a case-side screen, and the concept does not
opt in.

## Questions (left-out work, P-582)
None new. The follow-ups in the PR body cover what is left out.

## Could not check
A real configuration of about 100 programs; a real screen reader; an intended user's unaided walk (D17, D20).

**Verdict: Approve**: no open Important. N5 is optional.

Fresh reviewer: Approve c6f3ff79d21e51fbf58f2c8b24d838d429822346
