// PF-120 part 1 (R1.120; SA-5-48, -49, -50, -4, -21, -22, -24, -25, -61): ExpatReady's own templates, our console's side.
// A catalogue entry says what a template is (catalogue.ts). Editing writes the template's one draft per channel and
// language (plat_template_draft), which no firm and no send ever reads (SA-5-4, SA-5-21). Publish turns the draft into the
// next write-once platform version (PF-19a's msg_template_version, no firm), which PF-19b's send path uses from that moment
// (SA-5-61 for an ExpatReady email: no notice), and keeps its note beside it (author, publisher, time, change note:
// SA-5-24). Version states are read, never stored: the newest is Published, older ones Superseded, the draft Draft (SA-5-22).
// Publish is refused, with the reason, by SA-5-25's rules (catalogue.ts refusals); an ExpatReady email is published or
// rolled back by a Platform Owner only (403; the note's trigger refuses it in the database too). Rollback publishes an
// earlier version's wording as a new version with a reason (SA-5-24); its 7-day notice is part 2 (not here).
// Keys (Lead's ruling on Question 2, P-628): system/template:list, :read, :create, :edit, :publish (the guard checks them,
// and each change checks them again from the database under its lock, as PF-115). Every change writes one line in our
// staff's trail: ALLOWED in the change's transaction, or REFUSED with its code once it is undone. Never the wording.
import { HttpException, Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { Db } from "../../../core.ts";
import { asBypass, touchPlatform } from "../../firm-scope.ts";
import { FIELD_ERROR_STATUS, fieldsOf } from "../../http/input.ts";
import { forbidden, problem, unauthorized } from "../../identity/keys.ts";
import { lineText } from "../../system-identity/guard.ts";
import type { SystemStaffContext } from "../../system-identity/keys.ts";
import { SystemIdentity } from "../../system-identity/service.ts";
import type { CallLine } from "../../system-identity/staff.ts";
import { CHANNELS, ENGLISH, EntryBody, LANGUAGES, LIMITS, refusals, type Channel } from "./catalogue.ts";
import { PLATFORM_TEMPLATES } from "./platform-templates.bypass.ts";
import { missingPermission } from "../../../platform/identity/permission-words.ts";

export const TEMPLATE_KEY = Object.freeze({
  list: "system/template:list", read: "system/template:read", create: "system/template:create",
  edit: "system/template:edit", publish: "system/template:publish", testSend: "system/template:test-send",
});
export const PLATFORM_OWNER = "platform-owner";

type Tx = Prisma.TransactionClient;
type Me = { roles: string[]; keys: string[] };
const Where = { channel: z.enum(CHANNELS, { error: "EMAIL or WHATSAPP." }), language: z.enum(LANGUAGES, { error: "en or fr." }) };
const SEEN = z.number({ error: "The version you saw (expectedVersion)." }).int().min(0).max(2_147_483_647);
// Breaker m3: a NUL cannot be stored, so it is refused here in words (the publish checks refuse every other control character).
const noNul = (v: string | null | undefined) => !v?.includes("\u0000");
export const DraftBody = z.strictObject({ ...Where, subject: z.string().max(LIMITS.subject + 1000).nullable().optional().refine(noNul, "Remove the control character."),
  body: z.string({ error: "Required." }).max(LIMITS.body, `At most ${LIMITS.body} characters.`).refine(noNul, "Remove the control character.") });
export const PublishBody = z.strictObject({ ...Where, note: z.string({ error: "A change note (SA-5-24)." }).transform((v) => lineText(v, LIMITS.note + 1)).pipe(z.string().max(LIMITS.note, `At most ${LIMITS.note} characters.`).regex(/[\p{L}\p{N}]/u, "A change note (SA-5-24): say what changed.")),
  expectedVersion: SEEN,
  // Reviewer I1, breaker M1: the draft the publisher read (its token, from the draft save or the template's page); another
  // person's later edit or a rollback since then is a 409, never published unseen.
  draft: z.string({ error: "The draft you read (draft)." }).max(64) });
export const RollbackBody = z.strictObject({ ...Where, version: z.number({ error: "A version number." }).int().min(1, "A version number.").max(2_147_483_647), expectedVersion: SEEN, reason: z.string().optional() });

const codeOf = (e: unknown) => e instanceof HttpException ? String((e.getResponse() as { code?: unknown })?.code ?? `HTTP_${e.getStatus()}`) : "ERROR";
const fieldsProblem = (fields: Record<string, string>, code = "INVALID"): never =>
  problem(FIELD_ERROR_STATUS, "Check the details", `${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join(" ").slice(0, 600)} Nothing was saved.`, { code, fields });
const parse = <S extends z.ZodType>(s: S, v: unknown): z.output<S> => { const r = s.safeParse(v ?? {}); if (!r.success) fieldsProblem(fieldsOf(r.error)); return r.data as z.output<S>; };
const notFound = (): never => problem(404, "Not found", "No such ExpatReady template.", { code: "NOT_FOUND" });
const actor = (s: Pick<SystemStaffContext, "staffId">) => `staff:${s.staffId}`;
const where = (channel: Channel) => channel === "EMAIL" ? "email" : "WhatsApp";

@Injectable()
export class PlatformTemplates {
  constructor(@Inject(Db) private readonly db: Db, @Inject(SystemIdentity) private readonly identity: Pick<SystemIdentity, "audit">) {}

  /** A read: our staff's bypass (the platform's own template rows), one firm-less platform.bypass line. */
  private read<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return asBypass(PLATFORM_TEMPLATES, () => this.db.$transaction(async (tx) => { await touchPlatform(tx); return fn(tx); }));
  }

  /** The platform's template of a key in a channel and language, and its newest version (null: none yet). */
  private async current(tx: Tx, key: string, channel: Channel, language: string) {
    const t = await tx.msgTemplate.findFirst({ where: { firmId: null, owner: "PLATFORM", key, channel, language }, select: { id: true } });
    const v = t ? await tx.msgTemplateVersion.findFirst({ where: { firmId: null, templateId: t.id }, orderBy: { version: "desc" }, select: { id: true, version: true } }) : null;
    return { templateId: t?.id ?? null, version: v?.version ?? 0 };
  }

  /** GET /api/system/templates: the catalogue, each entry with its published version per channel and language and any draft. */
  list() {
    return this.read(async (tx) => {
      const [entries, versions, drafts] = await Promise.all([
        tx.platTemplateCatalogue.findMany({ orderBy: { key: "asc" } }),
        tx.msgTemplateVersion.findMany({ where: { firmId: null, template: { owner: "PLATFORM", firmId: null } }, select: { version: true, template: { select: { key: true, channel: true, language: true } } } }),
        tx.platTemplateDraft.findMany({ select: { key: true, channel: true, language: true } }),
      ]);
      return { templates: entries.map((e) => {
        const published = new Map<string, number>();
        for (const v of versions) if (v.template.key === e.key) { const k = `${v.template.channel}:${v.template.language}`; published.set(k, Math.max(published.get(k) ?? 0, v.version)); }
        return { ...view(e), published: [...published].map(([k, version]) => ({ channel: k.split(":")[0], language: k.split(":")[1], version, state: "Published" as const })),
          drafts: drafts.filter((d) => d.key === e.key).map((d) => ({ channel: d.channel, language: d.language, state: "Draft" as const })) };
      }) };
    });
  }

  /** GET /api/system/templates/:key: the entry, every version newest first with its state and note, and the drafts. */
  open(key: string) {
    return this.read(async (tx) => {
      const e = await tx.platTemplateCatalogue.findUnique({ where: { key } }) ?? notFound();
      const versions = await tx.msgTemplateVersion.findMany({
        where: { firmId: null, template: { owner: "PLATFORM", firmId: null, key } }, orderBy: [{ template: { channel: "asc" } }, { template: { language: "asc" } }, { version: "desc" }],
        select: { version: true, subject: true, body: true, publishedAt: true, template: { select: { channel: true, language: true } }, note: { select: { author: true, authorName: true, publisher: true, publisherName: true, note: true, rollbackOf: true, at: true } } },
      });
      const newest = new Map<string, number>();
      for (const v of versions) { const k = `${v.template.channel}:${v.template.language}`; newest.set(k, Math.max(newest.get(k) ?? 0, v.version)); }
      const drafts = await tx.platTemplateDraft.findMany({ where: { key }, orderBy: [{ channel: "asc" }, { language: "asc" }] });
      return { ...view(e),
        versions: versions.map((v) => ({ channel: v.template.channel, language: v.template.language, version: v.version, state: newest.get(`${v.template.channel}:${v.template.language}`) === v.version ? "Published" : "Superseded",
          subject: v.subject, body: v.body, publishedAt: v.publishedAt, author: v.note?.authorName ?? null, publisher: v.note?.publisherName ?? null, note: v.note?.note ?? null, rollbackOf: v.note?.rollbackOf ?? null })),
        drafts: drafts.map((d) => ({ channel: d.channel, language: d.language, state: "Draft", draft: tokenOf(d), subject: d.subject, body: d.body, baseVersion: d.baseVersion, author: d.authorName, updatedAt: d.updatedAt })) };
    });
  }

  /** POST /api/system/templates: a new catalogue entry (SA-5-48); 422 naming each missing or wrong fact. */
  create(me: SystemStaffContext, line: CallLine, input: unknown) {
    const named = typeof (input as { key?: unknown } | null)?.key === "string" ? (input as { key: string }).key : "";
    return this.change(me, line, named, TEMPLATE_KEY.create, async (tx) => {
      const b = parse(EntryBody, input);
      if (await tx.platTemplateCatalogue.findUnique({ where: { key: b.key }, select: { key: true } })) problem(409, "Already in the catalogue", `${b.key} is already in the catalogue. Nothing was saved.`, { code: "KEY_TAKEN" });
      // Breaker B1: wording the platform already sends under this key (a migration's, PF-21c's breach notice) is never taken
      // over through the console; its catalogue entry comes with its own seed (Question 2 in the PR).
      if (await tx.msgTemplate.findFirst({ where: { firmId: null, owner: "PLATFORM", key: b.key }, select: { id: true } }))
        problem(409, "The platform already sends this", `ExpatReady already sends wording under ${b.key}: it is catalogued with its own seed, not here. Nothing was saved.`, { code: "PLATFORM_WORDING_EXISTS" });
      try {
        await tx.platTemplateCatalogue.create({ data: { key: b.key, name: b.name, kind: b.kind, owningModule: b.owningModule, recipient: b.recipient, priority: b.priority, priorityFeature: b.priorityFeature ?? null,
          release: b.release, channels: b.channels, defaultPurpose: b.defaultPurpose, firingClass: b.firingClass ?? null, featureOnly: b.featureOnly ?? null, fields: b.fields, mustKeep: b.mustKeep ?? [],
          createdBy: actor(me), createdByName: me.name } });
      } catch (e) {
        if ((e as { code?: unknown })?.code === "P2002") problem(409, "Already in the catalogue", `${b.key} is already in the catalogue. Nothing was saved.`, { code: "KEY_TAKEN" });   // breaker m1: two at once
        if (/never a firm's/.test(String(e))) problem(409, "A firm has its own version", `A firm has its own template ${b.key}: it cannot become an ExpatReady-owned email. Nothing was saved.`, { code: "FIRM_COPY_EXISTS" });
        throw e;
      }
      return { answer: { key: b.key, kind: b.kind, created: true }, target: { kind: b.kind } };
    });
  }

  /** PUT /api/system/templates/:key/draft: the template's draft in a channel and language, made or replaced (SA-5-21). */
  saveDraft(me: SystemStaffContext, line: CallLine, key: string, input: unknown) {
    return this.change(me, line, key, TEMPLATE_KEY.edit, async (tx) => {
      const known = await this.catalogued(tx, key);   // QA-884: an unknown key is the one 404, before the body
      const b = parse(DraftBody, input);
      const e = this.entry(known, b.channel);
      await this.lock(tx, key, b.channel, b.language);
      const { version } = await this.current(tx, e.key, b.channel, b.language);
      const data = { subject: b.subject?.length ? b.subject : null, body: b.body.replace(/\r\n?/g, "\n"), baseVersion: version, author: actor(me), authorName: me.name };
      const saved = await tx.platTemplateDraft.upsert({ where: { key_channel_language: { key, channel: b.channel, language: b.language } }, create: { key, channel: b.channel, language: b.language, ...data }, update: data, select: { id: true, updatedAt: true } });
      return { answer: { key, channel: b.channel, language: b.language, state: "Draft", baseVersion: version, draft: tokenOf(saved) }, target: { channel: b.channel, language: b.language, baseVersion: version } };
    });
  }

  /** POST /api/system/templates/:key/publish: the draft becomes the next version, used by every send from now (SA-5-61). */
  publish(me: SystemStaffContext, line: CallLine, key: string, input: unknown) {
    return this.change(me, line, key, [TEMPLATE_KEY.edit, TEMPLATE_KEY.publish], async (tx, who) => {
      const known = await this.catalogued(tx, key);   // QA-884
      const b = parse(PublishBody, input);
      const e = this.entry(known, b.channel);
      if (e.kind === "EXPATREADY_EMAIL") ownerOnly(who, "publishes");
      await this.lock(tx, key, b.channel, b.language);
      const d = await tx.platTemplateDraft.findUnique({ where: { key_channel_language: { key, channel: b.channel, language: b.language } } });
      if (!d) problem(409, "Nothing to publish", `There is no draft of this template in ${where(b.channel)} (${b.language}). Nothing was published.`, { code: "NO_DRAFT" });
      const cur = await this.current(tx, key, b.channel, b.language);
      stale(cur.version, b.expectedVersion);
      if (tokenOf(d!) !== b.draft) problem(409, "The draft changed", `${d!.authorName} changed this draft after you read it. Read it again before you publish. Nothing was published.`, { code: "DRAFT_CHANGED", draft: tokenOf(d!) });
      if (d!.baseVersion !== cur.version) problem(409, "The draft is out of date", `This draft was written on version ${d!.baseVersion}; version ${cur.version} is published now. Save the draft again on the current version before you publish. Nothing was published.`, { code: "DRAFT_OUTDATED", version: cur.version });
      const english = b.language === ENGLISH || (await this.current(tx, key, b.channel, ENGLISH)).version > 0;
      const refused = refusals({ kind: e.kind, fields: e.fields as Record<string, string[]>, mustKeep: e.mustKeep }, b.channel, b.language, d!.subject, d!.body, english);
      if (refused.length) fieldsProblem(Object.fromEntries(refused.map((r) => [r.field, r.reason])), refused[0].code);
      const v = await this.writeVersion(tx, me, e, b.channel, b.language, cur, { subject: d!.subject, body: d!.body }, { author: d!.author, authorName: d!.authorName, note: b.note, rollbackOf: null });
      await tx.platTemplateDraft.delete({ where: { id: d!.id } });
      return { answer: { key, channel: b.channel, language: b.language, version: v, state: "Published", superseded: cur.version || null }, target: { channel: b.channel, language: b.language, before: { version: cur.version }, after: { version: v } } };
    });
  }

  /** POST /api/system/templates/:key/rollback { version, reason }: version N's wording published again as a new version
   *  with the reason (SA-5-24); N and every other version stay as they were. */
  rollback(me: SystemStaffContext, line: CallLine, key: string, input: unknown) {
    return this.change(me, line, key, TEMPLATE_KEY.publish, async (tx, who) => {
      const known = await this.catalogued(tx, key);   // QA-884
      // One 422 names every field that needs a change, the reason among them (the guard read it onto the line).
      const p = RollbackBody.safeParse(input ?? {}), fields: Record<string, string> = p.success ? {} : fieldsOf(p.error);
      if (!line.reason) fields.reason = "A rollback needs a written reason (SA-5-24).";
      if (Object.keys(fields).length) fieldsProblem(fields, !p.success ? "INVALID" : "REASON_REQUIRED");
      const b = p.data!, reason = line.reason!;
      const e = this.entry(known, b.channel);
      if (e.kind === "EXPATREADY_EMAIL") ownerOnly(who, "rolls back");
      await this.lock(tx, key, b.channel, b.language);
      const cur = await this.current(tx, key, b.channel, b.language);
      stale(cur.version, b.expectedVersion);
      const to = cur.templateId ? await tx.msgTemplateVersion.findFirst({ where: { firmId: null, templateId: cur.templateId, version: b.version }, select: { subject: true, body: true } }) : null;
      if (!to) problem(404, "Not found", `This template has no version ${b.version} in ${where(b.channel)} (${b.language}).`, { code: "VERSION_NOT_FOUND" });
      if (b.version === cur.version) problem(409, "Nothing to change", `Version ${b.version} is already the published version. Nothing was published.`, { code: "SAME_VERSION" });
      if (refusals({ kind: e.kind, fields: e.fields as Record<string, string[]>, mustKeep: e.mustKeep }, b.channel, b.language, to!.subject, to!.body, true).length)
        problem(409, "Cannot roll back to this version", `Version ${b.version} no longer passes this template's rules. Nothing was published.`, { code: "VERSION_NOT_VALID" });
      const v = await this.writeVersion(tx, me, e, b.channel, b.language, cur, to!, { author: actor(me), authorName: me.name, note: reason, rollbackOf: b.version });
      return { answer: { key, channel: b.channel, language: b.language, version: v, state: "Published", rollbackOf: b.version, superseded: cur.version }, target: { channel: b.channel, language: b.language, rollbackOf: b.version, before: { version: cur.version }, after: { version: v } } };
    });
  }

  /** QA-884 (PF-28 (b)): a key not in the catalogue is the one 404, answered before the body is read, as the firm templates
   *  door does. */
  private async catalogued(tx: Tx, key: string) {
    if ([...key].length > 120 || /\p{Cc}/u.test(key)) notFound();   // longer than any catalogue key (EntryBody), or a NUL: never to the database
    return await tx.platTemplateCatalogue.findUnique({ where: { key } }) ?? notFound();
  }
  private entry<E extends { channels: string[] }>(e: E, channel: Channel): E {
    if (!e.channels.includes(channel)) fieldsProblem({ channel: `This template is not sent by ${where(channel)}.` });
    return e;
  }
  /** One writer per template, channel and language at a time: the second waits, then sees the first's version. */
  private lock(tx: Tx, key: string, channel: string, language: string) {
    return tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`plat_template:${key}:${channel}:${language}`}))`;
  }

  private async writeVersion(tx: Tx, me: SystemStaffContext, e: { key: string; kind: string; mustKeep: string[] }, channel: Channel, language: string, cur: { templateId: string | null; version: number },
    words: { subject: string | null; body: string }, n: { author: string; authorName: string; note: string; rollbackOf: number | null }) {
    const templateId = cur.templateId ?? (await tx.msgTemplate.create({ data: { firmId: null, owner: "PLATFORM", key: e.key, kind: e.kind.toLowerCase(), channel, language }, select: { id: true } })).id;
    const version = cur.version + 1;
    const v = await tx.msgTemplateVersion.create({ data: { firmId: null, templateId, version, subject: channel === "EMAIL" ? (words.subject ?? "").trim() : null, body: words.body, mustKeep: e.mustKeep, publishedBy: actor(me) }, select: { id: true } });
    await tx.platTemplateVersionNote.create({ data: { versionId: v.id, key: e.key, author: n.author, authorName: n.authorName, publisher: actor(me), publisherName: me.name, note: n.note, rollbackOf: n.rollbackOf } });
    return version;
  }

  /** One change: the caller checked again under the bypass (active, session not ended, still holding the key), the work,
   *  and its ALLOWED line in the same transaction; or one REFUSED line once it is undone (as PF-115's write). */
  private async change<T>(me: SystemStaffContext, line: CallLine, key: string, need: string | string[], fn: (tx: Tx, who: Me) => Promise<{ answer: T; target: Record<string, unknown> }>): Promise<T> {
    try {
      return await asBypass(PLATFORM_TEMPLATES, () => this.db.$transaction(async (tx) => {
        await touchPlatform(tx);
        const s = await tx.platSystemStaff.findUnique({ where: { id: me.staffId }, select: { status: true, sessionsEndedAt: true, grants: { where: { endedAt: null }, select: { roleCode: true } } } });
        if (s?.status !== "ACTIVE" || (s.sessionsEndedAt && me.authTime * 1000 <= s.sessionsEndedAt.getTime())) unauthorized("Your session ended before this change was made. Sign in again.", "SESSION_REVOKED");
        const roles = s.grants.map((g) => g.roleCode);
        const keys = roles.length ? (await tx.platSystemRolePermission.findMany({ where: { roleCode: { in: roles } }, select: { permissionKey: true } })).map((k) => k.permissionKey) : [];
        const lacking = [need].flat().filter((k) => !keys.includes(k));   // review n3: every key the route needs, again
        if (lacking.length) forbidden(missingPermission(lacking), "MISSING_PERMISSION");
        const r = await fn(tx, { roles, keys });
        await this.identity.audit({ ...line, target: { ...line.target, template: lineText(key, 200), ...r.target }, outcome: "ALLOWED", code: null }, tx);
        return r.answer;
      }));
    } catch (e) {
      await this.identity.audit({ ...line, target: { ...line.target, template: lineText(key, 200) }, outcome: "REFUSED", code: codeOf(e) });   // fail-closed: if it cannot be written, that error is the answer
      throw e;
    }
  }
}

/** A draft's token: its row and the database's time of its last save (each save sets it again, a trigger). */
const tokenOf = (d: { id: string; updatedAt: Date }) => `${d.id.slice(0, 8)}.${d.updatedAt.getTime().toString(36)}`;
/** SA-5-24, SA-5-25: an ExpatReady-owned email is published and rolled back by a Platform Owner only. */
function ownerOnly(who: Me, what: string) {
  if (!who.roles.includes(PLATFORM_OWNER)) forbidden(`Only a Platform Owner ${what} an ExpatReady-owned email (SA-5-25). Nothing was published.`, "PLATFORM_OWNER_ONLY");
}
function stale(now: number, seen: number) {
  if (now !== seen) problem(409, "Changed since you opened it", `Version ${now} is now published (you saw version ${seen}). Look at it and try again. Nothing was published.`, { code: "STALE_VERSION", version: now });
}
const view = (e: { key: string; name: string; kind: string; owningModule: string; recipient: string; priority: string; priorityFeature: string | null; release: string; channels: string[]; defaultPurpose: string; firingClass: number | null; featureOnly: string | null; fields: Prisma.JsonValue; mustKeep: string[] }) => ({
  key: e.key, name: e.name, kind: e.kind, owningModule: e.owningModule, recipient: e.recipient, priority: e.priority, priorityFeature: e.priorityFeature, release: e.release,
  channels: e.channels, defaultPurpose: e.defaultPurpose, firingClass: e.firingClass, featureOnly: e.featureOnly, fields: e.fields, mustKeep: e.mustKeep,
});
