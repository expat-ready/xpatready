// CS-D1u (R1.64 part 4) and CS-D1 part 2: the case side registers its STAFF and CLIENT_LINK upload doors
// (documents/staff-door.ts, documents/client-link-door.ts) on PF-F2's registry at start-up, here and not in
// platform-files.ts, so a suite that builds the rail's own feature (tests/check_pff2_uploads.ts) registers its own test
// door. A door registers once (UploadDoorTaken); a module without the rail registers nothing. The door reads no stored
// file: the rail hands its check the finished bytes.
// CS-D1 part 3 (DW9): both doors ask the person again when the virus check quarantines their file (documents/reupload-ask.ts).
// Moved word for word out of features/case-document-door.ts by CS-W3 part 4 (R1.3), so that file's case reads run only
// in requests (the link's routes); the doors' own checks run in the rail's request, and the ask in the scan job's firm.
import { Inject, Injectable, Optional, type OnModuleInit } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { CaseChecklists } from "../case-checklist.ts";
import { CaseDocuments } from "../case-documents.ts";
import { Db } from "../core.ts";
import { caseClientLinkDoor } from "../documents/client-link-door.ts";
import { askAgain } from "../documents/reupload-ask.ts";
import { caseStaffDoor } from "../documents/staff-door.ts";
import type { Feature } from "../features.ts";
import { UploadDoors } from "../platform/files/uploads/doors.ts";
import type { MessagePort } from "../../../ports/messages.ts";
import { MESSAGE_PORT } from "./platform-messages.ts";

@Injectable()
export class CaseStaffDoor implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: Db, @Inject(CaseDocuments) private readonly documents: CaseDocuments,
    @Inject(CaseChecklists) private readonly checklists: CaseChecklists,
    @Optional() @Inject(UploadDoors) private readonly doors?: UploadDoors,
    @Optional() @Inject(MESSAGE_PORT) private readonly msg?: MessagePort<Prisma.TransactionClient>) {}
  onModuleInit() {
    if (!this.doors) return;
    const onQuarantined = async (tx: Prisma.TransactionClient, e: Parameters<typeof askAgain>[1]) => { await askAgain(tx, e, this.msg, (s, t) => this.checklists.typeName(s, t), (s, l) => this.checklists.lineOpen(s, l)); };
    this.doors.register("STAFF", { ...caseStaffDoor({ db: this.db, documents: this.documents, checklists: this.checklists }), onQuarantined });
    // CS-D1 part 2: a person's own link uploads for their own checklist lines (documents/client-link-door.ts).
    this.doors.register("CLIENT_LINK", { ...caseClientLinkDoor({ db: this.db, checklists: this.checklists }), onQuarantined });
  }
}

export default { providers: [CaseStaffDoor] } satisfies Feature;
