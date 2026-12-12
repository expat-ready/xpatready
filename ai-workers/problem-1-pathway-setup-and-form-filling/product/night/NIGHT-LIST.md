# Night list
<!-- PIPE-247a (P-973 (a), founder 9 Dec): the Lead copies this file to night/NIGHT-LIST.md each evening, fills it,
writes one brief per row in night/briefs/, runs `python3 -I product/tools/night-list.py check` (exit 0) and pushes it on
its lead/<date> branch. At the founder's last typed turn the desk starts every row (skill desk, "Night go") and
records each session; `night-list.py started` then exits 0 only when no row was missed. Rules: night-list.py's header. -->

Night: 2026-12-12
Written by: Lead 4 at 08:10 IST (a 24-hour day list, founder's order through Founder desk 24 ~08:1x IST 12 Dec: "Be autonomous. And plan for ... next 24 hours"; target 20+ merged deliveries by 08:00 IST 13 Dec)
Go: start rows as lanes free, within the 15 cloud lanes in force (P-992); rows 1-4 and 14-15 now; rows 7, 10, 11, 12 only after their "Waits on" in the brief
Go given: 

| # | Kind | Target | Brief | Started |
|---|---|---|---|---|
| 1 | fix | /next runtime QA-1078 | briefs/2026-12-12-1.md | |
| 2 | fix | /next runtime PF-4bp-lim | briefs/2026-12-12-2.md | |
| 3 | fix | /next runtime RETRY-FIX | briefs/2026-12-12-3.md | |
| 4 | fix | /next runtime CP1-PASSWORD | briefs/2026-12-12-4.md | |
| 5 | fix | /next runtime SA1B-KEYDATES | briefs/2026-12-12-5.md | |
| 6 | fix | /next runtime AG9-REQUEST | briefs/2026-12-12-6.md | |
| 7 | fix | /next runtime AG13-DATEDTASK | briefs/2026-12-12-7.md | |
| 8 | fix | /next runtime AG15-VIS | briefs/2026-12-12-8.md | |
| 9 | fix | /next runtime AG12-GUARD | briefs/2026-12-12-9.md | |
| 10 | fix | /next runtime AG18-CASE | briefs/2026-12-12-10.md | |
| 11 | fix | /next screens PL-14 | briefs/2026-12-12-11.md | |
| 12 | fix | /next screens PL-12 | briefs/2026-12-12-12.md | |
| 13 | fix | /next runtime SEC-5 | briefs/2026-12-12-13.md | |
| 14 | standby-lead | Lead 5 · standby | briefs/2026-12-12-14.md | |
| 15 | standby-lead | Lead 6 · standby | briefs/2026-12-12-15.md | |

<!-- One row per session to start. Kind is one of:
  fix           a builder lane; Target is its command, e.g. "/next runtime PIPE-247b"
  qa-poll       a qa lane that polls its PR; Target names the PR, e.g. "PR #6105"; its brief names the same PR and says "poll"
  standby-lead  a standby Lead, "Lead N+1 · standby"; at least two rows of this kind on a night with any row
Brief: briefs/<night date>-<#>.md, the start text the desk pastes as the session's first message; it passes
`brief-check.sh --brief` (model and effort line, Done when with a stop rule, "Do it yourself").
Started: left empty by the Lead; the desk records "<session id> HH:MM IST" in its night-started file, and the Lead
copies it here in the morning records PR. Go given: the time of the founder's last typed turn, written the same way. -->
