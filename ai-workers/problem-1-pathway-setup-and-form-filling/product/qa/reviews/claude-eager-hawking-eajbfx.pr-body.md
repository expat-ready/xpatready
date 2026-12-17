**What and why.** P-1009 (founder, 13 Dec): a UI screen counts for M3 only when proven. qa milestone M3-UI, lane 1, on main 1624c66b80. Desk 5 (for Lead 7) narrowed this lane to **PL-20, PL-16b, PL-1, PL-5, PL-13, PL-10, PL-14, PL-6**; the other eight rows go to the second scoring lane. None of the eight moved rows was fully scored here.
Adds `product/qa/ui-proven-2026-12-13.md` (a summary table, then one section per screen covering EXPERIENCE §6 BIC-01..20 and §7 UXL-01..14, widths 1440/1024/720/375, axe, and the journey score), 11 rows in `qa/BUGS.md` (QA-1110..1119, QA-1130), and the replayable walks in `studio/tests/qa/ui-proven-1213/`.

**Plan.** Score each screen; log each Not met as a bug row; fix nothing.

**Checks and results** (each command and its exit code):
* Builders' checks replayed on 1624c66b80: `check_pl1_case_page_speed_browser` 13/0 (0) · `check_pl20_same_tab_browser` 48/0 (0) · `check_pl5_trust_extras` 29/0 (0) · `check_pl14_proof_numbers_browser` 31/0 on a reset copy (0; 7/8, exit 1, on a copy already holding data: QA-1118) · `check_pl10_tokens` 57/0 (0) · `check_pl13_pay_sign_mobile_browser` 50/0 (0)
* `node tools/tokens.mjs --check` (0) · `node tools/count-hex.mjs` 76 of 76 (0)
* Own walks, run twice each: `sign.cjs` 17 pass / 3 fail (primaries 40 px, QA-1111) · `journeys.cjs trust` 15/0 · `links` 8/0 · `casepage` ×6 (idle median: Overview 0.86 s, all 1.70 s) · `story.cjs` (finished story, all country facts India/IND)
* `capture-demo.ts` (PL-6): exit 2, "no video: Playwright's ffmpeg-1013 is not installed" (a cloud image has 1011)

| Row | Score | Musts failed | Counts |
|---|---|---|---|
| PL-20 | 8.5 | QA-1110 | no |
| PL-16b | 8.0 | QA-1110 | no |
| PL-1 | 8.0 | QA-1110 | no |
| PL-5 | 9.5 | QA-1110 | no |
| PL-13 | 8.5 | QA-1112, QA-1110 | no |
| PL-10 | 8.5 | QA-1110 | no |
| PL-14 | 9.0 | QA-1110 | no |
| PL-6 | not scored | n/a | no |

**Scored 7 of 8; 0 count.** If QA-1110 (off-scale type: 11 px chips, 13 px text, 20 px h1s, against the token scale 12/14/16/18/24) is fixed and nothing else changes, 5 would count: PL-20, PL-16b, PL-1, PL-5, PL-14. STATE "UI proven N/28": +0 from this lane.
Bugs: 0 Blocker · 0 Critical · 2 Major (QA-1110, QA-1112) · 9 Minor (QA-1111, QA-1113..1119, QA-1130). QA-1092..1109 are left free for the second scoring lane.

**Before and after:** nothing changed in the app. Screenshots are named per screen in the scorecard. PNGs under `product/qa/**` are git-ignored, so rerun `studio/tests/qa/ui-proven-1213/` (README) to regenerate them.

**On the demo:** nothing (:4400 not touched).

**Cost:** US$0, live AI off.

**Risk:** low: records, plus four qa scripts that no suite runs.

**How to revert:** revert this PR.

**Questions** (each with your recommendation):
1. PL-6 needs a run where Playwright's ffmpeg-1013 exists. Recommendation: score it from a GitHub runner (Actions › walks, or a job with `playwright install chromium`) or on the Mac.
2. QA-1110 as a Must on every screen gives 0 of 8. Recommendation: keep it a Must (EXPERIENCE §1 [M] + BIC-19 say so), and fix it once in the shared chip and heading components first, since that single change moves 5 rows to counted.
3. PL-16b's deliverable is suites plus the story's data, not a screen. Recommendation: the Lead decides whether it is one of the 28.

**Done when:** this PR is labelled and merged; STATE's "UI proven N/28" is set from both lanes' tables.

Duplicate check: no other ui-proven scorecard for these 8 rows on main or in an open qa branch (13 Dec); bug numbers checked against the 60 newest remote branches (highest found: QA-1091).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox5ic9mj8s5dvLwwvf
