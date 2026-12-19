// PF-5cog (R1.1; founder P-1051, 17 Dec; shaped on #7501): self-serve sign-up on a server whose staff sign in with Amazon
// Cognito (PLATFORM_IDENTITY=cognito: staging, production), on SignUpIdentity beside the local stand-in.
//   * register makes no Cognito user. It sends our own verification email through the app's MailPort (MessagesMail:
//     `platform.signup.verification`, a platform account email, as LocalSignUp does; SES on staging) and returns a
//     subject that carries the code's salted hash and its end: the door stores it on the pending row (identity_subject),
//     so any app copy, or one restarted since, confirms the code. The code itself is never stored.
//   * confirm checks the code against that hash, in constant time, until its end (24 hours). Nothing in Cognito changes.
//   * provision, called by the door after the code and its own checks pass: AdminCreateUser (MessageAction SUPPRESS, the
//     email marked verified) through PF-4bc's IdentityAdminPort, which reuses the user an earlier try made
//     (UsernameExistsException → AdminGetUser), so a repeat makes no second pool user; then AdminSetUserPassword
//     (Permanent) with the password the person chose, while the user still waits for one (FORCE_CHANGE_PASSWORD).
//   * The password goes to Cognito only (P-566): it waits for the code in this app copy's memory, never in a table, a log
//     line, an audit line or an answer, and is dropped once set or after 24 hours. A copy that does not hold it (the other
//     of two copies, or a restart) still makes the user and the firm; the door then shows and emails the Owner PF-4bs's
//     set-password link (the sealed 60-minute code invited staff use), and signing up again while the account still waits
//     for a password emails a fresh one (review round 1, finding 1), so the sign-up never dead-ends.
// The Owner then signs in through our door and sets up the authenticator app at the first sign-in, as invited staff do.
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { MailPort } from "../../../../ports/mail.ts";
import { PASSWORD_RULE_WORDS, passwordBreaksRule, type IdentityAdminPort } from "../identity/session/provider.ts";
import { newCodeText, type SignUpIdentity } from "./signup-identity.ts";

const DAY = 24 * 60 * 60 * 1000;
const PREFIX = "cognito-signup:v1";
const HELD_MAX = 10_000;
/** `cognito-signup:v1:<id>:<until ms>:<salt>:<sha256(salt:code)>` (the pending row's identity_subject). */
const SUBJECT = /^cognito-signup:v1:([0-9a-f]{32}):(\d{13}):([0-9a-f]{32}):([0-9a-f]{64})$/;
const codeHash = (salt: string, code: string) => createHash("sha256").update(`${salt}:${code}`).digest("hex");

export class CognitoSignUp implements SignUpIdentity {
  readonly via = "cognito" as const;
  /** The chosen password, by registration id, until the code is confirmed in this copy (never written anywhere). */
  private readonly held = new Map<string, { password: string; until: number }>();
  constructor(private readonly admin: Pick<IdentityAdminPort, "createUser" | "passwordState" | "setFirstPassword" | "handOff">, private readonly now: () => Date, private readonly mail: MailPort) {}

  /** The pool's password policy, checked before any email is sent, so the person mends it on the form (PF-4bs's words). */
  passwordProblem(password: string): string | null { return passwordBreaksRule(password) ? PASSWORD_RULE_WORDS : null; }

  async register(input: { email: string; password: string; firmName: string; link: (code: string) => string }) {
    const id = randomBytes(16).toString("hex"), salt = randomBytes(16).toString("hex");
    const code = String(randomInt(1_000_000)).padStart(6, "0"), now = this.now().getTime(), until = now + DAY;
    const subject = `${PREFIX}:${id}:${until}:${salt}:${codeHash(salt, code)}`;
    for (const [k, v] of this.held) if (v.until <= now) this.held.delete(k);
    if (this.held.size >= HELD_MAX) this.held.delete(this.held.keys().next().value!);   // oldest first: that person gets the set-password link
    this.held.set(id, { password: input.password, until });
    const text = `Someone asked to sign up "${input.firmName}" with this email address.\nYour verification code is ${code}.\nOr open this link to confirm: ${input.link(code)}\nThe code lasts 24 hours. If you did not ask for this, ignore this email: nothing is set up without the code.`;
    // Sent before the door stores its pending row (LocalSignUp's order, review m1 of #2456): a store that then fails
    // leaves a link that answers "not valid any more", and the person signs up again.
    await this.mail.send({ platformAccount: true, to: input.email, replyTo: "no-reply@expatready.com", subject: "Your ExpatReady verification code", text, class: "TRANSACTIONAL", templateKey: "platform.signup.verification", idempotencyKey: `signup:${PREFIX}:${id}` });
    return { subject };
  }

  /** CL-AD2 (QA-1428): a new code for the same registration id (so the held password stays), with a new salt; the
   *  code's end stays the registration's. The old subject's code no longer matches the new subject. */
  async reissue(input: { subject: string; email: string; firmName: string; link: (code: string) => string }) {
    const m = SUBJECT.exec(input.subject);
    if (!m || Number(m[2]) <= this.now().getTime()) throw new Error("no live registration");
    const salt = randomBytes(16).toString("hex"), code = String(randomInt(1_000_000)).padStart(6, "0");
    const subject = `${PREFIX}:${m[1]}:${m[2]}:${salt}:${codeHash(salt, code)}`;
    await this.mail.send({ platformAccount: true, to: input.email, replyTo: "no-reply@expatready.com", subject: "Your new ExpatReady verification code", text: newCodeText(input.firmName, code, input.link(code)), class: "TRANSACTIONAL", templateKey: "platform.signup.verification", idempotencyKey: `signup:${PREFIX}:${m[1]}:${salt}` });
    return { subject };
  }

  async confirm(input: { subject: string; code: string }) {
    const m = SUBJECT.exec(input.subject);
    if (!m || !/^\d{6}$/.test(input.code) || Number(m[2]) <= this.now().getTime()) return false;
    return timingSafeEqual(Buffer.from(m[4], "hex"), Buffer.from(codeHash(m[3], input.code), "hex"));
  }

  async provision(input: { subject: string; email: string }) {
    const m = SUBJECT.exec(input.subject);
    if (!m) throw new Error("not a Cognito sign-up subject");
    const { subject } = await this.admin.createUser(input.email);
    const who = { staffId: "", subject, email: input.email };
    const state = await this.admin.passwordState(who);
    const held = this.held.get(m[1]);
    // Not waiting for a password: a repeat of this sign-up (its password set already, nothing held), or a pool user that
    // already had a password of its own (break B2): that one stays, and the door says so (never a silent "Sign in").
    if (!state.pending) { const kept = !!held; this.held.delete(m[1]); return { subject, needsPassword: false, ...(kept ? { passwordKept: true } : {}) }; }
    if (!held || held.until <= this.now().getTime()) return { subject, needsPassword: true };
    try { await this.admin.setFirstPassword(who, held.password); }
    catch {
      // Refused (its rule, or a race with another tab that set it first): ask again, so the answer is the account's own.
      const now = await this.admin.passwordState(who).catch(() => ({ pending: true }));
      if (!now.pending) this.held.delete(m[1]);
      return { subject, needsPassword: now.pending };
    }
    this.held.delete(m[1]);
    return { subject, needsPassword: false };
  }

  /** Whether the person's pool user still waits for a first password (a sign-up finished on the other app copy whose
   *  link was lost): the door then emails a fresh set-password link instead of "already have an account". */
  async passwordPending(u: { subject: string | null; email: string }) {
    try { return (await this.admin.passwordState({ staffId: "", subject: u.subject, email: u.email })).pending; } catch { return false; }
  }

  async handOff(firmKey: string, email: string) { return (await this.admin.handOff(firmKey, email)).url; }

  /** Tests: whether this copy still holds a password for the pending sign-up `subject` names (never the password). */
  holds(subject: string) { const m = SUBJECT.exec(subject); return !!m && this.held.has(m[1]); }
}
