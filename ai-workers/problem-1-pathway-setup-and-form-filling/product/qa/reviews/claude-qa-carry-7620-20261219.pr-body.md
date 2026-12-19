qa: carry the 17 Dec round (#7620) onto main: 22 bug rows, four reports, the triage file, the stress check, three capability rows

**What.** Lead 21's ask, 13:32 IST 19 Dec: #7620 (`claude/qa-after-merge-20261217-2100`) is in conflict and its records never merged. This PR starts from origin/main and carries them over. #7620's text is taken as it is. No app code. check-docs exits 0.

**Carried as is:**
* **22 rows in `qa/BUGS.md`:** QA-1369, QA-1371 to QA-1374, QA-1380 to QA-1396. Each number was checked free on main first: no row with it in BUGS.md or BUGS-CLOSED.md, and the other files that name these numbers mean these same rows. Also #7620's change to the QA-1348 row, which main had not touched.
* **Four reports:** `after-merge-20261215-1908.md`, `after-merge-20261216-0808.md`, `after-merge-20261217-2100.md`, `after-merge-20261217-2100-prs.md`.
* **`qa/triage-built-confirm-2026-12-17.csv`.**
* **`tests/qa/check_qa_reset_case_client_stress.ts`**, with its README line (eslint clean). Also #7620's README line for `check_qa1395_staging_no_role_picker.cjs`; that check is already on main from #7638, so this PR does not add the file.

**Rows fixed since 17 Dec, marked on the row and left open for the Lead's word:**
* QA-1389 (Leads in another frame): fixed by #7826 (UI-3b). qa round 14 saw it fixed at 1440, 390 and 375.
* QA-1380 (Money's own frame): fixed by #7826's area path. Seen by qa round 14. Money's menu look between 768 and 1279 px is QA-1541.
* QA-1395: fix merged in #7638 (STAGING-NO-PICKER). Not re-walked on staging.
* QA-1396: fix merged in #7636 (J64-DONE-ATTACHED). Not re-run.
* QA-1390 and QA-1394: the PRs they waited on merged, #7677 (UI-2) and #7631 (UI-1a). qa retest still owed.
* QA-1371: #7525 merged 17 Dec; it still closes on a staging walk.

**CAPABILITIES.md, clauses.tsv, GRAPH.md and the five "built" notes.** Main had not changed any of #7620's lines since its base 3c297eaf2. Main's evidence is the older in each case, so #7620's lines are taken:
* **R1.98: Works → Partial**, "3c297eaf2 17 Dec", Lead 11's ruling on #7620: Release 1 reads 109/110 until R1.98 comes back with the GJ7 rows. **This lowers main's Works count by one.**
* R1.64: Works kept, plus #7620's line that the walk was red (QA-1396). That walk's fix has since merged (#7636).
* R1.93: the 16 Dec evidence (`after-merge-20261216-0808.md`), and its `clauses.tsv` line.
* `GRAPH.md`: #7620's regenerated copy (from 9ae6b576bd). Main's was from 8a0f61a9 and untouched since.
* Deleted, as #7620 does, the five `qa/built/` notes AG17-OFFER, BK-4b, BK-5, C6.12 and SA7-AUTH-STG1. They are unchanged on main since #7620's base, and #7620's triage confirms them as built.

**Left alone:** the rest of main's CAPABILITIES.md, which has moved on in other rows, so only the three rows above were replaced and the file was not taken whole. #7620's own PR body file. Nothing else.

**#7620 is not closed by me.** Lead 21 asks the founder once this merges.

Item: none (qa). Cost: US$0, no model call.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXNtiFRn4ouDLcJ
