-- PF-118 part 2 (map row 118, R1.118; SA-9-1, -1a, -4, -5a, -7, -8, -9, -9a, -13, -21, -23, -25): platform analytics'
-- nightly snapshot, its run table and the feature-usage events; and QA-871's fix (the Lead's call, Lead 30, 5 Dec): one
-- Internal (Sample) plan. Additive: three new tables, their rules, and one new row in platform_plan. No existing table,
-- column, function or row changes.
--
-- plat_system_analytics_snapshot: one row per number per day (SA-9-21), written once by the nightly job, never changed or
--   removed (the app's roles may not); counts only, no personal-data column, no money amount (SA-9-21, SA-9-25). Global:
--   no firm_id, closed to every session that acts for a firm (plat_system_no_firm, as PF-119's table).
-- plat_system_analytics_run: one row per night's run (attempts, outcome, redacted error words; SA-9-21's retries, SA-9-13's
--   status line). Global, as the snapshot.
-- platform_feature_usage: firm, feature, day (SA-9-9a; at most one row per firm, feature and day; never what was done in
--   the feature). Behind PF-12's wall: a firm's session writes and reads only its own rows; nobody changes or removes one.
--
-- QA-871 (Gap, Major; SA-2-40): main had no Internal ($0) plan, so no firm could be marked Demo. One plan, code
-- "internal", "Internal (Sample)" (AGENTS rule 4: no official value; Sample), monthly and yearly prices 0, no Stripe price
-- (so platform_plan_is_free reads it as Internal), seats 20 as the Firm (Sample) plan, not active: never offered at
-- sign-up, never sent to Stripe's set-up, never a plan change's target (each reads active plans only). Its case and
-- storage limits are the Firm (Sample) plan's (platform_plan_limit; cascades with the plan).
--
-- Rollback: rollback.sql beside this file (one transaction, after the code using it is rolled back).

CREATE TABLE "plat_system_analytics_snapshot" (
    "day" DATE NOT NULL,
    "metric" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "as_of" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "plat_system_analytics_snapshot_pkey" PRIMARY KEY ("day", "metric")
);
ALTER TABLE "plat_system_analytics_snapshot" ADD CONSTRAINT "plat_system_analytics_snapshot_counts" CHECK (
  "value" >= 0 AND "metric" ~ '^(firms\.(trial|active|payment_hold|security_lock|new|cancelled)|trials\.(ended|converted)|users\.monthly_active|module\.(assessments_run|prospects_created|cases_opened|documents_uploaded|automatic_messages_sent)|usage\.[a-z][a-z0-9_]{1,39})$');

CREATE TABLE "plat_system_analytics_run" (
    "id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "started_at" TIMESTAMPTZ NOT NULL,
    "finished_at" TIMESTAMPTZ,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "ok" BOOLEAN NOT NULL DEFAULT false,
    "error" TEXT,

    CONSTRAINT "plat_system_analytics_run_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "plat_system_analytics_run_started_at_idx" ON "plat_system_analytics_run"("started_at");
ALTER TABLE "plat_system_analytics_run" ADD CONSTRAINT "plat_system_analytics_run_facts" CHECK (
  "attempts" BETWEEN 0 AND 3 AND ("error" IS NULL OR char_length("error") <= 500) AND NOT ("ok" AND "error" IS NOT NULL));

CREATE TABLE "platform_feature_usage" (
    "firm_id" UUID NOT NULL,
    "feature" TEXT NOT NULL,
    "day" DATE NOT NULL,

    CONSTRAINT "platform_feature_usage_pkey" PRIMARY KEY ("firm_id", "feature", "day")
);
CREATE INDEX "platform_feature_usage_day_feature_idx" ON "platform_feature_usage"("day", "feature");
ALTER TABLE "platform_feature_usage" ADD CONSTRAINT "platform_feature_usage_feature" CHECK ("feature" ~ '^[a-z][a-z0-9_]{1,39}$');

-- The two global tables: closed to a firm's session; the snapshot is insert-only, the run table never loses a row.
ALTER TABLE "plat_system_analytics_snapshot" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "plat_system_no_firm" ON "plat_system_analytics_snapshot" USING (platform_session_firm() IS NULL) WITH CHECK (platform_session_firm() IS NULL);
-- Breaker B9: only the nightly job writes them, on its bypass use (xr_staff_bypass); the app's roles only read.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON "plat_system_analytics_snapshot" FROM xr_data;
GRANT SELECT, INSERT ON "plat_system_analytics_snapshot" TO xr_staff_bypass;
ALTER TABLE "plat_system_analytics_run" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "plat_system_no_firm" ON "plat_system_analytics_run" USING (platform_session_firm() IS NULL) WITH CHECK (platform_session_firm() IS NULL);
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON "plat_system_analytics_run" FROM xr_data;
GRANT SELECT, INSERT, UPDATE ON "plat_system_analytics_run" TO xr_staff_bypass;

-- PF-12's wall on the usage events: forced, the firm's own rows only, the firm first; insert-only.
ALTER TABLE "platform_feature_usage" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "platform_feature_usage" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "platform_feature_usage" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
REVOKE UPDATE, DELETE, TRUNCATE ON "platform_feature_usage" FROM xr_data;

-- QA-871: the Internal (Sample) plan.
INSERT INTO "platform_plan" ("id", "code", "name", "seats_limit", "trial_days", "monthly_price_cents", "yearly_price_cents", "active")
VALUES (gen_random_uuid(), 'internal', 'Internal (Sample)', 20, 14, 0, 0, false);
-- Breaker B4: its limits, as the Firm (Sample) plan's (no row reads as 0: a demo firm could open no case). Sample.
INSERT INTO "platform_plan_limit" ("plan_id", "metric", "limit_value")
SELECT i."id", l."metric", l."limit_value" FROM "platform_plan" i, "platform_plan_limit" l JOIN "platform_plan" f ON f."id" = l."plan_id" AND f."code" = 'firm'
WHERE i."code" = 'internal';
