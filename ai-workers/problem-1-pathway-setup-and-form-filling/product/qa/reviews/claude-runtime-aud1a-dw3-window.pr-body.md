Title: runtime: AUD1A-DW3-WINDOW — AUD-1a DW3 counts the won-prospect poll's own lines apart, with a poll tick made certain in its window

**AUD1A-DW3-WINDOW (Lead 5's rows, 17 Dec; Lead 4's option 2, comment 7785343943 on #7442), runtime lane.** AUD-1a DW3 ("the reset adds only its own platform.bypass lines") races FO-8's won-prospect poll: the poll (`api/src/case-clients/live.ts`) remakes the won leads' clients the reset deleted, so its `client.created` line and its `platform.bypass` line on `cases.prospect-won.catch-up` can land in the window DW3 counts (seen twice in queue run #7467 for #7442). Tests only: no app code, no schema, no migration, no shared contract changed. Live AI off, US$0.

## Explainer
What was wrong: DW3 snapshots the platform-audit lines, runs the demo reset, then treats every new line (except a scheduled job's `job:…` line, NIGHTLY-RED-1211) as the reset's. The won-prospect poll runs on its own timer, so its lines could fall in that window too. RESET-POLL-WINDOW (#7464, open) holds the poll for the whole reset, but the window also spans the moments before and after the reset call, and the poll's first run after the hold is released makes exactly those lines.

What changed (`tests/check_aud1a_insert_only.ts` only):
* The poll's own lines are counted apart (`pollLines`), just like the job lines: `platform.bypass` on its two uses (`CATCH_UP_USE`, `LINK_WAITING_USE`, imported from their source files), and `client.created` / `client.subject_changed` written by `PROSPECT_WON_ACTOR` (`system:prospect.won`).
* The poll tick is made certain inside the window: the usage line starts the copy with `PROSPECT_WON_POLL_MS=500`, and after the reset the check waits (up to 30 s, failing loudly on time-out, never passing quietly) for the catch-up line the deleted clients call for. So every run proves the pass with a poll line in the window, not only an unlucky one.
* Three new fail steps: a plain line, a `platform.bypass` line on another use, and a `client.created` line from anyone but the poll, each put in the window alone (lines are insert-only, so later steps leave earlier strays out by id), each still fails DW3.

What could break: nothing in the app. The check takes up to 500 ms longer while it waits for the poll.

## Plan
1. Read DW3, the poll (`live.ts`, `prospect-won.ts`, `firm-scope.ts` touchFirm) and where its lines land (`platform-audit`, checked on a copy). 2. Count the poll's lines apart; make a tick certain in the window; add the fail steps. 3. Mutation; 5 fresh copies; step 4's checks. 4. A fresh reviewer on the exact head; `.approve` staged last.

## Done when; stop after 3 tries
* **A run with a poll tick in the window passes:** `check_aud1a_insert_only.ts` step "AUD1A-DW3-WINDOW setup: the won-prospect poll ran inside the DW3 window" PASS, then "AUD-1a DW3 pass (PF-12b)" PASS, on every run (the tick is waited for).
* **A stray line of any other kind still fails DW3:** the three "AUD1A-DW3-WINDOW fail: …" steps PASS.

Mutation: the poll exclusion dropped from DW3's count (`and ${notPoll}` removed from `platAdded`) -> "AUD-1a DW3 pass (PF-12b)" FAIL; 45 passed, 1 failed, exit 1 (fresh copy, poll 500 ms)

## Checks and results
* `check_aud1a_insert_only.ts` on 5 fresh isolated copies (each started and stopped in the same command, port 4432, `PROSPECT_WON_POLL_MS=500`): 46 passed, 0 failed, exit 0, all 5 runs. Before the change, on main's code, one run passed 42/0: the race is rare, which is why the tick is now made certain.
* `bash product/tools/run-suites.sh --changed origin/main..HEAD`: exit 0 (check_aud1a_insert_only.ts 46/0, check_engine.ts, check_ir12_claims.ts, check_w1_start_setup.ts, check_w1_structure.ts, check_dv_backbone_browser.cjs, check_case_engine.ts PASS; check_screen01_api.ts quarantined, P-205).
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base 413. eslint on the changed file: exit 0.
* Walk: nothing visible changes (a test), so there is no screen journey to walk at 1440 px.

## Review
* Round 1: pending (a fresh `screen-reviewer` on the exact head). No breaker: no screen, money, permission or schema change.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (AUD1A-DW3-WINDOW, DW3, won-prospect poll), open PRs (#7464 RESET-POLL-WINDOW holds the poll in `api/src/demo.ts`, a different file and a complementary fix; none touches `check_aud1a_insert_only.ts`), main's code (`notJob`, `pollLines`) and qa/BUGS.md; none.
Docs read: none (no new library API).
Card unchanged: yes; the check file already exists and is already named.

On the demo: nothing changes on a screen (tests only).
Cost: US$0. Live AI off.

## Questions
None.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
