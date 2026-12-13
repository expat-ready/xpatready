Records only (qa): `qa/BUGS.md`, `qa/BUGS-CLOSED.md`, the report `qa/reports/2026-12-13-capability-retest-majors-b.md` and this body. No app code, tools or workflows. Live AI off, US$0.

## Run
`/qa capability retest` of eight open Majors, started by Founder desk 2 on the founder's typed ask (13 Dec 11:0x IST). Main **fd0a6e0bd7**, cloud copy; each named check on its own fresh isolated copy, twice (command and exit code per bug in the report).

## Verdicts
| Bug | Verdict | Proof (fresh copies of fd0a6e0bd7) |
|---|---|---|
| QA-754 | **closed** | `check_c69_page_browser.cjs` 55/55 ×2, exit 0; its line has no 1st-try failure in CI after #3937 |
| QA-498 | **closed** | `check_bk5_start_browser.cjs` 46/46 ×2, exit 0; no retry-only pass in 14 days |
| QA-201 | **closed** | `check-typecheck.sh` 19/19 ×2, exit 0 |
| QA-932 | **closed** | `check_pf18ns_bell_browser.ts` 29/29 ×2, exit 0; no retry-only pass after #6127 |
| QA-1063 | **closed** | `check_pf121_switches_browser.ts` 35/35 ×2, exit 0; no retry-only pass after #6543 |
| QA-427 | **closed** on the unit check | unit 15/15 ×2, browser 17/17 ×2; real all-submitted screen walk **not retested** (Adobe Validate, Mac) |
| QA-931 | **open, 1 first-try record owed** | 55/55 ×2 here; 4 first-try CI passes after #6687, 0 retries |
| QA-181 | **re-rated Minor**, open | lane tooling, not Release 1; web-fresh guard holds; two small points left |
| **QA-1091 (new)** | **Major**, open (screens) | `check_c69_page_browser.cjs:77` (after Run case check, focus) passed only on retry on 7 and 8 Dec, after QA-754's fix |

Bugs this round: 0 Blocker · 0 Critical · 2 Major open in this batch (QA-931, new QA-1091) · QA-181 now Minor.

## Questions for the tech lead
1. QA-931: close on the 5th first-try record without another qa round, or keep for qa?
2. QA-181: should a fresh lane session continue another session's branch that is under 24 h old?

Note: the brief named `qa/reviews/<branch>.pr-body.md`; for a qa commit the opener reads `qa/pr-body/<slug>.md` (`tools/qa-pr-opener.sh:15`), so the body is here.

Duplicate check: open PRs and branches searched for QA-754, QA-498, QA-201, QA-932, QA-1063, QA-931, QA-427, QA-181 on 13 Dec 05:2x Z: none (#6751 is batch A, other ids).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowfAjDY9tPQhnEaktH
