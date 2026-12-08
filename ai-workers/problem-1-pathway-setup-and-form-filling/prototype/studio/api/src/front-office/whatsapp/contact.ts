// FO-11 (P-574 (4); FO-11u concept §6, approved on #5718; Founder desk 3 from Lead 50): the firm's WhatsApp opt-in wording
// (versioned, write-once, English in this row) and a person's WhatsApp contact: whether WhatsApp can be used for them and
// why not, their opt-in with its evidence, and staff recording an opt-in or an opt-out. Every write goes through
// ConsentPort (ports/consent.ts; its store writes the audit line in the same transaction); nothing here writes a consent
// table itself. The "why not" reads the same gate a send asks (ConsentPort.allows, class SERVICE), in BR-6's order.
// A STOP reply suppresses the number (L-11i); nothing here lifts a suppression (concept question 3).
import type { Prisma, PrismaClient } from "@prisma/client";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { decide, type ConsentPort } from "../../../../ports/consent.ts";
import { staffActor } from "../../../../ports/staff.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { problem, type StaffContext } from "../../platform/identity/keys.ts";
import { readSetting, TIME_ZONE } from "../../platform/settings.ts";
import { seenPerson } from "../compliance/identity/service.ts";

type Tx = Prisma.TransactionClient;
/** English only in this row (concept BR-5; French later). */
export const WORDING_LOCALE = "en";
/** How the person agreed (concept BR-7), kept in the consent's sourceRef as `how:<value>`. */
export const HOW = ["CALL", "IN_PERSON", "IN_WRITING"] as const;
export type How = (typeof HOW)[number];
const HOW_WORDS: Record<How, string> = { CALL: "on a call", IN_PERSON: "in person", IN_WRITING: "in writing" };
export const RECORD_KEY = "agent/prospect:edit";

/** Why WhatsApp cannot be used for a person, in BR-6's order (the first that applies). */
export type OffCode = "NOT_CONNECTED" | "NEEDS_RECONNECTING" | "NO_NUMBER" | "NUMBER_STOPPED" | "NO_WORDING" | "NO_OPT_IN" | "STOPPED_BY_STAFF" | "OPTED_OUT_EARLIER_NUMBER" | "OPTED_OUT";
export type WordingView = { id: string; version: number; text: string; publishedAt: string; publishedBy: string };
export type ContactView = {
  /** The person's number as people read it (+1 416 555 0142); null when they have none we can use. */
  numberDisplay: string | null;
  optIn: { at: string; version: number | null; how: How | null; howWords: string | null; by: string } | null;
  stopped: { at: string; via: "STOP" | "STAFF" | "OTHER" } | null;
  offReason: { code: OffCode; at: string | null; words: string } | null;
  /** The current English wording, for the opt-in dialog (null: none published). */
  wording: { id: string; version: number; text: string } | null;
  canRecord: boolean;
  canStop: boolean;
};
export type WordingPanel = { byLocale: { en: { current: WordingView | null; older: WordingView[] } } };

export const display = (e164: string | null) => (e164 ? parsePhoneNumberFromString(e164)?.formatInternational() ?? e164 : null);
const howOf = (ref: string | null): How | null => { const m = /^how:([A-Z_]+)$/.exec(ref ?? ""); return m && (HOW as readonly string[]).includes(m[1]!) ? (m[1] as How) : null; };

export class WhatsAppContacts {
  constructor(private readonly d: { db: PrismaClient; consent: ConsentPort<Tx> }) {}
  private get db() { return this.d.db; }

  /** `staff:<id>` → the staff member's name; anything else in plain words. */
  private async names(firmId: string, actors: string[]): Promise<(a: string) => string> {
    const ids = [...new Set(actors.map((a) => /^staff:([0-9a-f-]{36})$/i.exec(a)?.[1]?.toLowerCase()).filter((x): x is string => !!x))];
    const rows = ids.length ? await this.db.platformStaff.findMany({ where: firmScope(firmId, { id: { in: ids } }), select: { id: true, displayName: true } }) : [];
    const m = new Map(rows.map((r) => [r.id, r.displayName]));
    return (a) => { const id = /^staff:([0-9a-f-]{36})$/i.exec(a)?.[1]?.toLowerCase(); return id ? m.get(id) ?? "a former staff member" : a.startsWith("system:") || a.startsWith("seed:") ? "Expat Ready" : "the person"; };
  }
  /** "7 Dec 2026" in the firm's own zone (the concept's words). */
  private async day(firmId: string, at: Date) {
    const zone = await readSetting<string>(this.db, firmId, TIME_ZONE.key);
    return new Intl.DateTimeFormat("en-GB", { timeZone: zone, day: "numeric", month: "short", year: "numeric" }).format(at);
  }

  // ------------------------------------------------------------------------------------------------------ the wording
  private async wordings(firmId: string) {
    return this.db.msgConsentWording.findMany({ where: firmScope(firmId, { channel: "WHATSAPP" as const, purpose: "SERVICE" as const, locale: WORDING_LOCALE }), orderBy: { version: "desc" },
      select: { id: true, version: true, text: true, publishedAt: true, publishedBy: true } });
  }
  async wording(firmId: string): Promise<WordingPanel> {
    firmId = firmId.toLowerCase();
    const rows = await this.wordings(firmId), who = await this.names(firmId, rows.map((r) => r.publishedBy));
    const v = rows.map((r) => ({ id: r.id, version: r.version, text: r.text, publishedAt: r.publishedAt.toISOString(), publishedBy: who(r.publishedBy) }));
    return { byLocale: { en: { current: v[0] ?? null, older: v.slice(1) } } };
  }
  /** Publish version n+1 (concept BR-5): under the wording's own lock, the version the writer read must still be the
   *  latest (null: none yet), else 409 STALE_VERSION and nothing is published. */
  async publish(ctx: StaffContext, b: { locale: "en"; text: string; baseVersion: number | null }): Promise<WordingPanel> {
    const firmId = ctx.firmId.toLowerCase();
    await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`msg_consent_wording:${firmId}:WHATSAPP:SERVICE:${b.locale}`}))`;
      const last = (await tx.msgConsentWording.aggregate({ where: firmScope(firmId, { channel: "WHATSAPP" as const, purpose: "SERVICE" as const, locale: b.locale }), _max: { version: true } }))._max?.version ?? null;
      if (last !== b.baseVersion) problem(409, "Published meanwhile", `Version ${last} was published meanwhile. Reload to see it. Nothing was published.`, { code: "STALE_VERSION", current: last });
      await this.d.consent.publishWording(tx, { firmId, channel: "WHATSAPP", purpose: "SERVICE", locale: b.locale, text: b.text, by: staffActor(ctx) });
    });
    return this.wording(firmId);
  }

  // ------------------------------------------------------------------------------------------------------- the person
  async contact(ctx: StaffContext, personId: string): Promise<ContactView> {
    const p = await seenPerson(this.db, ctx, personId);
    return this.contactOf(ctx, p.id);
  }

  private async contactOf(ctx: StaffContext, personId: string, db: PrismaClient | Tx = this.db): Promise<ContactView> {
    const firmId = ctx.firmId.toLowerCase(), subject = { kind: "FO_PERSON" as const, id: personId };
    const [person, account, wordings] = await Promise.all([
      db.foPerson.findFirstOrThrow({ where: firmScope(firmId, { id: personId }), select: { phoneE164: true } }),
      db.foWhatsAppAccount.findFirst({ where: firmScope(firmId), select: { status: true } }),
      db.msgConsentWording.findFirst({ where: firmScope(firmId, { channel: "WHATSAPP" as const, purpose: "SERVICE" as const, locale: WORDING_LOCALE }), orderBy: { version: "desc" }, select: { id: true, version: true, text: true } }),
    ]);
    const number = person.phoneE164;
    const key = firmScope(firmId, { subjectKind: "FO_PERSON" as const, subjectId: personId, channel: "WHATSAPP" as const, purpose: "SERVICE" as const });
    const [consents, outs, sup] = await Promise.all([
      db.msgConsent.findMany({ where: key, orderBy: { givenAt: "desc" }, select: { id: true, givenAt: true, withdrawnAt: true, wordingId: true, sourceRef: true, recordedBy: true } }),
      db.msgConsentWithdrawal.findMany({ where: key, orderBy: { withdrawnAt: "desc" }, select: { via: true, withdrawnAt: true } }),
      number ? db.msgSuppression.findFirst({ where: firmScope(firmId, { channel: "WHATSAPP" as const, address: number }), select: { reason: true, createdAt: true } }) : null,
    ]);
    // The gate a send asks (without a number there is no address to ask about: no opt-in can be live for sending).
    const gate = number ? await this.d.consent.allows(db as Tx, { firmId, subject, channel: "WHATSAPP", address: number, class: "SERVICE" }) : null;
    const live = gate?.allowed && gate.reason === "CONSENT" ? consents.find((c) => c.id === gate.consentId) ?? null : null;
    const lastOut = outs[0] ?? null;
    // Opted in, as the gate reads it apart from the number: the port's own rule (decide), never a copy (review nit 1).
    const apart = decide({ class: "SERVICE", channel: "WHATSAPP" }, null, consents, outs.map((o) => o.withdrawnAt));
    const given = apart.allowed && apart.reason === "CONSENT" ? consents.find((c) => c.id === apart.consentId) ?? null : null;
    const shown = live ?? (sup ? null : given);
    const versions = new Map<string, number>();
    if (shown?.wordingId) { const w = await db.msgConsentWording.findFirst({ where: firmScope(firmId, { id: shown.wordingId }), select: { version: true } }); if (w) versions.set(shown.wordingId, w.version); }
    const who = await this.names(firmId, shown ? [shown.recordedBy] : []);
    const stopped = !given && lastOut ? { at: lastOut.withdrawnAt.toISOString(), via: lastOut.via === "STOP" ? "STOP" as const : lastOut.via === "STAFF" ? "STAFF" as const : "OTHER" as const } : null;

    let off: ContactView["offReason"] = null;
    const say = async (code: OffCode, at: Date | null, words: (d: string) => string) => { off = { code, at: at?.toISOString() ?? null, words: words(at ? await this.day(firmId, at) : "") }; };
    if (!account) await say("NOT_CONNECTED", null, () => "Your firm has not connected WhatsApp.");
    else if (account.status !== "CONNECTED") await say("NEEDS_RECONNECTING", null, () => "WhatsApp needs reconnecting: Meta refused the firm's access.");
    else if (!number) await say("NO_NUMBER", null, () => "There is no WhatsApp number for this person.");
    else if (sup) await say("NUMBER_STOPPED", sup.createdAt, (d) => (sup.reason === "STOP" ? `This number replied STOP on ${d}. WhatsApp cannot be restarted here.` : `This number gets no messages from your firm since ${d}.`));
    else if (!wordings) await say("NO_WORDING", null, () => "Your firm has no opt-in wording yet.");
    else if (!live) {
      // a withdrawal is the last word here (BR-8); with none, the person never opted in
      if (!lastOut && !consents.length) await say("NO_OPT_IN", null, () => "No opt-in yet.");
      else if (!lastOut) await say("OPTED_OUT", null, () => "The person's opt-in was withdrawn.");
      else if (lastOut.via === "STAFF") await say("STOPPED_BY_STAFF", lastOut.withdrawnAt, (d) => `Stopped by staff on ${d}.`);
      else if (lastOut.via === "STOP") await say("OPTED_OUT_EARLIER_NUMBER", lastOut.withdrawnAt, (d) => `Opted out by replying STOP on ${d} from an earlier number.`);
      else await say("OPTED_OUT", lastOut.withdrawnAt, (d) => `Opted out on ${d}.`);
    }
    const mayEdit = ctx.keys.includes(RECORD_KEY), optedIn = !!given && !sup;
    return {
      numberDisplay: display(number),
      optIn: shown ? { at: shown.givenAt.toISOString(), version: (shown.wordingId && versions.get(shown.wordingId)) || null, how: howOf(shown.sourceRef), howWords: howOf(shown.sourceRef) ? HOW_WORDS[howOf(shown.sourceRef)!] : null, by: who(shown.recordedBy) } : null,
      stopped, offReason: off,
      wording: wordings ? { id: wordings.id, version: wordings.version, text: wordings.text } : null,
      canRecord: mayEdit && !!number && !sup && !!wordings && !optedIn,
      canStop: mayEdit && optedIn,
    };
  }

  /** Staff record the person's opt-in to the current English wording (concept BR-7): the wording the dialog showed must
   *  still be the current one, the person must have a number and it must not be stopped. Recorded once: an opt-in
   *  already live is answered as it is (a double click writes nothing). */
  async optIn(ctx: StaffContext, personId: string, b: { wordingId: string; how: How }): Promise<ContactView> {
    const p = await seenPerson(this.db, ctx, personId), firmId = ctx.firmId.toLowerCase();
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`fo_whatsapp_contact:${firmId}:${p.id}`}))`;
      const now = await this.contactOf(ctx, p.id, tx);
      if (now.canStop) return now;
      if (!now.numberDisplay) problem(409, "No number", "There is no WhatsApp number for this person. Edit their phone first. Nothing was recorded.", { code: "NO_NUMBER" });
      if (now.offReason?.code === "NUMBER_STOPPED") problem(409, "Number stopped", `${now.offReason.words} Nothing was recorded.`, { code: "NUMBER_STOPPED" });
      if (!now.wording) problem(409, "No wording", "Your firm has no opt-in wording yet. Nothing was recorded.", { code: "NO_WORDING" });
      if (now.wording!.id !== b.wordingId.toLowerCase()) problem(409, "Wording changed", `Version ${now.wording!.version} of the wording was published meanwhile. Show the person the new wording first. Nothing was recorded.`, { code: "WORDING_CHANGED" });
      await this.d.consent.record(tx, { firmId, subject: { kind: "FO_PERSON", id: p.id }, channel: "WHATSAPP", purpose: "SERVICE", wordingId: now.wording!.id,
        source: "STAFF_RECORDED", sourceRef: `how:${b.how}`, locale: WORDING_LOCALE, recordedKind: "USER", recordedBy: staffActor(ctx) });
      return this.contactOf(ctx, p.id, tx);
    });
  }

  /** "Stop WhatsApp…" (concept BR-8): a withdrawal by staff, written whether or not an opt-in is live (AG-10-24: a
   *  withdrawal is always written). A later staff opt-in is allowed. Break m3: already stopped by staff with nothing
   *  given since (a double click), it is answered as it is and writes nothing more. */
  async optOut(ctx: StaffContext, personId: string): Promise<ContactView> {
    const p = await seenPerson(this.db, ctx, personId), firmId = ctx.firmId.toLowerCase();
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`fo_whatsapp_contact:${firmId}:${p.id}`}))`;
      const now = await this.contactOf(ctx, p.id, tx);
      if (!now.canStop && now.stopped?.via === "STAFF") return now;
      await this.d.consent.withdraw(tx, { firmId, subject: { kind: "FO_PERSON", id: p.id }, channel: "WHATSAPP", purpose: "SERVICE", via: "STAFF", by: staffActor(ctx) });
      return this.contactOf(ctx, p.id, tx);
    });
  }
}
