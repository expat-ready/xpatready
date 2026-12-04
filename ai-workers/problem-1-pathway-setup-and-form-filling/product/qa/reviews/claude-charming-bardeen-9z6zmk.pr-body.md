Title: qa: capability R1.95 — all parts merged, j_95 24/24 twice; Works awaits a walks run (P-339)
Base: main · Head: claude/charming-bardeen-9z6zmk · Label: review: approved (records and tests only)

## What
qa capability R1.95 (custom fields and saved views) on main 0d0e87c12, after PF-22s part 4 (#4876) and part 5 (#4880).

* j_95 **24/24 twice** on fresh isolated copies (was 13/23). Labels P4/P5 now name #4876/#4880.
* New `tests/qa/check_qa_r195_break.ts` **15/15 twice**: long, non-English, duplicate, two adds at once, stale version, wrong role, double save, a 300-char view name, an unknown filter part, 400/1024 px.
* Clauses 1-3 confirmed; QA-839 closed (history/qa-bugs-closed-2026-12-04-r195.md).
* Row stays **Partial with no part missing**: Works needs a walks run of j_95 on main's head on GitHub (P-339). Lead: `gh workflow run walks.yml --ref main -f journeys="j_95"`.
* #4918 (value limits) ready, not merged: noted, not waited for; gates no clause.
* R1.106 not walked: AS-1s, AS-1c, FO-15b, FO-15s, CS-106c still not on main (only FO-15a's schema).

Report: `product/qa/reports/2026-12-04-capability-R1.95.md`. Bugs: 0 new. US$0, live AI off, :4400 untouched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQK7wMqkZFWTVyeujr
