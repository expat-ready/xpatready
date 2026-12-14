-- Rollback of 20261213170000_front-office-activity__cp1_activity_view_document (CP1-ACTIVITY), in one transaction: stops
-- in words if a VIEW_DOCUMENT event is kept (the stream is insert-only: such a row cannot go back to seven kinds);
-- otherwise puts back the seven-kind FoPortalActivityKind and deletes this folder's row from _prisma_migrations. No
-- check, trigger or function compares the kind to a value, so nothing else is restored.
BEGIN;
-- The stream is forced under PF-12's wall: a runner that is neither superuser nor BYPASSRLS lifts FORCE for this count
-- only (PF-8b F7's shape) and puts it back.
DO $$
DECLARE lifted boolean := false; n bigint;
BEGIN
  IF NOT (SELECT r.rolsuper OR r.rolbypassrls FROM pg_roles r WHERE r.rolname = current_user) THEN
    LOCK TABLE "fo_portal_activity_event" IN ACCESS EXCLUSIVE MODE;
    SELECT c.relforcerowsecurity INTO lifted FROM pg_class c WHERE c.oid = 'public.fo_portal_activity_event'::regclass;
    IF lifted THEN ALTER TABLE "fo_portal_activity_event" NO FORCE ROW LEVEL SECURITY; END IF;
  END IF;
  SELECT count(*) INTO n FROM "fo_portal_activity_event" WHERE "kind"::text = 'VIEW_DOCUMENT';
  IF lifted THEN ALTER TABLE "fo_portal_activity_event" FORCE ROW LEVEL SECURITY; END IF;
  IF n > 0 THEN
    RAISE EXCEPTION 'Rollback stopped: % documents-list event(s) are on the client''s progress stream, which keeps every event. Nothing was changed.', n;
  END IF;
END $$;
ALTER TYPE "FoPortalActivityKind" RENAME TO "FoPortalActivityKind_before_cp1_activity";
CREATE TYPE "FoPortalActivityKind" AS ENUM ('SIGN_IN', 'VIEW', 'UPLOAD', 'QUESTIONNAIRE_PROGRESS', 'SUBMIT', 'SIGNED', 'PAID');
ALTER TABLE "fo_portal_activity_event" ALTER COLUMN "kind" TYPE "FoPortalActivityKind" USING "kind"::text::"FoPortalActivityKind";
DROP TYPE "FoPortalActivityKind_before_cp1_activity";
DO $$
BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    DELETE FROM "_prisma_migrations" WHERE migration_name = '20261213170000_front-office-activity__cp1_activity_view_document';
  END IF;
END $$;
COMMIT;
