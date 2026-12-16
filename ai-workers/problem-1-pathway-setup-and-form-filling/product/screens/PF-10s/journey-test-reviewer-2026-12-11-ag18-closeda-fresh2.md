# Journey test, fresh reviewer (push after Approve): the Programs step (AG18-CLOSEDa) — PR #6425 at 73881a11

Reviewer role, 11 Dec. This covers the push after the earlier fresh reviewer's Approve, `7cc0255c..73881a11`. The
journeys are the ones that push touches: the "New in this file." mark and the banner on the Programs step. I walked
them at the person's level from a Playwright script (clicks, choosing options, reading the page), and ran the builder's
keyboard-only browser check. Copies:
* `ag18r5` on :4781: the builder's check, 26/26 passed, no page error.
* `ag18r5w` on :4782: my walk. It was started with `IMPORT_CHECK_TARGET=1 PLATFORM_IDENTITY=local`, with the Visitor
  visa (Sample) released, and stopped in the same command.

The script is in the session scratchpad and is not committed.

## Journeys (persona: the Owner of a small firm, user-R)
1. **First import from a source, no saved map (1440 px).** The file has "Visitor visa" and "Notary". Groups:
   `Visitor visa`, `Notary`. No banner, and no "New in this file." mark. I confirmed Visitor visa, set Notary to "Not a
   case" and confirmed it, then went to Preview, "Back to programs", Preview again, and Import. The marks were the same
   after the round trip, and the import finished (Done). **Held.**
2. **The same source again, one known name and one new name.** The file has "Visitor visa" and "Brand new". The banner
   "Programs from your last import from …" is shown. `Visitor visa` has no mark; `Brand new` reads "New in this file.".
   **Held.**
3. **Recovery: Preview, then "Back to programs".** The marks stay, but the banner is gone. This was already so before
   the push (review P1, Pre-existing). Reloading the page returns to the Preview step.
4. **The same source again, none of the saved names in the file (the Copilot case).** The file has "Totally other" and
   "Another one". The banner is shown and both groups read "New in this file.". Before the push, neither group was
   marked. **Held: this is the fix.**
5. **A target with no program field (People), at the API.** `GET /programs` answers `programs: []`, `services: []`
   (program map check, case at `:312`). No screen calls it for People: the People import has no Programs step, as the
   browser check's last case shows.

Not walked again: the main path's keyboard run, axe at 1024 and 1440, 400 px, and the live race. The earlier fresh
report covers them, and this push touches none of them. The browser check re-ran the keyboard path and axe (26/26).

## Data underneath
* After journey 1, the import finished. The builder's check asserts the person and matter-line counts for its own
  file (BR-5, both cases passed).
* The fail cases fail on 7cc0255c: 41/43 when the new check file is run against the old code.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1, 2 and 4 end as expected |
| Next step obvious | 1 | Unchanged step flow; "Back to programs" and Preview work |
| Plain words | 1 | "New in this file." and the banner's sentence |
| Feedback and state | ½ | Journey 3: the banner goes on "Back to programs" while the marks stay (P1, Pre-existing) |
| Correct data | 1 | The flag matches the saved map in every state walked; 43/43 |
| Error recovery | 1 | The round trip keeps the choices |
| Accessibility and screen sizes | 1 | Browser check: keyboard only, axe 0 serious or critical at 1440 and 1024 |
| Speed | 1 | Each step loaded inside the script's waits; no new query (fix 1 removes a read) |
| Visual quality | 1 | Marks in the warning tone, as before |
| Trust and sources | 1 | The banner names the source of the saved map |

**9.5 / 10. Pass** (8 or more, no 0).

## Could not test
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); LCP and CLS under
`JOURNEY_STRICT=1` (not re-run for this one-line UI change).
