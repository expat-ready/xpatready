**Handover (qa capability R1.3, cloud qa, 6 Dec 16:3x IST, account switch at 17:00):**

* **Done:**
  * R1.3 is still Partial on main de676f74, which holds #5314. Both clauses are `not`.
  * The 6 suites passed twice on fresh copies: 110, 21, 27, 26, 160 and 34.
  * The two-firm walk scored 30/33 twice, at 1440 and 400 px.
  * New QA-896 (`/cases` persona door: firm B reads firm A's case by URL), QA-897 (case side not walled at the database) and QA-898 (no case-side wall gate).
  * Records: the report, CAPABILITIES, clauses.tsv and BUGS.md, all on this branch.
* **Next step:**
  * The tech lead answers the report's 2 questions: is QA-896 Critical or Major, and who owns CS-W2 `evidence`?
  * Re-score R1.3 once CS-W4 part 1 (#5286) merges. Rerun the 6 suites and `tests/qa/check_qa_r13_two_firm_walk.ts`: its W2 `/cases` step and W4 `runtime_case` step must pass.
* **Head SHA:** the branch head before this note is 1f95343fea (the tested main is de676f74). This commit adds only this file.
* **Not posted as a PR comment:** this session's GitHub token is invalid. Whoever picks this up should paste this text as a comment on #5429.
