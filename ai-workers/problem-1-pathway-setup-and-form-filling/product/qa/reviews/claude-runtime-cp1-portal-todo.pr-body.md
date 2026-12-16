Title: runtime + screens: CP1-PORTAL-TODO (R1.62, GJ10) — the client's open to-dos on portal Home, per case behind its portal switch; three doors named as rows of their own

**What and why.** This is R1.62's last missing part (GJ10): a signed-in client sees what they still have to do, across their cases, on Home. CP1-PORTAL-SWITCH has merged (#6649), so to-dos show only on a case whose portal is on (CP-1-30, CP-1-35; CP-01 v0.16:506, :511).

The tech lead ruled on #6627 ([comment](https://github.com/expat-ready/xpatready/pull/6627#issuecomment-7651572101), Q1 (b)): no raw tokens are stored, so each door asks the owning module's existing send/resend port for a fresh link, through its public interface only. **"If a port needs a change inside another module, stop and name it, and that door becomes its own row."** All three doors need such a change (below). So this PR builds the to-do read and Home's list, and names the three doors as rows.

**What changed.**
* `api/src/portal-todos.ts` (new). It sits next to CP1-STILLNEEDED's portal door in `still-needed.ts`, which it reuses.
  * Routes: `GET /api/portal/todos` and `GET /api/portal/todos/:id` (`@PortalClient`, `Cache-Control: no-store`).
  * Scope: the client's **open** own cases (`ClientIdentity.cases` / `case`) whose portal is on (`portalOn` via `ClientIdentity.case`, CP1-PORTAL-SWITCH).
  * Source: each case's to-dos are CP1-STILLNEEDED's family list (`StillNeededRead.forReader`, the same read as the case page). A private adult stays a count, never items.
  * Due dates: each document carries its line's due date (`CaseChecklists.peopleLines`, AG9-REQUEST's `due_on`).
  * Public methods only. Nothing is stored and no audit line is written (it is a read).
  * Order: earliest due first, undated last (answers carry no due date), then case number, then the list's own order.
  * Status words: "To send", "Sent back to you" (with the firm's reason), "To answer".
  * A to-do id is `<caseId>~<item id>`. These are all the portal's one 404: another client's, another firm's, a closed or switched-off case's, an item no longer open, a malformed id.
* `contracts/portal-todos.ts` (new): the shape, status words and order (pure).
* `web/src/modules/portal/home-page.tsx`: a "To do" section above "Your cases".
  * Each to-do shows its title, the person, the case number and title, the status, the due day (or "No due date"), and the firm's reason when sent back.
  * The title links to the to-do's case page, where the same item is on "Still needed": no new flow.
  * Five are shown, the rest behind "Show all n" (a fresh Sample case misses about 90 answer parts).
  * "Nothing to do right now." when empty; loading and "Try again" work as Home's other reads.
* Feature `features/portal-todos.ts`; module card rows `api/src/MODULE.cases.rows/CP1-PORTAL-TODO.md` and `web/src/MODULE.rows/CP1-PORTAL-TODO.md`.

**The three doors: each needs a change inside its own module (named, per the ruling).**
1. **Questionnaire (family link).**
   * The principal has no token link at all: `engine/runtime/privacy.ts:30` says the client "answers on their own family link", and `adultCheck` refuses them a PersonLink.
   * The family link is the runtime client login (`x-actor`), which a portal session does not carry.
   * `PersonLinks.send` (`api/src/person-link.ts:162`) is for other adults. It takes a runtime `Actor`, sends an email, and supersedes the earlier link.
   * Needed: the runtime module must accept a portal client session for the principal's questionnaire, or give the principal a link. Proposed row **CP1-PORTAL-Q** (runtime).
2. **Agreement signing.**
   * There is no reissue method for a signer link. Tokens are minted only when a request is created (`api/src/front-office/signing/service.ts:48-99`, `any-document/service.ts:108-150`, both with a `StaffContext`). "Edit and resend" makes a new version.
   * Signing requests hang off a retainer or a prospect, not a case.
   * The sign page reads no return address (`web/src/modules/front-office/public-sign/sign-page.tsx`), so CP1-D4's "returns the client to the portal" needs a change there too.
   * Needed: a client-scoped reissue for the same request, and a return to the portal. Proposed row **CP1-PORTAL-SIGN** (front-office signing).
3. **Pay.**
   * `CardPay.makeLink(ctx: StaffContext, invoiceId)` (`api/src/client-money/card/pay.ts:94-113`) needs a staff scope and `agent/payment:online`.
   * It replaces the stored hash, so the emailed link stops working.
   * Needed: a client-scoped issue that does not kill the emailed link (money: breaker). Proposed row **CP1-PORTAL-PAY** (client money).

Agreement and payment to-dos also need a read that lists them per case (CP1-STILLNEEDED lists answers and documents only). They belong with those rows.

Duplicate check:
* Open PRs and remote branches naming CP1-PORTAL-TODO (GitHub API, both): only this branch. Its earlier records commit merged with #6627.
* BACKLOG.md: only the row itself.
* S5's ADOPT-02C/ADOPT-02 "To do" tab is named in the row as the same read, to come after this row.

Done when (the row), status of each condition:
* `tests/check_cp1_portal_todo.ts` and `tests/check_cp1_portal_todo_browser.ts`:
  * two cases, due order, undated last: ✔
  * switch off → absent; on + refresh → appears: ✔
  * another client's to-do id → Not found: ✔
  * **the questionnaire, agreement and pay to-dos open the family link, the signing page and the pay page: not built** (the three named rows).
* `check_pf4ps_portal_home_browser.ts` unchanged: ✔
* Screenshots at 375/1440: ✔ (see below).
* axe-core clean: ✔

Stop after 3 tries; 1 used. The first run could not load the test, because it imported a decorated file; the pure part moved to `contracts/`.

## Checks and results (code head 8901247; first run at c706e10)
* `tests/check_cp1_portal_todo.ts` on a fresh isolated copy (`isolated.sh cp1td 4434 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local`): exit 0, **20/20** at 8901247 (17/17 at c706e10).
  * P1: the order (pure), case numbers compared as numbers (break F7).
  * T1: off → none; on → the case's to-dos, then the second case's.
  * T2: due order across both cases (5, 10, 14, 30 days), undated last.
  * T3: status words, and the firm's reason only when sent back.
  * T4b: a closed case (withdrawn through its own door, portal on) lists none and its id is 404 (review I1).
  * T4: own id 200; another client's session, a malformed id, an unknown item, and a case switched off again → 404; no session → 401.
  * T5: every to-do is an item on its case's Still needed read.
  * T6: an upload on the family link takes the to-do off at the next read.
* `tests/check_cp1_portal_todo_browser.ts` (`isolated.sh cp1tdb 4435 …`): exit 0, **14/14** at 8901247 and at c706e10.
  * W1: "Nothing to do right now." with the portal off.
  * W2: on + a normal refresh: soonest due first, undated last; "Sent back to you" with the reason; 5, then "Show all 91" (10 at c706e10; review N3).
  * axe WCAG 2.2 A/AA clean at 375, 1024 and 1440, no sideways scroll; the first to-do is reached by Tab.
  * W3: a to-do opens its case page with the same item; another client's Home never lists it; no page error.
* `tests/check_pf4ps_portal_home_browser.ts` **unchanged** (`isolated.sh pf4tdb 4436 …`): exit 0, 52 passed, 0 failed (at c706e10 and 8901247).
* `npm run typecheck`: 0 errors.
* eslint: clean on every changed file.
* `graph.mjs --check`: exit 0.
* `count-any.mjs --against origin/main`: 413 = 413.
* `module-cards.py pr`: exit 1 only on `api/src/MODULE.cases.md` (41 lines, over 40), as on main; this PR does not touch it.
* `run-suites.sh --changed origin/main..HEAD --direct`: stopped after about 35 min still rebuilding the web bundle on this cloud copy (three isolated copies were running); not a result. The PR's own `pr-suites` check runs the selected suites.

**Screenshots.** The browser check writes `product/screens/CP1-PORTAL-TODO/screenshots/cp1-portal-todo-home-375.png` and `-1440.png` (deviceScaleFactor 2). They are not committed: `.gitignore:66-71` keeps test screenshots under `product/screens` out of git (P-674 clean-up), and no recent PR embeds images. Rerun the check to see them. What they show:
* At 375 px: the Sample firm header, "Welcome, …", then "To do". The first card reads "Fee payment receipt · <client> · C-2026-00002 · Visitor visa · To send · Due 16 Dec 2026", then the next due.
* At 1440: the same list (5, then "Show all 91"). The child's card reads "Sent back to you · Due 26 Dec 2026 · Your firm's reason: Sample: the photo is blurred, please send a clearer one". Then "Your cases" and "Updates from Sample immigration firm" as before.

## Review and break (round 1 at c706e10, round 2 at 8901247)
Round 1:
* Reviewer: **Changes**, 1 Important, 3 Nit (`screens/CP1-PORTAL-TODO/review.md`). It verified the three door claims and the partial scope under the ruling. Journey score 8.5/10, a pass (`journey-test-reviewer-2026-12-13.md`).
* Breaker (permissions, a new client read): **no leak or permission bypass**; 3 Minor, 4 Nit (`screens/CP1-PORTAL-TODO/break-report.md`). Tried: id tricks, another client, staff and `x-actor` tokens, a switched-off case, a closed case, a private adult, a merged person.

Answers:
* I1 (closed cases untested): fixed. T4b closes the case through CS-C1's withdraw door, with its portal on: absent, and its id is 404.
* N1 / F3 (link names repeat): fixed. The name is now "Open <title>, <person>".
* N2 (a second read per case): fixed. The list reads each case's switch once from the client's own case list.
* N3 (ten cards push "Your cases" down; a gap under the title): fixed. The fold is now 5 and the link is inline-flex.
* F1 (a long unbroken case title scrolls sideways at 375): fixed with `overflow-wrap:anywhere` on the line under the title.
* F7 (case numbers compared as text): fixed with a numeric compare, plus a pure test.
* Left, the reviewer agreeing (round 2):
  * F2 (1.9-3.1 s with 42 cases): what is left is CP1-STILLNEEDED's own per-case read (`peopleLines` runs inside `forReader`). Changing it is inside that read. It is fine at a client's 1-3 cases; one to-do by id took 199 ms.
  * F4: a private adult's count is not a to-do (it is their own link's), and the case page still shows it.
  * F5: the fold folds again on Back.
  * F6: an upper-case item part gives 404. Nothing leaks; the API writes ids in lower case.

Round 2 (diff only, c706e10..8901247): **Approve 8901247**, 0 Important, 1 Nit (`screens/CP1-PORTAL-TODO/review-round2.md`). The Nit: no 375 px check with a long unbroken title; left, as F1's fix is one CSS rule.

The commit after 8901247 holds records only: this body and the review and break files.

## CI fix after round 2 (head 982e42c, `fast`)
* `fast` failed on the flaky guard (LR-151): the browser check's axe helper waited a fixed 300 ms (copied from CP1-STILLNEEDED's check). That wait is removed at its cause: every axe call already runs after the page's to-do section has settled (`settled()` waits for its loaded state).
  * `flaky-guard.sh origin/main..HEAD`: exit 1 before the fix, exit 0 after.
  * `check_cp1_portal_todo_browser.ts` on a fresh copy (`isolated.sh cp1tdc 4437 …`): 14/14.
* The same job's `night/NIGHT-LIST.md` line (a brief's "Duplicate check:" time ahead of the clock) is main's records, not this PR's.

## CI fix after the fresh review (head 37d0e10, `pr-suites` part 4)
* Part 4 failed `check_cp1_portal_todo.ts`: "its usage line names isolated.sh but not as `isolated.sh <name> <port> start [KEY=V ...] && tsx studio/tests/…`". The line had `--ttl 60`, and the browser check's line ran from studio/ instead of prototype/.
* Both lines now match the runner's form exactly (comments only, no code).
* `run-suites.sh --only "check_cp1_portal_todo.ts check_cp1_portal_todo_browser.ts"`: exit 0, both PASS (20/20 in 173 s, 14/14 in 159 s).
* `fast` on 37d0e10 fails only on main's `night/NIGHT-LIST.md`. The same check exits 1 on origin/main 7688d17c5d; that was said once on the PR.

## Not built (said here)
* The questionnaire, signing and pay doors, and agreement and payment to-dos (the rows above).
* Per case on Home:
  * the amount due (client money's read; with CP1-PORTAL-PAY);
  * the latest unread message (the stream already shows the firm's updates on Home).
* French (AG-15-37: English only).

## Questions for the tech lead: answered
Lead 18 answered yes to both on this PR (13 Dec, 06:58 IST):
1. **The three doors as rows: written below, ready to paste** into `BACKLOG.md` right under the CP1-PORTAL-TODO row, each with its duplicate check, touch list, Done when and stop rule, each waiting on this row. R1.62 stays open until they land. This lane does not edit `BACKLOG.md` itself: the Stop check refused it ("Rule P-314: this runtime copy changed the tech lead's files (rules, skills, settings, decisions, backlog; P-521, P-387). Fix: undo them ... and propose the change in your PR or to the tech lead"), so the edit was undone and the rows are proposed here.
   * CP1-PORTAL-Q (runtime; breaker: permissions): the questionnaire to-do opens the family-link wizard for a portal session.
   * CP1-PORTAL-SIGN (front-office signing; breaker: permissions): a client-scoped fresh link for the same request, the per-case read, the return to the portal (CP1-D4).
   * CP1-PORTAL-PAY (client money; breaker: money, permissions): a client-scoped issue that keeps the emailed link working, and the payment to-do read. Its duplicate check found CP1-MONEY-DOOR (4); the split is written in the row (the pay page stays CP1-MONEY-DOOR's).
   * Each door is issued fresh by its owning module (#6627 Q1 (b)); raw tokens are never stored.
2. **ADOPT-02's "To do" tab** (S5) reads this same API (`GET /api/portal/todos`), after this row.

**Proposed rows for `BACKLOG.md`** (columns: # · Area · Item · Done when · Sits under, decisions, dup, touch, waits on, size):

| # | Area | Item | Done when | Sits under · decisions · dup · touch · waits on · size |
|---|---|---|---|---|
| CP1-PORTAL-Q | runtime (client portal: the principal's questionnaire door; permissions: breaker; US$0; cloud; Should, W3) | **A signed-in client's questionnaire to-do opens the case's family-link wizard, with no new flow (CP-1-45, CP-1-103; CP1-PORTAL-TODO door 1).** Today the principal has no token link: `engine/runtime/privacy.ts:30` says the client answers on their own family link, which is the runtime client login (`x-actor`); a portal session (`@PortalClient`) does not carry it, and `PersonLinks.send` (`api/src/person-link.ts:162`) is for other adults only (it emails and supersedes the earlier link). Build, inside the runtime module through its public interface: the family-link wizard for that case accepts a portal client session, with the same tabs and privacy rules as the family link (CP1-D9: the principal handles the whole family's questionnaire sections; CP-1-45, CP-1-103; scope = `ClientIdentity.case` with the portal switch on); no raw token is stored and no link is emailed or superseded (Lead 18 on #6716; #6627 Q1 (b)). `api/src/portal-todos.ts` gives the "To answer" to-do this door. | `tests/check_cp1_portal_q.ts` and `tests/check_cp1_portal_q_browser.ts`, each with a pass and a fail: a signed-in Sample client opens a "To answer" to-do and lands on the same wizard tab the family link opens, an answer saved there shows on the case's Still needed read (pass); another client's case, a case with the portal off, and a closed case → the portal's one 404 (fail); a private adult's tab (QD-21 A7) shows the principal's portal session only the count, as on the family link, and an adult's own-link session is not widened by the portal; the family link and an adult's own link still open and no email is sent; `tests/check_cp1_portal_todo.ts` and `check_cp1_portal_todo_browser.ts` pass unchanged; breaker run (permissions); plus the common conditions; stop after 3 tries | **R1.62** (client portal) · CP1-D9, QD-21 A7 · Lead 18 answer on #6716 (yes to both questions) · **dup:** searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, open PRs, main's code (13 Dec); none (only CP1-PORTAL-TODO's body names it) · **touch:** the runtime client session in `api/src/` (the family-link guard, named by the builder), `api/src/portal-todos.ts` (the to-do's link), `web/src/modules/portal/home-page.tsx` (the link only), the tests · **waits on:** CP1-PORTAL-TODO (#6716) · **M (1.5)** · Source: CP-1-45 (CP-01 v0.16:526), CP-1-103 (:534), CP1-D9 (:216), privacy (:381) |
| CP1-PORTAL-SIGN | runtime + screens (front-office signing: portal door; permissions: breaker; US$0; cloud; Should, W3) | **A signed-in client's agreement to-do opens the AG-05 signing page for the client's own recipient, and after signing returns to the portal to-do shown done (CP-1-53; CP1-D4, AG05-D1; CP1-PORTAL-TODO door 2).** Today signer tokens are minted only when a request is created with a `StaffContext` (`api/src/front-office/signing/service.ts:48-99`, `api/src/front-office/signing/any-document/service.ts:108-150`); "Edit and resend" makes a new version; requests hang off a retainer or a prospect, not a case; the sign page (`web/src/modules/front-office/public-sign/sign-page.tsx`) reads no return address. Build, inside front-office signing through its public interface: (1) a client-scoped issue of a fresh recipient link for the **same** request and version, only to that recipient's own portal client, leaving the emailed link working, storing no raw token, one audit line; (2) a read of the client's open signature requests per case, which `api/src/portal-todos.ts` lists as agreement to-dos; (3) a return to the portal to-do after signing, to a portal path only (never an outside address). | `tests/check_cp1_portal_sign.ts` and `tests/check_cp1_portal_sign_browser.ts`, each with a pass and a fail: a Sample client's agreement to-do opens the signing page for their own recipient, they sign, return to Home and the to-do is gone or shown done (pass); another recipient's or another client's request, a declined or replaced version, and a portal-off case → the one 404 (fail); the emailed link still signs after the portal issue; a return address outside the portal is ignored; one audit line per issue; `tests/check_fo6*` signing checks pass unchanged; breaker run (permissions); plus the common conditions; stop after 3 tries | **R1.62** (client portal) and R1.55 (signing: re-issue) · CP1-D4, AG05-D1 · Lead 18 answer on #6716 · **dup:** searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md (QA-852/853 are R1.55 re-issue UX on the declined retainer page, not this), open PRs, main's code (13 Dec); none · **touch:** `api/src/front-office/signing/` (the issue and the per-case read), `web/src/modules/front-office/public-sign/sign-page.tsx` (the return), `api/src/portal-todos.ts` (agreement to-dos), the tests · **waits on:** CP1-PORTAL-TODO (#6716) · **M (2)** · Source: CP-1-53 (CP-01 v0.16:560), CP1-D4 (:211), AG05-D1 (:59) |
| CP1-PORTAL-PAY | runtime (client money: portal pay door; money and permissions: breaker; US$0; cloud; Should, W3; Lead read: money) | **A signed-in client's payment to-do opens the same no-login pay page as the emailed link, and the emailed link keeps working (CP-1-60, MS-D6(3), MS-D22(1), AG10-D4; CP1-PORTAL-TODO door 3).** Today `CardPay.makeLink(ctx: StaffContext, invoiceId)` (`api/src/client-money/card/pay.ts:94-113`) needs a staff scope and `agent/payment:online` and replaces the stored hash, so a second issue kills the emailed link. Build, inside client money through its public interface: (1) a client-scoped issue for an unpaid invoice of the client's own in-scope case that leaves the emailed link working (no raw token stored, one audit line); (2) a read of the client's unpaid invoices per case, which `api/src/portal-todos.ts` lists as payment to-dos with the amount due (CP-1-20's per-case amount due). No saved card is charged; the pay page itself is CP1-MONEY-DOOR's. | `tests/check_cp1_portal_pay.ts`, each with a pass and a fail: a Sample client's payment to-do opens the pay page for that invoice, amount and currency as the email's (pass); another client's or another firm's invoice, a paid or cancelled invoice, a trust request out of the client's scope, and a portal-off case → the one 404 (fail); after the portal issue the emailed link still opens the same invoice; the portal issue writes one audit line and stores no raw token; no staff key is needed and staff `makeLink` still needs `agent/payment:online`; `tests/check_fo7*` pay checks pass unchanged; breaker run (money, permissions); plus the common conditions; stop after 3 tries | **R1.62** (client portal) and R1.57 (card payment) · MS-D6(3), MS-D22(1), AG10-D4 · Lead 18 answer on #6716 · **dup:** searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, open PRs, main's code (13 Dec); **found CP1-MONEY-DOOR** (4): a trust request "shows as a portal to-do"; split: CP1-MONEY-DOOR owns the pay page and the trust request's email, this row owns the portal's issue and the payment to-do read (a trust request's to-do uses this door once CP1-MONEY-DOOR lands) · **touch:** `api/src/client-money/card/pay.ts` (the client-scoped issue), a client invoice read in `api/src/client-money/` (named by the builder), `api/src/portal-todos.ts` (payment to-dos), the tests; never `web/src/modules/client-money/pay/pay-page.tsx` (CP1-MONEY-DOOR's) · **waits on:** CP1-PORTAL-TODO (#6716) · **M (1.5)** · Source: CP-1-60 (CP-01 v0.16:569), CP-1-20 (:491), AG10-D4 (:89) |

On the demo: open http://localhost:4400/portal/sample-firm signed in as a Sample client. "To do" reads "Nothing to do right now." until a staff member turns the case's portal on (`PUT /api/platform/cases/:id/portal-switch {on:true}`; there is no staff screen yet). Then a refresh lists the to-dos. This lane does not touch the demo copy.

Cost: US$0, no live AI. Context share: about 60 %.
Docs read: none (no new library API: NestJS, React Query, zod and Playwright calls as their neighbours use them).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSFvWBiamddeWY1vuu
