**What and why.** Item R1.36 ("Simple automation, message many with consent"), backlog row FO-12s (screens), brief from Lead 26 (5 Dec). qa (3 Dec): R1.36 is engine only, nothing a person can reach. FO-12b/c (#4964) gave the recipes and Message many APIs; FO-10 gave the assignment rules API. This PR is **concept first** (skill screen-concept): the concept, its board and the fresh challenger's report, for the tech lead's approval on this PR (no board, P-223 (4)). No app code yet.

**Concept:** `product/screens/fo-12s-automation/concept.md`, board `design/board.html`, challenge `challenge.md`.
Screens proposed: Settings › Follow-ups (recipe on/off with the count said before switching off; per-step Send automatically / Ask me first / Off), Add to follow-up and Enrolled in on lead and prospect pages, Message many dialog from the Leads list (preview with counts and names by skip reason, then Send) and its results page with Cancel, Settings › Lead assignment (FO-10's rules).

**Plan.** concept → fresh challenger → tech lead approves here → build in two PRs (Question 3): (A) Message many + Add to follow-up + Enrolled in; (B) Follow-ups page + assignment + `tests/journeys/j_36.ts`. All new files under `web/src/modules/front-office/automation/` and `tests/check_fo12s_automation_browser.ts`; one mount line each in `routes.tsx`, `leads-page.tsx`, `lead-page.tsx`, `prospect-page.tsx`.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md, open PRs (automat, FO-12, PF-20, message many, R1.36, follow-up, assignment), main's web/src (no call to automation/, message-many, assignment-rules, lead-sharing), qa/BUGS.md; none.
Waits on: FO-12b, FO-12c (merged #4964), FO-10 (parts 1-2 on main), FO-4 (on main): all met, so the assignment panel is in scope.

**Done when**
* R1.36's three clauses can be walked by a person: a recipe sends at its time only to people with the purpose's consent (J1); Message many skips and counts those without (J2); switching a recipe off stops queued sends (J3): `tests/check_fo12s_automation_browser.ts`, passing twice.
* keyboard-only and axe-core clean at 375/1024/1440 in the same suite.
* `tests/journeys/j_36.ts` written, or its gap named.

Stop after 3 tries on the same test, then ask the tech lead.

Mutation: none yet (concept only; no app code in this PR so far)
Explainer: none (concept records only)

**Checks.** Concept-only so far: no suites selected.
**On the demo:** nothing yet (concept only).
**Cost:** US$0. Live AI off.
Docs read: none (no new library API)

**Questions for the tech lead** (concept §7, recommendation first)
1. On/off lives on the Automatic messages page (AG-2-31 rule 1, AG16-11; PF-20s owns it). Recommend: FO-12s builds the recipe rows as one component in front-office/automation/, shown at Settings › Follow-ups now; PF-20s mounts the same component later, so there is never a second switch.
2. No "Message many" template use exists yet (AG-2-90 rule 2). Recommend: pick any published email template or "Write my own", editable, labelled Sample.
3. Recommend the two-PR split above.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTWEkhKFacMS7WdA9X
