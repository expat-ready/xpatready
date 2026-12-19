// PF-5 part 1: the identity provider's side of self-serve sign-up (P-566). The person's password goes here and nowhere
// else: never into our tables, a log line, an audit line or an answer. The provider registers the person and sends its
// own verification email (a code, and our page's link with the code filled in); we only confirm the code.
//   * LocalSignUp: the local stand-in (PLATFORM_IDENTITY=local, never in test or production), mirroring Cognito's user-pool
//     sign-up: it keeps a hash of the code for 24 hours and the emails it sent in memory, and forgets the password.
//     PF-5v part 2 (QA-481): given a MailPort (the running app's MessagesMail), it also sends the email as a platform
//     account message (PF-19p: no firm yet) through the one send path, so a person reads it in the demo inbox
//     (GET /api/demo/platform-inbox) and can confirm the sign-up; without one (unit tests) it only keeps it in memory.
//   * CognitoSignUp (cognito-signup.ts, PF-5cog): our own verification email, the code's hash on the pending row, and the
//     pool user made only after the code (AdminCreateUser SUPPRESS + AdminSetUserPassword), on the same interface.
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import type { MailPort } from "../../../../ports/mail.ts";

export type SignUpMail = { to: string; subject: string; text: string; sentAt: Date };

export interface SignUpIdentity {
  readonly via: "local" | "cognito";
  /** Registers the person and sends the provider's verification email; `link(code)` is our page's link with the code. */
  register(input: { email: string; password: string; firmName: string; link: (code: string) => string }): Promise<{ subject: string }>;
  /** CL-AD2 (QA-1428): a new code for the same registration, emailed with `link(code)`; the old code stops working. The
   *  returned subject replaces the pending row's (the code's end stays the registration's: a new code never extends it). */
  reissue(input: { subject: string; email: string; firmName: string; link: (code: string) => string }): Promise<{ subject: string }>;
  /** Whether `code` is the one the email carried (and is still valid). */
  confirm(input: { subject: string; code: string }): Promise<boolean>;
  /** PF-5cog: the provider's own password rule, checked on the form before any email (null: the password is fine). */
  passwordProblem?(password: string): string | null;
  /** PF-5cog: after a confirmed code and the door's checks, the provider's user for the person (Cognito: the pool user,
   *  made once; a repeat reuses it), and whether they still have to choose a password. Absent (local): the registration's
   *  subject is the Owner's. */
  provision?(input: { subject: string; email: string }): Promise<{ subject: string; needsPassword: boolean; passwordKept?: boolean }>;
  /** PF-5cog: the set-password link for an Owner who still has to choose a password (PF-4bs's hand-off). */
  handOff?(firmKey: string, email: string): Promise<string>;
  /** PF-5cog: whether this person's provider account still waits for a first password (null subject: look up by email). */
  passwordPending?(u: { subject: string | null; email: string }): Promise<boolean>;
}

/** CL-AD2: the new-code email's words (local and Cognito alike). */
export const newCodeText = (firmName: string, code: string, link: string) => `You asked for a new code to sign up "${firmName}" with this email address.\nYour new verification code is ${code}.\nOr open this link to confirm: ${link}\nOnly this newest code works: any code we sent before no longer does. If you did not ask for this, ignore this email: nothing is set up without the code.`;
const hash = (s: string) => createHash("sha256").update(s).digest();
const DAY = 24 * 60 * 60 * 1000;

export class LocalSignUp implements SignUpIdentity {
  readonly via = "local" as const;
  private readonly codes = new Map<string, { hash: Buffer; until: number }>();
  private readonly mails: SignUpMail[] = [];
  constructor(private readonly now: () => Date, private readonly mail?: MailPort) {}

  async register(input: { email: string; password: string; firmName: string; link: (code: string) => string }) {
    const subject = `local-signup:${hash(`${input.email}:${randomInt(2 ** 47)}`).toString("hex").slice(0, 32)}`;
    const code = String(randomInt(1_000_000)).padStart(6, "0");
    this.codes.set(subject, { hash: hash(code), until: this.now().getTime() + DAY });
    const mail = { to: input.email, subject: "Your ExpatReady verification code", text: `Someone asked to sign up "${input.firmName}" with this email address.\nYour verification code is ${code}.\nOr open this link to confirm: ${input.link(code)}\nThe code lasts 24 hours. If you did not ask for this, ignore this email: nothing is set up without the code.` };
    this.mails.push({ ...mail, sentAt: this.now() });
    // Keyed by this registration (a new sign-up is a new registration and a new email). The email is sent before the
    // door stores its pending sign-up, as Cognito's SignUp sends its own; if that store then fails, the link answers
    // "not valid any more" and the person signs up again (review m1 of #2456; Cognito's adapter keeps the same order).
    if (this.mail) await this.mail.send({ platformAccount: true, ...mail, replyTo: "no-reply@expatready.com", class: "TRANSACTIONAL", templateKey: "platform.signup.verification", idempotencyKey: `signup:${subject}` });
    return { subject };
  }

  /** CL-AD2: a new code under a new subject (as Cognito's: only the pending row's subject decides which code works; the
   *  door ends the old row, so its code stops working); its end is unchanged. */
  async reissue(input: { subject: string; email: string; firmName: string; link: (code: string) => string }) {
    const had = this.codes.get(input.subject);
    if (!had || had.until <= this.now().getTime()) throw new Error("no live registration");
    const code = String(randomInt(1_000_000)).padStart(6, "0");
    const subject = `local-signup:${hash(`${input.email}:${randomInt(2 ** 47)}`).toString("hex").slice(0, 32)}`;
    this.codes.set(subject, { hash: hash(code), until: had.until });
    const mail = { to: input.email, subject: "Your new ExpatReady verification code", text: newCodeText(input.firmName, code, input.link(code)) };
    this.mails.push({ ...mail, sentAt: this.now() });
    if (this.mail) await this.mail.send({ platformAccount: true, ...mail, replyTo: "no-reply@expatready.com", class: "TRANSACTIONAL", templateKey: "platform.signup.verification", idempotencyKey: `signup:${subject}` });
    return { subject };
  }

  async confirm(input: { subject: string; code: string }) {
    const c = this.codes.get(input.subject);
    if (!c || c.until <= this.now().getTime() || !/^\d{6}$/.test(input.code)) return false;
    return timingSafeEqual(c.hash, hash(input.code));
  }

  /** The verification emails sent (the stand-in's inbox; tests and the local demo read it). */
  get sent(): SignUpMail[] { return this.mails.map((m) => ({ ...m, sentAt: new Date(m.sentAt) })); }
}
