// PF-5 part 1 (contracts §7 §1.1, binding; P-566; Lead B's rulings on #1815): self-serve sign-up to a no-card trial.
//   * plans: the active plans with Stripe's prices ("+ applicable taxes"), the current terms and the form's load stamp;
//   * sign-up: work email, password (to the identity provider only), firm name, a country open for sign-up (SA1-COUNTRY: its record is Active), plan and period, the current
//     terms accepted. The door's protections (honeypot, minimum fill time, per-IP limit) and one answer whether or not
//     the email is known: a known email gets "You already have an account. Sign in." by email; a live sign-up for the
//     email sends nothing new; a honeypot or too-fast form stores and sends nothing;
//   * verify (POST only, so opening the link changes nothing): the code confirmed with the provider, then one transaction
//     makes the firm (PROVISIONING), its Owner, the Owner's terms acceptances and the trial subscription, each with its
//     audit line through AuditPort, and the firm.created outbox row last; the token is used once (a second or late use
//     is the one 404). After the commit, the firm's Stripe customer and its no-card trial Checkout through BillingPort.
//   * purge: expired pending sign-ups removed (the email is personal data), hourly through JobPort.
//   * R1.90 invited sign-up (P-566 "invited link kept"): our staff make a private single-use link (makeLink, PF-4s's
//     `system/signup-link:manage`; 14 days, PF-3's table) naming one email, the country, a plan and a period; its token is
//     shown once and stored as its hash. Opening it (GET) shows those and changes nothing; its form (password, firm name,
//     the current terms, and another active plan or period if the person changes the link's default) starts the same provider email check as the self-serve sign-up, for the link's email only; Confirm
//     makes the firm and marks the link used with its firm in that transaction. Unknown, used and expired links are one 404.
import { HttpException } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { FIELD_ERROR_STATUS, fieldsOf } from "../http/input.ts";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { BillingPort } from "../../../../ports/billing.ts";
import type { ClockPort } from "../../../../ports/clock.ts";
import { EVENT } from "../../../../ports/events.ts";
import type { JobPort } from "../../../../ports/jobs.ts";
import type { MailPort } from "../../../../ports/mail.ts";
import { asBypass, firmScope, touchFirm, touchFirms, touchPlatform } from "../firm-scope.ts";
import { writeMoneyKeysGranted } from "../identity/money-line.ts";
import { emailOf } from "../identity/service.ts";
import { currentVersions } from "../terms/service.ts";
import type { SignUpIdentity } from "./signup-identity.ts";
import { SIGNUP_LINK_USE } from "./signup-link.bypass.ts";
import { CLOSED_SINCE, NOT_OPEN, openForSignUp } from "../countries/service.ts";

type Tx = Prisma.TransactionClient;
export type SignUpPorts = {
  audit: AuditPort<Tx>; billing: BillingPort; identity: SignUpIdentity; mail: MailPort; clock: ClockPort; jobs?: JobPort | null;
  /** Our app's address (links in emails, Checkout's return pages). */
  appUrl: string;
  limits?: Partial<Limits>; formKey?: Buffer;
  /** Why this server cannot take sign-ups (a provider not set up), or null: the door answers 503 with it. */
  notReady?: string | null;
  /** QA-741: false on a server with no Stripe key: the plans' Stripe price ids are not read there, and the pricing page
   *  shows the plan table's own cents. Left out = a billing provider is wired (read its prices). */
  stripePrices?: boolean;
};
type Limits = { signupPerIp: number; verifyPerIp: number; resendPerIp: number; windowMinutes: number; minFillSeconds: number };
/** CL-AD2: resendPerIp (Sample): an office behind one address may have several people signing up; each address still gets
 *  at most 3 emails an hour and each sign-up one code a minute. */
const LIMITS: Limits = { signupPerIp: 10, verifyPerIp: 30, resendPerIp: 20, windowMinutes: 10, minFillSeconds: 3 };
/** A pending sign-up lives 24 hours (Sample; the migration's ceiling). */
export const PENDING_HOURS = 24;
const WRONG_CODES = 5, MAILS_PER_EMAIL_HOUR = 3;
/** CL-AD2 (QA-1428): the wait between two codes for one sign-up (Sample; P-1111 has no figure for it). */
export const RESEND_WAIT_SECONDS = 60;
/** CL-AD2: the answer to "Send a new code" (it names no email and says nothing about any account). */
export const RESENT = "We have sent a new code. It can take a few minutes to arrive: check your spam folder too. Only the newest code works.";
export const RESEND_TOO_SOON = "We sent you a code less than a minute ago. Wait a minute, then ask again.";
/** CL-AD2 break m2: a link whose sign-up a newer code (or a newer sign-up) replaced points to the newest email, not to
 *  "Sign up again" (which would replace the live one too). Only the token's holder sees it; it names no account. */
export const REPLACED_WORDS = "We have sent a newer code to this email. Open the link in the newest email, or type its code.";
export const RESEND_HOUR_LIMIT = "We have sent 3 emails to this address in the last hour. Wait up to an hour, then ask again, or use the newest code you have.";
export const PURGE_JOB = "platform.signup.purge";
export const ACCEPTED = "If this email can be used, we have sent a message to it. Open it to confirm your sign-up.";
export const ALREADY = "You already have an account. Sign in.";
export const TAX_NOTE = "+ applicable taxes";
/** PF-5cog (break B2): the verify answer when this email's sign-in account already had a password of its own. */
export const PASSWORD_KEPT = "This email already had an ExpatReady sign-in password, so it stays: sign in with that password, not the one typed on this sign-up.";
/** PF-5cog: the verify answer when the Owner still needs a password and no link could be made. */
export const SIGN_UP_AGAIN = "Your firm is set up, but we could not make your password link just now. Sign up again with the same email: we will email you a link to choose your password.";
const ACTOR = "system:sign-up";

const problem = (status: number, code: string, title: string, detail: string, extra: Record<string, unknown> = {}) =>
  new HttpException({ type: `https://expatready.local/problems/${code.toLowerCase().replace(/_/g, "-")}`, title, status, detail, code, ...extra }, status);
const notFound = () => problem(404, "NOT_FOUND", "Not found", "This link is not valid any more. Sign up again, or sign in.");
/** R1.90 (review m5): a private link's one 404 (unknown, used, expired, malformed alike) points to us, not to self-serve. */
/** Thrown inside Confirm's transaction when its link was used or expired since the form: the transaction rolls back, then
 *  the refusal's own line is written and the link's 404 answered (review m3). */
const LINK_GONE = new Error("the private sign-up link is no longer usable");
const linkGone = () => problem(404, "NOT_FOUND", "Not found", "This sign-up link is not valid any more. Ask us for a new link, or sign in if you already have an account.");
/** PF-28 part 2c (R1.10): a field error answers 422 with each field named in `fields`; `errors` ("field: words") stays, the
 *  sign-up page reads it. */
const fromErrors = (errors: string[]) => Object.fromEntries(errors.map((e) => { const i = e.indexOf(": "); return i > 0 ? [e.slice(0, i).slice(0, 64), e.slice(i + 2)] : ["form", e]; }));
const fields = (errors: string[], named: Record<string, string> = fromErrors(errors)) => problem(FIELD_ERROR_STATUS, "CHECK_FIELDS", "Check the form", "Some answers need changing.", { errors, fields: { ...named, ...fromErrors(errors) } });
/** The door's body through its schema, or `refuse` (the one input rule's shape: never a value, every field named). */
const parse = <S extends z.ZodType>(schema: S, value: unknown, refuse: (e: z.ZodError) => never): z.output<S> => { const r = schema.safeParse(value ?? {}); return r.success ? r.data : refuse(r.error); };

/** SA1-COUNTRY (R1.84, R1.19): a country's ISO code; whether it is open is the country record's (openForSignUp), never a
 *  literal here. */
const COUNTRY = z.string({ error: `countryCode: ${NOT_OPEN}` }).regex(/^[A-Z]{2}$/, `countryCode: ${NOT_OPEN}`);
/** SA1-COUNTRY: the one refusal for a country that is not Active (422, on its field). */
const notOpen = () => fields([`countryCode: ${NOT_OPEN}`]);
/** SA1-COUNTRY (review I3): a link's or a pending sign-up's country closed since; 409 with its own code, never "expired". */
const closedSince = () => problem(409, "COUNTRY_NOT_OPEN", "Sign-up is not open", CLOSED_SINCE);

/** QA-484: an empty field answers in plain words on its field, never the validator's. */
export const EMPTY = { email: "email: Enter your work email.", password: "password: Choose a password.", firmName: "firmName: Enter your firm's name." } as const;
const filled = (words: string, blank = (s: string) => s.trim() === "") => z.string({ error: words }).check(z.refine((s) => !blank(s), { error: words, abort: true }));
/** PF-28 A2 (R1.10): an email over 254 characters (emailOf's own limit) is refused at the parse, on its field and in the
 *  form's words; emailOf keeps every other rule. The trap field takes any text up to 1000, as the web form's (A3). */
const EMAIL = filled(EMPTY.email).check(z.maxLength(254, "email: at most 254 characters"));
const Body = z.strictObject({
  email: EMAIL, password: filled(EMPTY.password, (s) => s === "").check(z.minLength(12, "password: at least 12 characters"), z.regex(/\S/, "password: not only spaces"), z.maxLength(256, "password: at most 256 characters")),
  firmName: filled(EMPTY.firmName).transform((s) => s.trim()).pipe(z.string().min(2, "firmName: 2 to 120 characters").max(120, "firmName: 2 to 120 characters").refine((s) => !/[\p{Cc}\p{Cf}]/u.test(s), "firmName: no control characters")),
  countryCode: COUNTRY, planCode: z.string().max(40, "planCode: at most 40 characters").default("team"), period: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
  acceptedTerms: z.array(z.string()).default([]), website: z.string().max(1000, "website: at most 1000 characters").optional(), formStamp: z.string().max(200).default(""),
});
/** A refusal in the door's words: ours as written, any other (a wrong type, an unknown key) without the validator's text. */
const words = (i: z.core.$ZodIssue) => {
  if (i.code === "unrecognized_keys") return `${i.keys.join(", ")}: not a field of this form`;
  const f = i.path.join(".") || "body";
  return i.message.startsWith(`${f}:`) ? i.message : `${f}: check this answer`;
};
const ResendBody = z.strictObject({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
const VerifyBody = z.strictObject({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/), code: z.string().regex(/^\d{6}$/) });
/** R1.90: the invited form: the link names the email and the country, so the body cannot. Its plan and period are the
 *  default; the person may pick another active plan or period (SA-2-22 "The sign-up page offers only Active, Public plans";
 *  concept pf-5s-saas §7b M4; PR #3202 review Major 1). */
const InvitedBody = Body.pick({ password: true, firmName: true, acceptedTerms: true }).extend({ planCode: z.string().min(1).max(40).optional(), period: z.enum(["MONTHLY", "YEARLY"]).optional() });
/** R1.90: our staff's request for a private link (PF-4s's guard reads `reason` and writes it on our staff's audit line). */
export const LinkBody = z.strictObject({
  email: EMAIL, countryCode: COUNTRY, planCode: z.string().min(1).max(40), period: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY"),
  reason: z.string().max(500).optional(),
});
/** A private sign-up link lives 14 days (PF-3's table and its check). */
export const LINK_DAYS = 14;
const LINK_TOKEN = /^[A-Za-z0-9_-]{43}$/;
/** Pending lifetimes are measured with the database's clock, as the migration's rules are (PF-3 review m6). */
const dbNow = async (db: Tx | PrismaClient) => (await db.$queryRaw<{ now: Date }[]>`select now() as now`)[0].now;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const slug = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/^[^a-z]+/, "").slice(0, 40) || "firm";

export class FirmSignUp {
  private readonly limits: Limits;
  private readonly formKey: Buffer;
  private readonly hits = new Map<string, number[]>();
  private readonly mailsTo = new Map<string, number[]>();
  private readonly wrongCodes = new Map<string, number>();
  /** CL-AD2 review I1: the sign-ups whose new code is being sent now: a second press meanwhile waits (one code per press). */
  private readonly resending = new Set<string>();
  constructor(private readonly db: PrismaClient, private readonly ports: SignUpPorts) {
    this.limits = { ...LIMITS, ...ports.limits };
    this.formKey = ports.formKey ?? randomBytes(32);
  }

  async registerJobs() {
    if (!this.ports.jobs) return;
    await this.ports.jobs.handle(PURGE_JOB, async () => { await this.purgeExpired(); });
    await this.ports.jobs.recurring(PURGE_JOB, "17 * * * *", "UTC");
  }

  /** The current version of each kind: its newest published one that is not in the future. */
  /** PF-5tv: the gate's own rule (terms/service.ts currentVersions), so a firm signs up to exactly the versions the gate
   *  calls current, even when two share a publish time. */
  async currentTerms(db: Tx | PrismaClient = this.db) {
    return currentVersions(db, this.ports.clock.now().getTime());
  }

  async plans() {
    // PL-3 (G12): each plan's limits rows ride along, so Pricing's "What's included" is read from the plan table, never typed.
    const plans = await this.db.platformPlan.findMany({ where: { active: true }, orderBy: { seatsLimit: "asc" }, include: { limits: { orderBy: { metric: "asc" } } } });
    // QA-741 (the tech lead's ruling on #2912): a plan's price is Stripe's when a key is present and the plan carries a
    // price id; otherwise the plan table's own cents (monthly_price_cents / yearly_price_cents, in the plan's currency);
    // neither → no price (never an invented one). Stripe is never asked on a server with no key.
    const keyed = this.ports.stripePrices !== false;
    const ids = keyed ? plans.flatMap((p) => [p.stripeMonthlyPrice, p.stripeYearlyPrice]).filter((x): x is string => !!x) : [];
    // Stripe unreachable: its plans show without prices rather than no page (the table's cents never stand in for a price Stripe holds).
    const got = ids.length ? await this.ports.billing.prices(ids).catch(() => null) : [];
    const prices = new Map((got ?? []).filter((p) => p.active).map((p) => [p.id, p]));
    const price = (id: string | null, cents: number | null, currency: string, interval: "month" | "year") => {
      if (keyed && id) { const p = prices.get(id); return p ? { amountCents: p.unitAmount, currency: p.currency.toUpperCase(), interval: p.interval } : null; }
      return cents === null ? null : { amountCents: cents, currency: currency.toUpperCase(), interval };
    };
    return {
      plans: plans.map((p) => ({ code: p.code, name: p.name, seatsLimit: p.seatsLimit, trialDays: p.trialDays,
        monthly: price(p.stripeMonthlyPrice, p.monthlyPriceCents, p.currency, "month"), yearly: price(p.stripeYearlyPrice, p.yearlyPriceCents, p.currency, "year"),
        limits: p.limits.map((l) => ({ metric: l.metric, limit: l.limitValue })),
        // PRICING-APPLY (P-1044): the plan's prepared-application allowance a month and the price of one above it, from the
        // plan table (null = not set: no line, never a guessed one). Shown only; nothing charges the overage here.
        includedApplications: p.includedApplications,
        overage: p.overagePriceCents === null ? null : { amountCents: p.overagePriceCents, currency: p.currency.toUpperCase() } })),
      pricesAvailable: got !== null, taxNote: TAX_NOTE, defaultPlan: "team", defaultPeriod: "MONTHLY",
      terms: (await this.currentTerms()).map((t) => ({ id: t.id, kind: t.kind, version: t.version, url: t.url })),
      formStamp: this.stamp(this.ports.clock.now()),
    };
  }

  /** PF-5cog: the identity provider's own password rule (Cognito's pool policy), on the password field, before any email. */
  private passwordRule(password: string) { const p = this.ports.identity.passwordProblem?.(password); if (p) throw fields([`password: ${p}`]); }

  private ready() { if (this.ports.notReady) throw problem(503, "SIGNUP_NOT_SET_UP", "Sign-up is not open here", "Sign-up is not set up on this server yet.", { reason: this.ports.notReady }); }

  /** PF-12: the sign-up door makes a firm that does not exist yet and checks the email across every firm, so it runs on
   *  its named use (firm-scope.ts BYPASS_USES "platform.firms.signup"); so does verify. */
  signUp(body: unknown, ip: string) { return asBypass("platform.firms.signup", () => this.signUpDoor(body, ip)); }
  private async signUpDoor(body: unknown, ip: string) {
    this.ready();
    this.limit(`signup:${ip}`, this.limits.signupPerIp);
    const b = parse(Body, body, (e) => { throw fields([...new Set(e.issues.map(words))], fieldsOf(e)); });
    let email: string;
    try { email = emailOf(b.email); } catch { throw fields(["email: give your work email (name@example.com)"]); }
    this.passwordRule(b.password);
    if (!(await openForSignUp(this.db, b.countryCode))) throw notOpen();   // SA1-COUNTRY: only an Active country (the first read, after the fields)
    const terms = await this.currentTerms();
    const given = new Set(b.acceptedTerms.map((t) => t.toLowerCase()));
    if (terms.length === 0 || terms.some((t) => !given.has(t.id)) || given.size !== terms.length) throw fields(["acceptedTerms: accept the current terms of service, privacy notice and data-processing terms"]);
    const plan = await this.db.platformPlan.findFirst({ where: { code: b.planCode, active: true } });
    if (!plan) throw fields(["planCode: choose one of the plans offered"]);
    // A stamp that is not ours or is older than 2 hours (a restart, another server, a page left open) asks for a reload
    // rather than dropping a real sign-up (break M3); only a too-fast fill is silent.
    const stamp = this.stampAge(b.formStamp);
    if (stamp === null) throw problem(400, "RELOAD", "Please reload the page", "This form is too old. Reload the page and send it again.");
    // The door's protections answer like any other sign-up, storing and sending nothing (AG-4-20 rule 3, contracts §0.6).
    if (b.website || stamp < this.limits.minFillSeconds * 1000) return { status: "check-email", message: ACCEPTED };
    // The rest runs after the answer, so the answer's time says nothing about the email (break M1, m4).
    this.later(() => this.signUpWork(email, b, plan.code, terms.map((t) => t.id)));
    return { status: "check-email", message: ACCEPTED };
  }

  private async signUpWork(email: string, b: Pick<z.output<typeof Body>, "password" | "firmName" | "countryCode" | "period">, planCode: string, termIds: string[], signupLinkId: string | null = null) {
    if (!this.perEmail(email)) return;   // at most 3 emails to one address an hour (break m3)
    const token = randomBytes(32).toString("base64url");
    // Lead 15 on #2814: the staff lookup and the pending row are one step with one firm-less platform.bypass line (the
    // pending id, never the email). The provider call stays outside any transaction (re-review 2 M1 of #2814: inside, a
    // burst of sign-ups held the pool); the lookup is checked again under the email's lock in the pending row's
    // transaction, which writes the line last: a line that cannot be written leaves no pending row (P-607).
    let known = await this.knownAccount(email);
    if (!known) {
      // The newest sign-up for an email replaces a live one (its link ends), so nobody can hold another person's address
      // for 24 hours, and a mistyped password is mended by signing up again (break M2). Still one live pending sign-up.
      const { subject } = await this.ports.identity.register({ email, password: b.password, firmName: b.firmName, link: (code) => `${this.ports.appUrl}/sign-up/verify#token=${token}&code=${code}` });
      known = await this.db.$transaction(async (tx) => {
        await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`platform_signup:${email}`}))`;
        const firm = await this.knownAccount(email, tx);
        if (firm) return firm;
        const now = await dbNow(tx);
        await tx.platformSignupPending.updateMany({ where: { email, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now, outcome: "REPLACED" } });
        await tx.platformSignupPending.deleteMany({ where: { email, usedAt: null, expiresAt: { lte: now } } });
        const row = await tx.platformSignupPending.create({ data: {
          email, firmName: b.firmName, countryCode: b.countryCode, planCode, period: b.period, identitySubject: subject,
          termsVersionIds: termIds, termsAcceptedAt: now, tokenHash: sha(token), createdAt: now, expiresAt: new Date(now.getTime() + PENDING_HOURS * 3600_000), signupLinkId,
        }, select: { id: true } });
        await touchPlatform(tx, { step: "signup.new-email", key: row.id });
        return null;
      });
    }
    if (known) {
      await touchFirms(this.db, [known]);   // PF-12b: the lookup read that firm's staff; its line before the email (P-607)
      // PF-5cog (review round 1, finding 1): a person whose provider account still waits for a first password (a Cognito
      // sign-up finished on the other app copy, its link lost or expired) gets a fresh set-password link by email instead
      // of "already have an account", which they could not use. The link goes only to this address.
      if (this.ports.identity.passwordPending) {
        const staff = await this.db.platformStaff.findFirst({ where: { email, firmId: known }, select: { identitySubject: true, firm: { select: { key: true, operatingName: true } } } });
        if (staff && (await this.ports.identity.passwordPending({ subject: staff.identitySubject, email })) && (await this.mailSetPassword(staff.firm.key, staff.firm.operatingName, email))) return;
      }
      // PF-5v part 2 (review M1 of #2456): our own platform account email (PF-19p), never the firm's: as the firm's it
      // would go From the firm, and anyone repeating the public form would spend the firm's daily email cap.
      await this.ports.mail.send({ platformAccount: true, to: email, replyTo: "no-reply@expatready.com", subject: "You already have an ExpatReady account", text: `${ALREADY}\n${this.ports.appUrl}/account`, class: "TRANSACTIONAL", templateKey: "platform.signup.already_have_account" });
      return;
    }
  }

  /** Work started after an answer; its failure is logged without personal data. `settled()` waits for it (tests). */
  private readonly inflight = new Set<Promise<void>>();
  private later(fn: () => Promise<void>) {
    const p = fn().catch((e) => console.warn(`[sign-up] background step failed: ${e instanceof Error ? e.name : "error"}`)).finally(() => this.inflight.delete(p));
    this.inflight.add(p);
  }
  async settled() { while (this.inflight.size) await Promise.all([...this.inflight]); }

  // ------------------------------------------------------------------------------------------ R1.90 invited sign-up
  /** Our staff make a private single-use link (PF-4s's route; the guard has checked the key and the reason). */
  makeLink(staff: { staffId: string }, body: unknown) { return asBypass(SIGNUP_LINK_USE, () => this.makeLinkWork(staff, body)); }
  private async makeLinkWork(staff: { staffId: string }, body: unknown) {
    const b = parse(LinkBody, body, (e) => { throw fields([...new Set(e.issues.map(words))], fieldsOf(e)); });
    let email: string;
    try { email = emailOf(b.email); } catch { throw fields(["email: give a work email (name@example.com)"]); }
    if (!(await openForSignUp(this.db, b.countryCode))) throw notOpen();   // SA1-COUNTRY: only an Active country (the first read, after the fields)
    const plan = await this.db.platformPlan.findFirst({ where: { code: b.planCode, active: true } });
    if (!plan) throw fields(["planCode: choose one of the plans offered"]);
    const token = randomBytes(32).toString("base64url");
    const link = await this.db.$transaction(async (tx) => {
      const now = await dbNow(tx);
      const row = await tx.platformSignupLink.create({ data: { tokenHash: sha(token), email, countryCode: b.countryCode, planCode: plan.code, billingPeriod: b.period, createdBy: `ourstaff:${staff.staffId}`, createdAt: now, expiresAt: new Date(now.getTime() + LINK_DAYS * 86_400_000) }, select: { id: true, expiresAt: true } });
      await touchPlatform(tx, { step: "signup-link.create", key: row.id });   // PF-12b: the firm-less line (the link's id, never the token or email)
      return row;
    });
    // The token is shown here once; our staff member hands the link over (R1.90 question 2: no email from us in this part).
    return { id: link.id, link: `${this.ports.appUrl}/sign-up/invited#token=${token}`, expiresAt: link.expiresAt, email, plan: { code: plan.code, name: plan.name }, period: b.period };
  }

  /** The link, if it can still be used; else the one 404 (unknown, used and expired alike). */
  //   Review/break M2 (verifyDoor's way, Lead 15 on #2814): the read's line is committed before any refusal. A live or
  //   unknown or expired-unused link's read is one firm-less line (the link's id, else none); a used link's row is its
  //   firm's, so its read is one line on that firm's trail; then the 404.
  private async liveLink(token: string) {
    if (!LINK_TOKEN.test(token)) throw linkGone();
    const { now, row } = await this.db.$transaction(async (tx) => {
      const at = await dbNow(tx), found = await tx.platformSignupLink.findUnique({ where: { tokenHash: sha(token) } });
      if (!found?.firmId) await touchPlatform(tx, { step: "signup-link.open", key: found?.id ?? null });
      return { now: at, row: found };
    });
    if (row?.firmId) { await touchFirms(this.db, [row.firmId]); throw linkGone(); }
    if (!row || row.usedAt || row.expiresAt <= now) throw linkGone();
    return row;
  }

  /** GET /api/public/signup/:token: what the link offers; opening it changes nothing. */
  invited(token: string, ip: string) {
    if (!LINK_TOKEN.test(token)) throw linkGone();   // review/break M1: the shape before the bypass, whose routes take only a token's characters
    return asBypass("platform.firms.signup", () => this.invitedWork(token, ip));
  }
  private async invitedWork(token: string, ip: string) {
    this.ready();
    this.limit(`invite-open:${ip}`, this.limits.verifyPerIp);   // review m1 (contracts §0.6): each open writes a line
    const link = await this.liveLink(token);
    const plan = await this.db.platformPlan.findFirst({ where: { code: link.planCode, active: true } });
    if (!plan) throw problem(409, "PLAN_GONE", "This link's plan is not offered", "The plan on this link is no longer offered. Ask us for a new link.");
    return { email: link.email, countryCode: link.countryCode, plan: { code: plan.code, name: plan.name, trialDays: plan.trialDays }, period: link.billingPeriod, expiresAt: link.expiresAt,
      terms: (await this.currentTerms()).map((t) => ({ id: t.id, kind: t.kind, version: t.version, url: t.url })), taxNote: TAX_NOTE };
  }

  /** POST /api/public/signup/:token: the invited form starts the provider's email check for the link's email. */
  signUpInvited(token: string, body: unknown, ip: string) {
    if (!LINK_TOKEN.test(token)) throw linkGone();   // review/break M1
    return asBypass("platform.firms.signup", () => this.signUpInvitedWork(token, body, ip));
  }
  private async signUpInvitedWork(token: string, body: unknown, ip: string) {
    this.ready();
    this.limit(`signup:${ip}`, this.limits.signupPerIp);
    // PF-28's order (as the booking link's door): the token's shape (else the one 404), then the body (422, fields named),
    // then the link, so a bad body is a field error whichever link it names and says nothing about which links exist.
    const b = parse(InvitedBody, body, (e) => { throw fields([...new Set(e.issues.map(words))], fieldsOf(e)); });
    this.passwordRule(b.password);
    const link = await this.liveLink(token);
    if (!(await openForSignUp(this.db, link.countryCode))) throw closedSince();   // SA1-COUNTRY: the country closed since the link
    const terms = await this.currentTerms();
    const given = new Set(b.acceptedTerms.map((t) => t.toLowerCase()));
    if (terms.length === 0 || terms.some((t) => !given.has(t.id)) || given.size !== terms.length) throw fields(["acceptedTerms: accept the current terms of service, privacy notice and data-processing terms"]);
    const plan = await this.db.platformPlan.findFirst({ where: { code: b.planCode ?? link.planCode, active: true } });
    if (!plan && b.planCode) throw fields(["planCode: choose one of the plans offered"]);
    if (!plan) throw problem(409, "PLAN_GONE", "This link's plan is not offered", "The plan on this link is no longer offered. Ask us for a new link.");
    // The link's holder knows its email already, so the work runs before the answer (the self-serve door's timing rule
    // protects an unknown email; here there is none to protect).
    await this.signUpWork(link.email, { password: b.password, firmName: b.firmName, countryCode: link.countryCode, period: b.period ?? link.billingPeriod }, plan.code, terms.map((t) => t.id), link.id);
    return { status: "check-email", message: ACCEPTED, sentTo: link.email };
  }

  /** CL-AD2 (QA-1428): POST /api/public/signup/resend { token }: "Not received? Send a new code". The body carries only the
   *  email link's token (never an email), so the door cannot be asked whether an address has an account. A live pending
   *  sign-up is replaced, in one transaction under the email's lock, by a new one: a new token and a new code, the same
   *  fields and the same end (a new code never extends the 24 hours), the wrong-code count carried over. The old link and
   *  the old code stop working (the old row is REPLACED, the table's one allowed change). Limits: one code a minute per
   *  sign-up, the door's 3 emails an hour per address (shared with sign-up), the per-IP limit. Unknown, used, expired or
   *  ended-by-wrong-codes tokens are verify's one 404. The answer carries the new token, for the page's memory only. */
  resend(body: unknown, ip: string) { return asBypass("platform.firms.signup", () => this.resendDoor(body, ip)); }
  private async resendDoor(body: unknown, ip: string) {
    this.ready();
    this.limit(`resend:${ip}`, this.limits.resendPerIp);
    const { token } = parse(ResendBody, body, (e) => { throw problem(FIELD_ERROR_STATUS, "CHECK_FIELDS", "Check the link", "This link is not complete. Open it again from the email.", { fields: fieldsOf(e) }); });
    const { now, pending } = await this.db.$transaction(async (tx) => {
      const at = await dbNow(tx), row = await tx.platformSignupPending.findUnique({ where: { tokenHash: sha(token) } });
      await touchPlatform(tx, { step: "signup.resend", key: row?.id ?? null });   // PF-12b: the read's firm-less line (the pending id, never the email)
      return { now: at, pending: row };
    });
    if (pending?.outcome === "REPLACED" && pending.expiresAt > now && (await this.newerLive(pending.email, now))) throw problem(404, "REPLACED", "A newer code was sent", REPLACED_WORDS);   // break m2
    if (!pending || pending.usedAt || pending.expiresAt.getTime() - now.getTime() < 60_000 || (this.wrongCodes.get(pending.id) ?? 0) >= WRONG_CODES) throw notFound();
    const since = now.getTime() - pending.createdAt.getTime();
    if (since < RESEND_WAIT_SECONDS * 1000) throw problem(429, "RESEND_TOO_SOON", "Please wait", RESEND_TOO_SOON, { waitSeconds: Math.ceil((RESEND_WAIT_SECONDS * 1000 - since) / 1000) });
    // Review I1: two presses at once (two tabs, a retry) would each email a code and only one could work: the second waits.
    if (this.resending.has(pending.id)) throw problem(429, "RESEND_TOO_SOON", "Please wait", RESEND_TOO_SOON, { waitSeconds: RESEND_WAIT_SECONDS });
    this.resending.add(pending.id);
    try { return await this.resendWork(pending); } finally { this.resending.delete(pending.id); }
  }
  private async resendWork(pending: Prisma.PlatformSignupPendingGetPayload<object>) {
    if (!this.perEmail(pending.email)) throw problem(429, "RESEND_HOUR_LIMIT", "Please wait", RESEND_HOUR_LIMIT, { waitSeconds: this.perEmailWait(pending.email) });   // break m4: the wait, so the page holds the button
    const next = randomBytes(32).toString("base64url");
    // Fresh review N1: a registration the identity provider no longer holds (the local stand-in restarted) is the one 404, never a 500.
    const { subject } = await this.ports.identity.reissue({ subject: pending.identitySubject, email: pending.email, firmName: pending.firmName, link: (code) => `${this.ports.appUrl}/sign-up/verify#token=${next}&code=${code}` }).catch((e: unknown) => { if (e instanceof Error && e.message === "no live registration") throw notFound(); throw e; });
    const made = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`platform_signup:${pending.email}`}))`;
      const at = await dbNow(tx);
      const ended = await tx.platformSignupPending.updateMany({ where: { id: pending.id, usedAt: null, expiresAt: { gt: at } }, data: { usedAt: at, outcome: "REPLACED" } });
      if (ended.count !== 1) return null;   // confirmed, replaced or expired meanwhile: the email just sent carries a code that matches nothing
      const row = await tx.platformSignupPending.create({ data: {
        email: pending.email, firmName: pending.firmName, countryCode: pending.countryCode, planCode: pending.planCode, period: pending.period, webAddress: pending.webAddress, identitySubject: subject,
        termsVersionIds: pending.termsVersionIds, termsAcceptedAt: pending.termsAcceptedAt, tokenHash: sha(next), createdAt: at, expiresAt: pending.expiresAt, signupLinkId: pending.signupLinkId,
      }, select: { id: true } });
      await touchPlatform(tx, { step: "signup.resend", key: row.id });
      return row;
    });
    if (!made) throw notFound();
    const wrong = this.wrongCodes.get(pending.id);
    if (wrong) this.wrongCodes.set(made.id, wrong);
    return { status: "sent", message: RESENT, token: next, waitSeconds: RESEND_WAIT_SECONDS };
  }

  verify(body: unknown, ip: string) { return asBypass("platform.firms.signup", () => this.verifyDoor(body, ip)); }
  private async verifyDoor(body: unknown, ip: string) {
    this.ready();
    this.limit(`verify:${ip}`, this.limits.verifyPerIp);
    // PF-28 part 2c: a link's body that is not { token, code } is a field error (422, named), told by its shape alone (no
    // lookup, so it says nothing about which links exist); the verify page shows its "link closed" words for it.
    const parsed = { data: parse(VerifyBody, body, (e) => { throw problem(FIELD_ERROR_STATUS, "CHECK_FIELDS", "Check the link", "This link is not complete. Open it again from the email.", { fields: fieldsOf(e) }); }) };
    // Lead 15 on #2814: a refused verify (an unknown, used or expired link, too many wrong codes, a wrong code, a plan that
    // is gone) reads our pending register with no firm: one firm-less platform.bypass line (the pending id, else none)
    // in a transaction with the read, before the answer; a line that cannot be written answers 500 and counts nothing.
    const refused = (key: string | null, step = "signup.verify-refused") => this.db.$transaction(async (tx) => { await touchPlatform(tx, { step, key }); });
    const { now, pending } = await this.db.$transaction(async (tx) => {
      const at = await dbNow(tx), row = await tx.platformSignupPending.findUnique({ where: { tokenHash: sha(parsed.data.token) } });
      if (!row || row.usedAt || row.expiresAt <= at || (this.wrongCodes.get(row.id) ?? 0) >= WRONG_CODES) await touchPlatform(tx, { step: "signup.verify-refused", key: row?.id ?? null });   // 5 wrong codes end the link (break m5)
      return { now: at, pending: row };
    });
    if (pending?.outcome === "REPLACED" && pending.expiresAt > now && (await this.newerLive(pending.email, now))) throw problem(404, "REPLACED", "A newer code was sent", REPLACED_WORDS);
    if (!pending || pending.usedAt || pending.expiresAt <= now) throw notFound();
    if ((this.wrongCodes.get(pending.id) ?? 0) >= WRONG_CODES) throw notFound();
    if (!(await this.ports.identity.confirm({ subject: pending.identitySubject, code: parsed.data.code }))) {
      await refused(pending.id);
      if (this.wrongCodes.size > 50_000) this.wrongCodes.clear();   // links last 24 hours; the cap is per process
      this.wrongCodes.set(pending.id, (this.wrongCodes.get(pending.id) ?? 0) + 1);
      throw problem(FIELD_ERROR_STATUS, "CODE_WRONG", "Check the code", "That code is not the one we sent. Type the 6 digits from the email.", { fields: { code: "That code is not the one we sent." } });
    }
    const existing = await this.knownAccount(pending.email);
    if (existing) { await touchFirms(this.db, [existing]); throw problem(409, "ACCOUNT_EXISTS", "Sign in instead", ALREADY); }   // PF-12b: that firm's line, then the refusal
    const plan = await this.db.platformPlan.findFirst({ where: { code: pending.planCode, active: true } });
    if (!(await openForSignUp(this.db, pending.countryCode))) { await refused(pending.id); throw closedSince(); }   // SA1-COUNTRY: closed since the form
    if (!plan) { await refused(pending.id); throw problem(409, "PLAN_GONE", "Choose a plan again", "The plan you chose is no longer offered. Sign up again and choose one of the plans shown."); }   // break m7
    // PF-5cog: the provider's user, only now (the code, the account, the country and the plan all passed); outside any
    // transaction (re-review 2 M1 of #2814). A repeat or a double submit reuses the user (no second pool user); the
    // transaction below then makes one firm, and the loser of a double submit gets the one 404.
    // Break B2: a private link used or expired since the form is refused before the provider is asked (no stray pool user).
    if (pending.signupLinkId && !(await this.db.platformSignupLink.findFirst({ where: { id: pending.signupLinkId, usedAt: null, expiresAt: { gt: now } }, select: { id: true } }))) { await refused(pending.id, "signup.verify-link-gone"); throw linkGone(); }
    const provided: { subject: string; needsPassword: boolean; passwordKept?: boolean } = this.ports.identity.provision ? await this.ports.identity.provision({ subject: pending.identitySubject, email: pending.email }) : { subject: pending.identitySubject, needsPassword: false };
    const made = await this.db.$transaction(async (tx) => {
      const used = await tx.platformSignupPending.updateMany({ where: { id: pending.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now, outcome: "VERIFIED" } });
      if (used.count !== 1) throw notFound();   // a double submit makes one firm (the row's lock orders the two)
      const firm = await tx.platformFirm.create({ data: { key: `${slug(pending.firmName)}-${randomBytes(4).toString("hex")}`, operatingName: pending.firmName, countryCode: pending.countryCode, status: "PROVISIONING", ownerEmail: pending.email, contactEmail: pending.email, billingEmail: pending.email } });
      await touchFirm(tx, firm.id);   // PF-12b: the new firm's platform.bypass line, in the transaction that creates it
      // R1.90: a sign-up from a private link uses the link once, with its firm, here (PF-3's trigger refuses a second use);
      // a link used or expired since the form was sent leaves nothing made (the one 404).
      if (pending.signupLinkId && (await tx.platformSignupLink.updateMany({ where: { id: pending.signupLinkId, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now, firmId: firm.id } })).count !== 1) throw LINK_GONE;
      await this.ports.audit.record(tx, { firmId: firm.id, actor: ACTOR, action: "firm.created", entity: "platform_firm", entityKey: firm.id, summary: pending.signupLinkId ? "Firm created by invited sign-up, from a private link (setting up)" : "Firm created by self-serve sign-up (setting up)", detail: { status: "PROVISIONING", country: pending.countryCode },
        before: null, after: { key: firm.key, operatingName: firm.operatingName, countryCode: firm.countryCode, status: firm.status, ownerEmail: firm.ownerEmail, contactEmail: firm.contactEmail, billingEmail: firm.billingEmail } });
      const owner = await tx.platformStaff.create({ data: { firmId: firm.id, email: pending.email, displayName: pending.email.split("@")[0], identitySubject: provided.subject } });
      await tx.platformRoleGrant.create({ data: { firmId: firm.id, staffId: owner.id, role: "OWNER", grantedBy: ACTOR, grantedAt: now } });
      // PF-6m2 (break F4; PF-6b rule (2)): the first Owner's money keys are logged like any other grant, in this transaction.
      await writeMoneyKeysGranted(tx, { firmId: firm.id, firmKey: firm.key, actor: "system:signup", staffId: owner.id, roles: ["OWNER"] });
      await this.ports.audit.record(tx, { firmId: firm.id, actor: ACTOR, action: "platform.staff.owner_created", entity: "platform_staff", entityKey: owner.id, summary: "The person who signed up is the firm's Owner", detail: { staffId: owner.id }, before: null, after: { email: owner.email, displayName: owner.displayName, roles: ["OWNER"] } });
      for (const versionId of pending.termsVersionIds) await tx.platformTermsAcceptance.create({ data: { firmId: firm.id, staffId: owner.id, versionId, acceptedAt: pending.termsAcceptedAt } });
      await this.ports.audit.record(tx, { firmId: firm.id, actor: ACTOR, action: "platform.terms.accepted", entity: "platform_terms_acceptance", entityKey: owner.id, summary: "The Owner's acceptance of the current terms recorded", detail: { staffId: owner.id, versions: pending.termsVersionIds.length }, before: null, after: { versionIds: pending.termsVersionIds, acceptedAt: pending.termsAcceptedAt.toISOString() } });
      // The trial's end is stored from the start (QA-481): the plan's days from now; Stripe's own end replaces it when the
      // trial's Checkout completes (billing/webhook.ts).
      const trialEndsAt = new Date(now.getTime() + plan.trialDays * 86_400_000);
      const sub = await tx.platformSubscription.create({ data: { firmId: firm.id, planId: plan.id, status: "TRIAL", trialEndsAt, billingPeriod: pending.period } });   // PF-5 part 3: the period is stored, not only audited
      await this.ports.audit.record(tx, { firmId: firm.id, actor: ACTOR, action: "platform.subscription.created", entity: "platform_subscription", entityKey: sub.id, summary: `Trial subscription on ${plan.name}, ${pending.period.toLowerCase()}`, detail: { plan: plan.code, period: pending.period, trialEndsAt: trialEndsAt.toISOString() }, before: null, after: { plan: plan.code, period: pending.period, status: sub.status, trialEndsAt: trialEndsAt.toISOString() } });
      await tx.moduleEvent.create({ data: { firmId: firm.id, type: EVENT.FIRM_CREATED, subjectId: firm.id, payload: { firmId: firm.id } } });   // last (m8)
      return { firm, owner, sub };
    }).catch(async (e) => { if (e !== LINK_GONE) throw e; await refused(pending.id, "signup.verify-link-gone"); throw linkGone(); });
    const checkout = await this.startTrial(made.firm, made.sub.id, plan, made.sub.billingPeriod).catch(() => null);   // PF-5 part 3: the stored period picks the price
    // PF-5cog: an Owner whose password this app copy does not hold (another copy took the sign-up, or a restart) chooses
    // one through PF-4bs's set-password link (sealed, 60 minutes); they proved the email with the code just now.
    // The link is also emailed (a closed tab never locks the Owner out); a link that cannot be made never answers "Sign
    // in" (review round 1, finding 1): the Owner signs up again with the same email and gets one by email.
    const setPasswordUrl = provided.needsPassword ? await this.mailSetPassword(made.firm.key, made.firm.operatingName, pending.email) : null;
    const needs = provided.needsPassword ? (setPasswordUrl ? { setPasswordUrl } : { passwordNeeded: true, next: SIGN_UP_AGAIN }) : provided.passwordKept ? { passwordKept: true, next: PASSWORD_KEPT } : {};
    return { firmKey: made.firm.key, status: "PROVISIONING", ownerStaffId: made.owner.id, checkoutUrl: checkout?.url ?? null, ...(checkout ? {} : { next: "Sign in to finish starting your free trial." }), ...needs };
  }

  /** PF-5cog: a set-password link (PF-4bs's sealed hand-off, 60 minutes) made and emailed as a platform account email;
   *  its path for the page, or null when it could not be made or sent (never thrown: the firm is already made). */
  private async mailSetPassword(firmKey: string, firmName: string, email: string): Promise<string | null> {
    if (!this.ports.identity.handOff) return null;
    try {
      const url = await this.ports.identity.handOff(firmKey, email);
      const name = firmName.replace(/[\r\n]+/g, " ").slice(0, 120);
      await this.ports.mail.send({ platformAccount: true, to: email, replyTo: "no-reply@expatready.com", subject: `Set your password for ${name}`.slice(0, 200), text: `Your email is confirmed and ${name} is set up on ExpatReady.\nChoose your password here: ${this.ports.appUrl}${url}\nThis link works for 60 minutes. If it has expired, sign up again with this email and we will send a new one.`, class: "TRANSACTIONAL", templateKey: "platform.signup.set_password" });
      return url;
    } catch (e) { console.warn(`[sign-up] set-password link not sent: ${e instanceof Error ? e.name : "error"}`); return null; }
  }

  /** The Stripe customer and the no-card trial's Checkout (after the firm's commit; a failure leaves the firm setting up). */
  private async startTrial(firm: { id: string; operatingName: string; contactEmail: string }, subId: string, plan: { stripeMonthlyPrice: string | null; stripeYearlyPrice: string | null; trialDays: number }, period: "MONTHLY" | "YEARLY") {
    const priceId = period === "YEARLY" ? plan.stripeYearlyPrice : plan.stripeMonthlyPrice;
    if (!priceId) return null;
    // The customer we stored wins: Stripe keeps an idempotency key about 24 hours only (review minor).
    const had = (await this.db.platformSubscription.findFirst({ where: firmScope(firm.id, { id: subId }), select: { stripeCustomerId: true } }))?.stripeCustomerId;
    const customerId = had ?? (await this.ports.billing.ensureCustomer({ firmId: firm.id, email: firm.contactEmail, name: firm.operatingName })).customerId;
    if (!had) await this.db.$transaction(async (tx) => {
      await tx.platformSubscription.updateMany({ where: firmScope(firm.id, { id: subId, stripeCustomerId: null }), data: { stripeCustomerId: customerId } });
      await this.ports.audit.record(tx, { firmId: firm.id, actor: ACTOR, action: "platform.subscription.customer_linked", entity: "platform_subscription", entityKey: subId, summary: "The firm's billing customer was created", detail: { customerId }, before: { stripeCustomerId: null }, after: { stripeCustomerId: customerId } });
    });
    return this.ports.billing.startTrialCheckout({ firmId: firm.id, customerId, priceId, trialDays: plan.trialDays, successUrl: `${this.ports.appUrl}/sign-up/trial-started`, cancelUrl: `${this.ports.appUrl}/sign-up/trial` });
  }

  /** Removes the expired pending sign-ups (used or not). */
  async purgeExpired(): Promise<number> {
    // PF-12b part 3: on its bypass use, the purge's one platform.bypass line is written in the same transaction (fail-closed).
    return this.db.$transaction(async (tx) => { await touchPlatform(tx); return (await tx.platformSignupPending.deleteMany({ where: { expiresAt: { lte: await dbNow(tx) } } })).count; });
  }

  /** The firm of a staff member or firm contact with this email (an account exists), else null. */
  private async knownAccount(email: string, db: Tx | PrismaClient = this.db): Promise<string | null> {
    const staff = await db.platformStaff.findFirst({ where: { email }, select: { firmId: true } });
    if (staff) return staff.firmId;
    return (await db.platformFirm.findUnique({ where: { contactEmail: email }, select: { id: true } }))?.id ?? null;
  }

  private limit(key: string, max: number) {
    const now = this.ports.clock.now().getTime(), since = now - this.limits.windowMinutes * 60_000;
    const list = (this.hits.get(key) ?? []).filter((t) => t > since);
    if (list.length >= max) { this.hits.set(key, list); throw problem(429, "TOO_MANY", "Please wait", "Too many tries from here. Wait a few minutes and try again."); }
    list.push(now); this.hits.set(key, list);
    if (this.hits.size > 50_000) for (const [k, v] of this.hits) if (!v.some((t) => t > since)) this.hits.delete(k);
  }

  /** The form's load stamp `<ms>.<hmac>`: a form sent sooner than minFillSeconds after it, older than 2 hours, or not ours, fails. */
  stamp(at: Date): string { const ms = String(at.getTime()); return `${ms}.${createHmac("sha256", this.formKey).update(`signup:${ms}`).digest("base64url")}`; }
  /** The stamp's age in milliseconds, or null when it is not ours or older than 2 hours. */
  private stampAge(stamp: string): number | null {
    const [ms, mac, extra] = stamp.split(".");
    if (!/^\d{1,15}$/.test(ms ?? "") || !mac || extra !== undefined) return null;
    const want = Buffer.from(this.stamp(new Date(Number(ms))).split(".")[1]), have = Buffer.from(mac);
    const age = this.ports.clock.now().getTime() - Number(ms);
    return want.length === have.length && timingSafeEqual(want, have) && age >= 0 && age <= 2 * 3600_000 ? age : null;
  }

  /** CL-AD2 break round 2 N1: "open the newest email" only while that newer sign-up can still be confirmed (live, not ended
   *  by wrong codes); otherwise the replaced link gets the one 404, whose page offers a new link. */
  private async newerLive(email: string, now: Date): Promise<boolean> {
    const live = await this.db.platformSignupPending.findFirst({ where: { email, usedAt: null, expiresAt: { gt: now } }, select: { id: true } });
    return !!live && (this.wrongCodes.get(live.id) ?? 0) < WRONG_CODES;
  }

  /** CL-AD2 break m4: seconds until this address may be sent another email (its oldest email this hour turns an hour old). */
  private perEmailWait(email: string): number {
    const now = this.ports.clock.now().getTime(), list = (this.mailsTo.get(email) ?? []).filter((t) => t > now - 3600_000);
    return list.length ? Math.max(1, Math.ceil((Math.min(...list) + 3600_000 - now) / 1000)) : 1;
  }

  private perEmail(email: string): boolean {
    const now = this.ports.clock.now().getTime(), list = (this.mailsTo.get(email) ?? []).filter((t) => t > now - 3600_000);
    if (list.length >= MAILS_PER_EMAIL_HOUR) return false;
    list.push(now); this.mailsTo.set(email, list);
    if (this.mailsTo.size > 50_000) for (const [k, v] of this.mailsTo) if (!v.some((t) => t > now - 3600_000)) this.mailsTo.delete(k);
    return true;
  }

}
