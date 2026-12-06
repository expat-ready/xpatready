-- CS-106c rollback: see migration.sql's header.
DROP TRIGGER IF EXISTS case_client_lead_assessment_once ON case_client;
DROP FUNCTION IF EXISTS case_client_lead_assessment_once();
ALTER TABLE case_client DROP CONSTRAINT IF EXISTS case_client_lead_assessment_object;
ALTER TABLE case_client DROP COLUMN IF EXISTS lead_assessment;
