<!-- CP1-PORTAL-PAY review, round 3 (the reviewer's section for screens/CP1-PORTAL-PAY/review.md, kept here as this branch's own records so the Approve on 4f57018660 holds: READY-RECORDS-TAIL). -->

# Round 3 (diff only: `git diff 9532ea14f8849a7194751e7e97a6aa5099d889f0..4f570186601e5108985205a21f66f9cfe58e1556`, the tech lead's "Lead allows round 3:" line, comment 7722061768)

0 Important, 0 Nit, 0 Pre-existing. Risky PR (money, migration, permissions; REVIEW.md §5).
I read only that diff. The code is in 3 files: `pay.ts`, `home-page.tsx` and `check_cp1_portal_pay_browser.ts`. The last commit (f9ee561d..4f570186) changes only the PR body.
Probes ran on the fresh copy :4439 (`xr_studio_runtime_pay5`, never :4400). Each run used my own Sample family and 3 invoices. The script is in the reviewer scratchpad (`r3/probe.mts`) and is not committed.
Journey score **10/10** (`journey-test-reviewer-2026-12-15-r3.md`).

## Round-2 findings
* **R2-1 (Important, focus lost on a real 404): fixed at the root.**
  - **What changed.** The "gone" message used to belong to the row it reports on. It now belongs to the To do section (`web/src/modules/portal/home-page.tsx:235-238,248`): `HomePage` holds `gone` and passes `onGone` down. On a 404, `PayButton` goes back to idle and calls `onGone(t.title)` (`:174`). The section shows `<p role="status" tabIndex=-1 data-todo-pay-failed="gone">` above the list, focuses it, then refetches the to-dos. The row's removal can no longer unmount the message.
  - **The words** name the invoice: "Invoice INV-… can't be paid here now: it may be paid already. Your to-dos are up to date."
  - **My probe, with really paid invoices.** Home loaded, then staff paid by E_TRANSFER, then I pressed Enter on Pay:
    - 375 px, twice in a row (INV-0021, then INV-0022): each time the row went, the message named that invoice, and `activeElement` was the message. Tab went next to the following "Pay Invoice …" button.
    - 1440 px: the same result.
    - axe WCAG 2.2 AA found 0 violations in the gone state, with no sideways scroll and no page errors.
  - **The test.** `PAYB B5` (`tests/check_cp1_portal_pay_browser.ts:95-112`) now pays a second invoice for real after Home loads. It asserts that the row goes, the message names the invoice, and focus is on the message. On the round-2 code it fails: the message is gone and focus is on `BODY`. B1b no longer fakes a 404.
  - **Re-run on :4439:** 14/14.
* **R2-2 (Nit, the 429 words): fixed.** A third state, `tooMany`, says "Too many tries just now. Wait a minute and try again." and takes focus (`home-page.tsx:80,175,179`). `PAYB B1b` fakes the 429 and asserts the words and the focus (passed). The copy is fixed text rather than the server's `detail`. That is acceptable: it matches the server's meaning.
* **R2-3 (Nit, lost update ignored): fixed as suggested.** The `updateMany` count is now read. A lost turn write logs `card_pay_page_turn_lost` with `{ invoiceId, turn }` and no token or hash (`api/src/client-money/card/pay.ts:257-262`). The write itself is unchanged, inside `firmScope` and `oneAtATime`. With more than one process this is said rather than prevented. That stays the round-2 question for the Lead's register (the builder repeats it in the PR body). It is not reopened here.
* **R2-4 (Nit, duplicate read): fixed.** `makeLink` makes one `findFirst` that selects both hashes (`pay.ts:121-122`). The audit wording is unchanged.
* **Re-runs on :4439:** `check_cp1_portal_pay` 25/25 (staff `makeLink`, audit, walls) and `check_cp1_portal_pay_browser` 14/14.

## New findings (inside the diff)
None. Checked and held:
* `PayButton` no longer needs `firmKey` or the query client.
* No other check reads `data-todo-pay-failed="gone"` from inside a row (grep of `studio/`).
* The gone message stays after the list empties, because it sits outside the list branch. It stays until Home remounts. A second gone replaces its words and refocuses (probe).

**Verdict: Approve.** No Important is open. Round-1 Findings 1–4 and round-2 R2-1–R2-4 are fixed: R2-1 and Finding 1 at the root. The register question on more than one API process stands as before (round 2, Questions).

Reviewer: Approve 4f570186601e5108985205a21f66f9cfe58e1556
