# Journey test (reviewer) — PF-10s Programs step, AG18-CLOSEDa, 11 Dec

Commit `7e90c4beef1b6e3b5def05a69a5e353bd57c32d2`. Isolated copy :4761 with `IMPORT_CHECK_TARGET=1`, Visitor visa (Sample)
released by `tests/runtime/setup_visitor_visa.ts`; stopped in the same command. Playwright (headless, project launch
options); the scripted replay is the builder's `check_ag18_closeda_browser.ts` (24/24, rerun) plus my scratch script.

## Journeys (Owner = user-R unless named)
1. **Main path** — the Owner imports old matters from "Old CRM": File (target "Sample matters (check)") → Columns → Next:
   programs → confirm groups, "Not a case", Map all selected, Not this group, Add a service → Preview → Import. Held
   (builder's check, keyboard only).
2. **Alternate: saved map** — the next file from the same source opens with "Programs from your last import from …",
   groups confirmed as saved, the split kept. Held.
3. **Empty: program column unmapped** — note "No column is mapped to the program …"; Preview straight from Columns; count
   "1 row: No program or service …". Held; the step list still shows "3. Programs" (review N2).
4. **Error: long program name (290 characters)** — the group lists (name cut, full on hover); Preview → 422 "One field
   needs a change: programs.groups.0.names.0: This is too long …". No way on except unmapping the column. **Failed**
   (review I1).
5. **Recovery: Back and stale** — Preview → Back to programs keeps the ticks; uncheck one → Back to columns → Back to the
   last preview: Import disabled, "The programs changed. Preview again before importing." Held.
6. **Recovery: reload on Preview** — unsaved edit dropped, Import enabled for the map the server previewed. Held (right).
7. **Wrong role** — without `agent/prospect:edit` no "Add a service" (builder's check, 403 on the route, DW5). The case
   officer (user-O) holds `agent/prospect:edit` and may add a service (201): per MS-D18(8), as the concept says.
8. **Many names** — 60 distinct names: 50 on page 1, Next shown. Held.
9. **Screen sizes** — 1440 and 1024: no sideways scroll, axe-core 0 serious/critical (builder's check). 400 px: page
   fits (400/400); Import as and Confirm are inside the table's sideways scroll (review N1).
10. **Boundary** — Import writes the client; the matter is a check-only audit line until AG18-CASE (scaffolding named).

## Data underneath
DW2/DW3/DW4/DW6 read the rows and audit: unconfirmed rows get program null, confirmed rows the combination key or the
service id, one audit line per mapped row, none for skipped rows; the map is in the batch, its hash and the saved mapping.

## Break it
Two "Add a service" of one name at once → 201 + 422. A bidi control character in a service name → 422. Another firm's
service id → 404 (same words as a program not in the pack). The same map in another order → same code. Long name → I1.
No page error; one console error, the 422 of journey 4.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Main path completes; a file with a program name over 200 characters cannot be previewed (J4) |
| Next step obvious | 1 | One primary button per step; "Back to programs" on Preview |
| Plain words | ½ | Clear copy throughout, but J4 shows "programs.groups.0.names.0" |
| Feedback and state | 1 | Footer count, stale reason, saved-map banner, BUILD-13 count |
| Correct data | 1 | DW2–DW9; nothing written on a suggestion |
| Error recovery | ½ | Back, stale, reload all recover; J4 is a dead end |
| Accessibility and screen sizes | 1 | Keyboard only; axe 0 at 1024/1440; 400 px usable via scroll region (N1) |
| Speed | 1 | Preview answered in about 70 ms |
| Visual quality | 1 | Same wizard and table pattern as Columns; Exact/Near chips |
| Trust and sources | 1 | Suggestions marked Exact/Near with reasons; Sample data labelled; no AI |

**8.5 / 10, no 0: pass.** To raise it: fix I1 (task, words and recovery each to 1).

Not tested: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder).
