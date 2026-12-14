# Journey test (reviewer): MINOR-BATCH-F2 @ 37528f1ddd, 13 Dec 2026

Scope: this batch has one change people can see, QA-138 (Draft with AI on a form while AI is switched off on the copy). The other rows change the server, the engine or checks. For those, the evidence is in the review (`claude-epic-allen-uee6v5.review.md`). The isolated copy was `rvj` on :4459 (a forms-lane port), Sample demo data, AI off, US$0.

## Journeys
1. **Main path.** Person: an author. Goal, in their words: "draft IMM 5257's field map without spending money while AI is off". Steps: Visitor visa › Forms › Draft with AI. Expected: Live is greyed and says why, Saved is chosen, and the button reads "Use Saved (US$0)".
2. **Error path.** A live draft sent straight to the server is refused. The builder's `check_forms_qa138_live_off_browser.cjs` covers this; I re-ran it: 7/0.
3. **Recovery.** Escape closes the dialog and nothing has started (the job count is unchanged).
4. **Data underneath.** Opening the dialog creates no `drafting_job` row, and `/ai/plan` writes nothing (`ai.ts:89-197`, read).

## What happened (Playwright headless, 1440, 1024 and 400 px)
* At every width: the reason line showed 114 to 166 ms after the click. Live was disabled and not checked, Saved was checked, and the button read "Use Saved (US$0)" and could be pressed.
* Words: "Live: AI is switched off on this copy, so no paid AI call can start here." Plain, with no price offered.
* axe (WCAG 2.0/2.1/2.2 A and AA) on the dialog: 0 violations at all three widths. No sideways scroll. No console or page errors.
* Keyboard: Tab reaches the Saved run's select, and Escape closes the dialog.
* Screenshot at 400 px checked by eye: the layout is clean, and the Saved run is labelled with its date and cost.

## Break it (short pass)
* Opened at three widths in a row on the same data: no duplicate job, and the result is the same each time.
* Not tried: two tabs at once, a hostile file, a wrong role by URL. The dialog starts nothing, and the server door is covered by the builder's check.

## Findings
* None in the dialog.
* Correct data gets ½ because of review finding 2: the QA-203 fix (naming a box that has no printed caption) stores made-up captions when a new edition is accepted, found in code (`impact.ts:238,240`). I did not walk the New edition review page in a browser.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Saved is chosen and can be started |
| Next step obvious | 1 | Saved is preselected, and the button says what happens and its cost |
| Plain words | 1 | The reason line, quoted above |
| Feedback and state | 1 | Live is greyed with its reason, under 200 ms |
| Correct data | ½ | No job on open; review finding 2 (stored made-up captions) |
| Error recovery | ½ | Escape and the server refusal are checked; a plan-request failure leaves Live choosable, and the server still refuses it |
| Accessibility and screen sizes | 1 | axe 0, three widths, keyboard |
| Speed | 1 | 114 to 166 ms to the reason |
| Visual quality | 1 | 400 px screenshot |
| Trust and sources | 1 | The Saved run is labelled with its date and cost; AI is marked |

**8.5 / 10. Pass (8 or more, and no 0).** To raise it: fix review finding 2 (correct data). Also say on the Live line when the plan could not be read (error recovery).

Not tested: a real screen reader, an intended user's unaided walk (D17/D20 stay with the founder), a headed browser (headless only in this session).
