// PF-F3 part 6 (R1.66; map row 66; AG-9-55): a stored file's scan state in words. `FileStates.of(firmId, key, audience)`
// reads the firm's own plat_file by its FilesPort key, as that firm (PF-12's wall and its firm id both), and answers the
// state and its words for staff or the client (words.ts). A malformed key is 400; no such file in this firm (another
// firm's key, a file the platform wrote with no upload record) is 404, the same answer either way. Nothing else is read:
// no signature name, no size, no bytes.
// The staff route is GET /api/platform/files/state?key= (state-routes.ts). The client's route belongs to its door's
// module (the CLIENT_LINK route, CS-D1's lane): it calls this with "client".
import { HttpException, Inject, Injectable } from "@nestjs/common";
import type { PlatFileScanState } from "@prisma/client";
import { Db } from "../../../core.ts";
import { FileKey } from "../../../../../ports/files.ts";
import { withFirm } from "../../firm-scope.ts";
import { STATE_WORDS, stateFor, type ScanStateName, type StateAudience } from "./words.ts";

// Review nit 1: every stored state has words, and no words name a state that is not stored (a fifth state fails the type check).
const _everyStateWorded: Record<PlatFileScanState, string> = STATE_WORDS.staff satisfies Record<ScanStateName, string>;
const _noUnstoredState: Record<ScanStateName, PlatFileScanState> = { SCANNING: "SCANNING", SCAN_PENDING: "SCAN_PENDING", CLEAN: "CLEAN", QUARANTINED: "QUARANTINED" };
void _everyStateWorded; void _noUnstoredState;

export type FileStateAnswer = { key: string; state: ScanStateName | "UPLOADED" | "NOT_ACCEPTED"; words: string };

@Injectable()
export class FileStates {
  constructor(@Inject(Db) private readonly db: Db) {}

  async of(firmId: string, key: unknown, audience: StateAudience): Promise<FileStateAnswer> {
    const k = FileKey.safeParse(typeof key === "string" ? key.trim() : key);
    if (!k.success) throw new HttpException({ title: "Request refused", detail: "Give the file's key: lower-case path segments, at most 300 characters." }, 400);
    const row = await withFirm(firmId, () => this.db.platFile.findFirst({ where: { firmId, key: k.data }, select: { scanState: true } }));
    if (!row) throw new HttpException({ title: "Not found", detail: "No such file." }, 404);
    const state: ScanStateName = row.scanState;
    return { key: k.data, state: stateFor(state, audience), words: STATE_WORDS[audience][state] };
  }
}
