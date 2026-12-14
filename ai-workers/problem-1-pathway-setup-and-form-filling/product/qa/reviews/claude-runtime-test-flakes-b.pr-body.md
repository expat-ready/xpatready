Title: runtime: TEST-FLAKES-B — 4 retry-only or not-re-runnable checks wait on state or clean up after themselves (QA-782, QA-797, QA-501, QA-745); 7 already fixed on main

**TEST-FLAKES-B (runtime lane; the Lead's brief, 14 Dec).** One PR for 11 qa rows about checks that passed only on retry or could not run twice on one copy: QA-503, 529, 787, 782, 788, 789, 116, 420, 797, 501, 745. Each one gets a real wait on a condition or a real clean-up, never a retry. **Test files only:** no app code, route, screen or schema.

## Explainer
What changed: four test files. 7 of the 11 rows were already fixed on main (see the table), so this PR changes the other 4.
* `tests/check_s5_slice3_browser.cjs` (QA-782, C11.15): the check waited for the IMM 5257 line with its timeout swallowed (`.catch(() => {})`), then read the line once. If the line rendered a moment before its "Picked by AI · Sample" mark or IRCC's words, the read failed on the first try. Now the check waits for the line that carries both the mark and the words, bounded at 90 s. A timeout fails the step and prints what the line showed.
* `tests/journeys/j_96.ts` (QA-797, R1.96): W7 plants an L1 imbalance past the database's triggers and never removed it, so a second run on the same copy failed all six "ledger balanced after …" checks. The planted row now has its own `created_by` (`seed:J-96-W7-plant`). W7 deletes it when it ends, past the triggers, the same way it went in. A new check proves the ledger reads balanced again. Setup also deletes a planted row that a stopped run left behind.
* `tests/check_fo4sf_source_filter.ts` (QA-501, R1.27): DW3 moved this run's Referral lead to the Case Officer and never gave it back, so the next run's DW2 found the officer owning a Referral source. Now DW3 moves every Referral lead the Case Manager owns, because a restored lead from an earlier run would otherwise make "No leads from Referral here" false. Right after the step it hands each of them back, and a new check proves it. Setup also hands back any test Referral lead that a stopped run left with the officer.
* `tests/check_fo9s_duplicates_browser.ts` (QA-745, R1.29): Lena's phone was always 555-0101, so on a second run the D8 hint named every earlier Lena too. The 55-character Sample name had no run tag either, so D8 M1's "Use this person" found two people. The phone's line number now comes from this run (2000-8999, so it never meets 0109, 0142, 0177 or 0178). The long name carries the run tag and keeps its length.

Why: each failure came from the check, not the product: a read taken before the state it judges, or data one run left for the next. The fix is a wait on that state, or each run cleaning up its own data.
What could break: nothing in the app. If the product really stops showing the mark, the C11.15 step now waits up to 90 s and then fails, as before.

| Row | Class | Where it stands |
|---|---|---|
| QA-503 | read before render | already on main (TEST-FLAKES-17, 6e6cb6ae1c): `check_bk3_links_browser.cjs:134-138` waits for the dialog to detach and for `?open` to drop, then judges |
| QA-529 | read before render | already on main (TEST-FLAKES-17): `check_c83_review_browser.cjs:152`, one auto-waiting read of the tooltip with its words |
| QA-787 | dropped connection | already on main (TEST-FLAKES-17): `check_s5_leadcheck_browser.cjs:22`, `connection: close` on each call |
| QA-788 | read before render | already on main (TEST-FLAKES-17): `check_pf21rs_browser.ts:275-280`, waits for the stale-save words, then for the latest Root cause |
| QA-789 | key before focus | already on main (TEST-FLAKES-17): `check_csd6_reads_browser.ts:162`, waits for focus in the opened menu before the arrow keys |
| QA-116 | read before render | already on main: `check_w115_slice3_browser.cjs:111-121` waits for the line to leave and come back (`reaches`) |
| QA-420 | read before focus | already on main: `check_c613_filing_changes_browser.cjs:52,88-90` waits on `document.activeElement` (`focusOn`, 5 s) |
| QA-782 | read before render | **this PR** |
| QA-797 | not re-runnable | **this PR** |
| QA-501 | not re-runnable | **this PR** |
| QA-745 | not re-runnable | **this PR** |

## Done when; stop after 3 tries
Done when:
* Read before render (QA-782): `check_s5_slice3_browser.cjs` passes on a fresh copy, and with the mark held back 2.5 s after the line (the mutation below) it still passes, where main's copy fails.
* Not re-runnable (QA-797, QA-501, QA-745): `j_96.ts`, `check_fo4sf_source_filter.ts` and `check_fo9s_duplicates_browser.ts` each pass twice in a row on one copy, where main's copy fails the second run.
* The 7 rows fixed on main are named with their lines (table above), so qa can close them.

Mutation: read before render (QA-782): an uncommitted init script holds back the line's "Picked by AI · Sample" text for 2.5 s after it first renders -> main's copy exit 1, 34/35: only "C11.15 pass: the forms AI picked are lines, marked …" FAILs (it reads the line once, 300 ms after settle); this branch's copy exit 0, 35/35 (it waits for the marked line)
Mutation: not re-runnable (QA-797, QA-501, QA-745): the second run on the same copy -> main's copies each passes run 1 and fails run 2: j_96 exit 1, 20/26 ("J-96 ledger balanced after …" names the planted L1 entry, QA-797); fo4sf exit 1, 33/34 (DW2 "another person's source is never named": `["Phone call","Referral","WEBSITE"]`, QA-501); fo9s exit 1 (D8 m1 "2 people on file look like this person.", then D8 M1's strict-mode crash on two long-named people, QA-745); this branch: j_96 27/27 and 27/27; fo4sf 35/35 and 35/35; fo9s 32/32 and 32/32 (each exit 0, one copy each, no restart between runs)

## Checks
* `run-suites.sh --changed origin/main..HEAD`, once, no `--retry`, on head fe99416b0ff8a83c3d1659a04b1cf863b6ae573a: **exit 0**, 24 suites PASS (`check_s5_slice3_browser.cjs` 35/35 among them), 1 already quarantined (`check_screen01_api.ts`, P-205).
* `check_s5_slice3_browser.cjs` on a fresh copy: 35/35, exit 0. With the mutation: main's copy exit 1, the branch exit 0 (above).
* Twice on one copy, no restart: `j_96.ts`, `check_fo4sf_source_filter.ts` and `check_fo9s_duplicates_browser.ts` exit 0 on both runs. Main's copies fail run 2 (above). Round 1 of fo9s found a second leak in the same D8 step (the 55-character name had no run tag; `strict mode violation`, 2 people). Fixed in fe99416b0f, then 32/32 twice.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 here.

## Review
* **Fresh reviewer round 1 on fe99416b0ff8a83c3d1659a04b1cf863b6ae573a: Approve, 0 Important, 2 Nit, 0 Pre-existing** (`qa/reviews/claude-runtime-test-flakes-b.review.md`). It confirmed the 7 rows already fixed on main at the lines in the table. Where a wait's timeout is swallowed there, the next step re-reads the state and fails loudly.
* Nit 1 (left open, listed): the fo9s phone line can, about 1 in 7000 per earlier run on the same copy, repeat an earlier run's line. A setup check that no person in firm A has that number would close it.
* Nit 2 (left open, listed): `j_96.ts` W7 cleanup step calls `ledgerCheck` twice; once would do.
* Both Nits are left so the Approve stays on the head it read. The commits after fe99416b0f are records only: this body and the review report.
* Staged, not posted (P-1018, the brief): `Reviewer: Approve fe99416b0ff8a83c3d1659a04b1cf863b6ae573a`.

## Questions
None. qa can close QA-503, 529, 787, 788, 789, 116 and 420 on main's lines above (the reviewer checked them), and the 4 others once this merges.

Duplicate check: searched open PRs (files of every open PR: none touches these suites or the quarantine list), BACKLOG*.md (no TEST-FLAKES-B row: the Lead's brief is the row), qa/BUGS.md (the 11 rows) and main's code at 3bc0a01d70: found TEST-FLAKES-17 (6e6cb6ae1c, merged) already covering QA-503, 529, 787, 788, 789, and earlier fixes for QA-116 and QA-420; those 7 are only named here, not redone.
Docs read: none (no new library API; Playwright `locator.filter({ hasText })` and `waitFor` are already used in these suites).
Breaker: no (test files only; no screen, money, permission or schema change. j_96 deletes only its own planted Sample row, on a test copy).
Cost: US$0 (no model call; live AI off).
On the demo: nothing changes.
Card unchanged: assertions and test data only; no entry point, table or test file added.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowNqToxpP5mxmAFocB
