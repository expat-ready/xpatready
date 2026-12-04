# FO-15a journey test, reviewer role (4 Dec 2026)

**Scope:** FO-15a is schema only: four tables, a migration, no screen and no route. A person has nothing to walk, so §2 (the visible browser), §3 (Playwright, axe, widths) and the timing budgets do not apply. The journeys below were run at the data level, as §4 and §5 ask, against a scratch database on 127.0.0.1:54329 with every migration applied (never :4400). Head commit: `271a4756ea741537468749a120fc3f514a28efb6`.

## Journeys (data level, as the app's role `xr_data`, firm A's session)
| # | Persona and goal | Expected | Happened |
|---|---|---|---|
| 1 | Consultant runs an assessment for a lead | One row is stored, with the database's time even if a backdated time is sent | Stored. `created_at` is the time of the run, not 2000-01-01. |
| 2 | The consultant's firm writes into another firm | Refused | Refused by the row-level policy |
| 3 | The consultant changes a frozen result | Refused | Permission denied. The trigger is a second barrier (suite DW1). |
| 4 | Someone turns the triggers off (replication role) | Refused | Permission denied to set the parameter |
| 5 | Someone disables the trigger | Refused | "must be owner of table fo_assessment" |
| 6 | Someone moves a fact to another firm | Refused | Refused by the row-level policy (WITH CHECK) |
| 7 | Someone calls the guard function directly | Refused | Permission denied for the function |
| 8 | A consultant overrides their own firm's assessment, with a reason | Stored | Stored (count 1) |

The suite covers the rest: empty or blank reasons, a re-run with no reason, another firm's keys, a duplicate fact, and the rollback with its re-apply. Result: 34 of 34 passed.

## Score out of 10
| Criterion | Score |
|---|---|
| Task completed, next step obvious, plain words, feedback and state, error recovery, accessibility and screen sizes, speed, visual quality, trust and sources | N/A: no surface exists |
| Correct data | Held: all 8 data journeys and 34 suite checks |

**Score: N/A of 10.** There is no screen or route to score. Nothing is blocking at the data level.

## Could not test
* Any user-facing journey: FO-15b (routes) and FO-15s (panel) come later.
* The real demo database (:4400 is off limits).

## Round 2 (`d3dfc418`, diff only)
Score: **N/A of 10**. There is still no surface to walk.

Data journeys rerun as `xr_data` on a fresh scratch database (:54329), 24 attempts, every one as expected:
* the breaker's blank reasons, disclaimers and names are refused;
* reasons with words are stored;
* a backdated fact insert or edit is stamped with the current time;
* a result over 1 MB and a value over 20,000 bytes are refused.

Suites: `check_fo15a_assessment_schema.ts` 44/0, `check_pf10t_targets.ts` 38/0, `check_pf21d_fo_eraser.ts` 57/0. Drift: empty.

## Fresh reviewer (`e29c2680`, whole head)
Score: **N/A of 10**. There is no surface to walk.

Data journeys as `xr_data` on a fresh scratch database (:54329), 34 values against the "has words" class written with escapes:
* every blank form the suite names is refused, as are U+0085, U+FEFF, U+2060-U+2064 and the tag characters;
* accented, CJK, Hangul, Arabic, Devanagari and emoji text is stored;
* 4 rarer invisible characters still count as words (review Nit 1).

Suites on a clean export of the head: FO-15a 45/0, FO-9b 88/0, PF-21d 57/0, PF-10t 38/0, FO-1a 124/0, PF-12 110/0. Drift: empty.

Could not test: any user journey (FO-15b and FO-15s come later), and the demo database (:4400 is off limits).
