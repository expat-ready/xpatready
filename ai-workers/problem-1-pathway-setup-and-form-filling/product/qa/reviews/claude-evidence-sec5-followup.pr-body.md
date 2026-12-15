Title: records: SEC-5 follow-up — the 14 Dec staging reset, and SEC-3's wait on IJ-4, IJ-5 and STAGING-RESET-STREAMS

No migration; no shared contract changed (records only: one data-room page).

## Explainer
What changed: section 5 of `product/design/data-room-2026-12/security-and-scale-brief.md` gets two lines. First: on 14 Dec the founder deployed the grants and the reset ran twice; the dry run passed (run 49291479733), the real run loaded no stream because staging refuses the simulated people the stream loader signs in as (run 49305975887). Second: SEC-3 now waits on IJ-4, IJ-5 and STAGING-RESET-STREAMS and is not measured by 15 Dec 05:00 IST (tech lead's ruling on PR #6529, comment 7702700167). The status line names the same wait.
Why: the line promised on #7093 (comment 7701945014) when it was queued: the brief must say what staging holds today.
What could break: nothing. No code, test or workflow changes.

## What and why
Row SEC-5 (BACKLOG), in the evidence lane (R1.80 security pack; DD-4 data room). SEC-3's p95 per route and misses stay **Pending** until the load run lands (PR #6529).

## Plan
1. Add the reset line and the wait line to section 5; update the status line. Done.
2. When load-sec3 runs: fill section 5's Pending lines from PR #6529's report, with the run id.

Duplicate check: searched open PRs touching `security-and-scale-brief.md` (#7093 merged; none open) and BACKLOG SEC-5; none.

## Done when; stop after 3 tries
Done when: every claim line on the page links its evidence file or run id. Test: `grep -E '^\* ' security-and-scale-brief.md | grep -vE '\)\.?$'` prints nothing (grep exit 1), and `bash product/tools/check-docs.sh` exits 0. Stop after 3 tries on the same step, then "Question for the tech lead".

Mutation: none (records only; no code or test changed).

## Checks
* Evidence-line grep: no line without evidence (grep exit 1).
* `bash product/tools/check-docs.sh`: docs OK, exit 0.

On the demo: nothing (records).
Cost: US$0. Live AI off.
Docs read: none (no new library API)

## Questions
None.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKLPDcEPc2nYzNP7M2x
