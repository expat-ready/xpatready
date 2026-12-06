-- CS-W3 part 4, clients and access (R1.3; Lead 33, 6 Dec IST): two more case-side walls for a SCRATCH COPY ONLY, added by
-- tests/check_csw3_firm_scope.ts (section clientsAndAccess) after csw3-spike-walls.sql and csw3-part4-walls.sql. Never a
-- migration: CS-W4 makes them real. Same policy as the spike's: firm_id = the session's firm (csw3_spike_firm()).
--   access (case-access, case-tasks-host, case-reports): case_task (the officer's after-filing items) and review_finding
--   (the open review findings figure); runtime_case, case_stage, case_client and case_team_member are walled already.
--   clients (case-clients/live, client-link, prospect-won): case_client is walled already (csw3-part4-walls.sql).
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['case_task', 'review_finding'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY csw3_part4_access ON %I USING (firm_id = csw3_spike_firm()) WITH CHECK (firm_id = csw3_spike_firm())', t);
  END LOOP;
END $walls$;
