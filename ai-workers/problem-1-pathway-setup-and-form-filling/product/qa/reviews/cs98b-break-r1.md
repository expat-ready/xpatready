# Break report: CS-98b part 1, round 1 (open and set up an LMIA file, API only)

Head `ed843c64e94a7855618d0325fb8105ab7467b9f6`, branch `claude/runtime-cs98b`. Breaker, 13 Dec 2026.
Run on a fresh isolated copy `br_cs98b` (:4697, `xr_studio_br_cs98b`). The PR's own check passed there first: `check_cs98b_lmia_setup.ts` 36/36.
The attacks reused that check's in-process app and fixtures (Sample corporate pathway, firms `sample-firm` = A and `sample-solo` = B, a Read-only staff member of A). They ran from three scratch scripts outside the repo. Direct SQL ran as `xr_app` (no RLS bypass), and as `xr_staff_bypass` for the trigger.
No screen, so the screen items in the brief (upload, keyboard, 1024 px, zoom, reload) do not apply.

**Verdict: Changes.** 0 Blocker, 3 Major, 10 Minor.

## Majors

**M1. Every PATCH of the job resets the wage currency to CAD, and an empty PATCH writes.**
- Cause: `contracts/case-corporate.ts:327` gives `wageCurrency` a `.default("CAD")`. `:353` wraps each field in `.optional()`, and Zod 4.6.7 still applies a default inside an optional. So every parsed PATCH body carries `wageCurrency: "CAD"`, and the "Change at least one field" refine (`:354`) can never fail.
- Sent: the file's `wage_currency` set to `USD`, then `PATCH /api/runtime/cases/:id/corporate/job` with `{}`. In a second case, a file opened with `wageCurrency: "USD"` got `PATCH {"duties":"Sample: changed"}`.
- Got: 200 both times. `wage_currency` is now `CAD`, and an audit line says "Job details changed (wageCurrency)". The wage is now compared against a CAD threshold, so the band, the cap and the refusal checks change without anyone asking.
- Should: `{}` → 400 "Change at least one field", nothing written. A PATCH that does not name `wageCurrency` leaves it as it is. Fix: no default on the PATCH schema, plus a fail test.

**M2. Warnings can be waived or acknowledged on a closed file.**
- Cause: `setup.ts:325-337` (`pass`) never calls `this.open(f, …)`. Every other write route does (`:274`, `:297`, `:310`, `:344`, `:358`).
- Sent: a file closed (`status = CLOSED`, `CLOSED_BY_STAFF`), then `POST …/warnings/REFUSAL_TO_PROCESS/waive {"reason":"Sample: closed waive"}` and `POST …/warnings/WORKFORCE_FIGURES_MISSING/acknowledge {}`.
- Got: 200 and 200. Two `corp_warning_pass` rows and two audit lines were written on the closed file. On the same file, PATCH, position add or remove and the step override all answered 409 `CLOSED`.
- Should: 409 `CLOSED` with nothing written, as on the other writes. The same gap lets passes through after submission: acknowledge on a submitted file → 200. The brief does not say whether passes stay open after submission. Ask the Lead.

**M3. The province is free text, so a key that does not match switches off the stream proposal and every CRITICAL check.**
- Cause: `contracts/case-corporate.ts:303` accepts any 2–10 character text. Region codes (`:304`) are not checked either, though the comment at `:299` says they come "from the release's region list". The release carries `reference_lists` `REGION` rows (`samples/lmia-rules.json:113-…`, `ON`, `BC` …). `checks.ts:37` and `:94` then match `r.region === province` exactly.
- Sent: a location whose province is the fixture's code in capitals (the same mismatch as "on" or "Ontario" against `ON`). Then the proposal, and an open with `hourlyWageMinor: 100`, `workforce {total:10, lowWage:9}` and a recorded prevailing wage of 50.
- Got: the proposal returns `stream: null` ("No wage threshold is known…"). The open returns 201 with no reason asked and `{"warnings":[]}`: no low-wage cap and no refusal-to-process check, because both only apply when a band is known (`checks.ts:89`).
- Should: the province, and the region codes too, must be a code on the release's REGION list (400 on the field otherwise). Then a typo or a full name cannot silently empty the warnings.

## Minors
| # | What was sent | What came back | Should | Where |
|---|---|---|---|---|
| m1 | open with `hoursPerWeek: 0.004` (and `0.0001`) | **500** Internal server error (numeric(5,2) rounds to 0 and `corp_job_facts` refuses it). `40.126` is stored as 40.13 without a word | 400 on the field: at most 2 decimals, > 0 after rounding | contracts:328 |
| m2 | `POST …/positions` on a file at 500 positions | 201, `positions_requested` = 501 | the open's cap of 500 applies to add too (409 or 400) | setup.ts:294-305 |
| m3 | open with `expectedStart: "9999-12-31"` | 201 | a sane upper bound, as the lower one (1900) | contracts:287-288 |
| m4 | open with `streamReason` when the chosen stream matches the proposal, or when there is no proposal | 201; the reason is silently dropped (`stream_reason` null) | either keep it or refuse the field; never drop input silently | setup.ts:214, 231 |
| m5 | low-wage proposal, staff choose any combination, including a low-wage one | a reason is always demanded, and the audit says "stream chosen against the proposal" (`p.combinations` is `[]` for low_wage) | a low-wage proposal matched to a low-wage combination needs no reason; this is a data gap, so say so in the PR | checks.ts:57; setup.ts:214-215 |
| m6 | add location "1 Sample Street, Unit 2" in province SQ when it exists in SP; "---" then "..." | both answered with the "This employer already has this location. Use it?" offer | the match includes the province; text that is only punctuation is refused (it normalises to "") | setup.ts:109, 168; contracts:302 |
| m7 | the same `idempotencyKey` again with `positionsRequested: 7` | 201 `created:false`, the earlier 2-position file, and no sign that the body differed | 409/422 when a reused key comes with a different body (this is createCase's own behaviour, so it is listed here only) | runtime.ts createCase |
| m8 | two sessions PATCH the same job at once (different fields, same `duties`) | 200 and 200; the field sets merge, and `duties` goes to whichever runs last, with no stale-write check | the brief asks for nothing, so listed only: a version or `If-Match` when screens arrive | setup.ts:270-291 |
| m9 | stream proposal timing | 131 ms average with 21 released combinations: one `groupOfCombination` CTE plus one release read per released combination in the workspace (N+1). At 400 combinations this grows linearly past the 200 ms budget (STANDARDS §9 "no request per row"). Each open runs it again | one query that joins to the PATHWAY node, or filtering by client type first | setup.ts:179-194, 213 |
| m10 | PATCH `hourlyWageMinor: 2000` on a high-wage file (threshold 3000) | 200; `stream` and `stream_proposed` stay `high_wage`, and nothing says the wage now falls in the other band (the cap checks do switch to the low-wage band) | at least an INFO warning pointing to Change stream (part 2) | setup.ts:270-291 |

## What held
- **Cross-firm.** The PR's 14-route sweep passed. Firm B on firm A's file: GET 404, and waiving A's warning code 404. Firm B's location id in A's open or PATCH → 400 "Choose one of this employer's work locations." (the same answer as a made-up id, so nothing leaks). The same idempotency key used by firm B gives B its own file. Malformed client or case ids, including `abc'--`, → 404.
- **Roles.** Read only → 403 on open, proposal, add location, acknowledge, waive, PUT override and DELETE override. Read only → 200 on the locations list and the summary. No token → 401. A person client on the corporate routes → 409 `CLIENT_KIND_MISMATCH`.
- **Bodies.** Wage as a string, negative, 1e15 or a fraction; positions 0 or 501; an extra key (`firmId`, `stream`, `positionsRequested`, `passedBy`); bodies that are `null`, `[]`, a string or a number; a zero-width character; duties of 4001 characters; 30 Feb; 1899; workforce with low-wage above total or a fraction: all → 400, each naming its field. 4000 characters of Arabic duties and a Chinese label and address → 201.
- **Reasons.** On a CRITICAL waive, a reason of spaces, of 4 characters, or a number → 400 `REASON_REQUIRED`; 301 characters → 400. Acknowledging a CRITICAL → 409 `WAIVE_NEEDED`. Waiving a MAJOR → 409 `ACKNOWLEDGE_NEEDED`. An unknown code → 404.
- **Positions.** Removing the last position → 409 `LAST_POSITION`. Three deletes at once on a 3-position file → 200, 200, 409, ending at 1 row with count 1. Ten adds at once → 11 rows, 11 distinct sequences, `positions_requested` 11. A position id from another case of the same firm → 404.
- **Concurrency.** Five waives at once → one 200, four 404, one row. Five adds of the same new address → one created, four offers. Two opens with the same idempotency key → one case. Three step overrides at once were serialised by the row lock.
- **Closed file.** PATCH, adding or removing a position, and the override → 409 `CLOSED`. After submission, the PR's own fail test passed.
- **Override.** `SET_UP` or `SUBMITTED` → 400. Backwards → 409 `NOT_FORWARD`. DELETE when nothing is placed → 409 `NOT_PLACED`.
- **SQL on `corp_warning_pass`, as `xr_app`.**
  - Reads: firm B's session sees 0 of A's rows, and a session with no firm sees 0.
  - Inserts: firm B inserting with A's `firm_id` is refused by `platform_firm_first`. With B's or the default `firm_id`, the composite foreign key to `corp_job` refuses it.
  - Firm changes: changing `firm_id` is refused by the firm trigger, and as `xr_staff_bypass` by `corp_firm_fixed` ("a row's firm never changes").
  - CHECK constraints: a CRITICAL with a null or blank reason, an UPDATE setting the reason to null, level `WARN`, and a blank code are all refused. A duplicate pass breaks the unique key. Firm B's DELETE removes 0 rows.
  - On `corp_job`: low-wage above total, low-wage without a total, and `placed_step` without who and when are refused.
- **Migration**, on a scratch database migrated by `prisma migrate deploy` and dropped afterwards. Applied a second time, it fails at its first statement inside one transaction, so nothing is half-applied. `rollback.sql` removes the table, the 8 columns, the constraint and the `_prisma_migrations` row. Deploying again restores RLS (enabled and forced), the policy and both triggers. Running `rollback.sql` twice is harmless.

Not tried: the CS-K3 own-cases-only scope (every seeded role holds `view.all`; `case-access.ts:9`), and opening on an unreleased corporate combination (one combination per program; the fixture could not build one).
