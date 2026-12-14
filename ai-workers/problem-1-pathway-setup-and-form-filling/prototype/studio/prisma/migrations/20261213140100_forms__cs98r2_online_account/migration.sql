-- CS-98r-2 (R1.98; Lead 14 on #5845, option A): the online system a library form is filed in when the government publishes
-- no PDF of it (draft_from 'ONLINE_ONLY', no edition), e.g. LMIA Online for an LMIA. Written only by
-- POST /api/library/forms/online-only (api/src/form-library.ts addOnlineOnly); released on the snapshot line as
-- online_only_account, and the release is refused when it differs from the combination's account (engine/channels.ts).
-- Additive: one nullable column with a check, nothing existing is changed or dropped and no data statement runs, so the
-- code on main before this runs on this schema unchanged (it reads no such column).
-- Rollback: rollback.sql in this folder.
ALTER TABLE "gov_form_def" ADD COLUMN "online_account" TEXT;
ALTER TABLE "gov_form_def" ADD CONSTRAINT "gov_form_def_online_account_known" CHECK ("online_account" IS NULL OR "online_account" IN ('IRCC_SECURE_ACCOUNT', 'PR_PORTAL', 'IRCC_PORTAL', 'APR_PORTAL', 'LMIA_ONLINE'));
