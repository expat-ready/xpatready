# CP1-PORTAL-SIGN: journey test, fresh reviewer, whole head dc2c47f10a (16 Dec)

Isolated copy `rev_sign` on :4437 (`AI_LIVE=off PLATFORM_IDENTITY=local`, TTL 60), stopped and removed afterwards. Never :4400.

## Journeys (persona: client, signed in to the portal of the Sample firm)
1. Main: Home, To do, "Sign Engagement addendum (Sample)", the signing page opens for my own recipient, I sign, I am back on Home, the to-do is gone (B1, B2, B3; API S1t, S2, S3).
2. Alternate: a retainer (FO-5's real send) is a "To sign" to-do and signs from the portal; after a real Edit and resend only version 2 is offered (S7).
3. Empty: Client B (no agreement) has no agreement to-do (S1t fail).
4. Error: the agreement was replaced after Home loaded: Sign says it can't be signed here now, with focus on the message, page stays on Home (B6). A failed issue says "We couldn't open the signing page…" with focus (B1b).
5. Wrong role or wrong person by URL: Bea's request, Client B's session, declined, replaced, expired, unknown, malformed id, portal off: the one 404; no session: 401 (S5).
6. Recovery: a second issue replaces the first portal link; the emailed link keeps working and signs (S2, S4, B5).
7. Screen boundary: the sign page returns to the portal Home only for a portal path (`?back=`); an outside address, `//`, `..`, a staff page are ignored (S0, B4).
8. Money boundary: a portal link offers no pay step. Walked only without an invoice (S3), see finding 1 of review.md.

## Runs
* `check_cp1_portal_sign.ts 4437 xr_studio_rev_sign`: **28/28**, exit 0.
* `JOURNEY_STRICT=1 check_cp1_portal_sign_browser.ts 4437 xr_studio_rev_sign`: **20/20**, exit 0 (axe WCAG 2.2 AA on Home and the sign page; 375 px, 1024 px at 200 % zoom with a 136-character title; no page error).

## Data underneath (from the checks' own reads)
Only the sha256 of the portal link is stored, on the client's own signer (S2); one audit line `signing.portal_link_issued` per issue as `person:<id>`, none on a refusal or a 429 (S2, S5, S6); the export drops the hash (`check_pf26_services_money_export.ts`, per PR body).

## Break it
* A portal link of a request signed by email reads signed; no second signature (S4 fail).
* Ten issues a minute, then 429 with nothing written (S6).
* A consultation agreement (the real retainer record re-kinded) is neither listed nor linked (S8).
* Not breakable from the checks: the pay-step guard on a portal link (`door.ts:180`), since no invoice exists in any check (review.md finding 1).

## Score (each 0, half or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | B1 to B3, S3, S7 |
| Next step obvious | 1 | "Sign <title>" button, "To sign" status, auto-return to Home |
| Plain words | 1 | B6, B1b messages |
| Feedback and state | 1 | busy words "Opening the signing page…", to-do gone after signing |
| Correct data | 0.5 | right signer, hash only, audit once; the money guard is unproved (finding 1) |
| Error recovery | 1 | B6 focus on message; S2 emailed link survives |
| Accessibility and screen sizes | 1 | axe clean; B7 375 px and 200 % zoom |
| Speed | 0.5 | strict run passed, but no timing figures recorded against STANDARDS §9 |
| Visual quality | 0.5 | screenshots not reviewed by eye in this run |
| Trust and sources | 1 | Sample titles; legal point marked Unconfirmed: no counsel (portal.ts:18) |

**8.5 / 10, pass (8 or more, no 0).** Raise it: a check with an invoice due on the portal-signed agreement (correct data); timing figures in the browser check (speed).

Not tested: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); a visible, unscripted walk.
