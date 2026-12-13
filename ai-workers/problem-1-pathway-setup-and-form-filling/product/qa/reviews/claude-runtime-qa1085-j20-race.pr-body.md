Title: runtime: R1.91 QA-1085 — j_20 awaits the checkpoint load before W9 counts (GJ2 race)

Test only: `studio/tests/journeys/j_20.ts` and the QA-1085 row in `product/qa/BUGS.md`. No app code, schema, contract or shared file. US$0, live AI off.

## Explainer
What changed: the j_20 walk (GJ2 "Sell and bill a firm", R1.91 plan changes, SA-4-56) now waits for the Sample checkpoint to finish loading before it counts the firm's usage at W9, and builds its "lower plan that breaks no limit" from the cases it counted then.
Why: QA-1085. The walk started the checkpoint load near the top and awaited it only at W10. The checkpoint's step 120 opens the Sample family case in the same firm, so whenever the load reached step 120 before W9, the firm had 1 active individual case and the lower plan (0 cases) was rightly refused 409 DOWNGRADE_CONFLICTS; W10's three steps failed after it. 62 PASS 4 FAIL in 2 of 3 runs on the qa copy.
What could break: W9 now starts only after the load answers (up to the same 240 s limit W10 had). W10's case gate is judged against the counted limit (1 on a fresh copy, the family case) instead of 0; it is still a real refusal (an extra case over the limit) and still allowed again once the booking is withdrawn.

## What and why
* The wait is on the real signal: the `POST /api/demo/load` promise's own answer, raced only against the existing 240 s limit (no fixed sleep). It moves from W10 to the start of W9, before `used()`, the Solo refusal and the lower plan are read.
* The lower plan's `ACTIVE_INDIVIDUAL_CASES` and `ACTIVE_CORPORATE_CASES` are the firm's active cases counted with `PgCaseCount` (the downgrade check's own counter, `api/src/case-count.ts`) at that moment, so "breaks no limit" holds whatever the checkpoint opened. W10 compares the case gate's limit with that count.
* The product's downgrade check is unchanged: refusing the old plan was right (QA-1085's own reading).

## Plan
1. Fail-first: reproduce the losing order. 2. Await the load at W9 and count cases there. 3. Three walks on one own copy.

## Done when; stop after 3 tries
`node studio/tests/journeys/walk.mjs j_20` passes 3 runs out of 3 on one own copy (66 PASS 0 FAIL each, exit 0), with a fail-first run before the fix; the wait is on the real signal, never a fixed sleep; QA-1085 marked fixed.

## Checks and results
All on this cloud copy, `walk.mjs` starting and stopping its own copy (`j20` :4420, fresh database each start, `PLATFORM_IDENTITY=local`):
* Main (b2c9f95f97 line, 894427dfc), unchanged walk, 3 runs: 66 PASS 0 FAIL, exit 0 each. On this machine the load always lost the race to W9, so the failure did not show by chance.
* **Fail-first:** main's walk with only `await loading` added at the start of W9 (the race's losing order, forced): **62 PASS 4 FAIL, exit 1**, the four FAILs QA-1085 names: W9 "a lower plan that breaks no limit is booked" (409 DOWNGRADE_CONFLICTS "You have 1 active individual cases; Sample Lower 2 (J-20) allows 0"), W10 both gates, W10 seat line, W10 withdraw 404.
* **After the fix**, 3 runs: run 1 **66 PASS 0 FAIL exit 0**, run 2 **66 PASS 0 FAIL exit 0**, run 3 **66 PASS 0 FAIL exit 0**. W10 setup PASS (load 201); W10 case gate PASS against the counted limit.
* `run-suites.sh --changed origin/main..HEAD` at af03a6c566: **exit 1**, neither failure in j_20: `check_case_engine` 86/86, `check_runtime_r1a` 100/100, `check_runtime_r1d` 98/98 PASS; `check_runtime_r1c` 142 PASS 1 FAIL, the timing budget "first view of the case page ... under 1 s" at 1072 ms with load 2.0 on 4 cores (app speed; this PR changes no app code); `check_pf4_identity` exit 1 at its first psql call, `/opt/homebrew/opt/postgresql@18/bin/psql` (a Mac path absent on this cloud copy). Both left to pr-suites on GitHub's runners.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: exit 0 (413 = 413).

Mutation: j_20.ts the lower plan's case limits back to 0 (with the load awaited at W9) -> W9 "a lower plan that breaks no limit is booked" and three W10 checks fail (62 PASS 4 FAIL, exit 1) — the fail-first run above
Duplicate check: searched open PRs and remote branches for QA1085 / QA-1085, `qa/BUGS.md`, BACKLOG; none (QA-1085 row only).
Docs read: none (no new library API)

On the demo: nothing changes on :4400 (a test-only change); the j_20 walk's proof is the item-proof run.
Cost: US$0. Context share: small.

## Questions
None.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKov3aZDpoAwgdZkGhME
