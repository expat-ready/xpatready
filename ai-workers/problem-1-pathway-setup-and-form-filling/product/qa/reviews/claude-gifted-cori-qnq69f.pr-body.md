**What.** qa capability R1.119 (the read-only Integrations status page) re-scored after #4959 (part 1) and #5204 (part 2) merged, on main 9f59fcfba (app tree unchanged at 0499003289). Started by the desk for Lead 31. Records and one qa journey only; no app code. Live AI off, US$0.

**Verdict: gate A PASS; every clause confirmed; no part missing. The row is Partial only until the P-339 run** (Lead 31: Works waits on `j_119`'s first green GitHub run). Both clauses are `confirmed` in `qa/clauses.tsv` (`clauses.py check`: 0 problems). `qa/built/R1.119.md` is removed (re-scored).

**Evidence** (fresh isolated copies, `PLATFORM_IDENTITY=local`):
- `tests/journeys/j_119.ts` (new, gate A by screens, as the Platform Owner, to R1.120's first step): **26/26 twice** through `walk.mjs`.
- `check_pf119_integrations.ts`: 35/35. `check_pf119_integrations_browser.ts`: 15/15 twice.
- item-proof on #5204's merge ([47549728209](https://github.com/expat-ready/xpatready/actions/runs/47549728209)) failed only because no `j_119.ts` was on main.

**Bugs:** 0 Blocker · 0 Critical · 0 Major · 0 Minor.

**Duplicate check:** no open PR covered R1.119 (5 Dec ~18:0x UTC).

**Questions for the tech lead** (also as comments): (1) Lead 31 named B8 as adding `j_119`, and this PR adds one too: should B8 take it, or should this PR's `walks` run be the P-339 run? (2) Is a fresh console sign-in per browser tab intended?

Completes: R1.119

Report: `qa/reports/2026-12-05-capability-R1.119.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTdkwf2NYVKq9EvFd3
