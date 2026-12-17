# Review: bulk Minor lane G (raw errors and money robustness), round 1

Branch `claude/festive-fermat-4y5e9m`, reviewed commit `0e977ce1b9c0b3fbf21015bd93dcda4c1e3e313a` against origin/main `236fd5dd13`
(head `02d96baa27` changes only the PR body, so the code reviewed is the head's). Risky PR (REVIEW.md §5): it touches money (trust reads, draft invoice writes).

**0 Important, 2 Nit, 2 Pre-existing**

## What was checked
* Full diff `236fd5dd13..0e977ce1b9`, one commit per row, against each row's claim and the cancel rule in `trust/service.ts:170-179`.
* Every new or changed check run here (isolated copy `rvg` on :4446, stopped after; never :4400):
  * `check_minor_g_draft_busy.ts` 10/10
  * `check_fo7v_reversals.ts` 31/31 (QA-912's 3 lines pass)
  * `check_fo7s3r_trust_request_list_browser.ts` 24/24 (QA-845 passes)
  * `check_minor_g_browser_401.ts` 3/3
  * `check_minor_g_template_missing.ts` 3/3
  * `tests/qa/check_qa1190_golden_words.cjs` line (2) PASS (line (1) still FAILs, as the PR says: left open for qa)
  * `demo-golden.sh 4479` prints only `refused: no demo copy answers on :4479`
* Probes of the 401 page: POST → its own problem answer, HEAD → JSON, `*/*` and `application/json` → JSON. The app's own file reads use fetch (`web/src/pages/preview.tsx:158`, `runtime/forms.tsx:290`, `documents-drawer.tsx:153`), so they keep the problem answer. The in-app navigation links (`/api/attachments/:id/file`, `/api/intake/held/:id/file`) do not answer 401, so a signed-in person never reaches the page from them.

## Per row: correct, and does it fix the root cause?
* **QA-912 (paid net of reversals). Correct; root cause.**
  * `netPaid` (`trust/reads.ts:33-35`) is `sum(greatest(net, 0))` over the request's payments.
  * The cancel rule (`service.ts:175-179`) is `count/sum(net) where net > 0`, with the same per-payment net (the payment plus the sum of the corrections against its deposit entry).
  * So paid > 0 exactly when cancel refuses PAID, and the minor amounts are the same.
  * One SQL piece serves both reads (`reads.ts:47`, `list.ts:62`).
* **QA-845 (stale-tab refusal words). Correct; root cause.** The refusal is moved to the page's state, which outlives the row.
  * `onDone`'s new third argument is optional and defaults to `"ok"`. Both callers (`trust/party.tsx:104`, `requests/detail.tsx:65`) pass `answer.onDone` unchanged.
  * `data-prepared-said` now carries a value. The selectors that use it (`check_fo7s3r…:136-137`, `qa_r160_explore.ts:186,190`) match on presence, so nothing regresses.
  * `ended()` closes both dialogs before the page takes focus. `once()`'s `finally` still refreshes, so the row goes.
* **QA-615 (draft writes under load). Mostly root cause.**
  * Limits are set on all four writes. P2028, P2034, deadlock (40P01) and lock wait (55P03) become a worded 503.
  * Other errors, and HttpExceptions from inside (NOT_FOUND, ISSUED, ROW_ON_INVOICE from `copyRows`), pass through unchanged. I checked that no problem detail matches the busy pattern.
  * The P2002 "duplicate position" clause treats a symptom (Pre-existing 1).
* **QA-282 (file address opened while signed out). Correct for the file address.**
  * The page shows only for GET with `text/html` preferred, so non-GET requests and the app's fetch calls are excluded.
  * The page is static: no reflected input, no route, no detail. It meets the CSP (`style-src 'unsafe-inline'` is allowed).
* **QA-1346 (b) (template not found). Correct; root cause on this page.**
* **QA-1190 (2) (one refusal line). Correct.** `set -euo pipefail` (demo-golden.sh:15) makes curl's failure reach the `||` branch, and `-s` hides curl's own error line.

## Findings
1. **Nit: the duplicate-position match is too broad** (bug class: over-broad error match).
   * Where: `api/src/client-money/invoices/drafts.ts:69`.
   * `/money_invoice_line|MoneyInvoiceLine|position/` is tested against the message and the meta. A P2002 on any other table whose meta mentions a `position` column would also read as "busy".
   * Today none of the four writes touches such a table, so this is safe to leave.
   * Fix: require `meta.modelName === "MoneyInvoiceLine"` and a `target` that includes `position`.
2. **Nit: the 401 page also replaces the client-side 401s, and sends clients to staff sign-in** (bug class: answer too generic).
   * Where: `api/src/main.ts:185,196`.
   * Every 401 on a GET that prefers HTML gets "Sign in to open this" and a link to the staff `/sign-in`. That includes the client portal's and the personal link's own 401 answers (`platform/client-identity/service.ts:40-46` "Access paused", "Account closed", "Portal closed"; `person-link.ts:427-435` "Session ended" with the dead-link words).
   * No client screen navigates to those addresses (they are fetch calls), so the reach is a client who pastes an address. Before this PR they saw raw JSON, so nothing got worse.
   * Fix, if wanted: show the page only for staff routes (not `/api/link`, not client identity), or put the problem's `detail` in the page (escaped).
3. **Pre-existing: duplicate line positions under the invoice row lock are not explained** (bug class: root cause not found; this PR treats the symptom).
   * Where: `drafts.ts:141` takes `for update` on the invoice row before `:164-167` read `max(position)` and insert. Under read committed, the statement after the lock wait sees the committed line, so two adds should never collide.
   * QA-615 nonetheless saw 2-3 such 409s. The new clause turns them into "try again" (honest: nothing was saved), but a lost lock would now look like load.
   * `check_minor_g_draft_busy.ts` proves only the mapping, with a stand-in database.
   * For a later row: reproduce 200 concurrent adds on a copy, with the new limits, and find out whether P2002 still happens and why.
4. **Pre-existing: a stale tab's "Don't send" cancels a request that was already sent, and says it was never sent** (bug class: stale read acted on, A622).
   * Where: `web/src/modules/client-money/trust/requests/prepared-actions.tsx:88`; `api/src/client-money/trust/service.ts:153-179`.
   * `cancel()` refuses only CANCELLED and PAID. If another tab sent the request (numbered, client emailed), "Don't send" in the stale tab cancels it, and the screen says "Not sent: … is cancelled, with no number. The client is not emailed." Both statements are false.
   * This PR's ALREADY_SENT entry in `ENDS_PREPARED` (`:25`) can never fire for Don't send, because the route never refuses with it. The PR body's "(Send, Edit amount, Don't send)" overstates this for ALREADY_SENT.
   * Found by reading the code; not driven in a browser.
   * Fix (a later row): Don't send passes "expect prepared" and the route refuses ALREADY_SENT, or the success words come from the route's answer.

## Questions (left-out work, P-582)
* QA-1346 (a), (c), (d) and QA-1190 (1) stay open, as the PR says. QA-913 (needs a migration) and QA-155 (changes the checklist's contract) need rows of their own.
* Findings 3 and 4 need register rows.

## Journey test (reviewer role, `.claude/skills/journey-test`): 8.5 / 10. Pass.
This is a short reviewer walk for a bulk fix PR with no screens folder, not a full journey set.
* Journeys covered:
  * signed out, a file address opened in a browser: walked headed at 400, 1024 and 1440 px, with axe;
  * a stale tab's Send on a cancelled deposit request: the builder's browser check, rerun here;
  * a wrong template id at 1440 px: the builder's browser check, rerun here;
  * a full reversal, then the request reads Sent at 0 and Cancel is accepted: the data check, rerun here.

| Criterion | Score | Evidence |
|---|---|---|
| task completed | 1 | every row's check passes on the copy |
| next step obvious | 1 | the 401 page's Sign in link goes to `/sign-in`; "← All templates" is present |
| plain words | 1 | 503 "nothing was saved. Try again in a moment."; "Template not found" + one sentence |
| feedback and state | 1 | the stale-tab refusal stays in the page's status line with focus on it (`focus: answer`) |
| correct data | 1 | the reversed request reads paid 0 and Sent in both reads; cancel 200 |
| error recovery | ½ | Pre-existing 4: a stale Don't send on a sent request reports a false outcome |
| accessibility and screen sizes | 1 | the 401 page: axe WCAG 2.2 A/AA shows 0 violations at 400, 1024 and 1440 px, no sideways scroll |
| speed | 1 | nothing slow seen; the draft writes' limits are 10 s wait and 20 s run |
| visual quality | ½ | the 401 page is plain HTML outside the app's frame (no firm brand); acceptable for an API address |
| trust and sources | 1 | no AI or immigration values touched |

Not tested: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); P2002 under real concurrency.

Reviewer: Approve 0e977ce1b9c0b3fbf21015bd93dcda4c1e3e313a

## Round 2 (diff only: `git diff 0e977ce1b9..01f137a248`, REVIEW.md round 2)
**0 Important, 1 Nit, 0 Pre-existing** (new in this round; round 1's findings are answered below)

The diff covers 4 code commits plus records. `c03cca357d` came after the named head. It touches only `qa/reviews/…pr-comments.md`, so there is no code in it to review.

### Earlier findings
* **Finding 4 / break B1 (Don't send in a stale tab cancels a sent request): fixed at the root cause.**
  * `trust/service.ts:60` adds `whilePrepared: z.literal(true).optional()`. Once the row is locked (`:170`), `:173` refuses ALREADY_SENT before the paid check and before any write.
  * It can only add a refusal, never permission to do more. `false` or any other value fails the strict schema with a 400.
  * The flag is optional, so every existing caller of `/cancel` behaves as before.
    * The request page's own Cancel (`requests/detail.tsx:49`) sends no flag. It shows only when `status !== "Prepared"`, so cancelling a sent request still works.
    * The PREPARED row on that page uses `PreparedActions` (`detail.tsx:65`), which now sends the flag (`prepared-actions.tsx:86`).
  * `r.number` is never null when `r.sent` is true: the browser line read DR-0003.
  * The words point the user to the path that still works ("cancel it on the request with a reason").
* **Finding 1 (draftBusy's P2002 match too broad): fixed.**
  * `drafts.ts:69` now needs `meta.modelName === "MoneyInvoiceLine"` and "position".
  * Checked that Prisma 7.10.1's runtime really sets `modelName` on a P2002. `resolveErrorMeta` resolves it from the table, or from the model the operation ran on. The line insert is `tx.moneyInvoiceLine.create` (`:167`, `:335`), so the clause still fires on a real collision.
  * A new test line covers another table's `position` key.
* **Finding 2 / break B2 (the 401 page sends clients to the staff sign-in): fixed.**
  * `escapeHtml` (`main.ts:189`) covers all five characters that matter in HTML text (`& < > " '`). The detail is the only value put into the page; `path` is only tested by the regex.
  * `CLIENT_SIDE` (`:188`) matches the real client route prefixes in `api/src`: every `@Controller("api/portal…")`, `"api/link…"` and `"api/public…"`.
    * `client|sign|pay` match no top-level controller today, which does no harm.
    * The `(\/|$)` anchor keeps `/api/portalx` and the staff `api/platform/.../portal/default` out.
    * `req.path` carries `/api` because Nest sets no global prefix.
  * Probed on the copy:
    * `/api/portal/me` and `/api/link/still-needed`: 401 page with the client's own words and no `/sign-in` link.
    * `/api/front-office/...` and `/api/system/staff`: 401 page with the Sign in link.
    * `/api/public/forms/x` and `/api/portalx`: 404 problem JSON.
* **Break B3 (the words blame "this invoice" when the whole app is busy):** the words are now true for a full connection pool. Retry-After was left out on purpose and that was said openly (no 503 in the app sets it); that is fine for a Minor.
* **Finding 3:** unchanged and still Pre-existing. It needs its own row.

### New finding
5. **Nit: the staff 401 page now shows the guard's technical words** (bug class: jargon on screen).
   * Where: `api/src/main.ts:192`, which shows `detail`. The words come from `platform/identity/service.ts:140` and `keys.ts:57`.
   * A signed-out staff member who opens a link in a browser reads "Sign in first: this needs a staff member's session (a bearer token)." Round 1's page used no such words.
   * Fix: on staff addresses, keep the fixed sentence and leave `detail` out. Or reword the guard's detail without "(a bearer token)", since the JSON answer reads the same words. Client addresses keep their detail, which is the part B2 needed.

### Checks run (isolated copy rv2 on :4448, AI_LIVE=off, PLATFORM_IDENTITY=local; stopped after)
* `check_fo7s3r_trust_request_list_browser.ts`: **25/25**. This includes the new B1 line (DR-0003 stays `true:false`; the warning keeps focus) and the existing QA-845 lines.
* `check_minor_g_browser_401.ts`: 5/5.
* `check_minor_g_draft_busy.ts`: 11/11 (the PR body says 10/10; the new Nit 1 line makes it 11).
* `check_fo7s3r_trust_request_list.ts`: 36/36.
* `check_r160_deposit_send.ts`: 50/50. Both of these call `/cancel` without the flag.

### Journey test (reviewer role), round 2: 9 / 10. Pass.
I re-scored only the criteria the diff touches. A full journey-test run is out of scope in a diff-only round.
* Error recovery: ½ → **1**. In the browser check, a stale Don't send on a sent request now cancels nothing and says why, with focus on the message.
* Plain words stays 1, with Nit 5 noted.
* Visual quality stays ½ (unchanged).

**Verdict: Approve** (no open Important; Nit 5 is optional)

Reviewer round 2: Approve 01f137a24876d45a1d531cc39d7057feb2d41dc2
