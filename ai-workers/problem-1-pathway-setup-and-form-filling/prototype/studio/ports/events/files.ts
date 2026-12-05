// ports/events/files.ts — PF-F3 (R1.66; SA-8-36, AG-9-55): the platform's stored files. Its own file (P-785 (2)); imports
// only zod. tests/check_ports_events.ts keeps every name unique across the folder.
import { z } from "zod";

export const FILE_EVENT = {
  /** A stored file's scan found something: it is QUARANTINED, kept for the audit and never served. Written by the scan job
   *  in the transaction that quarantines it, once per file. The uploader's door reads it to ask again (AG-9-55: the client
   *  is asked automatically) and the firm's Owner is told (SA-8-36); both readers are later parts of PF-F3. */
  FILE_QUARANTINED: "file.quarantined",
} as const;

/** Ids and the door only: never the file's name, its bytes or a person's details. */
export const FileQuarantined = z.object({
  fileId: z.string().uuid(),
  firmId: z.string().uuid(),
  door: z.enum(["STAFF", "CLIENT_LINK", "CLIENT_PORTAL", "SUPPORT"]),
  key: z.string().max(300),
  signatureName: z.string().max(200),
});
export type FileQuarantined = z.infer<typeof FileQuarantined>;
