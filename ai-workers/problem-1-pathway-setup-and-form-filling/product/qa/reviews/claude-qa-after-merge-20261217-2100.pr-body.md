**What and why.** QA-F8, the after-merge qa round of 17 Dec 21:00 IST (P-880), over every merge since the last qa record: 0d4567bdf..3c297eaf2, **102 merges**. **This PR replaces #7379** (the 16 Dec round, in conflict): its reports, R1.93's re-score, the `qa/built/SA7-AUTH-STG1.md` deletion, its clause line and its carried qa check are on this branch; the tech lead closes #7379. Records and qa checks only, no app code. The four `qa/built/` notes re-scored this round (AG17-OFFER, BK-4b, BK-5, C6.12) are deleted. Report: `product/qa/reports/after-merge-20261217-2100.md`; per-PR verdicts: `…/after-merge-20261217-2100-prs.md`.

**Verdict.** The merges: **PASS, 55 of 55** non-records merges (36 app, 15 tests, 4 pipeline), each green on ci, pr-suites, gates and pr-rules at its head; 47 records-only merges need no app verdict. qa reran the named merges' checks on isolated copies of 3c297eaf2: **15 of 15 PASS** (#7609, #7525, #7492, #7562, #7570, #7577). Run 2, the checks behind the triage rows and four "built, awaiting qa" items: **27 of 27 PASS**. **One red on main:** nightly walk j_64 (R1.64), reproduced twice by qa; caused by #7457 (QA-847 empties the status line the walk waits for) → **QA-1396 (Bug · Major)**.

**Staging (P-1045).** qa reached staging; signed-in staging walks run through the desk-dispatched staging-walk workflow, not a lane login (answer 1). Signed out, at 1440 and 390 px, twice: the staff addresses ask to sign in and show no firm data; the sign-up form is up; pricing compares plans. **New: QA-1395 (Gap · Major): staging's `/sign-in` is the simulated role picker** (P-1045, PF-123), with `tests/qa/check_qa1395_staging_no_role_picker.cjs`, which fails today. Signed-in evidence comes from GitHub's own `staging-walk` on 3c297eaf2 (run 50087908435): 12 PASS, 4 WARN, 0 FAIL.

**The four asks of the brief**
1. **Triage confirm (P-1076):** `product/qa/triage-built-confirm-2026-12-17.csv`: the triage file plus a `qa_17dec` column, with a verdict and its evidence on every one of the 69 "Already built" rows: **64 Works, 5 Partial, 0 Not built** (Partial: CR-843, CR-937, CR-957, CR-607, CR-1046; what is missing is in each row). The triage file holds 6 duplicate ids (the ADOPT rows).
2. **UX-IA U1-U9** in `qa/BUGS.md` as QA-1380 to QA-1388 (6 Major, 3 Minor), each with steps, screen and a pointer to `screens/UX-IA/faults.md` (#7546).
3. **R1.98 → Partial** in `qa/CAPABILITIES.md`, quoting `qa/lmia-verify-2026-12-16.md`: "Built 0 · Partly built 2 · Missing 21 · Unverified 0", rechecked on 3c297eaf2.
4. **UI-SHELL-POLISH F1, F2, F3, F4, F6, F8, F9** as qa checks pending the founder's look-OK (P-1052) and the merges: QA-1389 to QA-1394, and F6 on its existing row QA-1348.

Also logged, on Lead 8's ruling on #7526: QA-1369, QA-1371 (Critical), QA-1372, QA-1373, QA-1374 (Major) from the 17 Dec staging explore. Their condition (#7471 merged) is met.

**Bugs:** 2 Critical · 15 Major · 5 Minor, 22 new rows (QA-1395, QA-1396 found by qa this round); none closed (fixes for QA-1371 and QA-1374 merged today and pass underneath; they need a signed-in staging walk to close).

**Checks:** `check-docs.sh` passes; `clauses.py check` 0 problems; graph G3 500, up 5 from 495 (2 identified: the CORP-NAV routes, read through useRead, not a Gap; the other 3 not identified, see the report).

**Questions for the tech lead: answered** (Lead 11's answers on #7620 (posted by Founder desk 5, 17 Dec 17:41 UTC)), folded into the records on this branch: (1) no personal staging login; signed-in staging walks run through the desk-dispatched staging-walk workflow; (2) staging is not loaded by the golden script, so QA-1386 and QA-1393 stay Major, film-path unconfirmed; (3) #7521's reset ran (49996592788, 50019340035 passed); (4) Release 1 reads 109/110 while R1.98 is Partial; (5) CR-1046 open until #6999, CR-957/607 Partial. Lanes: QA-1396 → J64-DONE-ATTACHED, QA-1395 → STAGING-NO-PICKER.

**Cost:** US$0 (live AI off). **Risk:** low: records and one read-only staging check. **Revert:** revert this PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnf1MwF6Qm1wpDL6km
