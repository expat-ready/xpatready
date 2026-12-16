// C6.5 part 2 (runtime lane, M3 plan row C7; M3-CONTRACT C6.5; r5c BR-4–BR-7; P-133, P-134, P-142, P-242, P-243,
// P-256): documents read into proposed facts, one "Confirm & use" per document, and the typed-versus-document check.
//   * A case-level upload (a document with no checklist line, e.g. a letter of invitation, Sample) is the person's, as a
//     checklist upload is (case_document, checklist_line_id null). Uploading reads nothing (P-134 D4, C6.5-2).
//   * "Fill this from documents" on a section reads the person's current documents that can give a fact of that section,
//     each once (a document's read is stored: document_review and its read_value rows, BR-4: apart from answers), by its
//     reader: a passport by its coded lines, by rules (engine/runtime/mrz.ts; no AI, no OCR, US$0); a letter or record by
//     AI vision, replayed from a saved read only (US$0; live AI is refused here: P-175, the founder's Go per paid run,
//     P-295). Any other identity document is read by a person, never by AI (P-134, engine/identity-documents.ts).
//   * QA-352 (the tech lead's ruling P-437: every checklist document that offers "Fill this from documents" is read by
//     some reader): which documents AI vision reads, and the facts each proposes, are the library's own data, never a
//     per-form or per-program list (P-319, P-425/P-426): a document type the library reads as a letter or record
//     (reader_profile.readerKind "letter_or_record"), that is no identity document, proposes the facts the library says
//     it supplies about its holder (supplies_facts). A document whose every such fact is the application's (a filing
//     fact, resolver R5: proof of funds gives the funds for the stay) is read for the application, wherever its line is.
//   * The cost card ("…/plan", P-110) comes first for AI reads: the live price (usual and worst, priced by the spend
//     ledger's own price table, p2/ledger.ts costUsd), whether live is allowed (never on this copy), and whether a saved
//     read can replay at US$0.
//   * "Confirm & use" (P-242): staff only, once per document, recording who and when. It writes each value that is new
//     or agrees, as VERIFIED with its provenance (source_json channel "document_read", document, page, reader), so it fills
//     at once; a value that differs from a current answer is never written: one open check (answer_check) per person and
//     fact, the typed answer kept (BR-7, documents challenge B1). A fact the release does not ask stays a read value.
//   * A check is resolved only with a reason (C6.5-14), keeping the answer or the document's value; while one is open,
//     Confirm section on its section answers 409 open_checks (runtime.ts) and the filing has a CRITICAL warning
//     (readiness-inputs.ts, C7.6 BR-7).
//   * Staff mark a current answer "checked against the document" (P-142 D3): a new VERIFIED version naming the document.
// Audit lines name the case by its short id, the document type and the facts, never a value or a reason (STANDARDS §5).
import { Body, Controller, Get, Headers, HttpCode, HttpException, HttpStatus, Inject, Injectable, Optional, Param, Post, Query, Res, UploadedFiles, UseGuards, UseInterceptors } from "@nestjs/common";
import type { Response } from "express";
import type { Prisma } from "@prisma/client";
import { AnyFilesInterceptor } from "@nestjs/platform-express";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { LETTER_READ_CARD, runCardUsd } from "../../../p2/ledger.ts";
import { problemFromZod } from "../../contracts/programs.ts";
import { INVISIBLE, MAX_DOCUMENT_BYTES, MAX_REASON } from "../../contracts/documents.ts";
import { CODED_IDENTITY, identityOf, identityWords, isIdentityName, isPassportPhoto } from "../../engine/identity-documents.ts";
import { MRZ_FACTS, readPassport } from "../../engine/runtime/mrz.ts";
import { isFilingFact } from "../../engine/resolver.ts";
import { checkValue, shapeOf } from "../../engine/runtime/case.ts";
import type { Snapshot } from "../../engine/snapshot.ts";
import { CaseActorGuard, checkedCaseFile } from "./case-checklist.ts";
import { actorOf, Audit, CaseRead, Db, fail, PROTOTYPE, type Actor } from "./core.ts";
import { aiLive } from "./sources.ts";
import { privateWords, Runtime, type Reached } from "./runtime.ts";
import { sameValue } from "./document-values.ts";
import { CASE_KINDS } from "./documents/case-kinds.ts";
import { CaseFiles, readCaseFile, withScannedCaseFile } from "./documents/store.ts";
import { ScanJob } from "./platform/files/scan/scan-job.ts";
import type { FilesPort } from "../../ports/files.ts";

/** QA-353: Fill from documents with nothing to read. Documents on file for the person that give no fact of this section a
 *  reader takes are named, and the answers are typed; only with none on file is the officer asked to upload one. */
export function nothingToReadWords(onFile: string[]): string {
  if (!onFile.length) return "No document of this person can give a fact of this section yet: upload it on the person's checklist line.";
  const names = onFile.length === 1 ? onFile[0] : `${onFile.slice(0, -1).join(", ")} and ${onFile.at(-1)}`;
  return `Nothing to read here: ${names} ${onFile.length === 1 ? "is" : "are"} on file, but no reader takes a fact of this section from ${onFile.length === 1 ? "it" : "them"}. Type the answers.`;
}
export { sameValue };

type H = string | undefined;
type Upload = { fieldname?: string; originalname?: string; mimetype?: string; buffer?: Buffer; size?: number };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FACT = /^[a-z][a-z0-9_]*\.[a-z0-9_.]+$/;
const short = (id: string) => id.slice(0, 8);

export const READERS = ["mrz", "ai_vision"] as const;
export type Reader = (typeof READERS)[number];
/** What a read value became at Confirm & use (read_value.state). */
export type ReadState = "proposed" | "used" | "agreed" | "conflict" | "not_asked";

/** Document kinds a person may upload with no checklist line (documents/case-kinds.ts, CS-D1u). */
export { CASE_KINDS };

/** A passport whose holder is someone else (the absent parent's copy on a minor's line): its coded lines are never read
 *  as the line's person's (resolver rule R11); a person reads it. */
const ABOUT_ANOTHER = /\babsent\b|\bparents?\b|\bparent's\b|\bguardians?\b|\bguardian's\b/;

/** A document type as the release's snapshot carries it (engine/snapshot.ts document_types): the library's own words for
 *  how it is read (reader_profile) and the facts it supplies (supplies_facts, whom each is about in supplies_about). */
export type LibraryType = { key: string; name: string; category?: string | null; supplies_facts?: readonly string[]; supplies_about?: Record<string, string>;
  reader_profile?: { readerKind?: unknown; identityDocument?: unknown } | null };
/** QA-352: the library's reader kind that AI vision reads (contracts/proposal-item.ts ReaderKind). Coded lines are read
 *  by rules, the printed layout waits for its reader (Textract, STANDARDS §1, not built), a person reads the rest. */
const AI_READ_KIND = "letter_or_record";

/** Which reader reads a document type and the facts it proposes (P-134: an identity document never goes to AI; a
 *  passport's own information page is read by its coded lines; a case-level kind by its own reader; QA-352: a letter or
 *  record by AI vision, with the facts the library says it supplies about its holder); null: a person reads it. A fact the
 *  library says is about someone else (the holder's spouse or parent) is never proposed by AI vision: a reader states its
 *  values about the holder (resolver R11), so nothing is attributed by guess. */
export function readerOf(type: LibraryType): { reader: Reader; supplies: readonly string[] } | null {
  const kind = CASE_KINDS[type.key];
  if (kind) return { reader: kind.reader, supplies: kind.supplies };
  const w = identityWords(`${type.name} ${type.key}`);
  if (CODED_IDENTITY.test(w) && !isPassportPhoto(type.name) && !ABOUT_ANOTHER.test(w)) return { reader: "mrz", supplies: MRZ_FACTS };
  const profile = type.reader_profile ?? {};
  // P-134 on every path (break B1): flagged, its category, or its name on the list: read by a person, never by AI.
  if (isIdentityName(type.name) || identityOf({ name: type.name, category: type.category, identityDocument: profile.identityDocument === true })) return null;
  if (profile.readerKind !== AI_READ_KIND) return null;
  const supplies = (type.supplies_facts ?? []).filter((f) => FACT.test(f) && (type.supplies_about?.[f] ?? "holder") === "holder");
  return supplies.length ? { reader: "ai_vision", supplies } : null;
}

/** QA-352: whom a document is read for: the application (the case's own subject) when every fact its reader proposes
 *  that this release asks is a filing fact (resolver R5) and the holder is a person; otherwise its holder (the person
 *  whose line holds it). A document that gives one person's facts and the application's stays its holder's: the
 *  application's facts are then not asked of the holder (Confirm & use lists them "not asked"), as before. */
export function readFor(s: Snapshot, supplies: readonly string[], holder: string, caseSubject: string | null): string {
  if (!caseSubject || holder === caseSubject) return holder;
  const asked = supplies.map((f) => placementsOf(s).find((p) => p.fact === f)).filter((p): p is Placement => !!p);
  return asked.length && asked.every((p) => isFilingFact(p.fact, p)) ? caseSubject : holder;
}

// ── The cost card for an AI read (P-110, P-295) ───────────────────────────────────────────────────────────────────────
/** One letter read by AI vision: the run card is the spend ledger's (p2/ledger.ts LETTER_READ_CARD), priced by its own
 *  price table, for `documents` letters. */
export function letterReadUsd(documents = 1): { usual_usd: number; worst_usd: number; model: string; attempts: number; basis: string } {
  return { model: LETTER_READ_CARD.model, attempts: LETTER_READ_CARD.attempts, basis: LETTER_READ_CARD.basis, ...runCardUsd(LETTER_READ_CARD, documents) };
}

/** A saved AI read (FQ-10: one live read with the founder's Go, saved, then replayed by the document's checksum at US$0). */
export type SavedRead = { document_sha256: string; reader: "ai_vision"; model?: string; cost_usd?: number;
  proposals: { fact: string; value: unknown; page?: number; confidence?: number; note?: string }[]; unreadable?: { fact: string; reason: string }[] };
const SAVED_READS = () => process.env.STUDIO_SAVED_READS_DIR || join(PROTOTYPE, "p2", "runs");
/** The saved read of a document's bytes, by checksum (studio-document-read-<sha256>[-…].json), or null. A file that does
 *  not hold a read of these bytes is ignored, never trusted. */
export function savedRead(sha256: string, dir = SAVED_READS()): SavedRead | null {
  if (!/^[0-9a-f]{64}$/.test(sha256) || !existsSync(dir)) return null;
  for (const f of readdirSync(dir).filter((x) => x.startsWith(`studio-document-read-${sha256}`) && x.endsWith(".json")).sort()) {
    try {
      const r = JSON.parse(readFileSync(join(dir, f), "utf8")) as SavedRead;
      if (r?.document_sha256 === sha256 && r.reader === "ai_vision" && Array.isArray(r.proposals) && r.proposals.every((p) => typeof p?.fact === "string" && FACT.test(p.fact))) return r;
    } catch { /* not a read: ignored */ }
  }
  return null;
}

// ── Requests ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const SubjectBody = z.object({ subjectId: z.string({ message: "Name the person (subjectId)." }).regex(UUID, "Name the person (subjectId)."), mode: z.enum(["replay", "live"], { message: "mode is replay or live." }).optional() });
/** Confirm & use (P-242) with the values the officer looked at (P-243, L-SA9; Lead 35 on #1369): the ids of the read
 *  values ticked "Matches the document". */
const ConfirmBody = SubjectBody.extend({ checked: z.array(z.string().regex(UUID, "checked lists read value ids."), { message: "checked lists read value ids." }).max(200).optional() });
const CaseUpload = z.object({ subjectId: z.string({ message: "Name the person the document belongs to (subjectId)." }).regex(UUID, "Name the person the document belongs to (subjectId)."),
  documentType: z.string({ message: "Name the document type (documentType)." }).regex(/^[a-z0-9_]{1,120}$/, "Name the document type (documentType).") });
const Resolve = z.object({
  keep: z.enum(["answer", "document"], { message: "Say which value to keep: answer or document." }),
  reason: z.string({ message: "Give a reason for keeping this value." }).transform((x) => x.replace(INVISIBLE, "").replace(BLANK_LETTERS, "").trim())
    .pipe(z.string().min(1, "Give a reason for keeping this value.").max(MAX_REASON, `A reason is at most ${MAX_REASON} characters.`).regex(/[\p{L}\p{N}]/u, "Give a reason in words.")),
  answerId: z.string().regex(UUID).nullable().optional(),
});
/** Letters that print as nothing (break m3: Hangul fillers, the braille blank, a soft hyphen): no reason is made of them. */
const BLANK_LETTERS = /[\u00ad\u115f\u1160\u2800\u3164\uffa0]/g;
/** CS-V1 part 2: the queries of GET /runtime/cases/:id/proposals and /checks, each value given once, as text (the
 *  words of the oneValue check they replace). */
const oneText = (key: string) => z.string({ error: `Give ${key} once.` }).max(100, `Keep ${key} to 100 characters.`).optional();
const queryOnly = (keys: string) => ({ error: (i: { code: string; keys?: string[] }) => i.code === "unrecognized_keys" ? `Not a filter here: ${(i.keys ?? []).join(", ")} (only ${keys}).` : "Give the filters as a query." });
const ProposalsQuery = z.strictObject({ subject: oneText("subject") }, queryOnly("subject"));
const ChecksQuery = z.strictObject({ subject: oneText("subject"), state: oneText("state").refine((s) => s === undefined || s === "open" || s === "resolved", "state is open or resolved.") }, queryOnly("subject, state"));
const Checked = z.object({ document: z.string({ message: "Name the document it was checked against." }).regex(UUID, "Name the document it was checked against.") });
function parse<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const r = schema.safeParse(input ?? {});
  if (!r.success) throw new HttpException(problemFromZod(r.error), HttpStatus.BAD_REQUEST);
  return r.data;
}
const problem = (status: number, code: string, title: string, detail: string, extra: Record<string, unknown> = {}): never => {
  throw new HttpException({ type: `https://expatready.local/problems/${code.replace(/_/g, "-")}`, title, status, code, detail, ...extra }, status);
};


/** Whether an answer is one the officer kept over this document's value with a reason: then it is never "checked
 *  against" that document, and no second check opens for it (Lead 36 on #1369). Only the latest resolved check of this
 *  person, document and fact counts (review n6 on 708b18717: a later check that kept the document ends an older keep),
 *  and only when it kept the answer. The answer kept is the one in force when it was resolved (review m1: resolve refuses
 *  unless it is sent the current answer, which may be newer than the one the check opened on; review n5: never the value
 *  the check opened on). The current answer is kept when it is that answer, or the same value saved again as a new row
 *  (review n1: Confirm section or a client's re-confirm). resolved: the resolved checks; history: every answer row of
 *  the person for these facts, superseded ones included. */
export function keptOver<K extends { fact: string; documentId: string; kept: string | null; resolvedAt: Date | null }>(
  resolved: K[], history: { id: string; canonicalFieldKey: string; valueJson: unknown; effectiveAt: Date }[], fact: string, documentId: string, answer: { id: string; valueJson: unknown }): K | undefined {
  const latest = resolved.filter((k) => k.fact === fact && k.documentId === documentId && k.resolvedAt).sort((a, b) => b.resolvedAt!.getTime() - a.resolvedAt!.getTime())[0];
  if (!latest || latest.kept !== "answer") return undefined;
  const inForce = history.filter((a) => a.canonicalFieldKey === fact && a.effectiveAt <= latest.resolvedAt!).sort((a, b) => b.effectiveAt.getTime() - a.effectiveAt.getTime())[0];
  return inForce && (inForce.id === answer.id || sameValue(fact, inForce.valueJson, answer.valueJson)) ? latest : undefined;
}

type Placement = { fact: string; section_id: string; repeats: string; scope?: string; question_text?: string };
/** P-243 ("no blanket one-click confirm"; Lead 35 on #1369, L-SA9): a value Confirm & use would write as it was read,
 *  without a passed check digit to back it, is looked at one by one: an expanded value of a fact this person is asked,
 *  that its question takes, and that agrees with the current answer or has none. A collapsed value (check digits
 *  passed), one that differs (it opens a check), one left for a person and one not asked need no tick. */
export function needsLook(s: Snapshot, caseRole: boolean, v: { fact: string; review: string; valueJson: unknown; state: string }, current: unknown): boolean {
  if (v.state !== "proposed" || v.review !== "expanded") return false;
  const place = placementsOf(s).find((p) => p.fact === v.fact), field = (s.canonical_fields as { id: string; value_type?: string }[]).find((f) => f.id === v.fact);
  if (!place || !field || place.repeats === "per_row" || field.value_type === "declaration" || isFilingFact(v.fact, place) !== caseRole) return false;
  if (notWritable(s, v.fact, v.valueJson)) return false;
  return current === undefined || current === null || sameValue(v.fact, current, typedOf(s, v.fact, v.valueJson));
}

/** Whether a file's text holds a passport's coded zone (break m7), by the rules reader (no AI). */
export const holdsPassportZone = (bytes: Buffer) => readPassport("check", bytes).zones > 0;
const placementsOf = (s: Snapshot) => s.placements as Placement[];
const labelOf = (s: Snapshot, fact: string) => placementsOf(s).find((p) => p.fact === fact)?.question_text || (fact.split(".").pop()!.replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase()));

/** The coded line's sex (ICAO Doc 9303 Part 4: F female, M male, X or < unspecified) in the words the release's question
 *  offers, when it offers them; otherwise the code stays as read and is left for a person (below). */
const SEX_WORDS: Record<string, string> = { F: "Female", M: "Male", X: "Unspecified" };
export function inReleaseWords(s: Snapshot, fact: string, value: unknown): { value: unknown; note?: string } {
  if (fact !== "person.sex" || typeof value !== "string" || !SEX_WORDS[value]) return { value };
  const want = SEX_WORDS[value].toLowerCase(), note = `The coded line reads "${value}" (ICAO Doc 9303: ${want}).`;
  // The answer list's key whose label is that word (break m4: the list stores keys such as f_female), else the form's
  // own choice; X is written only where the release offers "Unspecified" (never guessed as another word).
  const listed = (s.canonical_fields as { id: string; answer_list?: { values: { key: string; label: string }[] } }[]).find((f) => f.id === fact)?.answer_list?.values ?? [];
  // A label is the word, or the code then the word ("F Female", as the Visitor visa lists it).
  if (listed.length) { const v = listed.find((x) => [want, `${value.toLowerCase()} ${want}`].includes(x.label.trim().toLowerCase().replace(/\s+/g, " "))); return v ? { value: v.key, note } : { value }; }
  const word = (shapeOf(s, fact).choices ?? []).find((c) => c.toLowerCase() === want);
  return word ? { value: word, note } : { value };
}
/** Why a read value is not written by Confirm & use (left for a person to answer), or null: a value its own question's
 *  checks refuse, or a country given only as a coded-line code (a code is not the country's name; no code table is
 *  sourced yet), is never written and never opens a check. */
export function notWritable(s: Snapshot, fact: string, value: unknown): string | null {
  const type = (s.canonical_fields as { id: string; value_type?: string }[]).find((f) => f.id === fact)?.value_type;
  if (type === "country" && typeof value === "string" && /^[A-Z<]{3}$/.test(value)) return `The coded line gives only the country code "${value}": choose the country by hand.`;
  const t = inFactType(s, fact, value);
  if (t.why) return t.why;
  const problems = checkValue(s, fact, t.value);
  return problems.length ? `${problems.join(" ")} Answer it by hand.` : null;
}

/** QA-352 (P-294 ruling on #1444): a reader gives a value as the document prints it ("14200.00", "14,200",
 *  "CAD 14,200.00"); it is stored and used in the fact's own type. A number fact takes a whole number, with
 *  thousands commas, cents of .00 and Canadian dollars named (CAD, C$, CA$, CAD $, $ … CAD) where the question asks
 *  dollars. Anything else is never rounded or guessed: it stays as read, with the reason in words (why), and is left
 *  for a person. A value of another fact type is returned as it is. note: what the reader gave, when it changed. */
export function inFactType(s: Snapshot, fact: string, value: unknown): { value: unknown; why?: string; note?: string } {
  const type = (s.canonical_fields as { id: string; value_type?: string }[]).find((f) => f.id === fact)?.value_type;
  if (type !== "number") return { value };
  // Review m3 on 9d56a3538: a number the reader gave as a number obeys the same whole-number rule as text.
  if (typeof value === "number") return Number.isInteger(value) ? { value } : { value, why: `The reader gave ${value}, which is not a whole number; it is never rounded. Answer it by hand.` };
  if (typeof value !== "string") return { value };
  const read = value.trim().replace(/\s+/g, " ");
  if (/^\d+$/.test(read)) return { value: Number(read) };
  // Review n2: a thousands group never starts with 0 ("00,200" is no number).
  const m = /^(?:([A-Z]{0,3} ?\$|[A-Z]{1,3}) ?)?([1-9]\d{0,2}(?:,\d{3})+|\d+)(?:\.(\d+))?(?: ?([A-Z]{3}))?$/.exec(read);
  if (!m) return { value, why: `The reader gave "${value}", which is not a number this question can take. Answer it by hand.` };
  const [, before, digits, cents, after] = m;
  // Review m2: "$" beside CAD (CAD $, CAD$, $ … CAD) is Canadian dollars; C$ and CA$ name them too; a bare "$" does not.
  const sign = !!before?.endsWith("$"), code = before?.replace(/ ?\$$/, "") ?? "";
  const named = code ? (code === "CAD" || (sign && ["C", "CA"].includes(code)) ? "CAD" : before!.trim()) : null;
  if (named && after && named !== after) return { value, why: `The reader gave "${value}", naming two currencies (${named} and ${after}). Answer it by hand.` };
  const currency = named ?? after ?? (sign ? "$" : null);
  if (currency && currency !== "CAD") return { value, why: currency === "$" ? `The reader gave "${value}" without saying which dollars. Answer it in Canadian dollars by hand.` : `The reader gave "${value}", in ${currency}, not Canadian dollars. Convert it and answer it by hand.` };
  if (currency && !shapeOf(s, fact).money) return { value, why: `The reader gave "${value}", an amount of money, but this question takes a plain number. Answer it by hand.` };
  if (cents && /[1-9]/.test(cents)) return { value, why: `The reader gave "${value}", which is not a whole number; it is never rounded. Answer it by hand.` };
  return { value: Number(digits.replace(/,/g, "")), note: `The reader gave "${value}".` };
}
/** A stored read value in its fact's type, for comparing and writing (a read stored before QA-352's ruling included). */
export const typedOf = (s: Snapshot, fact: string, value: unknown) => { const t = inFactType(s, fact, value); return t.why ? value : t.value; };

@Injectable()
export class CaseDocuments {
  constructor(@Inject(Runtime) private readonly r: Runtime, @Inject(Db) private readonly db: Db, @Inject(Audit) private readonly audit: Audit,
    @Inject(CaseFiles) private readonly files: FilesPort,
    // SCAN-MULTIPART: the scan job, asked at once for a file this route stores (documents/store.ts withScannedCaseFile).
    @Optional() @Inject(ScanJob) private readonly scan: ScanJob | null = null) {}

  private person(c: Reached, subjectId: string) {
    const p = c.participants.find((x) => x.subjectId === subjectId.toLowerCase());
    if (!p) fail("That person is not on this case.", HttpStatus.NOT_FOUND);
    return p!;
  }
  private caseSubjectOf(c: Reached) { return c.participants.find((p) => p.role === "case")?.subjectId ?? null; }
  private typesOf(c: Reached) { return (this.r.snapshotOf(c).document_types ?? []) as LibraryType[]; }
  private typeName(c: Reached, key: string) { return CASE_KINDS[key]?.name ?? this.typesOf(c).find((t) => t.key === key)?.name ?? key.replace(/_/g, " "); }
  /** A document type as this case's release carries it (QA-352: its reader and facts are the library's), else its name. */
  private typeOf(c: Reached, key: string): LibraryType { return this.typesOf(c).find((t) => t.key === key) ?? { key, name: this.typeName(c, key) }; }
  /** QA-352 review m1: a document read for someone other than its holder (each applicant's proof of funds, read for the
   *  application) names whose it is, so two of the same kind are told apart. */
  private docName(c: Reached, d: { documentType: string; subjectId: string }, forSubject: string) {
    const holder = d.subjectId === forSubject ? null : c.participants.find((p) => p.subjectId === d.subjectId)?.subject.label;
    return holder ? `${this.typeName(c, d.documentType)} · ${holder}` : this.typeName(c, d.documentType);
  }
  /** QA-352: whom a document is read for (readFor): the application for a document whose facts are all the application's. */
  private aboutOf(c: Reached, d: { documentType: string; subjectId: string }) {
    return readFor(this.r.snapshotOf(c), readerOf(this.typeOf(c, d.documentType))?.supplies ?? [], d.subjectId, this.caseSubjectOf(c));
  }

  /** POST /runtime/cases/:id/documents: one file with no checklist line, the person's (the officer or the case's client). */
  async upload(actor: Actor, caseId: string, files: Upload[] | undefined, body: unknown) {
    const t = await this.caseUploadTarget(actor, caseId, body);
    const f = (files ?? []).filter((x) => x.buffer);
    if (f.length !== 1 || f[0].fieldname !== "file") fail(`Send one file, in the field "file". Nothing was stored.`);
    const checked = await checkedCaseFile(f[0]);   // CS-D1t (R1.67): PF-F4's one check, before anything is written
    // CS-D1 part 1: the bytes go to FilesPort before the row's transaction; a failed write deletes them (documents/store.ts).
    // SCAN-MULTIPART: with its scan record in the row's transaction, then scanned at once (never served before its scan).
    return withScannedCaseFile(this.db, this.scan, this.files, t.c.firmId, t.who.subjectId, checked.extension, f[0].buffer!, checked.mediaType,
      (tx, stored) => this.storeVersion(tx, t, f[0].buffer!, checked, actor, actor.id, stored));
  }

  /** CS-D1u: who may store a document with no checklist line, for whom and of which type, checked before any byte is
   *  read (the multipart route, and the STAFF upload door at the rail's creation, documents/staff-door.ts). */
  async caseUploadTarget(actor: Actor, caseId: string, body: unknown) {
    const c = await this.r.reach(actor, caseId, "answer");
    const b = parse(CaseUpload, body);
    const who = this.person(c, b.subjectId);
    // C6.16 BR-7: a client never stores a file for a person kept private from them.
    if (!(actor.duties as readonly string[]).includes("case") && this.r.hiddenFromClient(c, who.subjectId)) fail(privateWords(who.subject.label), HttpStatus.FORBIDDEN);
    // Break M5: a document the release lists goes on its checklist line (its own rules: Not applicable, requested, sets);
    // only a kind with no line (a letter of invitation, Sample) is uploaded here.
    if (!CASE_KINDS[b.documentType]) fail(this.typesOf(c).some((t) => t.key === b.documentType) ? `${this.typeName(c, b.documentType)} has its own line on the person's checklist: upload it there. Nothing was stored.` : `"${b.documentType}" is not a document that can be added without a checklist line. Nothing was stored.`, HttpStatus.UNPROCESSABLE_ENTITY);
    return { c, who, documentType: b.documentType };
  }

  /** CS-D1u: one version of a document with no checklist line, in the caller's transaction (the multipart route's own, or
   *  the rail's finish, with the stored file's bytes): one current per person and type, the earlier kept as history, and
   *  the audit line. `by` is the audit actor (a signed-in staff member's `staff:<id>`, J-72), else the simulated person.
   *  CS-D1 part 1: `stored` is the file's key, already in FilesPort: the rail's own when it came through an upload door
   *  (with its plat_file row, so PF-F3's gate judges every read), else the one withScannedCaseFile put (with its id and its plat_file row, SCAN-MULTIPART). */
  async storeVersion(tx: Prisma.TransactionClient, t: Awaited<ReturnType<CaseDocuments["caseUploadTarget"]>>, bytes: Uint8Array, checked: Awaited<ReturnType<typeof checkedCaseFile>>, actor: Actor, by: string = actor.id, stored: { key: string; docId?: string }) {
    const { c, who, documentType } = t;
    const docId = stored.docId ?? randomUUID(), key = stored.key, sha256 = createHash("sha256").update(bytes).digest("hex");
    const now = new Date();
    // One current file per person and type (case_document_one_current): the earlier one is kept as history.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`case-document|${who.subjectId}|${documentType}`}))`;
    await tx.caseDocument.updateMany({ where: { subjectId: who.subjectId, documentType, current: true }, data: { current: false, supersededAt: now } });
    await tx.caseDocument.create({ data: { id: docId, workspaceId: c.workspaceId, subjectId: who.subjectId, documentType, checklistLineId: null, fileName: checked.name,
      mediaType: checked.mediaType, sizeBytes: bytes.length, sha256, firmId: c.firmId, storageKey: key, uploadedBy: actor.id, uploadedAt: now } });
    await new Audit(tx as unknown as Db).log(c.workspaceId, by, "uploaded", "case document", docId, `${actor.name} uploaded ${this.typeName(c, documentType)} for the ${who.role.replace(/_/g, " ")} on case ${short(c.id)} (${checked.extension.toUpperCase()}, ${bytes.length} bytes; no checklist line${checked.flagWords})`);
    return { document: { id: docId, subject: who.subjectId, document_type: documentType, document_name: this.typeName(c, documentType), current: true, file_name: checked.name,
      media_type: checked.mediaType, size_bytes: bytes.length, sha256, uploaded_by: actor.id, uploaded_at: now.toISOString() } };
  }

  /** The section's facts and the person's current documents that can give one of them, each with its reader. */
  private async scope(c: Reached, section: string, subjectId: string) {
    const s = this.r.snapshotOf(c);
    const facts = new Set(placementsOf(s).filter((p) => p.section_id === section).map((p) => p.fact));
    if (!facts.size) fail("No such section in this case's release.", HttpStatus.NOT_FOUND);
    const who = this.person(c, subjectId);
    // QA-352: the documents read for this person: their own, and, for the application, any member's document whose facts
    // are all the application's (proof of funds on Client A's line gives the funds for the stay).
    const all = await this.db.caseDocument.findMany({ where: { subjectId: { in: c.participants.map((p) => p.subjectId) }, current: true }, orderBy: [{ uploadedAt: "asc" }, { id: "asc" }] });
    const docs = all.filter((d) => d.subjectId === who.subjectId || this.aboutOf(c, d) === who.subjectId);
    const read = docs.map((d) => ({ d, by: readerOf(this.typeOf(c, d.documentType)), about: this.aboutOf(c, d) }));
    const inScope = read.filter((x) => x.by && x.about === who.subjectId && x.by.supplies.some((f) => facts.has(f)));
    // An identity document a person reads (P-134) is named, so the officer knows why nothing was proposed from it.
    // Challenge M3: only an identity document about this person is named (proof of funds is no identity document; the
    // absent parent's passport copy is about someone else, resolver rule R11, so it is never offered for this person).
    const byPerson = read.filter((x) => !x.by && x.d.subjectId === who.subjectId && isIdentityName(this.typeName(c, x.d.documentType)) && !ABOUT_ANOTHER.test(identityWords(`${this.typeName(c, x.d.documentType)} ${x.d.documentType}`)))
      .map((x) => ({ document: x.d.id, document_name: this.typeName(c, x.d.documentType), why: "Read by a person: an identity document is never sent to AI, and this one has no coded lines the rules can read." }));
    // QA-353: the documents on file for this person that give no fact of this section a reader takes (each named once), so
    // "upload it" is never said about a document already uploaded. Only documents read for this person (break F3: a
    // document read for another person is never named for this person). A reader-less copy filed on this person's line
    // (an absent parent's passport copy) reads as this person's, as resolver rule R11's readFor gives the holder.
    const onFile = [...new Set(read.filter((x) => !inScope.includes(x) && x.about === who.subjectId).map((x) => this.typeName(c, x.d.documentType)))];
    return { s, facts, who, docs: inScope.map((x) => ({ ...x.d, reader: x.by!.reader, about: x.about })), byPerson, onFile };
  }

  /** POST …/sections/:s/fill-from-documents/plan: the cost card before any AI read (P-110). */
  async plan(actor: Actor, caseId: string, section: string, body: unknown) {
    const c = await this.r.reach(actor, caseId, "officer");
    const b = parse(SubjectBody, body);
    const { docs } = await this.scope(c, section, b.subjectId);
    const ai = docs.filter((d) => d.reader === "ai_vision");
    const replay = ai.map((d) => ({ document: d.id, document_name: this.docName(c, d, b.subjectId), replay_available: !!savedRead(d.sha256) }));
    // QA-352 review m2: a stored read costs nothing again, so only the AI documents not read yet are priced.
    const readIds = new Set((ai.length ? await this.db.documentReview.findMany({ where: { documentId: { in: ai.map((d) => d.id) } }, select: { documentId: true } }) : []).map((x) => x.documentId));
    const toRead = ai.filter((d) => !readIds.has(d.id)).length;
    const live = letterReadUsd(toRead);
    return { section, subject: b.subjectId,
      documents: docs.map((d) => ({ document: d.id, document_name: this.docName(c, d, b.subjectId), reader: d.reader, cost_usd: 0 })),
      estimate: toRead ? { live_usd: live.worst_usd, usual_usd: live.usual_usd, worst_usd: live.worst_usd, replay_usd: 0, model: live.model, attempts: live.attempts, basis: live.basis }
        : { live_usd: 0, usual_usd: 0, worst_usd: 0, replay_usd: 0, model: null, attempts: 0, basis: ai.length ? "Every document here read by AI is read already: its stored read costs nothing again." : "No document here is read by AI: the rules read it at no cost." },
      // A live read needs live AI on and the founder's Go for this run (P-295); this copy never makes one (P-175).
      live_allowed: false,
      live_why: aiLive() ? "A live read needs the founder's go-ahead for this run, with its cost shown first, and is not built yet. A saved read replays at no cost." : "Live AI is off on this copy. Nothing is sent; a saved read replays at no cost.",
      replay_available: ai.length > 0 && replay.every((x) => x.replay_available), replay };
  }

  /** The stored read of a document, made once (later calls return it as stored). */
  private async readOnce(actor: Actor, c: Reached, d: { id: string; subjectId: string; sha256: string; documentType: string; reader: Reader; about: string }, mode: "replay" | "live" | undefined) {
    const have = await this.db.documentReview.findUnique({ where: { documentId: d.id } });
    if (have) return have;
    let proposals: { fact: string; value: unknown; page: number; confidence: number; review: "collapsed" | "expanded"; checked: boolean; note?: string }[];
    let unreadable: { fact: string; reason: string }[], replayed = false;
    if (d.reader === "mrz") {
      const pdf = await this.bytesOf(d.id);
      const r = readPassport(d.id, pdf);
      const snap = this.r.snapshotOf(c);
      proposals = r.proposals.map((p) => { const w = inReleaseWords(snap, p.fact, p.value), note = [p.note, w.note].filter(Boolean).join(" ");
        return { fact: p.fact, value: w.value, page: p.source.page, confidence: p.confidence, review: p.review, checked: p.checked, ...(note ? { note } : {}) }; });
      unreadable = r.unreadable;
    } else {
      // Break m7 (P-134): the label never decides alone: a file whose text holds a passport's coded lines is an identity
      // document and is never sent to AI, whatever it was uploaded as.
      if (holdsPassportZone(await this.bytesOf(d.id))) problem(409, "identity_document", "Not possible now", "This file holds a passport's coded lines: an identity document is never sent to AI. Upload it on the person's passport line. Nothing was read.");
      if (mode === "live") problem(409, "live_refused", "Not possible now", aiLive() ? "A live read needs the founder's go-ahead for this run, with its cost shown first, and is not built yet. Nothing was read; no cost." : "Live AI is off on this copy. Nothing was read; no cost.");
      if (mode !== "replay") problem(409, "cost_first", "See the cost first", `${this.typeName(c, d.documentType)} is read by AI: see its cost first, then replay a saved read at no cost. Nothing was read.`);
      const saved = savedRead(d.sha256);
      if (!saved) problem(409, "no_saved_read", "No saved read", `There is no saved read of this ${this.typeName(c, d.documentType)} yet. Nothing was read; no cost.`);
      const supplies = new Set(readerOf(this.typeOf(c, d.documentType))?.supplies ?? []);
      proposals = saved!.proposals.filter((p) => supplies.has(p.fact)).map((p) => ({ fact: p.fact, value: p.value, page: Math.max(1, Math.trunc(Number(p.page ?? 1)) || 1), confidence: Math.min(1, Math.max(0, Number(p.confidence ?? 0.5) || 0)), review: "expanded" as const, checked: false, ...(p.note ? { note: String(p.note).slice(0, 300) } : {}) }));
      unreadable = (saved!.unreadable ?? []).filter((u) => supplies.has(u.fact)).map((u) => ({ fact: u.fact, reason: String(u.reason).slice(0, 300) }));
      replayed = true;
    }
    // QA-352 (P-294 ruling on #1444): each value is stored in its fact's own type, noting what the document printed; a
    // value the type cannot hold is stored as read and stays a proposal with its reason (notWritable).
    const snapshot = this.r.snapshotOf(c);
    proposals = proposals.map((p) => { const t = inFactType(snapshot, p.fact, p.value);
      return t.why || !t.note ? (t.why ? p : { ...p, value: t.value }) : { ...p, value: t.value, note: [p.note, t.note].filter(Boolean).join(" ").slice(0, 300) }; });
    try {
      return await this.db.$transaction(async (tx) => {
        // QA-352: the read is the person's it is read for (the application's for proof of funds), so its values, checks
        // and Confirm & use are that person's, as the section that asked for it.
        const review = await tx.documentReview.create({ data: { workspaceId: c.workspaceId, caseId: c.id, subjectId: d.about, documentId: d.id, reader: d.reader, replayed, unreadable, readBy: actor.id } });
        if (proposals.length) await tx.readValue.createMany({ data: proposals.map((p) => ({ workspaceId: c.workspaceId, caseId: c.id, reviewId: review.id, documentId: d.id, subjectId: d.about, fact: p.fact, valueJson: p.value as object, page: p.page, reader: d.reader, confidence: p.confidence, review: p.review, checked: p.checked, note: p.note ?? null })) });
        return review;
      });
    } catch (e) {
      // The same document read twice at the same moment: one read is stored; the other takes it.
      if ((e as { code?: string }).code === "P2002") { const again = await this.db.documentReview.findUnique({ where: { documentId: d.id } }); if (again) return again; }
      throw e;
    }
  }

  /** GET /runtime/documents/:id/file (challenge M1, rows.md "documents challenge M7"): the stored file, staff of the
   *  case's firm only, so the officer can see the page while checking names and dates. Never a client's other case,
   *  never another firm (404 in the same words as an unknown id). */
  async file(actor: Actor, documentId: string) {
    const x = await this.reachDocument(actor, documentId);
    const bytes = await x.bytes();
    await this.audit.log(x.workspaceId, actor.id, "viewed", "case document", x.document.id, `${actor.name} viewed ${x.typeName} on case ${short(x.caseId)}`);
    return { bytes, media: x.document.mediaType, name: x.document.fileName };
  }

  /** CS-D5 (the one export it adds here): a stored document reached exactly as `file()` reaches it (staff of the case's
   *  firm, `"officer"`; 404 in the same words for an unknown id or another firm), WITHOUT writing "viewed": its record,
   *  its case's workspace and number, its type's name and a reader of its checked bytes. The preview writes its own line. */
  async reachDocument(actor: Actor, documentId: string) {
    if (!UUID.test(documentId)) fail("No such document.", HttpStatus.NOT_FOUND);
    const d = await this.db.caseDocument.findUnique({ where: { id: documentId.toLowerCase() } });
    const p = d ? await this.db.caseParticipant.findFirst({ where: { subjectId: d.subjectId }, select: { caseId: true } }) : null;
    if (!d || !p) fail("No such document.", HttpStatus.NOT_FOUND);
    const c = await this.r.reach(actor, p!.caseId, "officer").catch((e: unknown) => { if (e instanceof HttpException && e.getStatus() === HttpStatus.NOT_FOUND) fail("No such document.", HttpStatus.NOT_FOUND); throw e; });
    const document = d!;
    return { document, workspaceId: c.workspaceId, caseId: c.id, typeName: this.typeName(c, document.documentType), bytes: () => this.bytesOf(document.id) };
  }

  /** A stored document's bytes through FilesPort and its scan gate (409 while scanning, 410 once quarantined: QA-819),
   *  checked against its sha256 (documents/store.ts). */
  private async bytesOf(documentId: string): Promise<Buffer> {
    const d = await this.db.caseDocument.findUnique({ where: { id: documentId } });
    if (!d) fail("No such document.", HttpStatus.NOT_FOUND);
    return readCaseFile(this.files, d!);
  }

  /** The proposals and reviews of a person's current documents (or of the given ones), as the contract shows them. */
  private async shown(c: Reached, subjectId: string, documents?: string[]) {
    const s = this.r.snapshotOf(c);
    // QA-352: the reviews read for this person (a member's proof of funds is the application's), of current files only.
    const current = await this.db.caseDocument.findMany({ where: { subjectId: { in: c.participants.map((p) => p.subjectId) }, current: true, ...(documents ? { id: { in: documents } } : {}) }, select: { id: true, documentType: true, fileName: true, subjectId: true } });
    const reviews = current.length ? await this.db.documentReview.findMany({ where: { documentId: { in: current.map((d) => d.id) }, subjectId }, include: { values: { orderBy: [{ fact: "asc" }] } }, orderBy: [{ readAt: "asc" }, { id: "asc" }] }) : [];
    const ids = reviews.map((r) => r.documentId);
    const facts = [...new Set(reviews.flatMap((r) => r.values.map((v) => v.fact)))];
    const answers = facts.length ? await this.db.clientCanonicalAnswer.findMany({ where: { subjectId, rowKey: null, supersededById: null, canonicalFieldKey: { in: facts } }, select: { id: true, canonicalFieldKey: true, valueJson: true, effectiveAt: true } }) : [];
    const answerOf = new Map(answers.map((a) => [a.canonicalFieldKey, a]));
    const resolved = ids.length ? await this.db.answerCheck.findMany({ where: { subjectId, documentId: { in: ids }, state: "resolved" }, select: { fact: true, documentId: true, kept: true, resolvedAt: true } }) : [];
    const history = resolved.some((k) => k.kept === "answer") ? await this.db.clientCanonicalAnswer.findMany({ where: { subjectId, rowKey: null, canonicalFieldKey: { in: [...new Set(resolved.map((k) => k.fact))] } }, select: { id: true, canonicalFieldKey: true, valueJson: true, effectiveAt: true } }) : [];
    const order = (f: string) => { const i = (MRZ_FACTS as readonly string[]).indexOf(f); return i < 0 ? 100 : i; };
    const proposals = reviews.flatMap((r) => [...r.values].sort((a, b) => order(a.fact) - order(b.fact) || a.fact.localeCompare(b.fact)).map((v) => ({
      id: v.id, fact: v.fact, label: labelOf(s, v.fact), value: typedOf(s, v.fact, v.valueJson), subject: v.subjectId,
      source: { document: v.documentId, page: v.page, reader: v.reader as Reader }, confidence: v.confidence, state: v.state as ReadState,
      review: v.review as "collapsed" | "expanded", checked: v.checked, replayed: r.replayed, ...(v.note ? { note: v.note } : {}),
      asked: placementsOf(s).some((p) => p.fact === v.fact), answer_id: v.answerId,
      // What the person has now, whether this value differs from it (Confirm & use would open a check), and why Confirm &
      // use would leave it for a person: the server's own rules, so a screen never repeats them.
      current: answerOf.has(v.fact) ? { answer_id: answerOf.get(v.fact)!.id, value: answerOf.get(v.fact)!.valueJson } : null,
      // A value left for a person is never written and never opens a check, so it never "differs" (drawer walk, 8 Nov).
      differs: !(v.state === "proposed" && notWritable(s, v.fact, v.valueJson)) && answerOf.has(v.fact) && !sameValue(v.fact, answerOf.get(v.fact)!.valueJson, typedOf(s, v.fact, v.valueJson)),
      left_why: v.state === "proposed" ? notWritable(s, v.fact, v.valueJson) : null,
      // Review n4 on f9bea4a3b: whether the answer the person has now is one the officer kept over this document (so the
      // drawer says so and offers no mark); an answer typed after that resolve is not, and differs like any other.
      kept_over: answerOf.has(v.fact) && !sameValue(v.fact, answerOf.get(v.fact)!.valueJson, typedOf(s, v.fact, v.valueJson)) && !!keptOver(resolved, history, v.fact, v.documentId, answerOf.get(v.fact)!),
      // L-SA9: whether Confirm & use waits for a tick on this value (the server's own rule, so the drawer never repeats it).
      needs_look: needsLook(s, subjectId === this.caseSubjectOf(c), v, answerOf.get(v.fact)?.valueJson) })));
    return {
      proposals,
      reviews: reviews.map((r) => { const d = current.find((x) => x.id === r.documentId)!; return {
        id: r.id, document: r.documentId, document_name: this.docName(c, d, subjectId), file_name: d.fileName, reader: r.reader as Reader, replayed: r.replayed,
        confirm: "one_per_document" as const, collapsed: r.values.filter((v) => v.review === "collapsed").map((v) => v.fact), expanded: r.values.filter((v) => v.review === "expanded").map((v) => v.fact),
        read: { by: r.readBy, at: r.readAt.toISOString() }, confirmed: r.confirmedBy ? { by: r.confirmedBy, at: r.confirmedAt!.toISOString() } : null,
        // The coded lines' check digits in one word (passed: values are collapsed; failed: a value's own check digit did not
        // match; null: not a coded-line read), and the facts this document can be evidence for (checked-against-document
        // accepts only these): the server's own rules, so a screen never works them out (STANDARDS §7).
        check_digits: r.reader !== "mrz" ? null : r.values.some((v) => v.review === "collapsed") ? "passed" : (r.unreadable as { reason: string }[]).some((u) => /check digit/i.test(u.reason)) ? "failed" : "incomplete",
        evidence: [...(readerOf(this.typeOf(c, d.documentType))?.supplies ?? [])] }; }),
      unreadable: reviews.flatMap((r) => (r.unreadable as { fact: string; reason: string }[]).map((u) => ({ ...u, label: labelOf(s, u.fact), document: r.documentId }))),
    };
  }

  /** POST …/sections/:s/fill-from-documents: reads the section's documents (each once) and shows their proposals. */
  async fill(actor: Actor, caseId: string, section: string, body: unknown) {
    const c = await this.r.reach(actor, caseId, "officer");
    const b = parse(SubjectBody, body);
    const { docs, byPerson, who, onFile } = await this.scope(c, section, b.subjectId);
    // Documents read by rules first (US$0), so a letter refused below never undoes or hides a passport's read. Without a
    // mode, an unread AI document is not read: it waits for its cost card; with nothing else to show, the request answers
    // 409 cost_first (a letter alone). QA-352 review M1 on 43a29fc4b: several AI documents can be read for one person
    // (each applicant's proof of funds for the application), so one document that cannot be read (no saved read, an
    // identity document) never hides the reads, values and open checks of the others: it is listed on its own.
    const rules = docs.filter((d) => d.reader !== "ai_vision"), ai = docs.filter((d) => d.reader === "ai_vision");
    const readAll = async (list: typeof docs) => {
      let fresh = 0;
      for (const d of list) { const had = await this.db.documentReview.count({ where: { documentId: d.id } }); await this.readOnce(actor, c, d, b.mode); if (!had) fresh++; }
      if (fresh) await this.audit.log(c.workspaceId, actor.id, "read", "case document", section, `${actor.name} read ${fresh} document${fresh === 1 ? "" : "s"} for the ${who.role.replace(/_/g, " ")} in ${section} on case ${short(c.id)} (${[...new Set(list.map((d) => d.reader))].join(", ")}; US$0)`);
    };
    await readAll(rules);
    const readBefore = new Set((ai.length ? await this.db.documentReview.findMany({ where: { documentId: { in: ai.map((d) => d.id) } }, select: { documentId: true } }) : []).map((x) => x.documentId));
    const unread = ai.filter((d) => !readBefore.has(d.id));
    const waiting: { d: (typeof docs)[number]; code: string; why: string }[] = [];
    if (!b.mode) {
      if (unread.length && !rules.length && !readBefore.size) await readAll(unread); // nothing else to show: 409 cost_first, as before
      for (const d of unread) waiting.push({ d, code: "cost_first", why: "Read by AI: see its cost first, then replay a saved read at no cost." });
    } else {
      const refused: { d: (typeof docs)[number]; e: HttpException }[] = [], read: typeof docs = [];
      for (const d of unread) {
        try { await this.readOnce(actor, c, d, b.mode); read.push(d); }
        catch (e) {
          const code = e instanceof HttpException ? (e.getResponse() as { code?: string }).code : undefined;
          if (code !== "no_saved_read" && code !== "identity_document") throw e; // live refused, a changed file: the whole request
          refused.push({ d, e: e as HttpException });
        }
      }
      if (read.length) await this.audit.log(c.workspaceId, actor.id, "read", "case document", section, `${actor.name} read ${read.length} document${read.length === 1 ? "" : "s"} for the ${who.role.replace(/_/g, " ")} in ${section} on case ${short(c.id)} (ai_vision; US$0)`);
      // Nothing else to show: the one refusal answers as before (409 no_saved_read or identity_document).
      if (refused.length && !rules.length && !readBefore.size && !read.length) throw refused[0].e;
      for (const x of refused) waiting.push({ d: x.d, code: (x.e.getResponse() as { code: string }).code, why: (x.e.getResponse() as { detail: string }).detail });
    }
    const out = await this.shown(c, who.subjectId, docs.filter((d) => !waiting.some((w) => w.d.id === d.id)).map((d) => d.id));
    return { section, subject: who.subjectId, ...out, not_read: byPerson, cost_usd: 0,
      waiting_for_cost: waiting.map((w) => ({ document: w.d.id, document_name: this.docName(c, w.d, who.subjectId), code: w.code, why: w.why })),
      message: docs.length ? `${out.proposals.length} value${out.proposals.length === 1 ? "" : "s"} proposed from ${docs.length} document${docs.length === 1 ? "" : "s"}: nothing is an answer until you Confirm & use each document.` : nothingToReadWords(onFile) };
  }

  /** GET /runtime/cases/:id/proposals?subject=: the person's (or every person's) read values and reviews. */
  async proposals(actor: Actor, caseId: string, qIn: unknown) {
    const c = await this.r.reach(actor, caseId, "officer");
    const q = parse(ProposalsQuery, qIn);
    const subjects = q.subject ? [this.person(c, q.subject).subjectId] : c.participants.map((p) => p.subjectId);
    const all = await Promise.all(subjects.map((s) => this.shown(c, s)));
    return { proposals: all.flatMap((x) => x.proposals), reviews: all.flatMap((x) => x.reviews), unreadable: all.flatMap((x) => x.unreadable) };
  }

  /** POST …/documents/:doc/confirm-and-use (P-242): one review per document, staff only. */
  async confirmAndUse(actor: Actor, caseId: string, documentId: string, body: unknown) {
    const c = await this.r.reach(actor, caseId, "officer");
    const b = parse(ConfirmBody, body);
    if (!UUID.test(documentId)) fail("No such document.", HttpStatus.NOT_FOUND);
    const who = this.person(c, b.subjectId);
    const doc = await this.db.caseDocument.findFirst({ where: { id: documentId.toLowerCase(), subjectId: { in: c.participants.map((p) => p.subjectId) } } });
    if (!doc) fail("No such document on this case.", HttpStatus.NOT_FOUND);
    const review = await this.db.documentReview.findUnique({ where: { documentId: doc!.id }, include: { values: true } });
    // QA-352: a document is confirmed on the person it is read for (the application, for proof of funds).
    if ((review?.subjectId ?? this.aboutOf(c, doc!)) !== who.subjectId) fail("This document is not this person's: confirm it on its own person.", HttpStatus.UNPROCESSABLE_ENTITY);
    if (!doc!.current) problem(409, "not_current", "Not possible now", "A newer file of this document was uploaded: read and confirm that one. Nothing was written.");
    if (!review) problem(409, "not_read", "Not possible now", "This document has not been read yet: run \"Fill this from documents\" first. Nothing was written.");
    if (review!.confirmedBy) problem(409, "already_confirmed", "Already confirmed", `This document was already confirmed and used by ${nameOf(review!.confirmedBy)} on ${review!.confirmedAt!.toISOString()}: one Confirm & use per document. Nothing was written.`, { confirmed: { by: review!.confirmedBy, at: review!.confirmedAt!.toISOString() } });
    const s = this.r.snapshotOf(c), caseRole = who.role === "case";
    const fields = s.canonical_fields as { id: string; item_version: number; value_type?: string }[];
    const at = new Date();
    const out = { used: [] as string[], agreed: [] as string[], checks: [] as { id: string; fact: string }[], not_asked: [] as string[], left: [] as { fact: string; why: string }[], closed: [] as string[] };
    await this.db.$transaction(async (tx) => {
      // One Confirm & use per document: the review row is the lock (a second one at the same moment writes nothing).
      const n = await tx.documentReview.updateMany({ where: { id: review!.id, confirmedBy: null }, data: { confirmedBy: actor.id, confirmedAt: at } });
      if (n.count !== 1) problem(409, "already_confirmed", "Already confirmed", "This document was confirmed by someone else at the same moment: one Confirm & use per document. Nothing was written.");
      // L-SA9 (P-243): every value that needs a look was ticked; a tick names a value of this document only.
      const ticked = new Set((b.checked ?? []).map((x) => x.toLowerCase()));
      const foreign = [...ticked].filter((id) => !review!.values.some((v) => v.id === id));
      if (foreign.length) problem(422, "not_this_document", "Not possible now", "A ticked value is not one of this document's. Read the document again, then Confirm & use. Nothing was written.");
      const now = new Map((await tx.clientCanonicalAnswer.findMany({ where: { subjectId: who.subjectId, rowKey: null, supersededById: null, canonicalFieldKey: { in: review!.values.map((v) => v.fact) } }, select: { canonicalFieldKey: true, valueJson: true } })).map((a) => [a.canonicalFieldKey, a.valueJson]));
      const unlooked = review!.values.filter((v) => needsLook(s, caseRole, v, now.get(v.fact)) && !ticked.has(v.id));
      if (unlooked.length) problem(422, "not_checked", "Look at each value first", `Tick or correct each value first: ${unlooked.map((v) => labelOf(s, v.fact)).join(", ")} ${unlooked.length === 1 ? "is" : "are"} not ticked. Nothing was written.`, { missing: unlooked.map((v) => ({ id: v.id, fact: v.fact, label: labelOf(s, v.fact) })) });
      // Break B1: a check from a file this person has since replaced is closed by this Confirm & use, keeping the answer,
      // with the reason in words (never left open to overwrite what the newer file agrees with).
      const replaced = await tx.answerCheck.findMany({ where: { subjectId: who.subjectId, state: "open", fact: { in: review!.values.map((v) => v.fact) }, documentId: { not: doc!.id } }, select: { id: true, documentId: true } });
      const stillCurrent = new Set((replaced.length ? await tx.caseDocument.findMany({ where: { id: { in: replaced.map((x) => x.documentId) }, current: true }, select: { id: true } }) : []).map((x) => x.id));
      for (const k of replaced.filter((x) => !stillCurrent.has(x.documentId))) {
        await tx.answerCheck.updateMany({ where: { id: k.id, state: "open" }, data: { state: "resolved", kept: "answer", reason: `Its file was replaced by a newer ${this.typeName(c, doc!.documentType)}, confirmed and used on ${at.toISOString().slice(0, 10)}.`, resolvedBy: actor.id, resolvedAt: at } });
        out.closed.push(k.id);
      }
      for (const v of review!.values) {
        const place = placementsOf(s).find((p) => p.fact === v.fact), field = fields.find((f) => f.id === v.fact);
        const def = place && field && place.repeats !== "per_row" && field.value_type !== "declaration" && isFilingFact(v.fact, place) === caseRole
          ? await tx.canonicalField.findFirst({ where: { workspaceId: c.workspaceId, canonicalFieldKey: v.fact, version: field.item_version } }) : null;
        if (!def) { await tx.readValue.update({ where: { id: v.id }, data: { state: "not_asked" } }); out.not_asked.push(v.fact); continue; }
        const why = notWritable(s, v.fact, v.valueJson);
        if (why) {
          // Stays a proposal; listed "left for you" only while nobody has answered it (the drawer's in-place answer).
          if (!(await tx.clientCanonicalAnswer.count({ where: { subjectId: who.subjectId, canonicalFieldKey: v.fact, rowKey: null, supersededById: null } }))) out.left.push({ fact: v.fact, why });
          continue;
        }
        const source = { channel: "document_read", actor: actor.id, at: at.toISOString(), document: doc!.id, page: v.page, reader: v.reader, read_value: v.id };
        const current = await tx.clientCanonicalAnswer.findFirst({ where: { subjectId: who.subjectId, canonicalFieldKey: v.fact, rowKey: null, supersededById: null } });
        const value = typedOf(s, v.fact, v.valueJson);
        if (current && !sameValue(v.fact, current.valueJson, value)) {
          // BR-7 (P-242): never settled silently: one open check, the typed answer kept.
          // Break M2: one open check per person, fact and document: a second document that also differs has its own.
          const open = await tx.answerCheck.findFirst({ where: { subjectId: who.subjectId, fact: v.fact, documentId: doc!.id, state: "open" } });
          const id = open?.id ?? randomUUID();
          if (!open) await tx.answerCheck.create({ data: { id, workspaceId: c.workspaceId, caseId: c.id, subjectId: who.subjectId, fact: v.fact, readValueId: v.id, documentId: doc!.id, answerId: current.id, typedValueJson: current.valueJson as object, documentValueJson: value as object, openedBy: actor.id, openedAt: at } });
          await tx.readValue.update({ where: { id: v.id }, data: { state: "conflict", answerId: current.id } });
          out.checks.push({ id, fact: v.fact });
          continue;
        }
        if (current?.status === "VERIFIED") { await tx.readValue.update({ where: { id: v.id }, data: { state: "agreed", answerId: current.id } }); out.agreed.push(v.fact); continue; }
        // New, or agrees with an answer not yet confirmed: written VERIFIED with the document's provenance (it fills at
        // once, P-242). An agreeing answer keeps its own value (a name typed in lower case stays as typed).
        const id = randomUUID();
        if (current) { const m = await tx.clientCanonicalAnswer.updateMany({ where: { id: current.id, supersededById: null }, data: { supersededById: id } }); if (m.count !== 1) problem(409, "changed", "Changed by someone else", "An answer changed while confirming; nothing was written. Read the proposals again and confirm."); }
        await tx.clientCanonicalAnswer.create({ data: { id, workspaceId: c.workspaceId, partyId: who.subject.partyId, subjectId: who.subjectId, canonicalFieldId: def.id, canonicalFieldKey: v.fact, rowKey: null,
          valueJson: (current ? current.valueJson : value) as object, status: "VERIFIED", sourceJson: current ? { ...source, from: current.id } : source, verifiedBy: actor.id, verifiedAt: at } });
        await tx.readValue.update({ where: { id: v.id }, data: { state: current ? "agreed" : "used", answerId: id } });
        (current ? out.agreed : out.used).push(v.fact);
      }
    });
    await this.audit.log(c.workspaceId, actor.id, "confirmed and used", "case document", doc!.id, `${actor.name} confirmed and used ${this.typeName(c, doc!.documentType)} for the ${who.role.replace(/_/g, " ")} on case ${short(c.id)}: ${out.used.length} written, ${out.agreed.length} agreed, ${out.checks.length} check${out.checks.length === 1 ? "" : "s"} opened (${out.checks.map((x) => x.fact).join(", ") || "none"}), ${out.left.length} left for a person (${out.left.map((x) => x.fact).join(", ") || "none"}), ${out.closed.length} check${out.closed.length === 1 ? "" : "s"} of a replaced file closed`);
    return { document: doc!.id, confirmed: { by: actor.id, at: at.toISOString() }, ...out,
      message: `Confirmed and used: ${out.used.length + out.agreed.length} value${out.used.length + out.agreed.length === 1 ? "" : "s"} now fill the forms.${out.checks.length ? ` ${out.checks.length} differ${out.checks.length === 1 ? "s" : ""} from a typed answer: resolve ${out.checks.length === 1 ? "that check" : "those checks"} (the typed answer is kept until then).` : ""}${out.left.length ? ` ${out.left.length} value${out.left.length === 1 ? " is" : "s are"} left for you to answer by hand (${out.left.map((x) => labelOf(s, x.fact)).join(", ")}).` : ""}${out.closed.length ? ` ${out.closed.length} check${out.closed.length === 1 ? "" : "s"} from the file this one replaced ${out.closed.length === 1 ? "was" : "were"} closed, keeping the answer.` : ""}` };
  }

  private checkOut(s: Snapshot, x: Awaited<ReturnType<Db["answerCheck"]["findMany"]>>[number], current?: { id: string; valueJson: unknown } | null) {
    return { id: x.id, subject: x.subjectId, fact: x.fact, label: labelOf(s, x.fact), state: x.state, typed: x.typedValueJson, document_value: x.documentValueJson, document: x.documentId,
      answer_id: x.answerId, current: current ? { answer_id: current.id, value: current.valueJson } : null,
      opened: { by: x.openedBy, at: x.openedAt.toISOString() }, kept: x.kept, reason: x.reason, resolved: x.resolvedBy ? { by: x.resolvedBy, at: x.resolvedAt!.toISOString() } : null };
  }

  /** GET /runtime/cases/:id/checks?subject=&state=: typed-versus-document checks (staff). */
  async checks(actor: Actor, caseId: string, qIn: unknown) {
    const c = await this.r.reach(actor, caseId, "officer");
    const q = parse(ChecksQuery, qIn);
    const subject = q.subject ? this.person(c, q.subject).subjectId : undefined;
    const rows = await this.db.answerCheck.findMany({ where: { caseId: c.id, ...(subject ? { subjectId: subject } : {}), ...(q.state === "open" || q.state === "resolved" ? { state: q.state } : {}) }, orderBy: [{ openedAt: "asc" }, { id: "asc" }] });
    const answers = rows.length ? await this.db.clientCanonicalAnswer.findMany({ where: { subjectId: { in: [...new Set(rows.map((x) => x.subjectId))] }, canonicalFieldKey: { in: [...new Set(rows.map((x) => x.fact))] }, rowKey: null, supersededById: null }, select: { id: true, subjectId: true, canonicalFieldKey: true, valueJson: true } }) : [];
    const s = this.r.snapshotOf(c);
    return { checks: rows.map((x) => this.checkOut(s, x, answers.find((a) => a.subjectId === x.subjectId && a.canonicalFieldKey === x.fact))) };
  }

  /** POST /runtime/checks/:id/resolve {keep, reason}: only with a reason (C6.5-14); keeping the document writes its value. */
  async resolve(actor: Actor, checkId: string, body: unknown) {
    if (!UUID.test(checkId)) fail("No such check.", HttpStatus.NOT_FOUND);
    const row = await this.db.answerCheck.findUnique({ where: { id: checkId.toLowerCase() } });
    if (!row) fail("No such check.", HttpStatus.NOT_FOUND);
    // Break m6: another firm learns nothing: a check on a case it cannot reach is "No such check", as an unknown id.
    const c = await this.r.reach(actor, row!.caseId, "officer").catch((e: unknown) => { if (e instanceof HttpException && e.getStatus() === HttpStatus.NOT_FOUND) fail("No such check.", HttpStatus.NOT_FOUND); throw e; });
    const b = parse(Resolve, body);
    if (row!.state !== "open") problem(409, "already_resolved", "Already resolved", `This check was resolved by ${nameOf(row!.resolvedBy)}: it kept the ${row!.kept === "document" ? "document's value" : "typed answer"}. Nothing changed.`);
    const who = this.person(c, row!.subjectId), s = this.r.snapshotOf(c), at = new Date();
    const read = await this.db.readValue.findUnique({ where: { id: row!.readValueId } });
    await this.db.$transaction(async (tx) => {
      const current = await tx.clientCanonicalAnswer.findFirst({ where: { subjectId: row!.subjectId, canonicalFieldKey: row!.fact, rowKey: null, supersededById: null } });
      // The answer the officer looked at (sent, else the one the check was opened on: break M1) must still be the current
      // one: a check is never resolved over a newer answer nobody saw.
      if ((current?.id ?? null) !== (b.answerId !== undefined ? b.answerId : row!.answerId)) problem(409, "changed", "Changed by someone else", "The answer changed after you opened this check: read it again, then resolve. Nothing changed.", { current: current ? { answer_id: current.id, value: current.valueJson } : null });
      const n = await tx.answerCheck.updateMany({ where: { id: row!.id, state: "open" }, data: { state: "resolved", kept: b.keep, reason: b.reason, resolvedBy: actor.id, resolvedAt: at } });
      if (n.count !== 1) problem(409, "already_resolved", "Already resolved", "Someone resolved this check at the same moment. Nothing changed.");
      // Break B1: a document's value is kept only while that file is the person's current one.
      if (b.keep === "document" && !(await tx.caseDocument.count({ where: { id: row!.documentId, current: true } }))) problem(409, "not_current", "Not possible now", "This check's file was replaced by a newer one: read and confirm the newer file, or keep the typed answer. Nothing changed.");
      if (b.keep === "answer" || (current && sameValue(row!.fact, current.valueJson, row!.documentValueJson))) return;
      const id = randomUUID();
      if (current) { const m = await tx.clientCanonicalAnswer.updateMany({ where: { id: current.id, supersededById: null }, data: { supersededById: id } }); if (m.count !== 1) problem(409, "changed", "Changed by someone else", "The answer changed while resolving; nothing changed. Read the check again."); }
      const def = current ? { id: current.canonicalFieldId } : await tx.canonicalField.findFirst({ where: { workspaceId: c.workspaceId, canonicalFieldKey: row!.fact, version: (s.canonical_fields as { id: string; item_version: number }[]).find((f) => f.id === row!.fact)?.item_version ?? -1 } });
      if (!def) problem(409, "not_asked", "Not possible now", "This case's release no longer asks this fact. Nothing changed.");
      await tx.clientCanonicalAnswer.create({ data: { id, workspaceId: c.workspaceId, partyId: who.subject.partyId, subjectId: row!.subjectId, canonicalFieldId: def!.id, canonicalFieldKey: row!.fact, rowKey: null,
        valueJson: row!.documentValueJson as object, status: "VERIFIED", sourceJson: { channel: "document_read", actor: actor.id, at: at.toISOString(), document: row!.documentId, page: read?.page ?? 1, reader: read?.reader ?? null, read_value: row!.readValueId, check: row!.id, ...(current ? { from: current.id } : {}) }, verifiedBy: actor.id, verifiedAt: at } });
      await tx.readValue.update({ where: { id: row!.readValueId }, data: { state: "used", answerId: id } });
    });
    await this.audit.log(c.workspaceId, actor.id, "resolved", "answer check", row!.id, `${actor.name} resolved the check on ${row!.fact} for the ${who.role.replace(/_/g, " ")} on case ${short(c.id)}, keeping the ${b.keep === "document" ? "document's value" : "typed answer"} (with a reason)`);
    const after = await this.db.answerCheck.findUnique({ where: { id: row!.id } });
    const current = await this.db.clientCanonicalAnswer.findFirst({ where: { subjectId: row!.subjectId, canonicalFieldKey: row!.fact, rowKey: null, supersededById: null }, select: { id: true, valueJson: true } });
    return { check: this.checkOut(s, after!, current) };
  }

  /** POST /runtime/cases/:id/answers/:subject/:fact/checked-against-document {document} (P-142 D3): staff only. */
  async checkedAgainst(actor: Actor, caseId: string, subjectId: string, fact: string, body: unknown) {
    const c = await this.r.reach(actor, caseId, "officer");
    if (!FACT.test(fact)) fail("No such question.", HttpStatus.NOT_FOUND);
    const b = parse(Checked, body);
    const who = this.person(c, subjectId);
    const found = await this.db.caseDocument.findFirst({ where: { id: b.document.toLowerCase(), subjectId: { in: c.participants.map((p) => p.subjectId) } } });
    // QA-352: a member's proof of funds is evidence for the application's funds (it is read for the application).
    const doc = found && this.aboutOf(c, found) === who.subjectId ? found : null;
    if (!doc) fail("No such document for this person.", HttpStatus.NOT_FOUND);
    // Break M6 (P-142 D3): only the person's current file of a kind that gives this fact is evidence for it.
    if (!doc!.current) problem(409, "not_current", "Not possible now", "A newer file of this document was uploaded: check the answer against that one. Nothing changed.");
    if (!(readerOf(this.typeOf(c, doc!.documentType))?.supplies ?? []).includes(fact)) problem(422, "not_evidence", "Not possible now", `${this.typeName(c, doc!.documentType)} does not give this fact: check it against a document that does. Nothing changed.`);
    // Review M1 on 107aefb7d: a document a reader can read is evidence only once it was read, so the answer is compared with
    // what it reads; an unread passport never vouches for an answer it was never compared with.
    if (!(await this.db.documentReview.findUnique({ where: { documentId: doc!.id }, select: { id: true } })))
      problem(409, "not_read", "Not possible now", `This document (${this.typeName(c, doc!.documentType)}) has not been read yet: read it in "Fill this from documents" first, so the answer is compared with what it reads. Nothing changed.`);
    const at = new Date(), id = randomUUID(), s = this.r.snapshotOf(c);
    // Lead 36 on #1369 (follow-up row): where this document's read gives a value comparable with the answer (not one left
    // for a person, P-243), an answer that differs is never marked checked against it: a check opens instead (BR-7), and
    // the officer resolves it with a reason. A value the read could not give, or left for a person, stays their judgement.
    let differs: { read: { id: string; valueJson: unknown }; answer: { id: string; valueJson: unknown; effectiveAt: Date } } | null = null;
    await this.db.$transaction(async (tx) => {
      if (await tx.answerCheck.count({ where: { subjectId: who.subjectId, fact, state: "open" } })) problem(409, "open_checks", "Not possible now", "This answer and a document differ (an open check): resolve the check first. Nothing changed.");
      const current = await tx.clientCanonicalAnswer.findFirst({ where: { subjectId: who.subjectId, canonicalFieldKey: fact, rowKey: null, supersededById: null } });
      if (!current) problem(409, "no_answer", "Not possible now", "There is no answer to check against the document yet. Nothing changed.");
      const stored = await tx.readValue.findFirst({ where: { documentId: doc!.id, fact }, select: { id: true, valueJson: true } });
      const read = stored && { id: stored.id, valueJson: typedOf(s, fact, stored.valueJson) };
      if (read && notWritable(s, fact, read.valueJson) === null && !sameValue(fact, current!.valueJson, read.valueJson)) { differs = { read, answer: { id: current!.id, valueJson: current!.valueJson, effectiveAt: current!.effectiveAt } }; return; }
      const n = await tx.clientCanonicalAnswer.updateMany({ where: { id: current!.id, supersededById: null }, data: { supersededById: id } });
      if (n.count !== 1) problem(409, "changed", "Changed by someone else", "The answer changed at the same moment; read it again. Nothing changed.");
      await tx.clientCanonicalAnswer.create({ data: { id, workspaceId: current!.workspaceId, partyId: current!.partyId, subjectId: current!.subjectId, canonicalFieldId: current!.canonicalFieldId, canonicalFieldKey: fact, rowKey: null, valueJson: current!.valueJson as object, status: "VERIFIED",
        sourceJson: { channel: "checked_against_document", actor: actor.id, at: at.toISOString(), from: current!.id, checked_against: { document: doc!.id, by: actor.id, at: at.toISOString() } }, verifiedBy: actor.id, verifiedAt: at } });
    });
    if (differs) {
      const d = differs as { read: { id: string; valueJson: unknown }; answer: { id: string; valueJson: unknown; effectiveAt: Date } };
      // The officer already kept this very answer over this document's value, with a reason (a resolved check): it is
      // their recorded judgement that the document is wrong here, so it is never "checked against" it, and no second
      // check opens for a difference already settled.
      // The rule the drawer shows too (keptOver): a later answer of another value was never kept, so it opens a check.
      const kept = keptOver(await this.db.answerCheck.findMany({ where: { subjectId: who.subjectId, fact, documentId: doc!.id, state: "resolved" }, select: { id: true, fact: true, documentId: true, kept: true, resolvedAt: true } }),
        await this.db.clientCanonicalAnswer.findMany({ where: { subjectId: who.subjectId, rowKey: null, canonicalFieldKey: fact }, select: { id: true, canonicalFieldKey: true, valueJson: true, effectiveAt: true } }), fact, doc!.id, d.answer);
      if (kept) problem(409, "kept_over_document", "Not possible now", `"${labelOf(s, fact)}": you kept this answer over what the document (${this.typeName(c, doc!.documentType)}) reads (a resolved check, with its reason), so it is not marked checked against it. Nothing changed.`, { check: kept.id });
      // The check this answer and the document need (one per person, fact and document); a second click finds it open.
      let check: string = randomUUID();
      try {
        await this.db.answerCheck.create({ data: { id: check, workspaceId: c.workspaceId, caseId: c.id, subjectId: who.subjectId, fact, readValueId: d.read.id, documentId: doc!.id, answerId: d.answer.id, typedValueJson: d.answer.valueJson as object, documentValueJson: d.read.valueJson as object, openedBy: actor.id, openedAt: at } });
        await this.audit.log(c.workspaceId, actor.id, "opened", "answer check", check, `${actor.name} asked to mark ${fact} for the ${who.role.replace(/_/g, " ")} checked against ${this.typeName(c, doc!.documentType)} on case ${short(c.id)}; the answer differs from the document, so a check was opened instead`);
      } catch (e) {
        if ((e as { code?: string }).code !== "P2002") throw e;
        check = (await this.db.answerCheck.findFirst({ where: { subjectId: who.subjectId, fact, documentId: doc!.id, state: "open" }, select: { id: true } }))?.id ?? check;
      }
      problem(409, "differs_from_document", "Not possible now", `"${labelOf(s, fact)}": the answer differs from what the document (${this.typeName(c, doc!.documentType)}) reads, so it is not marked checked against it. A check is open: resolve it in "Fill this from documents", with a reason.`, { check, answer: d.answer.valueJson, document_value: d.read.valueJson });
    }
    await this.audit.log(c.workspaceId, actor.id, "checked against a document", "case fact", fact, `${actor.name} checked ${fact} for the ${who.role.replace(/_/g, " ")} against ${this.typeName(c, doc!.documentType)} on case ${short(c.id)}`);
    return { answer: { id, fact, subject: who.subjectId, status: "VERIFIED", verified_by: actor.id, verified_at: at.toISOString(), checked_against: { document: doc!.id, by: actor.id, at: at.toISOString() } } };
  }
}

/** Break m1: a query value given twice is refused in words, never read as a list. */
const nameOf = (id: string | null) => { if (!id) return "someone"; try { return actorOf(id).name; } catch { return id; } };

@CaseRead()
@Controller("api/runtime")
export class CaseDocumentsController {
  constructor(@Inject(CaseDocuments) private readonly x: CaseDocuments) {}
  @Post("cases/:id/documents") @UseGuards(CaseActorGuard) @UseInterceptors(AnyFilesInterceptor({ limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 } }))
  upload(@Headers("x-actor") a: H, @Param("id") id: string, @UploadedFiles() files: Upload[], @Body() b: unknown) { return this.x.upload(actorOf(a), id, files, b); }
  @Post("cases/:id/sections/:s/fill-from-documents/plan") @HttpCode(200) plan(@Headers("x-actor") a: H, @Param("id") id: string, @Param("s") s: string, @Body() b: unknown) { return this.x.plan(actorOf(a), id, s, b); }
  @Post("cases/:id/sections/:s/fill-from-documents") @HttpCode(200) fill(@Headers("x-actor") a: H, @Param("id") id: string, @Param("s") s: string, @Body() b: unknown) { return this.x.fill(actorOf(a), id, s, b); }
  @Get("cases/:id/proposals") proposals(@Headers("x-actor") a: H, @Param("id") id: string, @Query() q: unknown) { return this.x.proposals(actorOf(a), id, q); }
  @Post("cases/:id/documents/:doc/confirm-and-use") @HttpCode(200) confirm(@Headers("x-actor") a: H, @Param("id") id: string, @Param("doc") d: string, @Body() b: unknown) { return this.x.confirmAndUse(actorOf(a), id, d, b); }
  @Get("documents/:id/file") async file(@Headers("x-actor") a: H, @Param("id") id: string, @Res() res: Response) {
    const f = await this.x.file(actorOf(a), id);
    // Served inline for the officer's eyes, never as a page that runs: its own media type, no sniffing, no scripts.
    res.setHeader("content-type", f.media); res.setHeader("content-security-policy", "default-src 'none'; sandbox");
    res.setHeader("cache-control", "private, no-store"); res.setHeader("content-disposition", `inline; filename*=UTF-8''${encodeURIComponent(f.name)}`); res.end(f.bytes);
  }
  @Get("cases/:id/checks") checks(@Headers("x-actor") a: H, @Param("id") id: string, @Query() q: unknown) { return this.x.checks(actorOf(a), id, q); }
  @Post("checks/:id/resolve") @HttpCode(200) resolve(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.x.resolve(actorOf(a), id, b); }
  @Post("cases/:id/answers/:subject/:fact/checked-against-document") @HttpCode(200) checked(@Headers("x-actor") a: H, @Param("id") id: string, @Param("subject") s: string, @Param("fact") f: string, @Body() b: unknown) { return this.x.checkedAgainst(actorOf(a), id, s, f, b); }
}
