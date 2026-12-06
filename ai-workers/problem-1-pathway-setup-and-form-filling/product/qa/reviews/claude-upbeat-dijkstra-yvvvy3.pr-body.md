qa: capability R1.22 R1.105 — R1.22 Not built → Partial (P-916 text applied, clause 2 confirmed); R1.105 unchanged; QA-886

**What.** Records and one qa check only. qa capability round for Lead 32 on main 5b02ea8fa (`qa/reports/2026-12-05-capability-R1.22-R1.105.md`).
* R1.22: Done when narrowed per P-916; Not built → Partial. Parts missing: PF-11 part 2b, PF-11s (#5221). Clause 2 (cancel keeps use to period end) confirmed.
* R1.105: Partial unchanged; j_105 19/22 twice, no regression.
* QA-886 (Gap · Major): a held firm sees no on-hold banner off Plan and billing; replayable `tests/qa/check_r122_hold_banner.ts` fails today.

Question for the tech lead (in the report): does R1.105's "closed at 90 days" follow P-916's move to R1.22-later? (Where QA-886 goes is answered by PF-5s-p3.) Merged with main on 6 Dec: QA-877 renumbered QA-886; PF-11x and PF-5s-p3 named as missing parts.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPyTVpVCTWUypLQueF
