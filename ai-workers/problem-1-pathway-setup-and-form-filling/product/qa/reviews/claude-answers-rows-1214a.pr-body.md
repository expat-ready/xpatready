Title: records: BACKLOG rows QA1160-STEP-FRAME and LEAD-BLOCKERS-P6B-POSTED (Lead 7, 13–14 Dec)

Two rows go under "SEC-2c and the P-1012 fix rows", after PL16C1-FIELD-ERROR:
* **QA1160-STEP-FRAME** (screens, R1.29 / R1.35): a double-click on Next in the shared step frame closes the dialog. The row is word for word as the qa lane staged it in `qa/reviews/claude-nice-turing-lcld4e.pr-comments.md` step 3; the qa copy may not edit BACKLOG.md. Lead 7 asked for it on https://github.com/expat-ready/xpatready/pull/6905.
* **LEAD-BLOCKERS-P6B-POSTED** (pipeline, tooling): `lead-blockers.py` P6b flagged https://github.com/expat-ready/xpatready/pull/6741 RED for a stale staged line, though "Reviewer: Approve" on its head was already posted and gates were green. The fix: skip a PR whose head has a posted Approve comment. Lead 7, 14 Dec.

Records only: BACKLOG.md (+2 lines) and this body. Docs check: OK.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
