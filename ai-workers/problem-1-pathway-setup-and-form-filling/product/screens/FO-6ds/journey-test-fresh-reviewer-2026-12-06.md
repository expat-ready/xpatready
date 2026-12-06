# Journey test, fresh reviewer: FO-6ds addendum r154 part 1 at 7fc8471061 (6 Dec 2026)
Role: reviewer (one score for this check). Copies: `frv` :4447 and `frj` :4448 (`PLATFORM_IDENTITY=local`, stand-in signing page), never :4400. Live AI off, US$0.

## Journeys (concept "Addendum r154" §6)
1. Main: the representative (Owner) opens a Client signed retainer, ticks the consent, Sign for the firm, signs in the frame "Signing page"; the frame closes, "Signed. The signed copy is filed on <client>."; status Signed. PASS (check A-4; j_54 W3 by API also PASS).
2. Across the boundary: the prospect's Retainer card reads "Signed by <client> and <representative> on <date>." with Signed copy and Evidence; both download, sha256 = stored hashes. PASS (check B-1/B-2; j_54 W6 PASS).
3. Wrong role: another Owner sees "Waiting for Representative (Sample) to sign for the firm.", no button; forced POST 403. Firm B: 404, no buttons. PASS.
4. Error: unticked disabled; stale wording; CLIENTS_FIRST; LINK_ENDED; LINK_LOST (own words, no "Send it again"); lost download connection in our words. PASS.
5. Recovery: reload between the firm's signature and Signed shows "You signed. Filing…", no button; a withdrawal while the frame is open closes it. PASS.
6. Words: Signature requests read "Sent", toast "Sent for signature: <title>.", no firm-signer select. PASS (r154 check C-1, D-0; send check 51/51).
7. Keyboard only through S1 (Tab, Space, Tab, Enter) and S2 (Enter downloads, Tab to Evidence). PASS.

## Replay
`check_fo6ds_r154_browser.ts` 43/43 twice (two fresh copies), `check_fo6ds_send_browser.ts` 51/51, `j_54.ts` 22/22. axe WCAG 2.2 AA clean at 375/1024/1440; no sideways scroll; 44 px targets at 375; no page error.

## Data underneath
Consent recorded once with one `signing.consent_recorded` line after two opens; downloaded files' sha256 equal `evidence.sealedSha256` / `auditSha256`; screen sends carry 0 firm signers (db); paper-signed retainer: API 409 NO_E_SIGNED_COPY and no buttons.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1-2 |
| Next step obvious | 1 | one filled button, waiting line for others |
| Plain words | 1 | C-1 words; refusals in words (journey 4) |
| Feedback and state | 1 | loading, opening, filing, signed lines; focus moves |
| Correct data | 1 | hashes, consent once |
| Error recovery | 1 | journeys 4-5; box unticked, page reloads |
| Accessibility and sizes | 1 | axe, keyboard, 375/1024/1440 |
| Speed | ½ | stand-in only; BoldSign's ~15 s frame load unmeasured here |
| Visual quality | 1 | `screenshots/r154-client-signed-1440.png`, `r154-card-signed-375.png` |
| Trust and sources | ½ | Evidence tooltip names its source; the provider is a stand-in on copies |
**9 / 10, pass (no 0).** To raise Speed and Trust: the Mac walk on BoldSign (FO-6v).

Could not test: a real screen reader; BoldSign; an intended user's unaided walk (D17, D20 with the founder). Nothing fixed, no scope added.
