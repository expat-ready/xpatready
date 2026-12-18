# Golden-journey scorecard, 18 Dec 2026: GJ10 walked with both doors (R1.GJ; previous `golden-journeys-2026-12-15.md`, 13/15)

**qa milestone GJ10** (Lead 13's L13-1) on origin/main **5aea3d876a** (after #7188 CP1-PORTAL-PAY, #6838 CP1-PORTAL-SIGN, #7364 QA-1321). Cloud qa copy, isolated copies only (never :4400), `PLATFORM_IDENTITY=local`, live AI off, US$0. No app code changed. Report: `reports/2026-12-18-gj10.md`.

## GJ10 Client portal: **pass** (score **14/15**: GJ1, GJ2, GJ3, GJ4, GJ5, GJ6, GJ8, GJ9, GJ10, GJ11, GJ12, GJ13, GJ14, GJ15)

| Journey | Verdict | Evidence | Bugs |
|---|---|---|---|
| GJ10 | **pass** (every part merged, P-606) | `check_qa_gj10_portal_screens.ts` **51/51 twice, exit 0 both**: run 1 headless on qa_gj10a :4478, run 2 headed (xvfb) on qa_gj10b :4479. Logs `reports/2026-12-18-gj10/run1.txt`, `run2.txt`. | QA-1321 stays fixed; new QA-1431 (UX · Minor, no step fails) |

**GJ10 by screens** (Client A of the Sample firm at 1440 and 390 px):

* **Sign in** (c1): wrong password refused in words; the right one opens Home. **Account / Forgot password** (c5, c6) pass.
* **Home to-dos** (c2-c4): the Owner turns the case's portal on by screens; Home lists the to-dos; a "To answer" to-do opens its part and Still needed drops it; a document to-do opens the case page.
* **Sign the agreement** (c9): "Sign Engagement agreement (Sample) · To sign" on Home; Sign opens the signing page for the client's own recipient, no password; not ticking the box stops it in words; signed on the fake adapter's page, the page returns to Home and the to-do is gone; the other agreement's emailed link still opens it.
* **Pay the invoice** (c8): the draft route keeps the case (no SQL); "Pay Invoice INV-0001 · Amount due CAD 1,385.00"; Pay opens the no-login pay page; the emailed link opens the same invoice; paid on the copy's fake card rail (no Stripe test key in this cloud copy, said); the to-do goes and the emailed link closes.
* **c7:** axe 0 and no sideways scroll on every page at 390 and 1440; no page error; portal pages call only the portal and public APIs.

Screenshots (13 per run) were taken in `reports/2026-12-18-gj10/shots1`, `shots2` (git-ignored); the replayable record is the check.

**Left:** GJ7 (days of waiting, not a fail).
