# qa capability R1.61: sign and pay by single-use link (1 Dec ~06:3x IST)

Cloud qa, Opus 5.5 medium, for Lead 9. Main head 9960e49ef, the merge of #3633 (FO-7c part 2a, the pay link and pay door on the fake rail). GitHub's runners, live AI off, no model call, no processor call, US$0.

## Verdict: Partial, parts missing: FO-6j, FO-7c part 2b, FO-7s2 part 2 (no verdict, P-606)

#3633 does not complete R1.61. Its body says "R1.61's last part is FO-6j (one link, sign then pay), a separate PR: no `Completes:` line here". It also says "No money is recorded here (part 2b)" and "the pay page is FO-7s2 part 2".

BACKLOG's FO-6j row ("one single-use link that, once signed, answers the client's invoice and offers Pay (j_61 W4-W8) … a link forwarded after use or expired is refused in words") has not merged. Main has only the row (56d3dc361).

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
- **W6 and W7 (API):** the used link, and the same link forwarded after use, both answer `SIGNED` with "This agreement has been signed.". Neither sends a new code nor opens a session, and neither shows personal data.
- There is no page error.

### What fails, and the part each needs
| Step | Seen on main | Part |
|---|---|---|
| W4 (API): after the signature, the same link answers the invoice to pay | `{"state":"SIGNED","message":"This agreement has been signed."}`: no invoice number or amount (INV-0001, 25000 expected) | FO-6j |
| W4 (screens): the link's page shows the invoice and offers Pay | "This agreement has been signed." | FO-6j (FO-6cs's page, Pay step) |
| W5: the client pays the open amount by card through the link; one CARD payment recorded | no pay step on the link | FO-6j, FO-7c part 2b (records the money), FO-7s2 part 2 (the pay page) |
| W6 (screens): the used link refused in words as signed **and paid** | "This agreement has been signed.", `paid: false` | FO-6j (the "used" state after payment) |
| W7 (screens): the forwarded used link refused | same as W6 | FO-6j |
| W8: an expired link refused in words ("expired"), no code, no Sign | 404 "This link does not work." | FO-6j ("expired is refused in words") |

On W8: "This link does not work." is said in words, but the journey and FO-6j's row ask for "expired". When FO-6j lands, its own check should settle which wording applies. I have not logged it as a bug, because the part that owns it has not merged.

#3633's own pay link (staff make a no-login pay link; the client gets a card page for the amount due) has no screen yet ("On the demo: nothing visible yet"). So it cannot be walked by screens; its API checks are in `check_fo7c_pay_link.ts` (#3633's suites).

## Clauses (qa/clauses.tsv)
All three stay **not**: the signing half holds, but each clause names the paying half or the joined link.
- 1 "One link opens the document to sign, then the invoice to pay": the second half fails.
- 2 "it works once and expires": the expired link is not refused as expired.
- 3 "a used or forwarded-after-use link refused in words": holds for signing only. "Signed and paid" waits on FO-6j.

## Bugs
- No new bug. There is no open Major on R1.61.
- **QA-803, the tech lead's ruling (Lead 9, 1 Dec 06:2x IST), recorded here:** R1.64's row says "A dropped upload resumes where it stopped (tus)" with no carve-out, so every upload door counts (staff, checklist, client). R1.64 stays Partial until CS-D1 parts 2 and 3 merge. QA-803 is now the record of that ruling and is kept open until then.

## Not tested
- No headed walk by hand: this copy has no Postgres. The recorded walk has videos, traces and step screenshots.
- The shared demo :4400 was not opened from the cloud.
