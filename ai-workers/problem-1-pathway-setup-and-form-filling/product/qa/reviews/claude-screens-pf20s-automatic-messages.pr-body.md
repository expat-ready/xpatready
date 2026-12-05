Stage: CHECK (round 3, allowed by the tech lead: reviewer approves 3a4e7fe0d; breaker 0 Major; gate lines staged for the tech lead).

**What and why.** Item R1.36 ("Simple automation, message many with consent"), backlog row PF-20s part 1 (the Automatic messages page and Advanced → Timings). qa (3 Dec) found R1.36 engine only: nothing a person could reach. PF-20 (#3646, #4641), FO-12b/c (#4964) and PF-19s (#3179) are on main. The concept and an independent challenge were approved by Lead 26 on this PR at 3c99ec0a9d (P-223 (4)): Ask me first shown but not selectable; the row split into PF-20 part 2 (runtime: list, approve, skip held messages) and PF-20s part 2 (Ask me first live, Approvals waiting, going-cold and Message many timings); three wiring edits allowed.

**What changes** (web only; no server, schema or contract change: FO-12b's routes as they are)
* New `web/src/modules/platform/automation/`: `contract.ts` (shapes; the row's choice derived from the stored state; the timing sentence; wait drafts and their checks), `automatic-messages-page.tsx` (My account › Automatic messages), `timings-page.tsx` (Advanced › Timings).
* One line each: `platform/routes.tsx` (two routes), `platform/account-sections.ts` (menu entry, `agent/template:configure`), `platform/settings/advanced-page.tsx` (a Timings link for holders of that key).
* `tests/check_pf20s_automatic_messages_browser.ts` (J1–J6); `web/src/MODULE.rows/PF-20s.md`; `qa/built/PF-20s.md`; `screens/R1.36-PF-20s/` (concept, board, challenge, build notes).

**Plan** (as built): concept → challenge → Lead's approval → contract → the two pages → wiring → browser check → mutations → reviewer (Opus) and breaker → fixes with fail tests → second fresh-copy run → gate lines staged.

**Done when**
* the concept's journeys (J1–J6) pass keyboard-only, with axe-core clean at 375/1024/1440 (`tests/check_pf20s_automatic_messages_browser.ts`);
* switching a message Off stops its queued sends (J2 in the browser; `check_pf20_engine` DW4 underneath);
* the browser suite passes twice on fresh isolated copies; the reviewer approves.

Stop after 3 tries on the same test, then ask the tech lead.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md, open and closed PRs (`PF-20s`), remote branches (`pf20`, `automat`), `web/src/modules/platform/` on main 089c78936; none (only the backlog row; PF-19s is done, #3179).

Docs read: none (no new library API: React, React Router, TanStack Query and the team's Dialog as already used in the Advanced and Templates pages)

Mutation: the Off dialog skipped (`if (r.running > 0 && r.on)` → `if (false)`) -> check_pf20s_automatic_messages_browser stops at J2 "the dialog first" (22 passed, exit 1)
Mutation: the wait-order check removed in `waitProblems` -> check_pf20s_automatic_messages_browser stops at J4 "30 minutes for message 2 … refused" (33 passed, exit 1)
Mutation: Send automatically no longer sets steps AUTO (`filter((x) => x.mode !== "AUTO")` → `filter(() => false)`) -> check_pf20s_automatic_messages_browser stops at J3 fail-path "sets that step AUTO" (15 passed, exit 1)

Explainer: none (a settings screen; the page's own lines explain each choice)

**Checks** (each exit 0 unless said; live AI off. **Two fresh isolated copies at 3a4e7fe0d, each started and stopped in one command: `screens_pf20s_b` :4675 52/52 and `screens_pf20s_c` :4676 52/52**; working copy :4671; `run-suites.sh --changed` chose 349 suites because `account-sections.ts` is read by the shell, so only the touched files' suites ran here, the PR's check runs the rest): `check_pf20s_automatic_messages_browser.ts` 52/52 · `check_pf121_switches_browser.ts` 35/35 (Advanced) · `check_pf1_module_routes.ts` 28/28 · `tsc -p web` · eslint on the changed files · `graph.mjs --check` exit 0 · `count-any.mjs` 413 = base · `module-cards.py pr`: fails only on main's own `api/src/MODULE.cases.md` (41 lines, Pre-existing).

**Reviews:** round 1 on 0a879b8c5: reviewer Changes (3 Important), breaker 4 Major, 4 Minor; all fixed in ca02332fc with fail tests (answers: comment 7434363492). Round 2 diff-only on ca02332fc: reviewer Block on one test finding (journey 8.5/10, pass), breaker 1 new Major (stale Timings order), 2 Minor; all fixed in 3a4e7fe0d with fail tests, plus a mutation back to position order caught (answers and the question: comment 7434493974). Gate lines staged in `qa/reviews/claude-screens-pf20s-automatic-messages.pr-comments.md`.

Mutation: the save plan back to position order (`savePlan` returns `idx`) -> check_pf20s_automatic_messages_browser fails "J4 fail (review r1 I2, r2 finding 9)" (stored 4320,2880; 51/52, exit 1)

**Round 3** (diff only ca02332fc..3a4e7fe0d, allowed in comment 7434719383): reviewer approves, 0 Important, 2 Nit; breaker 0 Blocker, 0 Major, 2 Minor (one the same as Nit 11). Left for PF-20s part 2: a refused Save moves focus off the button (R3-1), a failed re-read is shown on message 1's field (Nit 11 = R3-2), no line saying a wait was changed elsewhere (Nit 12). The server-side order guard goes to PF-20 part 2 (tech lead).

**After the gate lines:** CI `parts (4)` found the new menu entry between Templates and Import, which `check_pf10s_import_browser` (BR-5) forbids; the entry now sits after Import (one line in `account-sections.ts`); PF-10s 21/21, PF-20s 52/52.

**Questions:** none open. Questions 1–3 of the concept were answered by Lead 26.

On the demo: My account › Automatic messages (Owner or Admin): switch No-show recovery to Send automatically, then Off; Change timings opens Advanced › Timings for that message.
Cost: US$0. Live AI and live sending off.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSsBJekeMBj6U9oLNV
