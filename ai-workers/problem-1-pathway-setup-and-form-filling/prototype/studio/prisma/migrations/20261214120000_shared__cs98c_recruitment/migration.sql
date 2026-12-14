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

-- AddForeignKey
ALTER TABLE "corp_recruitment_channel" ADD CONSTRAINT "corp_recruitment_channel_firm_id_ad_location_id_fkey" FOREIGN KEY ("firm_id", "ad_location_id") REFERENCES "corp_employer_location"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- The ad's facts are a wage and hours, never below zero.
ALTER TABLE "corp_recruitment_channel" ADD CONSTRAINT "corp_recruitment_channel_ad_facts" CHECK (("ad_wage_minor" IS NULL OR "ad_wage_minor" >= 0) AND ("ad_hours_per_week" IS NULL OR ("ad_hours_per_week" > 0 AND "ad_hours_per_week" <= 168)));
