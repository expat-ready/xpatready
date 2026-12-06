# CS-W4 (R1.3 Walls between firms): challenge before build, 5 Dec IST

Brief: Lead 26, 5 Dec 10:3x IST. This lane has not built anything yet. Evidence that the row is not ready:

1. **CS-W3 is not finished on main (ffc6e9ec8).** In `prototype/studio/tests/check_csw3_firm_scope.ts`, `ALLOW` still lists
   **33 case-side files** that query case tables and are not proven to run with the firm set. Only 33 are on PROVEN and
   3 on SETS_FIRM. The census test itself says "ALLOW only shrinks … 33 after parts 2 and 3". The files still on ALLOW include
   case-export/exporter, case-queue, case-deadlines/at-risk and reminders, case-notes/service and timeline,
   search/party-search, client-money/trust/service, client-money/reports/*, case-clients/live and prospect-won, documents/keep-period
   (a weekly job), case-access, case-reports and case-count.
2. **BACKLOG row CS-W4 says "waits on: CS-W2, CS-W3, PF-12".** CS-W3's own Done when ("a query with no firm set fails loudly
   (once CS-W4's policies are on)") assumes every case-side call already sets the firm.
3. **The walls have only ever been tried on 7 tables** (`tests/fixtures/csw3/csw3-spike-walls.sql`: runtime_case, case_stage,
   firm_case_counter, case_decision, case_party_index, filing, party). CS-W4 would turn on FORCE row-level security for
   **51 tables** (the case entries of FIRM_ID_ELSEWHERE in `tests/check_pf12_walls.ts`, plus runtime_case).
4. **What would break:** with FORCE row-level security on, any query from a file on ALLOW that runs without `app.firm_id` returns
   no rows on reads and is refused on writes. So export, the case queue, deadline reminders, notes, party search, trust money,
   money reports and the keep-period job would show empty data or fail for every firm. Each Works pack that reads them would go red
   in the merge queue.

Recommendation: finish CS-W3 first, as a new part 4 that moves the 33 ALLOW files to PROVEN or SETS_FIRM area by area (several
small PRs). Then CS-W4 lands in two PRs:
 (a) the gate suite `tests/check_csw4_walls.ts`, with the migration's table list and the cross-firm read and write probes as xr_app
     on two firms;
 (b) the migration (ENABLE + FORCE, one `firm_id = platform_session_firm()` policy per table, the `0_pf12_firm_first` gate,
     trigger functions owned by xr_wall_reader, rollback.sql), which removes the case entries from FIRM_ID_ELSEWHERE so that
     check_pf12_walls becomes the "missing policy fails the queue" gate.

The other option is to build CS-W4 now on the 7 spike-proven tables only. That still breaks the ALLOW files that read
runtime_case, so I do not recommend it.
