Entry points: behind PF-4's guard, `POST cases/:id/milestones/status-expiry` (`features/case-status-expiry.ts`, key `agent/case:edit`: the status expiry typed from an approved decision's letter becomes one government step, key `status_expiry`, never computed, P-170); its reminders 30, 15, 7 and 2 days before (Sample, SA-1B-233 rule 4) on CS-DL3's job `case_deadlines.milestone_reminder` (`case-deadlines/milestones.ts` `milestoneRemindersOf` by key).
Tables: caseMilestone (CS-DL3's; no new table, no migration).
Tests: tests/check_sa1b_keydates.ts
