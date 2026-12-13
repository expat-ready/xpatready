# CP1-PORTAL-TODO (R1.62, client portal to-dos): review, round 1

Reviewer context: fresh, did not build it. Head `c706e10f4eee9ecdcfe26f0065accce55ee85fc6` on `claude/runtime-cp1-portal-todo`, diff `git diff origin/main...c706e10f4e` (8 files, +363/-1). Copies :4434 (xr_studio_cp1td) and :4435 (xr_studio_cp1tdb), never :4400. US$0, live AI off.

**1 Important, 3 Nit, 0 Pre-existing.** Verdict: **Ship after fixes** (Changes). The risky-PR rule (REVIEW.md §5) does not apply: no schema, money, CI, or change to sign-in. The PR adds one read behind the existing portal guard.

## Suites I reran at the head commit
* `npx tsx tests/check_cp1_portal_todo.ts 4434 xr_studio_cp1td`: **17/17**.
* `npx tsx tests/check_cp1_portal_todo_browser.ts 4435 xr_studio_cp1tdb`: **14/14**, no page error.
* `npx tsx tests/check_pf4ps_portal_home_browser.ts 4434 xr_studio_cp1td` (unchanged): **52 passed, 0 failed**.
* My own walk, a headless Playwright script I deleted afterwards. Screenshots at 1440, 1024 and 200 % zoom are in the scratchpad, not committed.
  * Keyboard: Tab reaches the to-do links and Enter opens the case page. "Still needed" is on screen there and lists the same item.
  * Ids: an upper-case case id with an unknown item, and an id ending in "~", are both 404.
  * Closing the case (status CLOSED) leaves 0 to-dos.
  * Console and page errors: none.

## Scope: the three door claims (Lead 12 on #6627, Q1 (b)), checked in the code
* **Questionnaire: holds.**
  * `engine/runtime/privacy.ts:30`: `adultCheck` refuses the case's client a PersonLink ("answers on their own family link").
  * The family link is the runtime client login (`x-actor`), which the portal session does not carry.
  * `PersonLinks.send(actor: Actor, …)` (`api/src/person-link.ts:162`) reaches the case as a runtime actor, emails, and supersedes the open link (doc comment at :158-160).
* **Signing: holds.**
  * Tokens are minted only in `prepareRetainerSigning(db, files, ctx: StaffContext, r: RetainerRow, …)` (`api/src/front-office/signing/service.ts:48-67`). The service has no reissue or resend method.
  * The request belongs to a retainer or prospect (`RetainerRow`, :44), not a case.
  * `public-sign/sign-page.tsx` reads no return address.
* **Pay: holds.** `CardPay.makeLink(ctx: StaffContext, invoiceId)` (`api/src/client-money/card/pay.ts:94-113`):
  * it takes the staff scope (`scopeOf(ctx)`) and the key `agent/payment:online` (:3);
  * it overwrites `payLinkTokenHash`, so the emailed link stops working (:107-108).
* **Partial delivery is acceptable under the ruling.**
  * Not met in this PR, from the row's Done when: the door lines, and "agreement returns marked done".
  * The ruling turns each door into its own row. The PR body (`qa/reviews/claude-runtime-cp1-portal-todo.pr-body.md`) names them as CP1-PORTAL-Q, CP1-PORTAL-SIGN and CP1-PORTAL-PAY, and says R1.62 stays open. BACKLOG.md is untouched, so the row is not marked Done.

## Judged as asked
* **Due dates.** They come from `CaseChecklists.peopleLines`, a public method (`portal-todos.ts:50-51`), for document items only. Answers are undated (T2, T3).
* **To-do id `<caseId>~<item id>`.** Built at `:55` and parsed at `:39-41` (first "~", case part checked as a UUID, lower-cased). Sound, because a UUID never contains "~".
* **Ordering.** `contracts/portal-todos.ts:85-89`: earliest due first, undated last, then case number (zero-padded, so a text compare is safe), then list order. P1 tests it pure, T2 across two cases.
* **10-item fold.** `home-page.tsx:160`, with `aria-expanded`/`aria-controls`. W2 checks 10 shown, then 91.
* **Copy.** "To do", "Nothing to do right now.", "To send", "Sent back to you", "To answer", "Your firm's reason:", "No due date", "Show all n": plain words, labelled Sample.
* **Firm walls (PF-12) and the one-404 rule.**
  * The guard sets the request's firm to the client's (`client-identity/guard.ts:68`).
  * `ClientIdentity.case` and `cases` read only own cases.
  * `Runtime.reachByLink` is limited to the workspace. This is the same chain as the merged `GET /api/portal/cases/:id/still-needed` (`still-needed.ts:83-86`).
  * Another client, a malformed id, an unknown item and a case switched off are each a 404, with no session a 401 (T4).
  * Not tested here: a client of another firm (Client B is in the same Sample firm). The wall is inherited and unchanged, so this is not a finding.
* **Closed cases are excluded.** `portal-todos.ts:31` and `:48`. They work (seen by hand), but no test covers them: see I1.

## Findings
**I1 Important · untested rule (test proves nothing) · `api/src/portal-todos.ts:31,48`; `tests/check_cp1_portal_todo.ts:93`.**
* The claim: the code header (:8), the module card and the PR body all say a closed case's to-dos leave the list and its to-do id is the one 404.
* The gap: delete `.filter((k) => k.open)` and `|| !k.open`, and all 17 checks plus the browser checks still pass.
* Fix: add a pass/fail pair after T4.
  * Close the second case through the existing case-close door, not raw SQL: `runtime_case_closing_fields_check` needs `status`, `close_outcome` and `closed_reason`.
  * Turn its portal on first, then assert: `GET /portal/todos` has no to-do with `caseId === case2`, and `GET /portal/todos/<case2>~…` is 404.

**N1 Nit · link name drops context · `web/src/modules/portal/home-page.tsx:147`.**
* `aria-label={HOME.openTodo(t.title)}` replaces the visible link text. A screen reader hears "Open Fee payment receipt" three times in a row: the client's, the spouse's and the child's (my Tab walk).
* WCAG 2.4.4 (link purpose in context) is still met by the list item, and axe passes.
* Fix: drop the `aria-label`, or add the person and case number: `Open ${title}, ${person}, ${caseNumber}`.

**N2 Nit · repeated reads per case · `api/src/portal-todos.ts:47-50`.**
* `list` reads `ClientIdentity.cases`, then `ofCase` reads each case again (`id.case` plus `portalOn`).
* `peopleLines(reached)` runs twice per case, because `StillNeededRead.forReader` already calls it (`still-needed.ts:43`).
* First Home load was 1.4 s cold and 0.6 s warm for 1 case. That is acceptable now, but it grows linearly with cases.
* Fix: reuse the rows `cases()` already returned, and the lines `forReader` already read, if a public shape allows it.

**N3 Nit · cases pushed below the fold · `home-page.tsx:199`.**
* A fresh Sample case has about 90 open answer parts, so ten To do cards sit above "Your cases".
* At 1440×900 the "Your cases" heading is at y = 1776 px, two screens down. Each card also has a gap of about 20 px under its title link (`min-h-11` on the link, :148).
* Fix (no new scope): tighten the card, for example `min-h-11` with `inline-flex items-center`, or a smaller fold.

## D1–D20 (one line each)
D1 Requirement fit, **Partly**: read, list, switch gate and ordering are met; doors, agreement/pay to-dos, amount due and unread message are named as left out. · D2 Data integrity, **Met**: read only, nothing stored. · D3 Reuse and normalisation, **Met**: reuses StillNeededRead and peopleLines. · D4 Rule integrity, **N/A**. · D5 Stability and recovery, **Met**: reload re-reads, Try again on error. · D6 Freshness and governance, **N/A** (a read, no audit needed). · D7 AI trust, **N/A**. · D8 Orientation, **Met**: each card names person, case number and title. · D9 Flow of information, **Partly**: the to-do lands on the case page, which has no action yet ("on your secure link"); the rows above close this. · D10 Language and guidance, **Met** (answer titles reuse Still needed's question text, as merged). · D11 Feedback and state, **Met**: loading, empty, error and loaded states. · D12 Visual quality, **Partly**: N3. · D13 Accessibility and responsive, **Met**: axe clean at 375, 1024 and 1440, 200 % zoom readable, keyboard works; N1. · D14 Looks like the team's product, **Met**: portal tokens and components. · D15 Speed, **Met**: under 1 s warm, one request per page. · D16 Testability, **Partly**: I1. · D17 First-use intuitiveness, **simulated only**. · D18 Information provenance, **Met**: firm's reason shown, Sample banner. · D19 End-to-end capability closure, **Partly**: the client cannot act from the to-do until the door rows land. · D20 User pain solved, **simulated only**.

## BIC-01–BIC-20 (EXPERIENCE.md §6, the best-in-class checks for case screens)
All **N/A**. §6 covers case-side screens; this is the client portal's Home. No check applies to a read-only client list.

## Graph (P-86)
`graph.mjs` exited 0. `qa/GRAPH.md` does not list `/api/portal/todos`; both routes are named by `check_cp1_portal_todo.ts`. No scaffolding: the demo step uses the product's own Home.

## Journey score
**8.5/10, pass** (no criterion at 0): `screens/CP1-PORTAL-TODO/journey-test-reviewer-2026-12-13.md`.

## Questions (left-out work to log, REVIEW.md §1)
1. Rows CP1-PORTAL-Q, CP1-PORTAL-SIGN and CP1-PORTAL-PAY (the three doors). The agreement and payment to-dos themselves go with SIGN and PAY: CP1-STILLNEEDED lists only answers and documents.
2. The rest of the row's text: per case on Home, the mapped status, amount due and latest unread message. The PR body lists them under "Not built"; they need a row or a rewrite of R1.62's Done when.
3. The portal switch has no staff screen yet: the demo needs `PUT /api/platform/cases/:id/portal-switch`. That belongs to CP1-PORTAL-SWITCH's follow-up, not this row.

## Could not check
A real screen reader; a visible-browser walk by an intended client (D17, D20); a client of a second firm.

Reviewer: Changes c706e10f4eee9ecdcfe26f0065accce55ee85fc6
