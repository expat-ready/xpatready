# qa capability R1.60 re-walk — 7 Dec 2026 (cloud qa, Opus 5.5 medium; for Lead 50)

Main 735c64b6d (main's head; #5693, L-60, merged 15:04 IST). Live AI off, no model call, US$0. Fresh isolated copies, each started and stopped in its own command.

## Verdict
**R1.60 Works (was Partial).** QA-918 closed. R1.56, R1.57 and R1.59 stay Works: re-scored from a firm with no settings row (local, below).

## R1.60 on GitHub's runners (P-339)
Walks run [47791392768](https://github.com/expat-ready/xpatready/actions/runs/47791392768), job 146534388478, artifact `walk-j_60-735c64b6d614b5c8f162fcc69e82a5b3609eea2c`: **j_60 23 PASS, 0 FAIL** on 735c64b6d.
* L-60 rewrote j_60's setup: no SQL insert of `money_payment_settings`. The first check asserts both firms start with **0 rows**. Then firm A's Owner opens Money › Getting paid, sees "Set up payments", saves, and answers the trust question Yes, all by screen. Firm B's Owner sets up on L-60's route (`POST /front-office/money/payment-settings {setUp:true}`, 200 created) and stays Unanswered.
* Clause c1 (a signed retainer with a deposit row and trust Yes prepares one request, Ask me first, no invoice): W1, W1b, W1c PASS. **confirmed.**
* Clause c2 (the same signature again makes none): W2 PASS, plus W11's "Yes again prepares no second request". **confirmed.**
* Next capability's first step (gate A): W12 records the client's e-Transfer against the sent request (R1.58), PASS.
* Stand-ins that remain (said in the walk, not hidden): the firm's tax registration and trust details are still written by SQL. Getting paid's Tax and Payment details sections have no write route yet (concept gap G1). Neither is in R1.60's clauses. See the question below.

## Dependent rows, from a fresh firm (Lead 50's question 2)
`studio/tests/qa/qa918_fresh_firm_variants.mjs` writes `tests/qa/qa918_j_<n>.ts` from each journey. Each variant replaces the journey's SQL insert of the settings row with L-60's route, called as each firm's Owner, and adds a check that both firms start with 0 rows and each set-up answers 200 created. Run from prototype/: `node studio/tests/qa/qa918_fresh_firm_variants.mjs`, then each variant as its journey's header says. Results, twice each on fresh copies:
| Row | Variant | Run 1 | Run 2 | Note |
|---|---|---|---|---|
| R1.56 invoices | qa918_j_56 | 18/18 | 18/18 | |
| R1.57 card | qa918_j_57 (`J57_RAIL=fake`) | 28/30 | 28/30 | The 2 FAILs (W1, W4) need Stripe test mode ("part missing: test-mode proof"). The unchanged j_57 on the same fake rail here: 27/29, the same 2. |
| R1.59 arithmetic | qa918_j_59 | 16/16 | 16/16 | |
No GitHub run for these: their rows keep their earlier run ids, with this local note added. A cloud lane cannot dispatch walks.yml.

## Underneath
* The row L-60 creates is the database's default row (`createMany` with firm and actor). That is the same content the journeys' SQL insert made, apart from `updated_by`. One `payment_settings.created` audit line is written on the first set-up only (L-60's suite `check_l60_payment_settings.ts`, CI on #5693).
* Suites: not rerun here. #5693's ci on its merge is the record (P-85).

## Could not test
Stripe test mode (R1.57 W1, W4), with no key here. Headed walk: the recorded walk's video and trace (artifact above) stand in for it.

## Questions for the Lead
1. Tax registration, operating details and trust details still have no write route (concept gap G1), so the walks set them by SQL. A real fresh firm cannot register for tax or enter its trust details, so it cannot **send** a deposit request (W5, W8 depend on it). Should that be a backlog row (and a QA Gap)? Recommendation: yes, a Gap row against R1.58 and R1.56, logged on your word.
2. Should j_56, j_57 and j_59 drop their SQL insert the way j_60 did? Recommendation: yes, by the owning lane; the qa variants show it passes.

## Suggestions
* *Needed for the proof · Capability:* the G1 write routes (question 1).
* *Later · Scaffolding:* fold the variant change into the journeys and delete `qa918_fresh_firm_variants.mjs`.
