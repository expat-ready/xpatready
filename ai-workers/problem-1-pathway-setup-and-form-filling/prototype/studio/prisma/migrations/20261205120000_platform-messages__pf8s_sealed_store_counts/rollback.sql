-- Rollback of 20261205120000_platform-messages__pf8s_sealed_store_counts (PF-8s part 3). With the code before it, the sealed-store
-- report is blind on Amazon RDS again (S7 fails); nothing else calls this function.
DROP FUNCTION IF EXISTS platform_sealed_store_counts(text);
