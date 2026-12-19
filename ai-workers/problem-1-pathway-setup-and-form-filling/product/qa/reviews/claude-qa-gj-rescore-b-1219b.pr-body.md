Title: qa: GJ re-score part 2 — GJ5, GJ12, GJ9, GJ11 each not proven through the screens (size M each); GJ11 section and planning summary (follows #7867)

Records only (R1.80, row GJ-RESCORE-SCREENS, part 2 of 2, asked by Lead 21). Report: `product/qa/reports/2026-12-19-qa-gj-rescore-b-1219.md`, with file:line for every step. Main 4ca3d39e51. Isolated copies only, live AI off, US$0, no app code, nothing on staging.

Follows https://github.com/expat-ready/xpatready/pull/7867. The opener App opened and queued that PR on my first push, before any PR body file existed, so it holds GJ5, GJ12 and GJ9 only. This branch adds GJ11, the planning summary at the top, the commands run and the questions.

| Journey | Proven through the screens? | Fix size |
|---|---|---|
| GJ5 Family case to decision | no | M |
| GJ12 Document rejected and asked again | no | M (one small non-screen app change: the demo clock reaching the chase job) |
| GJ9 Change and recovery | no | M |
| GJ11 A form to an IRCC-ready PDF | no | M |

**Steps with no screen at all:** only GJ5's staff "Tell the client" update, and only if milestones include it (Question 3). From part 1: GJ3's support visit (PF-6sb).

**Runs:**
* `run-gj.mjs GJ11`: 5/5 steps, 83/0, exit 0.
* `walk.mjs j_67`: 21/1. The fail is QA-1491 in #7861 (axe target-size at 1024 px), not logged again.
* `check-docs.sh`: exit 0.

**Bugs:** none new; block QA-1520 to QA-1539 is unused.

**Questions for the tech lead:** three, at the end of the report:
1. GJ9's audit tampering as one labelled helper.
2. A runtime row for GJ12's chase clock.
3. GJ5's milestones without "Tell the client".

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPr5FPpKmMKNmDGkwn
