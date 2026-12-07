# qa capability R1.54: root cause of the walks-boldsign W2 failures (run #3 47772380258, its recording read)

Founder desk 3, for the current Lead (Lead 50, per `CURRENT-LEAD.md`; the ask named Lead 49). Cloud qa, Opus 5.5 medium (P-930). US$0. Run [47772380258](https://github.com/expat-ready/xpatready/actions/runs/47772380258) (job 146471603403) on main 6f715a4c0 was read, not re-run. Its job log was already scored in `2026-12-07-capability-r154-boldsign-run3.md` (#5703, merged). This report adds the recorded artifact 16037954903 (`walk-j_54-boldsign-6f715a4c0…`, 397 MB): `trace-1.zip` (W2) and its screencast frames.

## Verdict
**Partial, unchanged; no Works (P-339).** The scoring is the same as in #5703 (10 PASS · 11 FAIL · 1 HELD, first FAIL W2).

**Root cause: the test.** It is not our app code and not the BoldSign sandbox. j_54's BoldSign driver never picks a signature style, and BoldSign refuses "Save & use" without one.

## Evidence from the recording (trace-1, W2, client A on `app-ca.boldsign.com/document/sign/…`)
1. The driver gets through the disclosure (`#agreeCheckbox`), `#btnContinue` and "Start signing", then clicks the "Sign Here" field. BoldSign opens its **Signature** dialog (`#bs-signature-dialog`): tabs Type, Draw and Upload; "Your name" prefilled with the signer's name; four typed styles; Cancel; **Save & use**.
2. Then the driver loops **102 times**:
   - click the Type tab (already selected);
   - read the name input: `"ClientAmxcydz9z Sample"`, not empty, so no fill;
   - click `.bs-use-button` ("Save & use"). The click succeeds, with no Playwright error.
3. **The frame just after the first "Save & use" shows BoldSign's red toast: "Choose your signature type".** The dialog stays open and no style tile is ticked.
   - Before the click: screencast `…-1796628822218.jpeg`. After the click: `…-1796628823902.jpeg`.
   - The header still reads "Required fields left 1".
4. In the DOM, the four style tiles are `div.bs-text-style-left` / `div.bs-text-style-right` with `role="button"` and `aria-label="Choose font 1 of 4 for the signature text"` (… 2, 3, 4 of 4). None is ever clicked: the driver's selectors are the Type tab, a textbox, and `.bs-use-button` or buttons named use/sign/adopt…
5. The loop ends at `signBoldSignPage`'s 3-minute deadline with `vendor page not finished (clicked: disclosure, continue, start signing, signature box, use ×N…)`. W3 to W7 then fail, because nobody has signed.

Why the earlier runs failed: run #2 (47729636080) stopped one step earlier, at the disclosure and Continue, which #5662 fixed. Run #1 (47723243677) ran before the key was set. The 6 Dec Mac walk signed by hand, and a person picks a style without noticing.

## Fix row (proposed, for the Lead; journey only, no app code)
| ID | Lane | What | Done when |
|---|---|---|---|
| FO-6jb-f2 (QA-879) | the FO-6ds lane (Lead 46's ruling) | In `tests/journeys/j_54.ts` `signBoldSignPage`, inside `#bs-signature-dialog`, click the first style tile before Save & use: `dialog.getByRole("button", { name: /^Choose font 1 of \d+/i })` (fallback `.bs-text-style-left`). After Save & use, wait for the dialog to close. If it is still open, read BoldSign's toast text into the step's detail and stop, instead of clicking Save & use again (no blind loop). | Pass: the next walks-boldsign run on main gets past W2 (client A CLIENT_SIGNED) and on to W3 for the firm signer. Fail: a still-open dialog shows the toast's words in W2's detail within one try. |

After it merges: the desk dispatches walks-boldsign on main, and qa scores that run. The firm signer (W3) and B and C (W7) go through the same dialog, so the one fix covers all three.

## What could not be done
* The trace viewer was not run here. The frames and the DOM come from the trace's JSON and screencast files.
* Only trace-1 (W2) was read: the later traces repeat the same dialog for W7.
* To fetch the artifact, this session moved to the repository's `xpatready` cloud environment and added the storage host `productionresultssa31.blob.core.windows.net`.

## Question for the tech lead
Should the FO-6ds lane take FO-6jb-f2 now (Lead 46 gave it the QA-879 driver), and should the desk wait for its merge before run #4?
