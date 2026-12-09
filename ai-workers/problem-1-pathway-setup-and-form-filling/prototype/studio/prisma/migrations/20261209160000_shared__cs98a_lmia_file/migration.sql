-- CS-98a (BACKLOG row CS-98a, R1.98 LMIA case side, P-916; AG-17-3, -7, -12, -14, -22, -26, -37, -43, -44; schema file
-- prisma/schema/case-corporate.prisma, owner the runtime lane): the LMIA file's own tables, all firm-owned.
-- Additive: seven new tables, four new enum types, their keys, indexes and checks, one new trigger function and PF-12's wall.
-- No existing table, column, row or function changes (the five new back-relations in cases.prisma are Prisma-only; the
-- keys into runtime_case, case_client and party add constraints on the new tables only).
--   * One file = one case with one corp_job (unique case_id). Every other table points at the job by (case_id, firm_id),
--     so a row can never name another firm's file (contract §8 conditions 1-2); the location by (firm_id, id); the
--     employer's client by (client_id, firm_id) into case_client; the worker by (worker_party_id, firm_id) into party; a
--     candidate's channel by (firm_id, case_id, channel_id), so it is on the same file.
--   * firm_id fills itself from the session's firm (app.firm_id), NOT NULL (P-588 (4)).
--   * Checks: approved never above requested; figures positive; words not empty; dates in order.
--   * A position's permit case and a link's target case: keys (linked_case_id, firm_id) and (to_case_id, firm_id) into
--     runtime_case (breaker M1): the firm's own case only, never left dangling (a link goes with its target; a named permit
--     case is NO ACTION); a permit case is never the file's own (breaker m2).
--   * A row's firm never changes, on all seven tables: corp_firm_fixed() (SECURITY INVOKER; breaker m1).
--   * corp_job.current_step: AG-17-14's nine steps plus CLOSED, default SET_UP, indexed with the firm (Lead 4's amendment).
--   * PF-12's wall: a forced policy naming the session's firm and the firm-first gate on each table.
-- New, empty tables: no data statement runs. Rollback: rollback.sql in this folder.
-- Stamp: 20261209160000, after main's newest (20261209120000, CS-W3 r1 party firm repair); first 20261207120000, then 20261207210000, 20261208193000, 20261208233000 (Lead 46, Lead 47, Lead 70).

-- CreateEnum
CREATE TYPE "corp_step" AS ENUM ('SET_UP', 'EMPLOYER_ONBOARDING', 'EMPLOYER_DOCUMENTS', 'ADVERTISING_RECRUITMENT', 'PREPARATION_QUALITY_CHECK', 'SUBMITTED', 'DECISION', 'WORKERS_PERMITS', 'COMPLIANCE', 'CLOSED');

-- CreateEnum
CREATE TYPE "corp_position_status" AS ENUM ('REQUESTED', 'REQUESTED_WITH_WORKER', 'APPROVED', 'WORKER_ASSIGNED', 'CASE_LINKED', 'WORKING', 'ENDED', 'LAPSED', 'NOT_APPROVED');

-- CreateEnum
CREATE TYPE "corp_case_link_kind" AS ENUM ('STREAM_CHANGED', 'REAPPLICATION_OF', 'WORKER_PERMIT');

-- CreateEnum
CREATE TYPE "corp_wage_check" AS ENUM ('NOT_CHECKED', 'MEETS', 'BELOW');

-- CreateTable
CREATE TABLE "corp_employer_location" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid,
    "client_id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "province" TEXT NOT NULL,
    "region_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "corp_employer_location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corp_job" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid,
    "case_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "occupation_ref" TEXT NOT NULL,
    "hourly_wage_minor" INTEGER NOT NULL,
    "wage_currency" CHAR(3) NOT NULL,
    "hours_per_week" DECIMAL(5,2) NOT NULL,
    "overtime_rule" TEXT NOT NULL,
    "duties" TEXT NOT NULL,
    "positions_requested" INTEGER NOT NULL,
    "positions_approved" INTEGER,
    "expected_start" DATE NOT NULL,
    "duration_months" INTEGER NOT NULL,
    "stream_proposed" TEXT,
    "stream" TEXT NOT NULL,
    "prevailing_wage_minor" INTEGER,
    "wage_check" "corp_wage_check" NOT NULL DEFAULT 'NOT_CHECKED',
    "current_step" "corp_step" NOT NULL DEFAULT 'SET_UP',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "corp_job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corp_position" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid,
    "case_id" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "status" "corp_position_status" NOT NULL DEFAULT 'REQUESTED',
    "worker_party_id" UUID,
    "linked_case_id" UUID,
    "permit_applied_on" DATE,
    "permit_approved_on" DATE,
    "arrival_on" DATE,
    "start_on" DATE,
    "permit_expires_on" DATE,
    "renewal_due_on" DATE,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "corp_position_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corp_recruitment_channel" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid,
    "case_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "where_posted" TEXT NOT NULL,
    "link" TEXT,
    "start_on" DATE NOT NULL,
    "end_on" DATE,
    "active_until_decision" BOOLEAN NOT NULL DEFAULT false,
    "proof_document_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "corp_recruitment_channel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corp_candidate" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid,
    "case_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "received_on" DATE NOT NULL,
    "channel_id" UUID,
    "residence_status_ref" TEXT,
    "outcome_ref" TEXT,
    "rejection_reason_ref" TEXT,
    "note" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "corp_candidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corp_officer_contact" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid,
    "case_id" UUID NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,
    "by" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "respond_by" DATE,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "corp_officer_contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corp_case_link" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "firm_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid,
    "from_case_id" UUID NOT NULL,
    "to_case_id" UUID NOT NULL,
    "kind" "corp_case_link_kind" NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "corp_case_link_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "corp_employer_location_firm_id_client_id_idx" ON "corp_employer_location"("firm_id", "client_id");

-- CreateIndex
CREATE UNIQUE INDEX "corp_employer_location_firm_id_id_key" ON "corp_employer_location"("firm_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "corp_job_case_id_key" ON "corp_job"("case_id");

-- CreateIndex
CREATE INDEX "corp_job_firm_id_current_step_idx" ON "corp_job"("firm_id", "current_step");

-- CreateIndex
CREATE UNIQUE INDEX "corp_job_case_id_firm_id_key" ON "corp_job"("case_id", "firm_id");

-- CreateIndex
CREATE UNIQUE INDEX "corp_position_firm_id_case_id_sequence_key" ON "corp_position"("firm_id", "case_id", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "corp_recruitment_channel_firm_id_case_id_id_key" ON "corp_recruitment_channel"("firm_id", "case_id", "id");

-- CreateIndex
CREATE INDEX "corp_candidate_firm_id_case_id_idx" ON "corp_candidate"("firm_id", "case_id");

-- CreateIndex
CREATE INDEX "corp_officer_contact_firm_id_case_id_idx" ON "corp_officer_contact"("firm_id", "case_id");

-- CreateIndex
CREATE INDEX "corp_case_link_firm_id_to_case_id_idx" ON "corp_case_link"("firm_id", "to_case_id");

-- CreateIndex
CREATE UNIQUE INDEX "corp_case_link_from_case_id_to_case_id_kind_key" ON "corp_case_link"("from_case_id", "to_case_id", "kind");

-- AddForeignKey
ALTER TABLE "corp_employer_location" ADD CONSTRAINT "corp_employer_location_client_id_firm_id_fkey" FOREIGN KEY ("client_id", "firm_id") REFERENCES "case_client"("id", "firm_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "corp_job" ADD CONSTRAINT "corp_job_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "corp_job" ADD CONSTRAINT "corp_job_firm_id_location_id_fkey" FOREIGN KEY ("firm_id", "location_id") REFERENCES "corp_employer_location"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "corp_position" ADD CONSTRAINT "corp_position_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "corp_job"("case_id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "corp_position" ADD CONSTRAINT "corp_position_worker_party_id_firm_id_fkey" FOREIGN KEY ("worker_party_id", "firm_id") REFERENCES "party"("id", "firm_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "corp_position" ADD CONSTRAINT "corp_position_linked_case_id_firm_id_fkey" FOREIGN KEY ("linked_case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE NO ACTION ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "corp_recruitment_channel" ADD CONSTRAINT "corp_recruitment_channel_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "corp_job"("case_id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "corp_candidate" ADD CONSTRAINT "corp_candidate_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "corp_job"("case_id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "corp_candidate" ADD CONSTRAINT "corp_candidate_firm_id_case_id_channel_id_fkey" FOREIGN KEY ("firm_id", "case_id", "channel_id") REFERENCES "corp_recruitment_channel"("firm_id", "case_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "corp_officer_contact" ADD CONSTRAINT "corp_officer_contact_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "corp_job"("case_id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "corp_case_link" ADD CONSTRAINT "corp_case_link_from_case_id_firm_id_fkey" FOREIGN KEY ("from_case_id", "firm_id") REFERENCES "corp_job"("case_id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "corp_case_link" ADD CONSTRAINT "corp_case_link_to_case_id_firm_id_fkey" FOREIGN KEY ("to_case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;


-- ---------------------------------------------------------------------------------------------------------------------
-- The rules Prisma cannot say.
-- Shapes: whole positive figures; approved never above requested (CS-98a DW3); a currency of three capitals; a sequence
-- from 1; dates in order; no empty words.
ALTER TABLE "corp_job" ADD CONSTRAINT "corp_job_facts" CHECK (
  "positions_requested" >= 1 AND ("positions_approved" IS NULL OR ("positions_approved" >= 0 AND "positions_approved" <= "positions_requested"))
  AND "hourly_wage_minor" > 0 AND ("prevailing_wage_minor" IS NULL OR "prevailing_wage_minor" > 0) AND "wage_currency" ~ '^[A-Z]{3}$'
  AND "hours_per_week" > 0 AND "hours_per_week" <= 168 AND "duration_months" >= 1
  AND btrim("occupation_ref") <> '' AND btrim("stream") <> '' AND ("stream_proposed" IS NULL OR btrim("stream_proposed") <> '')
  AND btrim("duties") <> '' AND btrim("overtime_rule") <> '' AND btrim("created_by") <> '');
ALTER TABLE "corp_employer_location" ADD CONSTRAINT "corp_employer_location_facts" CHECK (
  btrim("label") <> '' AND btrim("address") <> '' AND btrim("province") <> '' AND btrim("created_by") <> '');
ALTER TABLE "corp_position" ADD CONSTRAINT "corp_position_facts" CHECK ("sequence" >= 1);
ALTER TABLE "corp_recruitment_channel" ADD CONSTRAINT "corp_recruitment_channel_facts" CHECK (
  btrim("kind") <> '' AND btrim("where_posted") <> '' AND ("end_on" IS NULL OR "end_on" >= "start_on") AND btrim("created_by") <> '');
ALTER TABLE "corp_candidate" ADD CONSTRAINT "corp_candidate_facts" CHECK (btrim("name") <> '' AND btrim("created_by") <> '');
ALTER TABLE "corp_officer_contact" ADD CONSTRAINT "corp_officer_contact_facts" CHECK (
  btrim("by") <> '' AND btrim("channel") <> '' AND btrim("summary") <> '' AND btrim("created_by") <> '');
ALTER TABLE "corp_case_link" ADD CONSTRAINT "corp_case_link_facts" CHECK ("from_case_id" <> "to_case_id" AND btrim("created_by") <> '');

-- A permit case's key is checked at commit (breaker round 2, N1): the demo reset deletes a workspace's cases in one
-- statement, and runtime_case -> corp_job -> corp_position cascades after an immediate check on another deleted case
-- would run, so that check would still see the position naming it. Deferred, a case still named by a surviving position
-- is refused at commit, and nothing dangles.
ALTER TABLE "corp_position" ALTER CONSTRAINT "corp_position_linked_case_id_firm_id_fkey" DEFERRABLE INITIALLY DEFERRED;

-- A permit case is never the LMIA file's own case (breaker m2).
ALTER TABLE "corp_position" ADD CONSTRAINT "corp_position_permit_case" CHECK ("linked_case_id" IS NULL OR "linked_case_id" <> "case_id");

-- A row's firm never changes, on all seven tables (breaker m1: the wall holds the app, this holds every role, as
-- case_firm_fixed does on the case tables). SECURITY INVOKER, search_path pinned with pg_temp last; reads no table.
CREATE FUNCTION corp_firm_fixed() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $fn$
BEGIN
  IF NEW."firm_id" IS DISTINCT FROM OLD."firm_id" THEN
    RAISE EXCEPTION '%: a row''s firm never changes', TG_TABLE_NAME USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION corp_firm_fixed() FROM PUBLIC;

-- PF-12's wall on each of the seven tables: a forced policy naming the session's firm and the firm-first gate; and the
-- firm-fixed trigger.
DO $walls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['corp_employer_location', 'corp_job', 'corp_position', 'corp_recruitment_channel', 'corp_candidate', 'corp_officer_contact', 'corp_case_link'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "pf12_firm" ON %I USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm())', t);
    EXECUTE format('CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION platform_firm_first(%L)', t, 'firm_id');
    EXECUTE format('CREATE TRIGGER "corp_firm_fixed" BEFORE UPDATE OF "firm_id" ON %I FOR EACH ROW EXECUTE FUNCTION corp_firm_fixed()', t);
  END LOOP;
END
$walls$;
