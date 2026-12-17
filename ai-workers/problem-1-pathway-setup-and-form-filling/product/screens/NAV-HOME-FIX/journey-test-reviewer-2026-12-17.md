# NAV-HOME-FIX (R1.80, staff navigation): journey test, reviewer, 17 Dec 2026

Head e079a7adc4eb18afab7009a7692cf2913082412a, isolated copy :4491 (`AI_LIVE=off PLATFORM_IDENTITY=local`), headless Chromium driven like a person (clicks, Tab, Enter). US$0.

## Journeys
1. Main path: the firm Owner (user-R) is on Leads and wants to get back to the firm's day, so they click the ExpatReady logo and land on /home. Held at 390 and 1440 px.
2. Alternate: from Pipeline, Studio (/content), Clients, Cases, Tasks and Settings, the logo opens /home. Held on all of them (DEMO-READY, 0 misses).
3. Menu: on Tasks, the Owner clicks the side menu's "Work" heading and lands on /home, where "Work" is highlighted (aria-current="page"). Held.
4. Keyboard only: Tab to "Work" (the 6th stop at 390 px, the 5th at 1440 px), see the focus ring, press Enter and land on /home. Held.
5. Way out of Sales: on Leads, Elsewhere › Cases opens /cases, and Home and Clients are listed too, in the side column at 1440 px and in the link row at 390 px. Held.
6. Signed out: on /front-office/leads the logo keeps the Sales sign-in page. On /home the sign-in card shows. Held.
7. Error recovery: when a Studio page fails, "Go to your home" opens /home (ADOPT-03, 88/88). Held.
8. Wrong role: a case person on Studio keeps /content and gets the "not your page" notice. I read this in the code and did not walk it.

## Findings
* The logo's spoken name is "Sales home" or "Content home", but the link opens the firm's Home (`components/frame.tsx:138`). This is review finding 1.
* No test proves the "Elsewhere" links. This is review finding 2.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–5 land on /home, /cases |
| Next step obvious | 1 | The logo and "Work" both go Home; Sales has Elsewhere |
| Plain words | 1 | Work, Home, Clients, Cases, Elsewhere |
| Feedback and state | 1 | "Work" is highlighted on /home only |
| Correct data | 1 | Nothing is written (N/A, full mark) |
| Error recovery | 1 | ADOPT-03 88/88 |
| Accessibility and sizes | ½ | axe clean on 16 states, no sideways scroll; the logo's name does not match its destination |
| Speed | 1 | Every page drew within the 1.5 s wait |
| Visual quality | 1 | The screenshots at 390 and 1440 px fit the team look |
| Trust and sources | 1 | N/A (no AI, no sourced values) |

**9 / 10: pass** (8 or more, no 0). The one fix that would raise the score is review finding 1, the logo's name.

## Could not test
A real screen reader, an intended user walking it unaided (D17 and D20 stay with the founder), staging, and the case page (a fresh copy has no case).
