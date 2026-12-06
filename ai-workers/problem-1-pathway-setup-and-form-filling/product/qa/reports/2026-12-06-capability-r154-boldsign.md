# qa capability R1.54: BoldSign sandbox walk on the Mac (6 Dec, Lead 32's ask)

**Verdict, scored against P-916's narrowed Done when: PASS on both walks, on fresh copies.** The BoldSign sandbox signing returns the signed file and its evidence into the person's documents, and an uploaded PDF can be sent. Both clauses are confirmed in `clauses.tsv`. **Status stays Partial in CAPABILITIES:** Works needs a green pack on GitHub (P-339), and j_54 cannot sign on BoldSign (QA-879); the Lead rules on the move. Also found: the representative's countersignature has no screen (QA-878, Major). Lead 33 ruled it FO-6ds's, outside R1.54's Done when, so it does not hold the verdict. Main 7312709e4, Opus 5.5 medium, live AI off, US$0, no priced call.

## Set-up
* `lane-preflight.sh`: room to start a lane. The free read `GET https://api-ca.boldsign.com/v1/document/list` returned **200** with the Keychain sandbox key (never printed).
* A Claude Code session's sandbox cannot start a copy: `tsx` gets `listen EPERM` on its Unix socket (plus the read-only `~/.npm` and `~/.cache/prisma`, and `nohup` failing to detach). Per Lead 32 (option a), **the founder started copy `r154a` on :4471 in his own Terminal** with `PLATFORM_BOLDSIGN_API_KEY` from the Keychain and a local test `PLATFORM_BOLDSIGN_WEBHOOK_SECRET`. No values were printed.
* The Sample data that is not under test was loaded directly (P-33): three Sample people, an engaged individual prospect A, and an engaged corporate prospect B with two people (B primary, C signatory), as j_54's set-up does. The retainer template was uploaded by API. The browser's built-in pane has no file picker.
* Staff signed in through the copy's own "Local stand-in" sign-in screen (Sample firm, representative).

## Lead 32's ruling on the relay (6 Dec)
The relay is acceptable for this local proof on three conditions:
1. The signed PDF and the audit file are fetched from BoldSign's real sandbox API. The relay never makes them.
2. The relay carries only the events BoldSign reports for that envelope (its signer statuses, read from `/v1/document/properties`), signed with the copy's local test secret.
3. The webhook leg is a stand-in, because a localhost copy has no public URL. **The live webhook proof is a staging item, not a missing part of R1.54.**

Neither secret was printed. Signers sign as Sample clients through our door's frame. BoldSign mails no one, because emails are off and signer addresses are `@signers.invalid`.

## Walk 1 (copy r154a, 05:16–05:29 IST): the j_54 steps, by the app's pages
| Step | Result | Evidence |
|---|---|---|
| Set-up: conflict check, Prepare retainer, fee 1500, Save as version 2, Check and send | done by screens | "Version 2 sent." toast |
| **W1** Send makes one RETAINER request (1 client signer, 1 firm signer) **carried by BoldSign** | **PASS** | `fo_signature_request` RETAINER, SENT, **BOLDSIGN**, 1/1, a real BoldSign document id |
| **W2** Client A opens the emailed link (demo inbox), asks for the code, enters it, agrees to sign electronically, and the door page frames **BoldSign's sandbox signing page** (`app-ca.boldsign.com`); A signs | **PASS** | BoldSign: A Completed. Relay "Signed" 200, applied. Request **CLIENT_SIGNED**. The door then says "This agreement has been signed. You can close this page." |
| **W3** The representative signs last | **PASS by API, no screen** (QA-878) | The retainer page says "The client signed. The representative signs for the firm." and offers no button. `POST /retainers/:id/firm-signing-link` (consent, `sign-electronically-v1`) gave a BoldSign link, signed in the browser. Relay "Signed" applied, "Completed" applied, **prospectWon: true**. Request and retainer **SIGNED**. |
| **W4** Returns the signed file | **PASS** | `fo_signing_evidence` sealed `signing/<req>/…/sealed.pdf`, sha256 `ed9bd858…036a0b`. The download link "signed" returned 200 `application/pdf`, 128,040 B, **same sha256**. Its text: "BoldSign Document ID … test document generated using the BoldSign developer sandbox" and the Sample retainer. |
| **W5** And its evidence | **PASS** | The audit file is stored separately, sha256 `2140b97a…c0c26d`, consent text `sign-electronically-v1` on every signer. The download link "evidence" returned 200 PDF, **same sha256**. BoldSign's real audit trail shows "Completed", "IP Address", "Electronic Signature Disclosure Consent", "05:21:33 IST – Embedded Signed". |
| **W6** Stored on the person | **PASS (API)** | `GET /people/<A>/documents` lists one SIGNED_COPY, RETAINER, sealed and audit sha256 as stored. The prospect page shows "Won – client", "Won by: A signed retainer", Retainer "Signed, Version 2". The card's signed-copy button is **R1.54-later (FO-5s, P-916), not scored**. No screen lists a person's documents. |
| **W7** An uploaded **one-page PDF** sent to prospect B's two people | **PASS** | `POST /signature-requests` (API: the pane has no file picker) returned 201: one **OTHER** request, SENT, BOLDSIGN, 2 client signers. B and C each opened their own emailed link, code, consent, BoldSign frame, and signed. Relay: Signed ×2 and Completed applied. Request **SIGNED**. BoldSign's sealed copy (sha256 `8e5b3f18…b34639`) is **listed on B and on C**. **The prospect's stage is unchanged and there is no `prospect.won`.** |
| **W8** Refusals | **PASS** | A non-PDF named `.pdf` got 422 "This file is not a PDF. Only a PDF can be sent for signature." No session got 401. Nothing was sent (2 requests before, 2 after). |
| **W9** The prospect page offers Send for signature | **PASS** | "Signature requests · Send for signature" on the prospect page |

**Vendor calls on walk 1:** about 22, estimated from the adapter's calls per step: list and send ×2, properties and embedded link ×4, relay properties ×3, completion properties, download and audit ×2. Under 50 per hour.

## The FO-6v Mac check's three open answers, seen on the sandbox
1. **Does the vendor show its own consent?** Yes. BoldSign shows "I have read and agreed to the Electronic Signature Disclosure Terms" after our own consent, so the signer agrees twice.
2. **Link life:** the embedded link (asked with `SignLinkValidTill` = now + 10 min) opened and signed within minutes. Our 30-minute session was not tested against an expired link.
3. **Decline:** not walked. Declining in the vendor frame is FO-5d (1)'s path; that is R1.55/R1.61, not this row.
Other vendor facts: a placed signature field is required (the Sample box on page 1 worked). The label filter works: each send's list call came back empty and the send went through. The signer is named by `signerEmail` in the relay's events.

## Findings (rows in `qa/BUGS.md`)
* **QA-878 · Gap · Major · R1.54 W3 (FO-6 part 4c):** the representative cannot countersign by screens. The API route `firm-signing-link` exists, and no web code calls it.
* **QA-879 · Gap · Minor · journey j_54:** W2-W7 sign only on the copy's stand-in page (`finish()` refuses an off-copy link; the contexts abort `boldsign.com`), so with BoldSign bound they fail by construction. Its sample PDF has no page. This is a journey gap, not a missing product part (Lead 32). **Suggested BACKLOG row (the Lead's to add):** j_54 gains a BoldSign mode (a person-run sandbox walk with the relay) or splits W2-W7 per adapter.
* **QA-880 · UX · Minor · R1.54 W2/W7:** inside our door page, BoldSign's thank-you says "You will receive an email containing the signed document" (vendor emails are off, so it never arrives) and shows a BoldSign sign-up advert. After only the client has signed, our door says "This agreement has been signed". The Sample signature boxes sit close enough that their BoldSign tags overlap. The frame takes about 15 s to load (STANDARDS §9).

## Not tested
Decline in the vendor frame; an expired link; 400 px and 200% zoom on the door page; axe; the live webhook (staging item); coverage and suites (this run is the vendor walk only).

## Walk 2
Copy `r154b` on :4472 was started by the founder at 05:32 IST. The set-up ran first (data, template, conflict check, Prepare, version 2, all with no vendor call). The BoldSign steps ran from 06:15 to 06:22 IST, so no hour held more than about 25 vendor calls.

| Step | Result | Evidence |
|---|---|---|
| W1 | **PASS** | RETAINER, SENT, **BOLDSIGN**, 1/1, vendor document id `1b684d3e…` |
| W2 | **PASS** | Emailed link, code, consent, BoldSign frame; A signs. Relay "Signed" applied; **CLIENT_SIGNED** |
| W3 | **PASS by API** (QA-878) | `firm-signing-link`, then BoldSign; relay Signed and Completed applied, **prospectWon: true**; request and retainer **SIGNED** |
| W4 | **PASS** | sealed sha256 `af4a1ef1…4a3278`; download "signed" 200 PDF, same sha256 |
| W5 | **PASS** | audit sha256 `1a5f2355…b41ed7`, consent `sign-electronically-v1`; download "evidence" 200 PDF, same sha256 |
| W6 | **PASS (API)** | client A's documents list the sealed sha256 |
| W7 | **PASS** | One OTHER request, SENT, BOLDSIGN, 2 signers. B and C each sign by their own link. **SIGNED**. Sealed `2bfdda69…3768c4` is listed on B and C. Stage unchanged, 0 `prospect.won` for B. |
| W8 | **PASS** | non-PDF 422, no session 401, 2 requests before and after |
| W9 | **Not re-walked on r154b** | same code as walk 1 (PASS) |

Walk 2 matches walk 1 step for step: no flakiness seen. Copies r154a and r154b stop themselves at their 75-minute limit (about 06:31 and 06:47 IST).

## Lead 33's rulings (6 Dec)
1. QA-878 belongs to FO-6ds (screens), not R1.54. It is Open and does not hold R1.54's verdict.
2. Lead 33 adds the BACKLOG row "j_54 BoldSign mode" (the sandbox when the key is present, the stand-in otherwise), sourced from QA-879.
3. QA-880 is a UX Minor for FO-6cs's door words: "has been signed" only once every signer has signed.
