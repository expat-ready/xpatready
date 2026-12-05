Title: qa: after-merge nightly 47493440539 — 7 reds triaged: 3 product faults (QA-860 Major, QA-861, QA-862), 2 flaky (QA-864, QA-865), j_4 fixed, QA-866 to confirm

**What.** Triage of [nightly 47493440539](https://github.com/expat-ready/xpatready/actions/runs/47493440539) (main 1921de594), requested by the desk for the current Lead. Local reruns on isolated copies on main e89286338, live AI off, US$0, :4400 untouched. Report: `product/qa/reports/2026-12-05-after-merge-nightly.md`.

**Verdict.** No Blocker, no Critical; no Status change (each Works row's clauses still hold; only walks are red, so `REGRESSION-HELD.md` is unchanged).

| Red | Verdict | Row |
|---|---|---|
| check_pf22s_views_browser.ts | flaky (focus read before setTimeout(0)); 49/49 locally | QA-864 → flaky-fix ("Retry fix") |
| j_70 | red twice in different places; a 401 on a second upload after a mid-upload sign-in | QA-866 Major (runtime to confirm the cause) |
| j_4 | test expectation wrong (422 is the ruled field-error status) | fixed here, 21/21 locally |
| j_10 | mostly walk path values (qa); two product faults | QA-861, QA-862 Minor; QA-863 (qa) |
| check_tk7_record_tasks_browser.ts | flaky (count before redraw); 11/11 locally | QA-865 → flaky-fix |
| j_102 (extra) | real: "/" dead after an in-app move | QA-860 Major |
| j_85 (extra) | not triaged | next round |

UX audit #5142: R2-10 → QA-867 Major; R2-07 → QA-868 Minor; "Other change" → QA-800 and UXF-03 → QA-443 (evidence added).

**Files.** `qa/BUGS.md` (QA-860 to QA-868, notes on QA-443, QA-800; QA-848 to QA-859 skipped because open PRs hold QA-850 to QA-853), the report, `tests/journeys/j_4.ts` and `tests/qa/check_r14_walls_gate_a.ts` (accept 400 or 422 with nothing stored in firm B), a new `tests/qa/check_qa860_find_slash_after_nav.ts` (S2 fails today).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSnajTRTNaVqVV14LE
