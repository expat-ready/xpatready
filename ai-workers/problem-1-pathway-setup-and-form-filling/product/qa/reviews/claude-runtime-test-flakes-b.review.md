# Review: `claude/runtime-test-flakes-b` (TEST-FLAKES-B), round 1

Head reviewed: `fe99416b0ff8a83c3d1659a04b1cf863b6ae573a` against `origin/main` 3bc0a01d70 (`git diff origin/main...fe99416b0f`, 4 files, all under
`prototype/studio/tests/`). Rules: root `REVIEW.md` and the 18 judgement rules (`product/rules/review-judgement-rules.md`). Not a risky PR (REVIEW.md
§5): tests only, no money code, schema, migration or CI file changes. The j_96 change writes to a money table, but only on a test copy.

**0 Important, 2 Nit, 0 Pre-existing**

## What was checked

### The 4 fixes in the diff
| Row | Fix | Real wait or clean-up? Fails loudly? | Root cause or symptom |
|---|---|---|---|
| QA-782 (a check that passed only on retry) | `check_s5_slice3_browser.cjs:68-72`: one bounded wait (90 s) for the `IMM 5257` line that has both "Picked by AI · Sample" and IRCC's quoted words. The old code waited for the bare line and swallowed the timeout (`.catch(() => {})`). | Real wait on state. A timeout sets `marked = false`, so the step FAILs and prints what the line showed. | Root cause of the test race. The mark and the quote come from the same line object (`web/src/pages/workspace/forms.tsx:158-160`, `l.origin`, `l.quote`). So a line without them is that object read before the find wrote them, and the end state the step asserts is still required. |
| QA-797 (a check that could not run twice on one copy) | `journeys/j_96.ts:47,57-59,173,182-185`: the planted row is tagged `seed:J-96-W7-plant`. It is deleted when W7 ends and again at setup, and a new step proves the row is gone and the firm's ledger is balanced. | Real clean-up, asserted by its own `ok` line. | Root cause (the leaked row). |
| QA-501 (could not run twice on one copy) | `check_fo4sf_source_filter.ts:45,182-187`: DW3 moves every Referral lead the Case Manager owns (with `returning id`), hands those exact ids back after the step, and asserts that. Setup gives back any fo4sf Referral lead that a stopped run left with the Case Officer. | Real clean-up, asserted (`movedRef.includes(L.tBook)` and 0 not given back). | Root cause. |
| QA-745 (could not run twice on one copy) | `check_fo9s_duplicates_browser.ts:45,65,99,197,200,234,288,299`: Lena's phone ends in a line number of this run's own, and the long name carries the run tag. | A data-isolation fix. No retry and no sleep added. | Root cause (data shared between runs). One residual chance of a collision: Nit 1. |

**Answers to the brief's questions**
* **fo4sf, moving all Referral leads.** This is safe and keeps DW3's meaning. Each suite runs on its own isolated copy (`product/tools/run-suites.sh:39-40,161-165`; the usage line at `check_fo4sf_source_filter.ts:5`), and the seeds hold no Referral lead (`git grep Referral` on `firm-seed.ts` and `seed-sample-firms.ts` finds nothing). So on the copy, "every Referral lead the Case Manager owns" is exactly this run's `tBook` plus earlier runs' `tBook`s, and setup line 45 covers that same set. DW3's fail side still means "the signed-in Case Manager has no Referral lead under Mine". On a fresh copy the set moved is the one main moved. DW2 (`:88`, the Case Officer's sources leave out Referral) now starts clean on run 2, because the hand-back runs right after the step. If a run stops between `:182` and `:185`, the process exits non-zero, and the next run's setup repairs the data. The `id in (...)` list is never empty, because `tBook` is always in it, and `psql` errors throw (`tests/runtime/api.ts:23`, `execFileSync`).
* **j_96 with `session_replication_role = replica`.** Each `sql()` call is a new `psql -Atc` process (`tests/runtime/api.ts:23`), so the setting ends with that one statement and nothing else in j_96 runs with triggers off. The delete is limited to `firm_id = A` and `created_by = 'seed:J-96-W7-plant'`, and only W7's planted insert writes that tag (`:173`). The setting does turn off the insert-only trigger (`money_trust_entry_insert_only`) and the foreign-key checks for that one delete. Nothing references the planted row: W7's write-off and plan both get 409 with nothing written, and the step proves `0:0:0`. So no reference is left dangling. W7 is the last walk (`:186` is `finally`), so no later step reads the planted row. The money triggers and the app code are not touched. A copy that ran main's version keeps that run's old `seed:J-96` planted row, but copies are short-lived (with a TTL) and no isolated copy is reused across versions. No finding.
* **fo9s, phone line and long name.** The line number is 2000 to 8999. It can never meet the other numbers the walks type (0109, 0142, 0177, 0178, and `+1 604 …`), and no seed or test in the repository uses a `555-2xxx` to `555-8xxx` number (`git grep -E "555[-. ]?[2-8][0-9]{3}"` matches only UUIDs). It can meet an earlier run's own line: see Nit 1. The long name is `Maximiliana` + tag + x's, padded so the given name stays 51 characters as before. It still has no spaces and only letters, because the tag maps digits to letters, so FO-9a's rule that a name with a digit only matches exactly does not apply. What D8 M1 proves (a long name without spaces wraps at 375 px) is unchanged. The button `Use this person: ${longGiven} Park` is now unique, because an earlier run's name has the same length and a different tag. Playwright's substring name match can therefore never match two buttons, which is the strict-mode failure behind main's run-2 crash (`main_fo9s.2`).

### The builder's claim: 7 rows already fixed on main (read on `origin/main`)
| Row | Line on main | Verdict |
|---|---|---|
| QA-503 | `check_bk3_links_browser.cjs:136-138` | Holds. Bounded waits for the dialog to detach and for the address to lose `search`. Both results feed the step, so a timeout FAILs it. (The `.catch` at `:130-131` is followed by a step that checks the text, so that timeout is not hidden either.) |
| QA-529 | `check_c83_review_browser.cjs:154-155` | Holds. One auto-waiting read of the tooltip filtered by its words, and the result is the step. |
| QA-787 | `check_s5_leadcheck_browser.cjs:24` | Holds, but it is a transport fix, not a wait: `connection: close` means a socket the server already closed is never reused, which addresses the root cause of the ECONNRESET. There is no retry. |
| QA-788 | `check_pf21rs_browser.ts:276,283-287` | Holds. A bounded wait for the stale-save words and then for the latest Root cause. Both timeouts are swallowed, but `staleSaid === COPY.stale` and `fresh === …` in the step at `:287` fail loudly. |
| QA-789 | `check_csd6_reads_browser.ts:164` | Holds. A bounded wait for focus to be inside the opened menu. A timeout prints a note in the quarantine, and the W3 line at `:171` still judges the outcome (`byKeys`). |
| QA-116 | `check_w115_slice3_browser.cjs:113-121` | Holds. `reaches()` is bounded and its result gates the remove step. After Undo (`:120`) the results are discarded, but the step at `:121` re-checks the counts, so a timeout still FAILs with what the page shows. |
| QA-420 | `check_c613_filing_changes_browser.cjs:52,90` | Holds. A `waitForFunction` on the focused element, bounded at 5 s (past the app's 2 s), whose result is the step. |

None of the 7 has a swallowed timeout that hides the race.

### Evidence read
Logs in `/tmp/claude-0/s/577453034885/scratchpad/runs/`:
* On the branch, each suite passes twice on one copy: fo4sf 35/35, fo9s 32/32, j96 27/27.
* On main, run 2 on the same copy fails: fo4sf DW2 (`["Phone call","Referral","WEBSITE"]`), fo9s D8 m1 ("2 people on file…" followed by a crash), and j96, with 6 L1 lines that name the planted entry.
* `mut_main.out` fails only C11.15 pass.

`mut_branch.out` is byte-identical to `s5.branch`, so on its own it does not show that the 2.5 s hold-back was in place during the branch run. The code reading above covers that case. `full.out` (`run-suites.sh --changed`) shows only the list of 25 suites, with no result yet. I did not re-run anything.

## Findings

1. **Nit** (test data collision). `check_fo9s_duplicates_browser.ts:45`. `LINE = 2000 + (Date.now() % 7000)` can still equal an earlier run's line on the same copy, with a chance of 1 in 7000 per earlier run. That brings back QA-745's D8 m1 failure ("2 people on file…"), and the comment's "never" is true only for the 01xx numbers. Fix: after choosing `LINE`, assert at setup that no person in firm A already has that number, for example `sql(\`select count(*) from fo_person where firm_id = '${A}' and phone_e164 = '+1416555${LINE}'\`) === "0"`, and pick again if one does. A clash then shows as a clear setup line rather than a D8 failure.
2. **Nit** (cleaner form). `journeys/j_96.ts:185`. The cleanup step calls `ledgerCheck(db, A)` twice, once for the pass and once for the detail argument, which runs even when the step passes. Compute it once: `const after7 = await ledgerCheck(db, A)`.

## Questions (work this PR leaves out, P-582)
* QA-503, 529, 787, 788, 789, 116 and 420 still say Open in `product/qa/BUGS.md`, although main already holds the fixes verified above. qa should close them with these line references. This PR does not change records, which is right for a tests-only brief.
* QA-787's fix is a different kind from the brief's ("a real wait or a real clean-up"): it changes how the connection is used. I accept it as the root-cause fix, and the Lead may want to note that kind in the brief's row.

Reviewer: Approve fe99416b0ff8a83c3d1659a04b1cf863b6ae573a
