Title: records: CL-D — cluster D (primary button height) is already fixed on main by #7485; QA-1111 and QA-1122 handed to QA-RETEST-1218

## What and why
Brief CL-D (cluster D: the primary button is under 44 px at phone width; rows QA-1111 and QA-1122). The duplicate check and a measurement on a fresh isolated copy of main show that both rows were already fixed by https://github.com/expat-ready/xpatready/pull/7485, merged 17 Dec. The merge commit is `ba41766aab`. The fix is `max-sm:min-h-11` on the shared Button's filled variant in `web/src/components/ui/controls.tsx`. At 390 px every named filled button measures 44 px. At 1440 px they keep their sizes of 32–36 px.

Per Lead 19's ruling (18 Dec 16:1x IST), no builder PR is opened for rows that are fixed on main. This PR only adds the records note `product/qa/reports/2026-12-18-cluster-d-already-fixed.md`. The note hands both rows to the qa retest lane QA-RETEST-1218, naming the fixing main commit for each row, so that lane can close them. It changes no app code and does not edit `qa/BUGS.md`.

Since no row is fixed here, the body lists no "Fixes QA-…" line: the rows close through QA-RETEST-1218.

## Evidence
* `check_minor_batch_h_browser.cjs` 35/35 on an isolated copy of main `cb4c510b` (QA-1111 lines at 375 px plus the 1440 px fail side).
* 390 / 1440 px probe of every filled button on six screens: 44 at 390 px everywhere; 32 or 36 at 1440 px. The table is in the note.
* Not measured directly: the sign page's buttons and "Invite people". They are the same shared Button, and the note asks the retest lane to measure them.
* Live AI off, US$0, never :4400.
