# Review: claude/magical-maxwell-gbxstb, commit e3b4ff65 (qa R1.3: Partial, not Works; QA-933 new, QA-897 closed)

A fresh reviewer in its own context. GitHub was read with `gh api` (REST only). Checks ran on isolated copies on :4477. :4400 was not touched.

## Findings
1. **GitHub runs: confirmed.**
   * Run 48072896906 is `walks`, event push, head 9f0d8ae9c6 on main ("Merge pull request #5865"), conclusion success.
   * Job `walk j_3` (147500382871) log says "34 passed, 0 failed". W4 says `runtime_case` count = 0, case_id 39/40, firm_id 189/192, and W5 PASS. These match `gh-walk-j3-48072896906.txt`.
   * Batch 48064575200 is `ci`, "merge queue: merged #5865", conclusion success.
2. **Partial, not Works, is the right call.**
   * Clause 1 asks that every case-side table, once it has a row, refuse a read and a write of the other firm's row at the database.
   * `party` has firm_id, gets a row when a case opens, and has row-level security off (relforcerowsecurity f).
   * check_csw4_walls keeps `NEXT = ["party"]`. check_pf12_walls FIRM_ID_ELSEWHERE lists party as "walled after BACKLOG row CS-W3-r1". That marks a wall still to come, not a ruled exception like audit_event and module_event. The pf12 guard even plants a forced party to prove party must leave the list once walled.
   * A green j_3 does not prove clause 1, because W4 tests only fo_lead, fo_person and runtime_case at the database.
   * Scoring Works on the brief's wording would have hidden a cross-firm read and delete. Flagging that disagreement in the report, as qa did, is correct ("never follow blindly").
3. **New check reproduced.** I ran the exact command on copy rv925 (:4477, AI_LIVE=off): INFO forced = f, then 2 passed, 2 failed (firm A's party read 1, delete 1). Exit 1. The copy was stopped and removed. This matches `check-qa933.txt`.
4. **Check code: correct.**
   * It refuses port 4400 and uses only the copy's own database, `xr_studio_<name>`.
   * Set-up and clean-up run as `xr_studio`, which I confirmed is superuser and has bypassrls. So the check keeps working after party is forced, and it will then pass as it claims.
   * The cross-firm probes run as `xr_app` with `set local` inside a transaction that is rolled back. The two bare rows are deleted at the end.
   * Nit: there is no try/finally. If a probe throws, its rows stay behind, but the isolated copy is torn down anyway. Nit: PORT is used only for the :4400 refusal.
5. **Minor (records accuracy, verdict unchanged): party is not the only unwalled case-side firm table.**
   * QA-933 in BUGS.md and the history file say "`party` is the last case-side table with a firm and no forced wall".
   * `case_client_counter` (a firm's client numbers, keyed by `firm_key`) also has row-level security off. On copy rv925b I confirmed `xr_app` has select and update on it.
   * It gets a row once a case client is numbered. check_pf12_walls counts `firm_key` as a firm column.
   * It sits on FIRM_ID_ELSEWHERE as "case side (CS-W4)", with no ruling that it is an exception for good.
   * The report's census (`rls-probe.txt`) looked only at firm_id and case_id columns, so it missed this table.
   * Suggested: in the next records touch, or the Lead's question 1, name case_client_counter too, and widen the suggested census to `firm_key`. This only strengthens Partial.
6. **Records agree.**
   * CAPABILITIES.md R1.3 reads Partial, 9f0d8ae9 8 Dec, with run 48072896906 and batch 48064575200 linked. The earlier evidence is kept under "Before:".
   * clauses.tsv R1.3: c1 `not`, c2 `confirmed`, both 9f0d8ae9 and 2026-12-08.
   * BUGS.md: QA-897 is gone and QA-933 is Open (runtime owner).
   * `history/qa-bugs-closed-2026-12-08-r13.md` keeps QA-897's row verbatim.
   * The report, the PR body and the PR comments agree with each other.
   * `clauses.py check`: 301 clauses, 0 problems.
7. **Hygiene: confirmed.**
   * No files under sources/, code/ or archive/, and no PDFs.
   * No personal names (firms are "Sample").
   * No model ids. "Opus 5.5 medium" is the house run line used in earlier reports, not an id.
   * The previous review.md was deleted by the commit; its approval stays in git history.

Verdict: Approve

## Round 2 (commit 9da60085)
1. **Minor fixed.** BUGS.md QA-933, the report's clause 1 row and the check's header now name `case_client_counter` (keyed by `firm_key`, unwalled) beside `party`. The "last" claim is narrowed to tables with a `firm_id` column, which is now accurate.
2. **History file unchanged, and still accurate.** It lists only the unforced tables with firm_id or case_id, so it needed no change.
3. **Nit (no change needed).**
   * The report says case_client_counter is "a named exception … not scored here".
   * It sits on the same allow file as party, with no ruling that it is an exception for good.
   * Clause 1's words cover it once it has a row, so the Lead may want it scored with party when that wall lands.
   * The verdict (Partial) is unaffected, and the table is now visible to the Lead.
4. **Clean.** The commit touches only those three files and the review file. No names, no model ids, nothing under sources/, code/ or archive/. `clauses.py check`: 0 problems.

Verdict: Approve
