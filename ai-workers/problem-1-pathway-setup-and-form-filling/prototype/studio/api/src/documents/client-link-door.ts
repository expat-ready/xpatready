// CS-D1 part 2 (R1.64; QA-803, Lead 9's ruling: "a dropped upload resumes where it stopped" has no carve-out, so every
// door counts): a person's upload of a file for their own checklist line through their own link (C6.16's person link), on
// the platform's one upload rail (PF-F2), door CLIENT_LINK. The door says who may upload what; the rail keeps the bytes.
// The rules:
// 1. The session is the link's (features/case-document-door.ts LinkUploadsController, PersonLinks.signed: the session live, its link live, the person still on the case and an
//    adult), checked on every request by the route below; the rail keeps the link's id as the uploader, so another link,
//    a staff session or another firm gets 404 on the upload id. The person has read who sees their answers (BR-6), as
//    before any answer; until then 403 in words, nothing staged.
// 2. The line is the link's own: on the link's case and for the link's person (CaseChecklists.lineUploadTarget with the
//    link: anyone else's line, or another case's, is 404, nothing staged). The line is on the list now, its stage is
//    current, the version seen holds, the set member is one of the set, and it takes a file (Not requested, Requested or
//    Rejected); the case's platform firm is the session's (the route's, from the case).
// 3. The kinds and the 20 MB limit are the case doors' (PF-F4's checks on the rail).
// 4. With every byte in, the line is checked again and CS-D1t's "the PDF opens" runs, outside the rail's transaction;
//    onComplete stores the file on the line in it (CaseChecklists.storeOnLine, the multipart route's own code). The rail
//    runs it once per upload, so a repeated finish stores nothing twice.
import { noteFinishedUpload } from "../front-office/activity/client-acts.ts";
import { HttpException } from "@nestjs/common";
import { MAX_DOCUMENT_BYTES } from "../../../contracts/documents.ts";
import { CASE_FILE_KINDS, checkedCaseFile, type CaseChecklists, type LineTarget } from "../case-checklist.ts";
import { roleWords } from "../../../engine/runtime/case-checklist.ts";
import type { Db } from "../core.ts";
import type { UploadDoorRegistration } from "../platform/files/uploads/doors.ts";
import { lineBody, lineFor, lineTarget, worded } from "./staff-door.ts";

/** The CLIENT_LINK door's route (tus, every method), beside the link's own routes. */
export const LINK_UPLOADS_PATH = "/api/link/files/uploads";
export const READ_FIRST = "Read who sees your answers first (Before you start), then upload your documents. Nothing was stored.";

type Ready = { line: LineTarget; checked: Awaited<ReturnType<typeof checkedCaseFile>>; bytes: Uint8Array; role: string };

export function caseClientLinkDoor(d: { db: Db; checklists: CaseChecklists }): UploadDoorRegistration {
  /** Rule 2: the link (kept as the uploader) and its own line, when the case's platform firm is the session's. */
  const lineOf = async (firmId: string, linkId: string, lineId: unknown, body: ReturnType<typeof lineBody>) => {
    const link = await d.db.personLink.findUnique({ where: { id: linkId }, select: { caseId: true, subjectId: true, consentedAt: true } });
    if (!link) return null;
    if (!link.consentedAt) throw new HttpException({ title: "Read this first", status: 403, detail: READ_FIRST }, 403);
    return lineFor(d.db, d.checklists, firmId, { link }, lineId, body);
  };
  const ready = new WeakMap<object, Ready>();
  return {
    allowedKinds: CASE_FILE_KINDS,
    maxBytes: MAX_DOCUMENT_BYTES,
    keyOf: (t, uploadId) => `case-documents/${t.subjectId}/${uploadId}`,
    async authorize(ctx, meta) {
      const l = await lineOf(ctx.firmId, ctx.actorId, meta.lineId, lineBody(meta));
      return l ? lineTarget(l, meta, { linkId: ctx.actorId }) : null;
    },
    async check(bytes, file) {
      const line = await lineOf(file.firmId, file.target.linkId ?? "", file.target.lineId, lineBody(file.target));
      if (!line) throw new HttpException({ title: "Not found", status: 404, detail: "This document can no longer be uploaded through your link. Nothing was stored." }, 404);
      const checked = { ...(await worded(() => checkedCaseFile({ buffer: Buffer.from(bytes), originalname: file.name, mimetype: file.mediaType }))), name: file.name };
      ready.set(file.target, { line, checked, bytes, role: roleWords(line.person.role) });   // review N2: words, never the key
    },
    async onComplete(tx, file) {
      const r = ready.get(file.target);
      if (!r) throw new Error(`upload ${file.id}: the door's check did not run before its finish`);
      // The person, as their own link's answers name them (person-link.ts: `person:<subject>`, "The … (own link)").
      await worded(() => d.checklists.storeOnLine(tx, r.line, r.bytes, r.checked, { id: `person:${r.line.row.subjectId}`, name: `The ${r.role} (own link)` }, { key: file.key }));   // CS-D1 part 1: the rail's gated key
      if (file.target.linkId) noteFinishedUpload(file.target.linkId);   // CP1-ACTIVITY: the route logs it once the rail has answered
    },
  };
}
