-- CS-98a rollback: drops the LMIA file's seven tables, their enum types and trigger function (new, so nothing else changes).
DROP TABLE IF EXISTS "corp_case_link", "corp_officer_contact", "corp_candidate", "corp_recruitment_channel", "corp_position", "corp_job", "corp_employer_location";
DROP FUNCTION IF EXISTS corp_case_same_firm();
DROP TYPE IF EXISTS "corp_step", "corp_position_status", "corp_case_link_kind", "corp_wage_check";
