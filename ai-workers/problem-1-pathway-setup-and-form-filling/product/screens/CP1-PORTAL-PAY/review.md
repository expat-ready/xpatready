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
