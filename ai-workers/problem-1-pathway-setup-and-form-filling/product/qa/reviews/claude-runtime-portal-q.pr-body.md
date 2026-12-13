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
* breaker run (permissions): pending (with the review).
* reviewer Approve on the head; PR labelled: pending.

Stop after 3 tries on any failing step. Used: `check_cp1_portal_q.ts` 1 (passed first run); `check_cp1_portal_q_browser.ts` 2 (the first run's one failure was the test's own expectation: a one-question to-do's title is "<part>: <question>", the heading is the part's title).

## Checks and results (code head d931e47d40)
Each on a fresh isolated copy (`zsh studio/tools/isolated.sh <name> <port> start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local`), never :4400:
* `tests/check_cp1_portal_q.ts` (cp1q 4436): exit 0, **26/26**.
* `tests/check_cp1_portal_q_browser.ts` (cp1qb 4437): exit 0, **18/18**. axe WCAG 2.2 A/AA clean on the part and the overview at 375 and 1440 px, no sideways scroll; the portal pages call only `/api/portal/*`, never with `x-actor`; no page error.
* `tests/check_cp1_portal_todo.ts` unchanged: exit 0, 20/20.
* `tests/check_cp1_portal_todo_browser.ts` unchanged: exit 0, 14/14.
* `npm run typecheck`: no new type errors (15 known on main, 0 new).

**Screenshots.** The browser check writes `product/screens/CP1-PORTAL-Q/screenshots/cp1-portal-q-part-{375,1440}.png` and `cp1-portal-q-overview-{375,1440}.png` (deviceScaleFactor 2). They are git-ignored (`.gitignore`, P-674); rerun the check to see them. Before: a "To answer" to-do opened the case page, with "answer on your secure link" and no door. After: it opens its own part of the questionnaire in the portal's frame.

**On the demo:** sign in to the client portal at `/portal/sample-firm` as a Sample client whose case has the portal on. Under "To do", open a "To answer" to-do: its part of the questionnaire opens. Answer it, press "Save and continue", then go back to the case: the item has left "Still needed".

Not the item's last PR: R1.62 stays open until CP1-PORTAL-SIGN and CP1-PORTAL-PAY, so there is no `Completes:` line. `qa/built/CP1-PORTAL-Q.md` names what a person can now do.

**Mutation.** Not run yet; with the review.

Cost: US$0, no live AI. Context share: about 45 %.

## Questions for the tech lead
1. **Who an answer is recorded as.** A portal answer is stored exactly as the family link's (the case's client login `user-P`, channel `questionnaire`), because the portal session is let in as that login. No audit line names the portal session's `person:<fo_person id>`. Recommendation: keep it for this row (the row says no new flow). If the founder wants the portal named on the answer, that is a follow-up row inside runtime's Writer.
2. **The family link's "Send to …" and hand-off are not offered in the portal** (no email from the portal, Lead 18). The client still sends an adult's link from the family link. Recommendation: keep it so; a portal "Send to …" would be its own row.
