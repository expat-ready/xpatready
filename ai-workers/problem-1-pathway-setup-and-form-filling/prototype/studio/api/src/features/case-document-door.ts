// CS-D1u (R1.64 part 4) and CS-D1 part 2: the case side registers its STAFF and CLIENT_LINK upload doors
// (documents/staff-door.ts, documents/client-link-door.ts; the client link's route too) on PF-F2's registry at
// start-up, here and not in platform-files.ts, so a suite that builds the rail's own feature (tests/check_pff2_uploads.ts)
// registers its own test door. A door registers once (UploadDoorTaken); a module without the rail registers nothing.
// The door reads no stored file: the rail hands its check the finished bytes.
// CS-D1 part 3 (DW9): both doors ask the person again when the virus check quarantines their file (documents/reupload-ask.ts),
// and the person's own link reads their own documents (GET /api/link/documents) for the link page's uploads.
import { All, Controller, Get, Headers, HttpException, Inject, Injectable, Optional, Req, Res, UseGuards, type OnModuleInit } from "@nestjs/common";
import type { Request, Response } from "express";
import { CaseChecklists } from "../case-checklist.ts";
import { CaseDocuments } from "../case-documents.ts";
import { Db, OpenRead } from "../core.ts";
import { firmIdByKey } from "../firms.ts";
import { LinkOnlyGuard, PersonLinks } from "../person-link.ts";
import { RAIL_OFF_WORDS, UploadRail } from "../platform/files/uploads/rail.ts";
import { caseClientLinkDoor, LINK_UPLOADS_PATH } from "../documents/client-link-door.ts";
import { caseStaffDoor } from "../documents/staff-door.ts";
import { askAgain } from "../documents/reupload-ask.ts";
import { MESSAGE_PORT } from "./platform-messages.ts";
import type { MessagePort } from "../../../ports/messages.ts";
import type { Prisma } from "@prisma/client";
import { READ_FIRST } from "../documents/client-link-door.ts";
import type { Feature } from "../features.ts";
import { UploadDoors } from "../platform/files/uploads/doors.ts";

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

/** CS-D1 part 2, client-link-door.ts rule 1: the link's session, then the rail as the CLIENT_LINK door (the case's platform firm, the link as uploader). */
@OpenRead("CS-D1 part 2: a person's own link uploads through the rail's CLIENT_LINK door: its own guard and session (LinkOnlyGuard, PersonLinks.signed)")
@UseGuards(LinkOnlyGuard)
@Controller("api/link/files/uploads")
export class LinkUploadsController {
  constructor(@Inject(PersonLinks) private readonly links: PersonLinks, @Inject(Db) private readonly db: Db, @Optional() @Inject(UploadRail) private readonly rail?: UploadRail) {}

  @All(["", "*rest"])
  async upload(@Req() req: Request, @Res() res: Response): Promise<void> {
    const words = (status: number, detail: string) => { res.status(status).setHeader("Tus-Resumable", "1.0.0"); res.type("text/plain; charset=utf-8").send(`${detail}\n`); };
    if (!this.rail) return words(503, RAIL_OFF_WORDS);
    let link: { id: string; caseId: string };
    try { link = (await this.links.signed(req.headers.authorization)).link; }
    catch (e) {
      const r = e instanceof HttpException ? e.getResponse() as { detail?: string } | string : null;
      return words(e instanceof HttpException ? e.getStatus() : 401, typeof r === "object" && r?.detail ? r.detail : typeof r === "string" ? r : "Your session ended: open your link again.");
    }
    const c = await this.db.case.findUnique({ where: { id: link.caseId }, select: { firmKey: true } });
    const firmId = c?.firmKey ? await firmIdByKey(this.db, c.firmKey) : null;
    if (!firmId) return words(404, "Not found");
    await this.rail.handle({ firmId, door: "CLIENT_LINK", actorId: link.id }, req, res, LINK_UPLOADS_PATH);
  }
}

/** CS-D1 part 3: the person's own checklist lines through their own link (CaseChecklists.forLink), once they have read
 *  who sees their answers (403 in words before). */
@OpenRead("CS-D1 part 3: a person's own documents through their own link: its own guard and session (LinkOnlyGuard, PersonLinks.signed)")
@UseGuards(LinkOnlyGuard)
@Controller("api/link/documents")
export class LinkDocumentsController {
  constructor(@Inject(PersonLinks) private readonly links: PersonLinks, @Inject(CaseChecklists) private readonly checklists: CaseChecklists) {}
  @Get()
  async mine(@Headers("authorization") auth?: string) {
    const { link } = await this.links.signed(auth);
    if (!link.consentedAt) throw new HttpException({ title: "Read this first", status: 403, detail: READ_FIRST.replace(" Nothing was stored.", "") }, 403);
    return this.checklists.forLink(link);
  }
}

export default { controllers: [LinkUploadsController, LinkDocumentsController], providers: [CaseStaffDoor] } satisfies Feature;
