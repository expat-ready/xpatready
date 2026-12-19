// PF-4b: the identity provider's admin side, beside PF-4's IdentityPort: create a user with its own email suppressed (AWS
// AdminCreateUser: "Set to SUPPRESS to suppress sending the message", read 15 Nov 2026), the set-password hand-off,
// two-step state and reset, sign-out everywhere, a sign-in code → who. `local`: in memory (PLATFORM_IDENTITY=local only);
// `cognito`: PF-4bc, Amazon Cognito's admin API through @aws-sdk/client-cognito-identity-provider (PF-Lc gate, #1820),
// signed by the task's role; CI and lanes answer it from recorded shapes through the SDK's `requestHandler`, never the network.
import { AdminCreateUserCommand, AdminGetUserAuthFactorsCommand, AdminGetUserCommand, AdminSetUserMFAPreferenceCommand, AdminSetUserPasswordCommand, AdminUserGlobalSignOutCommand,
  CognitoIdentityProviderClient, type CognitoIdentityProviderClientConfig } from "@aws-sdk/client-cognito-identity-provider";
import { randomBytes, randomUUID } from "node:crypto";
import { SecretRefused, type SecretBoxPort } from "../../../../../ports/secret-box.ts";
import { problem } from "../keys.ts";
import type { IdentityConfig } from "../port.ts";

export const IDENTITY_ADMIN_PORT = Symbol("IdentityAdminPort");
/** A person as the provider knows them: our staff id, the provider's subject (Cognito `sub`) when known, the email. */
export type ProviderUser = { staffId: string; subject: string | null; email: string };
/** Two-step state from the provider: `TOTP` (authenticator app), `PASSKEY` (with user verification, replacing password
 *  plus second step), or null: not set up yet (they set it up at their next sign-in; the pool requires it). */
export type TwoStep = { method: "TOTP" | "PASSKEY" | null };
/** Where the invitee goes next: the provider's page to set a password (local: our callback with a one-time code). */
export type HandOff = { kind: "set-password"; url: string };

export interface IdentityAdminPort {
  readonly via: "local" | "cognito";
  /** Creates the provider user with the provider's own email suppressed, or reuses the one an earlier, rolled-back
   *  accept left (Cognito: AdminCreateUser's UsernameExistsException → AdminGetUser); returns its subject. */
  createUser(email: string): Promise<{ subject: string }>;
  handOff(firmKey: string, email: string): Promise<HandOff>;
  twoStep(u: ProviderUser): Promise<TwoStep>;
  resetTwoStep(u: ProviderUser): Promise<void>;
  signOutEverywhere(u: ProviderUser): Promise<void>;
  /** A sign-in code from the hand-off → who it is for. Local: one use, 5 minutes. Cognito (PF-4bs part 4): sealed, 60
   *  minutes, not used up here: the person's FORCE_CHANGE_PASSWORD state, read under an advisory lock, is the one-use proof. */
  redeem(code: string): Promise<{ firmKey: string; email: string }>;
  /** PF-4bs part 4: the first password of a person who has none yet (Cognito: AdminGetUser must say FORCE_CHANGE_PASSWORD,
   *  else 401 SIGN_IN_CODE_REFUSED; then AdminSetUserPassword Permanent). A password the pool's policy refuses: 422
   *  PASSWORD_RULE with the rule's words. */
  setFirstPassword(u: ProviderUser, password: string): Promise<void>;
  /** PF-4bs part 4: the address the provider holds for the person and whether they still have to set a password (null
   *  email: the provider has nobody for them). Cognito: 409 SIGN_IN_ACCOUNT_MISMATCH when its address differs from ours. */
  passwordState(u: ProviderUser): Promise<{ email: string | null; pending: boolean }>;
}

/** PF-4bs part 4: the staff pool's password policy as words (deploy/cdk/lib/service.ts, `passwordPolicy`, Sample), checked
 *  here before the provider is asked, and given again when the provider refuses a password. */
export const PASSWORD_RULE_WORDS = "Use 12 to 256 characters, with an upper-case letter, a lower-case letter and a digit, and no space at the start or end.";
export const passwordBreaksRule = (p: string) => p.length < 12 || p.length > 256 || !/[A-Z]/.test(p) || !/[a-z]/.test(p) || !/[0-9]/.test(p) || p.trim() !== p;
export const passwordRule = (): never => problem(422, "Choose another password", PASSWORD_RULE_WORDS, { code: "PASSWORD_RULE" });
/** PF-4bs part 4: how long an emailed set-password code works (concept r3 §3: it travels by email). */
export const SET_PASSWORD_CODE_MS = 60 * 60_000;
/** The set-password code's owner in the secret box: its own purpose, so a sign-in attempt never opens as one (concept N2). */
const CODE_OWNER = { firmId: "00000000-0000-0000-0000-000000000000", purpose: "set-password-code" } as const;

const CODE_MS = 5 * 60_000;
const refusedCode = (): never => problem(401, "Sign in again", "This sign-in link has been used or has expired. Sign in again.", { code: "SIGN_IN_CODE_REFUSED" });

/** The hand-off's one-time sign-in codes (5 minutes, one use), kept in this process's memory: both adapters use it. */
class OneTimeCodes {
  private readonly codes = new Map<string, { firmKey: string; email: string; until: number }>();
  constructor(private readonly now: () => number) {}
  issue(firmKey: string, email: string): HandOff {
    const code = randomBytes(32).toString("base64url");
    this.codes.set(code, { firmKey, email, until: this.now() + CODE_MS });
    return { kind: "set-password", url: `/sign-in/callback#code=${code}` };   // the page posts the code to POST /api/platform/session/callback
  }
  take(code: unknown): { firmKey: string; email: string; until: number } {
    const c = typeof code === "string" ? this.codes.get(code) : undefined;
    if (!c) return refusedCode();
    this.codes.delete(code as string);
    if (c.until <= this.now()) return refusedCode();
    return { firmKey: c.firmKey, email: c.email, until: c.until };
  }
}

export class LocalIdentityAdmin implements IdentityAdminPort {
  readonly via = "local" as const;
  private readonly users = new Map<string, string>();               // subject → email
  private readonly reset = new Set<string>();                       // staff ids whose second step was reset
  private readonly pending = new Set<string>();                     // subjects with no password yet (FORCE_CHANGE_PASSWORD)
  private readonly passwords = new Map<string, string>();           // email → the password set at the callback (this process only)
  private readonly codes: OneTimeCodes;
  /** Sign-outs the stand-in received (the provider's refresh tokens end; our revocation row ends the access token). */
  readonly signedOut: string[] = [];
  constructor(now: () => number) { this.codes = new OneTimeCodes(now); }

  async createUser(email: string) {
    const had = [...this.users].find(([, e]) => e === email);
    if (had) return { subject: had[0] };
    const subject = `local-${randomUUID()}`;
    this.users.set(subject, email);
    this.pending.add(subject);
    return { subject };
  }
  private subjectOf(u: ProviderUser) { const e = u.email.toLowerCase(); return u.subject && this.users.get(u.subject)?.toLowerCase() === e ? u.subject : [...this.users].find(([, x]) => x.toLowerCase() === e)?.[0] ?? null; }
  async setFirstPassword(u: ProviderUser, password: string) {
    const sub = this.subjectOf(u);
    if (!sub || !this.pending.has(sub)) return refusedCode();
    if (passwordBreaksRule(password)) return passwordRule();
    this.pending.delete(sub); this.passwords.set(this.users.get(sub)!.toLowerCase(), password);
  }
  async passwordState(u: ProviderUser) { const sub = this.subjectOf(u); return { email: sub ? this.users.get(sub)!.toLowerCase() : null, pending: !!sub && this.pending.has(sub) }; }
  /** The password a person set at the callback, for the local sign-in stand-in (sign-in.ts LocalSignIn). */
  passwordOf(email: string) { return this.passwords.get(email.toLowerCase()); }
  /** QA-1420: a signed-in person's own new password on the stand-in (change-password.ts checks the current one first). */
  changePassword(email: string, password: string) { this.passwords.set(email.toLowerCase(), password); }
  async handOff(firmKey: string, email: string) { return this.codes.issue(firmKey, email); }
  /** The stand-in signs in with the second step done (PF-4's rule), so a person is set up unless their step was reset. */
  async twoStep(u: ProviderUser): Promise<TwoStep> { return { method: this.reset.has(u.staffId) ? null : "TOTP" }; }
  async resetTwoStep(u: ProviderUser) { this.reset.add(u.staffId); }
  /** TEAM-RESET-TWO-STEP: the local sign-in stand-in asks a reset person to set up again (sign-in.ts LocalSignIn). */
  isReset(staffId: string) { return this.reset.has(staffId); }
  async signOutEverywhere(u: ProviderUser) { this.signedOut.push(u.staffId); }
  async redeem(code: string) { const { firmKey, email } = this.codes.take(code); return { firmKey, email }; }
  /** After a sign-in through the hand-off the person has set up their second step again. */
  enrolled(staffId: string) { this.reset.delete(staffId); }
}

/** The admin calls the adapter makes; the SDK client answers them (tests: through a recorded `requestHandler`). */
type CognitoSend = Pick<CognitoIdentityProviderClient, "send">;
export type CognitoAdminOptions = {
  now?: () => number;
  /** Tests and lanes: the SDK's request handler with recorded answers, and made-up keys (never a real one in a file). */
  requestHandler?: CognitoIdentityProviderClientConfig["requestHandler"];
  credentials?: CognitoIdentityProviderClientConfig["credentials"];
  /** One port call's whole time with Cognito, every request and retry together (default COGNITO_DEADLINE_MS). */
  deadlineMs?: number;
  /** PF-4bs part 4: the box that seals set-password codes (null or absent: handOff answers 503 SIGN_IN_NOT_SET_UP). */
  box?: SecretBoxPort | null;
};
const POOL_ID = /^ca-central-1_[0-9A-Za-z]+$/;
const SUB = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** One port call's whole time with Cognito (break M1): its callers hold a database transaction (session/firm-lock.ts
 *  FIRM_TX: 12 s, covering two bounded lock waits of about 3 s each, these 3 s and the commit). */
export const COGNITO_DEADLINE_MS = 3_000;
const NOT_SET_UP = "SIGN_IN_NOT_SET_UP";
/** Two-step reads (review M2): at most this many Cognito reads at once per server, each under this deadline. */
export const READS_AT_ONCE = 4, READ_DEADLINE_MS = 1_500;
/** A plain counting gate: at most `size` holders; the rest wait in order. */
class Gate {
  private held = 0; private readonly waiting: (() => void)[] = [];
  constructor(private readonly size: number) {}
  /** Resolves true holding a place, or false (holding none) when `signal` ends first. */
  async acquire(signal: AbortSignal): Promise<boolean> {
    if (signal.aborted) return false;
    if (this.held < this.size) { this.held++; return true; }
    return new Promise<boolean>((resolve) => {
      const take = () => { signal.removeEventListener("abort", give); resolve(true); };
      const give = () => { const i = this.waiting.indexOf(take); if (i >= 0) this.waiting.splice(i, 1); resolve(false); };
      this.waiting.push(take); signal.addEventListener("abort", give, { once: true });
    });
  }
  release() { const next = this.waiting.shift(); if (next) next(); else this.held--; }
}
/** Error names a log line may print as they are; any other prints as "OtherError" (break m3: a name is provider text). */
const KNOWN_ERRORS = new Set(["TooManyRequestsException", "LimitExceededException", "AccessDeniedException", "NotAuthorizedException", "ResourceNotFoundException",
  "UnrecognizedClientException", "CredentialsProviderError", "InvalidParameterException", "InternalErrorException", "UserNotFoundException", "UsernameExistsException",
  "InvalidSignatureException", "ExpiredTokenException", "TimeoutError", "AbortError", "RequestTimeout", "UnknownError", "InvalidUserPoolConfigurationException",
  "UserNotConfirmedException", "CredentialsError", "InvalidPasswordException"]);
const NOT_SET_UP_ERRORS = new Set(["AccessDeniedException", "NotAuthorizedException", "ResourceNotFoundException", "UnrecognizedClientException", "CredentialsProviderError", "CredentialsError", "InvalidSignatureException", "ExpiredTokenException", "InvalidUserPoolConfigurationException"]);
type Found = { sub: string; email: string; enabled: boolean; status: string };

/**
 * PF-4bc: the port on Amazon Cognito's admin API (the staff pool; email is the username, `signInAliases: { email: true }`).
 * createUser: AdminCreateUser with `MessageAction: "SUPPRESS"` on every call ("Set to SUPPRESS to suppress sending the
 * message", the SDK's AdminCreateUserRequest), the email marked verified (the invitation link proved it); an existing
 * user (UsernameExistsException, a rolled-back accept) → AdminGetUser, its `sub` (a turned-off one is refused).
 * Before changing anyone (reset, sign-out everywhere) or reading their two-step state, the adapter finds the person:
 * by our stored `sub` and then checks the email matches; a `sub` Cognito no longer has is asked again by email, and a
 * Cognito user under that email with another `sub` is refused (409 SIGN_IN_ACCOUNT_MISMATCH: nothing is changed and
 * nothing is reported done); nobody under either → nothing to end. twoStep: AdminGetUserAuthFactors; TOTP when
 * `SOFTWARE_TOKEN_MFA` is on or `SOFTWARE_TOKEN` is among the configured factors (PF-4bs-2s: verified at sign-in), PASSKEY when a passkey (`WEB_AUTHN`) is also there (passkey MFA needs "at least one other
 * MFA method ... activated", WebAuthnMfaSettingsType), else null. resetTwoStep: AdminSetUserMFAPreference turning the
 * authenticator app off, and passkey MFA off for a person with a passkey ("When activated, ... passkey sign-in is
 * available when MFA is required"; the passkey itself stays: deleting one needs the person's own token). The pool
 * requires two-step sign-in, so the next sign-in asks them to set it up again. signOutEverywhere: AdminUserGlobalSignOut.
 * handOff/redeem (PF-4bs part 4): a code sealed by the secret box, 60 minutes (the pool client has no hosted page,
 * `disableOAuth: true`); redeem asks Cognito that the person is there and enabled and uses nothing up. setFirstPassword
 * and passwordState: AdminGetUser's UserStatus, then AdminSetUserPassword (the callback's one-use proof, concept r3 §3).
 * Every provider error becomes the port's own problem with our words and a code; the SDK's text is never passed on or
 * logged; a log line names the call and a known error's name only. One call's whole time with Cognito: 3 s.
 */
export class CognitoIdentityAdmin implements IdentityAdminPort {
  readonly via = "cognito" as const;
  private readonly client: CognitoSend | null;
  private readonly poolId: string;
  private readonly box: SecretBoxPort | null;
  private readonly now: () => number;
  private readonly notReady: string | null;
  private readonly deadlineMs: number;
  private readonly reads = new Gate(READS_AT_ONCE);
  constructor(config: IdentityConfig["cognito"], o: CognitoAdminOptions = {}) {
    this.poolId = config.userPoolId ?? "";
    this.notReady = !config.userPoolId ? "Staff sign-in is not set up on this server (no Cognito pool is configured)."
      : !POOL_ID.test(config.userPoolId) ? "Staff sign-in is not set up on this server: the Cognito pool must be in ca-central-1." : null;
    this.deadlineMs = o.deadlineMs ?? COGNITO_DEADLINE_MS;
    this.client = this.notReady ? null : new CognitoIdentityProviderClient({
      region: "ca-central-1", maxAttempts: 2,
      ...(o.credentials ? { credentials: o.credentials } : {}),
      requestHandler: o.requestHandler ?? { requestTimeout: this.deadlineMs, connectionTimeout: 1_000 },
    });
    this.box = o.box ?? null;
    this.now = o.now ?? Date.now;
  }

  private ready(): CognitoSend { return this.client ?? problem(503, "Not set up", this.notReady!, { code: NOT_SET_UP }); }
  /** Runs one port call's Cognito requests under one deadline (every request and retry together). */
  private async within<T>(run: (signal: AbortSignal) => Promise<T>, ms = this.deadlineMs): Promise<T> {
    this.ready();
    return run(AbortSignal.timeout(Math.min(ms, this.deadlineMs)));
  }
  private async call<T>(op: string, signal: AbortSignal, run: (c: CognitoSend, o: { abortSignal: AbortSignal }) => Promise<T>, quiet: string[] = []): Promise<T> {
    const client = this.ready();
    try { return await run(client, { abortSignal: signal }); } catch (e) {
      const err = e as { name?: unknown; $metadata?: { httpStatusCode?: number } }, raw = typeof err?.name === "string" ? err.name : "";
      const name = KNOWN_ERRORS.has(raw) ? raw : signal.aborted ? "AbortError" : "OtherError", status = err?.$metadata?.httpStatusCode;
      if (quiet.includes(name)) throw new ProviderSaid(name);
      console.warn(`identity-admin: Cognito ${op} refused (${name}${status ? ` ${status}` : ""})`);
      return mapProviderError(name, status);
    }
  }
  private async get(username: string, signal: AbortSignal): Promise<Found | null> {
    try {
      const u = await this.call("AdminGetUser", signal, (c, o) => c.send(new AdminGetUserCommand({ UserPoolId: this.poolId, Username: username }), o), ["UserNotFoundException"]);
      const email = u.UserAttributes?.find((a) => a.Name === "email")?.Value;
      return { sub: subjectOf(u.UserAttributes), email: typeof email === "string" ? email.toLowerCase() : "", enabled: u.Enabled !== false, status: typeof u.UserStatus === "string" ? u.UserStatus : "" };
    } catch (e) { if (e instanceof ProviderSaid) return null; throw e; }
  }
  /** The person as Cognito has them, matched by our `sub` and the email (break M2); null: Cognito has nobody for them. */
  private async find(u: ProviderUser, signal: AbortSignal): Promise<Found | null> {
    const email = u.email.toLowerCase();
    if (u.subject) {
      const bySub = await this.get(u.subject, signal);
      if (bySub) return bySub.email === email ? bySub : mismatch();
    }
    const byEmail = await this.get(email, signal);
    if (byEmail && u.subject && byEmail.sub !== u.subject) return mismatch();
    return byEmail;
  }

  async createUser(email: string) {
    return this.within(async (signal) => {
      try {
        const out = await this.call("AdminCreateUser", signal, (c, o) => c.send(new AdminCreateUserCommand({
          UserPoolId: this.poolId, Username: email, MessageAction: "SUPPRESS",
          UserAttributes: [{ Name: "email", Value: email }, { Name: "email_verified", Value: "true" }],
        }), o), ["UsernameExistsException"]);
        return { subject: subjectOf(out.User?.Attributes) };
      } catch (e) {
        if (!(e instanceof ProviderSaid)) throw e;
        const had = await this.get(email, signal);
        if (!had) return problem(502, "Sign-in provider error", PROVIDER_WORDS, { code: "SIGN_IN_PROVIDER_ERROR" });
        if (!had.enabled) return problem(409, "Sign-in account turned off", "The sign-in account for this email is turned off. Ask the firm to contact support.", { code: "SIGN_IN_ACCOUNT_DISABLED" });   // break m2
        return { subject: had.sub };
      }
    });
  }
  /** PF-4bs part 4 (concept r3 §3): the code is sealed by the secret box (firm key, email, expiry 60 minutes, a nonce), so
   *  it works on either task and by email; nothing is kept here. */
  async handOff(firmKey: string, email: string): Promise<HandOff> {
    this.ready();
    if (!this.box) return problem(503, "Not set up", "Staff sign-in is not set up on this server yet (no sealing key).", { code: NOT_SET_UP });
    const code = this.box.seal(CODE_OWNER, JSON.stringify({ f: firmKey, e: email.toLowerCase(), x: this.now() + SET_PASSWORD_CODE_MS, n: randomBytes(12).toString("base64url") }));
    return { kind: "set-password", url: `/sign-in/callback#code=${code}` };
  }
  /** A read for the Team list, a person's panel and My account (review M2: one call per person today). One request in the
   *  usual case: by our `sub` alone, without the email check (a read; a corrupted row can show another person's state,
   *  while reset and sign-out on that row are refused). At most READS_AT_ONCE at a time per server, and the 1.5 s deadline
   *  counts the wait in that queue (break R2-M2), so a slow Cognito costs a list about 1.5 s, its rows "unknown". */
  async twoStep(u: ProviderUser): Promise<TwoStep> {
    this.ready();
    const signal = AbortSignal.timeout(Math.min(READ_DEADLINE_MS, this.deadlineMs));   // break R2-M2: the wait in the queue counts
    if (!(await this.reads.acquire(signal))) return mapProviderError("AbortError");    // too long in the queue: unknown, at once
    try {
      return await (async () => {
        if (u.subject) {
          try { return await this.factors(u.subject, signal, ["UserNotFoundException"]); } catch (e) { if (!(e instanceof ProviderSaid)) throw e; }
        }
        const who = await this.find(u, signal);
        return who ? this.factors(who.sub, signal) : { method: null };   // no provider user yet: nothing set up
      })();
    } finally { this.reads.release(); }
  }
  private async factors(sub: string, signal: AbortSignal, quiet: string[] = []): Promise<TwoStep> {
    const f = await this.call("AdminGetUserAuthFactors", signal, (c, o) => c.send(new AdminGetUserAuthFactorsCommand({ UserPoolId: this.poolId, Username: sub }), o), quiet);
    // PF-4bs-2s (R1.5; Desk 22's staging walk, 10 Dec): a person who set up the authenticator app at their first sign-in
    // (MFA_SETUP: AssociateSoftwareToken, then VerifySoftwareToken, which "Marks the user's software token MFA status as
    // 'verified'") has it among ConfiguredUserAuthFactors (`SOFTWARE_TOKEN`, "can only be used as an MFA factor"), while
    // UserMFASettingList lists only "The MFA options that are activated for the user", which the sign-in never sets; the
    // pool still asks them for the code (SDK 3.1161.0 models_0.d.ts and VerifySoftwareTokenCommand.d.ts, read 10 Dec 2026).
    const totp = !!f.UserMFASettingList?.includes("SOFTWARE_TOKEN_MFA") || !!f.ConfiguredUserAuthFactors?.includes("SOFTWARE_TOKEN");
    return { method: totp && f.ConfiguredUserAuthFactors?.includes("WEB_AUTHN") ? "PASSKEY" : totp ? "TOTP" : null };
  }
  async resetTwoStep(u: ProviderUser) {
    await this.within(async (signal) => {
      const who = await this.find(u, signal);
      if (!who) return;   // no provider user: nothing to reset
      const had = await this.factors(who.sub, signal);
      await this.call("AdminSetUserMFAPreference", signal, (c, o) => c.send(new AdminSetUserMFAPreferenceCommand({
        UserPoolId: this.poolId, Username: who.sub, SoftwareTokenMfaSettings: { Enabled: false, PreferredMfa: false },
        ...(had.method === "PASSKEY" ? { WebAuthnMfaSettings: { Enabled: false } } : {}),
      }), o));
    });
  }
  async signOutEverywhere(u: ProviderUser) {
    await this.within(async (signal) => {
      const who = await this.find(u, signal);
      if (!who) return;   // no provider user: no provider session to end
      await this.call("AdminUserGlobalSignOut", signal, (c, o) => c.send(new AdminUserGlobalSignOutCommand({ UserPoolId: this.poolId, Username: who.sub }), o));
    });
  }
  /** The sealed code opened (tampered, another purpose or past its 60 minutes: 401 SIGN_IN_CODE_REFUSED); Cognito asked
   *  that the person is there, enabled and still waiting for a first password (PF-4bs3b: a link opened again after the
   *  password is set is the used link at once, not a form that fails on submit). Nothing is used up: a Cognito that cannot
   *  answer leaves the code working (break m1). setFirstPassword checks the status again under the lock. */
  async redeem(code: string) {
    this.ready();
    let c: { f?: unknown; e?: unknown; x?: unknown };
    try { c = JSON.parse(this.box ? this.box.open(CODE_OWNER, code) : "null") ?? {}; } catch (e) { if (e instanceof SecretRefused || e instanceof SyntaxError) return refusedCode(); throw e; }
    if (typeof c.f !== "string" || typeof c.e !== "string" || typeof c.x !== "number" || c.x <= this.now()) return refusedCode();
    const who = { firmKey: c.f, email: c.e };
    const found = await this.within((signal) => this.get(who.email, signal));
    if (!found || !found.enabled || found.status !== "FORCE_CHANGE_PASSWORD") return refusedCode();
    return who;
  }
  /** PF-4bs part 4: under the caller's advisory lock on the person's `sub`: AdminGetUser (by our `sub`, the email checked,
   *  break M2) must say FORCE_CHANGE_PASSWORD and enabled, else 401 SIGN_IN_CODE_REFUSED (a replayed or second code finds
   *  CONFIRMED); then AdminSetUserPassword `Permanent` ("Set to true to set a password that the user can immediately sign in
   *  with", AdminSetUserPasswordRequest). InvalidPasswordException → 422 PASSWORD_RULE, our words (never Cognito's). */
  async setFirstPassword(u: ProviderUser, password: string) {
    if (passwordBreaksRule(password)) { this.ready(); return passwordRule(); }
    await this.within(async (signal) => {
      const who = await this.find(u, signal);
      if (!who || !who.enabled || who.status !== "FORCE_CHANGE_PASSWORD") return refusedCode();
      try {
        await this.call("AdminSetUserPassword", signal, (c, o) => c.send(new AdminSetUserPasswordCommand({ UserPoolId: this.poolId, Username: who.sub, Password: password, Permanent: true }), o), ["InvalidPasswordException"]);
      } catch (e) { if (e instanceof ProviderSaid) return passwordRule(); throw e; }
    });
  }
  /** PF-4bs part 4 (concept N4): the address Cognito holds (by our `sub`, else by email; another `sub` under our email: 409
   *  SIGN_IN_ACCOUNT_MISMATCH) and whether its status is still FORCE_CHANGE_PASSWORD. */
  async passwordState(u: ProviderUser) {
    return this.within(async (signal) => {
      const who = await this.find(u, signal);
      return { email: who?.email ?? null, pending: !!who && who.enabled && who.status === "FORCE_CHANGE_PASSWORD" };
    });
  }
}

/** A provider answer the adapter handles itself (never leaves this file). */
class ProviderSaid extends Error { constructor(readonly said: string) { super(said); } }
const mismatch = (): never => problem(409, "Sign-in account does not match", "This person's sign-in account does not match our record, so nothing was changed. Contact support.", { code: "SIGN_IN_ACCOUNT_MISMATCH" });
const subjectOf = (attrs: { Name?: string; Value?: string }[] | undefined): string => {
  const subs = (attrs ?? []).filter((a) => a.Name === "sub");   // break m4: exactly one, a UUID
  return subs.length === 1 && typeof subs[0].Value === "string" && SUB.test(subs[0].Value) ? subs[0].Value.toLowerCase() : problem(502, "Sign-in provider error", PROVIDER_WORDS, { code: "SIGN_IN_PROVIDER_ERROR" });
};
const PROVIDER_WORDS = "The sign-in service did not complete this. Try again in a minute; if it keeps failing, tell support.";
/** The port's errors for a provider error, by the error's name only (the SDK's message is never used). */
export function mapProviderError(name: string, status?: number): never {
  if (name === "TooManyRequestsException" || name === "LimitExceededException") return problem(503, "Try again shortly", "The sign-in service is busy. Try again in a minute.", { code: "SIGN_IN_PROVIDER_BUSY" });
  if (NOT_SET_UP_ERRORS.has(name)) return problem(503, "Not set up", "This server may not manage sign-in accounts (its access to the sign-in service is not set up).", { code: NOT_SET_UP });
  if (!status) return problem(503, "Try again shortly", "The sign-in service could not be reached. Try again in a minute.", { code: "SIGN_IN_PROVIDER_UNREACHABLE" });
  return problem(502, "Sign-in provider error", PROVIDER_WORDS, { code: "SIGN_IN_PROVIDER_ERROR" });
}
