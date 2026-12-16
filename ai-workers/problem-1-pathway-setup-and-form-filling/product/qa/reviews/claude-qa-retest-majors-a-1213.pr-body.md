Title: qa: capability retest Majors A — QA-843, QA-842, QA-867, QA-866, QA-921 closed; QA-817 leftover removed; QA-885 open (needs keyed run)

## What
Retest of seven Major bugs the records lane (#6735) marked fixed on main. Main 010f9a31ec, which is the same app, tests and tools as head fd0a6e0bd7. Each app run was on a fresh isolated copy. Live AI off, US$0.

| Bug | Proving run | Verdict |
|---|---|---|
| QA-843 | `check_fo7r_statement.ts` 46/0, `check_fo7r_statement_send.ts` 43/0, exit 0; again 46/0 and 43/0 with the firm zone set to Los Angeles (firm day ≠ UTC day) | Closed |
| QA-842 | `check_qa814_manual_lead_seed.ts` 7/0 exit 0 | Closed |
| QA-867 | new `tests/qa/check_qa867_legal_links.cjs` 3/0 exit 0; j_100 27/0 | Closed |
| QA-866 | `check_qa866_upload_menu_focus.ts` 6/6 exit 0; j_70 29/0 | Closed |
| QA-921 | j_100 27/0, j_77 77/0, exit 0 | Closed |
| QA-817 | j_64 27/0 twice | Leftover line removed (closed 3 Dec) |
| QA-885 | not run: needs `walks-stripe` with the Stripe test key | Open, not retested: needs staging |

Files: `qa/BUGS.md` (6 lines out, QA-885 verdict added), `qa/BUGS-CLOSED.md` (5 rows), `qa/reports/2026-12-13-capability-retest-majors-a.md`, `tests/qa/check_qa867_legal_links.cjs` + README line. No app code.

## Question for the tech lead
QA-885: the last keyed j_57 on main ([49042630396](https://github.com/expat-ready/xpatready/actions/runs/49042630396), 80f2916683) is 27/0, and nothing on the card path changed since. Please dispatch `walks-stripe` on main's head (or name the run to read); a green j_57 at head closes it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotk1cFBJ2yxiYsB8K6
