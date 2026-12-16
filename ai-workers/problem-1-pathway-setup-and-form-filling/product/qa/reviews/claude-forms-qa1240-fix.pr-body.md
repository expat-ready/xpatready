Title: forms: C7.6, C9.1 — accepting a new form edition records the previous edition's accepted-until date (QA-1240)

**Row QA-1240-FIX. Item: R1.82** (Readiness check; also R1.80's demo). No migration, no shared contract changed (`contracts/screen02.ts` is not touched). Live AI off, US$0.

## What and why
qa found (QA-1240, Major) that the new-edition impact review shows IRCC's accepted-until date for the previous edition, with IRCC's quote, but nothing stores it. So a case still on the old edition never shows the CRITICAL line "edition … was accepted by IRCC until …" (C7.6; P-237, P-151 (1)).

Now the author can tick "Record this date on <old edition>" on the review before accepting. The date is never typed or computed by a person: it is IRCC's own sentence, read from the form's saved IRCC page in the official library (P-170). The server reads the page again at accept and refuses (409) if the date differs from what the author saw.

## Plan
1. `api/src/impact.ts` `accept`: takes `previous_accepted_until` (optional, `YYYY-MM-DD`). When sent, it reads `previousAcceptedUntil(form)` again; no quote, a different date, or no previous edition → 409, nothing accepted. Inside the accept transaction: one `formEditionAcceptedUntil` row on the old edition (none if its newest row already holds that date), reason `IRCC: "<quote>" (<url>, saved <day>); recorded by <author> when accepting <new edition>`. After it: one audit line `accepted_until`.
2. `api/src/screen02.ts`: the accept route passes the field through (a string only).
3. `web/src/pages/review-items.tsx`: a tick box inside the accepted-until notice, shown only to an author and only when IRCC's quote was found; unticked by default; the accept body carries the date when ticked.
4. Tests: new `tests/check_qa1240_accepted_until_on_accept.ts` (API) and one added step in `tests/check_c91_impact_browser.cjs`.
5. Row page `api/src/MODULE.forms.rows/QA-1240-FIX.md` (P-712).

## Done when; stop after 3 tries
* `tests/check_qa1240_accepted_until_on_accept.ts` exits 0: pass and fail cases of the row (ticked accept writes one row and one audit line and the family case's Kiran shows the Must fix line; unticked accept writes none; a date that is not IRCC's → 409 and nothing accepted; a form with no such sentence → 409; a Case officer → 403).
* `tests/check_c91_impact_browser.cjs` exits 0 with its added step.
* `tests/check_c76_readiness.ts`, `tests/check_c76_readiness_api.ts`, `tests/check_c91_impact_ai.ts`, `tests/check_pl2_golden.ts` pass unchanged.
* Stop after 3 tries on the same failure, then "Question for the tech lead".

Mutation: drop the row write in `accept` → the Kiran line step fails (result below when run).

## Explainer
What changed: the accept step of the new-edition review can record IRCC's accepted-until date on the edition being replaced.
Why: without the stored date no case shows that its form edition has expired (QA-1240).
What could break: accepting a new edition. The new field is optional; without it the accept step behaves as before.

## Checks and results
(filled in as they run)

Duplicate check: read origin/main 03bec0528f7ab41aafd3502cd82733ec255430ab at 12:07 IST 16 Dec (the brief): the shaped row QA-1240-FIX is the only row on it; no open PR names QA-1240; no branch `claude/*1240*`. Searched again here on origin/main 715a2b85ba: `BACKLOG.md` (rows QA-1240-FIX and QA-1241-FIX only), `qa/BUGS.md` (QA-1240, this); none.
Docs read: none (no new library API)

On the demo: Pathway Configurator › To review › New edition IMM 5476 (11-2025) › Review impact: tick "Record this date on IMM 5476 (11-2021)", then Accept into the shared draft. Then the family case › Ready to file › Kiran shows the Must fix line.
Note (from the row): after this lands, the family case's Kiran shows a Must fix it cannot clear by "Adopt update" until QA-1241-FIX lands.
Cost: US$0.

## Questions
None yet.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJp8UtDjH5X5A4Yxqei
