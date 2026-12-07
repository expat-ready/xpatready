# FO-6ds addendum r154 part 1: journey test, reviewer role, 6 Dec 2026

Head 0d4a9b1fbaacc22e734bec6aab28a19cb287fdf7, the builder's isolated copy :4441 (`xr_studio_screens_r154`, `PLATFORM_IDENTITY=local`, stand-in signing page), never :4400. Walked headless with Playwright (Chrome channel) as the representative and as a second Owner, by screens. Refusals the stand-in cannot produce were forced by answering one read in the browser. Also replayed the builder's `tests/check_fo6ds_r154_browser.ts` twice: run 1 stopped at a firm-B sign-in clash on the shared copy, and run 2 passed 37/37. Scripted J-54 runs are the builder's (22/22); not re-run.

## Journeys (persona · goal · result)
1. **Main.** The representative: "the client signed, I countersign". Tick the consent, click Sign for the firm, the frame "Signing page" opens, sign there, the page reads "Signed. The signed copy is filed on <client>." **Held** (check A-4 line; retainer SIGNED in the database).
2. **Alternate.** The representative downloads from the prospect's Retainer card: the line reads "Signed by <client> and <representative> on <date>.", then Signed copy and Evidence. **Held**: sha256 equals `sealedSha256` and `auditSha256`; Enter downloads.
3. **Wrong role.** A second Owner opens the Client-signed retainer: "Waiting for Representative (Sample) to sign for the firm.", with no button. A forced POST gets 403. **Held.**
4. **Empty state.** Sent retainer: no card and no Signed copy. Signed on paper: no e-signed buttons, and the API answers 409 NO_E_SIGNED_COPY. **Held.**
5. **Error.** Stale consent version: "The consent wording changed. Open the agreement again to read it.", the box is unticked, and no consent is recorded. **Held.**
6. **Error.** The provider has lost the agreement (409 LINK_LOST, forced): the card says "…Send it again.", which the page cannot do, and the button stays live and gets the same refusal. **Failed** (review #1).
7. **Recovery.** Reload after the firm signed but before Signed: "You signed. Filing the signed copy…", with no button and no checkbox. **Held** (forced read).
8. **Recovery.** Frame open, and the firm's signature is recorded (forced read): the frame closed within 5 s, with "You signed. Filing the signed copy…". **Held**, but no test proves it (review #2).
9. **Slow frame.** The frame never loads and the link is short: a fresh link before each one ends, and "Loading the signing page…" shows. Polling every ~10 s. **Held.**
10. **Boundary.** Signature requests: Send reads "Sending…", the toast reads "Sent for signature: Offer letter.", the row reads "Sent", and there is no firm-signer select. **Held.**

## Data underneath
* Consent: one FIRM `consented_at`, version `sign-electronically-v1`, and one `signing.consent_recorded` line after two opens.
* Evidence row present.
* Firm B: 404 on the download link and "Retainer not found" on the page.
* Paper retainer: status SIGNED_OFFLINE.

## Break-it (15 min)
* Wrong firm by URL: 404. Held.
* Reload in the gap: held.
* Short-lived link: renewed. Held.
* LINK_LOST words and the dead button: **Major** (review #1).
* Two Owners at once: no button for the non-representative. Held.
* The copy is shared, so a second sign-in as the same user ends the first ("You signed in on another device"). That is the platform's rule; the screen shows sign-in again.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2 |
| Next step obvious | 1 | one filled button; waiting line for others |
| Plain words | ½ | "Send it again" on LINK_LOST (J6) |
| Feedback and state | 1 | loading, opening, filing, signed states (J7-J9) |
| Correct data | 1 | hashes match the evidence; consent once |
| Error recovery | ½ | LINK_* leave a dead button (J6) |
| Accessibility and screen sizes | 1 | axe clean 375/1024/1440; keyboard S1 and S2; 44 px at 375; 512 px with no sideways scroll |
| Speed | ½ | pages load within the check's waits; not run under JOURNEY_STRICT (LCP/CLS not measured); frame closes up to 10 s after signing, by design |
| Visual quality | 1 | screenshots `screenshots/r154-*` (builder), my 512 px shot: team look |
| Trust and sources | 1 | Evidence named with a tooltip; no AI; Sample values |

**8.5 / 10. Pass** (8 or more, no 0). To raise it: fix review #1 (plain words, error recovery), then run the check with `JOURNEY_STRICT=1` (speed).

Not tested: a real screen reader, BoldSign's own frame (Mac), a case manager in the browser, an intended user's unaided walk (D17/D20 stay with the founder).
