# Review r1: GJ10-SCREENS check (branch claude/qa-gj10-screens, head d11fd8b391)

Fresh reviewer agent (did not write the check), 19 Dec 2026. **Verdict: Request changes.**

**What holds (reviewer):** no write by API or SQL in the screens check or its helper (`client()` gives `call`, but the check uses only `sql`; no `fetch`, `call` or `request`); the copy settings `PLATFORM_SAMPLE_SEED=off` and `PROSPECT_WON_POLL_MS=500` are a fair starting point, disclosed in the header and Question 1; UI-9's tabs keep every hook the check uses; the report's counts match the code (49 on a fresh copy, 48 when s0 is skipped).

| # | Item | Fix (this branch) |
|---|---|---|
| M1 | c3's "No" fell back to the first "No" on the page (position) | fallback dropped: only the group named by the question |
| M2 | c9's judge passed with no code asked | the judge needs the emailed code used |
| M3 | `read()` let `select 1; update …` through; page ids unchecked in SQL | `read()` refuses ";" and runs psql in a read-only transaction (`default_transaction_read_only=on`); every id from the page passes `uuid()` |
| m1 | s3 offer read "Visitor visa" anywhere on the page | `[data-offer-card] [data-offer-program]` |
| m2 | client row link and Clients nav by position | the link named by the client's name; the visible nav |
| m3 | the Client link's first line | the first line whose state is Requested, then held by its id |
| m4 | case tab could hit UI-6's hidden copy | `[data-case-tabs-of=<case>]:visible` |
| m5 | Details clicked whatever its state | only `[data-case-details="closed"]` |
| m6 | code regexes not anchored | on the mails' words ("one-time code is", "Your code is") |
| m7 | c3 counted any questionnaire answer | exactly one more current answer than before |
| m8 | no break for c2 | `GJ10_BREAK=portal`: c2 and c3 red |
| m9 | money break red only on a fresh copy | a NOTE says so when payments already exist |
| m10 | report: "Home (3 states)" | "2 states" |
| m11 | a Sample first name in the probes header and the report | "the second signer" |
