Title: runtime: IJ3-SETUP-TIMEOUT the configured load gets its own 360 s limit in check_ij3_no_actor_header.ts

**IJ3-SETUP-TIMEOUT (test-only fix to unblock main; may jump the queue, P-214).** `check_ij3_no_actor_header.ts` (IJ-3, Identity join part 3) fails at setup with `TimeoutError` on both tries (263 s) in merge batches: runs 49362179648, 49401778797, 49414715437 (shard 17), batch #7131. Its `api()` helper aborts every call at 120 s (`AbortSignal.timeout(120_000)`), and `POST /demo/load {sample: configured}` now takes about that long even on an idle machine. Tests only: no app code, no route, no screen, no schema.

## Measurement (fresh isolated copy each time, 4 CPUs, idle; `curl` timing of `POST /api/demo/load {"sample":"configured"}` as user-A, `PLATFORM_IDENTITY=local AI_LIVE=off`)
| Code | Try 1 | Try 2 | Try 3 |
|---|---|---|---|
| current main a046b3204 | 120.6 s (201) | 116.0 s (201) | 119.9 s (201) |
| IJ-3's merge f573c2568c (13 Dec) | 105.0 s (201) | 106.0 s (201) | 104.8 s (201) |

**Why it can pass 120 s:** the limit was set when the load took about 105 s on an idle machine, 15 s of margin. Since then the configured load writes more Sample content (a new checkpoint feature `098-asked-beside`, more form-library, fee-table and field-gate rows, two more front-office leads whose retainers are sent and signed, QA1082-WON-PROSPECT), about +13 s (+12 %). Now it sits at 116-121 s idle, and a merge-batch runner running a shard of suites is slower still, so the 120 s abort hits it every time (both tries, in three batches).

**Regression?** My reading: no. The load does more work (new Sample rows), not the same work slower; no app change is made here. The growth is named so the tech lead can decide otherwise (see Questions).

## The fix (the test only)
* `api()` takes an optional limit (`ms`, default 120 000, unchanged for every other call).
* The configured load alone gets **360 s**: 3x the slowest measurement (121 s), well under run-suites' 1200 s per-suite limit. A comment at the call names the measurement.
* Every step's expectations are unchanged (no assertion, route or header touched).

## Done when
* `check_ij3_no_actor_header.ts` passes 5 times in a row on a fresh isolated copy from current main (the check starts and stops its own copy: `tsx --tsconfig api/tsconfig.json tests/check_ij3_no_actor_header.ts ij3fix 4479`, x5): RESULTS_PENDING

Stop after 3 tries. Tries used: 1.

Mutation: MUTATION_PENDING

## Checks
CHECKS_PENDING

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md for "IJ3-SETUP-TIMEOUT" and "check_ij3", open PRs' titles for IJ-3/ij3; none (BACKLOG only has IJ-3's own done row).
Docs read: none (no new library API; `AbortSignal.timeout` already used here).
Breaker: no (test file only).
Cost: US$0 (no model call; live AI off).
On the demo: nothing changes.
Card unchanged: test body only; no entry point, table or test file added.

## Questions
* For the tech lead: the configured load grew from ~105 s to ~118 s idle in two days of Sample-content additions. I recommend a separate row to measure where the load spends its time (it is the setup of many checks), not a change in this main fix.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKJzteFg9aAkV7eYJw7
