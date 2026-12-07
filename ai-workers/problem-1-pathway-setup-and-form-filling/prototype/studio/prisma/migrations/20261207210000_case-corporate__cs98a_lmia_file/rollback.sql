-- CS-98a rollback: drops the LMIA file's seven tables, their enum types and trigger function (new, so nothing else
-- changes), and clears the migration's own row so a later `prisma migrate deploy` applies it again. Run in one
-- transaction: psql -1 -f rollback.sql (the BEGIN/COMMIT below make it one transaction either way).
BEGIN;
DROP TABLE IF EXISTS "corp_case_link", "corp_officer_contact", "corp_candidate", "corp_recruitment_channel", "corp_position", "corp_job", "corp_employer_location";
DROP FUNCTION IF EXISTS corp_firm_fixed();
DROP TYPE IF EXISTS "corp_step", "corp_position_status", "corp_case_link_kind", "corp_wage_check";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261207210000_case-corporate__cs98a_lmia_file';
COMMIT;
