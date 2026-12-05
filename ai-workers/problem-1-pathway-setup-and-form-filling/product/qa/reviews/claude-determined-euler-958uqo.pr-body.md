Title: qa: with-me — weekly human sample R1.50 yes 9/10, R1.55 yes 8.5/10 (P-782 (1), P-878)

Records only (qa lane, route 2: pushed for the App to open; no label, not marked ready, P-911).

## What
* `qa/human-sample.md`: the 5 Dec ask written by `human-sample.py check` (R1.50, R1.55) and both answers written by `human-sample.py answer`; the 25 Nov ask (R1.24, R1.109), which existed only on `lead/2026-11-25-lead8-front-door`, copied in so the script would write (it refuses while the copy lacks an ask GitHub has).
* `qa/reports/2026-12-05-with-me-human-sample.md`: scored journey-test walks on an isolated copy (main e892863384, live AI off, US$0; screenshots named in it are not committed, `qa/**/*.png` is gitignored); j_50 21/21 and j_55 36/36, each twice.
* `qa/BUGS.md`: two new instances added to QA-407 (time zones). No new row; no status change (both rows stay Works).

## Verdict
| Row | Aligned | Score | Major | Minor |
|---|---|---|---|---|
| R1.50 In-app notifications; personal notification settings | yes | 9/10 | 0 | 2 |
| R1.55 Withdraw, re-issue, decline, signed offline | yes | 8.5/10 | 0 | 4 |

## Rows sampled vs the desk's prompt
The prompt named R1.60 and R1.61; the script picked R1.50 and R1.55 and only accepts answers for its newest ask. The founder chose R1.50/R1.55 in this with-me session. Two questions for the tech lead are in the report (and in `qa/reviews/claude-determined-euler-958uqo.pr-comments.md`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQt9nQpkqMNFYnseoU
