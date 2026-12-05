// AS-2c (R1.107 AS-2's client copy; BACKLOG row AS-2c; AG-3-27, AG-3-32, AG-3-34, AG-3-38, AG-3-41, BR-11, BR-16,
// AG02-D9(3), P-577, P-607 (6)): "Share with client": a reviewed, plain-language copy of one assessment (one run of one
// program, FO-15b's fo_assessment row).
//   POST /api/front-office/people/:personId/assessment/:aid/share (key agent/assessment:share, PF-3's catalogue row).
//   * Who: the person as FO-15b reads one (Assessments.person: the firm, the merge chain, the leads' visibility); the run
//     of that chain; else the one 404 (another firm's run too).
//   * Only on a prospect (after Engage) or a client: a person named on a prospect of the firm that is not lost (its subject
//     or its primary contact, over the chain); a neutral lead → 409 ENGAGE_FIRST (AG02-D9(3)).
//   * Only after review while the firm setting "Review before sharing" is on (default on: P-607 (6), departing from
//     BR-16's default) → 409 REVIEW_FIRST; switched off, an unreviewed run may be shared.
//   * The copy: DocumentRenderPort renders the default template (client-copy-template.ts; PF-19c's firm template store
//     replaces it when it lands) with: the program; the outcome in plain words after any override, the consultant's note
//     beside it, never the engine's label under an override; the key factors (each rule the run read, met or not, with
//     its official page, section and date, or Sample: the rules' own words, never a fact value or an engine key); the
//     answers still needed (the question's words); the disclaimer, never separable (AG-3-32); a provenance footer
//     (release name and version, rules as of, date run, reviewed by and when: AG-3-27, AG-3-38).
//   * Word to PDF through DocumentPdfPort (PF-Fp; this feature binds docxTextPdf, the real converter is FO-5p part 2's); a PDF never
//     blocks: with none, the Word file is stored (withPdf). Stored by FilesPort under the firm's
//     assessment/<run>/client-copy-<random>.<pdf|docx> and attached to the run (fo_assessment_share, insert-only).
//   * Nothing is sent: no message row, no mail; a person sends it through PF-19b's message path (behind its consent gate)
//     or it is shown in the portal later (PF-4p).
//   * One audit line per share (who, when, which run, the file's sha256): ids, the hash and the outcome shown; never a
//     fact value (AG-3-41, PF-23).
//   * English (en-CA) first; the client's locale (BR-17) waits on a French template.
// AS-2cs (the Share dialog, product/screens/AS-2cs/concept.md) adds three reads, nothing else changes:
//   GET …/assessment/shares (key :view): whether the person may be given a copy (the same prospect-or-client test as the
//     share), the firm's "Review before sharing" setting, and the copies made, newest first, over the chain.
//   GET …/assessment/:aid/share/preview (key :share): the same copy rendered, bytes back; nothing stored; one audit line
//     "assessment.previewed" (ids only: challenge M1); the engage rule holds, the review rule does not (read before review).
//   GET …/assessment/shares/:sid/file (key :view): one stored copy of the person's chain, inline, no-store, sandboxed.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Req, Res } from "@nestjs/common";
import type { Response } from "express";
import type { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { EligibilityOutcome, EligibilityResult } from "../../../../ports/eligibility.port.ts";
import type { FilesPort, StoredFile } from "../../../../ports/files.ts";
import { withPdf, type DocumentPdfPort, type DocumentRenderPort, type RenderData } from "../../../../ports/render.ts";
import { auditEvent } from "../../platform/audit/audit-event.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { idParam, parseInput, strict } from "../../platform/http/input.ts";
import { PermissionKeys, problem, staffOf, type StaffContext } from "../../platform/identity/keys.ts";
import { localDate } from "../../platform/calendar/working-days.ts";
import { readSetting, registerSetting, TIME_ZONE } from "../../platform/settings.ts";
import { notFound, UUID, type Tx } from "../sales/common.ts";
import { CLIENT_COPY_TEMPLATE, outcomeWords } from "./client-copy-template.ts";
import { Assessments, FACT_KEY } from "./service.ts";

export const SHARE_DOCUMENT_RENDER = "FO_ASSESSMENT_SHARE_RENDER";
export const SHARE_PDF = "FO_ASSESSMENT_SHARE_PDF";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
/** Sample: at most this many rule lines in the copy (the breakdown's top lines; the rest are counted). */
export const KEY_FACTORS_MAX = 10;

/** P-607 (6): review before sharing, on by default (BR-16's default was off). */
export const REVIEW_BEFORE_SHARING = registerSetting({
  key: "front_office.assessment_review_before_sharing",
  ownerModule: "front-office",
  changePermission: "agent/settings:edit",
  description: "A client copy of an assessment is made only after a consultant has marked it reviewed (P-607 (6): on by default). Switched off, an unreviewed assessment may be shared.",
  schema: z.boolean(),
  default: true,
});

type Stored = EligibilityResult & { program: { combination_id: string; name: string; version: number } };
const STATE_WORDS = { met: "Met", not_met: "Not met", not_answered: "Not answered yet" } as const;

export type ShareItem = { id: string; assessment_id: string; program: string | null; content_type: string; pdf: boolean; shared_by: string; shared_at: string };
export type ShareStanding = { can_share: boolean; review_before_sharing: boolean; items: ShareItem[] };
type Made = { p: { id: string; chain: string[] }; r: { id: string }; prospectId: string | null; programName: string; shown: EligibilityOutcome; overridden: boolean; reviewed: boolean; bytes: Uint8Array; isPdf: boolean };

export type ShareResult = { id: string; assessment_id: string; person_id: string; file_key: string; sha256: string; content_type: string; pdf: boolean; shared_by: string; shared_at: string; outcome_shown: EligibilityOutcome };

export class AssessmentShares {
  constructor(private readonly db: PrismaClient, private readonly people: Assessments, private readonly render: DocumentRenderPort,
    private readonly pdf: DocumentPdfPort, private readonly files: FilesPort, private readonly audit: AuditPort<Tx> = auditEvent) {}

  /** A prospect (after Engage) or a client: a prospect of the firm naming the person (over the chain) that is not lost, or
   *  a case client linked to it. The share and the dialog's standing read the same test. */
  private async standing(ctx: StaffContext, chain: string[]): Promise<{ prospectId: string | null; client: boolean }> {
    const prospect = await this.db.foProspect.findFirst({
      where: firmScope(ctx.firmId, { OR: [{ subjectPersonId: { in: chain } }, { primaryContactPersonId: { in: chain } }], stage: { kind: { not: "LOST" as const } } }),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { id: true },
    });
    // Review I1: a client the case side made (a case client linked to the person, CS-K1 part 2) is a client with no
    // prospect: read by its link, as the eraser reads it (contract §1 rule 4: no import of the case side).
    const client = prospect ? 0 : Number((await this.db.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM case_client WHERE firm_id = ${ctx.firmId}::uuid AND fo_person_id = ANY(${chain}::uuid[])`)[0]?.n ?? 0);
    return { prospectId: prospect?.id ?? null, client: client > 0 };
  }

  /** AS-2cs: the dialog's facts, from the server (the screen invents neither the engage rule nor the setting). */
  async list(ctx: StaffContext, personId: string): Promise<ShareStanding> {
    const p = await this.people.person(ctx, personId);
    const st = await this.standing(ctx, p.chain);
    const rows = await this.db.foAssessmentShare.findMany({ where: firmScope(ctx.firmId, { assessment: { personId: { in: p.chain } } }), orderBy: [{ sharedAt: "desc" }, { id: "desc" }], take: 200,
      select: { id: true, assessmentId: true, contentType: true, sharedBy: true, sharedAt: true, assessment: { select: { result: true } } } });
    return {
      can_share: !!st.prospectId || st.client,
      review_before_sharing: (await readSetting<boolean>(this.db, ctx.firmId, REVIEW_BEFORE_SHARING.key)) !== false,
      items: rows.map((x) => {
        const res = x.assessment.result as { erased?: unknown; program?: { name?: unknown } } | null;
        return { id: x.id, assessment_id: x.assessmentId, program: res?.erased === true || typeof res?.program?.name !== "string" ? null : res.program.name,
          content_type: x.contentType, pdf: x.contentType === "application/pdf", shared_by: x.sharedBy, shared_at: x.sharedAt.toISOString() };
      }),
    };
  }

  /** AS-2cs: one stored copy of the person's chain; another person's or firm's id is the one 404. */
  async file(ctx: StaffContext, personId: string, sid: string): Promise<StoredFile> {
    const p = await this.people.person(ctx, personId);
    if (typeof sid !== "string" || !UUID.test(sid)) return notFound("client copy");
    const row = await this.db.foAssessmentShare.findFirst({ where: firmScope(ctx.firmId, { id: sid.toLowerCase(), assessment: { personId: { in: p.chain } } }), select: { fileKey: true } });
    const f = row ? await this.files.get(ctx.firmId, row.fileKey) : null;
    return f ?? notFound("client copy");
  }

  /** AS-2cs: the copy the share would store, rendered now; nothing stored; audited. */
  async preview(ctx: StaffContext, personId: string, aid: string): Promise<{ bytes: Uint8Array; contentType: string }> {
    const m = await this.make(ctx, personId, aid, false);
    // Challenge M1 (AG-3-38, AG-3-41): the preview is the client's copy in full, so each one is audited (ids only).
    const by = `staff:${ctx.staffId}`;
    await this.db.$transaction((tx) => this.audit.record(tx, { firmId: ctx.firmId, actor: by, action: "assessment.previewed", entity: "fo_assessment", entityKey: m.r.id,
      summary: `Client copy of assessment ${m.r.id.slice(0, 8)} (${m.programName}) previewed: ${m.shown}; nothing stored, nothing sent`.slice(0, 1000),
      detail: { personId: m.p.id, assessmentId: m.r.id, prospectId: m.prospectId }, before: null, after: { outcomeShown: m.shown, reviewed: m.reviewed } }));
    return { bytes: m.bytes, contentType: m.isPdf ? "application/pdf" : DOCX };
  }

  async share(ctx: StaffContext, personId: string, aid: string): Promise<ShareResult> {
    const { p, r, prospectId, programName: name, shown, overridden, reviewed, bytes, isPdf } = await this.make(ctx, personId, aid, true);
    const key = `assessment/${r.id}/client-copy-${randomBytes(6).toString("hex")}.${isPdf ? "pdf" : "docx"}`;
    // The file first, named only in the same insert (as FO-13i's copy): a failed insert leaves no record naming it.
    const stored = await this.files.put(ctx.firmId, key, bytes, isPdf ? "application/pdf" : DOCX);
    const by = `staff:${ctx.staffId}`;
    const row = await this.db.$transaction(async (tx) => {
      const a = await tx.foAssessmentShare.create({ data: { firmId: ctx.firmId, assessmentId: r.id, fileKey: stored.key, sha256: stored.sha256, contentType: isPdf ? "application/pdf" : DOCX, sharedBy: by } });
      await this.audit.record(tx, { firmId: ctx.firmId, actor: by, action: "assessment.shared", entity: "fo_assessment_share", entityKey: a.id,
        summary: `Client copy of assessment ${r.id.slice(0, 8)} (${name}) made: ${shown}${overridden ? " (consultant's outcome)" : ""}; nothing sent`.slice(0, 1000),
        detail: { personId: p.id, assessmentId: r.id, prospectId, caseClient: !prospectId, sha256: stored.sha256 },
        before: null, after: { fileKey: stored.key, sha256: stored.sha256, pdf: isPdf, outcomeShown: shown, reviewed } });
      return a;
    });
    return { id: row.id, assessment_id: r.id, person_id: p.id, file_key: row.fileKey, sha256: row.sha256, content_type: row.contentType, pdf: isPdf, shared_by: by, shared_at: row.sharedAt.toISOString(), outcome_shown: shown };
  }

  /** The copy of one run (AS-2c's rules); `forShare` applies the review rule (a preview does not). */
  private async make(ctx: StaffContext, personId: string, aid: string, forShare: boolean): Promise<Made> {
    const p = await this.people.person(ctx, personId);
    if (typeof aid !== "string" || !UUID.test(aid)) return notFound("assessment");
    const r = await this.db.foAssessment.findFirst({ where: firmScope(ctx.firmId, { id: aid.toLowerCase(), personId: { in: p.chain } }), include: { overrides: true, reviews: true } });
    if (!r) return notFound("assessment");
    if ((r.result as { erased?: unknown })?.erased === true) problem(409, "Not possible now", "This assessment was erased.", { code: "ERASED" });

    const { prospectId, client } = await this.standing(ctx, p.chain);
    if (!prospectId && !client) problem(409, "Engage first", "Engage the lead first: a client copy is made only for a prospect or a client, never a lead.", { code: "ENGAGE_FIRST" });

    const reviews = [...r.reviews].sort((a, b) => b.at.getTime() - a.at.getTime() || b.id.localeCompare(a.id));
    // AS-2cs review I1: the footer follows the setting, not the caller, so the preview prints what the share stores.
    const reviewFirst = await readSetting<boolean>(this.db, ctx.firmId, REVIEW_BEFORE_SHARING.key);
    if (forShare && !reviews.length && reviewFirst)
      problem(409, "Review first", "Review first: a consultant marks this assessment reviewed before a client copy is made (the firm's setting \"Review before sharing\").", { code: "REVIEW_FIRST" });

    const s = r.result as unknown as Stored;
    const override = [...r.overrides].sort((a, b) => b.at.getTime() - a.at.getTime() || b.id.localeCompare(a.id))[0];
    const shown = (override?.consultantLabel as EligibilityOutcome | undefined) ?? s.outcome;
    const person = await this.db.foPerson.findFirst({ where: firmScope(ctx.firmId, { id: p.id }), select: { givenNames: true, familyName: true } });
    // The days the client reads are the firm's own, in its zone (LR-138): a copy made at 21:00 in Toronto says that day.
    const zone = await readSetting<string>(this.db, ctx.firmId, TIME_ZONE.key);
    const day = (d: Date) => localDate(zone, d);
    const firm = await this.db.platformFirm.findUnique({ where: { id: ctx.firmId }, select: { operatingName: true } });
    const staffIds = [...new Set([reviews[0]?.reviewer].filter((x): x is string => !!x && x.startsWith("staff:")).map((x) => x.slice(6)).filter((x) => UUID.test(x)))];
    const staff = new Map((staffIds.length ? await this.db.platformStaff.findMany({ where: firmScope(ctx.firmId, { id: { in: staffIds } }), select: { id: true, displayName: true } }) : []).map((x) => [`staff:${x.id}`, x.displayName]));
    const dates = s.rules.flatMap((x) => (x.source && "date" in x.source ? [x.source.date] : [])).sort();
    // Review I2: the rules that decide the outcome first (not met, then not answered), then the met ones, each group in
    // the release's order, before the cut: a failed rule is never left out of a "Not eligible" copy.
    const rank = { not_met: 0, not_answered: 1, met: 2 } as const;
    const rules = s.rules.map((x, i) => ({ x, i })).sort((a, b) => rank[a.x.state] - rank[b.x.state] || a.i - b.i).slice(0, KEY_FACTORS_MAX).map((y) => y.x);

    const data: RenderData = {
      firm: firm?.operatingName ?? "",
      client: [person?.givenNames, person?.familyName].filter(Boolean).join(" "),
      program: s.program.name,
      outcome: outcomeWords(shown),
      overridden: !!override,
      note: override?.note ?? "",
      has_note: !!override?.note,
      factors: rules.map((x) => ({
        words: x.words, state: STATE_WORDS[x.state],
        // A rule saved with no source is not an official value: it is labelled Sample (AGENTS rule 4; Copilot on #5102, Lead 31).
        source: !x.source || "sample" in x.source ? "Source: Sample (not an official value)" : `Source: ${x.source.section}, ${x.source.url} (read ${x.source.date})`,
      })),
      more_factors: s.rules.length > rules.length ? `And ${s.rules.length - rules.length} more rules, listed in your file at the firm.` : "",
      // Review N4: a question with no wording falls back to its fact key in the engine; a key is never printed.
      needed: s.reasons.filter((x) => x.kind === "FACT_MISSING").map((x) => ({ words: FACT_KEY.test(x.words) && /[._]/.test(x.words) ? "One more answer (your consultant will ask you)" : x.words })),
      has_needed: s.reasons.some((x) => x.kind === "FACT_MISSING"),
      disclaimer: r.disclaimerText,
      release: `${s.program.name}, version ${s.program.version} (release ${r.releaseId}, fingerprint ${r.contentHash.slice(0, 12)})`,
      rules_as_of: dates.at(-1) ?? "not known",
      run_on: day(r.createdAt),
      reviewed: reviews[0] ? `${staff.get(reviews[0].reviewer) ?? "a consultant"} on ${day(reviews[0].at)}` : !reviewFirst ? "not reviewed (the firm's setting allows sharing before review)" : "not reviewed yet",
      shared_on: localDate(zone, new Date()),
    };
    const docx = await this.render.render(CLIENT_COPY_TEMPLATE, data);
    const made = await withPdf(docx, this.pdf);
    const file = made.pdf ?? docx;
    return { p, r, prospectId, programName: s.program.name, shown, overridden: !!override, reviewed: reviews.length > 0, bytes: file.bytes, isPdf: !!made.pdf };
  }
}

type R = { platform?: StaffContext };
const SHARE_BODY = strict({});
@Controller("api/front-office/people/:personId/assessment")
export class AssessmentShareController {
  constructor(@Inject(AssessmentShares) private readonly svc: AssessmentShares) {}

  /** The copy is of the run as stored: the body is empty (an unknown field 422, PF-28). */
  @Post(":aid/share") @HttpCode(201) @PermissionKeys("agent/assessment:share")
  share(@Req() r: R, @Param("personId") id: string, @Param("aid") aid: string, @Body() b: unknown) {
    const pid = idParam(id, "person"), a = idParam(aid, "assessment");
    parseInput(SHARE_BODY, b ?? {});
    return this.svc.share(staffOf(r), pid, a);
  }

  /** AS-2cs: the dialog's standing and the person's copies. */
  @Get("shares") @PermissionKeys("agent/assessment:view")
  list(@Req() r: R, @Param("personId") id: string) { return this.svc.list(staffOf(r), idParam(id, "person")); }

  /** AS-2cs: the copy as it would be stored; nothing stored. */
  @Get(":aid/share/preview") @PermissionKeys("agent/assessment:share")
  async preview(@Req() r: R, @Param("personId") id: string, @Param("aid") aid: string, @Res() res: Response) {
    const f = await this.svc.preview(staffOf(r), idParam(id, "person"), idParam(aid, "assessment"));
    send(res, f.contentType, f.bytes, "client-copy-preview");
  }

  /** AS-2cs: one stored copy, shown in the browser. */
  @Get("shares/:sid/file") @PermissionKeys("agent/assessment:view")
  async file(@Req() r: R, @Param("personId") id: string, @Param("sid") sid: string, @Res() res: Response) {
    const f = await this.svc.file(staffOf(r), idParam(id, "person"), idParam(sid, "client copy"));
    send(res, f.contentType, f.bytes, "client-copy");
  }
}

/** A copy shown inline, never cached, never sniffed, sandboxed (as the signing download). */
function send(res: Response, type: string, bytes: Uint8Array, name: string) {
  res.setHeader("Content-Disposition", `inline; filename="${name}.${type === "application/pdf" ? "pdf" : "docx"}"`).setHeader("Cache-Control", "no-store").setHeader("X-Content-Type-Options", "nosniff")
    .setHeader("Content-Security-Policy", "sandbox; default-src 'none'").type(type).send(Buffer.from(bytes));
}
