# For the Lead: steps this qa lane may not do (P-911, lane REST: POST only)

PR #6426 (qa: after-merge 11 Dec, main bace39be1): ready, no new finding. Report: `qa/reports/after-merge-20261211-0508.md`.

1. Retitle #6426 to "qa: after-merge 11 Dec — ready, no new finding (main bace39be1)", mark it ready and label it `review: approved` (records only). The PATCH was refused: "Rule P-911 (lane REST): only `gh api -X POST <path> ...` is allowed for a write (no --method, PUT, PATCH, DELETE)."
2. #6368 (qa after-merge 10 Dec, e4de18e57) is stale: its records are on main (21da7b82, 600f78e6). Close it as superseded. It is not this lane's PR, and closing it needs PATCH, which P-911 refuses.
3. #6427 (Lead-asked lane, same merge) owns the R1.3 verdict, QA-1075 and QA-622. If #6427 alone is enough, close #6426 instead of step 1.
