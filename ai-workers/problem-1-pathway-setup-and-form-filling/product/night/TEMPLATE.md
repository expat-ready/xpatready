# Night list
<!-- PIPE-247a (P-973 (a), founder 9 Dec): the Lead copies this file to night/NIGHT-LIST.md each evening, fills it,
writes one brief per row in night/briefs/, runs `python3 -I product/tools/night-list.py check` (exit 0) and pushes it on
its lead/<date> branch. At the founder's last typed turn the desk starts every row (skill desk, "Night go") and
records each session; `night-list.py started` then exits 0 only when no row was missed. Rules: night-list.py's header. -->

Night: none
Written by: Lead N at HH:MM IST
Go: at the founder's last typed turn
Go given: 

| # | Kind | Target | Brief | Started |
|---|---|---|---|---|

<!-- One row per session to start. Kind is one of:
  fix           a builder lane; Target is its command, e.g. "/next runtime PIPE-247b"
  qa-poll       a qa lane that polls its PR; Target names the PR, e.g. "PR #6105"; its brief names the same PR and says "poll"
  standby-lead  a standby Lead, "Lead N+1 · standby"; none by default since P-1043 (fresh daily Lead each morning).
                A Started cell that begins with "void" drops its row: the desk starts nothing for it.
Brief: briefs/<night date>-<#>.md, the start text the desk pastes as the session's first message; it passes
`brief-check.sh --brief` (model and effort line, Done when with a stop rule, "Do it yourself").
Started: left empty by the Lead; the desk records "<session id> HH:MM IST" in its night-started file, and the Lead
copies it here in the morning records PR. Go given: the time of the founder's last typed turn, written the same way. -->
