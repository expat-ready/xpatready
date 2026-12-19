Title: qa: explore a full film run, run 2 (QA-SWEEP-FILMRUN, R1.80) — 12/12 scenes again; video not saved on the cloud machine

Records and qa paths only. Cloud qa lane, brief night/briefs/2026-12-18-12.md (Lead 21). Live AI off, US$0. Tested on main 05a5c7bc13ea. Follows https://github.com/expat-ready/xpatready/pull/7790, which has run 1. Lead 21 asked for this follow-up after #7790 merged.

## What
* `qa/reports/2026-12-18-qa-sweep-filmrun-1218.md`:
  * Run 2 on a fresh copy: **12/12 scenes PASS, the same as run 1** (no flaky scene).
  * The gap between scene shots, for both runs.
  * The commands table filled in, including `check-docs.sh` exit 0.
  * The push refusal that held run 2 back while #7790 was queued, quoted word for word.
* `qa/discovery-rounds.tsv`: the round's line, 12/12 Film 1 scenes. Placed after main's QA-SWEEP-ROLES line; the conflict with it was settled by keeping both lines.

## Counts
0 new bugs (0 Blocker · 0 Major · 0 Minor). The number block QA-1900 to QA-1909 was kept clear and is unused. Both runs exit 1 only because the video was not saved: the cloud image has Playwright's ffmpeg-1011, and the pinned Playwright needs 1013 (proof in the report).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSu3g5hfrZziKtUv5j
