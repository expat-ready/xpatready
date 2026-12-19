# Night list
<!-- PIPE-247a (P-973 (a), founder 9 Dec): the Lead copies this file to night/NIGHT-LIST.md each evening, fills it,
writes one brief per row in night/briefs/, runs `python3 -I product/tools/night-list.py check` (exit 0) and pushes it on
its lead/<date> branch. At the founder's last typed turn the desk starts every row (skill desk, "Night go") and
records each session; `night-list.py started` then exits 0 only when no row was missed. Rules: night-list.py's header. -->

Night: 2026-12-18
Written by: Lead 21 at 17:05 IST 18 Dec
Go: at the founder's last typed turn. Start qa rows first (they need no product PR slot), then the fix rows in order
Go given: 

| # | Kind | Target | Brief | Started |
|---|---|---|---|---|
| 1 | fix | /next screens CL-A | briefs/2026-12-18-1.md |  |
| 2 | fix | /next screens CL-C | briefs/2026-12-18-2.md |  |
| 3 | fix | /next screens CL-K | briefs/2026-12-18-3.md |  |
| 4 | fix | /next screens CL-L | briefs/2026-12-18-4.md |  |
| 5 | fix | /next screens CL-AD2 | briefs/2026-12-18-5.md |  |
| 13 | fix | /next runtime PIPE-BATCH-1218 | briefs/2026-12-18-13.md | void: ENFORCER-UPGRADE does it (founder's "Start the batch", 18 Dec 20:0x IST) |
| 15 | fix | /next screens READINESS-STATE | briefs/2026-12-18-15.md |  |
| 16 | fix | /next screens ELIG-OFF-CASE | briefs/2026-12-18-16.md |  |
| 19 | fix | /next screens UI-1b | briefs/2026-12-18-19.md |  |
| 20 | fix | /next screens UI-4b | briefs/2026-12-18-20.md |  |
| 21 | fix | /next screens UI-2 | briefs/2026-12-18-21.md |  |
| 22 | fix | /next screens UI-5 | briefs/2026-12-18-22.md |  |
| 23 | fix | /next screens UI-8b | briefs/2026-12-18-23.md |  |

**Film 1 order (Lead 21):** row 15 first, it can start now and Film 1 needs it. Row 16 once #7679 merges; Film 1 needs it (P-1095 (3)). Row 17 is a standby, NOT to be started while UI-9's lane is alive: `briefs/2026-12-18-17.md`.

**Added 20:1x IST, Film 1 (P-1107, every shell part before filming):** rows 19 and 20 start at the founder's typed turn tonight; row 20 waits for row 19 and prepares meanwhile. Rows 21 (UI-2, then UI-3b), 22 (UI-5) and 23 (UI-8b) need fresh sessions too: the idle UI-1a, UI-6 and UI-8 lanes declined them, because their briefs allow only their own branch. Order: `plan-2026-12-18-night.md`.

**qa rows for the same go.** `night-list.py` has no kind for a qa run that polls no PR, so they are listed here and not in its table: its `started` check does not count them, and the desk records each session by its number. Each brief passes `brief-check.sh --brief`.

6. QA-SWEEP-ROLES: `briefs/2026-12-18-6.md`
7. QA-SWEEP-SAMPLE: `briefs/2026-12-18-7.md`
8. QA-SWEEP-MONEY: `briefs/2026-12-18-8.md`
9. QA-SWEEP-INVESTOR: `briefs/2026-12-18-9.md`
10. GJ-RESCORE-SCREENS part 1: `briefs/2026-12-18-10.md`
11. GJ-RESCORE-SCREENS part 2: `briefs/2026-12-18-11.md`
12. QA-SWEEP-FILMRUN: `briefs/2026-12-18-12.md`
14. PR-TIDY-1218 (merge main into #7756 and #7635, after #7761 merges): `briefs/2026-12-18-14.md`
18. QA-RETEST-FILM1-B (Film 1 needs it; can start now, before rows 6 to 12): `briefs/2026-12-18-18.md`

<!-- One row per session to start. Kind is one of:
  fix           a builder lane; Target is its command, e.g. "/next runtime PIPE-247b"
  qa-poll       a qa lane that polls its PR; Target names the PR, e.g. "PR #6105"; its brief names the same PR and says "poll"
  standby-lead  a standby Lead, "Lead N+1 · standby"; none by default since P-1043 (fresh daily Lead each morning).
                A Started cell that begins with "void" drops its row: the desk starts nothing for it.
Brief: briefs/<night date>-<#>.md, the start text the desk pastes as the session's first message; it passes
`brief-check.sh --brief` (model and effort line, Done when with a stop rule, "Do it yourself").
Started: left empty by the Lead; the desk records "<session id> HH:MM IST" in its night-started file, and the Lead
copies it here in the morning records PR. Go given: the time of the founder's last typed turn, written the same way. -->
