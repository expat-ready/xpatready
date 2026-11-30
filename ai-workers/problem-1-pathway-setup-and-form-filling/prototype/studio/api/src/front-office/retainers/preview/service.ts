// FO-5p (BACKLOG row FO-5p; AG-12-89; P-630: docxtemplater free core, no new library): preview a retainer or consultation
// agreement template with a real record. The person picks a prospect (or a client: a won prospect) they may open, by the
// retainers' own rule (`Retainers.prospectFor`: the firm, then own-or-all); any other id is the one not-found (404). The
// template's current file is rendered with the values a draft would bind (`Retainers.mergeValues`, called, never copied),
// marked "Preview — not sent" on every page (mark.ts), and answered with the gaps beside it (`Retainers.completeness`:
// what would block Send, then each placeholder the template prints that the record leaves empty). Nothing is stored: no
// retainer, no version, no file, no audit line, no event. Without a record, Sample values fill it.
// "Send me a test" emails the same preview to the caller's own staff email, "[Test]" in the subject; the body names no
// address (an unknown field is refused, named). It is noted on the template's history (one audit line on
// fo_retainer_template), never on a client record: the line holds no prospect, person or address. With the app's mail
// sender (`sendIn`: the outbox row in the caller's transaction) the note and the email are written together and the email
// is dispatched after the commit, so a rolled-back note sends nothing; a port without it (a fake) sends first, then the
// note is written in its own short transaction (review round 1, Important 2). The firm's daily cap holding it is said.
// The service's methods are read through its instance (`Retainers` keeps them private; two open PRs change service.ts,
// P-526b): one source for the values, the visibility and the gaps.
import { Inject, Injectable, Optional } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { AuditPort } from "../../../../../ports/audit.ts";
import type { MailPort } from "../../../../../ports/mail.ts";
import { Db } from "../../../core.ts";
import { auditEvent } from "../../../platform/audit/audit-event.ts";
import { parseInput, strict } from "../../../platform/http/input.ts";
import { problem, type StaffContext } from "../../../platform/identity/keys.ts";
import { MAIL_PORT } from "../../../platform/identity/session/mail.ts";
import { LocalFiles } from "../../files.ts";
import { DOCX, renderDocx, UnreadableDocx } from "../docx.ts";
import { cad, PLACEHOLDERS, WHEN_WORDS } from "../placeholders.ts";
import { feesOf, REPRESENTATIVE_ID, Retainers, SIGNER_ID, type FeeIn } from "../service.ts";
import { MARK, markPreview, Unmarkable } from "./mark.ts";

type Tx = Prisma.TransactionClient;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_ONE = "00000000-0000-0000-0000-000000000000";   // a representative id no staff row has: its values print empty
const id = z.unknown().refine((v) => v === undefined || v === null || v === "" || (typeof v === "string" && UUID.test(v)), { error: "Not an id." }).optional();
/** The preview's own fields (PF-28: strict, so an unknown field, such as an address to send to, is 422 named). */
export const PreviewBody = strict({ prospectId: id, representativeStaffId: id, fees: z.unknown().refine((v) => v === undefined || (Array.isArray(v) && v.length <= 50), { error: "At most 50 rows." }).optional() });

const notFound = (what: string): never => problem(404, "Not found", `No such ${what} in your firm.`, { code: "NOT_FOUND" });
const uuidOr = (v: unknown): string | null => (typeof v === "string" && UUID.test(v) ? v.toLowerCase() : null);

/** The Sample record (no record chosen): made-up values, each saying it is Sample. */
export const SAMPLE = {
  client: "Sample Client", email: "client@sample.invalid", phone: "+1 555 0100", representative: "Sample Representative",
  licensingBody: "Sample licensing body", licence: "Sample-000000", fee: { label: "Professional fee (Sample)", amountMinor: 250000n, when: "ON_SIGNING" as const, dueOn: null },
};

/** The gap labels a person reads where the placeholder list's own label names template syntax (review round 1, Nit 4). */
const PLAIN: Record<string, string> = { fees: "Fee", signerPersonId: "Who signs", representativeStaffId: "Representative (licensed)" };

export type Gap = { field: string; label: string; says: string; blocksSend: boolean };
export type Preview = {
  filename: string; contentType: string; bytes: Uint8Array; mark: string;
  record: { kind: "PROSPECT"; id: string; label: string } | { kind: "SAMPLE"; label: string };
  template: { id: string; name: string; kind: string; version: number };
  language: string | null; gaps: Gap[];
};

type Person = { id: string; givenNames: string | null; familyName: string | null; email: string | null; phone: string | null; language?: string | null };
/** The service's private methods, read through its instance (see the header). */
type Inner = {
  prospectFor(ctx: StaffContext, prospectId: string): Promise<{ id: string; type: string; subjectPerson: Person | null; subjectCompany: { operatingName: string } | null }>;
  signerFor(p: unknown, given: string | null): { signer: Person | null };
  clock: { now(): number };
  mergeValues(firmId: string, p: unknown, signer: Person | null, repId: string, n: number, fees: FeeIn[], placeholders: readonly string[]): Promise<Record<string, unknown>>;
};

@Injectable()
export class RetainerPreview {
  constructor(@Inject(Db) private readonly db: PrismaClient, @Inject(Retainers) private readonly retainers: Retainers, @Inject(LocalFiles) private readonly files: LocalFiles,
    @Optional() @Inject(MAIL_PORT) private readonly mail?: MailPort | null) {}
  /** The audit port the test note goes through (a test swaps it to prove the note and the email go together). */
  audit: AuditPort<Tx> = auditEvent;

  private get inner(): Inner { return this.retainers as unknown as Inner; }

  /** The marked .docx and its gaps. Throws 404 (template or record not found), 422 (a field), 409 (the file). */
  async preview(ctx: StaffContext, templateId: string, body: Record<string, unknown>): Promise<Preview> {
    const tid = uuidOr(templateId) ?? notFound("template");
    parseInput(PreviewBody, body);
    const fees = body.fees === undefined ? null : feesOf(body.fees);
    const t = await this.db.foRetainerTemplate.findFirst({ where: { firmId: ctx.firmId, id: tid } }) ?? notFound("template");
    const pid = uuidOr(body.prospectId), asked = uuidOr(body.representativeStaffId);
    const reps = await this.retainers.representatives(ctx.firmId);
    if (asked && !reps.some((r) => r.staffId === asked)) problem(422, "Check the details", "The representative must be an active person with a licence and the case-manager permissions.", { code: "INVALID", fields: { representativeStaffId: "Not eligible to represent." } });
    let values: Record<string, unknown>, record: Preview["record"], language: string | null, signerId: string | null, repOk: boolean;
    if (pid) {
      const p = await this.inner.prospectFor(ctx, pid);   // the firm, then own-or-all: else the one not-found
      const { signer } = this.inner.signerFor(p, null);
      const repId = asked ?? (reps.some((r) => r.staffId === ctx.staffId) ? ctx.staffId : null);
      values = await this.inner.mergeValues(ctx.firmId, p, signer, repId ?? NO_ONE, 0, fees ?? [{ label: "Deposit on signing", amountMinor: null, when: "ON_SIGNING", dueOn: null }], t.placeholders);
      if (!repId) values[REPRESENTATIVE_ID] = null;
      values["agreement.version"] = "Preview";
      record = { kind: "PROSPECT", id: p.id, label: String(values["client.name"] ?? "(no name)") };
      language = (p.type === "CORPORATE" ? signer?.language : p.subjectPerson?.language) ?? null;
      signerId = (values[SIGNER_ID] as string | null) ?? null; repOk = !!repId;
    } else {
      values = await this.sampleValues(ctx, fees ?? [SAMPLE.fee]);
      record = { kind: "SAMPLE", label: "Sample record (made-up details)" };
      language = null; signerId = "sample"; repOk = true;
    }
    const file = await this.files.get(ctx.firmId, t.fileKey);
    if (!file) problem(409, "Not possible now", "The template's file is missing. Upload the template again.", { code: "TEMPLATE_FILE_MISSING" });
    let bytes: Uint8Array;
    try { bytes = markPreview(await renderDocx(file!.bytes, renderData(values))); } catch (e) {
      if (e instanceof UnreadableDocx || e instanceof Unmarkable) return problem(409, "Not possible now", e instanceof UnreadableDocx ? (e.says ?? "We could not read this template's file.") : e.message, { code: "PREVIEW_FAILED" });
      throw e;
    }
    return { filename: `preview-${t.kind === "RETAINER" ? "retainer" : "consultation-agreement"}-v${t.version}.docx`, contentType: DOCX, bytes, mark: MARK, record,
      template: { id: t.id, name: t.name, kind: t.kind, version: t.version }, language, gaps: this.gaps(values, signerId, t.placeholders, repOk) };
  }

  /** What would block Send, then each placeholder the template prints that this record leaves empty. */
  private gaps(values: Record<string, unknown>, signerId: string | null, placeholders: string[], repOk: boolean): Gap[] {
    const c = this.retainers.completeness(values, signerId, placeholders, true);
    const label = (n: string) => PLAIN[n] ?? PLACEHOLDERS.find((p) => p.name === n)?.label ?? n;
    const out: Gap[] = Object.entries(c.blockers).map(([field, says]) => ({ field, label: label(field), says, blocksSend: true }));
    if (!repOk) out.push({ field: "representativeStaffId", label: "Representative (licensed)", says: "Choose the representative.", blocksSend: true });
    for (const n of c.missing) if (!out.some((g) => g.field === n)) out.push({ field: n, label: label(n), says: `${label(n)} is missing.`, blocksSend: false });
    return out;
  }

  private async sampleValues(ctx: StaffContext, fees: FeeIn[]): Promise<Record<string, unknown>> {
    const firm = await this.db.platformFirm.findUniqueOrThrow({ where: { id: ctx.firmId }, select: { operatingName: true } });
    const amounts = fees.filter((f) => f.amountMinor !== null).map((f) => f.amountMinor!);
    return {
      "client.name": SAMPLE.client, "client.email": SAMPLE.email, "client.phone": SAMPLE.phone, "company.name": null,
      "signer.name": SAMPLE.client, "signer.email": SAMPLE.email,
      "representative.name": SAMPLE.representative, "representative.licensing_body": SAMPLE.licensingBody, "representative.licence_number": SAMPLE.licence,
      "firm.name": firm.operatingName, "agreement.date": new Date(this.inner.clock.now()).toISOString().slice(0, 10), "agreement.version": "Preview",
      fees: fees.map((f) => ({ label: f.label, amount: f.amountMinor === null ? null : cad(f.amountMinor), when: WHEN_WORDS[f.when], due_on: f.dueOn })),
      "fees.total": amounts.length ? cad(amounts.reduce((a, b) => a + b, 0n)) : null, "conflict.disclosure": null,
    };
  }

  /** "Send me a test": the preview to the caller's own staff email, noted on the template's history only. */
  async sendTest(ctx: StaffContext, templateId: string, body: Record<string, unknown>): Promise<{ sentTo: string; subject: string; held: boolean }> {
    const p = await this.preview(ctx, templateId, body);
    if (!this.mail) return problem(503, "Email is not set up", "Email is not set up on this copy, so nothing was sent.", { code: "NO_MAIL" });
    const [me, firm] = await Promise.all([
      this.db.platformStaff.findFirst({ where: { firmId: ctx.firmId, id: ctx.staffId }, select: { email: true } }),
      this.db.platformFirm.findUniqueOrThrow({ where: { id: ctx.firmId }, select: { contactEmail: true } }),
    ]);
    if (!me?.email) return problem(409, "Not possible now", "Your account has no email to send the test to.", { code: "NO_OWN_EMAIL" });
    const subject = `[Test] ${p.template.name} (preview, version ${p.template.version})`.slice(0, 200);
    const message = { firmId: ctx.firmId, to: me.email, replyTo: firm.contactEmail, class: "TRANSACTIONAL" as const, templateKey: "retainer.preview_test", subject,
      text: `This is a test of the template "${p.template.name}" (version ${p.template.version}), filled with ${p.record.kind === "SAMPLE" ? "Sample details" : "a record you chose"}. It is marked "${MARK}" and was sent only to you.\n`,
      attachments: [{ filename: p.filename, contentType: p.contentType, bytes: p.bytes }] };
    const note = (tx: Tx) => this.audit.record(tx, { firmId: ctx.firmId, actor: `staff:${ctx.staffId}`, action: "retainer.template.test_sent", entity: "fo_retainer_template", entityKey: p.template.id,
      summary: `Test preview sent to the sender's own email (version ${p.template.version})`, detail: { templateId: p.template.id, version: p.template.version, sampleRecord: p.record.kind === "SAMPLE" }, before: null, after: null });
    const mail = this.mail as MailPort & { sendIn?: (tx: Tx, m: typeof message) => Promise<{ held?: boolean; dispatch: () => Promise<void> }> };
    let held: boolean;
    if (typeof mail.sendIn === "function") {
      const out = await this.db.$transaction(async (tx) => { await note(tx); return mail.sendIn!(tx, message); });
      held = out.held === true;
      await out.dispatch();
    } else {
      const out = await mail.send(message) as { held?: boolean };
      held = out?.held === true;
      await this.db.$transaction(async (tx) => { await note(tx); });
    }
    return { sentTo: me.email, subject, held };
  }
}

/** The render data of a version's values, as the retainer's own render shapes it (nulls print empty; the fee rows also by
 *  `fees.<x>` inside the loop). A test compares a preview with a draft's stored version, so the two stay one. */
export function renderData(values: Record<string, unknown>): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(values)) data[k] = v === null ? "" : k === "fees" ? (v as Record<string, unknown>[]).map((f) => {
    const row = { label: f.label, amount: f.amount ?? "", when: f.when, due_on: f.due_on ? `, ${f.due_on}` : "" };
    return { ...row, ...Object.fromEntries(Object.entries(row).map(([x, y]) => [`fees.${x}`, y])) };
  }) : v;
  return data;
}
