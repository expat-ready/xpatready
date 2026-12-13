Title: runtime: CP1-PORTAL-Q (R1.62, GJ10) — a signed-in client's "To answer" to-do opens the case's family-link questionnaire, no new flow

**What and why.** This is GJ10's questionnaire door (R1.62, client portal; CP-1-45, CP-1-103; CP1-D9; QD-21 A7). On portal Home, a "To answer" to-do opened only its case's page, which said "answer on your secure link". The principal has no token link: the family link is the case's runtime client login (`x-actor`), and a portal session did not carry it. Lead 18 on #6716 (yes to both questions; #6627 Q1 (b)): no raw token stored, no link emailed or superseded.

**Plan (as built).**
1. The runtime module accepts a portal session on the family-link questionnaire, through its public interface only. After the portal's own checks (the client's own case, its portal switch on, open), the session is let in as the case's own family-link login (`runtime_case.client_actor_id`). The existing `Runtime` methods then do every read and save with that login, so the tabs, the privacy rules and the write rules are the family link's own.
2. `portal-todos.ts` gives a "To answer" to-do this door (`door: "questions"`).
3. The portal draws the family link's own screens (`Sqr`) on a portal page, at the to-do's part.

**What changed.**
* `api/src/portal-questionnaire.ts` (new), with `features/portal-questionnaire.ts`:
  * `PortalQuestionnaire.familyLogin`: `ClientIdentity.case` (the one 404 for another client's or firm's case or a malformed id), then portal off or closed → the one 404, then the case's client login (a simulated client by construction: `createCase` refuses any other; anything else stays the 404).
  * Doors under `/api/portal/cases/:id/` (`@PortalClient`), each a call to `Runtime`'s public method with that login:
    * `GET questionnaire` (always the client's SQR view, never `?mode=agent`);
    * `PUT answers/:subject[/:relation]/:field`;
    * `POST answers/:answer/reconfirm`;
    * `POST groups/:subject[/:relation]/rows`, `DELETE …/rows/:row`;
    * `PUT groups/:subject[/:relation]/:group/none-apply`.
  * Nothing is minted, stored, emailed or superseded. An adult's own link (`/api/link/*`) and its session are untouched.
* `api/src/portal-todos.ts`, `contracts/portal-todos.ts`: a "To answer" to-do carries `door: "questions"` (an optional field; the to-do tests are unchanged and pass).
* `web/src/modules/portal/questions-page.tsx` (new) and its route `/portal/:firmKey/cases/:id/questions` (`routes.tsx`):
  * The family link's wizard (`Sqr`) with a portal transport (`QuestionnaireIo` mode `"portal"`). Every call goes through `portalApi`, so it never uses `lib/api.ts` or `x-actor` (web-shell card's portal invariant).
  * `?todo=<id>` finds the to-do's part the way the family link's Still needed "Open" does (person and part title), then replaces the address with `?part=N`.
  * A 404 draws the portal's "We can't find that case".
* `web/src/modules/portal/home-page.tsx`: the link only. A "To answer" to-do links to `…/questions?todo=<id>`; others still link to the case page. The zod schema keeps `door`.
* `web/src/runtime/questionnaire.tsx` (the shared wizard), small:
  * `QuestionnaireIo` gains mode `"portal"` and an optional `reconfirm`. "Check what your case officer recorded" now saves through the transport, not always `/runtime/*`.
  * The people's link lines ("Send to …") and the hand-off show on the family link only (`io.mode === "client"`). In portal mode a private adult is still their progress only, from the server's `private_people`.
* Module card rows: `api/src/MODULE.cases.rows/CP1-PORTAL-Q.md`, `web/src/MODULE.rows/CP1-PORTAL-Q.md`.
* Not touched: `api/src/front-office/signing/` (CP1-PORTAL-SIGN comes next, on the same `portal-todos.ts`). No migration.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, open PRs and remote branches (GitHub API, 13 Dec), and main's code (`portal-questionnaire`, `/portal/cases/:id/questionnaire`, `door`); none (only the row itself and #6716's body).

Docs read: none (no new library API: NestJS decorators, React Router `useSearchParams` and TanStack Query `useQuery` as already used in these files).

Done when (the row), status of each condition:
* `tests/check_cp1_portal_q.ts` and `tests/check_cp1_portal_q_browser.ts`, each with a pass and a fail:
  * a signed-in Sample client opens a "To answer" to-do and lands on the same wizard tab the family link opens; an answer saved there shows on the case's Still needed read (pass): ✔ (Q3, Q4; B2, B3)
  * another client's case, a case with the portal off, and a closed case → the portal's one 404 (fail): ✔ (Q1, Q5, Q8; B5)
  * a private adult's tab (QD-21 A7) shows the principal's portal session only the count, as on the family link: ✔ (Q6; B4)
  * an adult's own-link session is not widened by the portal: ✔ (Q6)
  * the family link and an adult's own link still open, and no email is sent: ✔ (Q7; browser: no outbox, email, demo message or person_link row)
* `tests/check_cp1_portal_todo.ts` and `check_cp1_portal_todo_browser.ts` pass unchanged: ✔ (20/20, 14/14)
* breaker run (permissions): ✔ `Breaker: Approve 5ed059ab4a…` (two Minors, below).
* reviewer Approve on the head; PR labelled: round 1 `Changes` (I1 fixed, below); round 2 pending.

Stop after 3 tries on any failing step. Used: `check_cp1_portal_q.ts` 1 (passed first run; widened for review I1, passed first run); `check_cp1_portal_q_browser.ts` 2 (the first run's one failure was the test's own expectation: a one-question to-do's title is "<part>: <question>", the heading is the part's title).

## Checks and results (code head d931e47d40; after review round 1, see below)
Each on a fresh isolated copy (`zsh studio/tools/isolated.sh <name> <port> start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local`), never :4400:
* `tests/check_cp1_portal_q.ts` (cp1q 4436): exit 0, **26/26**.
* `tests/check_cp1_portal_q_browser.ts` (cp1qb 4437): exit 0, **18/18**. axe WCAG 2.2 A/AA clean on the part and the overview at 375 and 1440 px, no sideways scroll; the portal pages call only `/api/portal/*`, never with `x-actor`; no page error.
* `tests/check_cp1_portal_todo.ts` unchanged: exit 0, 20/20.
* `tests/check_cp1_portal_todo_browser.ts` unchanged: exit 0, 14/14.
* `npm run typecheck`: no new type errors (15 known on main, 0 new).

**Screenshots.** The browser check writes `product/screens/CP1-PORTAL-Q/screenshots/cp1-portal-q-part-{375,1440}.png` and `cp1-portal-q-overview-{375,1440}.png` (deviceScaleFactor 2). They are git-ignored (`.gitignore`, P-674); rerun the check to see them. Before: a "To answer" to-do opened the case page, with "answer on your secure link" and no door. After: it opens its own part of the questionnaire in the portal's frame.

**On the demo:** sign in to the client portal at `/portal/sample-firm` as a Sample client whose case has the portal on. Under "To do", open a "To answer" to-do: its part of the questionnaire opens. Answer it, press "Save and continue", then go back to the case: the item has left "Still needed".

Not the item's last PR: R1.62 stays open until CP1-PORTAL-SIGN and CP1-PORTAL-PAY, so there is no `Completes:` line. `qa/built/CP1-PORTAL-Q.md` names what a person can now do.

**Mutation.** Run by hand for review I1. One route's own check was removed (`relativeAddRow` acting without `this.as`). `check_cp1_portal_q.ts` then failed 3 checks (Q5 another client, Q8 switched off, Q8 closed: the route answered 201). Restored, it passed 36/36. An earlier ten-route loop aimed at placeholder rows and relatives was **not** caught by this mutant (the runtime itself refused the made-up targets with 404), so the loop now aims at real rows, a real relative and real lists.

Cost: US$0, no live AI. Context share: about 45 %.

## Questions for the tech lead
1. **Who an answer is recorded as.** A portal answer is stored exactly as the family link's (the case's client login `user-P`, channel `questionnaire`), because the portal session is let in as that login. No audit line names the portal session's `person:<fo_person id>`. Recommendation: keep it for this row (the row says no new flow). If the founder wants the portal named on the answer, that is a follow-up row inside runtime's Writer.
2. **The family link's "Send to …" and hand-off are not offered in the portal** (no email from the portal, Lead 18). The client still sends an adult's link from the family link. Recommendation: keep it so; a portal "Send to …" would be its own row.

## Review round 1 (screen-reviewer at 5ed059ab4a: Changes; screen-breaker at 5ed059ab4a: Approve)
Files: `product/screens/CP1-PORTAL-Q/review.md`, `journey-test-reviewer-2026-12-13.md` (journey score 9.5/10), `break-report.md`.

Reviewer:
* **I1 (Important): 8 of the 10 new doors had no refusal test.** Fixed in the round-2 commit. `check_cp1_portal_q.ts` (36/36):
  * Q5 and Q8 call all ten routes for another client's session (404), no session (401), a portal-off case (404) and a closed case (404), each at a real target.
  * Q4b passes: add row (the principal's and a relative's list), remove row, "none of these apply", an answer about a relative; reconfirm reaches the runtime's own 409.
  * Q6: a list row on the private adult is 403.
  * Mutation proof: above.
* **N1:** the portal overview reads "Your questions", not "Client questionnaire". Fixed (`questionnaire.tsx`, portal mode only).
* **N2:** `familyLogin` reads only `client_actor_id`, not the whole case. Fixed (`portal-questionnaire.ts`).
* **N3:** the portal overview names the case by its case number, as Home and the case page do. Fixed (portal mode only).
* **P1 (Pre-existing):** the runtime never refuses a save on a closed case. Same as breaker m1; proposed row below.

Breaker (permissions), Approve, no Blocker or Major:
* **m1, m2 (Minor), one cause:** "open" and "portal on" are checked once, before the save. A save racing a close or a switch-off can land within about 130 ms after it (8 and 6 rows in a 12-worker storm). The family link has the same gap today: the runtime's save path never refuses a closed case. Not fixed here; this belongs in the runtime's write path under the case's lock. Proposed row below.
* Held: the one 404 for every wrong case (another client, another firm, portal off, closed, malformed, a second case switched off), byte for byte. Also held:
  * other cases' people and answer ids;
  * every write on a private adult or their relatives (403);
  * `x-actor`, `?mode=agent`, staff and own-link sessions;
  * paused and ended sessions;
  * no link, email or outbox row;
  * a view byte-identical to the family link's.
* Outside this row, existing runtime code (not findings): a free-text answer accepts an object value; reconfirm with an upper-case answer id is 409.

Focused suites at 5ed059ab4a (by their usage lines; `--changed` selects all 1,068 because shared files changed, and `--modules` 292, so the PR's own check runs the rest), each exit 0:
* `check_bk4b_handoffs.ts` 15/15, `check_c616_privacy.ts` 48/48, `check_cp1_stillneeded_family_browser.ts` 14/14, `check_features_registry.ts` 27/27;
* `check_csw2_links.ts` 24/24, `check_pf1_module_routes.ts` 28/28, `check_pf4ps_portal_home_browser.ts` 52/0, `check_bk4b_handoffs_browser.cjs` 45/0, `check_bk4c_browser.cjs` 46/0, `check_c616_privacy_browser.cjs` 50/50.

The first run of the last six said "did not start": the four-copy cap (my two copies and the reviewer's and breaker's). They passed once mine were stopped.

After the round-1 fixes: `check_cp1_portal_q.ts` 36/36, `check_cp1_portal_q_browser.ts` 18/18, typecheck no new errors.

**Proposed row for `BACKLOG.md`** (the tech lead decides):
| CP1-CLOSED-WRITE | runtime (permissions: breaker) | **A save on a closed case, or through the portal on a case switched off, is refused inside the runtime's write path under the case's lock, so no save lands after the close (breaker m1, m2 and reviewer P1 on CP1-PORTAL-Q).** | a test with a pass and a fail: a save racing a withdraw or a switch-off stores nothing after it; the family link's save on a closed case is refused in words; staff writes the decision rules allow still work | R1.62, CS-C1a · touch: `api/src/runtime.ts` (`saveAnswer`, `saveRow`, `dropRow`, `saveNoneApply`, `reconfirm`) · S |

## After Approve: CI fix (bd7fe2d2b8; needs `Lead allows round 3:` per REVIEW.md §6)
* **`fast` (red on e1b77a1b):** `check_bk4c.ts` reads BK-4c's hand-back line by its text. My portal change had rewritten `!link &&` as `io.mode === "client" &&`. The line is back to BK-4c's text. The wizard now reads `?from=` on the staff desk only (`from = io.mode === "client" ? params.get("from") : null`), so neither a link nor the portal shows a hand-back, as before. Results: `check_bk4c.ts` 16/16, `check_bk4c_browser.cjs` 46/46, web typecheck 0 errors; the browser runs are listed in the PR comment.
* **`gates` (red on e1b77a1b):** the route sweep does not read `@PortalClient`, so it reports the 9 new portal writes. The fix is `ALLOW` lines in `prototype/studio/tools/safety/route-sweep.ts`, a path lanes may not edit. Question for the tech lead on the PR, with the wording.

## The email check (CodeQL js/polynomial-redos, Lead 7 on #6805)
* **Why here:** this PR's portal answer door is the first that lets a client's answer reach `engine/runtime/case.ts`'s email check. Its old pattern `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` backtracks on a long `!@!.!.…` answer.
* **Fix:** `emailProblems` refuses an answer longer than min(its box, 254) before any pattern runs. The pattern `/^[^\s@.]+(\.[^\s@.]+)*@[^\s@.]+(\.[^\s@.]+)+$/` has no overlapping runs.
  * Plain addresses still pass.
  * Stricter than before (fresh review N1): dot-edge shapes the old check let through are now refused in words: `.a@b.c`, `a.@b.c`, `a@.b.c`, `a@b.c.`, `a@b..c`, `a..b@c.d`. Email answers now also have a length limit (min(box, 254)). Answers stored earlier in those shapes can show a new flag on read.
* **The paths an answer takes:**
  * The API's own cap answers first: an answer over 4,000 characters of JSON (`VALUE_LIMITS`, quotes included) is a 400 before the engine.
  * A shorter answer is stored even when it fails the check: the runtime saves, and `checkValue` runs on read (`case-checklist.ts`, `case-stages.ts`, `assessments.ts`, `employer-link.ts`).
  * So a client's stored answer reaches the email check on every read. The bounded check covers that path.
* **Proof (`check_cp1_portal_q.ts` Q9, three unit checks):**
  * A 50,000-character `!@!.!.…` answer is refused in under 50 ms (0.7 ms); the old pattern took 1,867 ms on it, so the line fails on the old code.
  * 250 characters of the same shape: 0.15 ms, refused in words.
  * Plain and malformed addresses behave as above.
* **Dropped:** a portal-level Q9 step, after 3 tries. The cap and the store-then-read behaviour above made it test the app, not the fix (Lead 7: drop it).
* **Conflict with main:** CS-W3's census counts. Main's AG1-LEAVER and this PR each added one PROVEN file; resolved to 74 files and 61 PROVEN. `check_csw3_firm_scope.ts` 166/166, `check_csw4_walls.ts` 65/65.
