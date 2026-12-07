Title: docs: D4/E3 follow-up to #5682 — the gate wording the reviewer blocked, fixed (P-337, P-385, P-734, P-822, P-823, step 5)

**Why.** #5682 (D4/E3) opened ready as a records-only PR (P-915) and Mergify merged it at 47dcb7fd8 at 07:26 UTC, before its review finished and while the P-936 push hold kept the fix local. A fresh reviewer had blocked exactly that commit: its E3 rewrites misstated the gate. This PR carries the fix, which two fresh reviewers approved (on 117d5696 and the follow-up 7df4fd91, before this rebase onto main). The merge without an Approve is itself the gap the review named (finding M3): Mergify checks no Approve, so a records-only PR opened ready can merge unreviewed.

**What.** Records only; no path changed; no records or `history/` edited.
* RULES.md: P-823: money and migration paths (`tools/lead-read-paths.txt`, read-first lines) need "Lead read the diff: <head>" before ready-opener makes the draft ready; public routes are read after (it said all three merge on Approve + green and are read after). P-385 and P-337: the reviewer's Approve is checked by ready-opener for drafts only; `.mergify.yml` checks no Approve (they credited Mergify). P-822 and P-823 get back the dropped "owed, OS-3" note. P-734: its guard is live, `focus-check.py` via `lane-preflight.sh --hook`; only its test went with the switch (it said the check was gone).
* WAY-OF-WORKING step 5 adds the draft and ready-opener step: the opener App opens a draft (app code, tools) or a ready PR (records, qa paths; P-915) from the `claude/**` branch's `qa/reviews/<branch, "/" as "-">.pr-body.md`; the ready opener (P-917) marks a draft ready on the Approve naming the full head, never for gate files, and after the Lead's read for read-first paths. The WIP sentence no longer has the builder mark a draft ready.
* `rules/tech-lead.md`: all 15 E3 rows as they stood on RULES.md before 7 Dec, word for word (six had no full row in `rules/` after #5682).

**For the Lead.** The skills' label wording, P-600's "before the label" (quoted by a gate file), `tools/check-docs.sh` KNOWN_STALE (13 IDs, 10 fixed) and its P-734 comment, and `tools/lead-read-paths.txt`'s header (still describes queue-gate's read-after) are gate or tooling files: left for a founder-merged PR. Records-only PRs merging without an Approve is a gate question for the Lead and the founder.

**Checks (local, on this head):** `check-docs.sh` "docs OK"; `records-keep-facts.py --base origin/main --head HEAD` exit 0. US$0.

Done when: the six rows and step 5 state the gate as `tools/ready-opener.sh`, `tools/qa-pr-opener.sh` and `.mergify.yml` run it; check-docs passes; a fresh reviewer approves this head.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKow73wwHD5BzYfpT1Bc
