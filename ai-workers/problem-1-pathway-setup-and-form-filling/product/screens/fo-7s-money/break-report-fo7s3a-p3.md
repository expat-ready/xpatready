# Break report: FO-7s3a part 3 (R1.58, trust requests and Record trust deposit), round 1

PR #4498. Head at the start: `6c4cff9a395cdcb71d5a603bb043d787f904c308`. At the end the branch head was `0049efaf8`, which adds only a module-card line (`MODULE.rows/FO-7s3a-3.md`); the code is the same. Tested on isolated copy `fo7s3a3bk` on :4766 (never :4400), with `AI_LIVE=off PLATFORM_IDENTITY=local`, started 04:29 UTC and stopped at the end. Sample firm: user-T is Billing, user-O is Case Officer. Attacks used scratch Playwright and API scripts outside the repository. Scope: the PR's four items and concept-trust.md walk steps 3-4 and (e).

Note: during the run, someone else left uncommitted edits in the shared checkout (`record-payment.tsx`, `detail.tsx`, `new-request.tsx` and the check, 04:35 UTC). One of them is a fix in progress for M1 (the reviewer's I1). Every finding below is against the committed code.

**Verdict: fail.** 2 Major, 3 Minor, 2 Nit.

## Findings

### M1 (Major): Record payment puts a payment the person sent to trust into operating, without a word, after the answer turns No
- Steps: answer Yes. As Billing, open an issued invoice → Record payment… → Wire, CAD 100.00, Received into **Trust account**. In the database, set the answer to No. Press Record.
- Expected: the trust pick is refused in the API's words and nothing is saved, or the panel asks again. It should never be recorded somewhere the person did not choose.
- Actual: "Payment recorded R-0014 recorded". `money_payment.received_into = OPERATING`. The panel never says where the money went.
- Cause: `payments/record-payment.tsx:91`. When the m5 re-read finds No, `receivedInto` is dropped (`yesNow && sentInto ? sentInto : null`), so the API's default (operating) applies. This is the mirror of m5. The reviewer's I1 found the same; the fix in the checkout is not committed.

### M2 (Major): a request that has taken money can still be cancelled (two people, or the API)
- Rule: Cancel only while nothing is paid. The PR's "What could break" says Cancel is offered only while nothing is paid.
- Steps (UI): on DR-0013 (CAD 200.00, Sent), open Cancel request… and type a reason. Meanwhile, in another session, record CAD 200.00 into trust on DR-0013. Back in the first tab, press Cancel request.
- Actual: "DR-0013 is cancelled. It takes no money now." Status Cancelled, Paid into trust CAD 200.00 (screenshot `3-cancelled-with-money`).
- Steps (API): `POST …/trust/requests/:id/cancel` on a request that shows Paid (CAD 500.00 of 500.00) returns 200 Cancelled.
- Cause: the screen only hides the button (`trust/requests/contract.ts:30`, `mayCancel`). The cancel itself checks only "already cancelled" (`api/src/client-money/trust/service.ts:123-141`, FO-7t's route), and the dialog does not read the request again before it sends.

### m1 (Minor): on the client's Money page, the deposit panel disappears without a word when the answer has turned No
- Steps: Client B holds trust money. Open Record trust deposit… from the client's page: Cheque, CAD 100.00. Set the answer to No. Press Record.
- Expected: the API's words ("This firm no longer takes money into trust … Nothing was saved.") in the panel, as the request page shows them.
- Actual: the panel unmounts with no message, and focus falls to `<body>` (screenshot `5-answer-no`). Nothing is written (API 409). The person cannot tell whether the deposit went in. The rule itself held: the two actions are gone and the Trust section stays.
- Cause: `record-deposit.tsx:66` re-reads `["fo","money"]` after the refusal. That includes the trust answer, so `trust/requests/actions.tsx:16` returns null and takes the panel with it.

### m2 (Minor): Record trust deposit is offered on an unsent request and always fails
- Steps: clear the trust details, make a request (status Waiting, no DR- number), then open its page.
- Actual: the page offers Record trust deposit… while it also says "Not sent: … cancel this request and make it again". Recording returns "The money rules refused this: only a sent, not cancelled, trust request takes a payment`. Nothing was saved."
- Cause: `contract.ts:28`. `takesMoney` excludes only Cancelled; the database also refuses Waiting and Prepared.

### m3 (Minor): after a cancel, keyboard focus is lost
- Steps: keyboard only, Tab to Cancel request…, then Enter, type a reason, Enter.
- Actual: "Saved" shows, but focus is on `<body>`. The opener the dialog returns focus to is gone, because Cancel is no longer offered (`detail.tsx:76`, `returnFocus={() => cancelOpener.current}`). WCAG 2.4.3.

### n1 (Nit): the refusal shown on the panel has a stray backtick
"…takes a payment`. Nothing was saved." The panel passes the database rule's message through word for word (FO-7t's text, not this PR's).

### n2 (Nit): a Paid request still offers Record trust deposit…, with no hint that it is paid
The panel opens with an empty amount and no word that the request is already paid. A second deposit is accepted and becomes "more than requested" (`extraNote`). This is allowed, but nothing on the panel says it.

## What held
- **Lost answer, then retry** (Playwright: the response was dropped after the server saved it): "No answer yet", fields locked, Record again → one deposit, "R-0007 (trust receipt) recorded". Closing after the lost answer asks "This deposit may already be recorded. Close anyway?". The page then reads Paid, and the receipt stays on the panel.
- **Five concurrent posts on one key:** one payment (201 + four 200 replays). A replay of a recorded key after Yes → No still answers with the same receipt.
- **Cancelled in another tab while the panel was open:** refused with the API's words, nothing written, and the page re-reads Cancelled. A deposit on a cancelled or unsent request through the API returns 409.
- **No card into trust:** Card and Card terminal are not in the list, and the API refuses both (422). USD on a CAD request returns 409. Case Officer (no `agent/payment:record`): create, deposit and cancel return 403, and the page shows no buttons.
- **Answer No:** request and deposit both return 409 "no longer takes money into trust". On the request page, Record trust deposit goes and the open panel shows the API's words. The New trust request dialog stays open with its error.
- **Amounts refused on the field, nothing created:** 0, 0.00, -5, 1e3, 1.005, "1 000", ١٠٠, 999,999,999.99 and 21474836.48 (the API's at-most message). A blank purpose is refused, the purpose is capped at 500, and French, Chinese and emoji text is kept. Double-click on Send request → one request. USD request: "Amount (USD)" on its deposit.
- **Duplicate reference:** a variant in case, spaces and zero-width characters asks; editing the reference clears the question; Record anyway records. A cheque shows "Not yet cleared".
- **Company client:** no Case field; the request and deposit both work, with the "No email address on file" words.
- **C5 (out of view = plain not found):** a client the user cannot see, an unknown id and a malformed id all show the same "Trust request not found" with no amount. The cancel API returns 404 for an unseen request.
- **Keyboard:** Tab reaches the action; focus goes into the panel; Enter records; Escape closes and focus returns to the opener. An empty reason is refused, with focus on the field.
- **390 px, 1024 px and 1440 at 200 %:** no sideways scroll; axe finds 0 serious issues on the page, panel and dialog; Record and Send stay visible. No page errors.
- **Not a finding:** a double POST of a new request through the API makes two requests. This is the documented G20 departure.

## Round 2

Head `293b7b1918d3293d553cc0ecb3029ab467a292ea`, read as `git diff 6c4cff9..293b7b1`. Tested on isolated copy `fo7s3a3bk2` on :4768 (never :4400), with `AI_LIVE=off PLATFORM_IDENTITY=local`, stopped at the end. The PR's own check passed 33/33 on this copy. The branch later moved to `f1768f086`, which adds only review records; the code is the same.

**Verdict: pass.** Every round-1 Blocker and Major is fixed. Two new Minors, both small. The M2 race between the re-read and the POST remains: it is with the tech lead (the route) and not counted here.

### Round-1 findings, re-tried
- **M1, fixed.** Trust account picked, answer set to No, Record → "This firm doesn't hold client money in trust, so a payment can't be received into trust. Nothing was saved." No payment was written. See R2-m2 for what happens next.
- **M2, fixed (route race left with the tech lead).** With the Cancel dialog open, CAD 50.00 landed elsewhere, then Cancel request → "CAD 50.00 has been paid on DR-0001, so it is not cancelled. Nothing was changed." The request stays Part paid in the database. Cancelled elsewhere first → "DR-0002 is already cancelled. Nothing was changed."
- **m1, fixed.** On the client's page, the answer turned No with the deposit panel open, then Record → the panel stays and shows "This firm no longer takes money into trust … Nothing was saved." Nothing written; the two actions are hidden behind the panel. See R2-m1 for the close.
- **m2 and n2, fixed.** Waiting request: only Cancel request…. Sent and Part paid: Record trust deposit… is offered. Paid: no actions, and the panel keeps its receipt.
- **m3, fixed.** After a cancel, focus goes to the "Saved … is cancelled" notice.
- **n1, unchanged.** FO-7t's API text (the stray backtick); not this PR's code.

### New in round 2
#### R2-m1 (Minor): focus still falls to `<body>` in three other places where the opener is gone
- After a deposit that pays the request in full → Done. Record trust deposit… has gone, so `returnFocus={() => depOpener.current}` returns null (`detail.tsx:78`).
- After the Cancel dialog refuses because money is paid → Escape (Discard? Yes). Cancel request… has gone, and the said notice does not exist, so `cancelOpener.current ?? saidBox.current` is null (`detail.tsx:80`).
- On the client's page, after the answer turned No and the panel shows the refusal → Close. The opener row is hidden (`actions.tsx:24`).
- This is the same pattern as m3 (WCAG 2.4.3). By contrast, a part-paid Done returns focus to Record trust deposit… as it should.

#### R2-m2 (Minor): after the M1 refusal, Record payment is a dead end
- Steps: Trust account picked, answer turned No, Record → refused (correct). The "Received into" group is now hidden, because the answer is No.
- Actual: the hidden pick is still TRUST (`record-payment.tsx:93`, `into === "TRUST"`). Every further Record sends trust again and gets the same refusal. The person cannot change the pick in the panel; only closing and reopening clears it. Nothing wrong is written.

### Held in round 2
- A lost answer on a deposit, then reload → the request reads Paid with no actions (one deposit).
- No page errors in any tab.
