# PL-14 journey test: reviewer role, 12 Dec 2026, head 9eeca6eeb725ad68131e644f8cf88c5da4745fab

Isolated copy `rev_pl14` on :4626 (configured sample, live AI off, US$0), headless Playwright plus the builder's check. Screenshots (git-ignored, scratch): strip at 375, 1024, 1440, 200% zoom and the error state.

## Journeys
1. **Main: a firm's partner judging the vendor** opens /trust signed out → sees "By the numbers": 5 programs, 20 form editions covered, 7 fee lines with an official citation, with a basis line. **Held** (PN1, my walk).
2. **Across the boundary:** clicks "See what is covered" → /coverage with the same data and no second request. Back → the strip again. **Held.**
3. **Keyboard only:** Tab reaches the link with a visible outline, Enter opens /coverage. **Held.**
4. **Phone (375) and 200% zoom:** the figures stack, there is no sideways scroll, and axe is clean. **Held.**
5. **Error:** the read answers 500 → "The numbers could not be loaded just now. See what is covered." No number is shown. **Held.**
6. **Older server (no `editions` field):** the zod check fails → the same error sentence and never a wrong number. **Held.**
7. **Loading:** a skeleton of three boxes with `role="status"`, axe clean. **Held.**
8. **Publisher adds a program** (planted release) → the strip rises 5 → 6 with no code change and goes back when it is removed. **Held** (PN3).
9. **Pitch writer** runs `tools/proof-numbers.ts` → one markdown line with the same numbers. **Held** (PN2).

## Data underneath
Read: 5, 20, 7. Fee count checked by hand from `samples/fee-table.json`: 8 lines on the published combinations, `biometrics` is a summary quote, so 7. Matches.

## Break it
Look-alike host and http addresses are rejected by `officialCitation` (PN5). A missing field shows the error, not a guess. Wrong role: not applicable (public, open read).

## Findings (details in review.md)
* Important: the strip's basis line says only "editions marked Sample" are uncited, but every edition is Sample (`coverage-rows.ts:91`), and the figure has no Sample label (`proof-numbers.tsx:27-32`).
* Nit: "Counted from the published configuration releases" covers the fee count too, which really comes from the fee table.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1, 8, 9 |
| Next step obvious | 1 | "See what is covered" link, journey 2 |
| Plain words | ½ | basis line wording on the source of the fee count (Nit) |
| Feedback and state | 1 | loading, error and older-server states (journeys 5-7) |
| Correct data | 1 | read = strip = tool; fee count checked by hand |
| Error recovery | 1 | the error state links to /coverage; reload re-reads |
| Accessibility and screen sizes | 1 | axe clean at 375, 1024, 1440, loading and error; keyboard; 200% zoom |
| Speed | ½ | read 34-48 ms; LCP and CLS not measured under JOURNEY_STRICT |
| Visual quality | 1 | screenshots: even cards, three columns at 1024 and up, stacked at 375 |
| Trust and sources | ½ | the editions figure is not labelled Sample (Important 1) |
| **Total** | **8.5 / 10** | **Pass** (8 or more, no 0) |

To raise it: label the editions figure Sample from data (trust +½); name the fee table in the basis line (words +½).

Not tested: a real screen reader; an intended user's unaided walk (D17 and D20 stay with the founder).

## Round 2, head 1ebd5605cfad0673e0125b19eef3749ee6596ae2 (isolated `rev2_pl14` on :4636)
* Journeys 1-9 held again (check 22/22). Journey 1 now reads "20 form editions covered" with the label "Sample: 20 without an official source". The pitch line in journey 9 carries the same label and names the fee table.
* **New: tablet (640-768 px).** The Sample pill does not wrap and runs past its card into "fee lines with an official citation" (+38 px at 640, +18 at 700, +1 at 768). Fine at 375, 900, 1024 and 1440. Review finding R2-1.

| Criterion | Round 1 | Round 2 | Why |
|---|---|---|---|
| Plain words | ½ | 1 | the fee table is named as the source of the fee lines |
| Trust and sources | ½ | 1 | the editions figure carries Sample from the read |
| Accessibility and screen sizes | 1 | ½ | pill overlaps the next card at 640-768 |
| Visual quality | 1 | ½ | same overlap |
| Others | unchanged | unchanged | |
| **Total** | 8.5 | **8.5 / 10, pass** | |

## Fresh reviewer (whole head 322cd746425457d7c33a46a4aa0604c72b3d8416, isolated `fresh_pl14` on :4646, stopped after)
Walked as a visitor (prospect firm, signed out) and as the founder pitching (markdown line). Check **30/30, exit 0**. My own Playwright walk (scratch, not committed): strip at 375, 640, 768, 1024 and 1440 px, every card the same height in its row, the Sample label inside its card, no sideways scroll at any width or at 512 css px (1024 at 200%); "See what is covered" is the first Tab stop in the main content, and Enter opens /coverage; one `/api/public/coverage` request per page open; no console or page error; strip filled 130-310 ms after navigation.
* **New: the programs figure.** The read says `programs: 5, sample_rows: 5`: all five published releases are Sample content (illustrative), and /coverage marks each of them Sample. The strip shows "5 programs" with no Sample label and no basis sentence, right beside "20 … Sample: 20" and "7 fee lines with an official citation". A prospect reads the five programs as real coverage. Review finding FR-1.

| Criterion | Round 2 | Fresh | Why |
|---|---|---|---|
| Accessibility and screen sizes | ½ | 1 | R2-1 fixed: label wraps inside its card at 640 and 768 (screenshots), axe clean at 5 widths |
| Visual quality | ½ | 1 | same |
| Trust and sources | 1 | ½ | FR-1: programs figure not marked Sample though every program's release is Sample |
| Speed | ½ | ½ | strip fills in 130-310 ms; LCP and CLS not measured under JOURNEY_STRICT |
| Others (task, next step, words, feedback, data, recovery) | 1 each | 1 each | numbers equal the read; error and loading states held (PN1) |
| **Total** | 8.5 | **9 / 10, pass** (no 0) | |

Fix that raises it most: FR-1 (Sample on the programs figure from the read's own count). Not tested: a real screen reader; an intended user's unaided walk (D17 and D20 stay with the founder).
