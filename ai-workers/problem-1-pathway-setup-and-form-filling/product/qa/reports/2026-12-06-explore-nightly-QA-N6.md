# qa explore nightly — QA-N6 (6 Dec)

Row QA-N6 (BACKLOG on lead/2026-12-05): make nightly walks batch 1 and 4 green. Main fb0f945a2 (local copies, live AI off, US$0). Nightly 47594909044: batch 1 job 145910523592 (j_10), batch 4 job 145910523607 (j_111, j_119).

## Verdict

**Batch 4: green locally.** j_111 18/18, j_119 26/26 on their own copies.
**Batch 1: not green, and qa cannot make it green.** j_10 is 18/20 after the walk fixes. Both remaining FAIL lines are product faults on 6 routes (QA-882, QA-883, QA-884): they need a runtime fix, not a walk change. W4 is green, and its fail side is now checked on every run.
"Done when" (a walks dispatch on main shows batch 1 and 4 green) is **not met**. A cloud lane cannot dispatch `walks.yml`: the Lead is asked to run `j_111 j_119` (and `j_10` once QA-882..884 are fixed) after this merges.

## (1) j_10

**Split by Lead 38 (ruling (b) on #5339, 6 Dec):** #5339 carries W3 (count 28 reviewed, over-long at 20,001, the me/video NOTE) and W4 (the health table left out, plus the control row). The W2 walk side below waits for the QA-882..884 row and is kept in git history at f65b592ef0 / b84e886768. Until then W2's random keys stand, and so do the nightly's W2 lines.

| Line | Nightly | Now | What changed |
|---|---|---|---|
| W4 nothing stored | FAIL `plat_system_integration:0` | PASS | The table is left out of the counts: R1.119's health job writes one row per service every 5 minutes in the background. |
| W4 fail (new) | — | PASS `["plat_banner:2"]` | After the sweep, a control row is stored in plat_banner and the same count catches it. This shows leaving the health table out has not blinded W4. |
| W3 run-time schemas | FAIL 28 > 19 | PASS ≤ 28 | Reviewed by qa (written beside `RUNTIME_SCHEMAS`). The 3 from QA-863 (d) (leads and prospects custom-field filters; trust requests' known-name check) plus FO-15b's 6 assessment inputs. Those 6 are strict literals with every string bounded; the reader follows the parsed value into the service, so it misses them. That's a reader limit, not a run-time schema. |
| W2 money | FAIL 7 | PASS | `:kind` is `person` on the money party routes. |
| W2 platform | FAIL 69 on 19 routes | FAIL 10 on 4 routes | See the next table. |
| W3 over-long | FAIL | FAIL (product only) | See the next table. |

Walk fixes in W2/W3 (QA-863 a, b, c, f):
* `REAL` now holds real keys for: the firm switch (`escalation`), the platform switch (`platform.data-erasure`), the registry setting (`staff.auto_logout`), the step position (`1`), the money party kind, a well-shaped unknown signing link (the door returns its one 404 for a malformed link before reading the body; a well-shaped link is read first), a Sample banner seeded before the counts, and a catalogue key for PF-120's own templates.
* An object field the answer does not name (a free-form record: saved view `filter`, custom-field `values`) is sent again as a number.
* Over-long text is now 20,001 characters. Message many's body and a follow-up step's body may hold exactly 20,000.
* `PUT /api/front-office/me/video`: the schema reader gave the body's fields to the query too, because one method parses both. When the route refuses such a key in the query while its body declares it, the walk writes a NOTE and does not count it.
* Three by-design `missing` lines in `tests/pf28-allow-list.json`: `{}` is a valid body for system staff resend-invite and cancel-invite (reason optional) and for erasure cancel (note optional), so a random id honestly answers 404. These are like end-sessions and reactivate (Lead 28 on #3487). **Awaiting the tech lead.**

Still red, all product (6 routes):
* **QA-882**: the platform switch's reason guard answers before the body; a platform setting's `value` is checked only after its other fields; maintenance messages are checked only when `on` is true.
* **QA-883**: words. "Invalid input" for maintenance `estimatedEnd`; "Invalid discriminator value…" for tasks/bulk `action`; "reports.<area>.<name>" for reports/export `metric`.
* **QA-884**: PF-120 (merged after the nightly). `/api/system/templates/:key/*` reads the body before the key: a 600-character key answers 422 for the body.

Local run: 18 PASS, 2 FAIL (W2 platform 10 probes on 4 routes; W3 over-long on the same routes plus templates and reports/export). W4 PASS, W4 fail PASS, no 500, no page error.

## (2) j_111: the third invoice row

Reproduced on an isolated copy (copy j111 :4613, about 03:00 UTC): same timeout. The last trace frame shows Money › Invoices, issued 06/12/2026 to 06/12/2026: "No invoices match these filters". Cause: the list filters by the firm's day (America/Toronto, Lead 7; `reads/invoices.ts:137-138`), while the walk typed the UTC day. That is still 5 Dec in Toronto between 00:00 and 05:00 UTC, so it fails on every nightly run near 02:00 UTC.
* **Walk fix:** W4 now types the day the list itself gives for the client's three invoices (`issuedOn`, the firm's day) and prints a NOTE when it differs from the UTC day. Rerun: 18/18, `{"listed":3,"exportedInv":3,"firmDay":"2026-12-05","utcDay":"2026-12-06"}`.
* **Bug logged, QA-881 (Conflict · Minor):** Exports and the statement count the UTC day, Invoices counts the firm's day. The same date gives different sets every night. The Lead decides which day Money uses.

## (3) j_119 W2 (SA-8-26)

The nightly's evidence was cut off. The walk now prints a per-service diff. Full JSON on the reproduction: `{"n":11,"icons":11,"adapters":10,"differ":[]}`. Every row's words and icon match the API. **The failing part:** one row has no Adapter line: `business-numbers`. PF-118 part 2 (`platform/analytics/status-check.ts`, 5 Dec) added that line; its only fact is `lastRun`.
SA-8-26 asks for status, last success, last error, error rate and ping for each rail; it does not ask for an "adapter". So the walk now holds each row to the facts the API gives: an Adapter line exactly where the API names one, and last checked and last success on every row. Only `business-numbers` may lack an adapter, so a new row without one still fails. Rerun: 26/26, `{"n":11,"icons":11,"adapters":10,"noAdapter":["business-numbers"],"factsDiffer":[],"differ":[]}`.

## What I could not test

* A walks dispatch on main: a cloud lane cannot run `walks.yml` (the Lead runs it).
* No headed walk: these are qa's own walks, fixed and replayed headless on their own copies (no video: ffmpeg is not installed here; traces and step shots were kept, not committed).
* Each walk ran once after its fix (j_10 twice), not 3 × 2 widths: the walks fix their own viewports.

## Questions for the tech lead

1. Can qa add the three by-design `missing` lines (staff resend-invite, cancel-invite, erasure cancel)? They follow the end-sessions/reactivate ruling.
2. QA-881: which day should Money use for one date, the firm's (Lead 7) or UTC (FO-7s5)?
3. Should the Business numbers line on Integrations name an adapter, as Jobs does ("pg-boss (in our database)")? If yes, j_119 drops its one exception.
4. Batch 1 stays red until QA-882..884 are fixed (runtime). Hold them as one runtime row, or split them?

## Suggestions

* *Later · Scaffolding:* j_10's schema reader could read the parameter each parse takes. That would remove both the me/video NOTE and the 6 "unread" assessment inputs.
