# PR #7886 (INVOICE-BUILDER, R1.56): lines for the Lead to post (P-911)

Reviewer: Changes 7ee662e6ef8fa5a3754c2d9ebed2ede373af55c4
(Round 1, fresh reviewer: 2 Important (deposit words must follow trust; tax not proven), 3 Nits, journey 8/10. `screens/INVOICE-BUILDER/review.md`. Breaker on the same head: 1 Major (M1: a retainer panel could start a typed draft for a prospect signer), 7 Minor, `screens/INVOICE-BUILDER/break-report.md`. All fixed in 7322946936.)

Reviewer: Approve 7322946936916683a9162ee43b16793a60b77486
(Round 2, the same fresh reviewer: 0 Important, 2 Nit, 1 Pre-existing, journey 9/10, in `review.md`. Breaker re-check on that head: M1 and m1, m3–m7 fixed, m2 partly, 4 new Minor, in `break-report.md`. All fixed in edba38c811.)

Reviewer: Approve edba38c811afc6a9888bdc6f247d6e639ab50e8f
(Push after Approve, diff 7322946936..edba38c811 only: 0 Important, 1 Nit, 0 Pre-existing. Breaker on the same head: m2, N1–N4 fixed, nothing new, 0 open. The check passes 26/26 on this head. Their notes, copied here because review.md and break-report.md cannot change in the staging commit:)


## Re-review on edba38c811 (19 Dec 2026, same reviewer, head edba38c811afc6a9888bdc6f247d6e639ab50e8f)

**0 Important, 1 Nit, 0 Pre-existing**

Scope: a push after Approve, so I reviewed that push's diff only (P-293), `git diff 7322946936..edba38c811`, and raised nothing outside it.

### My earlier Nits
| Nit | Status | Evidence |
|---|---|---|
| Nit A | Fixed | `add-line.tsx:40`: a server refusal on `unitMinor` now shows the server's own words at the field. Probe on :4771: 3 × 10,000,000.00 shows "The line's amount (quantity × unit amount) is more than one line can hold (21,474,836.47)…" at the Unit amount field and in the notice, never "At most 21,474,836.47.". A unit typed over the limit is still caught on screen first (`contract.ts` `unitOf`; check B4 fail, break m3). |
| Nit B | Fixed | `new-invoice.tsx:88`: the deposit words wait for the trust check to answer (`!trust.isPending`). The check is enabled whenever the retainer panel is open with a token, so it cannot stay pending for ever. |

### The rest of the push
* The toast now appears only when the refusal closed the form (`form.current?.isConnected`, checked after the re-read). Focus then goes to the draft's `h1[tabindex]` (`detail.tsx:76`). My probe: an in-place refusal shows no toast.
* Change puts the focus back in the search (`new-invoice.tsx:103,105`); the check asserts it.
* The unsigned-retainer words say "for a client only (a prospect is billed once won)". This does not change the M1 guard.
* No money logic changed: the server still makes every figure.

### Finding
**Nit 1:** `tests/check_invoice_builder_browser.ts:240`. Bug class: a test line that proves less than its name. The "no toast" half looks for `[role=status], [role=alert]` containing "Line not added:". The Toaster (`components/frame.tsx:293`) has no role, only `aria-live` on `[data-toaster]`. So that half would count 0 even if the toast came back. The behaviour itself is right: my probe read `[data-toaster] p` and found []. The other halves of the line (the server's words, not the limit, and no line saved) do prove something. Fix: count `[data-toaster] p` with "Line not added:" instead.

The check passes 26/26 on this head (builder's run); my probe adds the reading above. It left two more Sample drafts in `xr_studio_invbuild` on :4771.

Reviewer: Approve edba38c811afc6a9888bdc6f247d6e639ab50e8f


## Re-check on edba38c811 (19 Dec 2026)

Same copy :4771 (restarted by the builder with this head; I checked that the served bundle has the new words), not restarted by me. user-F, same fixtures.
* **m2 fixed.** Typed "Late line", issued the draft through the API, then double-clicked Add line: one toast "Line not added: This invoice is issued: it can't be edited. Use a credit note. Nothing was saved.", focus on the invoice heading `H1 "INV-0013 Open"`, and the next Tab goes to Record payment…. No line was stored.
* **N1 fixed.** 2 × `20,000,000.00`: Unit amount shows the server's words ("The line's amount (quantity × unit amount) is more than one line can hold (21,474,836.47). Nothing was saved."), not "At most 21,474,836.47.". m3 still holds: `21474836.48` is refused before sending.
* **N2 fixed.** The product refusal and a tab in the description: notice plus field, no toast. A success after the refusals gives only "Fee line added.".
* **N3 fixed.** Enter on Change puts focus in the empty Bill to search; typing again finds the client.
* **N4 fixed.** Unsigned retainers (prospect signer and client signer) now read "A typed invoice is started from New invoice on Invoices, for a client only (a prospect is billed once won)." Start draft stays disabled.
* New tries on these lines (double click on a refused line, Tab after the heading, re-search after Change): nothing new found. No page errors.

Count on edba38c811: 0 Major, 0 Minor open from this report.

Follow-ups left open (not blocking, for the Lead's backlog):
* Re-review Nit 1 (test only): the "no toast" half of the N1/N2 line counts `[role=status], [role=alert]`, which the toast area does not carry; it should count `[data-toaster] p` with "Line not added:". The behaviour is right today (reviewer and breaker probes). Left unchanged so the approved head stays; a one-line test fix if the Lead allows round 3.
* PR Question 3: the server's create (`drafts.ts`) does not check the person is a won client; the screens no longer reach it.
* Left out, named in the PR body: "Invoice anyway?" on an unsigned retainer; live summary; Save or Delete draft.
