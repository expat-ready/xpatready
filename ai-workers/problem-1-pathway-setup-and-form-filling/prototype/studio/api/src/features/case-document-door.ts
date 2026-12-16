// CS-D1 part 2 (R1.64): the client link's upload route for the CLIENT_LINK door (documents/client-link-door.ts) on
// PF-F2's rail. CS-D1 part 3 (DW9): the person's own link reads their own documents (GET /api/link/documents) for the
// link page's uploads. The doors' start-up registration (CS-D1u, CS-D1 part 2) is features/case-upload-doors.ts (moved
// there word for word by CS-W3 part 4, R1.3), so this file's case reads run only in the link's requests.
import { All, Controller, Get, Headers, HttpException, Inject, Optional, Req, Res, UseGuards } from "@nestjs/common";
import type { Request, Response } from "express";
import { CaseChecklists } from "../case-checklist.ts";
import { Db, OpenRead } from "../core.ts";
import { firmIdByKey } from "../firms.ts";
import { LinkOnlyGuard, PersonLinks } from "../person-link.ts";
import { RAIL_OFF_WORDS, UploadRail } from "../platform/files/uploads/rail.ts";
import { LINK_UPLOADS_PATH, READ_FIRST } from "../documents/client-link-door.ts";
import type { Feature } from "../features.ts";
import { countingFinishedUploads, linkAct, logClientAct } from "../front-office/activity/client-acts.ts";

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
    let link: { id: string; caseId: string; firmId: string | null; subjectId: string }, role: string;
    try { const sig = await this.links.signed(req.headers.authorization); link = sig.link; role = sig.person.role; }
    catch (e) {
      const r = e instanceof HttpException ? e.getResponse() as { detail?: string } | string : null;
      return words(e instanceof HttpException ? e.getStatus() : 401, typeof r === "object" && r?.detail ? r.detail : typeof r === "string" ? r : "Your session ended: open your link again.");
    }
    const c = await this.db.case.findUnique({ where: { id: link.caseId }, select: { firmKey: true } });
    const firmId = c?.firmKey ? await firmIdByKey(this.db, c.firmKey) : null;
    if (!firmId) return words(404, "Not found");
    // CP1-ACTIVITY: each upload this request finished (its file stored on the line, the rail's transaction committed)
    // leaves one UPLOAD act (fire-and-forget); a refused or unfinished one, or a rail that threw, leaves none.
    const rail = this.rail;
    const finished = await countingFinishedUploads(() => rail.handle({ firmId, door: "CLIENT_LINK", actorId: link.id }, req, res, LINK_UPLOADS_PATH));
    if (res.statusCode < 400) for (let n = finished; n > 0; n--) logClientAct(this.db, linkAct(this.db, link, role, "UPLOAD"), "UPLOAD", "link");
  }
}

/** CS-D1 part 3: the person's own checklist lines through their own link (CaseChecklists.forLink), once they have read
 *  who sees their answers (403 in words before). */
@OpenRead("CS-D1 part 3: a person's own documents through their own link: its own guard and session (LinkOnlyGuard, PersonLinks.signed)")
@UseGuards(LinkOnlyGuard)
@Controller("api/link/documents")
export class LinkDocumentsController {
  constructor(@Inject(PersonLinks) private readonly links: PersonLinks, @Inject(CaseChecklists) private readonly checklists: CaseChecklists, @Inject(Db) private readonly db: Db) {}
  @Get()
  async mine(@Headers("authorization") auth?: string) {
    const { link, person } = await this.links.signed(auth);
    if (!link.consentedAt) throw new HttpException({ title: "Read this first", status: 403, detail: READ_FIRST.replace(" Nothing was stored.", "") }, 403);
    const out = await this.checklists.forLink(link);
    // CP1-ACTIVITY: the documents list, once it is answered (fire-and-forget).
    logClientAct(this.db, linkAct(this.db, link, person.role, "VIEW_DOCUMENT"), "VIEW_DOCUMENT", "link");
    return out;
  }
}

export default { controllers: [LinkUploadsController, LinkDocumentsController] } satisfies Feature;
