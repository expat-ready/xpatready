-- CS-98c part 1 (R1.80; AG-17-32, BR-2): the ad as posted on a recruitment channel, where it differs from the job's
-- details (null = pre-filled from the job, the same), and the one duties tick. Additive: four columns on
-- corp_recruitment_channel (with an index for the key); the ad's location is one of the same firm's employer locations (a composite key).
-- AlterTable
ALTER TABLE "corp_recruitment_channel" ADD COLUMN     "ad_hours_per_week" DECIMAL(5,2),
ADD COLUMN     "ad_location_id" UUID,
ADD COLUMN     "ad_wage_minor" INTEGER,
ADD COLUMN     "duties_match" BOOLEAN;

-- CreateIndex
CREATE INDEX "corp_recruitment_channel_firm_id_ad_location_id_idx" ON "corp_recruitment_channel"("firm_id", "ad_location_id");

-- The key and the CHECK read every existing row (to validate it), so they run in PF-8b F7's one shape (as
-- 20261211053000_shared__sa1_country's keys): a runner that is neither superuser nor BYPASSRLS lifts FORCE on the walled
-- tables inside this statement and puts it back at its end. The ad's facts are a wage and hours, never below zero.
DO $$
DECLARE t text; lifted text[] := '{}'; walls text[] := ARRAY['corp_recruitment_channel', 'corp_employer_location']; gated text[] := '{}';
BEGIN
  IF NOT (SELECT pf8b_role.rolsuper OR pf8b_role.rolbypassrls FROM pg_roles pf8b_role WHERE pf8b_role.rolname = current_user) THEN
    EXECUTE (SELECT 'LOCK TABLE ' || string_agg(format('%I', pf8b_w), ', ') || ' IN ACCESS EXCLUSIVE MODE' FROM unnest(walls) pf8b_w);
    SELECT coalesce(array_agg(pf8b_c.relname::text ORDER BY pf8b_c.relname), '{}') INTO lifted FROM pg_class pf8b_c
      WHERE pf8b_c.relnamespace = 'public'::regnamespace AND pf8b_c.relname = ANY (walls) AND pf8b_c.relforcerowsecurity;
    FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I NO FORCE ROW LEVEL SECURITY', t); END LOOP;
    SELECT coalesce(array_agg(pf8b_g.tgrelid::regclass::text ORDER BY 1), '{}') INTO gated FROM pg_trigger pf8b_g
      WHERE pf8b_g.tgname = '0_pf12_firm_first' AND pf8b_g.tgenabled = 'O' AND pf8b_g.tgrelid::regclass::text = ANY (walls);
    FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I DISABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  END IF;
  ALTER TABLE "corp_recruitment_channel" ADD CONSTRAINT "corp_recruitment_channel_firm_id_ad_location_id_fkey" FOREIGN KEY ("firm_id", "ad_location_id") REFERENCES "corp_employer_location"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
  ALTER TABLE "corp_recruitment_channel" ADD CONSTRAINT "corp_recruitment_channel_ad_facts" CHECK (("ad_wage_minor" IS NULL OR "ad_wage_minor" >= 0) AND ("ad_hours_per_week" IS NULL OR ("ad_hours_per_week" > 0 AND "ad_hours_per_week" <= 168)));
  FOREACH t IN ARRAY gated LOOP EXECUTE format('ALTER TABLE %I ENABLE TRIGGER "0_pf12_firm_first"', t); END LOOP;
  FOREACH t IN ARRAY lifted LOOP EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t); END LOOP;
END $$;
