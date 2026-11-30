# Journey test: PF-10b part 2, report, notification and undo (reviewer, 2026-11-30)

Head `3e8c06024819a3b9bc884cd27bf6603aaf1c1616`. Copy: `isolated.sh rv35 4436` (runtime lane port, its own database; never :4400). I ran j_35 there headless and got **21/21**. The copy and its database were removed afterwards.
Screenshots are git-ignored: `product/screens/J-35/screenshots/j35-w9-undo-confirm-1440.png` and `j35-w9-undone-1440.png`. Code-level journeys were traced in `engine.ts` and `person.ts`.

## Journeys
| # | Persona and goal | Result |
|---|---|---|
| J1 main | Owner: "save what happened to each row" | Held: the CSV has a header, one line per row with its reasons in words, and formula cells neutralised. |
| J2 main | Owner: "take back a wrong import" | Held: confirmation, "Undoing…", then "Undone: 1 removed, 1 put back as before, 1 kept". The edited person was listed and untouched. |
| J3 recovery | Undo again, or two clicks | Held: 409 ALREADY_UNDONE. Two jobs at once leave one outcome per record (unique key and lock). |
| J4 wrong role | Case Officer or another firm | Held: 403 and 404 (DW7, DW9). Undo is hidden without the key. |
| J5 error | Undo after 14 days, of a failed import, or with a later import on top | Held: each refused in words (DW9). |
| J6 alternate | Owner undoes, fixes the consent column and imports again | **Fails (I2):** the merged person reads "withdrawn", so the new consent is never written. |
| J7 alternate | A colleague edits a person while a long import is still running, then the import is undone | **Fails (I1):** the edit is not seen as work since, and restore empties the colleague's field. |
| J8 scale | 200-row import with kept rows past row 50 | **Fails (I3):** the kept list is empty while the notice counts them. |
| J9 handoff | The person who undid opens the bell | Held: an "import-finished" notification, labelled "…: undone", opens the import. |

## Data underneath
Ana was removed and her batch consent withdrawn. Kim's phone is empty again with the name kept. Ben is untouched. There is one audit line per step with counts only, and one notification per finish.

## Break pass
Two undo jobs: safe. Store down mid-undo: resumes, each record once (DW9). An unknown query key on the report: 422. A formula or `@` cell: quoted.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2 |
| Next step obvious | 1 | "You can undo this import until…" and the Undo button sit beside the result |
| Plain words | 1 | Dialog, notices and reasons are in words |
| Feedback and state | ½ | "Undoing…" polls; the run table still says Created for removed rows (N2) |
| Correct data | 0 | I1 and I2 leave wrong data after an undo |
| Error recovery | ½ | Refusals are clear; J6 re-import silently drops consent |
| Accessibility and screen sizes | 1 | axe clean at 375, 1024 and 1440; no sideways scroll |
| Speed | 1 | Undo of 5 rows finished within the 2 s poll |
| Visual quality | 1 | Team look; dialog and notices consistent |
| Trust and sources | ½ | The kept list can be incomplete (I3) |

**7/10 with one 0: fail.** Most valuable fixes: I1 (store what each row left), I2 (an undo voids, never withdraws), I3 (page the kept list).
Not tested: a real screen reader, an intended user's walk, a live second worker process.
