Title: qa: capability C7.6 retest QA-1240 (R1.82) — Major closed after #7363

Records only. Tested on main 4cb1d34531 (holds #7363's merge d7be395b32). One fresh isolated copy (qa_r182 :4472) reset with `tools/demo-golden.sh` (PASS), never :4400. Live AI off, US$0.

## Verdict
| Bug | Verdict | Proof |
|---|---|---|
| QA-1240 (Gap · Major, C7.6 · C9.1) an edition past accepted-until shows no CRITICAL line | **Closed** | By screens: author ticks "Record this date on IMM 5476 (11-2021)" on the impact review and accepts ("… recorded as accepted by IRCC until 2026-03-12."), decides 23 fields, submit › sign › approve → Release 8; family case › Ready to file › Kiran: **Must fix** "edition IMM 5476 (11-2021) was accepted by IRCC until 2026-03-12" at 400/1024/1440 px, twice each. API `prepare`: `edition_expired`, `severity critical`. Data: one `form_edition_accepted_until` row 2026-03-12 with IRCC's quote, one `accepted_until` audit line |

Film 1 ready list, line (1): QA-1240 no longer holds a Major open on a filmed screen.

## Changed files
* `product/qa/BUGS.md`: the QA-1240 row removed (that row only).
* `product/qa/BUGS-CLOSED.md`: QA-1240 moved word for word, with its closing note.
* `product/qa/reports/2026-12-16-capability-qa1240.md`: the report (steps, screenshots 01–13 named, API answer, data).

## Question for the tech lead
1. `GET …/prepare` also returns the expired-edition line for the submitted filings (Priya, Arjun); the screen shows only Kiran's. Leave, or a Minor?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoKKTs4s3rHMAoWSbT
