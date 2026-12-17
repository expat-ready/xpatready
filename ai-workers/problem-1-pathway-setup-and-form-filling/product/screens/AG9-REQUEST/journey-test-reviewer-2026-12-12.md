# Journey test, reviewer: AG9-REQUEST at 123cdcd4cd4687c8c04120a9ed0b9758974e37fd (12 Dec 2026)

Isolated copy rev_ag9 on :4451 (never :4400), Sample Visitor visa cases, headless Chromium (no visible pane in this sandbox).

## Journeys (persona: case officer)
1. Main: ask Client A for one document by a date. ⋯ → Request… → date → Request. Expected: Requested, "Due <date>", one event.
   Held, by keyboard (builder's B1, rerun): 14-day default prefilled; Enter in the date field sends; focus returns to ⋯.
2. Alternate: Request all missing for a person. Held (B2): every missing line Requested with one date; the panel says
   "Requested 3 documents, due …" and "Not emailed to Sample Client A: … no working link".
3. Alternate: Add other document. Walked by keyboard at 1024 px: focus lands in the name field; typed HTML and Arabic text; Enter →
   the line "Letter from the bank <b>x</b> — صورة" shows as text (escaped), Requested, Due 26 Dec 2026, "Asked by the case officer";
   focus returns to "Add other document…".
4. Error: past date → the server's words in the dialog, nothing changed (B1 fail). Not a real date (2027-02-30) → 400.
5. Wrong role: another firm's staff → 404 on all three routes; a client → 403 (RQ4).
6. Recovery and double action: two Request all missing at once → one 200, one 409 "Nothing was requested". **Two clicks one after the
   other → both succeed and re-ask the same 4 lines with the same date (9 events in all)**: duplicate emails for a linked person
   (review I-1).
7. Boundary to the client: the partner's email lists exactly what was asked with the date (RQ1, RQ2); the Other line is on the
   partner's link list (`forLink` reads `p.lines`) and takes an upload (probe: 201 → Received).
8. Whole case: no screen control; reached only through the API (review I-2).

## Data underneath
Each line asked: state, `due_on`, version +1, one `document.requested` {caseId, lineId, subjectId, dueOn, requestedAt}, one audit
line with the due date. Received lines unchanged. Rejected lines keep their reason in Request all missing.

## Score (each 0, ½, 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–3 complete |
| Next step obvious | ½ | "Request all missing (4)" stays the same after all are Requested; no whole-case action |
| Plain words | 1 | Dialog and status words clear; one wording nit (N-2) |
| Feedback and state | 1 | Due line, role=status text, "Not emailed" explained |
| Correct data | ½ | A repeat Request all missing writes duplicate events and emails (I-1) |
| Error recovery | 1 | Past date in words inside the dialog; 409 reloads |
| Accessibility and screen sizes | 1 | axe A/AA clean at 375/1024/1440; keyboard walk; focus return |
| Speed | 1 | Panel ready about 1.1 s at 1024 |
| Visual quality | 1 | Screenshot at 1024: aligned, team tokens |
| Trust and sources | 1 | Email subject marked Sample; Other line says who asked for it |
| **Total** | **9/10** | **Pass** (8 or more, no 0) |

Fixes that would raise the low criteria: make a repeat Request all missing a no-op for lines already asked with that date, and
count only those lines in the button (I-1). Add the whole-case control (I-2).

Could not test: a real screen reader; a visible-browser walk by an intended user (D17, D20 stay with the founder); JOURNEY_STRICT
timings (the only console error was Chromium's own update host refused by the sandbox proxy, not the app).
