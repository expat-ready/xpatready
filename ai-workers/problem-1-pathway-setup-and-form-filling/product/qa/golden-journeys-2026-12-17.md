# Golden-journey scorecard, 17 Dec 2026: GJ7 walked (W1-3 QA-GJ7-R198; previous `golden-journeys-2026-12-15.md`)

**qa milestone GJ7** on origin/main **1df4b53f6c**. Cloud qa copy, isolated copy only (never :4400), `PLATFORM_IDENTITY=local`, live AI off, US$0. No app code changed, no DB edit. Report: `reports/2026-12-17-milestone-gj7-r198.md`.

## GJ7 Employer and LMIA: **FAIL** (was "days of waiting, not a fail")

| Journey | Verdict | Evidence | Bugs |
|---|---|---|---|
| GJ7 | **fail** (0 of 4 LMIA steps on screen) | j_98 **12/12** (exit 0) on qa copy gj7r :4476, then the four steps by screens at 1440, 1024, 400 px, twice (6 runs, identical): employer case opens only as the worker's case; **recruitment evidence bundle missing** (first failing step), signed offer missing, worker hand-off missing (screen and API), employer portal page missing. The "days of waiting" cannot be walked: no Recruitment screen shows the advertising clock, and a running copy has no clock control (`RECRUITMENT_CLOCK` is `systemClock`, `features/case-corporate.ts:26`). | QA-1072 (Gap · Major) stays Open; fix row **CS-98s1a** |

**R1.98:** Works kept for its two scored clauses (P-916), re-confirmed by j_98 12/12 on 1df4b53f6c; its LMIA part fails GJ7 (QA-1072).

**Left as before:** GJ10 parts missing (`reports/2026-12-15-gj10-rewalk-qa1265.md`). Others as `golden-journeys-2026-12-15.md`.
