qa: capability R1.106 — Partial, parts missing AS-1c (grids and release), FO-15s, CS-106c; FO-15b's routes work (main 50787a2af)

**Run.** /qa capability R1.106 for Lead 30 (started by the desk). Cloud qa lane, Opus 5.5 medium, live AI off, US$0. Main head 50787a2af, which holds #4932 (FO-15b) and #4946 (AS-1c part 1). Three fresh isolated copies, never :4400. Duplicate check: no open qa PR covered R1.106.

**Verdict: Partial — parts missing AS-1c (parts 2-4: the cited FSW/CRS grids, gates, the released Express Entry combination and the door's `scores`; AS-1x #4993 is a draft), FO-15s (the panel), CS-106c (the case); no verdict (P-606).** Both clauses are `not`.
* j_106 4/10 on each of the three copies; the same six steps FAIL each time, and each names its missing part.
* FO-15b underneath: new probe `tests/qa/r1106_fo15b_probe.ts` 8/9 twice. 401, 404, 422 and RELEASE_NOT_FOUND come back in Problem Details, and nothing is stored on a refusal. The one FAIL: nothing is assessable (AS-1c).
* AS-1c #4946 merged the pass-mark rule only; its own PR body says the cited grids wait on Q1-Q4 (`screens/AS-1c/questions.md`).

**Bugs:** 0 Blocker · 0 Critical · 0 Major · 0 Minor; none new.

**Changes:** `qa/CAPABILITIES.md` R1.106 row; `qa/clauses.tsv` (R1.106 1-2 `not`, this report, 50787a2afa); report `qa/reports/2026-12-05-capability-R1.106.md`; `tests/journeys/j_106.ts` W4 label now names AS-1c and FO-15s, since FO-15a/b have merged (text only); new probe `tests/qa/r1106_fo15b_probe.ts`.

**Questions for the tech lead:** (1) Split AS-1c in the checklist (part 1 merged; AS-1x and the grids pending)? (2) Schedule the canada.ca browser read (AS-1c Q2/Q3) on the Mac?

Could not test: the shared demo (:4400 not running in the cloud), and screen checks such as 1024 px, zoom and axe (no panel yet).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPauw6eiXEWGF8oFtE
