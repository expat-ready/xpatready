// C6.4 (M3-B, runtime lane; P-171; M3 case view r5c "checklist per person"): a case's document checklist, one list per
// person, from its pinned release's requirements and rechecked against the case's answers on every read.
// The case officer reads it; a client and configuration people do not (deny by default, as runtime.ts). Every
// combination's list is worked out from its release (M3-S4, P-425). Sample until the immigration expert confirms. US$0.
// Storage slice (M3-C; SI-14 stand-in for the team's storage): a line the person needs is kept as a checklist_line row
// (written on read, so it keeps its id and state when the answers take it away and bring it back); the officer requests
// it, the officer or the case's client uploads it (the file is the person's: case_document), or the officer marks it Not
// applicable with a reason. A line that was requested, has a file or is Not applicable stays on the person's list when
// the answers no longer call for it (kept), so nothing asked for or received silently disappears. Audit lines name the
// document type, the person's role and the case by its short id, never a file's contents (RT-17).
import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Inject, Injectable, Optional, Param, Post, UploadedFiles, UseGuards, UseInterceptors, type CanActivate, type ExecutionContext } from "@nestjs/common";
import { AnyFilesInterceptor } from "@nestjs/platform-express";
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { join } from "node:path";
import { HttpException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { problemFromZod } from "../../contracts/programs.ts";
import { ACCEPT_FROM, AddOther, ChangeProviders, MAX_DOCUMENT_BYTES, MISSING_STATES, REJECT_FROM, Reject, NOT_APPLICABLE_FROM, NotApplicable, REQUEST_DUE_DAYS, REQUEST_FROM, RequestAll, RequestLine, SeenVersion, STATE_WORDS, UPLOAD_FROM, WAIVE_FROM, Waive, type LineState, type StoredDocument } from "../../contracts/documents.ts";
import { candidatesOf, caseChecklist, chosenProviders, mayProvide, roleWords, type PersonLine } from "../../engine/runtime/case-checklist.ts";
import { fmtDate, onFileFrom } from "../../engine/runtime/stages.ts";
import { readSpec } from "./routes-data.ts";
import { lineKeys, pickMember, setMet, setStatus, type SetStatus } from "../../engine/document-sets.ts";
import { checkValue, knownOf } from "../../engine/runtime/case.ts";
import { actorOf, Audit, CaseRead, Db, fail, PY, STUDIO, type Actor } from "./core.ts";
import { familyAct, logClientAct } from "./front-office/activity/client-acts.ts";
import { noCaseDutyWords, privateWords, Runtime, type Reached } from "./runtime.ts";
import { caseName, releaseLabel } from "../../contracts/runtime.ts";
import { LINK_FILE_WORDS, type LinkDocuments } from "../../contracts/person-link.ts";
import { CASE_KINDS } from "./documents/case-kinds.ts";
import { CaseFiles, readCaseFile, withScannedCaseFile } from "./documents/store.ts";
import { ScanJob } from "./platform/files/scan/scan-job.ts";
import type { FilesPort } from "../../ports/files.ts";
import { checkFile, KINDS, NOTHING_STORED, SCRIPTS_FLAG, type Checked, type FileKind, type RefusalReason } from "./platform/files/file-type.ts";
import { flagsOf, translationLines, type DocFlags, type TranslationLine } from "./case-document-flags.ts"; // CS-D7
import type { SnapTypeDefaults } from "../../engine/snapshot.ts";
import { DocumentReceivedPayload, DocumentRequestedPayload, EVENT } from "../../ports/events.ts";   // AG9-REQUEST, AG11-DOCCHASE
import type { MessagePort } from "../../ports/messages.ts";
import { normaliseAddress } from "../../ports/consent.ts";
import { logPort } from "./platform/observability/log.ts";
import { systemClock, type ClockPort } from "../../ports/clock.ts";   // AG9-REQUEST: the firm's today (P-607)
import { deadlineDay } from "./case-stages.ts";
/** features/platform-messages.ts's MESSAGE_PORT, by its global name: importing that file loads the platform's settings at
 *  import, which a unit test of this file (no environment) must not need. */
const MESSAGE_PORT = Symbol.for("platform.MessagePort");

type H = string | undefined;
type Upload = { fieldname?: string; originalname?: string; mimetype?: string; buffer?: Buffer; size?: number };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const short = (id: string) => id.slice(0, 8);
/** CS-D1 part 2: a person's own link (C6.16), reaching only its case and its person's lines (the CLIENT_LINK door). */
export type LinkHolder = { link: { caseId: string; subjectId: string } };
/** CS-D1 part 3 (AG-9-20, AG-9-21, AG-9-55): a rail file's scan state and the words staff read for it; the client's
 *  own words are CLIENT_SCAN_WORDS (CP1-UPLOAD-STATE: checking until the scan answers, then sent or removed). */
export type ScanState = "SCANNING" | "SCAN_PENDING" | "CLEAN" | "QUARANTINED";
export const SCAN_WORDS: Record<ScanState, string> = { SCANNING: "Checking for viruses…", SCAN_PENDING: "Checking for viruses…", CLEAN: "Checked", QUARANTINED: "Removed — infected file" };
export const CLIENT_SCAN_WORDS: Record<ScanState, string> = { SCANNING: LINK_FILE_WORDS.checking, SCAN_PENDING: LINK_FILE_WORDS.checking, CLEAN: LINK_FILE_WORDS.sent, QUARANTINED: LINK_FILE_WORDS.removed };
/** CS-D1 part 2: a checklist line a file may be stored on (CaseChecklists.lineUploadTarget). */
export type LineTarget = Awaited<ReturnType<CaseChecklists["lineUploadTarget"]>>;
/** A checklist line as the API answers it: the derived line with its stored id, state and documents (M3-CONTRACT C6.4). */
export type StoredLine = Omit<PersonLine, "state" | "documents"> & { state: LineState; state_words: string; state_reason: string | null; state_by: string | null; state_at: string | null;
  version: number; documents: (StoredDocument & { flags?: DocFlags; scan?: ScanState; scan_words?: string })[]; kept: boolean; derived_id: string;
  /** AG9-REQUEST: the date the latest request asks for it by (YYYY-MM-DD), else null; `other`: an "Other" line the
   *  officer named for this person (AG-9-63). */
  due_on: string | null; other: boolean;
  /** CS-D7 (map row 70): the warnings its current files' flags give (expired, too old): never a block. */
  flag_warnings: string[];
  /** C6.15: on a line with a substitute set, whether the person's current files meet it, by member, in words. */
  set_status: SetStatus | null;
  /** C6.14 BR-6: the officer's last change of providers on a shared line (also a return to the defaults), else null. */
  providers_change: { reason: string; by: string | null; at: string | null; defaults: boolean } | null };
const setStatusOf = setStatus;

/** Multipart file names arrive read as latin1 (busboy's default): a UTF-8 name is read back as UTF-8 when its bytes are
 *  valid UTF-8, so "Паспорт.pdf" is kept as typed (break M2); a real latin1 name stays as it is. */
export function utf8Name(name: string | undefined): string {
  const raw = String(name ?? "");
  if (![...raw].every((ch) => ch.charCodeAt(0) < 256)) return raw;
  const back = Buffer.from(raw, "latin1").toString("utf8");
  return back.includes("\uFFFD") ? raw : back;
}
/** CS-D1t (R1.67): the kinds the case side's two upload doors take today, in one list (widening it is its own row). */
export const CASE_FILE_KINDS: readonly FileKind[] = ["pdf", "jpeg", "png"];
const REFUSAL_STATUS: Record<RefusalReason, HttpStatus> = { TOO_LARGE: HttpStatus.PAYLOAD_TOO_LARGE, TOO_MANY_PIXELS: HttpStatus.PAYLOAD_TOO_LARGE,
  NOT_ALLOWED_TYPE: HttpStatus.UNSUPPORTED_MEDIA_TYPE, ZIP: HttpStatus.UNSUPPORTED_MEDIA_TYPE, MACROS: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
  EMPTY: HttpStatus.BAD_REQUEST, DAMAGED: HttpStatus.BAD_REQUEST };
/** CS-D1t (R1.67): does the PDF open, whole? PF-F4's check reads no PDF structure (that needs a parser), so the reader
 *  the app already has (pypdf, as the form library's upload check) reads it in its own process, from the bytes on its
 *  input (nothing is on disk yet): tools/check_pdf_opens.py says what it checks. "damaged": it does not open. "locked":
 *  it needs a password, so its pages cannot be read. "unchecked": no verdict, which is not the file's fault: the reader
 *  could not be run, did not end in 20 s, or too many files are already waiting to be read. */
export type PdfRead = "opens" | "damaged" | "locked" | "unchecked";
const PDF_READ_MS = 20_000;
/** Break M2: at most this many readers at once (each may take 1 GB), and this many uploads waiting for one. */
export const PDF_READERS = 2, PDF_READERS_WAITING = 8;
let reading = 0;
const waiting: (() => void)[] = [];
export async function pdfOpens(bytes: Uint8Array, py: string = PY, ms: number = PDF_READ_MS): Promise<PdfRead> {
  if (reading >= PDF_READERS) {
    if (waiting.length >= PDF_READERS_WAITING) return "unchecked";
    await new Promise<void>((go) => waiting.push(go));   // the reader that ends hands its place on
  } else reading++;
  try { return await readPdf(bytes, py, ms); }
  finally { const next = waiting.shift(); if (next) next(); else reading--; }
}
function readPdf(bytes: Uint8Array, py: string, ms: number): Promise<PdfRead> {
  return new Promise((resolve) => {
    let out = "", done = false;
    const end = (r: PdfRead) => { if (!done) { done = true; clearTimeout(timer); resolve(r); } };
    const child = spawn(py, ["-I", join(STUDIO, "tools", "check_pdf_opens.py")], { stdio: ["pipe", "pipe", "ignore"] });
    // Break m1: a read that does not end in time is no verdict on the file (a sound, very large PDF is not "damaged").
    const timer = setTimeout(() => { child.kill("SIGKILL"); end("unchecked"); }, ms);
    child.on("error", () => end("unchecked"));
    child.stdin.on("error", () => { /* the reader ended before it read everything: its exit says what happened */ });
    child.stdout.on("data", (d: Buffer) => { if (out.length < 4096) out += d.toString("utf8"); });
    child.on("close", () => {
      try { const a = JSON.parse(out.trim().split("\n").pop() ?? "") as { ok?: boolean; locked?: boolean }; end(a.ok === true ? "opens" : a.locked === true ? "locked" : "damaged"); }
      catch { end("unchecked"); }   // no answer line: the reader itself failed (not installed, killed)
    });
    child.stdin.end(bytes);
  });
}

/** CS-D1t (R1.67): the one check both case upload doors make, before anything is written: PF-F4's `checkFile` (the type
 *  from the file's own bytes), then, for a PDF, that it opens. A refusal is in PF-F4's words (they end "Nothing was
 *  stored.") with the status its reason calls for. Answers the stored name (corrected when it disagreed with the bytes),
 *  the type, the file's extension on disk and, for a PDF with active content, PF-F4's flag in words for the audit line.
 *  The doors keep their own 20 MB limit (C6.4 break m5), which is under PF-F4's 25 MB for documents: the multipart limit
 *  on each route refuses a larger file before this runs. */
export async function checkedCaseFile(f: Upload, opens: (bytes: Uint8Array) => Promise<PdfRead> = pdfOpens): Promise<Checked & { extension: string; flagWords: string }> {
  const r = checkFile({ bytes: f.buffer!, name: utf8Name(f.originalname), mediaType: f.mimetype }, CASE_FILE_KINDS);
  if (!r.ok) return fail(r.message, REFUSAL_STATUS[r.reason]);
  if (r.kind === "pdf") {
    const read = await opens(f.buffer!);
    const allowed = CASE_FILE_KINDS.map((k) => KINDS[k].words), list = `${allowed.slice(0, -1).join(", ")} and ${allowed[allowed.length - 1]}`;
    // PF-F4's DAMAGED words for a file its own check cannot judge.
    if (read === "damaged") fail(`This file could not be read: it may be damaged. Allowed here: ${list}. ${NOTHING_STORED}`, REFUSAL_STATUS.DAMAGED);
    // Not damaged, and not readable either: said as it is, so the person can send a copy that opens.
    if (read === "locked") fail(`This PDF needs a password to open, so it could not be read. Save a copy without the password and upload that. Allowed here: ${list}. ${NOTHING_STORED}`, REFUSAL_STATUS.DAMAGED);
    // Never stored unchecked: the person is told to try again, and the refusal is not blamed on their file.
    if (read === "unchecked") fail(`This PDF could not be checked just now. Try again in a moment. ${NOTHING_STORED}`, HttpStatus.SERVICE_UNAVAILABLE);
  }
  return { ...r, extension: KINDS[r.kind].extension, flagWords: r.flags.includes(SCRIPTS_FLAG) ? `; ${SCRIPTS_FLAG}` : "" };
}
const parse = <T,>(schema: { safeParse: (x: unknown) => { success: true; data: T } | { success: false; error: Parameters<typeof problemFromZod>[0] } }, body: unknown): T => {
  const r = schema.safeParse(body ?? {});
  if (!r.success) throw new HttpException(problemFromZod(r.error), HttpStatus.BAD_REQUEST);
  return r.data;
};

/** C6.15: which member of the line's set a file is (engine/document-sets.ts pickMember), or refused in its words. */
export function memberOf(line: Parameters<typeof pickMember>[0], raw: unknown): { key: string; name: string } {
  const m = pickMember(line, raw);
  if ("problem" in m) fail(m.problem);
  return m as { key: string; name: string };
}

/** The working files' folder for documents (the person's own, by the row id). */

/** AG9-REJECT: a rejected line as the client reads it on their own link (forLink): still needed, with the reason. */
// Copilot on #6420 (breaker R2-1): a reason that already ends a sentence (".", "?", "!", "…", "。", "？", "！", "؟", maybe
// followed by a closing bracket or quote) gets no second mark.
const ENDS_SENTENCE = /[.?!…。？！؟][\p{Pe}\p{Pf}"']*$/u;
export const clientRejectWords = (reason: string | null) => `The file you sent could not be accepted${reason ? `. Reason: ${ENDS_SENTENCE.test(reason) ? reason : `${reason}.`}` : "."} Please upload it again.`;

/** AG9-REQUEST: what one person's request email answered (the words staff read after the request). */
export type Asked = { subject: string; label: string; emailed: boolean; words: string };
class Changed extends Error { constructor(readonly lineId: string) { super("changed"); } }
const ymd = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);   // utc-day: a @db.Date column comes back as UTC midnight of its calendar date
/** "26 December 2026" (a calendar date, read in UTC: it has no time). */
export const fmtDue = (due: string) => new Date(`${due}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** AG9-REQUEST: the due date sent, which must be today or later (422), else the firm's default (REQUEST_DUE_DAYS after
 *  today). Today is the firm's day in its own time zone, from the clock port (dueToday). */
export function dueOf(raw: string | undefined, today: string): string {
  if (raw === undefined) { const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + REQUEST_DUE_DAYS); return d.toISOString().slice(0, 10); }   // utc-day: adds days to a calendar date (no instant), so UTC keeps it exact
  if (raw < today) fail(`The due date ${fmtDue(raw)} has passed: choose today or a later date. Nothing was requested.`, HttpStatus.UNPROCESSABLE_ENTITY);
  return raw;
}
/** AG9-REQUEST: the request email (wording Sample): what is asked, by when, and where to upload it (their own link). */
export const REQUEST_SUBJECT = "Documents requested for your application (Sample)";
export const requestText = (labels: string[], due: string) =>
  `The firm handling your application asks you for ${labels.length === 1 ? "this document" : `these ${labels.length} documents`} by ${fmtDue(due)}:\n${labels.map((l) => `- ${l}`).join("\n")}\nPlease upload ${labels.length === 1 ? "it" : "them"} through your own link, with the upload button next to ${labels.length === 1 ? "it" : "each"}.\nIf you no longer have your link, ask the firm to send it again.`;

/** M3-S4 (P-172): why a never waivable line is refused a waiver or Not applicable, in words. */
const neverWords = (doc: string, who: string, act: string) => `${doc} for ${who} cannot be ${act}: its line in the release is never waivable, so Ready to file waits until it is received. Nothing was changed.`;

@Injectable()
export class CaseChecklists {
  constructor(@Inject(Runtime) private readonly r: Runtime, @Inject(Db) private readonly db: Db, @Inject(Audit) private readonly audit: Audit,
    @Inject(CaseFiles) private readonly files: FilesPort, @Optional() @Inject(MESSAGE_PORT) private readonly msg?: MessagePort<Prisma.TransactionClient>,
    // SCAN-MULTIPART: the scan job, asked at once for a file this route stores (documents/store.ts withScannedCaseFile).
    @Optional() @Inject(ScanJob) private readonly scan: ScanJob | null = null) {}
  /** P-607: today comes from the clock port (a suite sets a FakeClock here). */
  clock: ClockPort = systemClock;
  /** AG9-REQUEST: the due date asked for, checked against today in the case's firm's time zone. */
  private async dueFor(c: { firmKey: string }, raw: string | undefined) { return dueOf(raw, (await deadlineDay(this.db, this.clock, c.firmKey)).today); }

  async list(actor: Actor, caseId: string) {
    const c = await this.r.reach(actor, caseId, "officer");
    // AG9-REQUEST (fresh review I-1 on #6571): the Request dialog's first day and default date are the firm's own, in its
    // time zone, as dueFor checks them: never the browser's or UTC's day.
    const today = (await deadlineDay(this.db, this.clock, c.firmKey)).today;
    return { ...(await this.stored(c)), due_today: today, due_default: dueOf(undefined, today) };
  }

  /** CS-D1 part 3: a document type's name in the case's pinned release (else the no-line kinds' name), for the re-upload
   *  email (documents/reupload-ask.ts): words, never the key. */
  async typeName(subjectId: string, type: string): Promise<string> {
    const p = await this.db.caseParticipant.findFirst({ where: { subjectId }, select: { caseId: true } });
    const types = p ? ((this.r.snapshotOf(await this.r.reachByLink(p.caseId)).document_types ?? []) as { key: string; name: string }[]) : [];
    return types.find((t) => t.key === type)?.name ?? CASE_KINDS[type]?.name ?? "a document";
  }

  /** CS-D1 part 3 (Copilot on #4841): whether a person's checklist line still takes a file on their link page (the
   *  re-upload ask names its button): among their active lines, in UPLOAD_FROM. A line in waiting or not needed, or a
   *  case that cannot be read, is not. */
  async lineOpen(subjectId: string, lineId: string) {
    const p = await this.db.caseParticipant.findFirst({ where: { subjectId }, select: { caseId: true } });
    if (!p) return false;
    const r = await this.forLink({ caseId: p.caseId, subjectId }).catch(() => null);
    return !!r?.lines.some((l) => l.id === lineId && l.takes_file);
  }

  /** CS-D1 part 3: a person's own documents through their own link (GET /api/link/documents): only their own lines, each
   *  with whether it takes a file now, its set's members and its current files in the client's words; nothing about
   *  anyone else on the case. */
  async forLink(link: { caseId: string; subjectId: string }): Promise<LinkDocuments> {
    const d = await this.stored(await this.r.reachByLink(link.caseId));
    const p = d.people.find((x) => x.subject === link.subjectId);
    if (!p) fail("That person is not on this case.", HttpStatus.NOT_FOUND);
    // AG9-REJECT: a rejected line reads "Still needed" with the staff member's reason (never who rejected it).
    return { lines: p!.lines.map((l) => ({ id: l.id, label: l.label, state_words: l.state === "rejected" ? "Still needed" : l.state_words, ask: l.state === "rejected" ? clientRejectWords(l.state_reason) : null, version: l.version, takes_file: UPLOAD_FROM.includes(l.state) && UUID.test(l.id),
      members: l.set ? l.set.members.map((m) => ({ key: m.key, name: m.name })) : [],
      // AG9-REJECT review n3: the file staff rejected reads "Not accepted", never "Sent ✓" under the rejection.
      files: l.documents.filter((x) => x.current).map((x) => ({ id: x.id, file_name: x.file_name, words: l.state === "rejected" && x.scan !== "QUARANTINED" ? "Not accepted" : x.scan ? CLIENT_SCAN_WORDS[x.scan] : LINK_FILE_WORDS.sent, removed: x.scan === "QUARANTINED", checking: x.scan === "SCANNING" || x.scan === "SCAN_PENDING" })) })) };
  }

  /** CP1-STILLNEEDED (R1.101): every person's lines with their stored states and files, for the Still needed read
   *  (api/src/still-needed.ts); no route of its own. */
  async peopleLines(c: Reached) { return (await this.stored(c)).people; }

  /** The derived checklist (nothing stored), as #325, and everyone on the case with their age (C6.14's provider rules). */
  private async derive(c: Reached) {
    const s = this.r.snapshotOf(c), pin = c.pins[0];
    // The release must describe the case's own combination (as case-filings.ts): never another combination's lines.
    const own = await this.db.combination.findUnique({ where: { id: c.combinationId }, select: { combinationKey: true } });
    if (!own || s?.combination?.key !== own.combinationKey) fail("This case's release does not describe the case's own combination; no checklist was worked out. Ask the Lead.", HttpStatus.CONFLICT);
    const people = this.r.peopleOf(c), today = new Date();
    const { answers, rows } = await this.r.state(c);
    // B-M2: an answer its own checks reject (a date that is not real, 1900 or 2200 as the application date) never decides
    // a line: only answers without problems are read, so the line asks for the answer again instead.
    const { known } = knownOf(s, people, answers.filter((x) => checkValue(s, x.field, x.value, today).length === 0), rows, today);
    const d = { case_id: c.id, reference: caseName(c), release_version: pin.release.version, release_label: releaseLabel(pin.release), today: today.toISOString().slice(0, 10), ...caseChecklist(s, own!.combinationKey, people, known, today) };
    return { d, everyone: d.derived ? candidatesOf(people, known, d.today) : [] }; // C6.14 BR-4: ages on the day it is read
  }

  /** The derived checklist with its stored lines: every needed line gets its row (created once, then kept). */
  private async stored(c: Reached) {
    const { d, everyone } = await this.derive(c); // M3-S4 (P-425): always worked out from the case's release
    const needed = d.people.flatMap((p) => p.lines.map((l) => ({ workspaceId: c.workspaceId, caseId: c.id, stageId: c.stage.id, subjectId: p.subject, documentType: l.document.key, lineage: l.lineage })));
    if (needed.length) await this.db.checklistLine.createMany({ data: needed, skipDuplicates: true });
    const rows = await this.db.checklistLine.findMany({ where: { caseId: c.id, stageId: c.stage.id } });
    const subjects = d.people.map((p) => p.subject);
    const docs = await this.db.caseDocument.findMany({ where: { subjectId: { in: subjects } }, orderBy: [{ uploadedAt: "asc" }, { id: "asc" }] });
    // CS-D1 part 3 (AG-9-55): each rail file's scan state, said in words (staff: "Checking for viruses…", "Removed —
    // infected file"); a file with no plat_file row (written before the rail) says nothing.
    const keys = docs.map((x) => x.storageKey).filter((k): k is string => !!k);
    const scans = new Map(keys.length ? (await this.db.platFile.findMany({ where: { firmId: c.firmId, key: { in: keys } }, select: { key: true, scanState: true } })).map((x) => [x.key, x.scanState as string]) : []);
    const types = ((this.r.snapshotOf(c).document_types ?? []) as { key: string; name: string; defaults?: SnapTypeDefaults }[]);
    // C6.15: a set's members are named in the release with the set (they need not be lines of their own).
    const memberNames = new Map(d.people.flatMap((p) => [...p.lines, ...p.waiting, ...p.not_needed]).flatMap((l) => l.set?.members ?? []).map((m) => [m.key, m.name]));
    const typeName = (k: string) => types.find((t) => t.key === k)?.name ?? memberNames.get(k) ?? k;
    const rowOf = new Map(rows.map((x) => [`${x.subjectId}|${x.documentType}`, x]));
    const defaultsOf = (k: string) => types.find((t) => t.key === k)?.defaults; // CS-D7c: the type's cited defaults in the release
    const docsOf = (subject: string, type: string | string[]): (StoredDocument & { flags: DocFlags })[] => docs.filter((x) => x.subjectId === subject && (Array.isArray(type) ? type.includes(x.documentType) : x.documentType === type)).map((x) => ({
      flags: flagsOf(x, defaultsOf(x.documentType), d.today), // CS-D7: what staff set, else the type's default
      id: x.id, current: x.current, file_name: x.fileName, media_type: x.mediaType, size_bytes: x.sizeBytes, sha256: x.sha256, uploaded_by: x.uploadedBy,
      uploaded_at: x.uploadedAt.toISOString(), superseded_at: x.supersededAt?.toISOString() ?? null,
      ...(x.storageKey && scans.has(x.storageKey) ? { scan: scans.get(x.storageKey) as ScanState, scan_words: SCAN_WORDS[scans.get(x.storageKey) as ScanState] } : {}),
      // C6.15: on a line with a set, which member the file is.
      ...(Array.isArray(type) && type.length > 1 ? { member: { key: x.documentType, name: typeName(x.documentType) } } : {}) }));
    const filesOf = (subject: string, l: PersonLine) => (l.set ? docsOf(subject, lineKeys(l)) : docsOf(subject, l.document.key));
    // C6.17 (BR-6): on a stage started from the one before, a file this person uploaded before it started, of the line's
    // type or of a type the route pairs with it (Sample), is shown "On file from <stage>": check it for this application.
    const pairs = readSpec(c.stage.spec).same_documents, before = c.stage.startedFrom === "NEXT_STAGE" ? c.stages.find((x) => x.ord === c.stage.ord - 1) : undefined;
    const onFile = (subject: string, type: string) => {
      if (!before) return null;
      const hit = onFileFrom(type, pairs, docs.filter((x) => x.subjectId === subject && x.current), c.stage.startedAt);
      return hit ? { from: before.staffName, file_name: (hit as (typeof docs)[number]).fileName, uploaded_at: hit.uploadedAt.toISOString(), words: `On file from ${before.clientName}, uploaded ${fmtDate(hit.uploadedAt.toISOString())}: check it for this application.` } : null;
    };
    const currentKeys = (subject: string, l: PersonLine) => new Set(docs.filter((x) => x.subjectId === subject && x.current && lineKeys(l).includes(x.documentType)).map((x) => x.documentType));
    /** C6.14 BR-6: a shared line's providers with the officer's stored choice, read against the case as it is now: a chosen
     *  person no longer on the case or now under 18 is dropped and named; none left, the defaults apply and the line says so. */
    const providersNow = (l: PersonLine, row: (typeof rows)[number] | undefined): Pick<StoredLine, "providers" | "providers_rule" | "providers_words" | "providers_change"> => {
      const change = row?.providersReason ? { reason: row.providersReason, by: row.providersBy, at: row.providersAt?.toISOString() ?? null, defaults: row.providers.length === 0 } : null;
      if (!l.shared || !row || !row.providers.length) return { providers: l.providers, providers_rule: l.providers_rule, providers_words: l.shared && change?.defaults ? `${l.providers_words} The case officer went back to the defaults: ${change.reason}` : l.providers_words, providers_change: l.shared ? change : null };
      const chosen = chosenProviders(row.providers, everyone, d.today);
      const left = chosen.dropped.filter((x) => !(l.providers_words ?? "").includes(x)); // a reason the defaults already give is said once
      const dropped = left.length ? ` Left out now: ${left.map((x) => x.replace(/\.?$/, ".")).join(" ")}` : ""; // break m6: each reason ends with a full stop
      if (!chosen.providers.length) return { providers: l.providers, providers_rule: l.providers_rule, providers_words: `The case officer's choice no longer applies.${dropped} ${l.providers_words}`, providers_change: change };
      return { providers: chosen.providers, providers_rule: "changed", providers_words: `Provided by ${chosen.providers.map((x) => x.label).join(" and ")}: chosen by the case officer (${change!.reason}).${dropped}`, providers_change: change };
    };
    const people = d.people.map((p) => {
      const out = (l: PersonLine, kept: boolean): StoredLine => {
        const row = rowOf.get(`${p.subject}|${l.document.key}`), documents = filesOf(p.subject, l);
        const state = (row?.state ?? "not_requested") as LineState;
        const reason = kept ? `${l.reason} Kept on the list: it is ${STATE_WORDS[state]}${documents.length ? " and has a file" : ""}, so it is not dropped when the answers change.` : l.reason;
        // M3-S4 review m1: a kept line no longer needed blocks nothing, so it does not say never waivable either.
        return { ...l, ...providersNow(l, row), ...(kept ? { never_waivable: false, never_if: undefined } : {}), id: row?.id ?? l.id, derived_id: l.id, reason, required: kept || ((state === "not_applicable" || state === "waived") && !l.never_waivable) ? false : l.required, state, state_words: STATE_WORDS[state], state_reason: row?.stateReason ?? null,
          state_by: row?.stateBy ?? null, state_at: row?.stateAt?.toISOString() ?? null, version: row?.version ?? 0, documents, kept, due_on: ymd(row?.dueOn), other: !!row?.otherName, flag_warnings: state === "not_applicable" || state === "waived" ? [] : documents.filter((x) => x.current).flatMap( /* break R2-m4 */ (x) => x.flags.warnings), set_status: setStatusOf(l, currentKeys(p.subject, l)), ...((): { on_file?: NonNullable<ReturnType<typeof onFile>> } => { const f = onFile(p.subject, l.document.key); return f ? { on_file: f } : {}; })() };
      };
      // A line no longer needed that was acted on (requested, a file, Not applicable) stays on the person's list.
      const acted = (l: PersonLine) => { const row = rowOf.get(`${p.subject}|${l.document.key}`); return !!row && (row.state !== "not_requested" || filesOf(p.subject, l).length > 0); };
      const keptWaiting = p.waiting.filter(acted), keptNot = p.not_needed.filter(acted);
      // Break M1: a person marked not travelling has no derived lines at all; a line acted on for them is kept as it was.
      const listed = new Set([...p.lines, ...p.waiting, ...p.not_needed].map((l) => l.document.key));
      // AG9-REQUEST (AG-9-63): an "Other" document the officer named for this person is on their list, needed, until it is
      // marked Not applicable (it never blocks Ready to file: the release does not ask for it).
      const others = rows.filter((x) => x.subjectId === p.subject && x.otherName)
        .map((x): PersonLine => ({ id: `${p.subject}:${x.lineage}`, document_type: x.documentType, label: x.otherName!, state: "not_requested", required: false, documents: [],
          reason: "Asked for by the case officer: an Other document, not in the release's list.",
          need: "needed", lineage: x.lineage, also_from: [], document: { key: x.documentType, name: x.otherName! }, missing: [], base: false, provided_by: "client", alternatives: [], quote: null, rule: null, set: null, waivable: false, never_waivable: false, who: "", who_words: "Asked by the case officer", shared: null, providers: [], providers_rule: null, providers_words: null }));
      const orphans = rows.filter((x) => x.subjectId === p.subject && !x.otherName && !listed.has(x.documentType) && (x.state !== "not_requested" || docsOf(p.subject, x.documentType).length > 0))
        .map((x): PersonLine => ({ id: `${p.subject}:${x.lineage}`, document_type: x.documentType, label: typeName(x.documentType), state: "not_requested", required: false, documents: [],
          reason: p.applies ? `No longer required: ${d.release_label ?? "the case's release"} no longer asks this person for it; its uploads are kept and listed.` : `${p.label} is not travelling with the application now, so the release asks nothing of them.`,
          need: "not_needed", lineage: x.lineage, also_from: [], document: { key: x.documentType, name: typeName(x.documentType) }, missing: [], base: false, provided_by: "client", alternatives: [], quote: null, rule: null, set: null, waivable: false, never_waivable: false, who: "", who_words: "", shared: null, providers: [], providers_rule: null, providers_words: null }));
      const lines = [...p.lines.map((l) => out(l, false)), ...others.map((l) => out(l, false)), ...keptWaiting.map((l) => out(l, true)), ...keptNot.map((l) => out(l, true)), ...orphans.map((l) => out(l, true))];
      // CS-D7 (3): one "Translation + translator's affidavit" line per current document that needs one, worked out on read.
      const off = new Set(rows.filter((x) => x.subjectId === p.subject && (x.state === "not_applicable" || x.state === "waived")).map((x) => x.documentType)); // break m3
      const translations: TranslationLine[] = translationLines(docs.filter((x) => x.subjectId === p.subject && !off.has(x.documentType)), (k) => { const t = types.find((y) => y.key === k); return t ? { name: t.name, defaults: t.defaults } : undefined; }, d.today);
      // CS-D1u: the person's documents with no checklist line (a letter of invitation, Sample), newest first.
      const other_documents = docs.filter((x) => x.subjectId === p.subject && !x.checklistLineId && CASE_KINDS[x.documentType]).reverse()
        .map((x) => ({ ...docsOf(p.subject, x.documentType).find((y) => y.id === x.id)!, document_type: x.documentType, document_name: CASE_KINDS[x.documentType].name }));
      return { ...p, lines, translations, other_documents, waiting: p.waiting.filter((l) => !acted(l)).map((l) => out(l, false)), not_needed: p.not_needed.filter((l) => !acted(l)).map((l) => out(l, false)) };
    });
    // CS-D1u: the kinds staff may add with no checklist line (the upload door's, documents/case-kinds.ts).
    return { ...d, people, case_kinds: Object.entries(CASE_KINDS).map(([key, k]) => ({ key, name: k.name })) };
  }

  /** The stored line by its id on a case this person may reach, and the line as the checklist now shows it. A line the
   *  answers no longer call for and nobody acted on is not on the list: it cannot be acted on (409). */
  private async line(actor: Actor | LinkHolder, id: string, want: "answer" | "officer") {
    if (!UUID.test(id)) fail("No such checklist line.", HttpStatus.NOT_FOUND);
    id = id.toLowerCase(); // break m6: an id in capitals is the same line
    const workspaceId = (await this.db.case.findFirst({ where: { checklistLines: { some: { id } } }, select: { workspaceId: true } }))?.workspaceId;
    const row = workspaceId ? await this.db.checklistLine.findFirst({ where: { id, workspaceId } }) : null;
    if (!row) fail("No such checklist line.", HttpStatus.NOT_FOUND);
    let c: Reached;
    if ("link" in actor) {
      // CS-D1 part 2 (CLIENT_LINK): a person's own link reaches only its own case and its own lines; anything else is
      // not found (the link says nothing about other people's lines).
      if (row!.caseId !== actor.link.caseId || row!.subjectId !== actor.link.subjectId) fail("No such checklist line.", HttpStatus.NOT_FOUND);
      c = await this.r.reachByLink(row!.caseId);
    } else {
      c = await this.r.reach(actor, row!.caseId, want);
      // C6.16 BR-7 (challenge M3): a client never uploads to, or reads the line of, a person kept private from them.
      const who = c.participants.find((p) => p.subjectId === row!.subjectId);
      if (who && !(actor.duties as readonly string[]).includes("case") && this.r.hiddenFromClient(c, who.subjectId)) fail(privateWords(who.subject.label), HttpStatus.FORBIDDEN);
    }
    // C6.17 (BR-10, P-444): a line of a stage that has ended is history, said so (never "the answers no longer call for it").
    if (row!.stageId !== c.stage.id) throw new HttpException({ type: "https://expatready.local/problems/checklist-line", title: "Changed since you read it", status: 409, code: "stage_ended",
      detail: "This document line belongs to an earlier stage of the case, which has ended: it is kept as it was and can no longer be changed. Nothing was changed." }, HttpStatus.CONFLICT);
    const list = await this.stored(c);
    const person = list.derived ? list.people.find((p) => p.subject === row!.subjectId) : undefined;
    const shown = person?.lines.find((l) => l.id === id);
    if (!shown) fail(`This document is not on ${person?.label ?? "the person"}'s list now: the answers no longer call for it. Nothing was changed.`, HttpStatus.CONFLICT);
    return { c, row: row!, shown: shown!, person: person!, id };
  }

  private async moved(c: Reached, id: string) {
    const list = await this.stored(c);
    return list.derived ? list.people.flatMap((p) => p.lines).find((l) => l.id === id)! : null;
  }

  private async setState(actor: Actor, lineId: string, from: readonly LineState[], to: LineState, reason: string | null, words: string, seen?: number) {
    const { c, row, shown, person, id } = await this.line(actor, lineId, "officer");
    // Break M3: the version the person saw, when sent, must still be the line's: never overwrite a newer state. Checked
    // first, so a stale view is told the line changed even when it is already Requested (Devin review).
    if (seen !== undefined && seen !== row.version) fail(`${shown.label} for ${person.label} changed after you opened it (it is ${STATE_WORDS[row.state as LineState]} now): read the checklist again to see its state now, then try again. Nothing was changed.`, HttpStatus.CONFLICT);
    if (row.state === to && to === "requested") return this.moved(c, id); // asking again for what is already asked: nothing changes
    if (!from.includes(row.state as LineState)) fail(`${shown.label} for ${person.label} is ${STATE_WORDS[row.state as LineState]}: it cannot be marked ${STATE_WORDS[to]} now. Nothing was changed.`, HttpStatus.CONFLICT);
    const n = await this.db.checklistLine.updateMany({ where: { id, version: row.version }, data: { state: to, stateReason: reason, stateBy: actor.id, stateAt: new Date(), version: { increment: 1 } } });
    if (n.count !== 1) {
      // Break m4: the same request at the same moment (a double click) is one request, not a conflict.
      const now = await this.db.checklistLine.findUnique({ where: { id }, select: { state: true } });
      if (to === "requested" && now?.state === "requested" && seen === undefined) return this.moved(c, id);
      fail("Someone changed this line after you opened it: read the checklist again to see its state now, then try again.", HttpStatus.CONFLICT);
    }
    // M3-S3 break M2: the history keeps the reason given and, when a line leaves Waived or Not applicable, the reason and
    // person it had, so a waiver taken back still says who waived it and why.
    const was = row.stateReason ? { from: row.state, from_reason: row.stateReason, from_by: row.stateBy, from_at: row.stateAt?.toISOString() ?? null } : {};
    await this.audit.log(c.workspaceId, actor.id, words, "checklist line", id, `${actor.name} ${words} ${shown.label} for the ${person.role} on case ${short(c.id)} (${STATE_WORDS[row.state as LineState]} to ${STATE_WORDS[to]})${reason ? `: ${reason}` : ""}`,
      { to, ...(reason ? { reason } : {}), ...was });
    return this.moved(c, id);
  }

  /** AG9-REQUEST (AG-9-6, AG-9-8): request one line, with a due date (left out: the firm's default). Asking again for a
   *  line already Requested changes nothing unless a different due date is sent, which asks again with that date. Every
   *  request writes `document.requested` and emails the person the line is for (one email listing it). */
  async request(actor: Actor, id: string, body: unknown) {
    const b = parse(RequestLine, body);
    const { c, row, shown, person } = await this.line(actor, id, "officer");
    const due = await this.dueFor(c, b.due_on);
    // Break M3: the version the person saw, when sent, must still be the line's (checked first, as setState does).
    if (b.version !== undefined && b.version !== row.version) fail(`${shown.label} for ${person.label} changed after you opened it (it is ${STATE_WORDS[row.state as LineState]} now): read the checklist again to see its state now, then try again. Nothing was changed.`, HttpStatus.CONFLICT);
    if (row.state === "requested" && (b.due_on === undefined || ymd(row.dueOn) === due)) return { ...(await this.moved(c, id)), request_email: null };   // already asked, nothing new
    if (row.state !== "requested" && !REQUEST_FROM.includes(row.state as LineState)) fail(`${shown.label} for ${person.label} is ${STATE_WORDS[row.state as LineState]}: it cannot be marked Requested now. Nothing was changed.`, HttpStatus.CONFLICT);
    const [sent] = await this.ask(actor, c, [{ row, label: shown.label, person }], due, b.version === undefined);
    return { ...(await this.moved(c, id)), request_email: sent?.words ?? null };
  }

  /** AG9-REQUEST (AG-9-9): Request all missing for one person or the whole case, in one action: every line on their list
   *  with nothing received yet (MISSING_STATES), each with the due date; one email per person listing what is asked. */
  async requestAll(actor: Actor, caseId: string, body: unknown) {
    const b = parse(RequestAll, body);
    const c = await this.r.reach(actor, caseId, "officer");
    const due = await this.dueFor(c, b.due_on);
    const list = await this.stored(c);
    if (!list.derived) fail("This case's checklist is not worked out, so nothing can be requested. Nothing was changed.", HttpStatus.CONFLICT);
    const people = list.people.filter((p) => !b.subject_id || p.subject === b.subject_id.toLowerCase());
    if (b.subject_id && !people.length) fail("That person is not on this case.", HttpStatus.NOT_FOUND);
    const rows = await this.db.checklistLine.findMany({ where: { caseId: c.id, stageId: c.stage.id } });
    // Review I-1: a line already asked by this same date is asked again by nobody (no second event, no second email):
    // pressed twice, the second Request all missing asks for nothing new.
    const missing = people.flatMap((p) => p.lines.filter((l) => !l.kept && MISSING_STATES.includes(l.state) && UUID.test(l.id)).map((l) => ({ row: rows.find((x) => x.id === l.id)!, label: l.label, person: p }))
      // Copilot on #6571: the line's state as read now decides, not the list's (an upload in between leaves it out).
      .filter((x) => !!x.row && MISSING_STATES.includes(x.row.state as LineState)));
    const items = missing.filter((x) => ymd(x.row.dueOn) !== due);
    if (!items.length) return { requested: 0, due_on: due, emails: [], words: missing.length ? `Everything missing${b.subject_id ? ` for ${people[0].label}` : ""} is already requested by ${fmtDue(due)}: nothing new was requested.` : `Nothing is missing${b.subject_id ? ` for ${people[0].label}` : ""}: nothing was requested.` };
    const emails = await this.ask(actor, c, items, due, false, true);
    return { requested: items.length, due_on: due, emails, words: `Requested ${items.length} document${items.length === 1 ? "" : "s"}, due ${fmtDue(due)}.` };
  }

  /** AG9-REQUEST (AG-9-63): the case officer adds an "Other" document, named in words, for one person: a line of its own
   *  on that person's list only, requested at once with its due date. */
  async addOther(actor: Actor, caseId: string, body: unknown) {
    // NIGHTLY-RED-1211 (j_10 W5): the case first (a malformed or unknown id is 404, the case side's rule), then the body.
    const c = await this.r.reach(actor, caseId, "officer");
    const b = parse(AddOther, body);
    const due = await this.dueFor(c, b.due_on);
    const list = await this.stored(c);
    const person = list.derived ? list.people.find((p) => p.subject === b.subject_id.toLowerCase()) : undefined;
    if (!person) fail("That person is not on this case.", HttpStatus.NOT_FOUND);
    const lineage = `other:${randomUUID()}`;
    // Review N-1: the line is made in the request's own transaction, so a request that fails leaves no Other line behind.
    const id = randomUUID();
    // Break MAJ-1: one Other line per person per name (letter case and spaces aside), unless the earlier one is Not
    // applicable; checked with the person's row held, so two at the same moment are one line and one 409.
    const same = (x: string) => x.toLocaleLowerCase("en").replace(/\s+/g, " ").trim();
    const make = async (tx: Prisma.TransactionClient) => {
      await tx.$queryRaw`SELECT subject_id FROM case_participant WHERE case_id = ${c.id}::uuid AND subject_id = ${person!.subject}::uuid FOR UPDATE`;
      const had = await tx.checklistLine.findMany({ where: { caseId: c.id, stageId: c.stage.id, subjectId: person!.subject, otherName: { not: null }, state: { not: "not_applicable" } }, select: { otherName: true } });
      if (had.some((x) => same(x.otherName!) === same(b.name))) fail(`${person!.label} is already asked for "${b.name}": use that line (its ⋯ menu changes the due date). Nothing was added.`, HttpStatus.CONFLICT);
      return makeLine(tx);
    };
    const makeLine = (tx: Prisma.TransactionClient) => tx.checklistLine.create({ data: { id, workspaceId: c.workspaceId, caseId: c.id, stageId: c.stage.id, subjectId: person!.subject, documentType: lineage, lineage, otherName: b.name } });
    const row = { id, version: 1, state: "not_requested", stateReason: null, stateBy: null, stateAt: null, subjectId: person!.subject };
    const [sent] = await this.ask(actor, c, [{ row, label: b.name, person: person! }], due, false, false, make);
    return { ...(await this.moved(c, id)), request_email: sent?.words ?? null };
  }

  /** AG9-REQUEST: the lines asked, in one transaction: each line Requested with its due date (on the version read; a line
   *  changed since rolls the whole request back, 409), one `document.requested` and one audit line per line, then one email
   *  per person listing what is asked. The emails leave after the commit. `sameIsDone`: a double click on one line (the
   *  same request at the same moment) is one request, not a conflict (break m4). */
  private async ask(actor: Actor, c: Reached, items: { row: { id: string; version: number; state: string; stateReason: string | null; stateBy: string | null; stateAt: Date | null; subjectId: string }; label: string; person: { subject: string; label: string; role: string } }[], due: string, sameIsDone: boolean, bulk = false, make?: (tx: Prisma.TransactionClient) => Promise<unknown>) {
    const now = new Date(), outbox: string[] = [], dueDate = new Date(`${due}T00:00:00Z`);
    let emails: Asked[] = [];
    try {
      emails = await this.db.$transaction(async (tx) => {
        const audit = new Audit(tx as never);
        if (make) await make(tx);
        for (const it of items) {
          // Request all missing keeps a Rejected line Rejected, with the reason the client reads, and only sets its due date.
          const keep = bulk && it.row.state === "rejected";
          // Copilot on #6571: the update holds the state it read as well as the version, so a line changed since is a 409.
          const n = await tx.checklistLine.updateMany({ where: { id: it.row.id, version: it.row.version, state: it.row.state }, data: keep ? { dueOn: dueDate, version: { increment: 1 } } : { state: "requested", stateReason: null, stateBy: actor.id, stateAt: now, dueOn: dueDate, version: { increment: 1 } } });
          if (n.count !== 1) throw new Changed(it.row.id);
          await tx.moduleEvent.create({ data: { firmId: c.firmId!, type: EVENT.DOCUMENT_REQUESTED, subjectId: it.row.id, payload: DocumentRequestedPayload.parse({ caseId: c.id, lineId: it.row.id, subjectId: it.row.subjectId, dueOn: due, requestedAt: now.toISOString() }) } });
          const was = it.row.stateReason ? { from: it.row.state, from_reason: it.row.stateReason, from_by: it.row.stateBy, from_at: it.row.stateAt?.toISOString() ?? null } : {};
          await audit.log(c.workspaceId, actor.id, "requested", "checklist line", it.row.id, `${actor.name} requested ${it.label} for the ${it.person.role} on case ${short(c.id)} (${keep ? "still Rejected, asked again" : `${STATE_WORDS[it.row.state as LineState]} to Requested`}), due ${fmtDue(due)}`, { to: keep ? "rejected" : "requested", due_on: due, ...(keep ? {} : was) });
        }
        const out: Asked[] = [];
        for (const subject of [...new Set(items.map((x) => x.row.subjectId))]) {
          const mine = items.filter((x) => x.row.subjectId === subject);
          out.push(await this.mailAsk(tx, c, mine[0].person, mine.map((x) => x.label), due, outbox));
        }
        return out;
      });
    } catch (e) {
      if (!(e instanceof Changed)) throw e;
      const now2 = await this.db.checklistLine.findUnique({ where: { id: e.lineId }, select: { state: true, dueOn: true } });
      if (sameIsDone && items.length === 1 && now2?.state === "requested" && ymd(now2.dueOn) === due) return [];
      fail("Someone changed a line of this request after you opened it: read the checklist again to see its state now, then try again. Nothing was requested.", HttpStatus.CONFLICT);
    }
    if (outbox.length && this.msg) await this.msg.dispatch(c.firmId, outbox).catch((x: unknown) => logPort.error("case_document_request_dispatch_failed", x, { firmId: c.firmId }));
    return emails;
  }

  /** AG9-REQUEST: one email to the person, listing what is asked and the due date, through their own link's address (an
   *  accepted link first, else the newest live one: as the re-upload ask, documents/reupload-ask.ts rule 3). A person with
   *  no link (the principal, who has no email address in the case's records) is not emailed: the answer says so, and
   *  the request stands. A refused or failed send rolls back the email alone (a savepoint), never the request. */
  private async mailAsk(tx: Prisma.TransactionClient, c: Reached, person: { subject: string; label: string }, labels: string[], due: string, outbox: string[]): Promise<Asked> {
    const no = (why: string): Asked => ({ subject: person.subject, label: person.label, emailed: false, words: `Not emailed to ${person.label}: ${why}` });
    const links = await tx.personLink.findMany({ where: { subjectId: person.subject, voidedAt: null, expiresAt: { gt: new Date() } }, orderBy: [{ sentAt: "desc" }, { id: "desc" }], select: { id: true, address: true, addressMasked: true, acceptedAt: true } });
    const to = links.find((l) => l.acceptedAt) ?? links[0];
    if (!to) return no("they have no working link with an email address. Send them their own link, or tell them what is needed.");
    try { normaliseAddress("EMAIL", to.address); } catch { return no("their link's address cannot take email."); }
    if (!this.msg) return no("email is not set up on this server.");
    await tx.$executeRawUnsafe("SAVEPOINT case_document_request");
    try {
      const r = await this.msg.send(tx, { firmId: c.firmId!, person: { kind: "CASE_PARTY", id: person.subject }, channel: "EMAIL", class: "TRANSACTIONAL", address: to.address,
        content: { subject: REQUEST_SUBJECT, text: requestText(labels, due) }, idempotencyKey: `case.document.request:${person.subject}:${randomUUID()}` });
      await tx.$executeRawUnsafe("RELEASE SAVEPOINT case_document_request");
      if (r.state === "SUPPRESSED" || r.state === "FAILED" || r.state === "BOUNCED") return no("this address does not take email from the firm.");
      if (!r.repeated) outbox.push(r.outboxId);
      return { subject: person.subject, label: person.label, emailed: true, words: `Emailed to ${to.addressMasked}: ${labels.length} document${labels.length === 1 ? "" : "s"}, due ${fmtDue(due)}.` };
    } catch (x) {
      await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT case_document_request");
      logPort.error("case_document_request_email_failed", x, { firmId: c.firmId });
      return no("the email could not be queued. Tell them, or request again later.");
    }
  }

  /** M3-S4 (P-172): a line its release marks never waivable cannot be marked Not applicable either (that would lift its
   *  block on Ready to file by another name); refused in words, nothing changed. */
  async notApplicable(actor: Actor, id: string, body: unknown) {
    const { shown, person } = await this.line(actor, id, "officer"); // review m3: who may act is checked before the body
    const b = parse(NotApplicable, body);
    if (shown.never_waivable) fail(neverWords(shown.label, person.label, "marked not applicable"), HttpStatus.UNPROCESSABLE_ENTITY);
    return this.setState(actor, id, NOT_APPLICABLE_FROM, "not_applicable", b.reason, "marked not applicable", b.version);
  }

  /** M3-S3 (P-171 (6)): the case officer waives a line its release marks waivable, with a reason; who and when are kept
   *  on the line and in the history. A line not marked waivable is refused in words (Not applicable stays its way). */
  async waive(actor: Actor, lineId: string, body: unknown) {
    const { shown, person } = await this.line(actor, lineId, "officer"); // review m3: who may act is checked before the body
    const b = parse(Waive, body);
    if (shown.never_waivable) fail(neverWords(shown.label, person.label, "waived"), HttpStatus.UNPROCESSABLE_ENTITY);
    if (!shown.waivable) fail(`${shown.label} for ${person.label} cannot be waived: its line in the release is not marked waivable. Nothing was changed.`, HttpStatus.UNPROCESSABLE_ENTITY);
    return this.setState(actor, lineId, WAIVE_FROM, "waived", b.reason, "waived", b.version);
  }

  /** AG9-REJECT (AG-9-7): staff accept the line's current file(s): Received or Being checked to Approved, one audit line.
   *  Who may act is checked before the body (another firm's line is 404, a client is refused). A file still being checked
   *  for viruses is not accepted yet (409), and one the check removed never is (422). */
  async accept(actor: Actor, id: string, body: unknown) {
    const { shown, person, row } = await this.line(actor, id, "officer");
    const b = parse(SeenVersion, body);
    const current = shown.documents.filter((x) => x.current);
    // Review I-1: a file still being checked for viruses cannot be read by anyone (the scan gate), so it is not accepted yet.
    if (current.some((x) => x.scan === "SCANNING" || x.scan === "SCAN_PENDING")) fail(`${shown.label} for ${person.label} cannot be accepted yet: its file is still being checked for viruses. Try again in a moment. Nothing was changed.`, HttpStatus.CONFLICT);
    if (current.some((x) => x.scan === "QUARANTINED")) fail(`${shown.label} for ${person.label} cannot be accepted: the virus check removed its file. Ask for it again. Nothing was changed.`, HttpStatus.UNPROCESSABLE_ENTITY);
    if (!current.length && ACCEPT_FROM.includes(shown.state)) fail(`${shown.label} for ${person.label} has no file to accept. Nothing was changed.`, HttpStatus.UNPROCESSABLE_ENTITY);
    // Copilot on #6420 (breaker R2-4): the change is bound to the version these files were checked on, so an upload landing
    // between this read and the write (a new file still being scanned) makes it a 409, never an approval.
    return this.setState(actor, id, ACCEPT_FROM, "approved", null, "accepted", b.version ?? row.version);
  }

  /** AG9-REJECT (AG-9-7, AG-9-10): staff reject the line's file with a reason in words (required). The line goes back to
   *  the client as still needed with that reason (forLink); the file is kept as history; a new upload brings it back to
   *  Received (storeOnLine). One audit line, with the reason. */
  async reject(actor: Actor, id: string, body: unknown) {
    const { shown, person } = await this.line(actor, id, "officer");
    const b = parse(Reject, body);
    if (!shown.documents.some((x) => x.current) && REJECT_FROM.includes(shown.state)) fail(`${shown.label} for ${person.label} has no file to reject. Nothing was changed.`, HttpStatus.UNPROCESSABLE_ENTITY);
    return this.setState(actor, id, REJECT_FROM, "rejected", b.reason, "rejected", b.version);
  }

  /** C6.14 BR-6 (SA-1B-214 rule 2): the case officer changes who provides a shared line, or goes back to the type's
   *  defaults (providers null), always with a reason. Each provider is a person on the case, 18 or older (BR-4), once. */
  async providers(actor: Actor, lineId: string, body: unknown) {
    if (!UUID.test(lineId)) fail("No such checklist line.", HttpStatus.NOT_FOUND);   // R1.10 A5 (W5): before the body
    const b = parse(ChangeProviders, body);
    const { c, row, shown, person, id } = await this.line(actor, lineId, "officer");
    if (b.version !== undefined && b.version !== row.version) fail(`${shown.label} for ${person.label} changed after you opened it: read the checklist again, then try again. Nothing was changed.`, HttpStatus.CONFLICT);
    if (!shown.shared) fail(`${shown.label} is asked of each person, not once for the application: it has no providers to change. Nothing was changed.`, HttpStatus.UNPROCESSABLE_ENTITY);
    const { everyone, d } = await this.derive(c);
    const on = d.today;
    const chosen = b.providers;
    if (chosen) {
      if (new Set(chosen.map((x) => x.toLowerCase())).size !== chosen.length) fail("Each person once. Nothing was changed.");
      for (const raw of chosen) {
        const p = everyone.find((x) => x.id === raw.toLowerCase());
        if (!p) fail("A provider must be a person on this case. Nothing was changed.");
        const m = mayProvide(p!, on);
        if (!m.ok) fail(`${m.why} Nothing was changed.`);
      }
    }
    const ids = (chosen ?? []).map((x) => x.toLowerCase());
    if (!chosen && !row.providers.length) fail(`${shown.label} already uses the document type's defaults. Nothing was changed.`, HttpStatus.CONFLICT);
    // Break m5: the same people again is no change (nothing saved, nothing audited).
    if (chosen && row.providers.length === ids.length && ids.every((x, i) => x === row.providers[i])) fail(`${shown.label} is already provided by exactly these people. Nothing was changed.`, HttpStatus.CONFLICT);
    const n = await this.db.checklistLine.updateMany({ where: { id, version: row.version }, data: { providers: ids, providersReason: b.reason, providersBy: actor.id, providersAt: new Date(), version: { increment: 1 } } });
    if (n.count !== 1) fail("Someone changed this line after you opened it: read the checklist again to see it now, then try again. Nothing was changed.", HttpStatus.CONFLICT);
    const names = ids.map((x) => everyone.find((p) => p.id === x)).map((p) => roleWords(p!.role)).join(" and "); // break m6: words, never keys
    await this.audit.log(c.workspaceId, actor.id, "providers changed", "checklist line", id, `${actor.name} ${chosen ? `set the providers of ${shown.label} to ${names}` : `went back to the default providers of ${shown.label}`} on case ${short(c.id)}`, { from: row.providers, to: ids, reason: b.reason });
    return this.moved(c, id);
  }

  /** One file on the line: stored as the person's, the person's earlier file of this type kept as history. The multipart
   *  route; the rail's doors (documents/staff-door.ts, documents/client-link-door.ts) use the same three steps. */
  async upload(actor: Actor, lineId: string, files: Upload[] | undefined, body: unknown) {
    const t = await this.lineUploadTarget(actor, lineId, body);
    const f = (files ?? []).filter((x) => x.buffer);
    if (f.length !== 1 || f[0].fieldname !== "file") fail(`Send one file, in the field "file". Nothing was stored.`);
    const bytes = f[0].buffer!, checked = await checkedCaseFile(f[0]);
    this.uploadable(t);
    // CS-D1 part 1: the bytes go to FilesPort before the row's transaction; a refused write deletes them (documents/store.ts).
    // SCAN-MULTIPART: with its scan record in the row's transaction, then scanned at once (never served before its scan).
    const docId = await withScannedCaseFile(this.db, this.scan, this.files, t.c.firmId, t.row.subjectId, checked.extension, bytes, checked.mediaType,
      (tx, stored) => this.storeOnLine(tx, t, bytes, checked, actor, stored));
    const line = await this.moved(t.c, t.id);
    return { ...line, document: line?.documents.find((x) => x.id === docId) ?? null };
  }

  /** CS-D1 part 2: who may store a file on this line (a case user, or a person's own link), the version they saw and the
   *  member of its set the file is; checked before any byte is read. `body` carries `version` and `member`. */
  async lineUploadTarget(actor: Actor | LinkHolder, lineId: string, body: unknown) {
    const seen = parse(SeenVersion, body).version;
    const { c, row, shown, person, id } = await this.line(actor, lineId, "answer");
    if (seen !== undefined && seen !== row.version) fail(`${shown.label} for ${person.label} changed after you opened it (it is ${STATE_WORDS[row.state as LineState]} now): read the checklist again to see its state now, then try again. Nothing was stored.`, HttpStatus.CONFLICT);
    // C6.15 (SA-1B-19 rule 1): on a line with a substitute set, the file is one member of it ("member": its document type
    // key); left out, it is the line's own type when that is a member. Any member of the set the line uses counts.
    const member = memberOf(shown, (body as { member?: unknown } | null)?.member);
    return { c, row, shown, person, id, member };
  }

  /** The line takes a file only from Not requested, Requested or Rejected (UPLOAD_FROM), else 409 in words. */
  uploadable(t: LineTarget) {
    const { row, shown, person } = t;
    if (!UPLOAD_FROM.includes(row.state as LineState)) fail(`${shown.label} for ${person.label} is ${STATE_WORDS[row.state as LineState]}: request it again before uploading. Nothing was stored.`, HttpStatus.CONFLICT);
  }

  /** CS-D1 part 2: the file on the line in the caller's transaction (the multipart route's own, or the rail's finish): the
   *  line moves (the set rule), the person's earlier file of the type is kept as history, every other line the file also
   *  meets is worked out again (recount), and the audit lines, all or nothing. `by` is who did it: `id` is kept as the
   *  uploader, `audit` (a signed-in staff member's `staff:<id>`) on the audit lines, else `id`. CS-D1 part 1: `stored` is
   *  the file's key, already in FilesPort: the rail's own for an upload door (PF-F3's gate judges its reads), else the one
   *  withScannedCaseFile put (with its id and its plat_file row, SCAN-MULTIPART). */
  async storeOnLine(tx: Prisma.TransactionClient, t: LineTarget, bytes: Uint8Array, checked: Awaited<ReturnType<typeof checkedCaseFile>>, by: { id: string; name: string; audit?: string; duties?: readonly string[] }, stored: { key: string; docId?: string }) {
    const { c, row, shown, person, id, member } = t;
    const docId = stored.docId ?? randomUUID(), key = stored.key, sha256 = createHash("sha256").update(bytes).digest("hex");
    const audit = new Audit(tx as unknown as Db), auditBy = by.audit ?? by.id;
    // One upload at a time per line: the row's version is the lock (a second upload in the same moment is refused).
    // C6.15: a line with a set is Received once its files meet the set (any one of: this file; all of: every member's
    // current file); until then it is Requested, with what is still to come in its words.
    const have = new Set((await tx.caseDocument.findMany({ where: { subjectId: row.subjectId, current: true, documentType: { in: lineKeys(shown) } }, select: { documentType: true } })).map((x) => x.documentType));
    have.add(member.key);
    const met = shown.set ? setMet(shown.set, shown.document.key, have).met : true;
    const n = await tx.checklistLine.updateMany({ where: { id, version: row.version }, data: { state: met ? "received" : "requested", stateReason: null, stateBy: by.id, stateAt: new Date(), version: { increment: 1 } } });
    if (n.count !== 1) fail("Someone changed this line after you opened it: read the checklist again to see its state now, then try again. Nothing was stored.", HttpStatus.CONFLICT);
    const now = new Date();
    // CS-D7 (review m2): a new file of the same document keeps the language staff picked for the one it replaces.
    const was = await tx.caseDocument.findFirst({ where: { subjectId: row.subjectId, documentType: member.key, current: true }, orderBy: { uploadedAt: "desc" }, select: { language: true } });
    await tx.caseDocument.updateMany({ where: { subjectId: row.subjectId, documentType: member.key, current: true }, data: { current: false, supersededAt: now } });
    await tx.caseDocument.create({ data: { id: docId, workspaceId: c.workspaceId, subjectId: row.subjectId, documentType: member.key, checklistLineId: id, fileName: checked.name,
      mediaType: checked.mediaType, sizeBytes: bytes.length, sha256, firmId: c.firmId, storageKey: key, uploadedBy: by.id, uploadedAt: now, language: was?.language ?? null } });
    await this.recount(tx, audit, by, auditBy, c, t, member.key);
    // AG11-DOCCHASE (AG-11-22, AG-11-96): a client's file that makes a line staff asked for Received writes
    // `document.received` in this transaction (the acknowledgement and the officer's review task read it). Asked: the line
    // was Rejected (asked again), or staff requested it (a `document.requested`; a line a partial set upload moved to
    // Requested by itself was not asked, break I2). Once per line received: an "all of" set's earlier files write none
    // (break n4). A staff upload, or a line never asked, writes none.
    if (c.firmId && met && clientUpload(by) && (row.state === "rejected" || (row.state === "requested" && await tx.moduleEvent.count({ where: { firmId: c.firmId, type: EVENT.DOCUMENT_REQUESTED, subjectId: id } }) > 0)))
      await tx.moduleEvent.create({ data: { firmId: c.firmId, type: EVENT.DOCUMENT_RECEIVED, subjectId: id, payload: DocumentReceivedPayload.parse({ caseId: c.id, lineId: id, subjectId: row.subjectId, documentId: docId, receivedAt: now.toISOString() }) } });
    await audit.log(c.workspaceId, auditBy, "uploaded", "case document", docId, `${by.name} uploaded ${shown.set && member.key !== shown.document.key ? `${member.name} (in the set for ${shown.label})` : shown.label} for the ${person.role} on case ${short(c.id)} (${checked.extension.toUpperCase()}, ${bytes.length} bytes${checked.flagWords})`);
    return docId;
  }

  /** C6.15 (break F1): a file of one type can count on several lines of the person (its own line, and any line whose set
   *  has it as a member). After an upload, every other such line not yet received is worked out again: Received once its
   *  set is met (a line with no set: its own type's file), so a line never says "All received" while it waits. CS-D1
   *  part 2: in the upload's transaction, each line's state and version read there. */
  private async recount(tx: Prisma.TransactionClient, audit: Audit, by: { id: string; name: string }, auditBy: string, c: Reached, t: LineTarget, type: string) {
    for (const l of t.person.lines ?? []) {
      if (l.id === t.id || !lineKeys(l).includes(type)) continue;
      const now = await tx.checklistLine.findUnique({ where: { id: l.id }, select: { state: true, version: true } });
      if (!now || !["not_requested", "requested", "rejected"].includes(now.state)) continue;
      if (l.set) {
        const have = new Set((await tx.caseDocument.findMany({ where: { subjectId: t.row.subjectId, current: true, documentType: { in: lineKeys(l) } }, select: { documentType: true } })).map((x) => x.documentType));
        if (!setMet(l.set, l.document.key, have).met) continue;
      }
      const n = await tx.checklistLine.updateMany({ where: { id: l.id, version: now.version, state: now.state }, data: { state: "received", stateReason: null, stateBy: by.id, stateAt: new Date(), version: { increment: 1 } } });
      if (n.count === 1) await audit.log(c.workspaceId, auditBy, "received", "checklist line", l.id, `${by.name}'s upload of ${l.set?.members.find((m) => m.key === type)?.name ?? l.document.name} also meets ${l.label} for the ${t.person.role} on case ${short(c.id)} (${STATE_WORDS[now.state as LineState]} to Received)`);
    }
  }

  /** A stored document's bytes through FilesPort and its scan gate, checked against its sha256 (documents/store.ts). */
  async bytesOf(documentId: string): Promise<Buffer> {
    const d = await this.db.caseDocument.findUnique({ where: { id: documentId } });
    if (!d) fail("No such document.", HttpStatus.NOT_FOUND);
    return readCaseFile(this.files, d!);
  }
}

/** AG11-DOCCHASE (AG-9-62 rule 9's doors): an upload is the client's when it came through the person's own link
 *  (`person:<id>`, documents/client-link-door.ts) or from a signed-in client on the checklist upload (no case duty); a
 *  staff member's (the staff door, or anyone with the case duty) is not. */
export function clientUpload(by: { id: string; duties?: readonly string[] }): boolean {
  if (by.id.startsWith("person:")) return true;
  return Array.isArray(by.duties) && !by.duties.includes("case") && by.duties.includes("answer");
}

/** Runs before the upload is read (guards come before interceptors): someone with no case duty (configuration people)
 *  is refused without the server first holding up to 20 MB of their file (breaker m10, Devin review). The case itself is
 *  checked after, by Runtime.reach. */
@Injectable()
export class CaseActorGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    const h = ctx.switchToHttp().getRequest<{ headers: Record<string, string | string[] | undefined> }>().headers["x-actor"];
    const a = actorOf(Array.isArray(h) ? h[0] : h);
    const duties = a.duties as readonly string[];
    if (!duties.includes("case") && !duties.includes("answer")) fail(noCaseDutyWords(a), HttpStatus.FORBIDDEN);
    return true;
  }
}

@CaseRead()
@Controller("api/runtime")
export class CaseChecklistsController {
  constructor(@Inject(CaseChecklists) private readonly x: CaseChecklists, @Inject(Db) private readonly db: Db) {}
  /** CP1-ACTIVITY: a client's upload on their family link that succeeded leaves one UPLOAD act (fire-and-forget; staff
   *  and refused uploads leave none). */
  private async acted<T>(a: H, at: { caseId: string } | { lineId: string }, kind: "UPLOAD", run: (who: Actor) => Promise<T>): Promise<T> {
    const who = actorOf(a), out = await run(who), act = familyAct(this.db, who, at, kind);
    if (act) logClientAct(this.db, act, kind, "family-link");
    return out;
  }
  @Get("cases/:id/checklist") list(@Headers("x-actor") a: H, @Param("id") id: string) { return this.x.list(actorOf(a), id); }
  @Post("checklist-lines/:id/request") @HttpCode(200) request(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.x.request(actorOf(a), id, b); }
  @Post("cases/:id/checklist/request-missing") @HttpCode(200) requestAll(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.x.requestAll(actorOf(a), id, b); }   // AG9-REQUEST
  @Post("cases/:id/checklist/other") @HttpCode(201) addOther(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.x.addOther(actorOf(a), id, b); }   // AG9-REQUEST
  @Post("checklist-lines/:id/waive") @HttpCode(200) waive(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.x.waive(actorOf(a), id, b); }
  @Post("checklist-lines/:id/not-applicable") @HttpCode(200) notApplicable(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.x.notApplicable(actorOf(a), id, b); }
  @Post("checklist-lines/:id/accept") @HttpCode(200) accept(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.x.accept(actorOf(a), id, b); }
  @Post("checklist-lines/:id/reject") @HttpCode(200) reject(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.x.reject(actorOf(a), id, b); }
  @Post("checklist-lines/:id/providers") @HttpCode(200) providers(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.x.providers(actorOf(a), id, b); }
  // multer >= 2.3 takes a file of exactly fileSize bytes and refuses one byte more (it was one byte under), so 20 MB is taken (break m5).
  @Post("checklist-lines/:id/documents") @UseGuards(CaseActorGuard) @UseInterceptors(AnyFilesInterceptor({ limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 } }))
  upload(@Headers("x-actor") a: H, @Param("id") id: string, @UploadedFiles() files: Upload[], @Body() b: unknown) { return this.acted(a, { lineId: id }, "UPLOAD", (who) => this.x.upload(who, id, files, b)); }
}
