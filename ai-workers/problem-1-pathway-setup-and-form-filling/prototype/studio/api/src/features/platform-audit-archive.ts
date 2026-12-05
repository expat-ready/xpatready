// AUD-2 part 2 (R1.105): binds the write-once archive PF-11c's day-90 close writes first (CLOSURE_ARCHIVE): S3 with
// Object Lock in compliance mode when PLATFORM_AUDIT_ARCHIVE_BUCKET is set, else none (null), and the close then stops
// with firm_closure_blocked, never a silent pass. No route. Test: tests/check_aud2_s3_archive.ts.
import type { Feature } from "../features.ts";
import { auditArchiveOf } from "../platform/audit/write-once/s3.ts";
import { CLOSURE_ARCHIVE } from "./platform-firm-closure.ts";

export default {
  providers: [{ provide: CLOSURE_ARCHIVE, useFactory: () => auditArchiveOf() }],
} satisfies Feature;
