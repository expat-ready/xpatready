# FO-6ds break report, addendum r154 part 1: Sign for the firm, Signed copy and Evidence, "Sent" words

Breaker: qa helper agent, 6 Dec 2026. Branch claude/peaceful-heisenberg-qhkpqk at full head 0d4a9b1fbaacc22e734bec6aab28a19cb287fdf7, against origin/main 02534afd6d. Isolated copy on :4441 (database xr_studio_screens_r154, `PLATFORM_IDENTITY=local`, stand-in signing page); never :4400. Playwright Chromium and curl. Sample values only; no AI, no vendor, no live email. Scope: brief `design/briefs/FO-6ds-r154.md` part 1 and `concept-addendum-r154-draft.md` §3, §4d, §6 (S1-S3, BR A-1..A-5, B-1, B-2, C-1, D-0). S4/D-1 (part 2) and G4's existing requests are Not built and are not findings. Legal points (consent, evidence): Unconfirmed: no counsel.
The earlier FO-6ds break report (PR #3367, 24 Nov) is in git history. File refs: `web/src/modules/front-office/retainers/firm-sign.tsx` (FS).

**Verdict: Pass.** No Blocker or Major. Five Minors.

Set-up: `tests/check_fo6ds_r154_browser.ts 4441 xr_studio_screens_r154` passed 37/37. Then three more rounds of three retainers each, prepared and sent by screens, with the client signing by the emailed link, were left in Client signed for the attacks below.

## Blocker
None.

## Major
None.

## Minor
**m1. The frame stays open after the request ends (it is withdrawn or expires), and the page keeps saying "Client signed".**
- Steps: the representative opens a Client signed retainer, ticks consent and clicks Sign for the firm, so the frame is open. Another Owner then withdraws it (`POST retainers/:id/withdraw`, 200, request CANCELLED). Wait 25 s.
- Expected (A-5, §4d "CHANGED … re-read the retainer"): the page re-reads, the frame closes, and the status reads Withdrawn.
- Actual: the frame stays open and the pill still reads "Client signed". Clicking Sign inside the frame changes nothing on the page. Polling goes on every 10 s for as long as the page stays open.
- Cause: the poll runs while `s?.status !== "SIGNED"` (FS:55). Only the firm's `signedAt` closes the frame (FS:59), and only SIGNED triggers `onChanged` (FS:78). The ended statuses (CANCELLED, EXPIRED, DECLINED) are never acted on.
- The API held: no firm signature was written (`fo_signer.signed_at` null).

**m2. After Cancel, signing in the new tab is never noticed. A second click makes the card vanish without a word.**
- Steps: open the frame, click "Open the signing page in a new tab", then click Cancel in the first tab. Sign in the new tab. Wait 25 s in the first tab.
- Actual: the first tab still reads "Client signed" with a live "Sign for the firm" button, because polling stops once the phase is "ready" (FS:55). Clicking the button again gets SIGNED_ALREADY. The retainer is re-read as Signed, and the card returns `null` (FS:89), so the refusal's words (FS:73) and any success line never show.
- With the frame left open, the same new-tab signature closed it in 8.4 s (this held).

**m3. A lost connection while downloading shows the raw browser text "Failed to fetch".**
- Steps: on the prospect's retainer card in Signed, abort the `download-link` request (Playwright `abort("internetdisconnected")`) and click Evidence.
- Expected (§4d): "Could not download the file. Please try again."
- Actual: the toast reads "Failed to fetch". FS:146 shows any `Error`'s message, including the browser's TypeError.
- The 410 case held: "This download link has expired. Try again."

**m4. Keyboard and screen reader: focus drops to the page body when the frame closes, and the success line may not be read out.**
- Steps: Tab into the frame and press Enter on the stand-in page's Sign.
- Actual: the frame unmounts and `document.activeElement` is BODY. It is still BODY after "Signed. The signed copy is filed on <client>." appears.
- Cause: nothing moves focus (FS:59, FS:89; Cancel does move it to the heading, FS:87). The success `Notice` is mounted with its text already in it (`role="status"`, FS:89), and screen readers often skip a live region that appears already filled.
- There is no trap: Shift+Tab leaves the frame to the page's links.

**m5. At 375 px, "Open the signing page in a new tab" is 20 px tall.**
- Concept §4c UXL-09 asks for at least 44 px at 375. Cancel (44), Sign for the firm (44), Signed copy and Evidence (44) meet it. FS:109.

## Attempts that held
- **Wrong person, role or firm (API).** Firm B's user gets 404 on `GET signing`, `firm-signing-link` and `download-link`. On firm-signing-link, the case manager (second.representative), Read only, Billing and another Owner each get 403 NOT_THE_REPRESENTATIVE. Read only gets 403 `agent/retainer:download` on download-link. On a retainer in Client signed, download-link answers 409 NOT_SIGNED.
- **Wrong person (screen).** The case manager, Read only, Billing and another Owner see "Waiting for Representative (Sample) to sign for the firm.", with no checkbox and no button.
- **Signed copy and Evidence by role (B-1).** On a Signed retainer the representative, the case manager and Billing (who hold the download key) see both buttons on the page and on the card. Read only sees neither.
- **Paper and unsigned retainers.** A retainer signed on paper and a Sent one show no e-signed buttons (the builder's test, re-run green).
- **Consent (A-2).** Unticked, the button is disabled. A double click sends one POST and opens one frame. Consent is recorded once, with one audit line, after two opens (test). A stale version gives the "consent wording changed" words, unticks the box and records nothing (test).
- **Filing gap and closing.** A reload between the firm's signature and Signed shows "You signed. Filing…" with no button (test, forced read). Signing in the frame closed it in 8.4 s, then "Signed. The signed copy is filed on <client>." appeared with S2.
- **Lost connection and server errors.** A lost connection on firm-signing-link shows "We could not open the signing page. Try again." (role=alert), keeps the box ticked and leaves the button enabled. A 500 shows the same words. Retrying opens the frame.
- **Downloads.** The sha256 of Signed copy and Evidence equal `sealedSha256` and `auditSha256` (test). A double click on Signed copy makes one request and one download.
- **Layout and accessibility.** No sideways scroll at 375, 512 (1024 at 200 %) and 1024 on Client signed, the open frame and Signed. axe-core finds no serious or critical issue at those widths, the open frame at 375 included. The frame is titled "Signing page".
- **Words (C-1, D-0).** No text matching `no one is emailed|Recorded|Firm signer (optional)|NOT_EMAILED` is left in `web/src`'s signing screens, the signing API's answers or the journeys. The only remaining "Recorded" is the retainer's own "Recorded as signed on paper", which is not about signature requests. The Send panel has no firm-signer select (test).
- **Page errors.** None in any run.
