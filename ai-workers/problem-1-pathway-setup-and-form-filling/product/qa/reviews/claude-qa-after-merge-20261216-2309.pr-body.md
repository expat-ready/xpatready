Title: qa: after-merge 16-17 Dec — 5 serious fixes retested on main 492972bc0c: QA-1360, QA-1361, QA-1362, QA-1343, QA-1241 PASS, closed

**What and why.** qa after-merge round started 16 Dec on main 33580de4e (qa-due.sh DUE, #7442 GOLDEN-PRIYA-WON), extended 17 Dec (night list row 1) with the retests of the serious fixes merged since: QA-1360, QA-1361, QA-1362, QA-1343, QA-1241. Report: `product/qa/reports/after-merge-20261216-2309.md`.

**Checks and results** (main 492972bc0c, cloud, isolated copies, live AI off; from `prototype/`, `npx tsx --tsconfig studio/api/tsconfig.json …`):

| Row | Command | Exit | Result |
|---|---|---|---|
| QA-1360 (Blocker) | `studio/tests/demo/capture-demo.ts qafilm 4476` | 0 | 12 of 12 scenes; scene 4 "Version 2 sent." — **PASS** |
| QA-1361 (Major) | `studio/tests/check_film_scene7.ts 4473` + recorder scene 7 | 0 | 7 PASS; scene 7 shows the client's questions (Part 1 of 58, "Why we ask", Saved) — **PASS** |
| QA-1362 (Major) | `studio/tests/check_golden_priya_won.ts 4472 xr_studio_qa_gpw` | 0 | 11 passed, 0 failed — **PASS** |
| QA-1343 (Major) | `studio/tests/check_stray_case_notfound_browser.ts 4471 xr_studio_qa_stray` | 0 | 97/97 — **PASS** |
| QA-1241 (Major) | `studio/tests/check_c95_release_update.ts`; `check_c95_release_update_browser.ts 4474 xr_studio_qa_c95b` | 0 / 0 | 46/46; 65/65 — **PASS** |

The five rows are closed in `qa/BUGS.md` and moved word for word to `history/qa-bugs-closed-2026-12-17.md`; `qa/built/QA-1241.md` and `STRAY-CASE-NOTFOUND.md` removed (re-scored). New rows: none. The recorder needed 3 tries on the cloud machine (Playwright's ffmpeg-1013 is missing; the system ffmpeg through `PLAYWRIGHT_BROWSERS_PATH` gave exit 0); see the report.

**Before and after:** nothing visible · **On the demo:** nothing · **Cost:** US$0 · **Risk:** low: records only · **How to revert:** revert this PR

**Questions** (each with a recommendation): `qa/reviews/claude-qa-after-merge-20261216-2309.pr-comments.md`.

**Done when:** the report gives each retest a verdict and the rows are closed: done.

Duplicate check: one after-merge PR per DUE round (qa-due.sh); this lane extended #7471, no second qa PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs6vT8BogwcPvWpfkc
