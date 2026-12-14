# Golden-journey scorecard, 13 Dec 2026 (3): GJ11 only (previous `golden-journeys-2026-12-13b.md`)

**qa milestone GJ11, a re-score of one journey after its fix.** Cloud qa copy, main **f573c2568c0fab7224fc239c5ae17c427b4c06c6** (read 13 Dec ~08:0x UTC; it holds #6632 QA1076-DOOR, merged 463be730e at 06:45 UTC, and #6564 IJ-3). Live AI off, US$0. Nothing in the app or its tests was changed. Every run used its own isolated copy (never :4400), headless, because a cloud copy has no display. The method is the same as 13 Dec (2)'s: `run-gj.mjs GJ11` for the pack, which records a screenshot of every step. The other 14 journeys were not re-run, and their verdicts stay as `golden-journeys-2026-12-13b.md` gives them.

**Verdict: GJ11 is a pass on f573c2568 (was "fail on one copy").** The A627 count moves from 5/15 to **6/15** (GJ1, GJ4, GJ5, GJ6, GJ11, GJ15).

## GJ11 · A form to an IRCC-ready PDF

| # | Journey | Result | Evidence on f573c2568 (run · PASS/FAIL · exit) | What the journey still needs · bug | Pack |
|---|---|---|---|---|---|
| GJ11 | **A form to an IRCC-ready PDF** | **pass** | **Run 1:** `run-gj.mjs GJ11` (copy gj11 :4911, demo-golden.sh reset exit 0): **5/5 steps, 83 PASS 0 FAIL, exit 0, 560 s.** C7.1-application-type 12/0 · C7.2 11/0 · C7.6 27/0 · **C8.3 25/0** (C8.3-14 `clientRead: 403`; it was 409) · C7.10-screen 8/0. **Run 2 (flakiness):** the same, 5/5 steps, 83 PASS 0 FAIL, exit 0, 565 s. **The other order** (copy qa_gj11rev :4472, one golden reset, C8.3 then C7.6, the order that failed on 11 Dec): C8.3 25/25 exit 0, then C7.6 27/27 exit 0. **The fix's own check:** check_qa1076_client_two_firms 16/16 exit 0 (copy qa_gj11c :4471). | none. **QA-1076 is closed.** | `gj-packs.json` GJ11, now passing (passedOn f573c2568) |

**By screens (C7.10-screen, as the case officer, at 1440 px):** the Forms tab's Ready to file panel shows "Not ready 33%, 3 of 9 done". "How this is worked out" lists each line as Done, Not done or Passed with a reason. Pressing Ready to file below 100 is refused, and the toast says "Passed with your reason: who and when are recorded." Once nothing is left open, the panel reads "Ready 100%, 9 of 9 done", "Approved", and "Prepared by · Reviewed by: … (licence R000000)". The press gives "Visitor visa: Sample Client W: Ready to file", and the next step, "Record the submission below once IRCC acknowledges it", is shown. That is the next capability's first step (C8.2), so gate A's end point is met. No page error was raised during the walk (s8).

**Screenshots:** run-gj.mjs takes one shot per step (8 for C7.10-screen, 25 for C8.3), as `steps/NNN-pass-<check>.png` in `studio/var/gj/GJ11-r1/` and `GJ11-r2/` on the qa copy, with each run's step board and requests.jsonl. The decision points are s5 (under 100, refused), s7 (Ready to file) and C8.3's 018 (C8.3-14, the client read refused). These are not committed: `.gitignore` keeps `product/qa/**/*.png` out of git. What the screens show is described above.

**CI on f573c2568 (read 08:3x UTC):** item-proof [49084494417](https://github.com/expat-ready/xpatready/actions/runs/49084494417) success · walks [49084494423](https://github.com/expat-ready/xpatready/actions/runs/49084494423) success · deploy, demo-update and CodeQL success · main-smoke [49084494476](https://github.com/expat-ready/xpatready/actions/runs/49084494476) **queued, not run**. That is also true on 463be730e (main-smoke 49078294985, queued). queue-only-merge failed on both commits, as on the earlier merges.

## Capability rows

No row moves. C7.6, C8.3 and R1.82 were already Works, and GJ11's pack is green here on their data. GJ11 has no row of its own in `CAPABILITIES.md`, so that file is unchanged.

## Not tested, and why

* **Headed walk:** a cloud lane has no display. The person's walk is the recorded screen pack (C7.10-screen), run headless.
* **400 / 1024 px:** C7.10-screen runs at its own width (1440 px). The pack has no width variants, and none was added: qa never edits a pack's steps in a re-score.
* **Shared demo (:4400):** it is not served in this cloud copy.

## Questions for the tech lead

1. main-smoke has stayed queued since the two merges (49078294985 on 463be730e, 49084494476 on f573c2568). Is a runner stuck? GJ11's verdict here rests on the local runs and on item-proof and walks being green, not on main-smoke.
