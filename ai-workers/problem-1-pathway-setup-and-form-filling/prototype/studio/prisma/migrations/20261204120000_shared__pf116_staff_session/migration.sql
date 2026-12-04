-- PF-116 part 1 (map row 116, R1.116; SA-12-27 to SA-12-29): our own staff's sessions, so the system guard can sign a
-- person out after the idle minutes and after the absolute minutes of staff.auto_logout (PF-115's registry key, seeded by
-- 20261203083300). Additive: one new table. No existing table, function or row changes; no key or setting is seeded.
-- A session row is never deleted (who was signed in when). Closed to every session that acts for a firm, as every
-- plat_system_* table (SA-7-1).
--
-- Rollback: rollback.sql beside this file (one transaction, after the code using it is rolled back).
CREATE TABLE "plat_system_session" (
    "id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "external_key" TEXT,
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "last_active_at" TIMESTAMPTZ(3) NOT NULL,
    "ended_at" TIMESTAMPTZ(3),
    "ended_code" TEXT,
    CONSTRAINT "plat_system_session_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "plat_system_session_external_key_key" ON "plat_system_session"("external_key");
CREATE INDEX "plat_system_session_staff_id_idx" ON "plat_system_session"("staff_id");
ALTER TABLE "plat_system_session" ADD CONSTRAINT "plat_system_session_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "plat_system_staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The facts (the guard says each in words first; these hold for any writer).
ALTER TABLE "plat_system_session" ADD CONSTRAINT "plat_system_session_active_after_start" CHECK ("last_active_at" >= "started_at");
ALTER TABLE "plat_system_session" ADD CONSTRAINT "plat_system_session_ended_whole"
  CHECK (("ended_at" IS NULL AND "ended_code" IS NULL) OR ("ended_at" IS NOT NULL AND "ended_code" IS NOT NULL AND "ended_code" IN ('SESSION_IDLE', 'SESSION_MAX_AGE')));

-- The app's roles: a session is read, added and changed (its last activity, its end), never deleted.
REVOKE DELETE, TRUNCATE ON "plat_system_session" FROM xr_data;
-- Closed to every session that acts for a firm (SA-7-1), as the other plat_system_* tables.
ALTER TABLE "plat_system_session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "plat_system_session" FORCE ROW LEVEL SECURITY;
CREATE POLICY "plat_system_no_firm" ON "plat_system_session" USING (platform_session_firm() IS NULL) WITH CHECK (platform_session_firm() IS NULL);
