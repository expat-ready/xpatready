Title: records: SEC-5 — security and scale brief filled from SEC-1, SEC-2 (2a, 2b) and SEC-4; SEC-3 pending its load run

No migration; no shared contract changed (records only: one data-room page).

## Explainer
What changed: `product/design/data-room-2026-12/security-and-scale-brief.md` (the SEC-5 skeleton from #6809) is now a final draft. It adds the SEC-2 re-scan (run 49089724668: 0 FAIL-NEW, both Mediums gone, the new 10055 Medium as row SEC-2c, the web form's framing as row SEC-2d), staging's missing seed as the reason no case wall or load number exists yet, and the reset workflow now on `main` (#7014). Section 7's gaps match.
Why: row SEC-5 (P-999 security pack, CR-832): finish the brief from #6809's skeleton, with every claim linked to its evidence file or run id.
What could break: nothing. No code, test or workflow changes.

## What and why
Row SEC-5 (BACKLOG), in the evidence lane after SEC-3 (R1.80 security pack; DD-4 data room). The only line still marked **Pending** is SEC-3's p95 per route and its misses. It is filled on this branch when load-sec3 runs (PR #6529, SEC-3-SEED option A: deploy-access deployed → staging-reset dry run, then real → check 6b PASS → load-sec3).

## Plan
1. Read the evidence that landed after the skeleton: #6800, #6821, #6832, SEC-2c and SEC-2d rows, #7014, `qa/reports/2026-12-14-capability-SEC-3.md`. Done.
2. Fill sections 2, 5, 6 and 7. Each claim line ends with its evidence. Done.
3. When the load run lands: fill section 5's Pending lines from PR #6529's report, with the run id.

Duplicate check: searched BACKLOG*.md and open PRs (search "SEC-5": #6809 merged is the skeleton; no open PR touches `security-and-scale-brief.md`) and main's `design/data-room-2026-12/`; none.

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
