Title: runtime: RESET-POLL-WINDOW — the demo reset holds the won-prospect poll until its closing line (AUD-1a DW3 flake)

**RESET-POLL-WINDOW (Lead 4, 16 Dec 08:5x IST; found on #7278), runtime lane.** AUD-1a DW3 failed at random (2/2 in merge batch 49694463589, 1/13 locally): the demo reset held FO-8's won-prospect poll only while it deleted, so the seeds after that (Sample firm settings, IR-2c's front office, PL-18) ran with the poll free, and a poll run in that window wrote `client.created` and its `cases.prospect-won.catch-up` line inside the reset, which DW3 reads as lines the reset added. No schema, no migration, no shared contract changed. Live AI off, US$0.

## Explainer
What was wrong: `Demo.wipe` (`api/src/demo.ts`) wrapped only its deletes in `wonPollHeld` (RESET-CASE-CLIENT, #7229). After the hold was released it still re-seeded the Sample firm settings, the front office and the bookings, and wrote its closing `reset` line. With the poll free, a poll tick could land in that window. On the Mac the seeds are slow enough that it did often; on a fast Linux runner the window is about 180 ms against a 200 ms test poll, so it landed in some resets only, which is why it was random.

What changed: `wipe` is now `wonPollHeld(() => wipeHeld(actor))`: the poll is held for the whole reset, up to and including the closing `reset` line. The deletes' own hold stays and nests inside (`hold` already nests). No seed waits on the poll (checked: `demo-front-office.ts`, `demo-bookings.ts`, `platform/identity/demo-reset.ts` never read a case client); the poll's first run after the reset makes the won prospect's client, as before. Reset to the six (`resetToSix`) and Load sample with wipe first call the same `wipe`, so their checkpoint loads run after it, with the poll free, as before.

What could break: a won prospect waits for its client for the length of the whole reset (seconds) instead of only the deletes. A reset that throws still releases the hold (`hold`'s `finally`).

## Plan
1. Bring in Lead 4's fail-first check from #7278's hand-over (`tests/check_reset_poll_window.ts`) and run it on main's code (done: it passed here over 3 resets, see below). 2. Make it fail reliably on main's code on a fast runner (done: 10 resets, and W1b from the server's own log). 3. Widen the hold (done). 4. AUD-1a 10/10 on isolated copies; RESET-CASE-CLIENT's checks; the touched suites (done). 5. A fresh reviewer and breaker on the exact head; `.approve` staged last.

## Done when; stop after 3 tries
* **W1 / W1b pass:** `tests/check_reset_poll_window.ts` on an isolated copy with `PROSPECT_WON_POLL_MS=200`: over 10 resets no poll line (W1, audit trail) and no poll run (W1b, the server log) falls inside a reset; W2: the poll runs again after each reset. Fails on main's code.
* **AUD-1a 10/10:** `tests/check_aud1a_insert_only.ts` passes 10 times on isolated copies.
* **RESET-CASE-CLIENT's checks still pass:** `check_reset_case_client_hold.ts`, `check_d1_reset_to_six.ts`, `check_pl2_golden.ts`.

Mutation: the fix itself reverted (demo.ts at main 4441a1af8c) -> W1 FAIL (resets 3 and 10 have a catch-up line inside), W1b FAIL (resets 3, 5, 6, 10 have a poll run inside a 356–401 ms window), W2 FAIL (a client made inside the reset leaves nothing to remake after it); 0 passed, 3 failed, exit 1

## Checks and results
* Fail-first, as Lead 4 wrote it (3 resets): on this runner it **passed on main's code** twice (3 and then 10 resets with only W1), because the free window is about 180 ms; so I added W1b (each poll run logs one `platform_bypass` line on its catch-up use, written whether or not it finds work) and raised the count to 10 (`RESETS=` overrides).
* On main's code (demo.ts reverted), 10 resets: 0/3, exit 1 (the mutation line above). With the fix: 3/3, exit 0.
* **AUD-1a 10/10:** `check_aud1a_insert_only.ts` on 10 fresh isolated copies (each started and stopped in the same command, port 4432): 42/0, exit 0, every run (40–43 s each).
* **RESET-CASE-CLIENT's checks:** `check_reset_case_client_hold.ts` 7/7 exit 0; `check_d1_reset_to_six.ts` 26/0 exit 0 (isolated, 91 s); `check_pl2_golden.ts` 41/0 exit 0 (isolated, `PLATFORM_IDENTITY=local`, 519 s).
* `run-suites.sh --changed origin/main..HEAD` reaches nearly every suite (`api/src/demo.ts` is shared: every browser suite reaches it through `/demo/reset-to-six`). Per `/next` §4 only the touched and nearest suites were run here; pr-suites runs the rest.
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base 413. eslint clean on both changed code files (exit 0). `tsc --noEmit -p api/tsconfig.json`: no error in them.

## Review
* **Round 1** (fresh `screen-reviewer`, whole head af361dcbaa, after merging origin/main and re-running the row's check: 3/3, graph exit 0, any 413 at 413): **Approve**, 0 Important, 1 Nit. No breaker: no screen, money, permission or schema change.
  * Nit 1 (the check's header said W1 fails on main; on a fast runner it fails only in some runs): fixed in 622bc5a6d0. The check re-run on it: 3/3, exit 0; eslint exit 0.
  * The reviewer could not start its own copy (my four copies were still up: my EXIT traps used a relative path after `cd studio`); they are stopped, and the re-run uses an absolute path.

Duplicate check: searched BACKLOG.md (RESET-POLL-WINDOW, wonPollHeld, the won-prospect poll, DW3), open PRs (none touches `api/src/demo.ts`; none names the row), main's code (`wonPollHeld`, `ProspectWonPoll.hold`, `check_reset_poll_window`) and qa/BUGS.md; none.
Docs read: none (no new library API).
Card unchanged: no; `MODULE.demo.rows/RESET-POLL-WINDOW.md` names the entry point and the test.

On the demo: nothing changes on a screen. On :4400, Demo › Reset writes no client or catch-up line between its start and its closing line; the won prospect's client appears a poll later, as before.
Cost: US$0. Live AI off.

## Questions
None yet.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
