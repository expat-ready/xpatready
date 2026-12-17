Title: runtime: RESET-SIX-TIMING — Reset to the six reads each form once, ahead and in parallel, and looks at its runs every 50 ms (first reset 16.2 s → 10.8 s)

**RESET-SIX-TIMING (Lead 5's rows, 17 Dec; #7425 part 17, #7442), runtime lane.** `POST /api/demo/reset-to-six` sat at the 30 s request limit of the 52 checks that call it (25.4 to 33.3 s in CI). No schema, no migration, no shared contract changed; `api/src/studio.ts` untouched. Live AI off, US$0.

## Explainer
Where the seconds went (first Reset to the six on a fresh isolated copy, main 76fb8f560f, this runner): 16.2 s in all = the wipe 0.3 s + the Sample firm's front office, seeded the first time only, 3.3 s + the six's load 12.4 s. Of the load: form identity 2.8 s, **form read 4.0 s** (`tools/read_form.py` run 36 times for 19 forms, one after another, ~0.1 s each), **form finder replay 2.0 s** (5 short runs, each waiting for a whole 400 ms look), field-map replay 2.4 s, the rest about 1 s.

What changed:
* `api/src/demo-read-ahead.ts` (new): at the start of the six's load, every official form it will read is read ahead, at most 3 at a time (cores − 1, at most 4) and once per file. Only a file whose inventory is already in `p1/inventory` is read ahead: there `read_form.py` re-derives the inventory and compares it, writing nothing, so its answer depends only on the file and the inventory. A file with no inventory yet is never read ahead (the reader would write one) and is read when the load reaches it, as before. Answers are forgotten when the load ends.
* `Sources.read` (`api/src/sources.ts`, one line): for an official file it takes the answer read ahead during a load; otherwise (or if the read ahead failed) it runs the reader itself as before. An approved-in-product form is unchanged.
* `Demo.loadSix` starts the read ahead and ends it in a `finally`; `Demo.settled` looks at a background run every 50 ms (`SETTLED_POLL_MS`, was 400 ms).

What could break: nothing a person sees. The same rows, words and files: a fresh copy's database after Reset to the six on main and on this branch, ids, times and durations taken out, differs only in the UUID-fed plan checksums, the time-named merged-run file, one timer-driven `platform.demo.inbox` line (the demo inbox's own poll) and the fingerprint count (3665 vs 3664: this PR's new source file). The read ahead adds up to 3 short Python processes at once during a load; `settled` queries one row every 50 ms while it waits.

## Plan
1. Time the reset step by step (temporary timing lines, not committed). 2. Read each form once, ahead, only where nothing is written; look at runs every 50 ms. 3. The check, a mutation, three fresh timed runs, the board compared with main's. 4. Step 4's checks; a fresh reviewer on the exact head; `.approve` staged last.

## Done when; stop after 3 tries
* **The first reset of a fresh firm is under 20 s in three fresh runs, with the board unchanged:** three fresh isolated copies, first Reset to the six each, times below; `check_reset_six_timing.ts` step "the first Reset to the six on a fresh copy ends in under 25 s" PASS and "every form read the six recorded is the reader's own answer for that file, word for word" PASS; the database comparison with main above.
* **A file with no inventory is never read ahead (nothing written early):** steps "a file with no inventory yet (the checklist IMM 5483) is never read ahead" PASS and "no inventory in p1/inventory was written or changed" PASS.

Mutation: the inventory filter removed from `readableAhead` -> "RESET-SIX-TIMING fail: a file with no inventory yet (the checklist IMM 5483) is never read ahead" FAIL and "during a load, the files read ahead are listed (only the form)" FAIL; the mutated read ahead also wrote `p1/inventory/imm5483e.inventory.json` (removed), which is exactly what the filter prevents.

## Checks and results
* Three fresh runs (isolated copies, each started and stopped in the same command, first Reset to the six): **11.5 s, 10.9 s, 10.8 s** (main's code on the same runner: 16.3 s, 16.2 s, 16.2 s). Later resets on the same copy: 7.7 s and 7.6 s (main: 13.1 s, 12.8 s).
* `check_reset_six_timing.ts` on a fresh isolated copy: 13 passed, 0 failed, exit 0 (first reset 10.8 s); after the round 1 fixes 15 passed, 0 failed, exit 0 (11.1 s).
* `run-suites.sh --changed origin/main..HEAD` selects ALL (827: `demo.ts`, `sources.ts` are shared), so the touched paths' suites ran by their usage lines (`--only`), exit 0: check_reset_six_timing.ts 13/0, check_d1_reset_to_six.ts 26/0, check_aud1a_insert_only.ts 42/0, check_ir2c_demo_front_office.ts 25/0, check_c117_intake_edition.ts 20/20, check_forms_c117_part_b.ts 20/20, check_forms_p80_guard.ts 44/0, check_forms_c34_ai.ts 87/87, check_c38_completeness.ts 24/24, check_as1c_express_entry_cited.ts 22/0. The PR's GitHub check runs the rest.
* After merging origin/main (77f9205bf9): the same ten suites again, exit 0 (check_reset_six_timing.ts 15/0, check_aud1a_insert_only.ts 49/0, the rest as above); graph exit 0; any 413 at base 413.
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base 413. eslint on the four changed code files: exit 0. `module-cards.py tree`: 40 FAIL lines, the same as on main (none for this PR's files).
* Walk: nothing visible changes (the same reset, faster), so there is no new screen journey to walk at 1440 px.

## Review
* **Round 1** (fresh `screen-reviewer`, whole head 98f675c68c; its own run 13/0, exit 0, first reset 11.3 s): **Approve**, 0 Important, 2 Nits. No breaker: no screen, money, permission or schema change.
  * Nit 1 (the module comment said "24 forms 41 times"): fixed in the next commit, "19 forms 36 times" as the check asserts.
  * Nit 2 (reads still waiting their turn started after their load ended): fixed in the next commit: a turn that comes after its load's end starts no reader and rejects, so a read of that file runs the reader itself (`readForm`'s fallback). New pass steps: "a read ahead whose load ended before it started gives the reader's own answer" and "the last load's end forgets every answer" (they prove the answer and that nothing waits forever; the saving is CPU only, so they also passed before the fix). The check after the fix: 15 passed, 0 failed, exit 0, first reset 11.1 s.
  * The reviewer's questions (CI timing not measured inside a busy part; the 25 s limit; the front office's 3.3 s) are the same as below.
* **Round 2** (the same reviewer, diff since 98f675c68c, head 4bcaa9b512; its own run 15/0, exit 0, first reset 13.6 s): **Approve**, both Nits fixed, no new finding. The next commit adds only this record (the review file and this body); the reviewer confirms that head before the `.approve` is staged.
* Three more fresh first resets on 4bcaa9b512 (after merging main): 13.4 s, 11.9 s, 11.1 s.

## Questions
* The check fails at 25 s, not 20 s: CI parts run several copies at once (that is where 25 to 33 s was seen), and a check that fails on a slow shared runner would hold the queue on a time the callers' 30 s limit still meets. The 20 s target is proven by the three fresh runs above. Recommendation: keep 25 s in the check (`RESET_SIX_LIMIT_S` sets it); say if you want 20.
* Not changed: the front office's first seed (3.3 s, first reset only): it waits on the outbox's own 0.5 s mail poll for the sign link and the code; cutting it touches the jobs queue, beyond this row.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (RESET-SIX-TIMING, reset-to-six timing, read ahead), open PRs (#7464 RESET-POLL-WINDOW, this lane's, touches `api/src/demo.ts`'s wipe and poll hold, not `loadSix` or `settled`; none touches `sources.ts` read or a read ahead), main's code (`readForm`, `SETTLED_POLL_MS`) and qa/BUGS.md; none.

Docs read: none (no new library API; `node:os` `availableParallelism` is Node's own, Node 24)
Card unchanged: the demo card's `paths:` already claims `demo-read-ahead.ts`; its entry point and test are in `MODULE.demo.rows/RESET-SIX-TIMING.md`.

On the demo: http://localhost:4400 › Demo › Reset to the six: the same six combinations, forms and proposals, about a third faster.

Cost: US$0. Context share: about 45%.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
