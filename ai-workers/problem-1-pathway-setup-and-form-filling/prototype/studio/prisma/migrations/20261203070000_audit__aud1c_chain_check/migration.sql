-- AUD-1c part 2 (map row 97, R1.97; SA-11-4, SA-11-6, SA-11 BR-2, NFR5-08): the audit-chain checker's state.
-- Additive: one new table, audit_chain_check, one row per chain (chain_key: a firm id, 'platform', 'sample:<workspace>',
-- or 'unsealed' for committed lines in no chain). It holds where the next 30-minute check starts (last_seq, last_hash),
-- whether the chain is intact and, on a break, the failing range and the first seq already alerted (one break, one
-- alert). It names a chain and seq numbers only, never a line's content. No existing table, row or function changes.
-- Our own table: forced row-level security with no policy, no grant for xr_data (the app role cannot read or change
-- it); the checker writes it on its named bypass use (job:platform.audit.chain_check and job:platform.audit.chain_full,
-- api/src/platform/audit/chain/checker.bypass.ts) as xr_staff_bypass, which reads past row-level security.
-- Rollback (as the migration's owner): DROP TABLE "audit_chain_check"; delete this folder's row from _prisma_migrations.
-- The checker then starts again from seq 1 of every chain on its next run (a full pass), which is safe.
CREATE TABLE "audit_chain_check" (
    "chain_key" TEXT NOT NULL,
    "last_seq" BIGINT NOT NULL DEFAULT 0,
    "last_hash" BYTEA NOT NULL,
    "intact" BOOLEAN NOT NULL DEFAULT true,
    "from_seq" BIGINT,
    "to_seq" BIGINT,
    "reason" TEXT,
    "alerted_from" BIGINT,
    "checked_at" TIMESTAMPTZ(6) NOT NULL,
    "full_at" TIMESTAMPTZ(6),
    CONSTRAINT "audit_chain_check_pkey" PRIMARY KEY ("chain_key")
);
ALTER TABLE "audit_chain_check" ADD CONSTRAINT "audit_chain_check_facts_set" CHECK (
  "chain_key" ~ '^(platform|unsealed|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|sample:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$'
  AND "last_seq" >= 0 AND octet_length("last_hash") = 32
  AND ("intact" = ("from_seq" IS NULL)) AND ("intact" = ("reason" IS NULL))
  AND ("reason" IS NULL OR "reason" IN ('gap', 'link', 'hash', 'head', 'unsealed')));
REVOKE ALL ON "audit_chain_check" FROM xr_data;
GRANT SELECT, INSERT, UPDATE ON "audit_chain_check" TO xr_staff_bypass;
ALTER TABLE "audit_chain_check" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_chain_check" FORCE ROW LEVEL SECURITY;
