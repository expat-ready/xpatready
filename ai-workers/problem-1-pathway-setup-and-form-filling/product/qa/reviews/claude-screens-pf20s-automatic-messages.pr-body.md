Stage: DESIGN (concept and challenge, records only). No app code yet.

**What and why.** Item R1.36 ("Simple automation, message many with consent"), backlog row PF-20s (the Automatic messages page and Advanced → Timings). qa (3 Dec) found R1.36 is engine only: nothing a person can reach. PF-20 (#3646, #4641), FO-12b/c (#4964) and PF-19s (#3179, the Templates screens) are on main, so this row can start. Per the brief (Lead 26, 5 Dec) and P-223 (4) there is no board: this draft PR carries the concept and an independent challenge for the tech lead to approve before the build.

**Files in this stage:** `product/screens/R1.36-PF-20s/concept.md`, `design/board.html`, `challenge.md`.

**Plan** (after approval): `web/src/modules/platform/automation/` (contract, Automatic messages page, Timings page) on FO-12b's existing routes; three one-line wiring edits (routes, menu, a link on Advanced: concept §2, Question 3); `tests/check_pf20s_automatic_messages_browser.ts` J1–J6; walk at 1440; reviewer (Opus) and breaker; at most two rounds.

**Done when**
* the concept's journeys (J1–J6) pass keyboard-only, with axe-core clean at 375/1024/1440 (`tests/check_pf20s_automatic_messages_browser.ts`);
* switching a message Off stops its queued sends (J2 in the browser; `check_pf20_engine` DW4 underneath);
* the browser suite passes twice on fresh isolated copies; the reviewer approves.

Stop after 3 tries on the same test, then ask the tech lead.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md, open and closed PRs (`PF-20s`), remote branches (`pf20`, `automat`), `web/src/modules/platform/` on main 089c78936; none (only the backlog row; PF-19s is done, #3179).

Docs read: none (no new library API; concept stage)

Mutation: none yet (concept stage; the build adds them)

Explainer: none (concept stage)

**Questions** (for the tech lead; recommendation first; full text in concept §7)
1. "Ask me first" and "approvals waiting" have no backend (PF-20 part 2 not built). Recommend: ship Send automatically and Off live, Ask me first shown but not selectable; new rows PF-20 part 2 (runtime: list, approve, skip) and PF-20s part 2.
2. Going cold and Message many's limit have no settings route. Recommend: a small runtime row; PF-20s part 2 adds them to Timings.
3. Three one-line wiring edits outside the row's folder. Recommend: allowed.

On the demo: nothing yet (concept stage).
Cost: US$0. Live AI off.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSsBJekeMBj6U9oLNV
