// PF-F3 follow-up (R1.66; map row 66; P-624, Q6): the real ScanPort adapter on S3, AWS GuardDuty Malware Protection for S3.
// GuardDuty scans each object as it lands in the documents bucket (the plan is PF-F3g's, deploy/cdk, tagging on) and, when
// the scan ends, tags the object. This adapter reads that tag (S3 GetObjectTagging, through S3Files.tagsOf, the one place
// an object key is built) and never reads the file's bytes.
// What the tag says, per AWS's GuardDuty user guide, "How Malware Protection for S3 works"
// (https://docs.aws.amazon.com/guardduty/latest/ug/how-malware-protection-for-s3-gdu-works.html) and "Monitoring S3 object
// scans" (https://docs.aws.amazon.com/guardduty/latest/ug/monitoring-malware-protection-s3-scans-gdu.html), read on the
// Mac by Lead 23 on 5 Dec 2026 (docs.aws.amazon.com is blocked on the cloud network): the key is GuardDutyMalwareScanStatus;
// its values are NO_THREATS_FOUND, THREATS_FOUND, UNSUPPORTED (skipped: password-protected, archive limits, unsupported
// storage class), ACCESS_DENIED and FAILED; it is written only after the scan ends and only when tagging is on in the
// protection plan; it carries no threat name.
// Lead 23's ruling (5 Dec), the mapping:
//  * no GuardDuty tag yet → PENDING: still scanning, never served; the scan job looks again, and a file untagged for 10
//    minutes counts as the scanner down (part 5's alert);
//  * NO_THREATS_FOUND → CLEAN; nothing else is ever CLEAN (AG-9-21);
//  * THREATS_FOUND → INFECTED, named "Virus found (GuardDuty)" (the threat's own name needs GuardDuty's findings: a later
//    follow-up);
//  * UNSUPPORTED, ACCESS_DENIED, FAILED → ERROR, final: held (SCAN_PENDING) with an alert, no retries;
//  * any other value, the tag twice, an absent object, or an S3 refusal → ERROR (never CLEAN, never thrown).
// Who may write the tag: GuardDuty's own role (PF-F3g); the app's task role reads it only (s3:GetObjectTagging, deploy/cdk).
// The live check of one clean file and the EICAR file is the cloud window of 5 Dec (B195); CI uses the recorded fake S3.
import { FirmId } from "../../../../../ports/audit.ts";
import { FileKey } from "../../../../../ports/files.ts";
import type { ScanPort, ScanVerdict } from "../../../../../ports/scan.ts";

export const GUARDDUTY_TAG = "GuardDutyMalwareScanStatus";
export const GUARDDUTY_STATUS = Object.freeze({
  NO_THREATS_FOUND: "NO_THREATS_FOUND", THREATS_FOUND: "THREATS_FOUND", UNSUPPORTED: "UNSUPPORTED", ACCESS_DENIED: "ACCESS_DENIED", FAILED: "FAILED",
} as const);
/** Lead 23, 5 Dec: the name kept for a file GuardDuty found a threat in (plat_file.signature_name). */
export const GUARDDUTY_INFECTED_NAME = "Virus found (GuardDuty)";
/** The answers GuardDuty will not change by being asked again: held at once, with an alert. */
const FINAL: Readonly<Record<string, string>> = Object.freeze({ UNSUPPORTED: "guardduty_unsupported", ACCESS_DENIED: "guardduty_access_denied", FAILED: "guardduty_failed" });

export type TagSource = { tagsOf(firmId: string, key: string): Promise<{ key: string; value: string }[] | null> };

export class GuardDutyScan implements ScanPort {
  readonly kind = "guardduty" as const;
  constructor(private readonly store: TagSource) {}

  async scan(firmId: string, key: string): Promise<ScanVerdict> {
    const firm = FirmId.parse(firmId), k = FileKey.parse(key);
    let tags: { key: string; value: string }[] | null;
    try { tags = await this.store.tagsOf(firm, k); } catch { return { verdict: "ERROR", reason: "tags_unread" }; }
    if (!tags) return { verdict: "ERROR", reason: "not_found" };
    const ours = tags.filter((t) => t.key === GUARDDUTY_TAG);
    if (ours.length === 0) return { verdict: "PENDING" };
    if (ours.length > 1) return { verdict: "ERROR", reason: "guardduty_tag_twice" };
    const value = ours[0]!.value;
    if (value === GUARDDUTY_STATUS.NO_THREATS_FOUND) return { verdict: "CLEAN" };
    if (value === GUARDDUTY_STATUS.THREATS_FOUND) return { verdict: "INFECTED", name: GUARDDUTY_INFECTED_NAME };
    if (Object.hasOwn(FINAL, value)) return { verdict: "ERROR", reason: FINAL[value]!, final: true };
    return { verdict: "ERROR", reason: "guardduty_unknown_status" };
  }
}
