# qa capability R1.61: sign and pay by single-use link (1 Dec ~06:3x IST)

Cloud qa, Opus 5.5 medium, for Lead 9. Main head 9960e49ef, the merge of #3633 (FO-7c part 2a, the pay link and pay door on the fake rail). GitHub's runners, live AI off, no model call, no processor call, US$0.

## Verdict: Partial, parts missing: FO-6j, FO-7c's payment record (part 2b per #3633), the pay page (FO-7s2 part 2 per #3633) (no verdict, P-606; both re-checked on main 4bbebc2c4)

**Ruled 1 Dec 09:1x IST by the tech lead (Lead 9), answering this report's question:** R1.61 ("Sign and pay by single-use link") needs the whole journey by screens: sign, then pay through the link and pay page, with the payment recorded. If FO-7c's payment record or the pay page is not on main, R1.61 is Partial with those parts named as missing (P-606). #3633 (FO-7c part 2a, the pay link and pay door) is merged. Neither the payment record nor the pay page is on main ed969dc37 (no FO-7c, FO-7s2 or FO-6j commit since 9960e49ef), so all three are named.

**Lead 10 (current Lead since 09:07 IST), as relayed:** "R1.61 waits on the joining row FO-6j / J-61 (one link: sign, then pay), which needs FO-7c part 2a's pay link and pay page (PR #3633, R1.61 FO-7c pay link and door) and the invoice that signing prepares (FO-7b / FO-7t part 4). Keep R1.61 Partial until #3633 and FO-6j are on main, then re-walk j_61."

**Answered by Lead 10 (1 Dec, ~10:xx IST):** "Yes, Lead 9's ruling stands. FO-7c's payment record and the pay page remain R1.61 parts. #3633 (the pay link and door) is now merged, so re-check on main which of those two are still missing and name only those, plus FO-6j, in the R1.61 Partial line. For 'the invoice that signing prepares', use FO-7b (and FO-7w1 if it is the on-signing invoice); name both if unsure."

**Re-checked on main 4bbebc2c4 (1 Dec ~10:4x IST), both still missing:**
- *FO-7c's payment record (part 2b per #3633):* no handler records a card payment from the pay session. `client-money/card/pay.ts` (part 2a) makes the link, reads it and opens the hosted payment,; #3633 says "No money is recorded here (part 2b)". `client-money/card/stripe-rail.ts` creates and expires checkout sessions but reads no completion event; the only `checkout.session.completed` handler on main is platform billing's (`platform/billing/webhook.ts:97`, the firm's own subscription). A payment row is written only by staff entry (`client-money/invoices/money.ts`).
- *The pay page (FO-7s2 part 2 per #3633):* no screen of the web app reads `/api/public/pay/:token` (no `web/src` file names it); the public door answers JSON only.
- *The invoice that signing prepares:* named as FO-7b and FO-7w1, both **on main**, so not a missing part: FO-7b is done (part 1b #2953, 22 Nov) and FO-7w1 (#3654, 25 Nov) drafts the invoice from a signed retainer (an "On signing" row is a deposit and takes no pay link, P-567 (3)). The J-61 row's "FO-7t part 4 or FO-7b part 1b" is met. j_61's setup 409 (RETAINER_NOT_SIGNED) is by the journey's design (it drafts before the retainer is signed).

**Earlier, before Lead 10's answer (kept, rule 8): not recorded as missing parts, asked of the tech lead (fresh reviewer's finding):**
- *The invoice signing prepares (FO-7b / FO-7t part 4):* the evidence on main says it is not a missing part. FO-7b is done (`history/BACKLOG-done-2026-11-28.md:122`; FO-7b part 1b, #2953, merged 22 Nov); FO-7w1 (#3654, 25 Nov) drafts an invoice from a signed retainer; the J-61 row on main waits on "FO-7t part 4 **or** FO-7b part 1b", so it is met; BACKLOG has no row "FO-7t part 4". j_61's setup `"draft":409,"fallback":201` is by the journey's design: it drafts from a retainer that is only Sent (`j_61.ts:142-151`) and main refuses that by rule, `409 RETAINER_NOT_SIGNED` (`client-money/invoices/drafts.ts:218`). What signing prepares on main is a trust deposit request, never a card invoice (R1.60 a1, P-829), and #3633 refuses a pay link on a deposit (`409 DEPOSIT`). #3177 (J-61's challenge, "the invoice made on signing") predates FO-7w1 and FO-7b part 1b. Question: which unmerged row, if any, is meant?
- *The pay page:* Lead 10 places it inside #3633; #3633's own body says "the pay page is FO-7s2 part 2", and Lead 9 ruled FO-7c's payment record and the pay page R1.61 parts. Question: do FO-7c part 2b and FO-7s2 part 2 still stand as R1.61 parts? Until answered, Lead 9's ruling stays recorded.
- #3633 is already on main (9960e49ef, 1 Dec 00:31Z), so Lead 10's condition reduces to FO-6j (and, per Lead 9, the payment record and pay page); then j_61 is re-walked.

#3633 does not complete R1.61. Its body says "R1.61's last part is FO-6j (one link, sign then pay), a separate PR: no `Completes:` line here". It also says "No money is recorded here (part 2b)" and "the pay page is FO-7s2 part 2".

BACKLOG's FO-6j row ("one single-use link that, once signed, answers the client's invoice and offers Pay (j_61 W4-W8) … a link forwarded after use or expired is refused in words") has not merged. Main has only the row (56d3dc361).

**Asked of the tech lead (answered above):** #3633 and the lane plan (`design/lane-plan-48h-2026-11-30.md`: "FO-6j carries `Completes: R1.61`") call FO-6j the last part. But j_61 W5 needs "one CARD payment recorded from the processor's event", and #3633 says "No money is recorded here (part 2b)". FO-6j's row waits only on FO-6cs and FO-7c part 2a. FO-7c is a named R1.61 part (MVP-CHECKLIST row 61: "FO-6, FO-7c"); its later part (BACKLOG row FO-7c; #3633 calls it part 2b) looks needed too. #3633 also says the pay page is FO-7s2 part 2, but FO-7s2 is row 57's part, not a named R1.61 part. Question for the tech lead: does R1.61 also wait on FO-7c's payment record (part 2b) and a pay page, or does FO-6j bring them?

## Evidence

| Run | sha | Job | Result |
|---|---|---|---|
| walks [46545995922](https://github.com/expat-ready/xpatready/actions/runs/46545995922) (push to main) | 9960e49ef (main's head; `WALK_SHA` in the log) | walk j_61 142296909028 | **14 PASS, 6 FAIL** (the job is green: a push walk does not fail on FAIL lines) |
| item-proof 46545996097 | 9960e49ef | — | success (no proof planned for R1.61: no `Completes:` line) |

25 Nov's run was 10/20. Today's is 14/20.

### What passes (signing half)
- **W1:** Send makes one live signing request for version 2. The client's email holds exactly one link: a signing link, and no separate pay link.
- **W2 (by screens):** the link opens the agreement to sign, names the firm, and shows no card form.
- **W3:** the email code, consent, and the signing session work. The client signs, and the request reads CLIENT_SIGNED.
- **W6 (API):** the used link answers `SIGNED` with "This agreement has been signed.", sends no new code, opens no signing session, and shows no personal data.
- **W7 (API):** the same link forwarded after use answers the same way: no code is sent (409), and consent is refused (422).
- There is no page error.

### What fails, and the part each needs
| Step | Seen on main | Part |
|---|---|---|
| W4 (API): after the signature, the same link answers the invoice to pay | `{"state":"SIGNED","message":"This agreement has been signed."}`: no invoice number or amount (INV-0001, 25000 expected) | FO-6j |
| W4 (screens): the link's page shows the invoice and offers Pay | "This agreement has been signed." | FO-6j (FO-6cs's page, Pay step) |
| W5: the client pays the open amount by card through the link; one CARD payment recorded | no pay step on the link | FO-6j; the payment record (FO-7c part 2b per #3633); the pay page (FO-7s2 part 2 per #3633) (ruled R1.61 parts, 1 Dec) |
| W6 (screens): the used link refused in words as signed **and paid** | "This agreement has been signed.", `paid: false` | FO-6j (the "used" state after payment) |
| W7 (screens): the forwarded used link refused | same as W6 | FO-6j |
| W8: an expired link refused in words ("expired"), no code, no Sign | 404 "This link does not work." | **not a missing part: a journey defect; its fix goes in its own small PR** (below) |

On W8 (fresh reviewer's finding): the failure came from the journey's own stand-in token. `tests/journeys/j_61.ts` built the expired link's token as `randomBytes(24).toString("base64url")` (32 characters, no firm id). Main's door accepts only `TOKEN_SHAPE` (`front-office/signing/door.ts:35`: the firm id's 32 hex digits, a dot, 43 base64url characters) and answers anything else with its one 404 "This link does not work." before it reads the expiry. On a well-formed token, main already refuses an expired link in words (`door.ts:77`: `EXPIRED`, "This link has expired. Ask <firm> to send the agreement again."). The fix (the stand-in token in the door's shape) goes in its own small PR; that PR's walk of j_61 shows whether W8 then passes on main's code. qa owns the fix (the lane plan's "align j_61 W6-W8 to FO-6's door states"); it is not FO-6j's.

#3633's own pay link (staff make a no-login pay link; the client gets a card page for the amount due) has no screen yet ("On the demo: nothing visible yet"). So it cannot be walked by screens; its API checks are in `check_fo7c_pay_link.ts` (#3633's suites).

## Clauses (qa/clauses.tsv)
All three stay **not**: the signing half holds, but each clause names the paying half or the joined link.
- 1 "One link opens the document to sign, then the invoice to pay": the second half fails.
- 2 "it works once and expires": works once holds for signing only. The expiry was not tested on main, because W8's token was malformed (the fix goes in its own small PR). The joined sign-then-pay link waits on FO-6j.
- 3 "a used or forwarded-after-use link refused in words": holds for signing only. "Signed and paid" waits on FO-6j.

## Bugs
- No new product bug. There is no open Major on R1.61. W8's malformed stand-in token is a journey defect; its fix goes in its own small PR (the tech lead, 1 Dec: this verdict PR stays records and qa checks only, since a j_61.ts change starts a walk that stays red while R1.61 is Partial).
- **QA-803, the tech lead's ruling (Lead 9, 1 Dec 06:2x IST), recorded here:** R1.64's row says "A dropped upload resumes where it stopped (tus)" with no carve-out, so every upload door counts (staff, checklist, client). R1.64 stays Partial until CS-D1 parts 2 and 3 merge. QA-803 is now the record of that ruling and is kept open until then.

## Not tested
- No headed walk by hand: this copy has no Postgres. The recorded walk has videos, traces and step screenshots.
- The shared demo :4400 was not opened from the cloud.
