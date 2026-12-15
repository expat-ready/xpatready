# qa capability GJ14-RETEST, 15 Dec 2026, on origin/main 15b954ed2e

**Brief (Lead 3):** on main after #7074 (GJ14-FIX) and #7184 (PL-22b), retest QA-1210 and QA-1211 by their own checks, each twice on a fresh isolated copy; re-walk GJ14 end to end in a visible browser; score PL-22b (R1 UI row) from #7184. Close only rows proven twice.

**Where:** a cloud qa copy, `lane.sh setup`, merged origin/main **15b954ed2ed7a0473dd4b0d416f8eb9cfc81096d**. Isolated copies only (qa_gj14 :4476, qa_gj14b :4477, qa_gj14w :4478, qa_gj14w2 :4479, qa_fix :4475, qa_pl22b :4474), each started and stopped in one command. `PLATFORM_IDENTITY=local`, live AI off, US$0. The shared demo on :4400 was not touched (none runs in this cloud copy). No app code changed.

## Verdict

**Ready.** QA-1210 (Critical) and QA-1211 (Major) are **closed**, each proven twice. **GJ14 passes by screens**, so golden journeys go **12/15 → 13/15**. **PL-22b counts**: its Done-when is met, 7 of 7 clauses, so UI proven goes **25/28 → 26/28**. Bugs: **0 Blocker · 0 Critical · 0 Major · 0 Minor new.**

## QA-1210: status expiry refused 409 on every app-recorded decision → closed

* Its own check, `tests/qa/check_qa_gj14_renewal_screens.ts`: **26/26, twice** (qa_gj14, qa_gj14b), exit 0. The line "k2 (QA-new, API)" passes: **201** on the filing's only decision. That decision was recorded through the screen, with a microsecond stamp (`02:23:06.249285`, `02:26:00.391935`). The test-only "k2 cause" truncation did not run (it runs only after a 409). So 26 lines run, not 27. The tech lead's "27/27 twice without the test-only truncation" (#7051) counted that cause line, which only exists on a failure; every line that runs passes.
* By screens as well: the walk below records the status expiry through the new dialog with no 409, twice.
* The fix (#7074, `case-status-expiry.ts`) compares the two decision rows in SQL, so it no longer uses the millisecond Date that Prisma reads back.

## QA-1211: no screen to type the status expiry → closed

* The qa check's "k2 (by screens)" line now passes. But it passes on a **code scan** (`webCallsStatusExpiryRoute true`, `listOffersStatusExpiry false`), which is not a walk. So the closing proof is a new screens-only check, **`tests/qa/check_qa1211_gj14_expiry_by_screens.ts`: 29/29, twice**, exit 0. Run 1 was **headed** (xvfb, slowMo 200) on qa_gj14w; run 2 was headless on qa_gj14w2. What it walks:
  * Government steps shows "Approved for Client GJ14 Sample, decided 12 Dec 2026. Type the status end date from the decision letter to plan its reminders." with **Add status expiry…**, opened with the keyboard (focus, Enter).
  * Empty date → "Give the status end date from the letter." at the date. The field is marked invalid and has the focus. Nothing is written.
  * Yesterday's date → "This date has already passed. A status that has ended gives no reminders: check the date on the letter." at the date. Nothing is written.
  * The letter's date and reference, sent by **double click** → **one** status_expiry line on the decision. The offer disappears, and after a reload there is still one step and no offer.
  * After the reviewer's Minor on 351cdc6dbc, the past-date line was tightened: the words must sit in the date field's own note (`aria-describedby`) and the field must be marked invalid. It then passed **29/29 twice more** (run 3 headed on qa_gj14w3 :4478, run 4 headless on qa_gj14w4 :4479), exit 0.
* #7074's own `check_gj14fix_status_expiry_browser.ts`: 23/23 on qa_fix (supporting evidence, not the closing proof).

## GJ14 re-walk (end to end, visible browser)

**Pass:** k1 to k7, by screens, as the Sample firm's Owner. Details are in `qa/golden-journeys-2026-12-15.md`. What a person sees:
* The decision is shown as "Approved · decided 12 Dec 2026".
* The new dialog gives its refusals in red under the date.
* The step reads "Status expiry (from the decision letter) · Letter of 12 Dec 2026 · Due Wed 19 Jan 2028 · in 400 days", with four reminders planned. The Overview's Deadline card shows the same date.
* New case from this case → "Re-application of" → the new case's page. The two cases link each other.
* axe finds 0 violations on 3 pages, no page scrolls sideways at 400, 1024 or 1440 px, and there are no page errors.

The walk ends at the next capability's first step: the new case opens as a working case.

## PL-22b (R1.80, M3-UI)

#7184 filed no `qa/built/PL-22b.md`, so I scored the row on its BACKLOG Done-when. It **counts**; each clause is listed in `qa/ui-proven-2026-12-15-pl22b.md`:
* `check_pl22b_components.ts` 20/20 twice; the fail case and the mutation lines are in it.
* `count-hex` 72 ≤ 72 (baseline 76 → 72); `type-scale` exit 0.
* PL-10 tokens 76/76; W1 level tokens 31/31.
* axe colour contrast 0 on /cases/<id> and /content at 1440, 1024 and 375 px. This uses qa's new `check_qa_pl22b_contrast.ts`, 7/7 and 6/6.
* walks green on dff03896ea (run 49483569811) and on 15b954ed2e (run 49485344179).

## Underneath

* The suites ran on GitHub for this exact commit: the walks workflow on 15b954ed2e is green, run 49485344179. I did not rerun the whole `run-suites.sh` here; this round is one capability.
* Data was checked directly in the database: one status_expiry line, its due date, the decision it belongs to, and an audit line. The re-application link was checked the same way.
* I did not run coverage (c8) or the graph: the round touches one capability and adds no new API.

## What I could not test

* The shared demo on :4400, read only: no demo runs in this cloud copy.
* The two GJ14 checks were not run on the earlier main to see them fail. From reading the code, the screens-only check fails there because no "Add status expiry…" offer exists before #7074.

## Questions for the Lead

1. #7184 filed no `qa/built/PL-22b.md`, so I scored PL-22b on its Done-when, as PL-4 was scored. If the 28 count needs a journey-test /10 for a row with no screen of its own, say so and I will add one.

## Suggestions

* Change the qa check's "k2 (by screens)" line so it opens the "Add status expiry…" dialog instead of scanning code. *Later · Scaffolding.* The new check covers this today.
