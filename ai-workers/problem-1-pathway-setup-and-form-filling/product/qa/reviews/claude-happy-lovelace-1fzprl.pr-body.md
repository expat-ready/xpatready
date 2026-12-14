Title: qa: milestone M3-UI round 4 — ADOPT-13 9.5, PL-2 9.5 count; PL-13 8.5 no (QA-1112 open); PL-6 blocked (UI proven 20/28); QA-1190

Records and qa checks only: `product/qa/ui-proven-2026-12-14-m3.md`, one `product/qa/BUGS.md` row (QA-1190), `studio/tests/qa/m3-ui-1214/walks.cjs` and `walks-r5.cjs`, `studio/tests/qa/check_qa1190_golden_words.cjs` and this body. No app code, no STATE.md or DECISIONS.md edit. US$0, live AI off, isolated copies only (never :4400).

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

## Review lines (staged, not posted)
* For the tech lead: "qa M3-UI round 4 on 3bc0a01d7: ADOPT-13 9.5 and PL-2 9.5 count → UI proven 20/28. PL-13 stays no (QA-1112, #6880 open). PL-6 blocked here (no ffmpeg-1013): Mac or a GitHub job? (question 2). New QA-1190 Minor. QA-504 on the hub's wrong-role path (question 1)."

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowf1JeeuY3XWxUid5c
