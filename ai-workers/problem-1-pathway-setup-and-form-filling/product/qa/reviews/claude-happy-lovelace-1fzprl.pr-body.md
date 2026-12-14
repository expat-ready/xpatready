Title: qa: milestone M3-UI rounds 4–6 — ADOPT-13 9.5, PL-2 9.5, PL-13 9.0, PL-22-K5 8.5 count; PL-6 blocked; UI proven 22/28; QA-1190 new; QA-1112, QA-1120, QA-1121 closed

Records and qa checks only: `product/qa/ui-proven-2026-12-14-m3.md`, `product/qa/BUGS.md` (QA-1190 added, QA-1112 moved out), `product/qa/BUGS-CLOSED.md` (QA-1112, QA-1120, QA-1121), `studio/tests/qa/m3-ui-1214/walks.cjs` and `walks-r5.cjs`, `studio/tests/qa/check_qa1190_golden_words.cjs` and this body. No app code, no STATE.md or DECISIONS.md edit. US$0, live AI off, isolated copies only (never :4400).

## What
Lead 8's round (via desk 5) on main's head **3bc0a01d7**, bar P-1009/P-1012 (8+/10, no Must failed):
| Row | Score | Counts |
|---|---|---|
| ADOPT-13 (#6813) settings hub | 9.5 | yes |
| PL-2 one command → finished story | 9.5 | yes |
| PL-13 phone sign and pay | 8.5 | no: QA-1112 (Major) still open, fix #6880 not merged (try 2) |
| PL-6 fallback capture | not scored | no: this image cannot film (ffmpeg-1011; needs 1013) (try 2) |

**UI proven 18 → 20/28.** Builder checks on fresh copies: ADOPT-13 45/0, PL-2 21/0, PL-13 50/0. axe 0 (any impact) on every audited state at 1440/1024/375; no sideways scroll at 1440/1024/720/375. New: **QA-1190** (Minor, runtime): `demo-golden.sh` prints stage keys (PROPOSAL) where the board says "Fees discussed", and curl's raw error before its refusal; its check fails today (2/2).
Next: ADOPT-04 when #6866 merges; PL-13 when #6880 merges; PL-22-K5 when #6833 merges (polled every 20 min, one records PR each).

## Round 5 (main 4874715276, after QA1112-DEAD-LINK #6880 merged)
* **PL-13 re-scored, try 3 of 3: 9.0, no Must failed, counts.** Recovery ½ → 1: every broken link (changed, cut short, malformed, 600 characters, Chinese) now says why and what to do next, focus on the heading, axe 0 at 1440/1024/375. Builder checks `check_qa1112_dead_link_browser` 38/0, `check_pl13_pay_sign_mobile_browser` 50/0; `walks-r6.cjs` twice, identical. **QA-1112 closed.** **UI proven 21/28.**

## Round 6 (main 600abdfa6d, after PL22-K5-PLAIN #6833 merged)
* **PL-22-K5 (case home) re-scored, try 2: 8.5, no Must failed, counts.** 0 decision codes (was 49), 21 icon-only buttons, each ≥ 24 px with a tooltip on hover and focus, axe 0 at 1440/1024/375. The ½ marks left are Shoulds: QA-1122 (32/36 px buttons at 375), long Ready to file lines, and the Next step card with no action of its own. Builder check `check_pl22_k5_plain_browser` 20/0 (twice); `walks-r7.cjs` twice, identical. **QA-1120 and QA-1121 closed.** **UI proven 22/28.**
* Rounds 4–6 are in this one PR: round 4's PR was still open when round 5 was scored, and the records are not kept only in a session (P-557).

## Review lines (staged, not posted)
* For the tech lead: "qa M3-UI round 4 on 3bc0a01d7: ADOPT-13 9.5 and PL-2 9.5 count → UI proven 20/28. PL-13 stays no (QA-1112, #6880 open). PL-6 blocked here (no ffmpeg-1013): Mac or a GitHub job? (question 2). New QA-1190 Minor. QA-504 on the hub's wrong-role path (question 1)."
* For the tech lead: "qa M3-UI round 5 on 4874715276: PL-13 9.0 after #6880, counts → UI proven 21/28; QA-1112 closed. Waiting on ADOPT-04 #6866 and PL22-K5-PLAIN #6833."
* For the tech lead: "qa M3-UI round 6 on 600abdfa6d: PL-22-K5 8.5 after #6833, no Must failed, counts → UI proven 22/28; QA-1120 and QA-1121 closed. Waiting on ADOPT-04 #6866."

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowf1JeeuY3XWxUid5c
