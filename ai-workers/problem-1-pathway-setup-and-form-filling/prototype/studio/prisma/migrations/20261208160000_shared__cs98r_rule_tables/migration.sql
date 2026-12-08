-- migration · CS-98r part 1a (AG-17-6, AG-17-8, AG-17-10, AG-17-11, AG-17-23, AG-17-40, AG-17 BR-4, BR-5; AGENTS rule 4,
-- P-170, P-541, P-585 (3)). Schema: prisma/schema/library-corporate-rules.prisma. Additive only: four enums, seven new
-- platform-wide tables, one function; no existing table, row or function changes. Stamp 20261208160000, later than main's
-- newest (P-600); a shared__ migration (no merge slot for a new area yet: migration-slots.py).
--   * corp_rule_set and its six rule tables (wage threshold, prevailing wage, advertising, restriction, validity,
--     reference list): cited data with no workspace and no firm id (outside PF-12's firm walls, as score_ruleset). Every
--     rule row is exactly one of: cited (citation_url, citation_quote, citation_date), none published (with a reason), or
--     Sample (corp_rule_cited, a check on its own row's columns); a value is empty only on a Sample or none-published row.
--   * The write wall (case-side contract v0.1 §1 rule 1, P-588 (1)): the app role reads them and cannot write them
--     (INSERT, UPDATE, DELETE, TRUNCATE revoked from xr_data); the configurator's guarded change writes them on its named
--     bypass use (configurator.corporate-rules.apply) as xr_staff_bypass.
-- Rollback (as the migration's owner): DROP TABLE "corp_rule_reference_list", "corp_rule_validity", "corp_rule_restriction",
--   "corp_rule_advertising", "corp_rule_prevailing_wage", "corp_rule_wage_threshold", "corp_rule_set"; DROP FUNCTION
--   corp_rule_cited(text, text, text, date, boolean, text, boolean); DROP TYPE "corp_rule_list_kind", "corp_rule_length_unit",
--   "corp_rule_restriction_kind", "corp_rule_channel_requirement"; delete this folder's row from _prisma_migrations. Library
--   changes of kind corporate_rules stay as records.
-- CreateEnum
CREATE TYPE "corp_rule_channel_requirement" AS ENUM ('REQUIRED', 'ONE_OF');

-- CreateEnum
CREATE TYPE "corp_rule_restriction_kind" AS ENUM ('REFUSAL_TO_PROCESS', 'LOW_WAGE_CAP');

-- CreateEnum
CREATE TYPE "corp_rule_length_unit" AS ENUM ('DAYS', 'MONTHS');

-- CreateEnum
CREATE TYPE "corp_rule_list_kind" AS ENUM ('OCCUPATION', 'REGION', 'CHANNEL_KIND', 'RESIDENCE_STATUS', 'CANDIDATE_OUTCOME', 'REJECTION_REASON', 'REFUSAL_ROOT_CAUSE', 'SHAREABLE_DOCUMENT_TYPE');

-- CreateTable
CREATE TABLE "corp_rule_set" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "import_sha256" TEXT NOT NULL,
    "imported_by" TEXT NOT NULL,
    "imported_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "corp_rule_set_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corp_rule_wage_threshold" (
    "id" UUID NOT NULL,
    "set_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "applies_to" TEXT[],
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "region" TEXT NOT NULL,
    "hourly_cents" INTEGER,
    "currency" TEXT NOT NULL,
    "citation_url" TEXT,
    "citation_page" TEXT,
    "citation_quote" TEXT,
    "citation_date" DATE,
    "none_published" BOOLEAN NOT NULL DEFAULT false,
    "none_published_reason" TEXT,
    "sample" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "corp_rule_wage_threshold_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corp_rule_prevailing_wage" (
    "id" UUID NOT NULL,
    "set_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "applies_to" TEXT[],
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "occupation" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "hourly_cents" INTEGER,
    "citation_url" TEXT,
    "citation_page" TEXT,
    "citation_quote" TEXT,
    "citation_date" DATE,
    "none_published" BOOLEAN NOT NULL DEFAULT false,
    "none_published_reason" TEXT,
    "sample" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "corp_rule_prevailing_wage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corp_rule_advertising" (
    "id" UUID NOT NULL,
    "set_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "applies_to" TEXT[],
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "channel_requirement" "corp_rule_channel_requirement" NOT NULL,
    "channel_kind" TEXT,
    "min_consecutive_days" INTEGER,
    "window_days" INTEGER,
    "stays_active_until_decision" BOOLEAN NOT NULL DEFAULT false,
    "citation_url" TEXT,
    "citation_page" TEXT,
    "citation_quote" TEXT,
    "citation_date" DATE,
    "none_published" BOOLEAN NOT NULL DEFAULT false,
    "none_published_reason" TEXT,
    "sample" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "corp_rule_advertising_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corp_rule_restriction" (
    "id" UUID NOT NULL,
    "set_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "applies_to" TEXT[],
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "kind" "corp_rule_restriction_kind" NOT NULL,
    "region" TEXT,
    "occupation_or_sector" TEXT,
    "exemptions" JSONB,
    "cap_share_percent" DECIMAL(5,2),
    "small_employer_threshold" INTEGER,
    "citation_url" TEXT,
    "citation_page" TEXT,
    "citation_quote" TEXT,
    "citation_date" DATE,
    "none_published" BOOLEAN NOT NULL DEFAULT false,
    "none_published_reason" TEXT,
    "sample" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "corp_rule_restriction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corp_rule_validity" (
    "id" UUID NOT NULL,
    "set_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "applies_to" TEXT[],
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "length" INTEGER,
    "unit" "corp_rule_length_unit" NOT NULL,
    "reminder_days" INTEGER[],
    "citation_url" TEXT,
    "citation_page" TEXT,
    "citation_quote" TEXT,
    "citation_date" DATE,
    "none_published" BOOLEAN NOT NULL DEFAULT false,
    "none_published_reason" TEXT,
    "sample" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "corp_rule_validity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "corp_rule_reference_list" (
    "id" UUID NOT NULL,
    "set_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "applies_to" TEXT[],
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "list" "corp_rule_list_kind" NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "flags" JSONB,
    "citation_url" TEXT,
    "citation_page" TEXT,
    "citation_quote" TEXT,
    "citation_date" DATE,
    "none_published" BOOLEAN NOT NULL DEFAULT false,
    "none_published_reason" TEXT,
    "sample" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "corp_rule_reference_list_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "corp_rule_set_key_key" ON "corp_rule_set"("key");

-- CreateIndex
CREATE INDEX "corp_rule_wage_threshold_set_id_idx" ON "corp_rule_wage_threshold"("set_id");

-- CreateIndex
CREATE INDEX "corp_rule_prevailing_wage_set_id_idx" ON "corp_rule_prevailing_wage"("set_id");

-- CreateIndex
CREATE INDEX "corp_rule_advertising_set_id_idx" ON "corp_rule_advertising"("set_id");

-- CreateIndex
CREATE INDEX "corp_rule_restriction_set_id_idx" ON "corp_rule_restriction"("set_id");

-- CreateIndex
CREATE INDEX "corp_rule_validity_set_id_idx" ON "corp_rule_validity"("set_id");

-- CreateIndex
CREATE INDEX "corp_rule_reference_list_set_id_idx" ON "corp_rule_reference_list"("set_id");

-- AddForeignKey
ALTER TABLE "corp_rule_wage_threshold" ADD CONSTRAINT "corp_rule_wage_threshold_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "corp_rule_set"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corp_rule_prevailing_wage" ADD CONSTRAINT "corp_rule_prevailing_wage_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "corp_rule_set"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corp_rule_advertising" ADD CONSTRAINT "corp_rule_advertising_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "corp_rule_set"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corp_rule_restriction" ADD CONSTRAINT "corp_rule_restriction_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "corp_rule_set"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corp_rule_validity" ADD CONSTRAINT "corp_rule_validity_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "corp_rule_set"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "corp_rule_reference_list" ADD CONSTRAINT "corp_rule_reference_list_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "corp_rule_set"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ------------------------------------------------------------- AGENTS rule 4: cited, none published, or Sample; exactly one
-- A citation is an https page, a quote with words in it (invisible, filler and combining characters do not count, as
-- score_source_ref_ok), and a date (a real calendar day: the column is a date). Its page or section is optional, as in
-- source_entry. The reason is set only on a none-published row. CREATE OR REPLACE: prisma migrate reset does not drop it.
CREATE OR REPLACE FUNCTION corp_rule_cited(url text, page text, quote text, day date, none_published boolean, reason text, sample boolean) RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $fn$
DECLARE said text := '[^[:space:]­̀-ͯ͏؜ᅟᅠ឴឵᠋-᠏​-‏‪-‮⁠-⁯⠀ㅤ︀-️﻿ﾠ]';
  cited boolean := url IS NOT NULL OR page IS NOT NULL OR quote IS NOT NULL OR day IS NOT NULL;
BEGIN
  IF (cited::int + coalesce(none_published, false)::int + coalesce(sample, false)::int) <> 1 THEN RETURN false; END IF;
  IF reason IS NOT NULL AND NOT coalesce(none_published, false) THEN RETURN false; END IF;
  IF none_published THEN RETURN coalesce(reason, '') ~ said; END IF;
  IF sample THEN RETURN true; END IF;
  RETURN coalesce(url, '') ~ '^https://[^[:space:]/]+\.[^[:space:]]+$' AND coalesce(quote, '') ~ said AND day IS NOT NULL
     AND (page IS NULL OR page ~ said);
EXCEPTION WHEN others THEN RETURN false;
END $fn$;
ALTER TABLE "corp_rule_wage_threshold" ADD CONSTRAINT "corp_rule_wage_threshold_cited" CHECK (corp_rule_cited("citation_url", "citation_page", "citation_quote", "citation_date", "none_published", "none_published_reason", "sample"));
ALTER TABLE "corp_rule_wage_threshold" ADD CONSTRAINT "corp_rule_wage_threshold_dates" CHECK ("effective_to" IS NULL OR "effective_to" > "effective_from");
ALTER TABLE "corp_rule_prevailing_wage" ADD CONSTRAINT "corp_rule_prevailing_wage_cited" CHECK (corp_rule_cited("citation_url", "citation_page", "citation_quote", "citation_date", "none_published", "none_published_reason", "sample"));
ALTER TABLE "corp_rule_prevailing_wage" ADD CONSTRAINT "corp_rule_prevailing_wage_dates" CHECK ("effective_to" IS NULL OR "effective_to" > "effective_from");
ALTER TABLE "corp_rule_advertising" ADD CONSTRAINT "corp_rule_advertising_cited" CHECK (corp_rule_cited("citation_url", "citation_page", "citation_quote", "citation_date", "none_published", "none_published_reason", "sample"));
ALTER TABLE "corp_rule_advertising" ADD CONSTRAINT "corp_rule_advertising_dates" CHECK ("effective_to" IS NULL OR "effective_to" > "effective_from");
ALTER TABLE "corp_rule_restriction" ADD CONSTRAINT "corp_rule_restriction_cited" CHECK (corp_rule_cited("citation_url", "citation_page", "citation_quote", "citation_date", "none_published", "none_published_reason", "sample"));
ALTER TABLE "corp_rule_restriction" ADD CONSTRAINT "corp_rule_restriction_dates" CHECK ("effective_to" IS NULL OR "effective_to" > "effective_from");
ALTER TABLE "corp_rule_validity" ADD CONSTRAINT "corp_rule_validity_cited" CHECK (corp_rule_cited("citation_url", "citation_page", "citation_quote", "citation_date", "none_published", "none_published_reason", "sample"));
ALTER TABLE "corp_rule_validity" ADD CONSTRAINT "corp_rule_validity_dates" CHECK ("effective_to" IS NULL OR "effective_to" > "effective_from");
ALTER TABLE "corp_rule_reference_list" ADD CONSTRAINT "corp_rule_reference_list_cited" CHECK (corp_rule_cited("citation_url", "citation_page", "citation_quote", "citation_date", "none_published", "none_published_reason", "sample"));
ALTER TABLE "corp_rule_reference_list" ADD CONSTRAINT "corp_rule_reference_list_dates" CHECK ("effective_to" IS NULL OR "effective_to" > "effective_from");
-- A value is empty only where it is not known (Sample or none published); a number is never negative.
ALTER TABLE "corp_rule_wage_threshold" ADD CONSTRAINT "corp_rule_wage_threshold_value" CHECK (("hourly_cents" IS NOT NULL OR "sample" OR "none_published") AND coalesce("hourly_cents", 0) >= 0);
ALTER TABLE "corp_rule_prevailing_wage" ADD CONSTRAINT "corp_rule_prevailing_wage_value" CHECK (("hourly_cents" IS NOT NULL OR "sample" OR "none_published") AND coalesce("hourly_cents", 0) >= 0);
ALTER TABLE "corp_rule_advertising" ADD CONSTRAINT "corp_rule_advertising_value" CHECK ((("min_consecutive_days" IS NOT NULL AND "window_days" IS NOT NULL) OR "sample" OR "none_published") AND coalesce("min_consecutive_days", 0) >= 0 AND coalesce("window_days", 0) >= 0
  AND ("channel_requirement" = 'REQUIRED' OR "channel_kind" IS NOT NULL));
ALTER TABLE "corp_rule_restriction" ADD CONSTRAINT "corp_rule_restriction_value" CHECK (("kind" = 'LOW_WAGE_CAP' OR ("cap_share_percent" IS NULL AND "small_employer_threshold" IS NULL))
  AND ("kind" = 'REFUSAL_TO_PROCESS' OR "cap_share_percent" IS NOT NULL OR "sample" OR "none_published") AND coalesce("cap_share_percent", 0) BETWEEN 0 AND 100 AND coalesce("small_employer_threshold", 0) >= 0);
ALTER TABLE "corp_rule_validity" ADD CONSTRAINT "corp_rule_validity_value" CHECK (("length" IS NOT NULL OR "sample" OR "none_published") AND coalesce("length", 1) > 0 AND 0 <= ALL ("reminder_days"));
ALTER TABLE "corp_rule_reference_list" ADD CONSTRAINT "corp_rule_reference_list_label" CHECK (length(btrim("code")) > 0 AND length(btrim("label")) > 0);

-- ------------------------------------------------------------------------------ the write wall (P-588 (1), the PF-15 pattern)
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON "corp_rule_set", "corp_rule_wage_threshold", "corp_rule_prevailing_wage", "corp_rule_advertising", "corp_rule_restriction", "corp_rule_validity", "corp_rule_reference_list" FROM xr_data;
GRANT SELECT, INSERT, UPDATE, DELETE ON "corp_rule_set", "corp_rule_wage_threshold", "corp_rule_prevailing_wage", "corp_rule_advertising", "corp_rule_restriction", "corp_rule_validity", "corp_rule_reference_list" TO xr_staff_bypass;
