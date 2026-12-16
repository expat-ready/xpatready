# BULK-MINOR-E: break report (PR #7457, head 0166aaa4d7)

Breaker, 16 Dec. Copies were isolated (:4441 to :4444), started and stopped in the same command. Live AI was off; cost US$0.
Data came from the product's routes (`setup_visitor_visa.ts`, `setup_c83_walk.ts`), with SQL only to mark a link accepted.
Screenshots are on this copy only.

**Verdict on 0166aaa4d7: Changes.** It has one Major (QA-436) and two Minors. Nothing is a Blocker.

Note: this checkout was shared with the builder, who pushed 1deac8a5af, 5cdaf31463 and 1cd0f46721 during the run.
- Run 1 (:4441) started at 18:43, before 1deac8a5af (18:44). Its API and web build are 0166aaa4d7, so the QA-436 and QA-1130 results below are for the reviewed SHA.
- Later runs served newer code. 1deac8a5af says it fixes F1. Retest F1 on the new head. It is not checked here.
- privacy.tsx did not change between these SHAs, so the QA-368 results hold for 0166aaa4d7.

## Findings

### F1 (Major) QA-436: "Review done" shows on a round whose approval was withdrawn or replaced by a newer round
Plain name: representative's review, "Review done" notice.
1. Solo firm round from `setup_c83_walk.ts` (approved, then a fact typed). Open `/cases/<solo>/representative-review/<round>` as the solo representative.
   - Expected: no "Review done", because the forms read "Approval withdrawn".
   - Actual: the notice "The filing is approved. Next: Ready to file, where the case officer records each submission." shows next to three "Approval withdrawn" chips and the button "Re-approve 3 changed forms".
   - Screenshot: 436a-solo-done-and-reapprove.png.
2. Send round 4 with both filings and approve both. Then the officer changes a fact on the spouse's IMM 5257.
   - Expected: the round is no longer done.
   - Actual: it still says "Both filings are approved. Next: Ready to file…", with "Approval withdrawn" on IMM 5257 and "Re-approve 1 changed form" on the same page.
   - Screenshot: 436d-done-and-withdrawn.png.
3. Send round 5 with the principal's filing, which is now under review again. Then open round 4.
   - Actual: it still says "Both filings are approved. Next: Ready to file".
4. The case officer, a read-only viewer, sees the same false notice and its "Open Ready to file" button.

Cause: `roundDoneWords` (web/src/runtime/minor-batch-e.ts:39) reads only `status === "approved"`. It never reads `reapprovable`, `withdrawn` or `latest`, which the API already sends (api/src/review-rounds.ts compose). The call is at web/src/runtime/representative-review.tsx:141.
The page sends people to Ready to file while the representative still has to re-approve. That is wrong guidance on an approval screen.

### F2 (Minor) QA-368: double-clicking "Send a new link" sends two new links
Plain name: the principal's Resend to an adult who accepted their link.
- Steps: the link is accepted. Press Resend and the dialog opens. With the POST delayed 1.5 s, double-click "Send a new link".
- Expected: one new link (one POST).
- Actual: `person_link` rows for the partner went from 2 to 4. Two new links were sent, and the first email's link was dead on arrival.
- Cause: `busy={resend.isPending}` takes effect only after React Query's next notify. No ref guard or `idempotencyKey` is sent (web/src/runtime/privacy.tsx:110, 163).
- The one-press Resend on main has the same race. The new confirm step was the place to close it, and it did not.

### F3 (Minor) QA-353: a document about someone else is named as being "on file" for this person
Plain name: Fill from documents, "nothing to read" words.
- Code: `onFile` takes every document in `read` that is out of scope (api/src/case-documents.ts:355). That includes:
  - documents whose `aboutOf` is another person, such as an absent parent's passport copy. Challenge M3 kept that out of `byPerson` ("never offered for this person"). `onFile` names it again in this person's message.
  - documents whose reader does take this section's facts, but for another subject. The message then says "no reader takes a fact of this section from it", which is false.
- Expected: list only documents about this person.
- This was found by reading the code. It was not run live (no upload set up).

### F4 (Minor, test gap) QA-1130 has no row in the PR's own test
- The PR body says each row has FIX, fail-side and WIRED lines. `tests/check_bulk_minor_e.ts` has none for QA-1130 (the public trust page's logo link), and neither does `check_ir8_trust_browser.ts`.
- Removing `home="/"` (public-trust-page.tsx:18) would pass every suite.
- The builder's later 5cdaf31463 drops QA-1130 from the PR. If that holds, this point goes away.

## What held
- **QA-368 (Resend after the adult accepted):**
  - Before acceptance: no warning, no dialog, one press sends one link (1 to 2).
  - After acceptance: the line and the dialog say "Sample Partner is using their link. Resend sends a new link to p•••@example.com: the one Sample Partner uses stops working, and they enter a new code."
  - Keyboard: Enter opens the dialog. Escape closes it and sends nothing (count unchanged), and focus returns to Resend.
  - After a successful send, focus is on Resend and the warning is gone, because the link is no longer accepted.
  - A refused resend (409) closes the dialog and the toast "Sample refusal for the break test." shows.
  - Firm kind (staff's link to a new address, expired): no Resend button and no warning.
  - No sideways scroll at 390 px.
- **QA-436 (filing order):**
  - Ticked spouse first, the round still lists the principal's filing first (byFilingOrder). A filing missing from the order goes last; Array.sort is stable.
  - Round 1 (one approved, one sent back) shows no notice.
  - "Open Ready to file" works by keyboard and opens `/cases/<id>#forms` with the Ready to file panel visible.
  - No sideways scroll at 1024 px.
- **QA-378 (code read):**
  - `withdrawnTooltip` covers every `Withdrawn` value; "facts" and "none" fall back to the old text.
  - The barcode suffix condition is the same as main's.
  - "an online form has none" appears only when the channel is ONLINE.
  - Mixed file and fact withdrawals keep the wording "changed forms".
- **QA-847 (code read):**
  - A failed upload still shows its `role=alert` text.
  - A removed file's own line (aria-live, danger style) says why.
  - Before the list holds the new file, the status line says "Uploaded ✓ — we're checking it".
- **QA-800 (code read):**
  - Dotted actions and lines without an entity keep their type.
  - "case document:uploaded" still reads "Document uploaded" (the action table is checked first).
  - Other entities read as plain words ("Person link: accepted"). The kind and the filters are unchanged.
  - Not verified live: the timeline route refused the x-actor header with 401.
- **QA-1212:**
  - The unknown-age principal is named by the rule's condition. A principal of known age, 18 or older, is still named.
  - The only screen that shows providers (checklist.tsx:286) uses `providedBy`.
- **QA-1130, on 0166aaa4d7:**
  - The /trust logo is a link to "/". It is the first Tab stop.
  - Its accessible name is "Trust home"; the PR body already raises this.
  - Signed-in staff who press it reach /cases.
  - No sideways scroll at 512 px (200 % zoom).
- No page errors in any run.
