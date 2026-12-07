# qa capability R1.54: scored from walks-boldsign run 47729636080 on main (7 Dec ~07:2x IST)

The founder desk asked for this under Lead 44's plan for R1.54. The founder put the BoldSign sandbox key into the `boldsign-test` environment, and the desk dispatched `walks-boldsign` on main. Cloud qa, Opus 5.5 medium (P-930). The run is read only; qa did not re-run it. US$0: the vendor's sandbox, no priced call.

## Verdict
**Partial, unchanged. No Works (P-339).** Run [47729636080](https://github.com/expat-ready/xpatready/actions/runs/47729636080) on main **8612127a8** failed: j_54 on the BoldSign rail gave **10 PASS · 11 FAIL · 1 HELD**. The first failing step is **W2**, where the journey's own driver for BoldSign's signing page never finishes signing. Every later failure follows from it.

This is still QA-879, a journey defect: FO-6jb's clicks were "written with no live page to read" (`tests/journeys/j_54.ts:41`). It is not a product failure. The 6 Dec Mac walk signed on the same sandbox by hand, and nothing in signing changed between 44dc58110 and 8612127a8.

## What the run proves on main (the BoldSign rail)
* **Setup:** the key passed the self-check, and the copy bound BoldSign: "J-54 rail: BoldSign sandbox (… api-ca.boldsign.com)".
* **W1 PASS:** Send makes one RETAINER request with **provider BOLDSIGN** and a BoldSign document id (`…|RETAINER|SENT|BOLDSIGN|1|1`), no priced call.
* **W2 door PASS:** client A's emailed link, code, verify, consent and session each answer 200, and BoldSign's page opens.
* **W7 send PASS:** an uploaded PDF goes to two people as one OTHER request (`OTHER|SENT|2`) on BoldSign.
* **W8 PASS:** a non-PDF is refused in words (422, "This file is not a PDF…"), and with no session the answer is 401.
* **Clean-up:** "2 envelope(s) not signed on the copy: revoked, revoked" (relay revoke 204 ×2). Nothing is left open in the sandbox account.

## The failing step (exact)
* **Step:** `J-54 [rail: BoldSign sandbox] W2 (BoldSign's sandbox signing page, its events by the relay, on 4b #3460): client A signs; their signer row is signed and the request reads CLIENT_SIGNED`
* **Error:** `{"how":"vendor page not finished (clicked: continue, continue, continue, … continue` (the log cuts it off here).
  - `signBoldSignPage` (`j_54.ts:207-238`) clicks a button named /^(continue|agree|accept|i agree|start)$/ again on every pass (line 224). It never reached the signature box, adopt, or finish branches before its 3-minute deadline.
  - The walk also logged `record: no screenshot for step 17: page.screenshot: Timeout 30000ms exceeded.`
* **Follows from W2:**
  - W3 got a firm link of 409 "The client signs first".
  - W4 and W5: no evidence row, downloads 409.
  - W6: the person's documents are `[]`; the card reads "Retainer Viewed … Waiting for … to sign".
  - W7: B and C hit the same "vendor page not finished", so nothing is filed and the step reports `signed:false`.
* **The recording** is artifact 16021563926, `walk-j_54-boldsign-8612127a8…` (213 MB; trace, video, 20 step screenshots). This cloud session cannot download it: the proxy refuses the storage host. Replaying the W2 trace on the Mac shows which control BoldSign's page puts in front of the signature, which the driver needs.

## Clauses
| # | Clause | From this run | Recorded |
|---|---|---|---|
| 1 | Signing in the vendor's sandbox returns the signed file and its evidence, stored on the person | **not shown on GitHub**: signing never completes in the walk (W2) | still confirmed by the 6 Dec Mac walk (7312709e4); unchanged, not a regression |
| 2 | any uploaded PDF can be sent for signature | W7 send PASS on BoldSign | confirmed (7 Dec, 44dc58110; unchanged) |

## What is left for Works
1. Fix j_54's BoldSign driver (QA-879, the runtime lane, FO-6jb's follow-up): replay the W2 trace from artifact 16021563926 and teach `signBoldSignPage` the control BoldSign shows after "continue". The change is to the journey only; no app code.
2. Dispatch `walks-boldsign` on main again (desk or founder). qa scores from that run.

No new bugs: the failure is QA-879 (note added). QA-880 and QA-888 are unchanged.

## Question for the tech lead
Who takes the QA-879 driver fix, the runtime lane that built FO-6jb (#5316)? It needs the artifact's W2 trace replayed where the blob host is reachable (the Mac, or a runner).
