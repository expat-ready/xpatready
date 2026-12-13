title: records: night briefs 13 Dec read-lines carry 12 Dec (main fast red)

## What and why
Pipeline lane, records-only fix (P-214) for main's red `fast` check (MAIN-RED). The night briefs `night/briefs/2026-12-13-1.md` … `-27.md` were all written on the evening of 12 Dec, but each "Duplicate check:" line said only "Read origin/main <sha> at HH:MM IST." with no date. Because the files are named 13 Dec, the times read as being in the future.
This PR changes "at HH:MM IST." to "at HH:MM IST 12 Dec." on those 27 lines only (27 files, 27 lines changed). `2026-12-13-28.md` already says "13 Dec" and is left alone. No open PR touched `night/briefs/2026-12-13-*` (checked against the open PR list at 07:0x IST 13 Dec on origin/main fd157ca64).

## Done when: NOT MET (this edit alone cannot turn `fast` green)
`bash product/tools/check-night-list.sh` on this branch still prints `night 2026-12-13: 27 rows, 25 problems`, `40 passed, 1 failed`. The reason is in `product/tools/brief-fresh.py` (rule (2), lines 64–72): it takes only `HH:MM` from the Duplicate check line and compares it with today's IST clock (`5 < ahead < 720`). It ignores any date, so "12 Dec" makes no difference. I also ran it with `BRIEF_NOW` set to 18:05 IST 13 Dec: rows 26 and 27 (19:12, 19:19) still fail. So at any time today some row is still refused, unless the tool changes.

Lead 18's addendum (via the desk, 07:3x IST): Done when also needs `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/check-night-list.sh` to exit 0 on the branch, with no change to check-night-list.sh or brief-check.sh. On this branch it **exits 1**. The "ahead of the clock" line comes from `brief-fresh.py`, which `brief-check.sh --brief` calls (`brief-check.sh` line 44). That file is a pipeline tool too, so I left it unchanged. It reads only the HH:MM, so no wording of a date on these 27 lines can make the check pass today. (Writing the times as a later hour would be a false record, so I did not.)

## Question for the tech lead
`brief-fresh.py` is a pipeline file, outside this records-only lane. Pick one:
(a) A pipeline PR (founder merge): rule (2) reads a "DD Mon" right after the time, and a date before today never counts as ahead (only a same-day time, or an undated one, is checked against the clock). With this PR in, that fix turns `fast` green straight away.
(b) The night-list check skips the brief freshness test for a night list once its briefs have started (they were checked when written).
(c) Something else.
This PR is still worth merging under either option: the read-lines now say the right date. Stopped after 2 tries (the edit, then the check run), as the brief says.

Records only: the Lead labels it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTLpxru3fUiGqqhWiY
