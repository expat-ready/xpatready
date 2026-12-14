# SA1B-VALIDITY: journey test, reviewer, 13 Dec 2026 (commit f35ca87ea213e6ddd7abfdbe9884adf8fb01622f)

**Scope.** API only: the row changes no screen (`POST|GET /api/runtime/filings/:id/target-filing-date`, readiness warnings, the submission record). A browser walk is not possible because there is no screen to walk, so the journeys ran as API calls on an isolated copy (`revvalid`, :4434, started with `--ttl 60` and stopped afterwards). No axe, screen-width or keyboard checks apply: no web file changed.

## Journeys (persona, goal, result)
1. Case officer: "set the day we aim to file, and see what will have ended by then." Set +35 days: one audit line, and the document ending in 20 days is flagged as a warning, not a block. Moved to +10 days: no flag. **Held** (check_sa1b_validity.ts, 42/42).
2. Case officer, no target date set: CS-D7 (the expiry flags) reads exactly as before. **Held**; check_csd5_flags 41/41, check_csd5_flags_browser 40/40 and check_csd5c_type_defaults 24/24 also pass on this commit.
3. Author, then a second person: "the police certificate is checked against the filing day, the passport against the end of stay." An uncited proposal gets 400, a value outside the allowed list gets 400, a cited one is approved and the release carries it. The database refuses a published reference day that has no citation. **Held.**
4. Case officer on a work-permit case where the client asks to stay to a date after the passport ends: expected one "Sample:" warning. **Not reachable on a real case**: no release asks `case.requested_stay_end`, and readiness reads only answers that pass the release's checks (`case-prepare.ts:170`), so the requested end of stay is always null. Proved only in the pure function and with a stand-in database. See review finding 2.
5. Recording the submission: the check runs again against the submission day and the record keeps `{ validity }` beside the forms' entries. **Held.**
6. Wrong role: a client gets 403 on GET and POST, another firm's representative gets 404, and an unknown id gets 404. **Held.**

## Break it
* Three POSTs of different dates at the same moment returned 200, 409 and 409. One audit line, and the stored date is the one that won. **Held.**
* A body with an extra key, a date before 2000, and an empty body each got 400. Clearing with `null` works. An upper-case id resolves to the filing. **Held.**
* Submitted filing: the target date is read-only (409). **Held.**
* One person on two filings (an added filing, M3-S2): judged from the code, not run. The per-person key picks one filing's date for both. See review finding 1.

## Score (0 / ½ / 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | (1), (3) and (5) work. (4), the passport against the end of stay, cannot happen on a real case. |
| Next step obvious | ½ | The warning names the action ("ask for one still valid then, or move the date"). Staff have no screen to set the date yet (API only, as the row allows). |
| Plain words | 1 | Fixed, plain wording, and "Nothing is blocked." |
| Feedback and state | 1 | `read_only` is shown, and each refusal says that nothing was changed. |
| Correct data | 1 | One audit line per change. The record keeps the result and the forms' entries are unchanged. |
| Error recovery | 1 | 409 on a race tells the person to read it again. Bad dates are named. |
| Accessibility and screen sizes | ½ | No screen to check (nothing changed). |
| Speed | 1 | Each call returned within the suite's timings. Nothing was slow. |
| Visual quality | ½ | No screen. |
| Trust and sources | 1 | Every stay warning starts "Sample:" while it is uncited. The compliance-trace row IRCC-P3-12 and the ASSUMPTIONS row C13 say why. |

**Score: 8/10. No criterion at 0, so this passes at API level.** The fix that would raise the score most is to make journey 4 reachable (review finding 2).

Not tested: a real screen reader, or an intended user's own walk (D17/D20 stay with the founder).

## Round 2 (reviewer, 13 Dec, head 5e3d92e388, diff only)
* **Task completed: ½ → 1.** Journey 4 now works on a real wp.family case. An end of intended work after the passport's end gives one "Sample:" warning, and an end before it gives none (the builder's 50/50 run).
* Exception: on wp.lmia_inside the check never fires, because the table names the wrong fact (review finding 6).
* **Trust and sources: 1 → ½.** The warning still says "Sample:". However, the compliance-trace and ASSUMPTIONS rows are now only proposed for the PR, and no PR is open for the branch yet.
* **Score: 8/10.** No criterion is at 0, so the API-level pass stands.

## Round 3 (reviewer, 14 Dec, head abc4015a39, diff only)
* **Task completed: stays at 1, and the exception is gone.**
  * On the configured checkpoint, a wp.lmia_inside case with a passport ending at +400 days gets no warning before the end of intended work is answered.
  * An answer of +500 days (asked once per case) gives one "Sample:" stay warning on the principal's filing, and "Nothing is blocked."
  * An answer of +300 days gives none.
  * Probe: `/tmp/claude-0/s/561132135370/scratchpad/r3/probe_lmia.mts` on :4436.
* **Correct data: 1.** People who are only declared on a filing (not accompanying) are no longer checked on the submission record (review nit 7).
* **Trust and sources: ½.** This is unchanged: the compliance-trace and ASSUMPTIONS rows are still only proposals for the PR.
* **Score: 8/10.** No criterion is at 0. The four ½ scores (Next step, Accessibility, Visual quality, Trust and sources) cost 2 points. The score is the same as in round 2, but journey 4 now holds on every combination in the table. The API-level pass stands.

## Round 4 (reviewer, 14 Dec, head 75bbf158f0, diff only)
* The app code changes only by two `// utc-day:` comments and a merge of main that touches none of the row's code paths. `check_sa1b_validity.ts` passes 53/53 on isolated copy :4441.
* Every criterion keeps its round-3 score. "Trust and sources" stays ½: the PR body (`be91686f71`) now carries the C13 and IRCC-P3-12 rows, but the PR is not open yet.
* **Score: 8/10.**

## Round 5 (reviewer, 14 Dec, head 4ea8e784d1, diff only)
* The app code changes only by a merge of main (no hunk in the row's code paths), and the migration folder is renamed to `20261214170000_shared__sa1b_validity` with its SQL unchanged. `check_sa1b_validity.ts` passes 53/53 on isolated copy rv5 (:4443), which applied the migration under its new name.
* Every criterion keeps its round-4 score.
* **Score: 8/10.**

## Round 7 (reviewer, 14 Dec, head 4244e70df9, diff only)
* Only test files change: the CS-W3 PROVEN entry and two firm-wall lines in `check_sa1b_validity.ts`. No app code or screen changes. `check_sa1b_validity.ts` passes 55/55 on isolated copy rv7 (:4447). Another firm's staff get 404 on reading and setting the date, and nothing is written.
* Every criterion keeps its round-5 score.
* **Score: 8/10.**
