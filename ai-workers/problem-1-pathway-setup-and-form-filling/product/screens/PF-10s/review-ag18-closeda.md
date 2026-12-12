# PF-10s review, round 1: the Programs step (AG18-CLOSEDa, R1.35) — PR #6425

1 Important, 2 Nit, 0 Pre-existing

Reviewer: fresh context that did not build it. Commit reviewed: `7e90c4beef1b6e3b5def05a69a5e353bd57c32d2` (diff against
`origin/main`). Read: root `REVIEW.md`, `rules/review-judgement-rules.md`, `concept-addendum-ag18-closeda.md` (§3 BR-1..BR-7,
§8, the tech lead's Answers), `challenge-addendum-ag18-closeda.md`, the PR body. Not a risky PR under REVIEW.md §5 (no
schema or migration, no money, no CI; the new route uses the existing key `agent/prospect:edit`, no permission map changed).
Journey score (the one for this check): **8.5 / 10**, `journey-test-reviewer-2026-12-11-ag18-closeda.md` in this folder.

## What I ran (isolated copies on :4761 only, stopped in the same command by a trap)
* `tests/check_ag18_closeda_program_map.ts` → 30 passed, 0 failed.
* `tools/isolated.sh rvca 4761 start --ttl 60 IMPORT_CHECK_TARGET=1 PLATFORM_IDENTITY=local` + `tests/check_ag18_closeda_browser.ts 4761 xr_studio_rvca` → 24/24.
* Mutation (restored at once, tree clean): the BR-4 program check in `engine.ts` `programMap` switched off → DW3 fail and DW7 fail go red (2 failed). The rule's test bites.
* My own journeys (Playwright, scratch script, not committed): long program name, 400/1024/1440 px, Back from Preview,
  stale map, reload on Preview, program column unmapped, case officer by API, two "Add a service" at once, a bidi
  control character in a service name, 60 names (pages of 50).
* `node product/tools/graph.mjs --check` → exit 0 (no route or page of this row without a test).

## Findings

**I1 (Important) — a file whose program name is longer than 200 characters can never be previewed.** Bug class: limit
mismatch between layers (unreachable state). `ports/import-target.ts:95` caps each name in `ProgramGroup` at 200
characters, but the CSV reader accepts cells up to 2,000 (`api/src/platform/import/csv.ts:9`), `programNames`
(`api/src/platform/import/programs.ts:24`) lists the full cell, and the page sends every group's names
(`web/src/modules/platform/import/contract.ts:157`). Reproduced on :4761 with a 290-character program cell: the Programs
step lists the group, Preview answers 422 and the page shows "One field needs a change: programs.groups.0.names.0: This
is too long: at most 200 characters. Nothing was saved." Choosing "Not a case" does not help (the name is still sent);
the only way on is to unmap the program column, which drops every row's case. This breaks the concept's "long names
(one line, full on hover)" state and "error on Preview (the group named)" (§4), and shows an internal path to the Owner
(rule 99). Fix: make the name limit the CSV cell limit (`max(MAX_CELL)`, or one shared constant) so any name the file can
hold can be mapped, and add a pass/fail case with a 201+ character name to `check_ag18_closeda_program_map.ts` (and a
UI line that a refused group is named in words, not by path).

**N1 (Nit) — at 400 px "Import as" and "Confirm" sit off-screen inside the table's sideways scroll.** Bug class: narrow
layout. `import-flow.tsx:298` (`min-w-56`) keeps the select wide; the page itself does not scroll sideways (400 = 400)
and the region is keyboard-scrollable, so it is usable, but the two controls the step exists for are hidden at first
sight. Fix: let the select shrink below `sm` (as ColumnsStep does with `max-sm:`).

**N2 (Nit) — with the program column unmapped the steps still read "3. Programs" though the step is skipped.**
`import-flow.tsx:467` passes `programs={hasPrograms}`; Columns goes straight to Preview, which shows as "4. Preview".
The note "No column is mapped to the program: every row will be imported without a case." explains it, so it is wording
only. Fix: pass `programs={!!programColumn}` (or mark the step "skipped").

## What held (evidence)
* BR-1/BR-2: "Fed Skilled Worker", "FSW", "fsw " → one group; a short name spelling two names stays apart; Exact and
  Near chips with the §5 tooltips (DW1, browser BR-1/BR-2).
* BR-3: an Exact suggestion is pre-selected, never pre-confirmed; an unconfirmed group's rows read BUILD-13's line,
  counted on Preview ("2 rows: No program or service: not imported as a case …"); nothing is written on a suggestion
  (DW2; `picksOf` honours `confirmed`).
* BR-4: another firm's service and a program not startable → one 404 wording (DW3, DW7, mutation above).
* BR-5/BR-6: the client row still imports; "Add a service" absent without the key, 403 on the route; two concurrent
  adds of one name → 201 and 422 (advisory lock holds); a bidi control character → 422; one audit line.
* BR-7 and challenge M2: the map is in `canonical()` and in the saved mapping; changing only the map → new code and the
  old code refused (DW9); Back from Preview, uncheck a group → Import waits with "The programs changed. Preview again
  before importing."; a reload drops the unsaved edit and Import runs the map the server previewed (correct).
* People is unchanged: three steps, no note (`check_ag18_closeda_browser.ts` last fail; `check_pf10s` per the PR body).
* Scaffolding (P-33) named: `IMPORT_CHECK_TARGET=1` refused in production, removed by AG18-CASE.

## D1–D20 (one line each)
D1 Requirement fit: BR-1..BR-7 met except the long-name state (I1). · D2 Data integrity: duplicates under race refused,
map bound to the hash. · D3 Reuse: one `ImportPrograms` port, one service writer. · D4 Rule integrity: N/A (no form
rules). · D5 Stability: reload and Back hold; I1 is a dead end. · D6 Governance: audit lines for service and check
matter. · D7 AI trust: N/A (no AI; string rules). · D8 Orientation: steps and heading. · D9 Flow: one next action per
step; N2. · D10 Language: plain except I1's path words. · D11 Feedback: footer count, stale reason. · D12 Visual: team
components, chips. · D13 Accessibility: keyboard-only path and axe 0 serious at 1024/1440 (builder's check, rerun); N1.
· D14 Team look: same wizard pattern as Columns. · D15 Speed: Preview answers in about 70 ms on the sample. · D16
Testability: each DW line has a pass and a fail; the BR-4 test bites. · D17, D20: simulated only. · D18 Provenance:
Exact/Near marked with their reason. · D19 Closure: ends at AG18-CASE (named, scaffolding until then).

BIC-01–BIC-20 (`EXPERIENCE.md` §6): N/A, this is the firm's set-up import, not a case-side screen.

## Questions (left-out work, P-582)
* A Services list, rename and retire are not built (PR Follow-ups names it; the Lead adds the row).
* A service deactivated or a release retired between Preview and Import still runs with the previewed map (the hash
  binds it); AG18-CASE's real target should re-check at write time. Not a finding here (the check target writes no matter).

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); `check_pf10a/b/t` and
`check_pf10s_import_browser.ts` were not rerun by me (the PR body reports them green).

**Verdict: Changes** — fix I1 (with its failing test first), then round 2 is diff only.

Reviewer: Changes 7e90c4beef1b6e3b5def05a69a5e353bd57c32d2
