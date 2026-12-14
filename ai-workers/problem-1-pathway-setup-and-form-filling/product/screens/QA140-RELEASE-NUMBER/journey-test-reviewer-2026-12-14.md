# Journey test: QA140-RELEASE-NUMBER, reviewer, 14 Dec 2026

Head `52eb40ccf1218979797359047901f615241b06b6`. Isolated copy `qa140r` on :4487 (never :4400), live AI off, US$0.
Copy state: the Visitor visa's release is pack **Release 3**, internal counter **2** (QA-140 reproduced without set-up).

## Journeys (case officer, "which release is this case on, and which did the check use?")
1. Main: open a new Visitor visa case, open Details, read the release pill; open the case check tab, run the check,
   read the tab line and the run line. Expected "Release 3" everywhere, never "release 2". **Held** (1440, 375 by the
   builder's test; 400, 1024, 1440 by my walk).
2. Keyboard only at 1024: Tab to "Run case check", Enter, the run line appears. **Held**: "… · Release 3".
3. Reload / second visit (1440, one run on file): tab line and run line still "Release 3". **Held**.
4. Read underneath: API `GET /runtime/cases/:id` label "Release 3", run POST/list/one `release_label` "Release 3",
   stored `packVersion` still 2 (record unchanged). **Held** (test 24/24).
5. Step across the boundary, lead won into a case ("From the lead (Release N, date)"). **Not walked**: no lead on the
   copy, and no test sets one up on a pack whose number differs (review finding 1).

## Break it
* Wrong number by data: the copy's pack 3 vs internal 2, and no "release 2" anywhere in either page's main text. Held.
* Earlier pin: code path checked (`fresh` reads the run's own pin); not walked (needs a release move). Minor gap, no finding.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Release read on header, tab, run |
| Next step obvious | 1 | "Run case check" / "Run again" primary button |
| Plain words | 1 | "Release 3", the Studio's own words |
| Feedback and state | 1 | Toast "Case check run", run line appears |
| Correct data | ½ | Right on header/tab/runs; From the lead unproven (finding 1) |
| Error recovery | 1 | Untouched by the diff; reload keeps the same words |
| Accessibility and screen sizes | 1 | axe 0 at 375/400/1024/1440, no sideways scroll, keyboard run |
| Speed | 1 | Tab and run line under the test's waits, no visible delay |
| Visual quality | 1 | Screenshot 1024: line reads cleanly, no wrap issues |
| Trust and sources | ½ | Stand-in marked; one console 403 on `/api/demo/status` (demo chrome, not this diff) |
**9/10, pass (8+, no 0).** Raise "Correct data": the From-the-lead test of review finding 1.

## Could not test
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); From the lead in a browser.
