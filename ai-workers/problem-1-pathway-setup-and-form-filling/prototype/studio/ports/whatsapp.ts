// FO-11 part (b) and (c) (P-574 (4); AG-16-18; STANDARDS §1 gate note design/tech-gate-whatsapp-2026-12-07.md): the
// WhatsAppPort, the one door to Meta's WhatsApp Cloud API for a firm's OWN WhatsApp Business account. zod and types only
// (case-side contract v0.1 §1 rule 3): no Prisma, Nest or app import. The real adapter is
// api/src/front-office/whatsapp/meta.adapter.ts (plain HTTPS to Meta's Graph API, recorded answers in CI, never the
// network); `fakeWhatsApp` below is the fake (local copy, other rows' tests). Both run ports/contracts/whats-app-port.contract.ts.
//
// What every adapter promises:
//  * connect: Embedded Signup's one-time code is exchanged for the firm's business token once (a code used twice is
//    refused CODE_INVALID); the phone number is read with that token and must belong to the account named (else
//    NOT_FOUND); the number is registered with Canada local storage when asked and Meta offers it; when Meta does not
//    offer it, `register` answers `{ dataRegion: null }` and the number is registered without it (never silently);
//  * the token is the caller's to seal (SecretBoxPort): no adapter keeps, logs or answers it, nor puts it in a URL;
//  * templates: every template of the account, with its status as Meta gives it (only APPROVED ones may be sent, PR 3);
//  * a refused token is TOKEN_REVOKED, a rate limit RATE_LIMITED, no answer in time TIMEOUT, an answer not in Meta's
//    shape BAD_ANSWER, anything else Meta refuses REFUSED; an error's message never repeats a token, code or PIN.
import { z } from "zod";

export type WhatsAppRefusal = "CODE_INVALID" | "PIN_MISMATCH" | "TOKEN_REVOKED" | "NOT_FOUND" | "RATE_LIMITED" | "TIMEOUT" | "BAD_ANSWER" | "REFUSED";
export class WhatsAppRefused extends Error {
  constructor(readonly code: WhatsAppRefusal, message: string) { super(message); this.name = "WhatsAppRefused"; }
}

/** Meta's ids (a WhatsApp Business account, a phone number): digits only, as the Graph API gives them. */
export const MetaId = z.string().regex(/^[0-9]{5,32}$/, "a Meta id (digits)");
/** Embedded Signup's one-time code, as the browser's login callback hands it over (never stored, never logged). */
export const SignupCode = z.string().regex(/^[A-Za-z0-9_.\-#=]{8,2048}$/, "an Embedded Signup code");
/** Where Meta keeps a number's messages at rest: "CA" (Canada local storage) or null (Meta's default, the United States). */
export const DataRegion = z.enum(["CA"]).nullable();
export type DataRegion = z.infer<typeof DataRegion>;

/** The firm's business token and the two-step PIN its number was registered with: one value, sealed by the caller. */
export const WhatsAppCredential = z.strictObject({
  accessToken: z.string().regex(/^[A-Za-z0-9_\-.|]{16,4000}$/, "a business token"),
  pin: z.string().regex(/^[0-9]{6}$/, "a six-digit PIN"),
});
export type WhatsAppCredential = z.infer<typeof WhatsAppCredential>;
export const credentialToPlain = (c: WhatsAppCredential): string => JSON.stringify(WhatsAppCredential.parse(c));
export function credentialFromPlain(plain: string): WhatsAppCredential {
  try { return WhatsAppCredential.parse(JSON.parse(plain)); }
  catch { throw new WhatsAppRefused("BAD_ANSWER", "The stored WhatsApp credential could not be read."); }
}

/** One line of text Meta shows for a number or a business (printable, one line). */
const controlFree = (s: string) => [...s].every((ch) => { const c = ch.codePointAt(0)!; return c > 0x1f && (c < 0x7f || c > 0x9f); });
const Line = z.string().min(1).max(200).refine(controlFree, "one line of text");

export const WhatsAppNumber = z.strictObject({
  phoneNumberId: MetaId,
  wabaId: MetaId,
  /** As Meta shows it, e.g. "+1 416-555-0199"; for screens only. */
  displayPhoneNumber: Line,
  /** The business name Meta verified for the number; null while Meta has none. */
  verifiedName: Line.nullable(),
});
export type WhatsAppNumber = z.infer<typeof WhatsAppNumber>;

export const TemplateStatus = z.enum(["APPROVED", "PENDING", "REJECTED", "PAUSED", "DISABLED", "IN_APPEAL", "OTHER"]);
export const TemplateCategory = z.enum(["MARKETING", "UTILITY", "AUTHENTICATION", "OTHER"]);
export const WhatsAppTemplate = z.strictObject({
  /** Meta's template name: lower-case letters, digits and underscores. */
  name: z.string().regex(/^[a-z0-9_]{1,512}$/),
  /** Its language code, e.g. "en", "en_US", "fr_CA". */
  language: z.string().regex(/^[a-z]{2,3}(_[A-Za-z]{2,4})?$/),
  status: TemplateStatus,
  category: TemplateCategory,
  /** How many distinct parameters its body takes (0 when none): {{1}}, {{2}}, … or named ones such as {{first_name}}. */
  bodyParams: z.number().int().min(0).max(100),
  /** The named parameters in order of first use ({{first_name}}, Meta's NAMED format); empty for numbered ones. */
  namedParams: z.array(z.string().regex(/^[a-z_][a-z0-9_]{0,59}$/)).max(100),
  /** Its body text with the {{n}} places, as approved (for the screen's preview); null when it has no body. */
  body: z.string().max(4096).nullable(),
});
export type WhatsAppTemplate = z.infer<typeof WhatsAppTemplate>;

export interface WhatsAppPort {
  /** Embedded Signup's code → the firm's business token (CODE_INVALID when used, expired or not ours). */
  exchangeCode(code: string): Promise<{ accessToken: string }>;
  /** The number, read with the firm's token; NOT_FOUND unless it belongs to `wabaId`. */
  readNumber(accessToken: string, wabaId: string, phoneNumberId: string): Promise<WhatsAppNumber>;
  /** Registers the number for the Cloud API with its two-step PIN, asking Canada local storage when `region` is "CA";
   *  answers the region Meta took (null: Meta does not offer it for this number, registered without it). A number
   *  that already has another two-step PIN is PIN_MISMATCH. */
  register(accessToken: string, phoneNumberId: string, pin: string, region: DataRegion): Promise<{ dataRegion: DataRegion }>;
  /** Subscribes our app to the account's webhooks (part (d) reads them). */
  subscribe(accessToken: string, wabaId: string): Promise<void>;
  /** Every template of the account (all pages). */
  templates(accessToken: string, wabaId: string): Promise<WhatsAppTemplate[]>;
}

// ------------------------------------------------------------------------------------------------------------- the fake
export type FakeWhatsAppCall = { call: "exchangeCode" | "readNumber" | "register" | "subscribe" | "templates"; wabaId?: string; phoneNumberId?: string; region?: DataRegion };
export type WhatsAppFake = WhatsAppPort & {
  /** What the fake holds: one Sample account with one number, and its templates. */
  readonly account: { wabaId: string; phoneNumberId: string };
  /** A code the browser would hand over after Embedded Signup (one use). */
  issueCode(): string;
  setTemplates(t: WhatsAppTemplate[]): void;
  /** Canada local storage offered (default) or not for the number. */
  offerCanada(on: boolean): void;
  /** The two-step PIN the number already holds (an Owner's own, set in WhatsApp Manager), or null. */
  holdPin(pin: string | null): void;
  revoke(): void;
  stall(): void;
  restore(): void;
  readonly calls: FakeWhatsAppCall[];
};

/** The fake: tokens `fake-wa-<n>` (each code gives one), the account and number below, three Sample templates. */
export function fakeWhatsApp(): WhatsAppFake {
  const account = { wabaId: "100000000000001", phoneNumberId: "200000000000001" };
  const issued = new Set<string>(), tokens = new Set<string>(), calls: FakeWhatsAppCall[] = [];
  let heldPin: string | null = null;   // the two-step PIN the number holds once registered
  let n = 0, canada = true, mode: "ok" | "revoked" | "stalled" = "ok";
  let templates: WhatsAppTemplate[] = [
    { name: "consultation_reminder", language: "en", status: "APPROVED", category: "UTILITY", bodyParams: 2, namedParams: [], body: "Reminder (Sample): your consultation is on {{1}} at {{2}}." },
    { name: "payment_reminder", language: "en", status: "PENDING", category: "UTILITY", bodyParams: 1, namedParams: [], body: "Reminder (Sample): invoice {{1}} is due." },
    { name: "news_update", language: "en", status: "REJECTED", category: "MARKETING", bodyParams: 0, namedParams: [], body: "News (Sample)." },
  ];
  const gate = (token?: string) => {
    if (mode === "stalled") throw new WhatsAppRefused("TIMEOUT", "Meta did not answer in time.");
    if (mode === "revoked" || (token !== undefined && !tokens.has(token))) throw new WhatsAppRefused("TOKEN_REVOKED", "Meta refused the firm's token.");
  };
  const own = (wabaId: string, phoneNumberId?: string) => {
    if (wabaId !== account.wabaId || (phoneNumberId !== undefined && phoneNumberId !== account.phoneNumberId)) throw new WhatsAppRefused("NOT_FOUND", "Meta does not know this number for this account.");
  };
  return {
    account, calls,
    issueCode() { const c = `fake-code-${++n}-${Math.random().toString(36).slice(2, 10)}`; issued.add(c); return c; },
    setTemplates(t) { templates = t.map((x) => WhatsAppTemplate.parse(x)); },
    offerCanada(on) { canada = on; },
    holdPin(pin) { heldPin = pin; },
    revoke() { mode = "revoked"; }, stall() { mode = "stalled"; }, restore() { mode = "ok"; },
    async exchangeCode(code) {
      calls.push({ call: "exchangeCode" }); gate();
      if (!issued.delete(code)) throw new WhatsAppRefused("CODE_INVALID", "Meta refused the sign-up code (used, expired or not ours).");
      const t = `fake-wa-${++n}-${"x".repeat(16)}`; tokens.add(t); return { accessToken: t };
    },
    async readNumber(token, wabaId, phoneNumberId) {
      calls.push({ call: "readNumber", wabaId, phoneNumberId }); gate(token); own(wabaId, phoneNumberId);
      return { phoneNumberId, wabaId, displayPhoneNumber: "+1 416-555-0199", verifiedName: "Sample Immigration Firm" };
    },
    async register(token, phoneNumberId, pin, region) {
      calls.push({ call: "register", phoneNumberId, region }); gate(token); own(account.wabaId, phoneNumberId);
      if (!/^[0-9]{6}$/.test(pin)) throw new WhatsAppRefused("REFUSED", "Meta refused the PIN.");
      if (heldPin !== null && heldPin !== pin) throw new WhatsAppRefused("PIN_MISMATCH", "The number already has another two-step PIN.");
      heldPin = pin;
      return { dataRegion: region === "CA" && canada ? "CA" : null };
    },
    async subscribe(token, wabaId) { calls.push({ call: "subscribe", wabaId }); gate(token); own(wabaId); },
    async templates(token, wabaId) { calls.push({ call: "templates", wabaId }); gate(token); own(wabaId); return templates.map((t) => ({ ...t })); },
  };
}
