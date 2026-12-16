# PL-5 Trust page extras: journey test (reviewer role, 11 Dec 2026)

* **Copy:** `rev_pl5` on :4597, with AI_LIVE off and PLATFORM_IDENTITY=local. Never :4400. US$0.
* **What it served:** the reviewed commit is `ee8e9acc39`, but the branch moved while I tested and the copy served `d33b4f564b`. The score below counts the ee8e9acc39 gaps from code reading (review.md I3, I4).
* **How I walked it:** Playwright headless with the house launch options. There was no visible browser pane in this cloud session.

## Journeys
1. **Main path. Visitor (a firm's buyer), goal "can I trust them with client files?"**
   * Steps: /pricing, then "How we protect your data", then /trust. Read the Security overview card and the Subprocessors card. Tab to "Read the security overview", press Enter, land on /trust/security, then "Print or save as PDF".
   * Result: the page and every card show. No `/api` request on /trust or /trust/security. It prints to A4.
2. **Alternate. Security researcher, goal "where do I report a bug?"**
   * Steps: open /.well-known/security.txt.
   * Result: 200 `text/plain`, with Contact, Expires (2027-06-09), Policy, Canonical and the counsel line.
   * At ee8e9acc39 the Contact is an unmarked `.example.com` address (review I4).
3. **Error. A wrong well-known path.**
   * Steps: open /.well-known/nothing.
   * Result: a 404 problem. It never serves the app page.
4. **Wrong role or no session.**
   * Both pages and the file need no sign-in, by design, and show no firm data.
   * A stray Bearer header gets 403 (review P1, pre-existing).
5. **Recovery.**
   * "Back to Trust" returns to /trust, and the breadcrumb "Trust" link works.
   * The browser's back and reload keep the page.
6. **Screen sizes.**
   * Checked at 1440, 1024, 512 at 2x (200 % zoom) and 400 px: no sideways scroll.
   * The browser check also ran axe (WCAG 2.2 A/AA) at 375, 1024 and 1440: 0 violations.
7. **Break it.**
   * POST to security.txt: 404. HEAD: 200.
   * Other `/.well-known/` paths: each a 404 problem.
   * Data underneath: nothing is written, and every page is static. The list matches `subprocessors.ts` in order, as checked by the browser check.

## Findings
These are in `review.md` and not repeated here:
* I3: Gmail is missing from the Google entry at ee8e9acc39.
* I4: the Sample contact is unmarked.
* P2: focus stays on `<body>` after Enter on the overview link.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 and 2 end to end |
| Next step obvious | 1 | The overview link and the print button are visible at every width |
| Plain words | 1 | "Subprocessors" is explained in the card's first line; "Not confirmed yet" is honest |
| Feedback and state | 1 | Static pages; the print button is hidden in print |
| Correct data | ½ | The Google purpose is incomplete at ee8e9acc39 (I3) |
| Error recovery | 1 | 404 problem; back link and breadcrumb |
| Accessibility and sizes | ½ | axe 0 and no sideways scroll, but focus lands on `<body>` after navigation (P2) |
| Speed | 1 | /trust in about 0.4 s |
| Visual quality | 1 | Team look; screenshot at 1024 px |
| Trust and sources | ½ | Unmarked Sample contact at ee8e9acc39 (I4); every other line is dated and carries "Unconfirmed: no counsel" |

**8.5/10. Pass (8 or more, no 0).**

To raise the score:
1. Fix I3 and I4.
2. Move focus to the h1 on route change (a later row).

## Not tested
* A real screen reader.
* An intended user walking it unaided (D17 and D20 stay with the founder).
* Printing on ee8e9acc39 itself (my copy ran d33b4f).

## Round 2 (head 65193f7945, diff since ee8e9acc39)
* **Copy:** `rev2_pl5` on :4595, with AI_LIVE off and PLATFORM_IDENTITY=local. US$0. Stopped afterwards.
* **Walk:** Playwright headless at 1024, 375 and 1440 px. No console or page error.
* **Journeys 1 and 2 again:**
  * /pricing → /trust takes 385 ms.
  * On /trust, keyboard Enter on "Read the security overview" opens /trust/security at its top (scrollY 0). Focus is still on `<body>` (P2).
  * The subtitle names both dates.
  * Printed to A4 after scrolling: two clean pages. The header appears once, at the top, and the security.txt address is printed in full.
  * /.well-known/security.txt carries the "Sample contact … not monitored" line.
  * The Google entry names Gmail.
  * "Data location" is visible at 375 and 1440 px.
* **Checks:** check_pl5_trust_extras 27/27; check_ir8_trust_browser 40/40.

| Criterion | Score | Change |
|---|---|---|
| Task completed | 1 | same |
| Next step obvious | 1 | same |
| Plain words | 1 | the dates and the location label are clearer |
| Feedback and state | 1 | same |
| Correct data | 1 | I3 fixed (Gmail) |
| Error recovery | 1 | same |
| Accessibility and sizes | ½ | P2: focus on `<body>`, app-wide |
| Speed | 1 | 385 ms |
| Visual quality | 1 | the printout is clean (breaker M3 fixed) |
| Trust and sources | 1 | I4 fixed (Sample contact marked) |

**9.5/10. Pass.** To raise it: move focus to the h1 on route change, in a later app-wide row (P2).

## Round 3, fresh reviewer (head 15f46c1f4e, whole head)
* **Copy:** `fresh_pl5` on :4594, with AI_LIVE off and PLATFORM_IDENTITY=local. US$0. Stopped afterwards.
* **Walk:** Playwright headless. No console or page error.
* **Journeys:**
  * Visitor, from /pricing to /trust: the Trust link is present, and the page loads in 0.86 s including /pricing's first load.
  * Keyboard on /trust: Tab reaches "Read the security overview", and Enter opens /trust/security at scrollY 0, titled "Security overview · ExpatReady". Focus is on `<body>` (P2).
  * Neither Trust page sends a request to /api.
  * No sideways scroll at 1440, 1024 or 375 px, nor at 512 px (200 %).
  * Printed to A4 after scrolling 700 px: two clean pages; the security.txt address is printed in full.
  * /.well-known/security.txt opens in the browser with the Sample contact line.
* **Checks:** check_pl5_trust_extras 29/29; check_ir8_trust_browser 40/40 (axe AA at 375, 1024 and 1440 px).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | overview reached and printed |
| Next step obvious | 1 | link, print button, Back to Trust |
| Plain words | 1 | "Subprocessors" explained; "Data location" label |
| Feedback and state | 1 | dates named; "Not confirmed yet" |
| Correct data | 1 | list matches the code's bindings and deploy regions |
| Error recovery | 1 | unknown /.well-known/ path is a 404 |
| Accessibility and sizes | ½ | P2: focus on `<body>`, app-wide |
| Speed | 1 | under 1 s |
| Visual quality | 1 | 375 px screenshot and A4 print clean |
| Trust and sources | 1 | SOC 2 no claim; Sample contact marked; counsel lines |

**9.5/10. Pass.** Not tested: a real screen reader, or an intended user walking it unaided (D17 and D20).
