# CP1-PORTAL-TODO (R1.62, client portal to-dos): fresh reviewer, whole head

Reviewer context: fresh (no earlier round on #6716, not the builder), REVIEW.md §6. Head `37d0e10b7b1a01ff281cfc881585bf725c4e6bca`, whole change `git diff origin/main...37d0e10b` (merge-base c44a8b1bc6; 13 files, +757/-20; code 8 files). Copy :4437 (xr_studio_cp1tdc), never :4400; my own :4438 copy was refused (cap of 4 copies, all four builder-owned, none stopped by me). US$0, live AI off.

**0 Important, 3 Nit, 1 Pre-existing.** Verdict: **Ship** (Approve). Not a risky PR in REVIEW.md §5's sense: no schema, money, CI or sign-in change; one read behind the existing `@PortalClient` guard, and the breaker already ran it as a permissions path.

## Reruns at the head
* `npx tsx tests/check_cp1_portal_todo.ts 4437 xr_studio_cp1tdc`: **20/20** (T4b withdraw 200, status CLOSED, its id 404).
* `npx tsx tests/check_cp1_portal_todo_browser.ts 4437 xr_studio_cp1tdc`: **14/14**, axe clean at 375/1024/1440, no page error.
* My own walk (a throwaway Playwright script, deleted; screenshots at 1440, 1024 and 720 px at scale 2 (the 200 % zoom stand-in) are in my scratchpad): portal off → "Nothing to do right now."; on + reload → list in 433 ms; Tab reaches the first to-do, Enter opens the case page (focus on its h1), Back returns to Home; no console error.

## Scope and the three door claims (Lead 12 on #6627 Q1 (b)): all hold in the code
* **Questionnaire:** `engine/runtime/privacy.ts:30` `adultCheck` refuses the case's client ("answers on their own family link"); `PersonLinks.send(actor: Actor, …)` (`api/src/person-link.ts:162-163`) reaches the case as a runtime actor (`r.reach(actor, …, "answer")`) and supersedes the open link (doc :158-160). A portal session carries no runtime actor.
* **Signing:** tokens are minted only inside `prepareRetainerSigning(…, ctx: StaffContext, r: RetainerRow, …)` (`api/src/front-office/signing/service.ts:48-99`); the request hangs off a retainer (`RetainerRow` :44), the module exports no reissue; `public-sign/sign-page.tsx` reads no return address (no search-param or navigate use). `signing/any-document/service.ts:108-150` likewise mints only on create, with a `StaffContext`.
* **Pay:** `CardPay.makeLink(ctx: StaffContext, invoiceId)` (`api/src/client-money/card/pay.ts:94-113`) takes the staff C5 scope and overwrites `payLinkTokenHash` (:107), so the emailed link would stop working.
* Partial delivery is within the ruling: the PR body names CP1-PORTAL-Q, -SIGN and -PAY under Questions, says R1.62 stays open, and BACKLOG.md is not touched.

## Code, judged as asked
* **`api/src/portal-todos.ts`:** `list` (:32-38) uses the client's own cases (`ClientIdentity.cases`, firm- and person-scoped, `service.ts:153-160`), drops closed ones, reads each switch once through the CP1-PORTAL-SWITCH port. `one` (:41-46) checks the case part as a UUID, then `ClientIdentity.case` (lower-cases, own cases only), then matches the item: another client's, another firm's, a switched-off or closed case's, a done item and a malformed id all end in `notInFirm` (the one 404). `ofCase` (:50-62) maps status words correctly (`engine/runtime/still-needed.ts:54`: `note` is set only for a rejected line). Read only, nothing stored, no audit needed.
* **PF-12 firm walls:** same chain as the merged `GET /api/portal/cases/:id/still-needed` (`still-needed.ts:83-86`); `portalOn` is `firmScope`d. No new wall question.
* **`contracts/portal-todos.ts`:** pure; order is due, undated last, numeric case number, list order; P1 pins it.
* **`home-page.tsx`:** loading / error with Try again / empty / list states; zod parse of the response; fold with `aria-expanded`/`aria-controls`; accessible name "Open <title>, <person>" contains the visible text (WCAG 2.5.3 met); `dir="auto"` and `overflow-wrap:anywhere` on user text.
* **Copy:** "To do", "Nothing to do right now.", "To send", "Sent back to you", "To answer", "Your firm's reason:", "No due date", "Show all n": plain, Sample, English only (AG-15-37).
* **Last commit (LR-151, the flaky-test guard):** removing the fixed 300 ms wait is right; the guard forbids adding one without a `Flaky-reason:` line, and `settled()` (browser test :42) waits on the to-do section's state. Sound, with Nit 3 on what the wait still does not cover.

## Earlier rounds, checked for truth
Round 1 I1 (closed cases) is fixed and tested (T4b); N1, N3, F1, F7 are fixed as stated. **One answer is overstated:** round 1 N2 named two costs, the second case read and "`peopleLines(reached)` runs twice per case". Only the first was removed; the PR body's F2 answer ("what is left is CP1-STILLNEEDED's own per-case read") and round 2 ("N2 has removed this row's own extra read") miss that this row still calls `peopleLines` a second time (Nit 1).

## Findings
**N1 Nit · duplicated read, record overstates its fix · `api/src/portal-todos.ts:53`.** `peopleLines(reached)` runs here and again inside `StillNeededRead.forReader` (`still-needed.ts:43`), only to get due dates. Harmless at 1-3 cases (433 ms on Home). Fix: either let `forReader` carry the line's `due_on` (a change in CP1-STILLNEEDED's read, so named, not done here), or correct the PR body's F2 line to say this row reads the lines a second time.

**N2 Nit · stale module card · `web/src/MODULE.rows/CP1-PORTAL-TODO.md:1`** says "ten shown"; the fold is 5 since round 1 (`home-page.tsx:160`). Fix: "five shown".

**N3 Nit · test proves less than its title · `tests/check_cp1_portal_todo_browser.ts:77`.** In the size loop `settled(p)`'s result is ignored, and it waits only on the to-do section; a timeout (or Your cases / Updates still loading) would let axe pass on a skeleton. Fix: put the settled result into the `ok()` at :79 and also wait for `[data-portal-cases]` to leave "loading" (a condition, not a fixed wait).

**P1 Pre-existing · portal switch not enforced on the sibling door · `api/src/still-needed.ts:83-86`, `web/src/modules/portal/case-page.tsx:48`.** With the portal switch off, the case page still lists all Still needed items (my walk: Home "Nothing to do right now.", the same case's page 91 items). This PR's Home respects the switch; the to-do's destination page does not. From CP1-STILLNEEDED / CP1-PORTAL-SWITCH, not this diff: a later row (call `portalOn` in the portal still-needed door, the one 404 or an empty list when off).

## D1-D20 (one line each)
D1 Partly (list, switch, order met; doors, amount due, unread message named as left out) · D2 Met (read only) · D3 Met (reuses StillNeededRead, switch port) · D4 N/A · D5 Met (reload re-reads, Try again) · D6 N/A · D7 N/A · D8 Met (person, case number, title on each card) · D9 Partly (lands on the case page, no action there yet) · D10 Met · D11 Met (four states) · D12 Met (fold at 5) · D13 Met (axe clean, keyboard, 720 px at scale 2 no sideways scroll) · D14 Met (portal tokens) · D15 Met (433 ms) · D16 Met (each rule has a pass and a fail; N3) · D17 simulated only · D18 Met (firm's reason, Sample banner) · D19 Partly (doors are rows) · D20 simulated only.

## BIC-01-BIC-20 (EXPERIENCE.md §6)
All N/A: §6 covers case-side screens; this is the client portal's Home.

## Journey score
**9/10, pass**, no criterion at 0: `screens/CP1-PORTAL-TODO/journey-test-fresh-reviewer-2026-12-13.md`.

## Questions (left-out work, REVIEW.md §1)
1. Rows CP1-PORTAL-Q, CP1-PORTAL-SIGN, CP1-PORTAL-PAY (with agreement and payment to-dos) and per-case amount due / latest unread message: the Lead adds them; R1.62 stays open.
2. P1 above needs a row (switch on the portal Still needed door).

## Could not check
A real screen reader; an intended client's unaided walk (D17, D20); a client of a second firm (wall inherited, unchanged); my own fresh copy (:4438 refused at the cap).

Fresh reviewer: Approve 37d0e10b7b1a01ff281cfc881585bf725c4e6bca
