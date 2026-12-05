Entry points: AUD-2 part 2: `platform-audit-archive.ts` provides `CLOSURE_ARCHIVE` (PF-11c's write-once archive): S3AuditArchive when PLATFORM_AUDIT_ARCHIVE_BUCKET is set, else null.
Tests: `tests/check_aud2_s3_archive.ts`
