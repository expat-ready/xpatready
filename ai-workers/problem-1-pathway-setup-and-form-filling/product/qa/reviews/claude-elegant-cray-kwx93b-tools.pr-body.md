Title: tools: trace-requirements R1_ROW reads S1 shaping ids (Lead 97)

Tools only: `product/tools/trace-requirements.py` (line 45, the R1_ROW id pattern) and a new test, `product/tools/check-trace-requirements-ids.sh`. No app code, no gate file, no RULES.md or DECISIONS.md edit. US$0. A tools/pipeline path: the founder merges (WAY-OF-WORKING). Asked by Lead 97 (10 Dec, ruling 6) for shaping session S1.

## What
R1_ROW did not read the row ids S1 shaped, so `task-spec.py` and the trace check saw no row for them. The pattern now also reads:
* suffixed ids on the known prefixes: `PF-11x-p2`, `PL-16c`, `IR-2b`
* `CS-W3-r1-links`, `L-60-c`, `L-60-u`
* `CSW4-hash`, `PF11C-DEL`
* `R1.22-later`, `R1.107-later`, `R1.57-j57a`
* all-capital hyphenated ids: `FOCUS-FRAME`, `OPS-OUTBOX`

It still refuses decision and rule ids and fragments: `P-922`, `LR-125`, `R1.22`, `A601`, `B99xy`, `pf-12`, `QA`, `PL-`, `L-60-`, `R1.22-`.

## Checks run
* `bash tools/check-trace-requirements-ids.sh`: 29 passed, 0 failed. Each id shape has a case, plus the old shapes (PF-12, FO-7s2, CS-98s1, AS-2c, J-5, B174).
* `tools/task-spec.py`: exit 0 for FOCUS-FRAME, CS-W3-r1-links, L-60-c, CSW4-hash, PF11C-DEL, R1.22-later, R1.54-later, PL-1 and B174, once those rows are on main.
* `tools/trace-requirements.py --check` against origin/main's BACKLOG plus its history: PASS.
* `tools/check-docs.sh`: docs OK.
* `tools/trace-requirements.py --gaps` grows from 1440 to 1551 lines. These are the newly read rows, listed now that they count as rows. No new failure.

## Hand-over
S1 is closed with this branch and batch 5 (`claude/elegant-cray-kwx93b`). Nothing is left in flight here.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJphKKZCFAiMWUditzD
