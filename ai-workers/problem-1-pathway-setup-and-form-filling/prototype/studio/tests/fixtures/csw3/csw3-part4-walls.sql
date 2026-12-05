-- CS-W3 part 4 (R1.3; Lead 26 on #5094, 5 Dec IST): more case-side walls for a SCRATCH COPY ONLY, added by
-- tests/check_csw3_firm_scope.ts after the spike's seven (csw3-spike-walls.sql), as each area moves off ALLOW. Never a
-- migration: CS-W4 makes them real. Same policy as the spike's: firm_id = the session's firm (csw3_spike_firm()).
--   queue and notes (case-queue, case-notes/service, case-notes/timeline, case-notes/person-timeline): case_client,
--   case_team_member, case_milestone, case_note.
--   deadline reminders (case-deadlines/reminders, case-deadlines/at-risk, features/case-at-risk, features/case-milestones):
--   case_at_risk (case_milestone and case_stage are walled already).
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['case_client', 'case_team_member', 'case_milestone', 'case_note', 'case_at_risk'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY csw3_part4 ON %I USING (firm_id = csw3_spike_firm()) WITH CHECK (firm_id = csw3_spike_firm())', t);
  END LOOP;
END $walls$;
