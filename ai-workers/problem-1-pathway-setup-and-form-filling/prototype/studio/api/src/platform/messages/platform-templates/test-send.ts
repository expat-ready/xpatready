// PF-120 part 3a (R1.120; SA-5-78, P-916): "Send me a test" for ExpatReady's own templates. POST
// /api/system/templates/:key/test-send { channel, language } sends the template's saved draft, or else its published
// version, to the signed-in staff member's own email only: the address is read from their staff record, never from the
// request (a body naming one is refused by the strict body). Fields are filled with Sample values ("Sample client_name":
// the catalogue holds field keys, no labels). The wording first passes the publish's own checks (catalogue.ts refusals),
// (English first for another language, as Publish), so a test never shows a raw {{ field }}; a filled subject over 200
// characters is refused as the real send would refuse it. Every test is a platform account email (PF-19p: no firm, transactional), so it
// carries ExpatReady's own layout (Lead 39, 6 Dec, question 2; concept §8 M1) and never writes a firm's outbox; a
// WhatsApp template's test is that email with the WhatsApp text, labelled. The outbox row and the staff-trail line
// (ALLOWED; never the wording or the address) are one transaction on this file's bypass use; the email is dispatched
// after the commit (PF-117's invite pattern). A refusal is one REFUSED line. Kept apart from service.ts while #5419 changes
// it; an unknown key is the one 404 before the body is read, as #5419 makes the other routes (QA-884).
import { Inject, Injectable, Optional } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { MailPort } from "../../../../../ports/mail.ts";
import { Db } from "../../../core.ts";
import { asBypass, touchPlatform } from "../../firm-scope.ts";
import { FIELD_ERROR_STATUS, fieldsOf } from "../../http/input.ts";
import { forbidden, problem, unauthorized } from "../../identity/keys.ts";
import { lineText } from "../../system-identity/guard.ts";
import type { SystemStaffContext } from "../../system-identity/keys.ts";
import { SystemIdentity } from "../../system-identity/service.ts";
import type { CallLine } from "../../system-identity/staff.ts";
import { CHANNELS, ENGLISH, LANGUAGES, refusals, type Channel } from "./catalogue.ts";
import { TEMPLATE_KEY } from "./service.ts";
import { TEMPLATE_TEST_USE } from "./test-send.bypass.ts";
import { missingPermission } from "../../../platform/identity/permission-words.ts";

/** The messages feature's MESSAGES_MAIL (the same Symbol.for key, PF-19p's platform account mail), named here so this file
 *  imports nothing of the messages feature (as STAFF_INVITE_MAIL, system-identity/invites.ts). */
export const TEMPLATE_TEST_MAIL = Symbol.for("platform.MessagesMail");
/** The mail port's subject limit (ports/mail.ts). */
const SUBJECT_MAX = 200;
export const TEST_MARK = "[Test]";
const GRAPHEMES = new Intl.Segmenter("en", { granularity: "grapheme" });   // whole characters as a reader sees them

type Tx = Prisma.TransactionClient;
export const TestSendBody = z.strictObject({ channel: z.enum(CHANNELS, { error: "EMAIL or WHATSAPP." }), language: z.enum(LANGUAGES, { error: "en or fr." }) },
  { error: "Give the channel and language to test." });

const fieldsProblem = (fields: Record<string, string>, code = "INVALID"): never =>
  problem(FIELD_ERROR_STATUS, "Check the details", `${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join(" ").slice(0, 600)} Nothing was sent.`, { code, fields });
const notFound = (): never => problem(404, "Not found", "No such ExpatReady template.", { code: "NOT_FOUND" });
const codeOf = (e: unknown) => { const r = (e as { getResponse?: () => unknown; getStatus?: () => number }); return typeof r?.getResponse === "function" ? String((r.getResponse() as { code?: unknown })?.code ?? `HTTP_${r.getStatus?.()}`) : "ERROR"; };
/** Sample values: each field the entry allows, as "Sample <field key>". */
export const sampleValues = (fields: Record<string, string[]>) => Object.fromEntries(Object.keys(fields).map((f) => [f, `Sample ${f}`]));
const fill = (t: string, values: Record<string, string>) => t.replace(/\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g, (_, f: string) => (Object.hasOwn(values, f) ? values[f] : `Sample ${f}`));

type Mailer = MailPort & { sendIn?: (tx: Tx, m: unknown) => Promise<{ dispatch: () => Promise<void> }> };

@Injectable()
export class PlatformTemplateTests {
  constructor(@Inject(Db) private readonly db: Db, @Inject(SystemIdentity) private readonly identity: Pick<SystemIdentity, "audit">,
    /** Absent: a test is refused 503, never sent another way. */
    @Optional() @Inject(TEMPLATE_TEST_MAIL) private readonly mail?: MailPort) {}

  /** POST /api/system/templates/:key/test-send: the saved draft or else the published version, to the caller's own email. */
  async send(me: SystemStaffContext, line: CallLine, key: string, input: unknown): Promise<{ sentTo: string; sent: "draft" | number; subject: string; state: "QUEUED" }> {
    let dispatch: () => Promise<void> = async () => {};
    try {
      const answer = await asBypass(TEMPLATE_TEST_USE, () => this.db.$transaction(async (tx) => {
        await touchPlatform(tx);
        const s = await tx.platSystemStaff.findUnique({ where: { id: me.staffId }, select: { status: true, email: true, sessionsEndedAt: true, grants: { where: { endedAt: null }, select: { roleCode: true } } } });
        if (s?.status !== "ACTIVE" || (s.sessionsEndedAt && me.authTime * 1000 <= s.sessionsEndedAt.getTime())) unauthorized("Your session ended before this test was sent. Sign in again.", "SESSION_REVOKED");
        const roles = s!.grants.map((g) => g.roleCode);
        const keys = roles.length ? (await tx.platSystemRolePermission.findMany({ where: { roleCode: { in: roles } }, select: { permissionKey: true } })).map((k) => k.permissionKey) : [];
        if (!keys.includes(TEMPLATE_KEY.testSend)) forbidden(missingPermission([TEMPLATE_KEY.testSend]), "MISSING_PERMISSION");
        // QA-884's order: an unknown key is the one 404, before the body.
        if ([...key].length > 120 || /\p{Cc}/u.test(key)) notFound();
        const e = await tx.platTemplateCatalogue.findUnique({ where: { key } }) ?? notFound();
        const p = TestSendBody.safeParse(input ?? {});
        if (!p.success) fieldsProblem(fieldsOf(p.error));
        const b = p.data!, channel = b.channel as Channel;
        if (!e.channels.includes(channel)) fieldsProblem({ channel: `This template is not sent by ${channel === "EMAIL" ? "email" : "WhatsApp"}.` });
        if (!this.mail) problem(503, "Not set up", "Test emails are not set up on this server. Nothing was sent.", { code: "MAIL_NOT_SET_UP" });
        const words = await this.wording(tx, key, channel, b.language);
        const fields = e.fields as Record<string, string[]>;
        // As Publish (service.ts): a language other than English needs a published English body in this channel (review r1
        // n2, breaker r1 M1: one rule, one check).
        const english = b.language === ENGLISH || await this.hasEnglish(tx, key, channel);
        const refused = refusals({ kind: e.kind, fields, mustKeep: e.mustKeep }, channel, b.language, words.subject, words.body, english);
        if (refused.length) fieldsProblem(Object.fromEntries(refused.map((r) => [r.field, r.reason])), refused[0].code);
        const values = sampleValues(fields), where = channel === "EMAIL" ? "" : "WhatsApp: ";
        // Breaker r1 m2: the real send refuses a filled subject over the limit, so the test says so rather than cut it.
        const filled = channel === "EMAIL" ? fill(words.subject ?? "", values) : e.name;
        // Review r2 Nit 1, breaker r2 m1: counted as the real send counts it (messages.ts, ports/mail.ts: string length).
        if (channel === "EMAIL" && filled.length > SUBJECT_MAX) fieldsProblem({ subject: `With Sample details the subject is ${filled.length} characters; at most ${SUBJECT_MAX}.` });
        // Breaker r1 m1, r2 m2: the mark may push it over; cut by whole characters as a reader sees them (an accent or a
        // family emoji stays whole), stopping at the real send's limit.
        let subject = "";
        for (const { segment } of GRAPHEMES.segment(`${TEST_MARK} ${where}${filled}`.trim())) { if (subject.length + segment.length > SUBJECT_MAX) break; subject += segment; }
        const body = fill(words.body, values);
        const text = `This is a test of "${e.name}" (${words.sent === "draft" ? "the saved draft" : `version ${words.sent}`}, ${b.language === ENGLISH ? "English" : "French"}), filled with Sample details. It was sent only to you.\n\n${channel === "EMAIL" ? body : `WhatsApp text:\n\n${body}`}\n`;
        const message = { platformAccount: true, to: s!.email, replyTo: "no-reply@expatready.com", subject, text, class: "TRANSACTIONAL", templateKey: "platform.template.test", idempotencyKey: `template-test:${randomUUID()}` } as const;
        // Written in this transaction (PF-19r's MessagesMail.sendIn), dispatched after the commit; a test's mail port sends at once.
        const mail = this.mail!, inTx = (mail as Mailer).sendIn;
        dispatch = inTx ? (await inTx.call(mail, tx, message)).dispatch : (await mail.send(message), async () => {});
        await this.identity.audit({ ...line, target: { ...line.target, template: lineText(key, 200), channel, language: b.language, sent: words.sent }, outcome: "ALLOWED", code: null }, tx);
        return { sentTo: s!.email, sent: words.sent, subject, state: "QUEUED" as const };
      }));
      await dispatch();   // committed: the email goes now (a dispatch failure is left to the outbox sweep)
      return answer;
    } catch (e) {
      await this.identity.audit({ ...line, target: { ...line.target, template: lineText(key, 200) }, outcome: "REFUSED", code: codeOf(e) });   // fail-closed
      throw e;
    }
  }

  /** Whether this template has a published English version in the channel (as Publish's check). */
  private async hasEnglish(tx: Tx, key: string, channel: Channel): Promise<boolean> {
    const t = await tx.msgTemplate.findFirst({ where: { firmId: null, owner: "PLATFORM", key, channel, language: ENGLISH }, select: { id: true } });
    return !!t && !!(await tx.msgTemplateVersion.findFirst({ where: { firmId: null, templateId: t.id }, select: { id: true } }));
  }

  /** The saved draft, else the newest published version, else 409 NOTHING_TO_SEND. */
  private async wording(tx: Tx, key: string, channel: Channel, language: string): Promise<{ subject: string | null; body: string; sent: "draft" | number }> {
    const d = await tx.platTemplateDraft.findUnique({ where: { key_channel_language: { key, channel, language } }, select: { subject: true, body: true } });
    if (d) return { subject: d.subject, body: d.body, sent: "draft" };
    const t = await tx.msgTemplate.findFirst({ where: { firmId: null, owner: "PLATFORM", key, channel, language }, select: { id: true } });
    const v = t ? await tx.msgTemplateVersion.findFirst({ where: { firmId: null, templateId: t.id }, orderBy: { version: "desc" }, select: { version: true, subject: true, body: true } }) : null;
    if (!v) return problem(409, "Nothing to send", "There is no saved draft or published version in this channel and language yet. Save a draft first. Nothing was sent.", { code: "NOTHING_TO_SEND" });
    return { subject: v.subject, body: v.body, sent: v.version };
  }
}
