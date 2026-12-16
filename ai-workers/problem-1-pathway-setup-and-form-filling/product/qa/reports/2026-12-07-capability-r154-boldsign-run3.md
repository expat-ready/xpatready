# qa capability R1.54: scored from walks-boldsign run #3 (47772380258) on main (7 Dec)

Founder desk 3, for Lead 48. Cloud qa, Opus 5.5 medium (P-930). I read the run and did not re-run it. US$0: BoldSign's sandbox, no priced call. The run is on main **6f715a4c0**, which includes #5662 (QA-879: tick the disclosure by its id, then Continue). Earlier runs today: #1 47723243677 and #2 47729636080, both failed. #2 is scored in `2026-12-07-capability-r154-boldsign-run.md`.

## Verdict
**Partial, unchanged. No Works (P-339).** Run [47772380258](https://github.com/expat-ready/xpatready/actions/runs/47772380258): j_54 on the BoldSign rail gave **10 PASS · 11 FAIL · 1 HELD**, the same counts as run #2. The first failing step is again **W2**. #5662 moved the driver further:
* run #2: `continue ×N`
* run #3: `disclosure, continue, start signing, signature box, use ×N`

The driver now stops in BoldSign's signature dialog. Every click on "use" leaves `#bs-signature-dialog` open until the 3-minute deadline. **QA-879 is still open**, still a journey defect. The 6 Dec Mac walk signed on the same sandbox by hand, and no signing app code changed.

## Passes on BoldSign (as run #2)
* Setup binds BoldSign (api-ca.boldsign.com).
* W1: RETAINER request, **provider BOLDSIGN** (`…|RETAINER|SENT|BOLDSIGN|1|1`).
* The door: link, code, verify, consent and session each 200.
* W7 send: `OTHER|SENT|2`.
* W8: 422 "This file is not a PDF…", and no session gives 401.
* W9: Send for signature is offered.
* No page error.
* Clean-up: 2 envelopes revoked.

## The failing step (exact)
* **Step:** `J-54 [rail: BoldSign sandbox] W2 (BoldSign's sandbox signing page, its events by the relay, on 4b #3460): client A signs; their signer row is signed and the request reads CLIENT_SIGNED`
* **Error:** `{"how":"vendor page not finished (clicked: disclosure, continue, start signing, signature box, use, use, use, use, use, use, use, use, …` (the log cuts it off here).
* **Where:** `tests/journeys/j_54.ts:241-247` on main. Inside `#bs-signature-dialog` the driver clicks the Type tab. It fills the first visible text input only if that input is empty. Then it clicks `.bs-use-button` (or a button named use/sign/adopt…). The dialog never closes.
  - Likely causes (not seen; the artifact can't be downloaded here): "Use" is disabled because no typed signature took. The name input comes prefilled with something BoldSign still rejects, and the fill is skipped because the input isn't empty. Or a font, style or initials choice is required first.
  - The W2 trace in artifact **16037954903** (`walk-j_54-boldsign-6f715a4c0…`) will show which. This cloud session's proxy refuses the artifact storage host.
* **Follows from W2:**
  - W3: firm link 409 "The client signs first".
  - W4 and W5: no evidence; downloads 409.
  - W6: `documents: []`; the card reads "Waiting for … to sign".
  - W7: B and C stop at the same dialog, so nothing is filed and `signed:false`.

## Clauses
| # | Clause | This run | Recorded |
|---|---|---|---|
| 1 | Signing in the vendor's sandbox returns the signed file and its evidence, stored on the person | not shown on GitHub (W2) | still confirmed by the 6 Dec Mac walk (7312709e4); unchanged |
| 2 | any uploaded PDF can be sent for signature | W7 send PASS on BoldSign | confirmed (unchanged) |

## Left for Works
1. The FO-6ds lane (QA-879, Lead 46) replays the W2 trace in artifact 16037954903 and makes the signature dialog's "Use" take effect. It must check the "use" click actually closed the dialog before moving on: today the loop repeats a click that does nothing. The change is to the journey only.
2. The desk dispatches walks-boldsign on main again, and qa scores that run.

## Question for the tech lead
Can the FO-6ds lane replay the trace on the Mac before the next dispatch, so run #4 isn't a third blind try? Each run uses about 22 of the sandbox's ~50 calls an hour.
