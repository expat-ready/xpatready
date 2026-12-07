qa: capability R1.60 — Partial (was Works): nothing creates money_payment_settings (QA-918)

**qa capability R1.60, 7 Dec (cloud qa, for Lead 49 via Founder desk 3), records only.** The human sample on 7 Dec said NO to R1.60 (deposit request on signature). A firm set up through the screens has no `money_payment_settings` row, and nothing in `api/src` or `web/src` creates one: the only write is `update` in `client-money/trust/service.ts:116`, and `PUT /trust/answer` refuses PAYMENTS_NOT_SET_UP at :114. So the Owner cannot answer trust Yes and no deposit request is ever prepared. j_60 was green only because it inserts the row in SQL (`tests/journeys/j_60.ts:84`).

## What changed
* `qa/CAPABILITIES.md` R1.60: Works → Partial, with the evidence above.
* `qa/BUGS.md`: new **QA-918** (Gap · Major), owner the L-60 lane (create route + Settings › Getting paid).
* `qa/clauses.tsv` R1.60 c1: confirmed → not (c2 stays confirmed).
* `qa/reports/2026-12-07-capability-R1.60.md`: the short report.

## Next
Once L-60 merges, qa re-walks j_60 from a firm with no settings row (the row made by the screen, not SQL), 23/23 on GitHub's runners.

## Checks
`clauses.py check`: 0 problems. `check-docs.sh`: docs OK. No app code, no tests changed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowtB5bT5Ch7Ds9FdfU
