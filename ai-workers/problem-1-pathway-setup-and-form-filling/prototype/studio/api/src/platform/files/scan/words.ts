// PF-F3 part 2a (R1.66): the scan gate's two refusals in words (the row: 409 "Still being checked", 410 "Removed: unsafe
// file"), in one place: the gate (gate.ts) and the S3 download links (s3-files.ts) both answer them. No imports.
// FILE-PROBLEMS (QA-893 follow-up): each refusal carries its problem type, so every path that answers it (the gate's
// HttpException, the S3 link's answer) says the same type and a reader matches the type, never the words.
export const STILL_CHECKING = { type: "https://expatready.local/problems/file-still-checking", title: "Still being checked", detail: "This file is still being checked for viruses. Try again in a minute." } as const;
export const REMOVED_UNSAFE = { type: "https://expatready.local/problems/file-removed-unsafe", title: "Removed: unsafe file", detail: "The virus check found this file unsafe, so it cannot be opened. It is kept for the record." } as const;

// PF-F3 part 6 (R1.66; AG-9-55, SA8-D2, AG19-D53): the words a file's scan state shows, by who looks. Staff: "Checking for
// viruses…" until the scan is clean (a scanner that does not answer leaves it there: AG-9-55, "files stay in Checking…"),
// then "Clean"; an infected file "Removed — infected file". The client: "Uploaded ✓" at once (AG-9-55), and for an
// infected file "This file could not be accepted" (the row's batch 5 words for the uploader; AG-9-55: asked to upload
// again). The client is never told a file is being checked, nor its signature name.
export type ScanStateName = "SCANNING" | "SCAN_PENDING" | "CLEAN" | "QUARANTINED";
export type StateAudience = "staff" | "client";
export const STATE_WORDS = {
  staff: { SCANNING: "Checking for viruses…", SCAN_PENDING: "Checking for viruses…", CLEAN: "Clean", QUARANTINED: "Removed — infected file" },
  client: { SCANNING: "Uploaded ✓", SCAN_PENDING: "Uploaded ✓", CLEAN: "Uploaded ✓", QUARANTINED: "This file could not be accepted" },
} as const satisfies Record<StateAudience, Record<ScanStateName, string>>;
/** The state a person may see: staff the stored one; the client only UPLOADED or NOT_ACCEPTED. */
export const stateFor = (state: ScanStateName, audience: StateAudience) =>
  audience === "staff" ? state : state === "QUARANTINED" ? "NOT_ACCEPTED" as const : "UPLOADED" as const;
