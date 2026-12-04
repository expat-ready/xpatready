# QA bugs closed 4 Dec (qa capability R1.95, main 0d0e87c12)

QA-839 closed: PF-22s part 4 (#4876, Settings › Custom fields and the record panel) and part 5 (#4880, the Views menu) merged; j_95 24/24 twice on fresh isolated copies on main 0d0e87c12 (was 13/23).
Report: `qa/reports/2026-12-04-capability-R1.95.md`.

| QA-839 | Gap · Major (qa after-merge H, 3 Dec; number self-assigned) | R1.95 (custom fields and saved views; PF-22s parts 4-5) | main 14b3d5ec1, isolated copy :4473 | **An Admin cannot add a custom field or save a view by screens.** Steps: j_95 on a fresh isolated copy. Expected: Settings › Custom fields, the record panel, the Views menu (W1-W7). Actual: 13/23 twice; all 10 FAILs are PF-22s screen steps; every part 1-3 step underneath PASS. Missing part: PF-22s parts 4-5 (concept PR #3862 only, no build PR). Evidence: `qa/reports/2026-12-03-after-merge-qaH.md`. Owning lane: screens. |
