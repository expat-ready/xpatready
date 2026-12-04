**qa capability R1.48 and R1.29 — Works on main 964b14c27** (QA-808's fix #4529 merged; for Lead 12). Report: `product/qa/reports/2026-12-01-capability-R1.48-R1.29-works.md`.

* GitHub's runners, main 964b14c27: walks [46648712341](https://github.com/expat-ready/xpatready/actions/runs/46648712341) — `walk j_48` 41/41, `walk j_29` 27/27, both exit 0.
* QA-808's case, new `tests/qa/check_qa808_survivor_box.ts`: 3/5 before the fix (main 54a12e279), 5/5 twice after (964b14c27). Two bookings with one email, the first hard-bounced: the survivor's Messages box shows "Bounced" and "Not sent: an earlier email to this address bounced" on every lead page and through the person's Messages API (the front office has no person page).
* Clauses: R1.48 clause 1 and R1.29 clause 2 confirmed on 964b14c2; all clauses of both rows now confirmed. Open findings on these rows: Minors only (QA-809, QA-810, QA-811, QA-600, QA-602, QA-603, QA-745).

Changes: CAPABILITIES R1.48 and R1.29 → Works with the run; clauses.tsv; QA-808 marked Closed in BUGS.md (its move to history/ is for the next records commit, outside the opener's paths); the report; the new check.

Done when: R1.48 and R1.29 are Works in `qa/CAPABILITIES.md` with walks run 46648712341 (j_48 and j_29 green on main 964b14c27 on GitHub's runners, P-339), and clauses.py check passes.

Duplicate check: no open PR scores R1.48 or R1.29 after #4529; the earlier Partial re-score was in the R1.48 reopened report (1 Dec).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6wrjSbMz9ejubFvW6
