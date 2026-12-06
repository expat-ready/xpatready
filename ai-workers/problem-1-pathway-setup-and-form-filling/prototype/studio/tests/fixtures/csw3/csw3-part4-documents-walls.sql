-- CS-W3 part 4 (R1.3; Lead 32, 6 Dec IST), documents: more case-side walls for a SCRATCH COPY ONLY, added by
-- tests/check_csw3_firm_scope.ts's documents section after csw3-part4-walls.sql. Never a migration: CS-W4 makes them
-- real. Same policy as the spike's: firm_id = the session's firm (csw3_spike_firm()).
--   documents (documents/client-link-door, features/case-document-door, documents/reupload-ask, case-document-reads,
--   documents/keep-period): case_document, person_link, person_link_session (runtime_case and case_client are walled already).
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['case_document', 'person_link', 'person_link_session'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY csw3_part4_documents ON %I USING (firm_id = csw3_spike_firm()) WITH CHECK (firm_id = csw3_spike_firm())', t);
  END LOOP;
END $walls$;
