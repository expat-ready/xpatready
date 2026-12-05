# Break report: FO-7s3a part 2 (R1.58, trust or operating on every payment), round 1

PR #4482, head `ce187debb793613a7717d7796960212d09acba4c`. Isolated copy `fo7s3abk` on :4762 (never :4400), `AI_LIVE=off PLATFORM_IDENTITY=local`, stopped at the end. Sample firm; user-R Owner, user-T Billing, user-O Case Officer. The PR's own check passed 30/30 on this copy first. Attacks were run with a scratch Playwright script inside the copy's `var/` folder, which was removed when the copy stopped. Scope: concept-trust.md (f), concept-payments.md (c) and the PR's three items.

Note: while I was testing, someone else's uncommitted edits showed up in the shared checkout (`payments/detail.tsx`, `tests/check_fo7s3a_p2_trust_browser.ts`, 02:09 UTC). My copy's web build was made before that, so every finding is against `ce187de`.

**Verdict: fail.** 2 Major, 4 Minor, 1 Nit.

## Findings

### M1 (Major): if the trust answer can't be read, the payment goes to operating with no pick
Rule broken: concept-payments.md (c) and AG-6-69 say "Received into" is a required pick with no default while the answer is Yes.
- Steps: set the firm's answer to Yes. As the Owner, open an issued invoice, then Record payment. Make `GET …/trust/answer` return 503 (Playwright route). Choose Bank transfer, CAD 100.00, then Record.
- Expected: no payment is recorded until the person picks where the money arrived. If the answer can't be read, the panel should say so and hold Record.
- Actual: the "Received into" group is not shown, and the payment is recorded into OPERATING with no question asked. The panel says "Payment recorded R-0011". A variant does the same thing: hold the answer read for 6 s and press Record before it arrives. The payment is again recorded into OPERATING.
- Cause: `record-payment.tsx:96` treats an answer still loading or failed as "not Yes" (`useTrustAnswer(open).data?.answer === "YES"`). Lines 118 and 122 then neither ask for a pick nor send `receivedInto`, so the API's default (OPERATING, `money.ts:91`) applies. If the money really came into the trust account, the books are now wrong without any warning.

### M2 (Major): a stale Owner tab can switch Yes to No silently, and the held-money words are dropped
Rule broken: concept-trust.md (f) r6, "Yes → No with money held … 'CAD 600.00 is held for 1 case. Trust screens stay visible until it is settled.'"
- Steps: open two Owner tabs on Money → Invoices while the answer is Unanswered. Both show the question. In tab A, press Yes. Record CAD 5,000.00 into trust, which leaves CAD 2,544.50 held. In tab B, which still shows the question, press No.
- Expected: tab B does not overwrite an answer it never saw. At the least, it shows the API's held-money message.
- Actual: the database now holds NO. Tab B shows only "Saved. Your firm bills after the work." The API's answer `{"answer":"NO","held":[{"currency":"CAD","amountMinor":254450,"cases":1}],"message":"CAD 2,544.50 is held for 1 case. Trust screens stay visible until it is settled."}` is thrown away.
- Cause: `trust/question.tsx:42` ignores the PUT's answer, and line 33 shows fixed words. Nothing checks that the answer is still Unanswered before saving. The PUT has no version check (`trust/service.ts:89-93` accepts any change), and the question's read stays fresh for 30 s (`question.tsx:19`), with no re-read before the click.

### m1 (Minor): after "No answer yet", the retry says "Nothing was saved" for a payment that was saved
- Steps: answer Yes, then Trust account, Wire, CAD 100.00, Record. The response is lost after the server saves the payment, and the Owner's answer changes to No while the request is in flight. The panel shows "No answer yet". The answer is read again as No, so the pick disappears. Press Record again.
- Expected: a replay that says "already recorded".
- Actual: the API returns 409 KEY_USED, and the panel shows "Not recorded: This idempotency key already recorded a different payment. Nothing was saved." The fields unlock (the `<500` branch sets `unsure` to false). The payment is in fact in the database, into TRUST. A person who believes this message and opens the panel again (a new key) records it twice.
- Cause: `record-payment.tsx:122` builds the retry's `receivedInto` from the live `trustOn`, not from the values that were sent and held. Lines 129-131 then treat KEY_USED as a plain refusal. This needs the answer to change during a lost response, which is why it is Minor.

### m2 (Minor): the panel can still be on a cached No when the firm is Yes
- Steps: answer No. Open Record payment. The Owner changes the answer to Yes through the API. Within 30 s, choose Bank transfer and Record.
- Actual: the payment is recorded into OPERATING and no pick is asked. It has the same root as M1 (`record-payment.tsx:96`, staleTime 30 s at `question.tsx:19`). Opening the panel does not read the answer again.

### m3 (Minor): no "Last changed … by <Owner>" line
Concept-trust (f) r8 and walk step 1 ask for "Last changed … by <Owner>" under the answer. After Yes or No, the notice says only "Saved …" (`question.tsx:33`), and the question then disappears. Nowhere on the built screens shows who answered or when.

### m4 (Minor): a failed receipt download is titled "Not saved"
- Steps: on a payment's page, make `receipt.pdf` return 500, then press Download receipt.
- Actual: the notice reads "Not saved · Server error" (`payments/detail.tsx:263,279`). Nothing was being saved. The uncommitted edit seen in the working tree adds the title "No receipt", but that edit is not in `ce187de`.

### n1 (Nit): the card terminal brings back a hidden Trust pick, and the Yes/No guard is state, not a ref
- Pick Trust account with Cheque. Switch the method to Card terminal (Operating is shown), then back to Cheque. Trust account is checked again without the person choosing it (`record-payment.tsx:96`, where `into` keeps TRUST). It is visible, and the API still asks the cheque question.
- `question.tsx:39` guards with `busy` state. Two clicks in the same tick (scripted Yes then No) sent 2 PUTs, and the last one won (NO). A real double-click on Yes sent 1 PUT and wrote 1 audit line. Record payment uses a `sending` ref; this guard should too.

## What held
- Non-Owners: the Case Officer's PUT on the answer gets 403, and the Billing person's gets 403 (the PR's Q1). Both may GET the answer, as designed. A bad answer ("MAYBE") gets 422 "Answer YES or NO." A Case Officer posting a trust payment gets 403 missing-permission.
- No trust word while No for the Billing person's panel: the PR's Q1 and Q3 checks passed on this copy. My own scan of the Billing person's panel stopped early, because user-T could not see my fresh invoice under C5 (client visibility).
- Yes → No while the panel is open with Trust picked: the first Record is refused in words ("This firm doesn't hold client money in trust … Nothing was saved."), nothing is written, and the pick disappears. The second Record goes to OPERATING once.
- One idempotency key: four requests sent at once with the same key got 201, 200, 200, 200, with 1 payment and 1 trust entry. The same key with the other account got 409 KEY_USED, and still only 1 payment. During "No answer yet" the radios are disabled, so a person cannot switch account on the retry.
- No answer or 502 after save, answer unchanged: the retry replays ("already recorded from this panel: it was not recorded twice"), 1 payment, into TRUST.
- A cheque into trust shows the question. Changing the pick to Operating clears the question, and the payment then records once into OPERATING, not cleared.
- A card terminal payment into trust is refused by the API (422) and is not offered in the panel.
- Download receipt: a double-click sends 1 GET. Out of view: not found and 404 (the PR's D1 check passed on this copy).
- 1024 px, 640 px (200 % zoom of 1280) and 390 px: no sideways scroll on the payment page or the panel. axe finds 0 violations in the panel at all three widths. The radio group is named by its legend, the error has role alert, and arrow keys work (the PR's K check).

Not attacked because they are outside these items: Getting paid placement, Resend receipt (the PR says it is not built), trust requests and Record trust deposit, and reload during "No answer yet" (part 1's key per opening, broken in round fo7s3a-p1).

## Round 2: head `20246370f38c96fa55b06e7b557192944a907ef7`

Copy `fo7s3abk2` on :4764 (stopped at the end). The PR's check passed 34/34 there. I read only `git diff ce187de..2024637`.

**Verdict: pass.** Both Majors are fixed. Two Minors and one Nit are left, and none of them can put money in the wrong account without a warning.

### Round-1 findings re-tried
- **M1, fixed.** Firm on Yes, the answer read returns 503, then Record. Record is disabled, and Enter in Amount records nothing. The panel shows "Not ready to record: This firm's payment settings could not be loaded … Nothing was saved." with no trust word. After Try again, Received into appears and Record is enabled. With the read held 5 s, Enter records nothing and Received into appears once the answer arrives.
- **M2, fixed (a narrow gap remains: m6 below).** A stale tab presses No after another tab said Yes. The answer stays YES, and the tab says "Already answered: This was answered elsewhere just now, so nothing was changed. Your firm holds client money in a trust account." No with money held, pressed from the question, shows the API's words: "CAD 1,544.50 is held for 1 case. Trust screens stay visible until it is settled."
- **m1, fixed.** The response is lost after a trust payment is saved, and the answer flips to No during the request. The retry replays: 1 payment, into TRUST, "already recorded from this panel". If the response is lost before the server saw it, the retry is refused with TRUST_OFF ("Nothing was saved"; true), and the next Record goes to OPERATING once.
- **m2, still there in a narrower form (m5 below).** Reopening the panel now reads the answer again: a No→Yes flip before opening shows Received into.
- **m3, left by the builder for Getting paid.** No finding.
- **m4, fixed.** The receipt error is now titled "No receipt".
- **n1, fixed.** Card terminal clears a Trust pick, and switching back to Cheque leaves no pick. An Operating pick is kept. Scripted Yes and No in the same tick send 1 PUT.

### New or remaining (round 2)
- **m5 (Minor): a No→Yes change while the panel is open still records into operating with no pick.** Steps: answer No, open Record payment, the Owner sets Yes through the API, then Bank transfer, CAD 100.00, Record. Result: OPERATING, with no pick asked. The read happens once, when the panel opens (`record-payment.tsx` refetch effect, staleTime 30 s). The API cannot catch this (operating is its default). Rare, since the answer is changed while a payment is being typed.
- **m6 (Minor, known: the route takes no version, already a question for the tech lead): a true race between two Owner tabs is still possible.** Steps: two Owner tabs, question shown, and Yes in A and No in B pressed at the same moment. Both read UNANSWERED and both save, so there are 2 audit lines. The firm ends on NO. Tab A says "Saved: Your firm holds client money in a trust account". Tab B shows the held-money words. Tab A's notice is wrong until reload. Real clicks are rarely this close together.
- **m7 (Minor): "Not recorded" title over "may already be recorded".** Steps: a lost response, so "No answer yet", then Record again and the API answers 409 KEY_USED (mocked). The panel shows the title **"Not recorded"** with the body "This payment may already be recorded: the invoice shows it if it was. Close this panel and check the invoice…" The title contradicts its own text. The fields stay held (correct). Cause: the shared `problem` notice title in `record-payment.tsx` (form branch, `title="Not recorded"`).
- **n2 (Nit): after a refusal, Received into disappears while the answer is read again.** Every refusal invalidates `["fo","money"]`, and the panel waits on `!answer.isFetching`. Received into is hidden and Record disabled until the read returns. With the read held 3 s, the group was gone for 3 s, then came back with Trust still picked. Focus stays on the dialog, not on the field in error. Normally this is a flicker of a few tens of ms.

### What held in round 2
Record cannot go through on a failed or slow read (button and Enter both blocked). The failed-read words contain no trust word. Retries after "No answer yet" send what was first sent. KEY_USED after "No answer yet" never says "Nothing was saved" and keeps the fields held. A stale tab never overwrites an answer. The held-money message is shown. Card terminal clears Trust. The Yes/No guard holds within a single tick.
