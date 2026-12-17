Title: qa: log QA-1364 (Minor) — readiness API returns edition_expired for submitted filings

Records only: one new row in `product/qa/BUGS.md`, on the tech lead's ruling (Lead 3, 17:40 IST) on the question in #7421.

#7421 (the QA-1240 retest) had already merged at 17:30 IST when the ruling came, so this row goes in a new PR on the same branch name, restarted from main b76fe6a13d.

## QA-1364 (Bug · Minor, runtime readiness)
* Steps: after QA-1240's fix walk on a golden copy, `GET /api/runtime/cases/<SAMPLE-VV-FAMILY-1>/prepare` as the Case officer.
* Expected: `edition_expired` only for filings not yet submitted (Kiran).
* Actual: also for Priya's and Arjun's submitted filings ("CRITICAL: … Adopt update to the current edition."). The screen hides them; other readers of /prepare would see a false Must fix.
* Code: `engine/runtime/readiness.ts:231-232` raises the line without looking at the filing's state.

## Hand-over
The qa lane stops here. This PR waits on its checks and the queue; no label.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoKKTs4s3rHMAoWSbT
