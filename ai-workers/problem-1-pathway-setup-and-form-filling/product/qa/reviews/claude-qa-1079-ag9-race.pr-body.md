Title: qa: QA-1079 (Bug · Minor) — check_ag9_reject.ts crashes at RJ6 when the virus scan is slow (the CI retry line on #6570)

Records only: one row added to `product/qa/BUGS.md` and this body. No app code, no tests. US$0.

## What
* **QA-1079** rates the "passed only on retry" line (B122 F5) that CI posted on #6570, from batch #6573, run 48938969320.
* **The fault is in the test, not in the product:**
  * `tests/check_ag9_reject.ts` waits at most 60 s for the re-uploaded file's scan, then goes on without saying so.
  * It saves `scanned_at` through `psql -At`, which prints NULL as an empty string.
  * It writes that back as `scanned_at = ''`, which Postgres refuses as a timestamp.
* **Fix (runtime lane):** restore SQL null when the saved value is empty, and make the wait fail with its own message.
* **Product behaviour:** RJ1-RJ5 passed on the 1st try, and the check passed 17/17 on a qa isolated copy on 12 Dec (main c1c5d42b0).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSFs3Mk7QSH3VL8489
