Title: runtime: C7.6, R1.36, R1.116, R1.33, R1.32, C6.12 — MINOR-BATCH-R3: QA-894, QA-891, QA-367, QA-540, QA-620, QA-414, QA-384 fixed

No migration, no shared contract change (no file under `contracts/`, `ports/` or `prisma/`; `api/src/studio.ts` not touched).

**MINOR-BATCH-R3** (runtime lane): the Lead's brief (Lead 7: the runtime Minors QA-798, QA-412, QA-367, QA-302, QA-213, QA-76, QA-1086, QA-1146 as one PR; the founder's ask: more runtime Minors of the same patterns, up to about 30; avoid `api/src/case-stages.ts`, `web/src/runtime/stages.tsx` and every open PR's files). Parked on 14 Dec for Desk 5's test-flake plan (now its own PR, branch `claude/runtime-test-waits`); resumed by Lead 8 via desk 5 as its own PR, same rules.

Item: none (a minor-batch row; `task-spec.py` has no Release 1 row for it)

## What and why
Each row re-read on main 3bc0a01d70 first.

| Bug | On main | This PR |
|---|---|---|
| QA-894 (R1.36) | A lead idle 40 days reads "No activity for 7 open days": `markOf` returns the setting as the count | Fixed: `going-cold.ts` counts the open days that really passed (`openDaysSince`: open weekdays, closed days, the same wall-clock minute), never less than the setting; counted only on the one-record read (never in the 5-minute scan) and stopped at 731 days, shown as "more than 731 open days" (review r1 I1) |
| QA-891 (R1.116) | "The idle minutes are fewer than the absolute minutes." reads as a fact | Fixed: "The idle minutes must be fewer than the absolute minutes (60)." from the server (`platform-settings/service.ts`) and the form (`auto-logout-contract.ts`); two checks that matched the old words updated |
| QA-367 (C7.6) | Ready to file's AI finding line stops at the quote | Fixed: the finding's first reason follows the quote (`readiness-inputs.ts` `whyOf`): the first round's own reason, without its "Round n: SEVERITY ·" label, never a "raised nothing" line (review r1 I2) |
| QA-540 (R1.33) | Fix number on the staff edit route never re-runs the possible-match check | Fixed: `people/edit.ts` runs arrival's `possibleMatch` and flags the person's open, unflagged leads (a flag, never a merge; the audit detail names the match), never for a pair staff marked Kept separate (review r1 I3), and the same from the email-and-phone body (`flagPhoneMatch`, one helper; review r1 question) |
| QA-620 (R1.32) | The owner history says only "Arrived" for a lead a rule placed | Fixed: "Arrived; the round-robin rule gave it to <name>" (default owner rule, booking host, or why left in Unassigned), read from the arrival's audit words (`placed-words.ts`, used by `lead-owner.tsx`) |
| QA-414 (C6.12) | C6.12-22 is a FAIL wherever Spouse is not released, since M3-S1 added the fee entry | Fixed in the pack: held while Spouse or common-law partner is not released on the copy |
| QA-384 (C6.19) | The concept's BR-2 example is a refused country, which the list no longer names | Fixed: the length example (`product/screens/C6.19/concept.md`) |
| QA-420 (C6.13) | Already fixed on main: step 6a waits on the focus move (`focusOn`) | Kept open (review r1 I4): 5 first-try runs in a row now, 14/0 each, but the row also asks to take it off QUARANTINE, in `tools/run-suites.sh:145`, a tech lead file (Question 4); the row says so |

Not in this PR, and why:
* **QA-302, QA-76**: open #6898 closes both as Superseded.
* **QA-412** (`web/src/runtime/submission.tsx` #6906, `forms.tsx` #6938 and #6883), **QA-213** (`api/src/studio.ts` #6885, `engine/validate.ts` #6921), **QA-254** (`web/src/runtime/checklist.tsx` #6883, #6833), **QA-541** (`front-office/retainers/service.ts` #6780), **QA-1086** (`tests/check_csw3_firm_scope.ts`, six open PRs): the fix is in a file an open PR changes.
* **QA-798**: point (2) is already fixed on main (QA-862: a malformed firm id is the one 404 before the query). Point (1), the j_10 allow-list lines, needs a full j_10 run to name the doors still red; one was started and stopped when the plan changed. Next batch.
* **QA-1146**: `check_runtime_r1a.ts` passes on a fresh copy (99/99, exit 0); `check_runtime_r1c.cjs` stops at 19/20, because no field is labelled "What is the main purpose of the visit?" (line 134), so its questionnaire walk needs rewriting. That is a test job of its own (Question 1).

Records: QA-894, QA-891, QA-367, QA-540, QA-620, QA-414 and QA-384 move from `qa/BUGS.md` to `qa/BUGS-CLOSED.md` with their proof, provisional until qa confirms. QA-420 stays in `qa/BUGS.md` with its five runs noted.

**Plan.** 1. Re-read each row on main. 2. Leave those an open PR owns or closes. 3. Fix the rest, each with a line that fails on main. 4. Mutate each fix and see its line fail. 5. Records.

## Done when
Done when: `check_minor_batch_r3.ts` (new) and the changed lines of `check_fo9a_phone_edit.ts`, `check_c75_review_runs_api.ts`, `check_pf115_registry.ts`, `check_pf116_staff_timeout.ts` and `acceptance/C6.12-breadth.test.ts` pass on the branch, each fix's line fails with the fix reverted, and the reviewer approves. Stop after 3 tries (2 used: round 1 on c126bd2ce8 asked for changes, 4 Important, all answered; round 2 approved e5cd3c5d72). After the merge of main (9e0c5e5f82, which touched `qa/BUGS.md`, a file of this PR), a fresh reviewer (REVIEW.md §6, new count) on the whole head asked for changes, 2 Important, both answered below.

Checks on the branch (each on its own fresh isolated copy where it needs one):
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_r3.ts` (new, no server): **20/20, exit 0**
* `tsx studio/tests/check_fo9a_phone_edit.ts` (5 new QA-540 lines, own scratch database): **42/0, exit 0**
* `check_c75_review_runs_api.ts` (new QA-367 line; copy with `STUDIO_MADE_UP_REVIEW_RUNS=1`): **45/0, exit 0** (again on round 1's tightened line, which refuses "Round n" and "· " in the reason)
* `check_pf115_registry.ts`: **26/0, exit 0**; `check_pf116_staff_timeout.ts`: **34/0, exit 0** (QA-891 words)
* `tests/qa/check_qa890_idle_words.ts` (qa's QA-891 check; was 1/3 on main): **3/3, exit 0**
* `check_fo4as_assign_browser.ts` (owner history): **27/0, exit 0**
* `acceptance/C6.12-breadth.test.ts` after `setup_visitor_visa.ts` and `setup_vv_m3.ts` (its header's run): **exit 0, C6.12-22 HELD** (it was a FAIL). `setup_vv_m3.ts` itself reports 2 FAILs on this copy, S2w and S7a ("Cannot PUT /api/library/fees"). This PR does not touch it (Question 2).
* `check_c613_filing_changes_browser.cjs` (QA-420): **14/0, exit 0, five runs in a row**, each on a fresh copy, first try
* `run-suites.sh --changed origin/main..HEAD` chose **888 suites** (24 files; `going-cold.ts` and `platform-settings/service.ts` reach every browser suite). Run twice in this cloud session, it was stopped at the session's 30-minute and then 2-hour limit before printing any result: **not run to the end here**. The PR's `pr-suites` check runs them.
* `node product/tools/graph.mjs --check`: exit 0; `count-any.mjs --against origin/main`: exit 0 (413 = 413)

Mutation (each fix put back as on main, tests kept, then restored):
* `markOf` openDays → `n`; `draftProblems` old words; `whyOf` → `""`; `placedOf` → `""`: `check_minor_batch_r3.ts` **7/20, exit 1** (on round 1's code). Every FIX line of QA-894, QA-891, QA-367 and QA-620 fails (13); the 7 that pass are the fail-side lines, the cap's speed line and the scan's mark, which hold by design.
* `people/edit.ts` flag removed: `check_fo9a_phone_edit.ts` **39/40**, exit 1 (FAIL "QA-540 FIX: …flagged a possible match"). Kept-separate guard removed: **40/41**, only the I3 line fails. The email-and-phone body's call removed: **41/42**, only that line fails.
* `platform-settings/service.ts` old words: `check_pf115_registry.ts` **25/26**, exit 1 (FAIL "a refused value is named in the schema's own words").
* `whyOf` → `""`, on a fresh copy: `check_c75_review_runs_api.ts` **44/45**, exit 1 (FAIL "QA-367 C7.6: an AI finding's line … carries its reason"). `C6.12-breadth` with the old guard `!fsTable`, on a fresh copy after its setup: exit 1, with C6.12-22 a FAIL instead of HELD.

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` (MINOR-BATCH-R3 and each id: none), the open PRs' titles, bodies and files (71 open on 14 Dec; found #6898 closing QA-302 and QA-76, left to it), `qa/BUGS.md` and main's code; none other. Kept clear of open PRs' files, checked again on 14 Dec against all 72 open PRs' file lists on round 1's head: one overlap, `tests/check_pf115_registry.ts` with #6888 (IJ-4). QA-891 changes the words that check asserts, so it cannot be avoided. The hunks are apart (#6888 near line 105, this PR line 233), and `git merge-tree` merges the two cleanly in either order. `duplicates/merge/review.ts` (round 1: `keptBetween` exported) is in no open PR; `qa/BUGS.md` is edited by several qa PRs, and only these 8 rows change.

Docs read: none (no new library API).
On the demo (:4400 after merge): a lead idle for weeks reads its real open-day count under Follow-ups; Security settings › Auto-logout with idle 120 and absolute 60 says "The idle minutes must be fewer than the absolute minutes (60)."; Ready to file's AI finding line ends with why; Fix number on a lead whose new number another person has flags it a possible match; a lead's Owner history says which rule gave it to whom.
Cost: US$0, no model call.

## Fresh review (whole head 9e0c5e5f82, 14 Dec): answers
* **I1 (QA-894 and QA-620 tested only in their helpers):** fixed. `check_fo12b_recipes.ts` gains "QA-894 FIX (R1.36)": the lead's own read (`FrontOfficeRecipes.ofRecord`, the route's service) gives the open days really passed (8 on the test's clock), not the firm's 7: **57/0, exit 0**; with `true` removed from `recipes/service.ts` `markOf(...)`: **56/57, exit 1** (got 7, want 8). `check_fo4as_assign_browser.ts` gains "QA-620 FIX (R1.32)": a web-form arrival the default owner rule gave to the Case Officer, with its arrival audit line in `arrival.ts` placedWords' words, reads "Arrived; the default owner rule gave it to <name>" on the lead's Owner history, never a staff id: **28/0, exit 0**; with `placedOf(...)` removed from `lead-owner.tsx`: **27/28, exit 1**. Neither file is in any other open PR (98 open, 14 Dec).
* **I2 (the merge undid other work's records):** fixed. QA-413, QA-370, QA-371 and QA-372 in `qa/BUGS.md` are main's text again (#6921's notes). `qa/BUGS.md` now differs from main only in this PR's 8 rows (QA-420 noted; QA-540, QA-414, QA-384, QA-367, QA-620, QA-894, QA-891 moved), and `qa/BUGS-CLOSED.md` only by those 7 rows added.
* Nits (left, as round 2's were): Kept separate stops the whole match search (R2-3); `check_minor_batch_r3.ts`'s 40 ms speed line could go red on a slow runner; the record's "more than 731 open days" wording (R2-1).

Re-run on the merged head 9e0c5e5f82 (main 487471527 merged in), each on a fresh copy where it needs one: `check_minor_batch_r3.ts` 20/20; `check_fo9a_phone_edit.ts` 42/0; `check_pf115_registry.ts` 26/0; `check_pf116_staff_timeout.ts` 34/0; `check_qa890_idle_words.ts` 3/3; `check_c75_review_runs_api.ts` 45/0; `check_fo4as_assign_browser.ts` 27/0 (28/0 with the new line); C6.12-breadth exit 0 with C6.12-22 HELD (`setup_vv_m3.ts` the same 2 FAILs, Question 2); `check_c613_filing_changes_browser.cjs` 14/0; `graph.mjs --check` and `count-any.mjs` exit 0. All exit 0.

## Questions
1. QA-1146: rewrite `check_runtime_r1c.cjs`'s questionnaire walk to today's parts (its "main purpose of the visit" label is gone), or retire it with C6.2's evidence moved to a CI pack? I recommend retiring it into a C6.2 pack, as the row allows. r1a is green.
2. `acceptance/lib/setup_vv_m3.ts` fails S2w and S7a (`PUT /api/library/fees` no longer exists) on a fresh copy, outside this PR. I recommend a runtime row to bring the setup up to date; C6.12's own pack still ran to the end.
3. `tests/qa/check_r133_phone_doors_http.ts` (qa's): its staff sign-in now answers 403, so all its lines fail before E3. For qa: QA-540's proof is in `check_fo9a_phone_edit.ts`.
4. QA-420: `check_c613_filing_changes_browser.cjs` passed 5 runs in a row on its first try (the row's bar). May it come off `QUARANTINE` in `tools/run-suites.sh:145` (a tech lead file, so not in this PR)? I recommend yes; then qa closes the row.

## Pre-existing (review r1, not changed here)
* A lead flagged a possible match and then "Add as new" keeps its flag (FO-9a's arrival path, as on main).
* `check_fo9a_phone_edit.ts`'s header run line lacks `--tsconfig studio/api/tsconfig.json`.
* An edit and an arrival at once can each miss the other's number (no shared lock; no worse than main's arrival path).
