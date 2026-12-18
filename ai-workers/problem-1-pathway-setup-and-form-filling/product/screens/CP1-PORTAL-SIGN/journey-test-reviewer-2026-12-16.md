# CP1-PORTAL-SIGN journey test, reviewer, 16 Dec 2026 (head cd1bb884ed4fbad1516dec522de613757e81a80c)

Copy: isolated `review_sign` on :4441 (AI_LIVE=off, PLATFORM_IDENTITY=local), stopped after. Persona: Client A, signed in to the client portal (R1.62) of the Sample firm; Bea on the same prospect; Client B on another case.

## Journeys
1. Main: Client A opens Home, sees "Sign Engagement addendum (Sample)" under To do, presses it, signs on the signing page, comes back to Home with the to-do gone. Held (B1, B2, B3; API S1t, S2, S3).
2. Alternate: the emailed link still signs after a portal issue. Held (S4, B5).
3. Signed link opened again: "Back to your portal" to Home. Held (B4).
4. Error: the issue fails (network): "We couldn't open the signing page…" with focus, stays on Home. Held (B1b).
5. Error: the agreement ended since Home loaded: To do says it can't be signed here now, focus on it, row goes. Held (B6).
6. Wrong role: Bea's request, Client B's session, no session. 404/404/401, nothing written. Held (S5, S1t).
7. Portal switched off: no to-do, list and link 404. Held (S5).
8. Hostile return address (`https://…`, `//`, `..`, staff page): ignored, no back link. Held (S0, B4).
9. Double press / burst: busy state guards the button; 10 issues a minute then 429 with nothing written. Held (S6).
10. Step across the boundary for a retainer (AG-05) and a consultation agreement: **not covered** (review findings 1, 2).

## Data underneath
One audit line `signing.portal_link_issued` per issue as `person:<id>`, none on refusal or 429; only a sha256 stored; the signer row is Client A's own (S2). The new hash is not dropped from the person export (review finding 3).

## Break it (code and checks)
* Consultation agreements reach the generic door and skip the cancelled-booking rule (review finding 1, Important).
* Two tabs: a second issue replaces the first tab's portal link (the one 404 on the old tab); the emailed link stays. Acceptable, as designed.

## Score (each 0, ½, 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Uploaded documents sign end to end; the retainer (the GJ10 agreement) is not proved |
| Next step obvious | 1 | "Sign <title>" button; automatic return to Home (B3) |
| Plain words | 1 | "To sign", "can't be signed here now…", "Back to your portal" |
| Feedback and state | 1 | Busy label, focused alert, gone message (B1b, B6) |
| Correct data | ½ | Audit and hashes right; export leaks the new hash; consultation bypass |
| Error recovery | 1 | Retry message, stale to-do handled (B1b, B6) |
| Accessibility and screen sizes | 1 | axe WCAG 2.2 AA 0 on Home and sign page; 44 px at 375 px; 1440 px |
| Speed | ½ | Not timed against STANDARDS §9 with JOURNEY_STRICT=1 |
| Visual quality | ½ | No screenshot reviewed by eye at 1024 px / 200 % |
| Trust and sources | 1 | Sample words; legal point "Unconfirmed: no counsel" |

**Score: 8/10, no 0: pass on the score;** the review verdict is Changes for the three Important findings.

Raise it: fix findings 1 and 2 (task completed, correct data), finding 3 (correct data), then a JOURNEY_STRICT=1 timing run (speed).

Not tested: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); a visible unscripted browser walk at 1024 px and 200 % zoom.
