// FO-6 part 4b (BACKLOG row FO-6; note product/screens/FO-6-4/note.md rules 2-10, 13; plan plan-4b.md; P-564; AG-5-21,
// AG-5-20, AG-5-25; Lead 24's and Lead 25's answers on #3433): the client's public signing door, behind
// /api/public/sign/:token (./door.controller.ts). No sign-in: the emailed link's token is the key.
//   * The token is firm-first (`<firm id hex>.<43 base64url>`, part 3's and FO-3c's shape): the firm is read from it and
//     everything runs as that firm (`withFirm`), so the door needs no bypass. Only a CLIENT signer's token opens it; an
//     unknown, malformed or other firm's token, or the firm signer's own, is the one 404 "This link does not work.".
//   * An ended request answers its state in words and the firm's name, never personal data, and every write refuses. A
//     request still SENT past its expiry already reads expired (the day-14 job is part 5); a signer who signed reads signed.
//   * The email code (P-564, the firm's setting read now): `code` emails one (4a's door-code.ts); `verify` checks it and
//     starts a session bound to this browser: a new random token in an http-only cookie on the door's own path, Sample 30
//     minutes, only its sha256 on the signer, replacing any earlier session. `consent` and `session` need that session.
//     With the code off, `consent` itself starts the session (a bearer link until signed: Lead 24, answer 2).
//   * `consent` records the consent text's version once; `session` needs it, answers the adapter's embedded link and
//     records the first view (SENT → VIEWED).
//   * Every write takes the request's row lock and writes one audit line (actor system:signing-door), never a code or token.
//   * FO-6j (R1.61, j_61 W4-W8): once the client signed, the same link answers the client's invoice to pay (TO_PAY: its
//     number and amount due) and `pay` gives FO-7c part 2a's pay link for it; once that invoice takes no more payment the
//     link answers USED (QA-816: the invoice is bound to the link on its first TO_PAY answer, so a payment by hand ends the
//     link too, never moving it to the client's next invoice); REPLACED when the firm made a newer pay link for that invoice; past its expiry a link with
//     something to pay answers EXPIRED. Only a request still CLIENT_SIGNED or SIGNED offers it: a withdrawn, updated or
//     declined one never asks for money (#4556 review I1). The money side is client money's (`PayStep`, CardPay's
//     signedStep and signedLink, wired by the feature): the door never reads money_*. The pay link's token is derived from
//     this link's token (`payTokenOf`), the same every time; client money binds the invoice to this signer once. A signed
//     link with no invoice to pay (or no PayStep, or a firm that takes no payment) stays SIGNED.
//   * IR-7 (concept product/screens/IR-7/concept.md, Lead 49 P-939): every state answer carries the token's firm's `brand`
//     (colours, tagline, image links; never an id), and a waiting retainer link its `summary` (what was sent: dates,
//     representative, fees, as held with the sent version). The representative's licence number only to a browser holding
//     a live door session (BR-6: AG-1-31), so the link alone never shows it.
// The words are Sample. Legal points (e-signature identity and consent): Unconfirmed: no counsel.
import { createHash, randomBytes } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { AuditPort } from "../../../../ports/audit.ts";
import { auditEvent } from "../../platform/audit/audit-event.ts";
import { withFirm } from "../../platform/firm-scope.ts";
import { problem } from "../../platform/identity/keys.ts";
import { askCode, checkCode, codeOf, CODE_REFUSALS, type CodeLine } from "./door-code.ts";
import { emailCodeOn } from "./email-code.ts";
import { applyDecline } from "./decline.ts";
import { signingNotifications, signingPort } from "./handlers.ts";
import { sendSigningCode } from "./link-mail.ts";
import { SigningEnded, SigningNotFound } from "./port.ts";
import { NEUTRAL_BRAND, publicBrandOf } from "../../platform/branding/images.ts";
import { RETAINER_TITLE } from "./portal.ts";   // QA-1431
import { publicBaseUrl } from "../../platform/branding/image-setting.ts";

type Tx = Prisma.TransactionClient;
export const NOT_WORK = "This link does not work.";
export const SESSION_MINUTES = 30, SESSION_COOKIE = "xr_sign";
/** The consent wording and its version (Sample: ExpatReady's default; a firm's own text is AG-5-20's later row). */
export const CONSENT_TEXT_VERSION = "sign-electronically-v1", CONSENT_TEXT = "I agree to sign this agreement electronically.";
export const TOKEN_SHAPE = /^([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})\.[A-Za-z0-9_-]{43}$/;
const ACTOR = "system:signing-door", MIN = 60_000;
const WHAT = { RETAINER: "retainer agreement", CONSULTATION: "consultation agreement", OTHER: "document" } as const;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const notWork = (): never => problem(404, "Not found", NOT_WORK, { code: "LINK_NOT_WORKING" });

/** FO-6j: client money's pay step for a signed link (CardPay.signedStep / signedLink). */
type Offline = { message: string; details: string | null; contact: string | null; reference: string } | null;
type Step = { state: "TO_PAY"; number: string; currency: "CAD" | "USD"; amountDueMinor: number; amountDue: string; card: { offered: boolean }; offline: Offline } | { state: "USED" } | { state: "REPLACED" } | null;
/** #4662 review I1: of these signers, the ones whose link has ended (answered by the door, which owns fo_signer). */
type FreeOf = (firmId: string, signerIds: string[]) => Promise<string[]>;
export type PayStep = {
  signedStep(firmId: string, personId: string, signerId: string, payToken: string, freeOf?: FreeOf): Promise<Step>;
  /** QA-816: binds the invoice `shown` to this link on its first TO_PAY answer and answers the step again. */
  bindSigned(firmId: string, personId: string, signerId: string, payToken: string, actor: string, shown: string, freeOf?: FreeOf): Promise<Step>;
  signedLink(firmId: string, personId: string, signerId: string, payToken: string, actor: string, shown: string, freeOf?: FreeOf): Promise<{ url: string; payDoor: string; number: string; currency: "CAD" | "USD"; amountDueMinor: number }>;
};
/** FO-6j: the pay link's token for a signing link: firm-first like every door token, its secret part the SHA-256 of the
 *  signing token (one way: the pay link never reveals the signing link). */
export const payTokenOf = (firmHex: string, token: string) => `${firmHex}.${createHash("sha256").update(`fo6j-pay\u0000${token}`).digest("base64url")}`;
export const USED_WORDS = "This link has been used: the agreement is signed and nothing is left to pay on its invoice.";

type Found = {
  firmId: string; viaPortal: boolean; firm: string; firmKey: string | null; payToken: string;
  signer: { id: string; requestId: string; personId: string | null; viewedAt: Date | null; consentedAt: Date | null; signedAt: Date | null; declinedAt: Date | null; codeVerifiedAt: Date | null; sessionSha256: string | null; sessionExpiresAt: Date | null };
  request: { id: string; status: string; cancelReason: string | null; sentAt: Date; expiresAt: Date; documentKind: keyof typeof WHAT; documentId: string; documentVersionId: string; documentVersion: number; providerDocumentId: string };
};
export type Ended = { state: "UPDATED" | "WITHDRAWN" | "DECLINED" | "SIGNED" | "EXPIRED"; message: string };
/** What a write answers besides its body: a session cookie to set (its plain token), or none. */
export type DoorAnswer<T> = { body: T; session?: string };

export class SigningDoor {
  constructor(private readonly db: PrismaClient, private readonly o: { audit?: AuditPort<Tx>; now?: () => Date; pay?: PayStep; publicBase?: string } = {}) {}
  private get audit() { return this.o.audit ?? auditEvent; }
  private now() { return this.o.now?.() ?? new Date(); }

  /** Parses the token, then runs `fn` as the token's firm with its client signer (else the one 404). */
  private open<T>(token: unknown, fn: (f: Found) => Promise<T>): Promise<T> {
    const m = typeof token === "string" ? TOKEN_SHAPE.exec(token) : null;
    if (!m) return notWork();
    const firmId = m.slice(1, 6).join("-");
    return withFirm(firmId, async () => {
      // CP1-PORTAL-SIGN: the emailed link's hash, or the one the client's portal issued (./portal.ts); both open the same door.
      const h = sha(token as string);
      const s = await this.db.foSigner.findFirst({ where: { firmId, role: "CLIENT", OR: [{ linkTokenSha256: h }, { portalLinkSha256: h }] }, include: { request: true } });
      if (!s) return notWork();
      const firm = await this.db.platformFirm.findFirst({ where: { id: firmId }, select: { operatingName: true, key: true } });
      const { request: r, portalLinkSha256, ...signer } = s;
      return fn({ firmId, viaPortal: portalLinkSha256 === h, firm: firm?.operatingName ?? "your firm", firmKey: firm?.key ?? null, payToken: payTokenOf(m.slice(1, 6).join(""), token as string), signer, request: { ...r, documentKind: r.documentKind as keyof typeof WHAT } });
    });
  }

  /** The request's end as this signer sees it, or null while they can still sign. */
  private ended(f: Found): Ended | null {
    const r = f.request, s = f.signer, firm = f.firm;
    if (s.signedAt || r.status === "SIGNED" || (r.status === "CANCELLED" && r.cancelReason === "SIGNED_OFFLINE")) return { state: "SIGNED", message: "This agreement has been signed." };   // j_61's refusal words (4b review M1)
    if (s.declinedAt || r.status === "DECLINED") return { state: "DECLINED", message: `This agreement was declined. Reply to ${firm}'s email if that was a mistake.` };
    if (r.status === "CANCELLED") return r.cancelReason === "UPDATED"
      ? { state: "UPDATED", message: "This agreement was updated. Please use the latest email." }
      : { state: "WITHDRAWN", message: `This agreement was withdrawn by ${firm}.` };
    if (r.status === "EXPIRED" || r.expiresAt.getTime() <= this.now().getTime()) return { state: "EXPIRED", message: `This link has expired. Ask ${firm} to send the agreement again.` };
    return null;
  }
  private refuseIfEnded(f: Found) {
    const e = this.ended(f);
    if (e) problem(409, "This link has ended", e.message, { code: `LINK_${e.state}`, state: e.state, firm: f.firm });
  }
  /** This browser holds the signer's live session. With the code on, only a session a right code started counts: one
   *  started by a consent while the code was off ends when the firm switches the code back on (4b breaker m1). */
  private liveSession(f: Found, cookies: string[], codeOn: boolean): boolean {
    const s = f.signer, now = this.now().getTime();
    if (!s.sessionSha256 || !s.sessionExpiresAt || s.sessionExpiresAt.getTime() <= now || !cookies.some((c) => sha(c) === s.sessionSha256)) return false;
    const started = s.sessionExpiresAt.getTime() - SESSION_MINUTES * MIN;
    return !codeOn || (!!s.codeVerifiedAt && s.codeVerifiedAt.getTime() === started);   // verify writes both from one moment
  }
  private line(f: Found, action: string, summary: string, after: Record<string, string | number | boolean | null>, before: Record<string, string | number | boolean | null> | null = null) {
    return (tx: Tx) => this.audit.record(tx, { firmId: f.firmId, actor: ACTOR, action, entity: "fo_signature_request", entityKey: f.request.id, summary,
      detail: { requestId: f.request.id, signerId: f.signer.id, documentKind: f.request.documentKind }, before, after });
  }
  /** The request's row lock, then the request and the signer as they are now: one that ended meanwhile is refused in words
   *  (409), never left to the database's trigger (a 500; 4b review m3). Writes queue on the request (part 1 review m10). */
  private async locked(tx: Tx, f: Found) {
    await tx.$queryRaw`select 1 from fo_signature_request where firm_id = ${f.firmId}::uuid and id = ${f.request.id}::uuid for update`;
    const r = await tx.foSignatureRequest.findFirstOrThrow({ where: { firmId: f.firmId, id: f.request.id } });
    const cur = await tx.foSigner.findFirstOrThrow({ where: { firmId: f.firmId, id: f.signer.id } });
    this.refuseIfEnded({ ...f, signer: cur, request: { ...f.request, status: r.status, cancelReason: r.cancelReason } });
    return cur;
  }
  /** A new session for this browser (replacing any earlier one); answers its plain token for the cookie. */
  private async startSession(tx: Tx, f: Found, why: string, now: Date = this.now()): Promise<string> {
    const token = randomBytes(32).toString("base64url"), expires = new Date(now.getTime() + SESSION_MINUTES * MIN);
    await tx.foSigner.update({ where: { id: f.signer.id }, data: { sessionSha256: sha(token), sessionExpiresAt: expires } });
    await this.line(f, "signing.session_started", `A signing session started for the client (${why}).`, { sessionMinutes: SESSION_MINUTES })(tx);
    return token;
  }

  /** POST …/decline, FO-5d (1) (AG-5-68, AG05-D2(6), D4(7)): the client declines with an optional reason of their own
   *  (trimmed; empty is none; the 500 limit is the route's schema). The link alone is enough, as for reading it (the row:
   *  a decline ends nothing a resend cannot replace), with the email code on or off. One decline declines all
   *  (./decline.ts); a signer who signed, or a request that ended, is refused in words (409), as every other write here.
   *  The envelope is cancelled at the provider after the commit (never throws). */
  decline(token: unknown, b: { reason?: string }) {
    return this.open(token, async (f) => {
      this.refuseIfEnded(f);
      const out = await this.db.$transaction(async (tx) => {
        const cur = await this.locked(tx, f);
        const [r] = await tx.$queryRaw<{ status: string }[]>`select status::text from fo_signature_request where firm_id = ${f.firmId}::uuid and id = ${f.request.id}::uuid`;
        return applyDecline(tx, { firmId: f.firmId, request: { ...f.request, status: r.status }, signer: { id: cur.id, role: "CLIENT" }, reason: b.reason ?? null, actor: ACTOR, audit: this.audit, now: this.now(), notifications: signingNotifications() });
      }).catch((e) => {
        // Review m6: a decline racing a staff change (a lock wait, a deadlock, a serialisation) is asked again, never a 500.
        if (/P2034|deadlock|could not serialize/i.test(String((e as Error)?.message ?? e))) problem(409, "Try again", "This agreement changed at the same time. Open the link again.", { code: "CHANGED" });
        throw e;
      });
      try { await signingPort().cancel(f.firmId, f.request.providerDocumentId); } catch (e) {
        if (!(e instanceof SigningEnded || e instanceof SigningNotFound)) console.error(`[fo-signing] cancel after a decline did not finish: ${(e as Error)?.name ?? "error"}`);
      }
      // Review m1: "has been told" only when the firm's agreement itself became Declined (a retainer: one item, AG-5-68 r4).
      const told = out.agreement === "DECLINED" && f.request.documentKind === "RETAINER";
      return { state: "DECLINED" as const, message: told ? `You declined this agreement. ${f.firm} has been told.` : "You declined this agreement.", firm: f.firm, agreement: out.agreement };
    });
  }

  /** FO-6j: what a link the client signed offers next, or null (plain SIGNED): the invoice to pay, USED once it is paid,
   *  EXPIRED when it is past the link's expiry with something still to pay. QA-816: the first TO_PAY answer binds its
   *  invoice to this link (client money's bindSigned: one write and one audit line, once); an expired link binds nothing,
   *  and a Pay binds only the invoice the page showed (`shown`; #4662 break m1). An invoice held by an ended link of the
   *  same client is free for this one (`freeOf`; #4662 review I1). */
  private async payStep(f: Found, shown?: string) {
    // Review I1: only a request the client signed and nobody ended since (a decline, a withdrawal, an update) asks for money.
    // CP1-PORTAL-SIGN: a portal link offers no pay step (the portal's payment door is CP1-PORTAL-PAY): it never binds an invoice.
    if (!this.o.pay || f.viaPortal || !f.signer.signedAt || !f.signer.personId || !(f.request.status === "CLIENT_SIGNED" || f.request.status === "SIGNED")) return null;
    let p = await this.o.pay.signedStep(f.firmId, f.signer.personId, f.signer.id, f.payToken, this.freeOf);
    if (p?.state === "TO_PAY" && f.request.expiresAt.getTime() > this.now().getTime() && (shown === undefined || p.number === shown))
      p = await this.o.pay.bindSigned(f.firmId, f.signer.personId, f.signer.id, f.payToken, ACTOR, p.number, this.freeOf);
    if (!p) return null;
    if (p.state === "USED") return { state: "USED" as const, message: USED_WORDS, firm: f.firm };
    if (p.state === "REPLACED") return { state: "REPLACED" as const, message: `This payment link was replaced by a newer one. Please use the latest email from ${f.firm}.`, firm: f.firm };
    if (f.request.expiresAt.getTime() <= this.now().getTime()) return { state: "EXPIRED" as const, message: `This link has expired. Ask ${f.firm} how to pay.`, firm: f.firm };
    return { state: "TO_PAY" as const, message: `This agreement has been signed. ${f.firm} asks you to pay invoice ${p.number}: ${p.currency} ${p.amountDue}.`, firm: f.firm,
      invoice: { number: p.number, currency: p.currency, amountDueMinor: p.amountDueMinor, amountDue: p.amountDue }, card: p.card, offline: p.offline };
  }

  /** POST …/pay, FO-6j: FO-7c part 2a's pay link for the invoice the signed link offers (the link alone is the key, as the
   *  pay link itself is). Before signing, after use, past expiry, or with nothing to pay: refused in words (409). */
  pay(token: unknown, shown: string) {
    return this.open(token, async (f) => {
      const e = this.ended(f);
      if (!e) problem(409, "Sign first", "Sign the agreement first.", { code: "NOT_SIGNED" });
      if (e!.state !== "SIGNED") this.refuseIfEnded(f);
      const step = await this.payStep(f, shown);
      if (!step) problem(409, "Nothing to pay", `${e!.message} There is nothing to pay on this link.`, { code: "NOTHING_TO_PAY", state: "SIGNED", firm: f.firm });
      // Break M4: the page names the invoice it showed; another one now (a payment landed, another link took it) is CHANGED.
      if (step!.state === "TO_PAY" && step!.invoice.number !== shown) problem(409, "Try again", "This invoice changed at the same time. Open the link again.", { code: "CHANGED" });
      if (step!.state !== "TO_PAY") problem(409, "This link has ended", step!.message, { code: `LINK_${step!.state}`, state: step!.state, firm: f.firm });
      const l = await this.o.pay!.signedLink(f.firmId, f.signer.personId!, f.signer.id, f.payToken, ACTOR, shown, this.freeOf);
      return { payLink: l.url, payDoor: l.payDoor, number: l.number, currency: l.currency, amountDueMinor: l.amountDueMinor };
    });
  }

  /** #4662 review I1: of these client signers, the ones whose link asks for no more money: its request updated, withdrawn,
   *  declined or signed offline (no longer CLIENT_SIGNED or SIGNED), or past its expiry. Read as the caller's firm. */
  private readonly freeOf = async (firmId: string, signerIds: string[]): Promise<string[]> => {
    const rows = await this.db.foSigner.findMany({ where: { firmId, id: { in: signerIds }, role: "CLIENT" }, select: { id: true, request: { select: { status: true, expiresAt: true } } } });
    const now = this.now().getTime();
    return rows.filter((r) => !(r.request.status === "CLIENT_SIGNED" || r.request.status === "SIGNED") || r.request.expiresAt.getTime() <= now).map((r) => r.id);
  };

  /** GET: the link's state. Live: the firm, the document, whether a code is asked, the consent text. Writes nothing, but
   *  for QA-816's one binding of a signed link's invoice on its first TO_PAY answer (payStep). */
  state(token: unknown, cookies: string[] = []) {
    return this.open(token, async (f) => {
      const brand = await this.brand(f);
      const e = this.ended(f);
      if (e?.state === "SIGNED") { const p = await this.payStep(f); if (p) return { ...p, brand }; }
      if (e) return { ...e, firm: f.firm, brand };
      const what = WHAT[f.request.documentKind], codeRequired = await emailCodeOn(this.db, f.firmId);
      return { state: "WAITING", message: `${f.firm} has sent you a ${what} to sign.`, firm: f.firm, document: what, title: await this.title(f), version: f.request.documentVersion,
        codeRequired, consentText: CONSENT_TEXT, consentTextVersion: CONSENT_TEXT_VERSION, brand,
        summary: await this.summary(f, this.liveSession(f, cookies, codeRequired)) };
    });
  }

  /** QA-1431: the agreement's own name, as the client's portal to-do names it (portal.ts): an uploaded document's title,
   *  the retainer's "Retainer agreement"; null for a consultation agreement (its kind already names it). Read as the token's firm. */
  private async title(f: Found): Promise<string | null> {
    if (f.request.documentKind === "OTHER") return (await this.db.foSigningDocument.findFirst({ where: { firmId: f.firmId, id: f.request.documentId }, select: { title: true } }))?.title ?? null;
    return f.request.documentKind === "RETAINER" ? RETAINER_TITLE : null;
  }

  /** IR-7 BR-7, BR-8: the token's firm's brand (never a key from the address); a failed read is the neutral brand. */
  private async brand(f: Found) {
    if (!f.firmKey) return NEUTRAL_BRAND;
    try { return await publicBrandOf(this.db, this.o.publicBase ?? publicBaseUrl(), { id: f.firmId, key: f.firmKey }); }
    catch { return NEUTRAL_BRAND; }
  }

  /** IR-7 BR-1 to BR-6: what a waiting retainer link was sent with, from the sent version's own merge values (frozen at
   *  send; never the live staff record). No client or signer data (BR-5); the licence number only with a live door session
   *  (BR-6); fees and total in the version's words, one source (BR-3); the page count is not stored, so not answered (BR-4).
   *  A consultation or other document, or a version not found, answers null. */
  private async summary(f: Found, live: boolean) {
    if (f.request.documentKind !== "RETAINER") return null;
    const v = await this.db.foRetainerVersion.findFirst({ where: { firmId: f.firmId, id: f.request.documentVersionId }, select: { mergeValues: true } });
    if (!v || typeof v.mergeValues !== "object" || v.mergeValues === null || Array.isArray(v.mergeValues)) return null;
    const m = v.mergeValues as Record<string, unknown>;
    const str = (x: unknown) => (typeof x === "string" && x.trim() ? x : null);
    const name = str(m["representative.name"]);
    const rows = Array.isArray(m.fees) ? m.fees.filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
      .map((x) => ({ label: str(x.label) ?? "Fee", amount: str(x.amount), when: str(x.when), dueOn: str(x.due_on) })) : [];
    return {
      sentAt: f.request.sentAt.toISOString(), expiresAt: f.request.expiresAt.toISOString(),   // full times: the page shows them in its own zone (review I1)
      representative: name ? { name, licensingBody: str(m["representative.licensing_body"]), licenceNumber: live ? str(m["representative.licence_number"]) : null } : null,
      fees: { rows, total: str(m["fees.total"]) },
    };
  }

  /** POST …/code: emails a one-time code (code on only). */
  code(token: unknown, b: { resend?: boolean }) {
    return this.open(token, async (f) => {
      this.refuseIfEnded(f);
      if (!(await emailCodeOn(this.db, f.firmId))) problem(409, "No code needed", "This link needs no code. Continue to the agreement.", { code: "CODE_OFF" });
      const lineOf: CodeLine = (tx, summary, after) => this.line(f, "signing.door_code", summary, after)(tx);
      const v = await this.db.$transaction(async (tx) => { await this.locked(tx, f); return askCode(tx, f.firmId, f.signer.id, this.now(), { resend: b.resend, line: lineOf }); });
      if (v.verdict === "SENT" && f.signer.personId) await sendSigningCode(this.db, { firmId: f.firmId, requestId: f.request.id, signerId: f.signer.id, personId: f.signer.personId, code: v.code, expiresAt: v.expiresAt });
      if (v.verdict === "TOO_SOON" || v.verdict === "LOCKED") { const [st, title, detail, code] = CODE_REFUSALS[v.verdict]; problem(st, title, detail, { code }); }
      return { sent: true, to: "the email address this link was sent to" };
    });
  }

  /** POST …/code/verify: a right code starts this browser's session. */
  verify(token: unknown, b: { code: string }): Promise<DoorAnswer<{ verified: true; sessionMinutes: number }>> {
    return this.open(token, async (f) => {
      this.refuseIfEnded(f);
      if (!(await emailCodeOn(this.db, f.firmId))) problem(409, "No code needed", "This link needs no code. Continue to the agreement.", { code: "CODE_OFF" });
      const given = codeOf(b.code);
      if (!given) { const [st, title, detail, code] = CODE_REFUSALS.FORMAT; problem(st, title, detail, { code }); }
      const lineOf: CodeLine = (tx, summary, after) => this.line(f, "signing.door_code", summary, after)(tx);
      const now = this.now();   // one moment for the check and the session it starts (liveSession pairs them; 4b review round 2)
      const out = await this.db.$transaction(async (tx) => {
        await this.locked(tx, f);
        const v = await checkCode(tx, f.firmId, f.signer.id, given!, now, { line: lineOf });
        return v === "OK" ? { v, session: await this.startSession(tx, f, "the emailed code was right", now) } : { v, session: undefined };
      });
      if (out.v !== "OK") { const [st, title, detail, code] = CODE_REFUSALS[out.v]; problem(st, title, detail, { code }); }
      return { body: { verified: true as const, sessionMinutes: SESSION_MINUTES }, session: out.session };
    });
  }

  /** POST …/consent: needs this browser's session (code on); with the code off it starts one. Recorded once. */
  consent(token: unknown, b: { consentTextVersion: string }, cookies: string[]): Promise<DoorAnswer<{ consented: true; consentTextVersion: string }>> {
    return this.open(token, async (f) => {
      this.refuseIfEnded(f);
      if (b.consentTextVersion !== CONSENT_TEXT_VERSION) problem(409, "The wording changed", "The consent wording changed. Open the link again to read it.", { code: "CONSENT_CHANGED" });
      const codeOn = await emailCodeOn(this.db, f.firmId);
      if (codeOn && !this.liveSession(f, cookies, true)) problem(401, "Enter the code first", "Enter the code we emailed you first.", { code: "SESSION_NEEDED" });
      const session = await this.db.$transaction(async (tx) => {
        const cur = await this.locked(tx, f);
        if (!cur.consentedAt) {
          await tx.foSigner.update({ where: { id: f.signer.id }, data: { consentedAt: this.now(), consentTextVersion: CONSENT_TEXT_VERSION } });
          await this.line(f, "signing.consent_recorded", "The client agreed to sign electronically.", { consentTextVersion: CONSENT_TEXT_VERSION })(tx);
        }
        return codeOn ? undefined : this.startSession(tx, f, "consent, the firm's code is off");
      });
      return { body: { consented: true as const, consentTextVersion: CONSENT_TEXT_VERSION }, session };
    });
  }

  /** GET …/session: the adapter's embedded link for this browser's session; records the first view. */
  session(token: unknown, cookies: string[]) {
    return this.open(token, async (f) => {
      this.refuseIfEnded(f);
      const codeOn = await emailCodeOn(this.db, f.firmId);
      if (!this.liveSession(f, cookies, codeOn)) problem(401, codeOn ? "Enter the code first" : "Agree first", codeOn ? "Enter the code we emailed you first." : "Agree to sign electronically first.", { code: "SESSION_NEEDED" });
      if (!f.signer.consentedAt) problem(409, "Agree first", "Agree to sign electronically first.", { code: "CONSENT_NEEDED" });
      let link: { url: string; expiresAt: Date };
      try { link = await signingPort().embeddedLink(f.firmId, f.request.providerDocumentId, f.signer.id); } catch (e) {
        if (e instanceof SigningEnded) return problem(409, "This link has ended", "This agreement can no longer be signed.", { code: "LINK_ENDED" });
        if (e instanceof SigningNotFound) return problem(409, "Ask for a new link", `This signing link can no longer be opened. Ask ${f.firm} to send it again.`, { code: "LINK_LOST" });
        throw e;
      }
      if (!f.signer.viewedAt) await this.db.$transaction(async (tx) => {
        const cur = await this.locked(tx, f);
        if (cur.viewedAt) return;
        await tx.foSigner.update({ where: { id: f.signer.id }, data: { viewedAt: this.now() } });
        const moved = await tx.foSignatureRequest.updateMany({ where: { firmId: f.firmId, id: f.request.id, status: "SENT" }, data: { status: "VIEWED" } });
        // The retainer moves only while it still shows this request's version (as the webhook's, service.ts; 4b review m2).
        if (f.request.documentKind === "RETAINER") await tx.foRetainer.updateMany({ where: { firmId: f.firmId, id: f.request.documentId, status: "SENT", currentVersion: f.request.documentVersion }, data: { status: "VIEWED" } });
        await this.line(f, "signing.viewed", "The client opened the agreement to sign.", { viewed: true, status: moved.count ? "VIEWED" : f.request.status }, { viewed: false, status: f.request.status })(tx);
      });
      return { url: link.url, expiresAt: link.expiresAt };
    });
  }
}

/** The values of every `xr_sign` cookie the browser sent (it sends only those whose Path matches this link). */
export function sessionCookies(header: unknown): string[] {
  if (typeof header !== "string") return [];
  return header.split(";").map((p) => p.trim()).filter((p) => p.startsWith(`${SESSION_COOKIE}=`)).map((p) => p.slice(SESSION_COOKIE.length + 1)).filter((v) => /^[A-Za-z0-9_-]{43}$/.test(v));
}
