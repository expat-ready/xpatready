# FO-3s6 · journey test, reviewer role · 6 Dec 2026 · head 5d48b3cc0d36f3afe18b1ca46df664ef75c36737

Item: R1.43 (a staff member's own calendar keeps the booking page honest), row FO-3s6 (Google calendar bound off local, and the partial-grant notice). Walked on an isolated copy `fo3s6r` on :4445 (`isolated.sh fo3s6r 4445 start AI_LIVE=off PLATFORM_IDENTITY=local`, stopped after; never :4400). Headless Chromium through Playwright, as a person sees it: sign-in form, clicks, keyboard. Sample data only, US$0.

## Journeys (persona: a staff member who hosts consultations, on My account › Calendar)
1. **Main, partial grant.** Goal: "I connected Google but unticked a box; tell me what to do." `/account/calendar?calendar=partial` → the §5 notice (warn tone) above "Not connected" and Connect Google → Dismiss by keyboard → the notice goes and the focus is on Connect Google. Held: words exactly as concept §5; focus `data-calendar-connect="GOOGLE"`; address cleaned (`calendar=` gone); 0 `fo_calendar_connection` rows.
2. **Alternate, full grant.** Connect Google → the stand-in page's Allow → `?calendar=connected` → Dismiss by keyboard → focus on the "Google Connected" heading (`h2#cal-state`), with a visible 2 px outline (`:focus-visible` true). 1 row; then Disconnect → 0 rows.
3. **Mouse Dismiss.** The focus lands on Connect Google (not the page body).
4. **Recovery.** Back after Dismiss goes to the previous page (`/account`), not back to the notice (replace navigation); reload on `?calendar=partial` keeps the notice until dismissed.
5. **Screen sizes.** 1440, 1024, 400 px and 720 px (200 % zoom of 1440): no sideways scroll; the notice wraps, Dismiss stays beside the text (screenshot `partial-400.png`, `partial-while-connected.png`, reviewer's scratch copy).
6. **Break it (suite steps re-run):** `?calendar=__proto__` shows no banner; a forged or other-browser callback says "did not work" and stores nothing; Microsoft is the one not-found.
7. **Across the boundary (not walkable here):** real Google on staging (J-43 C1-C3). It waits on `STUDIO_PUBLIC_URL` on staging's task and the redirect address on staging's Google client (founder steps, Done when 7). Not walked; the binding itself is proven by unit test only.

## Automated replay
`check_fo3s5_calendar_browser.ts 4445 xr_studio_fo3s6r`: 24/24, axe-core WCAG 2.2 A/AA clean on every state including the new partial notice. `check_fo3s6_google_binding.ts`: 19/19. Console errors during my walk: none. First view of the section with the notice: 193-301 ms.

## Data underneath
Partial: 0 rows (journey 1, and check_fo3s6 case 3 on the real Google adapter with a recorded reply). Full: 1 row whose token is `sb1.v1.…` (the ring's AES-GCM), opened only by that ring (check_fo3s6 case 4). The callback refuses before the exchange when the sign-in cookie does not match, so `partial` is never shown to a browser that did not start the sign-in.

## Findings
* Minor (reviewer Nit 3 in `review.md`): on a server where the calendar is not available, a back notice's Dismiss has no target and the focus falls to the page body (`my-calendar-page.tsx:73`); same as main, not made worse.
* Minor, wording, no change asked (concept §5 copy is approved): in the "Needs reconnecting" state the notice says "Connect again" while the button says "Reconnect".
* Seen while connected, `?calendar=partial` says "Not connected: …" above "Google Connected" (only by typing the address; the page offers no connect while connected). Same for `failed` on main. Not a finding.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Partial and full outcomes work end to end on the fake; the real-Google walk on staging is not possible yet (founder steps) |
| Next step obvious | 1 | The notice says connect again; Dismiss puts the focus on Connect Google |
| Plain words | 1 | Concept §5 words exactly; no code or jargon |
| Feedback and state | 1 | Warn tone, `role="status"`, state section below unchanged |
| Correct data | 1 | 0 rows on partial, 1 sealed row on full, audit lines in the suite |
| Error recovery | 1 | Dismiss, reload, back all behave; Connect again works |
| Accessibility and screen sizes | 1 | axe clean; keyboard Dismiss; focus visible; 400/1024/1440/200 % no sideways scroll |
| Speed | 1 | Under 310 ms to the notice |
| Visual quality | 1 | Team Notice and Button, same as the other back notices |
| Trust and sources | 1 | Sample calendars labelled; no AI on this screen |

**Score 9.5/10. Pass (8 or more, no 0).** To raise "task completed": walk J-43 C1-C3 on staging once the two founder steps are done (Done when 7).

Not tested: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); real Google (no client, no network calls, US$0).
