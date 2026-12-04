# Journey test (reviewer role): console routes placeholders, 4 Dec 2026

Head `0f7cd6b555bfa64e0e4979ae271cb9594b603675`. Isolated copy `rvconr` on :4447, AI_LIVE=off, PLATFORM_IDENTITY=local, PLATFORM_SYSTEM_IDENTITY=local, US$0; stopped after. Headless Playwright walk signing in on the console's card (no API shortcut for the walk); the builder's scripted checks re-run as well.

## Journeys
1. **Main path:** Platform Owner (Sample) opens `/system/security` signed out, signs in by work email, lands on Security settings ("Coming soon. This page is not built yet."), then reaches Banner by keyboard (Tab, Enter). Held: heading = menu label, place line "ExpatReady console › Security settings", active entry marked `aria-current`, page title "<page> · ExpatReady console".
2. **Alternate:** Owner opens each visible Platform entry from the menu: Staff, Integrations, Banner, Security settings, Maintenance (Analytics and Templates hidden: their keys are not seeded yet). Held (C3).
3. **Wrong role (firm user):** a Sample firm user's token in our session key: every new route shows "Not available" with the API's 403 words, no placeholder, no menu; with only the firm's own session: our sign-in card. Held (C2).
4. **Wrong role (our staff without the key):** Support member's menu has no Staff entry. But `/system/staff` typed by URL shows the placeholder (review Nit 2).
5. **Recovery:** reload keeps `/system/banner`; Back returns to `/system/security`. Held.
6. **Screen sizes:** 1440, 1024, 400 px and 200 % zoom (512 CSS px): no sideways scroll; under 768 px the "Console sections" links list all 10 allowed entries.
7. **Boundary:** each placeholder hands to its later screen PR; see review Important 1 (file paths).

Not walked: empty and failed-AI states (none exist on a placeholder); data journeys (nothing is written).

## Data underneath
Placeholders read only `/api/system/me` and write nothing; `/api/system/me` answers 403 to a firm token (server-side refusal checked in C2).

## Break it
Unknown `/system/nonexistent` → the app's "Page not found". Wrong role by URL → Nit 2. Two tabs / duplicates / hostile file: N/A (no writes).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | C1 7/7, my walk |
| Next step obvious | ½ | menu opens every page; a staff member without the key is not told (Nit 2) |
| Plain words | 1 | "Coming soon. This page is not built yet." |
| Feedback and state | 1 | loading, 403, signed-out states from `SystemFrame` |
| Correct data | 1 | nothing written; firm refused by the server |
| Error recovery | 1 | reload, Back, sign-in card |
| Accessibility and screen sizes | 1 | axe 0 at 1440; keyboard reach; no sideways scroll at 400/1024/200 % |
| Speed | ½ | quick on the copy, but not run with JOURNEY_STRICT (LCP/CLS not measured) |
| Visual quality | ½ | team Notice and heading; side menu panel stops at content height at 1440 |
| Trust and sources | 1 | N/A (no AI, no sourced values) |

**8/10, pass, no 0.** To raise: tell a keyless staff member the page is not theirs (Nit 2); run the walk with JOURNEY_STRICT=1.

Could not test: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder).
