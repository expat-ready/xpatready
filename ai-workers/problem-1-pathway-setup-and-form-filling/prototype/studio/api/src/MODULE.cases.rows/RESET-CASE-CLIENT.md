Entry points: `ProspectWonPoll.hold(fn)` (case-clients/live.ts; RESET-CASE-CLIENT, Lead 3 on #7229): waits for a run already going, starts no run until fn ends (tick() does nothing while held), then the poll runs again; holds nest; the demo reset holds it while it deletes the case side and the workspace
Tests: tests/check_reset_case_client_hold.ts
