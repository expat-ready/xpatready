-- Rollback of 20261213140000_platform-register__human_review (HUMAN-REVIEW-1), in one transaction: stops in words if a
-- Human review is logged (the register keeps every request; such a row cannot go back to three types); otherwise drops
-- the three new definers, the trigger and its function, the check, the three columns and the two enums, and puts back
-- the three-type PlatDataRequestType (PF-21d's erase_on_set check put back on it), and deletes this folder's row from
-- _prisma_migrations. The old definers were never changed, so nothing else is restored.
BEGIN;
-- The register is forced with no policy: a runner that is neither superuser nor BYPASSRLS lifts FORCE for this check
-- only (PF-8b F7's shape) and puts it back.
DO $$
DECLARE lifted boolean := false; n bigint;
BEGIN
  IF NOT (SELECT r.rolsuper OR r.rolbypassrls FROM pg_roles r WHERE r.rolname = current_user) THEN
    LOCK TABLE "plat_data_request" IN ACCESS EXCLUSIVE MODE;
    SELECT c.relforcerowsecurity INTO lifted FROM pg_class c WHERE c.oid = 'public.plat_data_request'::regclass;
    IF lifted THEN ALTER TABLE "plat_data_request" NO FORCE ROW LEVEL SECURITY; END IF;
  END IF;
  SELECT count(*) INTO n FROM "plat_data_request" WHERE "type"::text = 'HUMAN_REVIEW';
  IF lifted THEN ALTER TABLE "plat_data_request" FORCE ROW LEVEL SECURITY; END IF;
  IF n > 0 THEN
    RAISE EXCEPTION 'Rollback stopped: % human review request(s) are on the register of requests made to ExpatReady, which keeps every request. Nothing was changed.', n;
  END IF;
END $$;
DROP FUNCTION plat_data_request_reviews(uuid[]);
DROP FUNCTION plat_data_request_move(uuid, text, text, text, text, date, text);
DROP FUNCTION plat_data_request_log(text, text, text, date, date, uuid, uuid, text, text, text);
DROP TRIGGER "plat_data_request_review_fixed" ON "plat_data_request";
DROP FUNCTION plat_data_request_review_fixed();
ALTER TABLE "plat_data_request" DROP CONSTRAINT "plat_data_request_review_set";
ALTER TABLE "plat_data_request" DROP COLUMN "review_outcome", DROP COLUMN "review_subject_ref", DROP COLUMN "review_subject_kind";
DROP TYPE "PlatReviewOutcome";
DROP TYPE "PlatReviewSubjectKind";
-- The one check that compares the type to a value (PF-21d's, as 20261124190000_platform-register__pf21d_cancel_while_off
-- left it) is dropped for the swap and put back word for word on the three-type enum.
ALTER TABLE "plat_data_request" DROP CONSTRAINT "plat_data_request_erase_on_set";
ALTER TYPE "PlatDataRequestType" RENAME TO "PlatDataRequestType_before_human_review";
CREATE TYPE "PlatDataRequestType" AS ENUM ('ACCESS', 'CORRECTION', 'DELETION');
ALTER TABLE "plat_data_request" ALTER COLUMN "type" TYPE "PlatDataRequestType" USING "type"::text::"PlatDataRequestType";
DROP TYPE "PlatDataRequestType_before_human_review";
ALTER TABLE "plat_data_request" ADD CONSTRAINT "plat_data_request_erase_on_set" CHECK (("erase_on" IS NULL OR ("type" = 'DELETION' AND "person_id" IS NOT NULL AND "erase_on" > "received_on"))
  AND ("erasing_since" IS NULL OR "erase_on" IS NOT NULL) AND ("status" <> 'COMPLETED' OR "erase_on" IS NULL));
-- Break m6: this folder's row goes too, so a later deploy applies the migration again.
DO $$ BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    DELETE FROM "_prisma_migrations" WHERE migration_name = '20261213140000_platform-register__human_review';
  END IF;
END $$;
COMMIT;
