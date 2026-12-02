// PF-F3 part 2a (R1.66): the scan gate's two refusals in words (the row: 409 "Still being checked", 410 "Removed: unsafe
// file"), in one place: the gate (gate.ts) and the S3 download links (s3-files.ts) both answer them. No imports.
export const STILL_CHECKING = { title: "Still being checked", detail: "This file is still being checked for viruses. Try again in a minute." } as const;
export const REMOVED_UNSAFE = { title: "Removed: unsafe file", detail: "The virus check found this file unsafe, so it cannot be opened. It is kept for the record." } as const;
