# Journey test, fresh reviewer: the Programs step (AG18-CLOSEDa) — PR #6425 at c6f3ff79

Reviewer role, 11 Dec. I walked the copies from a Playwright script at the person's level (clicks, typing, reading the
page), plus the builder's keyboard-only browser check. Copies:
* `ag18r4` on :4771: the builder's check, 26/26 passed.
* `ag18r4w` on :4772: my walk. It was started with `IMPORT_CHECK_TARGET=1 PLATFORM_IDENTITY=local`, with the Visitor
  visa (Sample) released, and stopped in the same command.

The screenshots are in the session scratchpad and are not committed.

## Journeys (persona: the Owner of a small firm, user-R, unless named)
1. **Main path, mouse, 1440 px.** File: "Sample matters (check)", source "Walk CRM", a 6-row file. Then Columns, "Next:
   programs", and the Programs step.
   * The step loaded in 0.83 s with 3 groups. "Visitor visa" and "VISITOR VISA." form one group with the Exact chip.
     "Fed Skilled Worker" and "FSW" form one group with no chip. "Нотариус" is alone. The footer read "3 programs not
     confirmed: their 5 rows …".
   * I confirmed Visitor visa, set Fed Skilled Worker to "Not a case" and confirmed it, and left Нотариус alone. The
     footer then read "1 program not confirmed: its 1 row …".
   * Preview took 1.3 s, with "4. Preview" current. Its count line read "4 rows: No program or service: not imported
     as a case (their clients are still imported)". Axe found 0 serious or critical problems.
   * I double-clicked Import. The result read Done: 6 created. Underneath:
     * the batch is COMPLETED and has 6 RUN rows (each written once);
     * there are 6 people;
     * there are 2 check-only matter lines, both `PROGRAM:vv.single`.
   **Held.**
2. **Recovery: reload on Programs.** The page comes back on Columns with "2. Columns" current. The unconfirmed choices
   are dropped without a word. Known since round 1 (break report, Minor 8) and listed as a follow-up. "Next: programs"
   reloads the groups.
3. **The same source again, at 400 px.** The banner "Programs from your last import from …" is shown, Visitor visa
   comes back confirmed, and the page does not scroll sideways (0 px). **Held.**
4. **Wrong role by URL.** The Case officer (user-O) and the second representative (user-T) get **403** on
   `GET /imports/:id/programs`. Both may add a service (201), because both hold `agent/prospect:edit` (BR-6, MS-D18(8)).
   **Held.**
5. **Error: a program retired while the import runs.** A 1,500-row file, every row mapped to the Visitor visa. I
   pressed Import (201), then retired the program 1.5 s in.
   * The retire waited 8 ms for the row in progress.
   * Rows 1-52 were created, with 52 matter lines. Rows 53-1500 read "was retired or switched off after the import
     started, so this row was not imported".
   * The batch is PARTIAL, and the job took 7.2 s.
   **Held.** This is the head's change, run live.
6. **A target with a program field but no program column**, and **People**: the builder's check covers both (3 steps,
   Preview current; People unchanged). **Held.**
7. **Across the screen boundary.** The result's rows say which clients came in without a case. The case target itself
   is AG18-CASE.

## Break-it (15 minutes)
* The live retirement race above.
* A double click on Import.
* A non-Latin name (Нотариус).
* A name with trailing punctuation ("VISITOR VISA.").
* Wrong role by URL.
* A reload mid-step.

There was no console or page error in any run.

Finding: when a mapped program goes away between loading the step and Preview, the answer is the 404 "No such program
or service in your firm." without naming the group. This is review N5 (Nit), from code reading: `engine.ts:135-136`.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 and J5 complete; the data underneath is as expected |
| Next step obvious | 1 | One primary button per step; "Next: programs", "Back to programs" |
| Plain words | 1 | The BUILD-13 line, the footer and the chip tooltips are in plain words; no internal paths on the main path |
| Feedback and state | 1 | Footer count, the stale reason, the saved-map banner, the count line on Preview |
| Correct data | 1 | 6 people, 2 matter lines, one run per row; the race writes nothing after the retirement |
| Error recovery | ½ | Reload on Programs drops the choices without a word (known follow-up); N5 |
| Accessibility and screen sizes | 1 | Keyboard-only check 26/26; axe 0 at 1024 and 1440; 400 px with no sideways scroll |
| Speed | 1 | Step 0.83 s; job about 5 ms a row (was about 390 ms in round 3) |
| Visual quality | 1 | The wizard's own table pattern; aligned columns; chips (screenshot j1-programs) |
| Trust and sources | 1 | Exact and Near marked with reasons; Sample labelled; no AI |

**9.5 / 10, no criterion at 0: pass.** To raise error recovery: keep the step's choices across a reload, or say they
were dropped (follow-up), and name the group in the 404 (N5).

Not tested: a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); a configuration
with about 100 real programs.
