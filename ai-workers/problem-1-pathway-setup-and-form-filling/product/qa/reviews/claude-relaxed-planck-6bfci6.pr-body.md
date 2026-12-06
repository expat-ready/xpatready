**qa: j_66, the R1.66 journey (virus scan; nothing served while scanning), plus QA-889 (Bug · Major) found on its first walk.** Asked by Lead 32 so that walks on main's head gives R1.66 its GitHub run id (P-339).

`tests/journeys/j_66.ts`, written from qa's 5 Dec local walk (`qa/reports/2026-12-05-capability-R1.66.md`). By screens as the case officer at 1440 px, on the local store's stand-in scanner:
* **W1** a clean PDF chosen on a checklist line (⋯ › Upload a file…, the firm sign-in on the line). While it is checked, the line reads "Checking for viruses…", its preview says so, and its bytes answer 409.
* **W2** after the scan sweep the file is CLEAN: no scan words, the preview draws the PDF, the bytes answer 200.
* **W3** the EICAR test file (built at run time) is QUARANTINED. The line reads "Removed — infected file" in the danger colour, the preview reads "Removed — infected file" with no Try again, the checklist API uses the same words, and the bytes answer 410 "Removed: unsafe file".
* **W4** the next capability's first step (R1.64): the held line still offers Upload a file…, and a clean replacement becomes its current file, "Checking for viruses…" again.
* **W5** the held line at 400 and 1024 px: no sideways scroll, axe clean. **W6** no page error.

**Local result** on main 954cd93aa + j_66, each walk on a fresh isolated copy: 15/16. The one FAIL is a real bug, kept as a failing step (not softened): **QA-889.** While a file is being checked, its preview says "The file could not be opened. It may be damaged… Ask for it again." The gate's 409 title is "Still being checked" (`words.ts:3`), but `document-preview.tsx:44` only shows the checking words for the exact message "Checking for viruses…". Owning lane: screens. j_66 W1 passes once it is fixed.

**R1.66 stays Partial:** QA-889 is open, and the live GuardDuty half waits on the staging deploy. On merge, the push walk runs j_66 on main's head, and qa records that run id on the row. A FAIL step does not fail the walk job on a push.

Records: `qa/BUGS.md` (QA-889) and `qa/CAPABILITIES.md` (R1.66 line). Earlier on this branch, already pushed: QA-876 (#5200's batch, T4 rated a fault) and its check `tests/qa/check_qa876_find_late_frame_focus.ts`. No app code. US$0, live AI off, no model call.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSWfH3iaXu4KQaXz6V
