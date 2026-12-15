# CP1-PORTAL-PAY: review, round 1 (PR #7188, commit 2ef1d0c3434e29058fe333f62efbd76ed1ee3833)

4 Important, 2 Nit, 0 Pre-existing. Risky PR (money, migration, permissions): each Important is fixed, or resolved with a one-line reason, before Approve (REVIEW.md §5).
The head `5bebb50a62` adds only the PR body's results to `2ef1d0c`; no code differs. Reviewer copy: my own on :4436 (`xr_studio_rvpay`, runtime ports, never :4400); :4435 read only.
Verdict (screen skill): **Ship after fixes**. Journey score **8/10** (`journey-test-reviewer-2026-12-15.md`).

## What held (evidence)
* **The emailed link is never ended by the portal.** `clientLink` writes only `portal_pay_token_hash` (`pay.ts:154`). `makeLink` writes only `pay_link_token_hash` (`:115`). After 5 portal issues a staff re-issue still opens the portal link (probe P8: 200/200). The builder's Y3 check passes on my copy.
* **Walls.** `clientDue` and `clientLink` filter on firm, the client's own `personId`, the case and the client's own case list, under `withFirm`. Under the row lock `clientLink` checks again whether the invoice is issued, payable and its firm allows payment (`pay.ts:150-153`), so the read in `one()` cannot go stale (A622).
  - Probes: another person's invoice on Client A's own case is not listed, and its door gives 404 (P1). Client B swapping the case-id prefix gives 404 (P6). On payment hold the to-do goes and the door gives 404 (P5).
  - An upper-case case part opens; an upper-case invoice part gives the one 404 (consistent).
* **FO-6j (sign then pay) is untouched.** `signedStep` and `bindOnce` compare only `payLinkTokenHash` (`pay.ts:270, 338-348`). `lastLinkLine` does not read `invoice.portal_pay_link_made`.
* **Audit and storage.** Each issue writes one line as `person:<id>` (P7). Only SHA-256 hashes are stored (Y2). Parallel issues are serialised by the row lock: 5 parallel issues all answer 200, exactly one token opens afterwards, and 5 audit lines are written (P3).
* **Exports.** The person export drops the new hash (`person-export.ts:52`). The firm export drops it via `SECRET_FIELD` (`ports/audit.ts:38` matches `token|hash`).
* **Migration.** Additive: nullable column, hex check, partial unique index per firm, as `pay_link_token_hash`. The rollback follows the house form (78 of 90 rollbacks delete their `_prisma_migrations` row).
* `check_cp1_portal_pay.ts` passes 19/19 on my copy.

## Findings
1. **Important. Bug class: idempotency key reuse returns an expired page (money).** `api/src/client-money/card/pay.ts:236-245`, the interaction between `session()` and `open()` (`:171-172`).
   - **Cause.** The key hashes `back`, which holds the link's own token, and every new page expires every other page of the invoice. Before this PR an invoice had one live token, so a reused key always returned a live page. Now there are two live tokens.
   - **Repro (my copy, fake rail):** email Pay → page E, live; portal Pay → page P, and E expires; email Pay again → **the same E, expired (404)**, and it also expires P; portal Pay again → the same P, expired.
   - **Effect.** Neither link gives a page that takes a card until the 10-minute slot rolls over. Stripe also returns the stored session for a repeated key. FO-6j signing tokens (same column) meet the same problem against the portal token. The breaker found this too (M1).
   - **Fix.** Never let a reused key answer with a page that another link's click has expired. For example, put a per-invoice page counter in the key, bumped under the row lock whenever `session()` expires others. Add a check: email → portal → email gives a live page each time.
   - The row's "emailed link keeps working" is only half proved: the email link opens, but it cannot take a card after a portal page.
2. **Important. Bug class: the test proves nothing about the person wall (permissions).** `tests/check_cp1_portal_pay.ts:56,120`.
   - Client B's invoice sits on Client B's own case, so the case filter alone stops every "another client's invoice" try. If `personId` is removed from `clientDue` (`pay.ts:131`) and `clientLink` (`:150`), all 19 checks still pass.
   - The PR's Question 2 claims a family member's or a company's invoice on the same case is excluded. The code does exclude it (my probe P1), but no check fails if that is lost.
   - **Fix.** Add a pass/fail pair: an invoice billed to another person (and one to a company) with `case_id` = Client A's case → not listed for A, and its door gives 404 with nothing written.
3. **Important. Bug class: undersized touch target (rule UXL-09, primary buttons on phones).** `web/src/modules/portal/home-page.tsx:165`.
   - `Button` defaults to `h-9`, 36 px (`components/ui/controls.tsx:29`). EXPERIENCE UXL-09: "At 375 px primary buttons are at least 44 px tall" (P-795). Pay is the row's primary action. The breaker measured it at 157×36 (m5).
   - **Fix.** `max-sm:h-11`, as staff `CopyPayLink` does, plus an assertion in the browser check at 375 px.
4. **Important. Bug class: focus lost on error (WCAG 2.4.3, focus order).** `home-page.tsx:157-165`.
   - The busy state uses `disabled`, so the focused button drops focus. On a failed Pay, focus lands on `BODY` and a keyboard user starts again from the top (breaker m3).
   - The same choice also skips the design system's `aria-busy` styling (`controls.tsx:22`: `disabled:not-aria-busy:` shows the "disabled" look). It also leaves a fixed `aria-label` that no longer contains the visible "Opening the payment page…" (WCAG 2.5.3, label in name).
   - **Fix.** Use `aria-busy`/`aria-disabled` and ignore the click while busy (focus stays), or move focus to the alert. Drop the `aria-label`, since the visible text already names the invoice.
5. **Nit. Bug class: stale list after a refusal.** `home-page.tsx:161`.
   - A 404 (paid since the list was read) shows "It may be paid already. Refresh your to-dos" but does not refetch. My stale-to-do walk kept the paid row with "Amount due CAD 250.50".
   - A 500 or a network drop shows the same words (breaker m4).
   - **Fix.** Invalidate `["portal", firmKey, "todos"]` on a 404, and use separate words for other failures.
6. **Nit. Bug class: per-row reads.** `pay.ts:133-135`.
   - `clientDue` runs `invoiceFacts` once per invoice, and once per case from `list()`. `payLink` rebuilds the whole case's to-dos (`one()`) to check one invoice.
   - This is fine at Sample sizes. A single query for the due amounts would follow `firstPayable`'s "SQL first" note.

## Questions (left-out work, for the Lead's register, P-582)
* **Ending the portal link (breaker m1).** A portal-issued link stays live after the client's account is suspended, the case is withdrawn or the portal is switched off. Staff `makeLink` no longer ends "every" link (its header, `pay.ts:7`). Recommendation: a row deciding whether suspend or staff re-issue should also clear `portal_pay_token_hash` (AG10-D4 covers only the emailed link).
* **No rate limit on the portal Pay door (breaker m2).** Each click is one audit line and rotates the token; 40 clicks wrote 40 lines. Recommendation: a row for a per-client rate limit on portal writes.
* PR Questions 1–3 stand as written: no route sets `case_id` on an invoice (FO-7b row), invoices billed only to the client's own person, Home touched.

## Screen-review scorecard (portal knock-on: D1–D20 short; BIC-01–BIC-20 N/A, not a case-side screen)
D1 Requirement fit: Partly (Finding 1). D2 Data integrity: Met (hash only; row lock; P3). D3 Reuse: Met. D4 Rule integrity: N/A. D5 Stability and recovery: Partly (Findings 1 and 5; Back after Pay OK). D6 Freshness: N/A. D7 AI trust: N/A.
D8 Orientation: Met (case number and title on the row). D9 Flow: Met (one click to the pay page). D10 Language: Met. D11 Feedback and state: Partly (Findings 4 and 5). D12 Visual quality: Met (screenshots). D13 Accessibility and screen sizes: Partly (axe clean at 400/1024/1440 and 200% zoom, no sideways scroll; Findings 3 and 4).
D14 Team look: Met (team `Button`, to-do card). D15 Speed: Met (Home settles in about 0.6 s; Pay to the rendered pay page about 1.0 s). D16 Testability: Partly (Finding 2; Finding 1 untested). D17 First-use intuitiveness and D20 Pain solved: simulated only. D18 Provenance: Met (the same invoice number and amount as the email). D19 End-to-end closure: Partly (Finding 1).

## Not checked
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); real Stripe (fake rail only); `graph.mjs` (the builder reports `--check` exit 0; not rerun, to write nothing outside this file).

**Verdict: Block**: not Approve, because Findings 1–4 are open. In REVIEW.md §4 terms this is Changes: each has a clear fix and the approach stands. To fix: 1 (two-link expired card page), 2 (person-wall test), 3 (44 px Pay button), 4 (focus kept on a failed Pay).

Reviewer: Changes 2ef1d0c3434e29058fe333f62efbd76ed1ee3833

---

# Round 2 (diff only: `git diff 2ef1d0c343..9532ea14f8849a7194751e7e97a6aa5099d889f0`, P-277)

1 Important, 3 Nit, 0 Pre-existing. Risky PR (money, migration, permissions; REVIEW.md §5).
Read only the diff since `2ef1d0c343`. Probes on the shared copy :4437 (`xr_studio_runtime_pay3`), my own Sample family and invoices each run (never :4400); scripts in the reviewer scratchpad (`rv2.mts`, `rv3.mts`, `rv4.mts`), not committed.
Journey score **8.5/10** (`journey-test-reviewer-2026-12-15-r2.md`).

## Round-1 findings
* **1 (two-link expired card page): fixed, root cause.** `session()` (`api/src/client-money/card/pay.ts:248-258`) puts a per-invoice turn in the key whenever the link that made the newest page changes.
  - One link only: turn stays 0, `keyed === ask`, so the key is byte-for-byte the old fo7c key. Probe: two sessions give the same URL, live, and the row reads `<hash> 0`.
  - Email, portal, email, portal, then 4 more switches: each answer is a new live page (200). The page it replaced is 404. A repeat on the same link gives the same live page. Turn 0→9.
  - **Staff re-link** (`makeLink`): the new token's first session takes a new turn and a live page; the portal token is 404 (probe rv3). **FO-6j signing link:** `bindOnce` stores its hash in `pay_link_token_hash`, the same `session()` path, so the turn applies. The only page maker is `session()` (`rail.createHostedPayment` has no other caller).
  - **Races.** The read, rail call and write run inside `oneAtATime(invoice)` (`pay.ts:66-73`), so they are serial in one process. 4 parallel alternating sessions: the newest page is live, and the next click on each link is live (turns 7→9). The write runs inside `open()`'s `withFirm(firmId)` (the ALS context follows `.then`), with `firmScope`, so it is inside the firm's walls. The optimistic `where payPageTurn = <read>` matches `IS NULL` on a first page. Across processes, see Nit 2.
  - `PAY Y6` proves it (alternating sessions each live, repeat the same).
* **2 (person-wall test): fixed.** `PAY Y1` and `Y4` now bill `IOTHER` (Client B) and `ICO` (a company) on Client A's own case: no to-do, door 404, no hash written (`tests/check_cp1_portal_pay.ts`). If `personId` is dropped from `clientDue` or `clientLink`, both would fail.
* **3 (44 px): fixed.** `max-sm:h-11`. Measured 44 px at 375 px, and 36 px at 1024 and 1440 px (desktop, fine). `PAYB B1b` asserts it.
* **4 (focus lost on error): fixed for the 500/network path, not for a real 404.** Busy: focus stays on the button (`aria-busy="true"`, words "Opening the payment page…"), and a second Enter is ignored. On a 500 the message takes focus. On a real 404, see R2-1.
* 5 (Nit, refetch on 404): done, but it causes R2-1. 6 (Nit, per-row reads): kept, as allowed.
* Questions: the break m1 answer (staff `makeLink` ends the portal link) is in the diff. It does not conflict with FO-6j: `signedStep`, `bindOnce` and `lastLinkLine` read only `pay_link_token_hash` and the audit `action`/`actor`, never the new `detail` keys. The portal link outliving a suspended account is answered with AG10-D4 (Accepted as the reason; it stays on the Lead's register). Break m2: the limiter is added (below).

## New findings (all inside the diff)
R2-1. **Important. Bug class: focus lost on error, and a test that proves nothing (WCAG 2.4.3, focus order).** `web/src/modules/portal/home-page.tsx:164,172,178`. On a 404, `go()` sets `"gone"`, focuses the message, then invalidates the to-dos. When the invoice really is paid (the case the 404 means), the refetch drops the row, and the `PayButton` and its message unmount with it.
  - **Repro (rv2):** Home loaded, then the invoice paid by hand through the API, then Enter on Pay. At 300 ms, 0.8 s, 2 s and 4 s: row 0, message 0, `document.activeElement` = `BODY`.
  - Two effects: the client never reads "it may be paid already", and a keyboard user starts again from the top. This is round-1 Finding 4 again, on the 404 path.
  - `PAYB B1b` (`tests/check_cp1_portal_pay_browser.ts:62-67`) mocks the 404 while the invoice is still payable. The refetch keeps the row, so the check passes without testing the real case.
  - **Fix.** Hold the "gone" message where the row's removal cannot unmount it: in the To do list, or a live region beside the heading that names the invoice number. Move focus there (or to the To do heading). Change B1b's 404 case to pay the invoice for real after Home loads, then assert that the message shows and has focus.
  - This is a symptom fix of N5 that reopened I4. The root cause is that the message is owned by the row it reports on.

R2-2. **Nit. Bug class: wrong message for the cause.** `home-page.tsx:79,169-170`. The new portal limit's 429 ("Too many tries…") shows "Check your connection and try again" (probe rv4). Fix: a third state for 429 that uses the server's `detail`.

R2-3. **Nit. Bug class: lost update ignored.** `pay.ts:257-258`. The `updateMany` count is not read. With two API processes, a switch made at the same moment could be dropped silently, and the next click on that link would reuse a key whose page has expired. That is round-1 Finding 1 again, but only across instances, since `oneAtATime` is per process. Fix: if the count is 0, log `card_pay_turn_lost` (or re-read and retry once). Not blocking: the app runs one process, as the header's existing note says.

R2-4. **Nit. Bug class: duplicate read.** `pay.ts:121-122`. `makeLink` reads the same row twice under its lock. Fix: one `select: { payLinkTokenHash: true, portalPayTokenHash: true }`.

## What held in the new code
* **Migration** (`20261215100000_…/migration.sql:13-14`). It adds 2 nullable columns and 1 named check (64-hex or null; turn ≥ 0). That is additive; existing rows stay null, so their old key is kept. `rollback.sql` drops them, with `IF EXISTS`. Builder: `check-migration-additive` 59/0. The firm export drops `pay_page_link_hash` by `SECRET_FIELD` (`hash`), and the person export drops both columns (`person-export.ts:52`).
* **Limiter** (`api/src/portal-todos.ts:35-44,96`).
  - It runs after `one()`, so only a real own to-do is counted. Its key is `accountId|<canonical to-do id>`, so different spellings of an id share one count.
  - A 429 writes nothing (`PAY Y7`: 7 issued and 5 refused after 3 earlier, lines = 7). Client B is not held by Client A's limit.
  - It is in memory, per process: Sample, as the header says. The prune runs only above 50,000 keys.
* **Audit wording**: the staff link line now says "the client portal's link stops working" (`PAY Y3`). The `before`/`after` fields carry no hash.
* **Home**:
  - axe WCAG 2.2 AA: 0 at 375, 1024 and 1440 px.
  - No sideways scroll; no page errors.
  - Home settles in about 1.0 s on the shared copy. Pay then opens `/money/pay/<token>`.
  - No `aria-label` covers the visible words (WCAG 2.5.3 holds).

## Questions (left-out work, P-582)
* Running more than one instance: both `oneAtATime` and the new Pay limiter are per process (R2-3). Recommendation: a register row before any horizontal scaling of the API.

**Verdict: Block.** After round 2 an open Important is a Block, and the tech lead decides (REVIEW.md §6). To fix: R2-1 (the gone-message and its focus must outlive the paid row's removal; B1b must test a really paid invoice). Round-1 Findings 1–4 are otherwise fixed; Finding 1 at the root.

Reviewer: Block 9532ea14f8849a7194751e7e97a6aa5099d889f0
