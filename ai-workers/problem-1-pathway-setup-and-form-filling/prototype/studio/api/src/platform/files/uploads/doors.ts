// PF-F2 part 1 (map row 64; batch 5): UploadDoorPort, the one place an upload door says who may upload, which kinds it
// takes, where the finished file is kept and what happens once it is stored. The platform owns the rail (tus, the firm
// wall, PF-F4's checks, FilesPort, plat_file); a module registers its door here and never touches the rail itself. The
// case side registers its doors in CS-D1 (staff upload, the client's checklist upload); nothing in part 1 does.
import type { Prisma } from "@prisma/client";
import { FileKey } from "../../../../../ports/files.ts";
import type { HoldSubject } from "../../../../../ports/legal-hold.ts";
import type { FileQuarantined } from "../../../../../ports/events/files.ts";
import type { FileKind } from "../file-type.ts";

/** The four doors (batch 2, amendment 4); plat_file_door_check lists the same four. */
export const UPLOAD_DOORS = ["STAFF", "CLIENT_LINK", "CLIENT_PORTAL", "SUPPORT"] as const;
export type UploadDoor = (typeof UPLOAD_DOORS)[number];

/** Who is uploading, taken from the session by the route, never from the request's words. `door` is the door the session
 *  may use (a staff session: STAFF); an upload naming another door answers 404. */
export type UploadContext = { firmId: string; door: UploadDoor; actorId: string };

/** The door's target: what the file is for (for a case door, the case and the checklist line or document type), built by
 *  the door's `authorize` from the tus metadata and kept with the upload. `personId` and `caseId`, when given, are what the
 *  expiry cleanup asks LegalHoldPort about. Values are strings (tus metadata). */
export type UploadTarget = Readonly<Record<string, string>> & { personId?: string; caseId?: string };

/** A stored upload, as the door's hooks see it (the plat_file row). */
export type UploadedFile = { id: string; firmId: string; key: string; door: UploadDoor; sha256: string; sizeBytes: number; mediaType: string; target: UploadTarget; name: string };

/** PF-F3 part 1: a stored file as the scan job knows it (the plat_file row). The upload's target and name lived in tus's
 *  record of the upload, which is gone by then; a door finds its own record of the file by its id or key (onComplete
 *  wrote it). */
export type ScannedFile = Omit<UploadedFile, "target" | "name">;

export type UploadDoorRegistration = {
  /** May this person upload this file here? The target to keep, or null (the upload answers 404, nothing is staged). Runs
   *  once, when the upload is created; every later request checks the session's firm and person against what was kept. */
  authorize(ctx: UploadContext, meta: Readonly<Record<string, string | null>>): Promise<UploadTarget | null>;
  /** The kinds this door takes (PF-F4's names); at least one. */
  allowedKinds: readonly FileKind[];
  /** CS-D1u: the door's own size limit in bytes, under PF-F4's (a case door keeps its 20 MB): checked on the declared
   *  Upload-Length at creation (413, nothing staged) and on the bytes at the finish. */
  maxBytes?: number;
  /** CS-D1u (review round 1 on #3698): the door's own checks on the finished bytes (a PDF that opens, access still held),
   *  after PF-F4's and before anything is stored, outside any transaction. A throw is the answer: a refusal (4xx) removes
   *  the staging copy and stores nothing; a 5xx (try again) keeps the upload for a retry. */
  check?(bytes: Uint8Array, file: { firmId: string; name: string; mediaType: string; target: UploadTarget }): Promise<void>;
  /** The FilesPort key (firm-relative) the finished file is stored under; the upload id is unique. */
  keyOf(target: UploadTarget, uploadId: string): string;
  /** In the transaction that writes plat_file: the door's own record of the file. A throw rolls the row back. */
  onComplete?(tx: Prisma.TransactionClient, file: UploadedFile): Promise<void>;
  /** PF-F3 calls it in the scan job's transaction, once, only for a file the scan found CLEAN (never for a quarantined
   *  one); it only makes the file ready to review (#1877 Q1). A throw rolls the CLEAN back (the file stays waiting). */
  onClean?(tx: Prisma.TransactionClient, file: ScannedFile): Promise<void>;
  /** PF-F3 part 4 (AG-9-21): the uploader's door is told, with the file.quarantined event's own payload, in the scan job's
   *  transaction that quarantines the file and writes that event, once, only for a QUARANTINED file (never a clean one), so
   *  the door can ask for the file again. A throw rolls the quarantine back (the file stays waiting; the job retries). */
  onQuarantined?(tx: Prisma.TransactionClient, event: FileQuarantined): Promise<void>;
};

/** PF-F3 part 2a (break B1 on #4610): the top folders upload doors keep their files in, process-wide. The rail stores a
 *  file's bytes before it writes its plat_file row (and keeps them for a retry when the door's onComplete fails with a
 *  5xx), so for a moment, or until the retry, an upload has bytes and no row. The scan gate treats a file with no row in
 *  one of these folders as still being checked, never as a file the platform wrote. A folder is recorded when a door
 *  registers (its keyOf, asked once with an empty target) and again each time the rail works out a key (keyFor). */
const UPLOAD_ROOTS = new Set<string>();
const rootOf = (key: string) => key.split("/")[0]!;
/** True when `key` lies in a folder an upload door keeps its files in. */
export function isUploadKey(key: string): boolean { return UPLOAD_ROOTS.has(rootOf(key)); }

export class UploadDoorTaken extends Error {
  constructor(door: string) { super(`upload door ${door} is already registered (one registration per door)`); this.name = "UploadDoorTaken"; }
}

/** UploadDoorPort's one adapter: a registry in the API process. */
export class UploadDoors {
  readonly #doors = new Map<UploadDoor, Readonly<UploadDoorRegistration>>();

  register(door: UploadDoor, reg: UploadDoorRegistration): void {
    if (!(UPLOAD_DOORS as readonly string[]).includes(door)) throw new Error(`upload door ${String(door)}: one of ${UPLOAD_DOORS.join(", ")}`);
    if (this.#doors.has(door)) throw new UploadDoorTaken(door);
    if (!reg.allowedKinds.length) throw new Error(`upload door ${door}: allow at least one kind`);
    this.#doors.set(door, Object.freeze({ ...reg, allowedKinds: Object.freeze([...reg.allowedKinds]) }));
    try { UPLOAD_ROOTS.add(rootOf(FileKey.parse(reg.keyOf({}, "0".repeat(32))))); } catch { /* a keyOf that needs a target: recorded at its first keyFor */ }
  }

  get(door: string | null | undefined): Readonly<UploadDoorRegistration> | undefined {
    return typeof door === "string" ? this.#doors.get(door as UploadDoor) : undefined;
  }

  /** The door's key, checked as a FilesPort key (a door cannot reach outside its firm's folder). */
  keyFor(door: UploadDoor, target: UploadTarget, uploadId: string): string {
    const key = FileKey.parse(this.#doors.get(door)!.keyOf(target, uploadId));
    UPLOAD_ROOTS.add(rootOf(key));   // before the rail stores a byte under it (break B1)
    return key;
  }
}

/** What the expiry cleanup asks LegalHoldPort about: the firm always (a FIRM hold), and the target's person and case. */
export function holdSubjectsOf(target: UploadTarget): HoldSubject[] {
  return [{ kind: "FIRM" }, ...(target.personId ? [{ kind: "PERSON" as const, id: target.personId }] : []), ...(target.caseId ? [{ kind: "CASE" as const, id: target.caseId }] : [])];
}
