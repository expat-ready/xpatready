**new screen part (the team page's person panel: Deactivate with the hand-over); no new route; no migration.** R1.75 "My Tasks, Unassigned and handover on screen and API", part p5b, the last part of the shape (`product/screens/tk-tasks/shape-r175.md`, p5). Completes: R1.75

**What and why.** PF-29e (on main) taught the server to hand a leaver's open tasks over in the same step as the deactivation. Until now the screen had no way to ask for it, so the tasks stayed with an inactive person. With this PR, the Owner or Admin who deactivates someone sees that person's open tasks and says where they go (BR-13).

In plain words:
* **Deactivate** on a person who has open tasks now says "<name> has 5 open tasks.", lists the first ones by title, and asks **Give their open tasks to** one active colleague. The list comes from the server: never the leaver, never a suspended person.
* Two ways on: **Reassign and deactivate**, or **Deactivate and leave them unassigned**. The toast says what the server did: "<name> is deactivated. 6 open tasks moved to <colleague>.". The number is the server's, so a task opened while the dialog was open is counted too.
* Done and cancelled tasks keep the leaver's name ("Done and cancelled tasks keep <name>'s name.").
* A person with no open task gets today's dialog (reason only). A task given to them while that dialog is open still goes to Unassigned tasks, and the toast says so.
* **Reassign** with no one chosen is stopped on the picker, with the cursor there. If the server refuses the colleague (e.g. suspended meanwhile), its words show on the picker: nothing changed, and no one is left chosen.
* **"Confirm it's you"** (an old sign-in) keeps the choice: after signing in again, the same request, choice included, is sent once more. If that re-sent request is refused, the dialog opens again with the reason kept and the refusal on its field.

**Explainer** (new screen part)
* **What changed:**
  * `web/src/modules/platform/tasks/deactivate-dialog.tsx` (new), used by `staff/person-panel.tsx`'s Deactivate.
  * `tasks/contract.ts` has `OpenTasks` and the toast words.
  * The shared `Dialog`'s footer now wraps when its buttons do not fit on one row. Before, they were clipped: Cancel was off screen at 375 px.
* **Why:** PF-29f (concept r2.1 BR-13, S6; AG-13-63) on PF-29e's `GET /platform/staff/:id/open-tasks` and `POST /platform/staff/:id/deactivate {reason, tasks}`.
* **What could break:**
  * Deactivate now always sends `tasks` ("unassign" when nothing was listed). With no open task the server moves none, as before.
  * Other dialogs' footers wrap only when their buttons do not fit. The reviewer checked case-decision, add-to-structure and add-lead-panel.

**Plan (done).**
1. Step 1: `deactivate-dialog.tsx`, the contract's words, and the person panel's toast with the server's `tasksMoved`. `tests/check_tk8_deactivate_handover_browser.ts`.
2. Step 2: journey `tests/journeys/j_75.ts` (R1.75 end to end), `product/qa/built/R1.75.md`, and the module row `web/src/MODULE.rows/PF-29f.md`.
3. Round 2 (05456fa82), from review r1 (I1, I2, nit 3) and break r1 (M1 to M3):
   * the footer wraps;
   * TK8-1 adds a 6th task after the dialog read 5;
   * a refused colleague is no longer kept chosen;
   * no task at open still sends "unassign";
   * a refused re-send opens the dialog again.

**Done when** all of these hold:
* `tests/check_tk8_deactivate_handover_browser.ts` passes on an isolated copy. It covers BR-13 with a pass and a fail each (reassign, leave unassigned, none listed, "Confirm it's you", a refused colleague, a refused re-send), plus keyboard, axe-core 0 serious and 1440/1024/375 px with every button inside the dialog.
* Journey `j_75` passes through `walk.mjs`, and on GitHub in pr-suites.
* ci is green.

**Mutation:** with the dialog sending `{ reason }` only (no `tasks`), TK8-1, TK8-2, TK8-3 and TK8-4 fail. With the footer not wrapping, TK8-5 fails (7/8, buttons cut at 1440, 1024 and 375 px, run on this branch before the fix).

**Checks and results**
* `tests/check_tk8_deactivate_handover_browser.ts` on an isolated copy (`isolated.sh tk8 4808`) of 05456fa82: **9 passed, 0 failed**:
  * TK8-P1: the toast words.
  * TK8-1: 5 listed, 6 moved, done keep the leaver, one audit line each; no one chosen is stopped.
  * TK8-2: leave unassigned; none listed; a task given meanwhile is unassigned.
  * TK8-3: "Confirm it's you" re-sends the choice.
  * TK8-4: a colleague suspended meanwhile is refused on the picker, nothing moved; PF-6's reason refusal.
  * TK8-5: Tab order; axe and widths.
  * TK8-6: a refused re-send opens the dialog again.
  * No page error.
* The reviewer ran it again on its own copy (:4820): 9/9.
* `node studio/tests/journeys/walk.mjs j_75`: **12 PASS, 0 FAIL**, exit 0. W1 to W9: a lead's task due today; Home and the Tasks menu; Done; an unassigned task taken, and a second take refused with the holder's name; Unassigned cases Take it; the Owner deactivates a leaver with 3 tasks to a colleague, toast "3 open tasks moved to <name>."; axe.
* `typecheck.mjs`: web 0. eslint on the changed files: 0.

**Review rounds.**
* Round 1 on 1c54fb53c:
  * reviewer Changes: I1 the footer cut at 375 px; I2 no test proved the toast's number is the server's; nits 3 and 4; one pre-existing.
  * breaker: M1 the same footer; M2 a refused re-send after "Confirm it's you" closed the dialog and showed its words in the Roles editor; M3 a task given meanwhile stayed with a person whose dialog listed none; 4 Minors.
* Round 2 on 05456fa82: reviewer **Approve** (0 Important, 0 Nit). Records: `screens/tk-tasks/review-p5b-r1.md`, `break-report-p5b.md`, `journey-test-reviewer-2026-12-04-p5b.md` (journey score 9/10).

**Said, not cut silently**
* Review nit 4: when nothing was listed, the toast says "… moved to Unassigned tasks" (the tab's name). The concept gives no words for that case.
* Not fixed here, for a follow-up row (`break-report-p5b.md`):
  * Escape leaves the focus on `<body>` (pre-existing: PF-6's other dialogs do the same).
  * The reason box counts characters as the browser does: 100 emoji, while the server allows 150.
  * Escape during a send lets the person open the dialog again; the first request's 409 is not shown.

On the demo: Team → a person → Deactivate, on someone with open tasks.
Cost: US$0 (no model call; live AI off).
Docs read: none (no new library API).
Duplicate check: searched BACKLOG*.md, open PRs and `main`. No other hand-over dialog. The only other R1.75 PRs are expat-ready/xpatready#4799 (p4) and expat-ready/xpatready#4815 (p5a), both merged before this one.
Card unchanged: web/src/MODULE.md itself (row file `MODULE.rows/PF-29f.md` updated instead, P-712).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqVk5cMVS4rpmUJLka

Hand-over (branch claude/bold-lovelace-cdm5l8): p5b built, reviewer Approve at 05456fa82 (round 2), check_tk8 9/9, j_75 12/12, body passes pr-body-check; the branch also holds p4 (#4799) and p5a (#4815) by merges and main up to 44ad507fb; next step: after #4799 and #4815 merge, merge origin/main into this branch, re-run check_tk8 and walk.mjs j_75, open the draft PR with this body (title "screens: R1.75 p5b (PF-29f) — Deactivate hands over the leaver's open tasks (BR-13), journey j_75"; drop this line), post the Reviewer line (a pure-merge/delta review since 05456fa82), mark ready, j_75 must pass in pr-suites; head 988e47d96c2fe7013be1eab1343d00eb8d88468c
