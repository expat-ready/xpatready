# Break report: QA1321-INVOICE-CASE (an invoice draft carries its case)

PR #7364, branch `claude/runtime-qa1321-invoice-case`, commit 6a56564f. Breaker run (money, permissions), 16 Dec 2026.
Scope: the backlog row's build cell only. Not findings by rule: company-billed invoices reaching the client portal, the
FO-7s1 part 2 invoice builder, a route that applies credit to a draft.
How: one isolated copy `qa1321x` on :4439 (`AI_LIVE=off PLATFORM_IDENTITY=local`, stopped at the end), the builder's
fixtures (`tests/runtime/cp1-family.ts`, `tests/lib/money-visible.ts`), staff sign-ins user-R (Owner), user-O (Case
officer on both cases), user-T (Case officer on no case), user-F made Read only, user-S (another firm), the client
portal sessions of Client A and Client B. Scratch scripts only, under the session scratchpad. Live AI off; US$0.
Baseline: `tests/check_qa1321_invoice_case.ts` on the copy: 27/27 pass.

## Findings

| # | Attempt | Expected | Actual | Severity | Where |
|---|---|---|---|---|---|
| F1 | Stale page, two sessions: open a draft's page (no case). In another session, PUT a case on it. On the open page choose "No case", press Save case. Reverse too: page loaded with the case, case removed elsewhere, press Save case. | The save reaches the server (or the page reloads the draft first), so the page and the draft agree. | The page compares the choice with the case it loaded, says "No change: this is the draft's case already." and sends nothing. The draft keeps the other session's value: it has a case the page says it does not have (the client will get a pay to-do), or it has no case though the page shows one (no pay to-do: the bug this item fixes). The header still shows the old case. | Minor (needs a change in another session; no money moves, but the page states the wrong case) | `web/src/modules/client-money/invoices/case-picker.tsx:38` |
| F2 | Same two sessions, different cases: page loaded with case X (or none), another session sets case Y, the stale page saves case Z. | Either refused as changed since loaded, or the person told it replaced Y. | Last write wins with no warning: the PUT body has no version or expected value, so Y is replaced. The audit line keeps before/after, so the record is honest. | Minor | `api/src/client-money/invoices/drafts.ts:207-225` (`CaseIn` takes `caseId` only) |
| F3 | Keyboard only: Tab to Case, ArrowDown, Tab to Save case, Enter. | After the save, focus stays on Save case (or moves to the status line). | Saved and announced (role=status), but focus drops to `<body>`: Save case becomes disabled while busy and loses focus, so the next Tab starts again at the top of the page (WCAG 2.4.3). | Minor | `case-picker.tsx:61` (`busy={busy}`); `web/src/components/ui/controls.tsx:38` (`disabled={disabled \|\| busy}`) |
| F4 | Hide a draft from the person who started it: user-T (sees Client A, sees no case) starts a draft for Client A; user-R (holds agent/invoice:edit, sees the case) PUTs Client A's case on it. | For the Lead to decide. This follows C5 (visibility by case when the invoice has one), so it may be intended. | user-T's GET on their own draft is now 404, the draft is gone from their list, and they cannot undo it (their PUT is 404). They get no notice. Removing the case (null) shows it to them again. | Minor (needs agent/invoice:edit; how C5 is meant to work, not a leak) | `api/src/client-money/reads/visibility.ts:19` with `drafts.ts:225` |

No Blocker and no Major found.

## What held (attempt → result)

* **Cross-firm ids everywhere:** another firm's staff PUT/GET on a firm A invoice → 404 invoice. Firm A's case on
  another firm's draft (create and PUT) → the one 404 "No such case in your firm.". Firm A's case in firm A on another
  firm's person → 404. Nothing written.
* **Unknown id, case outside C5 (user-T), another client's case:** 404 (same words as another firm's) / 404 / 422 at
  `caseId` "This case is another client's". Holds on create, on PUT, and on a retainer draft. On a retainer draft a
  refusal writes no invoice and uses up no fee row; the same retainer with the right case then gives 201, one line, and
  the case is in the audit line.
* **Body shapes on PUT:** `[]`, a string, a number, `null` (400), `caseId` as an array, object, number, boolean, `""`,
  padded id, "undefined", a `__proto__` key, a `constructor` key, an extra key, an unformatted text/plain body → each
  422 (or 400), nothing written. A 2 MB string → 413. A missing `caseId` → 422. Upper-case case id and upper-case
  invoice id → stored lower case; the same case again writes no second audit line. A duplicate JSON key takes the
  last value (ordinary JSON). A form-encoded body is parsed and checked like JSON: staff routes are bearer-token only,
  so there is no cross-site form risk.
* **Create shapes:** `caseId: null`, `""` and an array → 422; a `__proto__` caseId → 422; no invoice written.
* **Roles:** Read only → 403 on PUT, GET /cases and POST. The client portal session on all three → 401. A Case officer
  (create, no edit) on someone else's draft → 403 for null and for a case, including on an issued invoice (403 before
  409). The same officer on their own draft → 200.
* **Another client's portal:** Client B's draft cannot take Client A's case (422). Client B's issued invoice with Client
  B's case shows only in Client B's portal, never Client A's.
* **Issued:** set, remove, unknown id on an issued invoice → 409 ISSUED, row and audit lines unchanged. GET /cases on an
  issued invoice only reads.
* **Concurrency:** 10 identical PUTs at once → all 200, exactly one audit line. 10 set/remove PUTs at once → the audit
  chain is unbroken (each before = the previous after) and the final row = the last after. 42 races of PUT against
  issue (both orders, set and remove, issue sent first with 0–4 ms offsets) → every PUT 200 or 409 ISSUED, never 500.
  A 200 always had its audit line and a 409 none. The issued event's case always equals the stored case. The row lock
  in `setCase` and issue's lock order hold.
* **Merged-away client** (tombstone planted): PUT case, PUT null and POST with a case → 409 PARTY_MERGED, nothing
  stored.
* **Sees the party but not the case** (user-T): no case in the list (GET /cases → `[]`), cannot set it (404), and cannot
  see or clear a draft that has a case (404). The reverse (sees the case but not the party) cannot happen: the party
  half of C5 includes the linked parties of the caller's cases (`visibility-adapter.ts:38`).
* **Trust path through the shared check:** a request with an upper-case case → 201; unknown case → 404 "No such case
  in your firm."; another client's case on a request and on a deposit → 422 at `caseId` with the same words; a good
  deposit on the case → 201. Only the 201s wrote a row. The error bodies are field for field what `badField` and
  `notFound("case")` gave before.
* **Audit:** `invoice.draft_created` carries `caseId_after`; `invoice.case_changed` carries before/after; one line per
  change.
* **Picker UI:** double click and triple click on Save case → one or two PUTs but one audit line (the server repeat is a
  no-op). An issued invoice in another tab → the 409's words in a notice, nothing saved. Another client's case forced
  into the list → the 422 at the field, `aria-invalid` and `aria-describedby` set. Reload straight after Save → saved
  once and shown after the reload. 1024 px, 200 % zoom (720 CSS px) and 320 px: no sideways scroll, the controls stay in
  view, 44 px tall at 320. No page errors.

Not tried: a case whose portal is switched off or closed (outside this row). axe was not re-run (the builder's browser
check covers it).
