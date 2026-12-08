# IR-3 journey test (reviewer role), 2026-12-07

Commit `4d4be001c5dec6af39d79dbedcaa0402f6a49da1`. Own isolated copy :4598 (`xr_studio_ir3rev`, PLATFORM_IDENTITY=local, live AI
off, US$0, no priced button), stopped after. Browser: Playwright Chromium (repository launch options), headless; scripted walk from
the scratchpad, plus the builder's `check_ir3_header_browser.ts` (18/18) and `journeys/j_5.ts` (28/28) on the same copy.

## Journeys (persona · goal · result)
1. **New firm's Owner** (main path) · "I signed up; I want to see my firm, not a code" · sign up through the pages, confirm by
   the emailed link, sign in on the card → header "Northern Lights Immigration …" + "Owner"; key and email prefix nowhere. Held.
2. **sample-firm Owner** · "my firm and my name" → "Sample immigration firm" + "Representative (Sample)". Held.
3. **Owner adds a logo (active firm)** · logo upload → logo beside the name at 1024 and 1440. Held.
4. **Owner adds a logo (new firm, still setting up)** · upload 200 → header read returns a link → the link answers 404 → no logo,
   and a console error `Failed to load resource: 404` on every staff page. **Failed** (review finding #1).
5. **Invited Case Officer, no name typed** (alternate) · J-5 W1 step 4 → header "Case Officer", never `j5-officer-…`. Held.
6. **Wrong role / no session** · a Case Officer reads the header (200, own firm); no session → 401. Held.
7. **Terms pending** (recovery, read from code) · header read answers 428 → "Your firm" shown; accepting refetches (`["pf"]`
   invalidated, terms-gate.tsx:71). Held.
8. **Small screen 375 px** · header shows brand, Find, bell, help, Sign out; neither firm name nor person name (pre-existing layout).
9. **Long firm name** · builder reports Find box clipped below 1280 px at this SHA (`check_pf30s_find_box_browser` F12); fix in
   the next commit. My 1024 px shot truncated the name with an ellipsis without visible clipping of Find for a 38-character name.

## Automated replay
axe WCAG 2.2 A/AA on `header`: 0 violations (new firm 1440; sample-firm with logo 1024). No sideways scroll at 1440, 1024, 375.
Keyboard at 1024: Tab reaches the brand link ("Sample immigration firm home"), Find, Notifications, Help, Sign out, visible focus.
Header read 11 ms. Not run twice under `JOURNEY_STRICT=1`; journey 4's console error would fail strict mode.

## Data underneath
Header read returns only `{name, logo}` for the session's firm; no key field; nothing written. The new firm's Owner is stored as
the email prefix (`platform_staff.display_name`), unchanged by this row (only the header stops showing it).

## Break it
Firm name equal to its key → "Your firm" (H4). Name equal to the prefix in another letter case → role (case-insensitive compare).
Blank or email-shaped name → role. No session → 401. No parameter to point the read at another firm.

## Score (0 / ½ / 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1, 2, 3, 5 |
| Next step obvious | 1 | header unchanged in layout; nothing new to act on |
| Plain words | 1 | "Owner", "Case Officer", firm's typed name |
| Feedback and state | ½ | new firm's logo fails silently (journey 4) |
| Correct data | ½ | read returns a logo link that 404s for a setting-up firm |
| Error recovery | 1 | falls back to "Your firm"/role; refetch after terms |
| Accessibility and screen sizes | ½ | axe 0, keyboard ok; 375 px names nothing (pre-existing) |
| Speed | 1 | 11 ms read, no visible wait |
| Visual quality | 1 | 1024/1440 shots clean, logo sized `h-7` |
| Trust and sources | 1 | no AI; the name is the firm's own |

**8.5 / 10, no 0: pass.** To raise: fix journey 4 (null logo or staff door, plus a test), which lifts feedback and correct data.

Not tested: a real screen reader, 200 % zoom by hand, a headed walk by an intended user (D17/D20 stay with the founder).
