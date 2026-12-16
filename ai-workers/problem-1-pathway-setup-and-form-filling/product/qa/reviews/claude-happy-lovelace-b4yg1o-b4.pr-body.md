Title: records: shape S6 batch 4 — P-909b

This PR is records only:
* `product/BACKLOG.md`: one new section, "Ready rows, shaped S6 batch 4", placed after S6 batch 3 and above "After the end-to-end production-grade system". Every other shaper's block is kept as it is;
* this body.

It has no app code and no pipeline or gate file. It costs US$0. The current Lead reads and labels it (P-385); no label from this session.

## What
Lead 96 asked for the next S6 batch (10:1x IST). A check of every "Not shaped" Lab clean-up and AI row in `design/compressed-plan-2026-12-10/moscow.csv` against BACKLOG.md on origin/main found one gap: P-909 part (b). Its parts (a) and (c) were closed in batch 3 (question 2) and in the register update #6284. Part (b) stays open, because none of the four checks is in `tools/flaky-ledger.tsv` and no green run is shown. This batch shapes that part as one row.

| Row | CR | Area | Size | Starts |
|---|---|---|---|---|
| P-909b | CR-801 | qa | S | now (records and test runs); any ledger or quarantine change waits for stage B, Sat 19 Dec (C8) |

Duplicate check: BACKLOG.md, the completion register (CR-801), `git log origin/main --grep P-909` and the open PRs. It found only the DECISIONS row and S6 batch 3.

## Coverage of scope S6 after this batch
* **Should rows:** all 37 in scope (28 Lab clean-up, 9 AI) are now in BACKLOG Ready, listed as founder steps, closed as done, or asked.
* **AI-SWITCH and AI-QUEUE:** both are "Won't now" in moscow.csv, so they are out of scope. So is every AIW-* row ("AI worker", P-989 (3)).
* **No batch 5.** S6 has nothing left to shape.

## Question for the tech lead (carried from batch 3)
* P-902: recommend drop, because P-986 and C8 have overtaken it.

## Checks
* `product/tools/check-docs.sh`: docs OK (exit 0).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJokXXYCK3kjuerJXK6
