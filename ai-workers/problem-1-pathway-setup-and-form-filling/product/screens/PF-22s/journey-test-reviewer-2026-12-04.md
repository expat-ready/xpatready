# PF-22s part 4 — journey test, reviewer role (4 Dec 2026)
PR #4876, head `bf4ab7231c559dc4a5aae872f35694ffd2032124`. Row R1.95 (Custom fields and saved views), backlog PF-22s part 4 (Settings › Custom fields and the shared record panel).
Isolated copy `pf22srev` on :4486 (never :4400), AI_LIVE=off, PLATFORM_IDENTITY=local, web rebuilt from the head; US$0. Walked headless
with Playwright from a scratch script (people's clicks and keys only; the API and database read underneath), after the builder's own
check ran 32/32 on the same copy. Screenshots in the reviewer's scratchpad (not committed): Settings 1440/1024/400/200 %, both panels.

## Journeys (persona · goal · result)
1. **Owner · "add a field my firm tracks"**: My account › Custom fields → Add a field → label (80 characters of Russian, Chinese and French), type Email, Required, help text → preview shows it as staff will → Add field. **Held**: 1 field created after a double click on Add field; focus returns to "Add a field"; axe clean on the panel.
2. **Owner · "put the important field first" (keyboard only)**: focus "Move down: Referral partner", Enter; then "Move up", Enter. **Order changes (list and database), but focus drops to the page body after each press** (settings-page.tsx:87-88: the focused button is `disabled` while `busy`). A keyboard user must Tab back from the top of the page for every step. Major.
3. **Case Manager · "fill the prospect's fields"**: prospect page → Custom fields → Edit fields; all ten types draw the right control (select, textarea, date, checkboxes, yes / no list, text with tel/email/url keyboards). Typed "example.com", "416 555 0142", 15 Dec 2026, Yes, Alpha, 1000; left the required Email blank → Save. **Held**: "Saved. 1 required field is still empty."; the row says "Required, not filled in"; database: URL stored as https://example.com, `missing` = the Email field; focus back on Edit fields.
4. **Error**: "name@" in Email and "1,000" in Number → each said at the field on leaving ("Type an email like name@example.com.", "Type a number, for example 2500 or 2500.50."); Save → "2 fields need a change. Nothing was saved." and focus on the first wrong field. axe clean with errors shown. ("1,000" refused: Pre-existing, port's number reading.)
5. **Wrong role**: the Case Manager opens /platform/custom-fields by URL → "Only an Owner or Admin can manage the firm's custom fields.", no Add; no menu entry.
6. **Owner · archive an unused field from its panel**: archives at once with a toast, **no Undo** (concept BR-5 and the board: "archived at once, toast with Undo"; EXPERIENCE §2.8 [M] "undo where possible"); focus drops to the body. Major.
7. **Two tabs, same field** (Settings): tab 2 renames, tab 1 saves an older version → "Changed by someone else… Their version is shown now" with tab 2's label loaded. Held. Record-panel stale save: held in the builder's check (re-run here: "Now saved: 3,000.", second Save keeps both).
8. **Sizes**: 400, 1024 px and 200 % zoom (640 px CSS) — Settings, field panel, prospect page and Edit fields panel: no sideways scroll; panel 560 px, full width at 400 px.
9. **Across the boundary**: the lead page shows "Person fields" with the person's field and Edit fields (same component).
10. **Speed**: Settings first view 326 ms, LCP 240 ms; the record section appears ~480 ms after navigation (one GET per record kind, not per field).

## What held
Server warn change (`missing`, valid values saved, wrong values still 422); BR-1…BR-10 pass and fail as the builder's check proves; ten types; stale saves on both panels; long non-Latin labels wrap; one request per record kind.

## Findings
* **Major** — keyboard focus lost after Move up / Move down and after Archive (`settings-page.tsx:87-88`, `:66`). Journey 2, 6.
* **Major** — no Undo after archiving an unused field (`settings-page.tsx:66`). Journey 6.
* Minor — Move up / Move down are icon-only (↑ ↓) with no tooltip (EXPERIENCE §2.10).
* Minor — the record section draws nothing while loading, then appears above Activity (layout moves ~0.5 s after the page).
* Console: one "409 (Conflict)" resource line, from the intended stale save in journey 7 (the browser's network log, not an app error).

## Score (each 0, ½, 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1, 3: field added, values saved, database exact |
| Next step obvious | 1 | Empty state teaches Add; Edit fields beside each group; required mark on the row |
| Plain words | 1 | "Choose one", "Yes / no", "Used on 1 prospect", the save line as approved |
| Feedback and state | ½ | Save line, stale notice good; no Undo after archive, nothing drawn while the section loads |
| Correct data | 1 | Journey 3 data underneath; double click makes one field |
| Error recovery | 1 | Field errors on leave, summary + focus, typed text kept, stale merges |
| Accessibility and screen sizes | ½ | axe clean, 400/1024/200 % fine; keyboard reorder and archive lose focus |
| Speed | 1 | 326 ms, LCP 240 ms |
| Visual quality | 1 | Team tokens and components; Library list and 560 px side panel per EXPERIENCE §3 |
| Trust and sources | 1 | No AI step; Sample data only; counts are the server's |
| **Total** | **9 / 10** | Pass (8+, no 0). |

Fixes that raise the low criteria, most valuable first: keep focus on the moved field's button (aria-disabled while busy, refocus after the list reloads) and put focus on the heading or next row after an archive; add Undo to the archive toast (PATCH `archived:false`); a one-line placeholder while the section loads.

## Could not test
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); 375 px for the board's dropped-column layout beyond 400 px; JOURNEY_STRICT LCP/CLS via `acceptance/lib/browser.ts` (measured LCP by hand instead).
