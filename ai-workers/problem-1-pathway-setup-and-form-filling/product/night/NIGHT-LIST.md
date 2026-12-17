# Night list
<!-- PIPE-247a (P-973 (a), founder 9 Dec): the Lead copies this file to night/NIGHT-LIST.md each evening, fills it,
writes one brief per row in night/briefs/, runs `python3 -I product/tools/night-list.py check` (exit 0) and pushes it on
its lead/<date> branch. At the founder's last typed turn the desk starts every row (skill desk, "Night go") and
records each session; `night-list.py started` then exits 0 only when no row was missed. Rules: night-list.py's header. -->

Night: 2026-12-17
Written by: Lead 4 at 06:0x IST 17 Dec (day and night 17 Dec; desk ask 05:5x IST: retests of the merged serious fixes first, then bulk Minor waves H and I, the QA-1340-1342 path, FILM-SCENE10-READINESS-ASSERT; at most 5 rows per founder turn)
Go: in two shards, at most 5 rows per founder typed turn: shard 1 rows 1-5 (row 1 first: the retests); shard 2 rows 6-7 only if fewer than two standbys run. STRAY-PICKER-SESSION (QA-1342) is not here: it follows STRAY-SIGNIN-GATE in the same files, on a later list once row 2 merges
Go given: 06:05 IST 17 Dec (the founder's "go", typed to Founder desk 2; shard 1 rows 1-5 requested in the cloud by desk 2)

| # | Kind | Target | Brief | Started |
|---|---|---|---|---|
| 1 | qa-poll | PR #7471 | briefs/2026-12-17-1.md | task_cfcbb5d5 06:05 IST (cloud request by desk 2; session id to follow) |
| 2 | fix | /next runtime STRAY-SIGNIN-GATE | briefs/2026-12-17-2.md | task_0de21ef5 06:05 IST (cloud request by desk 2; session id to follow) |
| 3 | fix | /next screens bulk Minor H | briefs/2026-12-17-3.md | task_d7fadd30 06:05 IST (cloud request by desk 2; session id to follow) |
| 4 | fix | /next screens bulk Minor I | briefs/2026-12-17-4.md | task_6a7ebd6e 06:05 IST (cloud request by desk 2; session id to follow) |
| 5 | fix | /next runtime FILM-SCENE10-READINESS-ASSERT | briefs/2026-12-17-5.md | task_7cd0de08 06:05 IST (cloud request by desk 2; session id to follow) |
| 6 | standby-lead | Lead 5 · standby | briefs/2026-12-17-6.md | void: fresh daily, no standby (P-1043) |
| 7 | standby-lead | Lead 6 · standby | briefs/2026-12-17-7.md | void: fresh daily, no standby (P-1043) |

<!-- One row per session to start. Kind is one of:
  fix           a builder lane; Target is its command, e.g. "/next runtime PIPE-247b"
  qa-poll       a qa lane that polls its PR; Target names the PR, e.g. "PR #6105"; its brief names the same PR and says "poll"
  standby-lead  a standby Lead, "Lead N+1 · standby"; at least two rows of this kind on a night with any row
Brief: briefs/<night date>-<#>.md, the start text the desk pastes as the session's first message; it passes
`brief-check.sh --brief` (model and effort line, Done when with a stop rule, "Do it yourself").
Started: left empty by the Lead; the desk records "<session id> HH:MM IST" in its night-started file, and the Lead
copies it here in the morning records PR. Go given: the time of the founder's last typed turn, written the same way. -->
