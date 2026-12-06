-- CS-W3 part 4, export and Studio (R1.3; Lead 34's "go (a)", 6 Dec IST): more case-side walls for a SCRATCH COPY ONLY,
-- added by tests/check_csw3_firm_scope.ts (section exportAndStudio) after the spike's seven and part 4's queue and notes
-- walls. Never a migration: CS-W4 makes them real. Same policy as the spike's: firm_id = the session's firm
-- (csw3_spike_firm()).
--   case-export/exporter: case_participant, case_task, party_relationship, filing_applicant, filing_change,
--   filing_person_record, filing_record_correction, client_fact_record, client_group_answer, client_canonical_answer,
--   case_document; case-reports: review_finding; sample-validated: form_instance, pack_work_pin.
-- A table another part's fixture has walled already (case_document, by the documents part) is left as it is, so the two
-- fixtures can run in either order on one copy.
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['case_participant', 'case_task', 'party_relationship', 'filing_applicant', 'filing_change',
    'filing_person_record', 'filing_record_correction', 'client_fact_record', 'client_group_answer', 'client_canonical_answer',
    'case_document', 'review_finding', 'form_instance', 'pack_work_pin'] LOOP
    CONTINUE WHEN EXISTS (SELECT 1 FROM pg_class WHERE relname = t AND relforcerowsecurity);
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY csw3_part4_export ON %I USING (firm_id = csw3_spike_firm()) WITH CHECK (firm_id = csw3_spike_firm())', t);
  END LOOP;
END $walls$;
