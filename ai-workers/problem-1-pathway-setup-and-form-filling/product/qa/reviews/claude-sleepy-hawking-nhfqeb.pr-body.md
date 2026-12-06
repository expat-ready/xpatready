qa: R1.97 staging archive-bucket read — read-only CloudShell commands for the desk; two questions for the tech lead

**Follow-up to #5277 (qa capability R1.5 R1.91 R1.97), Lead 32's ask, 6 Dec: the staging-bucket read joins the founder's CloudShell session today, with the R1.15 rerun.** Records only: `product/qa/reviews/claude-sleepy-hawking-nhfqeb.pr-comments.md`.

* **Comment 1, for the desk:** the read-only CloudShell commands (ca-central-1), each with the output to expect. (1) find the staging archive bucket in stack `xr-staging`; (2) read its lock; (3) list the `audit-chain/` anchors and the index (3b: the anchor job's own log lines if the list is empty); (4) read the newest anchor's retention, head and contents. PASS and FAIL are stated. Nothing writes, deletes or changes a lock; the proof-bucket clean-up stays on 7 Dec.
* **Comment 2, Question for the tech lead (R1.97):** the anchor job gives every file its own retain-until, `ARCHIVE_YEARS` ahead, on staging too. That overrides the bucket's 1-day default, so staging anchors can never be deleted and the bucket can never be emptied. Was that intended? Recommendation: staging and proof use the bucket's own retention.
* **Comment 3, Question for the tech lead (R1.91):** does R1.91-4 (QA-878) need a row? Recommendation: yes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPrXHjs4Eo56F477bg
