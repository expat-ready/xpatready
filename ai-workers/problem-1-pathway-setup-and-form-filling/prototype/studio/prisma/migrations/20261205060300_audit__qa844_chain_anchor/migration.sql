-- QA-844 (map row 97, R1.97; SA-11-5, NFR5-08): the audit-chain anchor's state.
-- Additive: one new table, aud_chain_anchor, one row per anchored chain (chain_key: a firm id or 'platform'; a Sample
-- demo chain is never anchored). The anchors themselves are in the write-once archive (AUD-2c's Object Lock bucket),
-- which the job reads each run; this row only keeps the last anchored seq it saw (where the next listing starts, never
-- trusted for the check), the anchored seq of the mismatch the last run saw and when (information only: a mismatch is
-- alerted on every run it lasts, never de-duplicated here; cleared when the chain matches again) and when a failing
-- spell of archive steps was alerted (one alert, again each day it lasts; cleared by the next run whose archive steps
-- succeed).
-- It names a chain and seq numbers only, never a line's content. No existing table, row or function changes.
-- Our own table: forced row-level security with no policy, no grant for xr_data (the app role cannot read or change
-- it); the job writes it on its named bypass use (job:platform.audit.chain_anchor,
-- api/src/platform/audit/chain/anchor.bypass.ts) as xr_staff_bypass, which reads past row-level security.
-- Rollback (as the migration's owner): DROP TABLE "aud_chain_anchor"; delete this folder's row from _prisma_migrations.
-- The job then lists each chain's anchors from the archive whole again on its next run, which is safe; a mismatch
-- alerted before is raised once more.
CREATE TABLE "aud_chain_anchor" (
    "chain_key" TEXT NOT NULL,
    "anchored_seq" BIGINT NOT NULL DEFAULT 0,
    "mismatch_seq" BIGINT,
    "mismatch_at" TIMESTAMPTZ(6),
    "write_failed_at" TIMESTAMPTZ(6),
    "checked_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "aud_chain_anchor_pkey" PRIMARY KEY ("chain_key")
);
ALTER TABLE "aud_chain_anchor" ADD CONSTRAINT "aud_chain_anchor_facts_set" CHECK (
  "chain_key" ~ '^(platform|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$'
  AND "anchored_seq" >= 0 AND ("mismatch_seq" IS NULL OR "mismatch_seq" >= 1) AND (("mismatch_seq" IS NULL) = ("mismatch_at" IS NULL)));
REVOKE ALL ON "aud_chain_anchor" FROM xr_data;
GRANT SELECT, INSERT, UPDATE ON "aud_chain_anchor" TO xr_staff_bypass;
ALTER TABLE "aud_chain_anchor" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "aud_chain_anchor" FORCE ROW LEVEL SECURITY;
