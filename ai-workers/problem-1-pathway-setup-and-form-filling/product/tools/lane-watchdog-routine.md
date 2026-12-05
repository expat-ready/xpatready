# Lane watchdog — the 30-minute cloud routine (throughput panel change 4, lab lane L2, 30 Nov)

**Replaces:** the Lead's 30-minute check on the Mac as the only clock that notices a lane PR gone quiet (panel: 80% of a
product PR's open time was idle gaps with no push). It keeps working through Lead hand-overs.

**Who creates it:** the tech lead (a standing routine is a standing rule, P-872 lane brief). Claude Code scheduled task
"Lane watchdog", cron every 30 minutes, a fresh session each firing in the `xpatready` environment (this repository
attached), Opus 5.5 medium (P-788). Before saving it, the Lead checks the prompt with
`python3 -I product/tools/routine-check.py` on the routine list (turn cap and run log, LR-104).

**What it does:** `product/tools/lane-watchdog.py --fetch --post` names every open lane PR (branch `claude/...`, not queued)
with no push for 90 min, and posts once per head commit a comment that wakes its lane (subscribed to its PR), starting with
`/rerun failed` when the head has failed ci parts (comment-run.yml re-runs only those). Memory is the PR's own comments.
GitHub budget: about 2 calls a lane PR plus 2 a quiet one, under 200 a run (LR-174: 5,000/h shared).

## The prompt

```
Lane watchdog (throughput change 4; product/tools/lane-watchdog-routine.md). Model: Opus 5.5, effort: medium (P-788). Turn cap 4: at most 4 turns, then stop.
1. In this session's checkout of expat-ready/xpatready: git fetch origin main && git checkout -q origin/main, then
   python3 -I ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lane-watchdog.py --fetch --post
2. Reply with its output lines word for word, then one run log line: "run log: lane-watchdog <UTC yyyy-mm-dd hh:mm>, <n> quiet, <m> woken".
3. Do nothing else: no files, no branch, no PR, no label, no other comment. If the tool prints ACT, put that line in the
   run log too; never retry a failed post by hand.
```
