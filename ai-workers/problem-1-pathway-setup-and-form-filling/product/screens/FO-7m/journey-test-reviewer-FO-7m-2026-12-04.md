# Journey test (reviewer role): FO-7m, Money → Monthly check (AG-6-74; R1.58), 4 Dec 2026

Reviewer: Opus 5.5. I did not build this. Head `771c64812a23825a22f9cf467fe768f10223c5cf`. I used the builder's running copy on :4471, never :4400, and stopped nothing. The browser was headless Chrome through Playwright, driven only by clicks, typing and keys. The probe script is in my scratchpad and is not committed. Every figure is Sample.

## Journeys
Persona: the firm's Representative, who holds `agent/payment:record`. Goal: "the bank says CAD 169.50 at 30 Nov; does it match?"

1. **Main path, 1440 px:**
   * Money → Monthly check is in the menu; the page title is "Monthly check".
   * The CAD tab is open and the date defaults to 30 Nov 2026 (last month's end).
   * The parts appear in AG-6-74's order, each with its source in words.
   * Typing 169.50 shows Expected CAD 169.50 and Difference CAD 0.00, with no note field.
   * Save shows "Check saved: 30 Nov 2026: bank CAD 169.50, expected CAD 169.50, difference CAD 0.00." The history went from 6 rows to 7.
   * **Held.**
2. **A difference:**
   * Typing 189.50 shows Difference CAD 20.00 in red and opens "Note about the difference".
   * Save with no note shows "Add a short note about the difference." under the field.
   * With "Bank fee not yet recorded", it saves, shows difference 20.00, and nothing else is blocked.
   * **Held.**
3. **Keyboard only, 1024 px:** Tab passes the menu, then the CAD and USD tabs, the bank figure, the date, Advanced and Save; Enter submits the form. **Held.** The tabs do not move with the arrow keys (review N2).
4. **Alternate, USD tab:** the parts show USD 0.00, and the history says "No check saved in USD yet." **Held.**
5. **Wrong role:** a Case Officer gets "Not available: You don't have access to this page.", and the menu has no Monthly check. The route answers 403 (suite DW8). **Held.**
6. **Error, a large figure:** typing 30,000,000.00 with a note gives "Something went wrong on the server. Refresh…", from an HTTP 500. **Failed** (review **I1**). The same 500 came back from the API for `inTransitMinor` 3,000,000,000.
7. **Trust off, from the suite only:** every route answers 404. With trust answered No while money is held, the check answers (DW7). **Held** (API only; no browser run).
8. **Across the screen boundary:** Download CSV appears once a check exists. Its contents were checked in the suite (formula-safe cells; firm B's checks absent). **Held.**

## Data underneath
* The two saves are in `GET …/history` once each.
* Their parts are the database's: case balances 16950, waiting 0, fees 0.
* `savedBy` is `staff:<id>`. The screen never shows who saved a check (review **I4**).
* There is one audit line per save (suite DW1).

## Break it
* Huge amounts: I1.
* Hostile note text: a formula, emoji and RTL text from earlier rows all render safely, and the CSV makes the formula inert.
* Wrong role by URL: refused.
* The trigger refuses UPDATE, DELETE and TRUNCATE (DW6).
* Stale figures against the server: a 422 can hide the note field (review N1; seen in code, not caused in the browser).

## Accessibility and sizes
* axe WCAG 2.2 A/AA: 0 violations at 1440 px (start), 1440 px (the note error) and 1024 px.
* No sideways scroll at 400, 1024 or 512 px (200 % zoom).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2 |
| Next step obvious | 1 | the default date, "Type the bank's figure", one Save |
| Plain words | 1 | each part's source in words; the hints on both inputs |
| Feedback and state | 1 | loading, empty, saved notice, red difference |
| Correct data | ½ | the parts are right; who saved is not shown (I4) |
| Error recovery | ½ | a large figure gives a 500 (I1); the note error can hide (N1) |
| Accessibility and sizes | 1 | axe 0 at every state checked, keyboard works, no sideways scroll |
| Speed | 1 | figures in 418 ms; the only console error was the I1 500 |
| Visual quality | 1 | team look; the table is aligned; long notes wrap |
| Trust and sources | 1 | sources named; fees "none while card payments do not go into trust" |

**Score: 8.5 / 10, no 0: pass.** Fixes that would raise it:
* I1: bound the amounts so a large figure is refused with a field message, not a 500.
* I4: show who saved each check.
* N1: refetch the parts on a NOTE_NEEDED answer.

## Could not test
* A real screen reader.
* An intended user's own walk (D17 and D20 stay with the founder).
* `JOURNEY_STRICT=1` LCP and CLS.
* Two runs of a committed browser suite: none exists (review I3).

## Round 2 (head `b06da43408de27b2f96fff42a3e52370151369b4`, diff only): 9 / 10, no 0, pass
I used the same persona and goal, ran on :4471 (never :4400), and stopped nothing. A scratch probe drove headless Chrome by clicks and keys; it is not committed. I also ran the builder's browser suite on my own isolated copy at :4475, where it passed 13/13. That copy is now stopped.

1. **Journey 6, a large figure (failed in round 1): held.**
   * Typing 25,000,000.00 shows "That amount is too large: at most 20,000,000.00." on the field, before any call.
   * The API answers 2,000,000,001 with a 422 naming `bankBalanceMinor`.
   * A difference the column cannot hold answers 422 TOO_LARGE in words (suite).
   * There is no 500.
2. **Who saved: held.** The history's "Saved by" shows "Representative (Sample)", and the CSV carries `saved_by_name`. The day in that cell reads "Dec 4, 2026", in a different style from the rest of the row (review-2 N1).
3. **Stale figures (break M2): held.** Save is refused in words in the page's notice, the note field opens and the figures reload (browser suite B3).
4. **Keyboard: held.**
   * ArrowRight on CAD selects and focuses USD, and ArrowRight again wraps back to CAD.
   * Only the selected tab is a Tab stop.
5. **Dates: held.**
   * The date field's latest choice is yesterday (3 Dec).
   * Choosing today shows "Choose a day before today: the check counts a day that has ended."
   * The API refuses today's parts and today's save with the same words.
6. **Null note: held.** The note field gets a 422 naming the hidden character.
7. **Sizes and axe: held.** axe finds 0 serious or critical issues at 1440 px, and there is no sideways scroll at 375 px.

Why not 10: the two date styles in one history row, and the screen's "today" still comes from the browser rather than the firm's zone (m4, left to the tech lead). I saved two insert-only rows on :4471 (note "j2 big").
