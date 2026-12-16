// FO-11 parts (b) and (c) (P-574 (4); AG-16-18; Lead 47, 7 Dec answers 1-3): the firm's own WhatsApp Business account,
// over WhatsAppPort (Meta's adapter or the fake) and SecretBoxPort.
//   * Connect: Embedded Signup's code is exchanged once; the number is read with the firm's token and must belong to the
//     account the sign-up named; the number is registered with a fresh random two-step PIN, asking Canada local storage
//     (R1.1); our app is subscribed to the account; the token and PIN are sealed together for (firm, "whatsapp") and
//     stored only sealed; the templates are synced. Meta is called OUTSIDE the transaction; the row is written in one
//     transaction under the firm's lock, so two connects at once leave one account. A reconnect replaces the row's
//     account and credential (its templates are dropped with it and synced again).
//   * Templates: every template of the account replaces the stored set (one transaction); only APPROVED ones will be
//     sent (PR 3). A refused token marks the account FAILED (the screen asks the Owner to reconnect).
//   * Disconnect: the row and its templates are deleted (the account stays the firm's at Meta).
//   * Never answered, logged or audited: the token, the PIN, the sign-up code. Every change writes one audit line of ids
//     and facts.
// Where Meta does not offer Canada storage for the number, the view says so plainly (connect screen words, privacy
// notice line; Lead 47 answer 2). Wording Sample, Unconfirmed: no counsel.
import { createHmac, randomBytes } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { ClockPort } from "../../../../ports/clock.ts";
import type { SecretBoxPort, SecretOwner } from "../../../../ports/secret-box.ts";
import { staffActor } from "../../../../ports/staff.ts";
import {
  credentialFromPlain, credentialToPlain, WhatsAppRefused,
  type DataRegion, type WhatsAppPort, type WhatsAppTemplate,
} from "../../../../ports/whatsapp.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import type { StaffContext } from "../../platform/identity/keys.ts";

type Tx = Prisma.TransactionClient;
export const ownerOf = (firmId: string): SecretOwner => ({ firmId, purpose: "whatsapp" });

/** Sample wording, Unconfirmed: no counsel (P-574 (4): Meta processes in the US; R1.1: Canada storage where offered). */
export const STORAGE_WORDS: Record<"CA" | "US", string> = {
  CA: "Meta keeps this number's WhatsApp messages in Canada (Meta's local storage). Meta may still process them in other countries while sending.",
  US: "Meta does not offer Canada storage for this number, so Meta keeps its WhatsApp messages in the United States.",
};
export const PRIVACY_LINES: Record<"CA" | "US", string> = {
  CA: "If you choose WhatsApp, your number and our messages to you pass through WhatsApp (Meta). Meta stores them in Canada and may process them in the United States while sending.",
  US: "If you choose WhatsApp, your number and our messages to you pass through WhatsApp (Meta), which stores and processes them in the United States.",
};
const where = (r: DataRegion) => (r === "CA" ? "CA" : "US");

export type WhatsAppDeps = {
  db: PrismaClient;
  port: WhatsAppPort;
  box: SecretBoxPort;
  clock: ClockPort;
  audit: AuditPort<Tx>;
  /** Review I2: the number's two-step PIN, the SAME for a firm and number every time (a retry after a later step
   *  failed, two connects at once, a connect after disconnect all register with the PIN Meta already holds), as long
   *  as the key ring's current key is the same: after a key rotation, a connect after a disconnect derives another PIN
   *  and Meta answers PIN_MISMATCH (named in the PR; a stable PIN key is X-row work). The feature derives it from the
   *  key ring (`pinDeriver`); a credential stored for the same number wins (a reconnect without a disconnect). */
  pinFor?: (firmId: string, phoneNumberId: string) => string;
};

/** What the connect panel shows: never the token, the PIN or a code. */
export type WhatsAppView = {
  connected: boolean;
  status: "CONNECTED" | "FAILED" | null;
  displayPhone: string | null;
  verifiedName: string | null;
  wabaId: string | null;
  phoneNumberId: string | null;
  /** "CA" or null (the United States). */
  dataRegion: DataRegion;
  storageWords: string | null;
  privacyLine: string | null;
  /** The sealed credential's key version (AG-16-18: status and a hint only). */
  keyVersion: number | null;
  connectedAt: string | null;
  templatesSyncedAt: string | null;
  templates: { approved: number; total: number };
};

export class WhatsAppConnectRefused extends Error {
  constructor(readonly code: "CODE_INVALID" | "NUMBER_NOT_IN_ACCOUNT" | "PIN_MISMATCH" | "NUMBER_IN_USE" | "META_UNAVAILABLE" | "TOKEN_REVOKED" | "NOT_CONNECTED", message: string) { super(message); this.name = "WhatsAppConnectRefused"; }
}
const fromMeta = (e: unknown): never => {
  if (!(e instanceof WhatsAppRefused)) throw e;
  if (e.code === "CODE_INVALID") throw new WhatsAppConnectRefused("CODE_INVALID", "Meta did not accept the sign-up (it may have expired). Start Connect WhatsApp again. Nothing was saved.");
  if (e.code === "NOT_FOUND") throw new WhatsAppConnectRefused("NUMBER_NOT_IN_ACCOUNT", "The number chosen is not in the WhatsApp Business account chosen. Start Connect WhatsApp again. Nothing was saved.");
  if (e.code === "PIN_MISMATCH") throw new WhatsAppConnectRefused("PIN_MISMATCH", "This number already has a two-step verification PIN set in WhatsApp Manager. Turn two-step verification off for the number there, then connect WhatsApp again. Nothing was saved.");
  if (e.code === "TOKEN_REVOKED") throw new WhatsAppConnectRefused("TOKEN_REVOKED", "Meta refused the firm's WhatsApp access (it was removed or expired). Connect WhatsApp again.");
  throw new WhatsAppConnectRefused("META_UNAVAILABLE", "Meta could not be reached just now. Try again in a few minutes. Nothing was saved.");
};

/** Six digits from a keyed hash of (firm, number): stable for a key, never the same across firms. */
export const pinDeriver = (key: Buffer) => (firmId: string, phoneNumberId: string) =>
  String(createHmac("sha256", key).update(`expatready whatsapp pin v1|${firmId.toLowerCase()}|${phoneNumberId}`).digest().readUInt32BE(0) % 1_000_000).padStart(6, "0");

const inUse = () => new WhatsAppConnectRefused("NUMBER_IN_USE", "This WhatsApp number is already connected to another firm on Expat Ready. Nothing was saved.");

export class WhatsAppAccounts {
  constructor(readonly d: WhatsAppDeps) {}
  private readonly localKey = randomBytes(32);
  private derivedPin(firmId: string, phoneNumberId: string) { return this.d.pinFor ? this.d.pinFor(firmId, phoneNumberId) : pinDeriver(this.localKey)(firmId, phoneNumberId); }
  /** The PIN for this number: the one sealed for it already (a reconnect), else the derived one. */
  private async pinFor(firmId: string, phoneNumberId: string): Promise<string> {
    const row = await this.d.db.foWhatsAppAccount.findFirst({ where: firmScope(firmId, { phoneNumberId }), select: { credential: true } });
    if (row) { try { return credentialFromPlain(this.d.box.open(ownerOf(firmId), row.credential)).pin; } catch { /* unreadable: the derived one */ } }
    return this.derivedPin(firmId, phoneNumberId);
  }
  private lock(tx: Tx, firmId: string) { return tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`fo_whatsapp_account:${firmId}`}))`; }

  async view(firmId: string): Promise<WhatsAppView> {
    const row = await this.d.db.foWhatsAppAccount.findFirst({ where: firmScope(firmId), include: { templates: { select: { status: true } } } });
    if (!row) return { connected: false, status: null, displayPhone: null, verifiedName: null, wabaId: null, phoneNumberId: null, dataRegion: null, storageWords: null, privacyLine: null, keyVersion: null, connectedAt: null, templatesSyncedAt: null, templates: { approved: 0, total: 0 } };
    const region = (row.dataRegion === "CA" ? "CA" : null) as DataRegion;
    return {
      connected: true, status: row.status, displayPhone: row.displayPhone, verifiedName: row.verifiedName, wabaId: row.wabaId, phoneNumberId: row.phoneNumberId,
      dataRegion: region, storageWords: STORAGE_WORDS[where(region)], privacyLine: PRIVACY_LINES[where(region)],
      keyVersion: this.d.box.versionOf(row.credential), connectedAt: row.connectedAt.toISOString(), templatesSyncedAt: row.templatesSyncedAt?.toISOString() ?? null,
      templates: { approved: row.templates.filter((t) => t.status === "APPROVED").length, total: row.templates.length },
    };
  }

  /** POST connect: the caller checked the key and the step-up. */
  /** `code` (Embedded Signup) or `accessToken` (Lead 48, 7 Dec: the live check's temporary token from Meta's app
   *  dashboard, typed by the founder into the panel; sealed at once, never answered). Either way the same checks follow. */
  async connect(actor: StaffContext, input: { wabaId: string; phoneNumberId: string } & ({ code: string } | { accessToken: string })): Promise<WhatsAppView> {
    const firmId = actor.firmId.toLowerCase();
    // Review round 2, Important 1: another firm's number is refused before anything is written at Meta.
    if ((await this.d.db.$queryRaw<{ taken: boolean }[]>`select fo_whatsapp_number_taken(${input.phoneNumberId}, ${firmId}::uuid) as taken`)[0]?.taken) throw inUse();
    const pin = await this.pinFor(firmId, input.phoneNumberId);
    let token: string, number, region: DataRegion, templates: WhatsAppTemplate[];
    try {
      if ("code" in input) ({ accessToken: token } = await this.d.port.exchangeCode(input.code));
      else ({ accessToken: token } = input);
      number = await this.d.port.readNumber(token, input.wabaId, input.phoneNumberId);
      ({ dataRegion: region } = await this.d.port.register(token, number.phoneNumberId, pin, "CA"));
      await this.d.port.subscribe(token, number.wabaId);
      templates = await this.d.port.templates(token, number.wabaId);
    } catch (e) { return fromMeta(e); }
    const credential = this.d.box.seal(ownerOf(firmId), credentialToPlain({ accessToken: token, pin }));
    const now = this.d.clock.now();
    try { await this.d.db.$transaction(async (tx) => {
      await this.lock(tx, firmId);
      const before = await tx.foWhatsAppAccount.findFirst({ where: firmScope(firmId) });
      if (before) await tx.foWhatsAppAccount.deleteMany({ where: firmScope(firmId, { id: before.id }) });
      const row = await tx.foWhatsAppAccount.create({ data: {
        firmId, wabaId: number.wabaId, phoneNumberId: number.phoneNumberId, displayPhone: number.displayPhoneNumber, verifiedName: number.verifiedName,
        credential, dataRegion: region, status: "CONNECTED", connectedBy: actor.staffId, connectedAt: now, templatesSyncedAt: now,
      } });
      await this.writeTemplates(tx, firmId, row.id, templates, now);
      await this.d.audit.record(tx, {
        firmId, actor: staffActor(actor), action: before ? "whatsapp.reconnected" : "whatsapp.connected", entity: "fo_whatsapp_account", entityKey: row.id,
        summary: `The firm's WhatsApp Business number was ${before ? "connected again" : "connected"}; Meta keeps its messages in ${region === "CA" ? "Canada" : "the United States (Canada storage not offered for this number)"}.`,
        detail: { via: "code" in input ? "embedded_signup" : "pasted", dataRegion: region ?? "US", templates: templates.length, approved: templates.filter((t) => t.status === "APPROVED").length },
        before: before ? { wabaId: before.wabaId, phoneNumberId: before.phoneNumberId, displayPhone: before.displayPhone, dataRegion: before.dataRegion, status: before.status } : null,
        after: { wabaId: row.wabaId, phoneNumberId: row.phoneNumberId, displayPhone: row.displayPhone, dataRegion: row.dataRegion, status: row.status },
      });
    }, { timeout: 30_000 }); } catch (e) {
      // One number, one firm (review question 2: inbound routing must never be ambiguous); the backstop for two firms
      // connecting the same number at the same moment, past the check above.
      if ((e as { code?: string }).code === "P2002" && /phone_number_id/.test(JSON.stringify((e as { meta?: unknown }).meta ?? ""))) throw inUse();
      throw e;
    }
    return this.view(firmId);
  }

  private async writeTemplates(tx: Tx, firmId: string, accountId: string, templates: WhatsAppTemplate[], now: Date) {
    await tx.foWhatsAppTemplate.deleteMany({ where: firmScope(firmId, { accountId }) });
    const seen = new Set<string>(), rows = templates.filter((t) => { const k = `${t.name}|${t.language}`; if (seen.has(k)) return false; seen.add(k); return true; });
    if (rows.length) await tx.foWhatsAppTemplate.createMany({ data: rows.map((t) => ({ firmId, accountId, name: t.name, language: t.language, status: t.status, category: t.category, bodyParams: t.bodyParams, namedParams: t.namedParams, body: t.body, syncedAt: now })) });
  }

  /** POST templates/sync (a person) or the sync job (system): the account's templates replace the stored set. */
  async syncTemplates(firmId: string, actor: string): Promise<WhatsAppView> {
    firmId = firmId.toLowerCase();
    const row = await this.d.db.foWhatsAppAccount.findFirst({ where: firmScope(firmId) });
    if (!row) throw new WhatsAppConnectRefused("NOT_CONNECTED", "WhatsApp is not connected for this firm.");
    let accessToken: string;
    try { ({ accessToken } = credentialFromPlain(this.d.box.open(ownerOf(firmId), row.credential))); }
    catch {   // review nit 3; round 2: marked FAILED as a revoked token is, so the panel never says CONNECTED
      if (row.status !== "FAILED") await this.markFailed(firmId, row.id, actor);
      throw new WhatsAppConnectRefused("TOKEN_REVOKED", "The firm's stored WhatsApp access can no longer be read. Connect WhatsApp again.");
    }
    let templates: WhatsAppTemplate[];
    try { templates = await this.d.port.templates(accessToken, row.wabaId); }
    catch (e) {
      if (e instanceof WhatsAppRefused && e.code === "TOKEN_REVOKED" && row.status !== "FAILED") await this.markFailed(firmId, row.id, actor);
      return fromMeta(e);
    }
    const now = this.d.clock.now();
    await this.d.db.$transaction(async (tx) => {
      await this.lock(tx, firmId);
      const live = await tx.foWhatsAppAccount.findFirst({ where: firmScope(firmId, { id: row.id, credential: row.credential }) });
      if (!live) return;   // reconnected or disconnected meanwhile: that change wins
      await this.writeTemplates(tx, firmId, row.id, templates, now);
      await tx.foWhatsAppAccount.updateMany({ where: firmScope(firmId, { id: row.id }), data: { templatesSyncedAt: now, status: "CONNECTED" } });
      await this.d.audit.record(tx, { firmId, actor, action: "whatsapp.templates_synced", entity: "fo_whatsapp_account", entityKey: row.id,
        summary: `The firm's WhatsApp templates were read from Meta: ${templates.length} in all, ${templates.filter((t) => t.status === "APPROVED").length} approved.`,
        detail: { templates: templates.length, approved: templates.filter((t) => t.status === "APPROVED").length },
        before: { templatesSyncedAt: row.templatesSyncedAt?.toISOString() ?? null, status: row.status }, after: { templatesSyncedAt: now.toISOString(), status: "CONNECTED" } });
    });
    return this.view(firmId);
  }

  private async markFailed(firmId: string, id: string, actor: string) {
    await this.d.db.$transaction(async (tx) => {
      await this.lock(tx, firmId);
      const n = await tx.foWhatsAppAccount.updateMany({ where: firmScope(firmId, { id, status: "CONNECTED" as const }), data: { status: "FAILED" } });
      if (n.count) await this.d.audit.record(tx, { firmId, actor, action: "whatsapp.failed", entity: "fo_whatsapp_account", entityKey: id,
        summary: "Meta refused the firm's WhatsApp access; the Owner needs to connect WhatsApp again.", detail: {}, before: { status: "CONNECTED" }, after: { status: "FAILED" } });
    });
  }

  /** The stored templates, approved first (for the screen; PR 3 sends only APPROVED ones). */
  async templates(firmId: string) {
    return this.d.db.foWhatsAppTemplate.findMany({ where: firmScope(firmId.toLowerCase()), orderBy: [{ status: "asc" }, { name: "asc" }, { language: "asc" }],
      select: { name: true, language: true, status: true, category: true, bodyParams: true, namedParams: true, body: true, syncedAt: true } });
  }

  /** DELETE: the account and its templates are deleted; the account stays the firm's at Meta. */
  async disconnect(actor: StaffContext): Promise<WhatsAppView> {
    const firmId = actor.firmId.toLowerCase();
    await this.d.db.$transaction(async (tx) => {
      await this.lock(tx, firmId);
      const row = await tx.foWhatsAppAccount.findFirst({ where: firmScope(firmId) });
      if (!row) throw new WhatsAppConnectRefused("NOT_CONNECTED", "WhatsApp is not connected for this firm.");
      await tx.foWhatsAppAccount.deleteMany({ where: firmScope(firmId, { id: row.id }) });
      await this.d.audit.record(tx, { firmId, actor: staffActor(actor), action: "whatsapp.disconnected", entity: "fo_whatsapp_account", entityKey: row.id,
        summary: "The firm's WhatsApp Business number was disconnected; messages go by email only until it is connected again.", detail: {},
        before: { wabaId: row.wabaId, phoneNumberId: row.phoneNumberId, displayPhone: row.displayPhone, dataRegion: row.dataRegion, status: row.status }, after: null });
    });
    return this.view(firmId);
  }
}
