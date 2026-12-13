// PF-4bp part 2 (R1.5; concept product/screens/PF-4bp/concept.md r2.1 §2 F1-F2 and §5): PasskeyPort's Cognito adapter,
// through @aws-sdk/client-cognito-identity-provider 3.1161.0 (already on main, PF-Lc gate #1820). CI and lanes answer it
// from recorded shapes through the SDK's `requestHandler` (tests/fixtures/pf4bp-passkey), never the network. The calls,
// as the SDK's own models describe them (dist-types/models, read in the installed 3.1161.0 on 7 Dec 2026):
//   start: AdminInitiateAuth on the staff pool's Passkey client, AuthFlow USER_AUTH, AuthParameters {USERNAME (the email,
//     the pool's sign-in alias), PREFERRED_CHALLENGE: WEB_AUTHN, SECRET_HASH} ("USERNAME (required)", "PREFERRED_CHALLENGE",
//     "Add a SECRET_HASH parameter if your app client has a client secret": AdminInitiateAuthRequest.AuthParameters). The
//     answer's ChallengeName WEB_AUTHN ("Respond to the challenge with the results of a successful authentication with a
//     WebAuthn authenticator, or passkey, as CREDENTIAL") carries the request options in ChallengeParameters
//     CREDENTIAL_REQUEST_OPTIONS (a JSON string) and, maybe, the pool's username in USERNAME (PF-4bp-stg2: staging's had none,
//     so the email the start sent stands in; finish then takes the pool username from the access token). NOT verified: those two parameter
//     names and the value being a JSON string are the concept's (§5), not the SDK's text, which does not name them; AWS's
//     developer guide was not reachable from this lane (docs.aws.amazon.com refused by the network policy, 7 Dec). They are
//     on the staging proof list. Any other challenge (a person with no passkey: PASSWORD, SELECT_CHALLENGE, ...) is never
//     answered here: { ok: false }, so this door never takes a password (concept m3).
//   finish: AdminRespondToAuthChallenge, ChallengeName WEB_AUTHN, ChallengeResponses {USERNAME, CREDENTIAL (the
//     AuthenticationResponseJSON, as a string), SECRET_HASH} ("WEB_AUTHN": "USERNAME": "[username]", "CREDENTIAL":
//     "[AuthenticationResponseJSON]"; "You must provide a SECRET_HASH parameter in all challenge responses to an app client
//     that has a client secret"). Tokens → signed in; NotAuthorizedException (a failed check or an ended session) and the
//     WebAuthn*Exception family → refused (the door's sealed attempt tells "expired" apart by its own clock).
//   register: StartWebAuthnRegistration {AccessToken} → CredentialCreationOptions; CompleteWebAuthnRegistration
//     {AccessToken, Credential} (the RegistrationResponseJSON). "Authorize this action with a signed-in user's access token"
//     (concept F1): no IAM action, no Admin form. WebAuthnRelyingPartyMismatchException ("a different relying party ID than
//     the user pool relying party ID"), WebAuthnOriginNotAllowedException, WebAuthnCredentialNotSupportedException,
//     WebAuthnClientMismatchException → refused; WebAuthnChallengeNotFoundException ("the challenge from StartWebAuthn
//     registration has expired") → expired.
// PF-4bp part 4 (PR 1), the same SDK's models read 8 Dec 2026:
//   list: ListWebAuthnCredentials {AccessToken, NextToken} → Credentials [{CredentialId, FriendlyCredentialName,
//     CreatedAt, ...}] ("A list of registered passkeys for a user"), paged by NextToken (at most LIST_PAGES pages read).
//   remove: DeleteWebAuthnCredential {AccessToken, CredentialId}; ResourceNotFoundException → not-found (the token's own
//     user is the only one it can touch: "a signed-in user's access token").
//   mfa: SetUserMFAPreference {AccessToken, WebAuthnMfaSettings {Enabled}} ("Activates or deactivates passkey MFA for the
//     user. When activated, passkey authentication requires user verification, and passkey sign-in is available when MFA
//     is required"; "The user must also have at least one other MFA method ... activated": the app, PF-4bs).
//   refresh (concept M2): AdminInitiateAuth REFRESH_TOKEN_AUTH on the Passkey client {REFRESH_TOKEN, SECRET_HASH} ("Add a
//     SECRET_HASH parameter if your app client has a client secret"); the refresh token was issued to this client, so the
//     public App client cannot refresh it. NOT verified: which username a refresh's SECRET_HASH takes; this uses the pool
//     username the sign-in's challenge named (sealed in the cookie), for the staging proof to confirm.
//   A finish answered with a further challenge (passkey MFA off: the pool asks for another step) is refused, never answered.
// SECRET_HASH = Base64(HMAC_SHA256(client secret, username + client id)), the formula the SDK's model links to (AWS
// "Computing secret hash values"; the link, not its page, read here: the page is the staging proof's to confirm).
// Every other provider error is the port's own problem through provider.ts mapProviderError; WebAuthnNotEnabledException
// and WebAuthnConfigurationMissingException are "not set up" (503). A log line names the call and a known error's name only.
import { AdminInitiateAuthCommand, AdminRespondToAuthChallengeCommand, CognitoIdentityProviderClient, CompleteWebAuthnRegistrationCommand, DeleteWebAuthnCredentialCommand,
  ListWebAuthnCredentialsCommand, SetUserMFAPreferenceCommand, StartWebAuthnRegistrationCommand,
  type CognitoIdentityProviderClientConfig } from "@aws-sdk/client-cognito-identity-provider";
import { createHmac } from "node:crypto";
import { problem } from "../keys.ts";
import type { Secret } from "../../config/secret.ts";
import type { PasskeyAdded, PasskeyFinish, PasskeyItem, PasskeyJson, PasskeyOwner, PasskeyPort, PasskeyRemoved, PasskeyStart } from "./passkey.ts";
import { COGNITO_DEADLINE_MS, mapProviderError } from "./provider.ts";
import type { Person } from "./sign-in.ts";

/** relyingPartyId (QA-1060): the staff pool's passkey relying party, the stack's domain (deploy/cdk/lib/service.ts
 *  `passkeyRelyingPartyId: domain`, the same value the service gets as PLATFORM_ADDRESS_SUFFIX); null: not known, and the
 *  decoy then has no rpId. */
export type CognitoPasskeyConfig = { userPoolId: string | null; passkeyClientId: string | null; passkeyClientSecret: Secret | null; relyingPartyId?: string | null };
/** QA-1060: the timeout in Cognito's CREDENTIAL_REQUEST_OPTIONS, as the recorded fake answers (tests/fixtures/pf4bp-passkey).
 *  NOT verified against the live pool (qa's c3 staging report asks the founder's run for one real start's keys and timeout):
 *  on the staging proof list. */
export const COGNITO_REQUEST_TIMEOUT_MS = 180_000;
export type CognitoPasskeyOptions = {
  requestHandler?: CognitoIdentityProviderClientConfig["requestHandler"];
  credentials?: CognitoIdentityProviderClientConfig["credentials"];
  deadlineMs?: number;
};
const POOL_ID = /^ca-central-1_[0-9A-Za-z]+$/;
const NOT_SET_UP = "PASSKEYS_NOT_SET_UP";
/** Refused passkeys: the person is told in our words (concept §6), never which check failed. */
const REFUSED = new Set(["NotAuthorizedException", "UserNotFoundException", "CodeMismatchException", "WebAuthnRelyingPartyMismatchException", "WebAuthnOriginNotAllowedException",
  "WebAuthnCredentialNotSupportedException", "WebAuthnClientMismatchException",
  // break m3: a person whose password must be reset, or who never confirmed, gets the same refusal as anyone else (no 502, no hint)
  "PasswordResetRequiredException", "UserNotConfirmedException"]);
const EXPIRED = new Set(["WebAuthnChallengeNotFoundException", "ExpiredCodeException"]);
const NOT_ON = new Set(["WebAuthnNotEnabledException", "WebAuthnConfigurationMissingException", "AccessDeniedException", "UnrecognizedClientException", "CredentialsProviderError", "OperationNotEnabledException"]);
/** At most this many pages of a person's passkeys are read (Sample: a page is Cognito's own size). */
const LIST_PAGES = 10;
const KNOWN = new Set([...REFUSED, ...EXPIRED, ...NOT_ON, "TooManyRequestsException", "LimitExceededException", "ResourceNotFoundException", "InvalidParameterException",
  "InternalErrorException", "InvalidSignatureException", "ExpiredTokenException", "TimeoutError", "AbortError", "InvalidUserPoolConfigurationException", "ForbiddenException"]);
class Said extends Error { constructor(readonly said: string) { super(said); } }
const odd = (): never => problem(502, "Sign-in provider error", "The sign-in service answered in a way we cannot use. Try again.", { code: "SIGN_IN_PROVIDER_ERROR" });
/** PF-4bp-stg2: a name from Cognito's answer, safe to log (letters, digits and _ only, at most 60). */
const nameOf = (v: unknown) => String(v).replace(/[^A-Za-z0-9_]/g, "").slice(0, 60) || "-";
const namesOf = (o: unknown) => (o && typeof o === "object" && !Array.isArray(o) ? Object.keys(o).slice(0, 12).map(nameOf).join(",") : typeof o) || "none";
/** PF-4bp-stg2: the shape of an answer we cannot use, logged before the 502 so the next failure names itself: the
 *  challenge's name, its parameter NAMES, which of Session and AuthenticationResult came, and the request options' key
 *  names and the type of their challenge, logged by each 502 path just before `odd()`. Never a value (no session, no username, no option value). */
type Answer = { ChallengeName?: unknown; ChallengeParameters?: Record<string, unknown>; Session?: unknown; AuthenticationResult?: unknown };
const logShape = (op: string, out: object, what: string, options: unknown = (out as Answer).ChallengeParameters?.CREDENTIAL_REQUEST_OPTIONS): void => {
  const a = out as Answer, opts = objectOf(options);
  console.warn(`passkeys: Cognito ${op} answered a shape we cannot use (${what}): fields ${namesOf(out)}; ChallengeName ${a.ChallengeName === undefined ? "none" : nameOf(a.ChallengeName)}; `
    + `ChallengeParameters ${namesOf(a.ChallengeParameters)}; Session ${typeof a.Session === "string" && a.Session ? `yes (${a.Session.length} chars)` : "no"}; `
    + `AuthenticationResult ${a.AuthenticationResult ? namesOf(a.AuthenticationResult) : "no"}; options ${opts ? `${namesOf(opts)} (challenge ${typeof opts.challenge})` : "none"}`);
};
/** PF-4bp-stg2 (d): an InvalidParameterException's reasonCode and message (staging's SetUserMFAPreference refusal named
 *  neither). Only plain-letter words (up to 19 letters, with a trailing . , : or ;) are kept, every other word is cut, at
 *  most 200: an address, a number, a token or a quoted part never passes, but a name made only of letters can. */
export const invalidDetail = (e: unknown) => {
  const x = e as { reasonCode?: unknown; message?: unknown };
  // Break m1: a word is kept only if it is letters (with a trailing . , : or ;); any other word (a quote, digit, @, +, -, _
  // in it: an address, a number, a quoted or hyphenated name) is cut. A plain-letter name can still pass (Unconfirmed
  // whether Cognito ever puts one in this message); the reasonCode is the reliable part.
  const message = typeof x?.message === "string" ? x.message.split(/\s+/).filter(Boolean).slice(0, 40)
    .map((w) => (/^[A-Za-z]{1,19}[.,:;]?$/.test(w) ? w : "[cut]")).join(" ").replace(/(\[cut\] )+\[cut\]/g, "[cut]").slice(0, 200) : "";
  return `; reasonCode ${x?.reasonCode === undefined ? "none" : nameOf(x.reasonCode)}; message "${message}"`;
};
/** PF-4bp-stg2 (b): the `username` claim of a Cognito access token (its payload read, not verified: the token came
 *  straight from Cognito's answer, and the API verifies it on every call); null when it has none. */
export const usernameOf = (token: string): string | null => {
  const part = token.split(".")[1];
  if (!part) return null;
  try { const p = JSON.parse(Buffer.from(part, "base64url").toString("utf8")); return typeof p?.username === "string" && p.username ? p.username : null; } catch { return null; }
};
const notOn = (detail: string): never => problem(503, "Passkeys not set up", detail, { code: NOT_SET_UP });
/** A JSON object from a document field or a JSON string (the SDK gives a document type for options, a string in ChallengeParameters). */
const objectOf = (v: unknown): PasskeyJson | null => {
  let x = v;
  if (typeof v === "string") { try { x = JSON.parse(v); } catch { return null; } }
  return x && typeof x === "object" && !Array.isArray(x) ? (x as PasskeyJson) : null;
};

export class CognitoPasskeys implements PasskeyPort {
  readonly via = "cognito" as const;
  private readonly client: Pick<CognitoIdentityProviderClient, "send"> | null;
  private readonly notReady: string | null;
  private readonly poolId: string;
  private readonly clientId: string;
  /** The Passkey client's secret: the HMAC key of SECRET_HASH. */
  private readonly key: Secret | null;
  private readonly deadlineMs: number;
  private readonly rpId: string | null;
  constructor(c: CognitoPasskeyConfig, o: CognitoPasskeyOptions = {}) {
    this.rpId = c.relyingPartyId || null;
    this.poolId = c.userPoolId ?? ""; this.clientId = c.passkeyClientId ?? ""; this.key = c.passkeyClientSecret;
    this.notReady = !c.userPoolId || !POOL_ID.test(c.userPoolId) ? "Passkeys are not set up on this server (no Cognito pool in ca-central-1 is configured)."
      : !c.passkeyClientId || !c.passkeyClientSecret ? "Passkeys are not set up on this server yet (the Passkey client or its secret is not supplied)." : null;
    this.deadlineMs = o.deadlineMs ?? COGNITO_DEADLINE_MS;
    this.client = this.notReady ? null : new CognitoIdentityProviderClient({
      region: "ca-central-1", maxAttempts: 2, ...(o.credentials ? { credentials: o.credentials } : {}),
      requestHandler: o.requestHandler ?? { requestTimeout: this.deadlineMs, connectionTimeout: 1_000 },
    });
  }
  get ready() { return !this.notReady; }
  private send() { return this.client ?? notOn(this.notReady!); }
  /** SECRET_HASH for a username on the Passkey client. */
  secretHash(username: string) { return createHmac("sha256", this.key!.reveal()).update(username + this.clientId).digest("base64"); }

  private async call<T>(op: string, run: (c: Pick<CognitoIdentityProviderClient, "send">, o: { abortSignal: AbortSignal }) => Promise<T>, quiet: string[] = []): Promise<T> {
    const c = this.send(), signal = AbortSignal.timeout(this.deadlineMs);
    try { return await run(c, { abortSignal: signal }); } catch (e) {
      const err = e as { name?: unknown; $metadata?: { httpStatusCode?: number } }, raw = typeof err?.name === "string" ? err.name : "";
      const name = KNOWN.has(raw) ? raw : signal.aborted ? "AbortError" : "OtherError", status = err?.$metadata?.httpStatusCode;
      if (REFUSED.has(name) || EXPIRED.has(name) || quiet.includes(name)) throw new Said(name);
      // PF-4bp-stg2: an error we do not know is logged by its own name (letters, digits, _ only), never its message.
      console.warn(`passkeys: Cognito ${op} refused (${name}${status ? ` ${status}` : ""}${name === "OtherError" ? `; raw ${raw ? nameOf(raw) : typeof e}` : ""}${name === "InvalidParameterException" ? invalidDetail(e) : ""})`);
      if (NOT_ON.has(name)) return notOn("Passkeys are not set up on this server (the sign-in service refused them).");
      return mapProviderError(name, status);
    }
  }
  private outcome(e: unknown): { ok: false; why: "refused" | "expired" } {
    if (e instanceof Said) return { ok: false, why: EXPIRED.has(e.said) ? "expired" : "refused" };
    throw e;
  }

  async registerStart(owner: PasskeyOwner) {
    const out = await this.call("StartWebAuthnRegistration", (c, o) => c.send(new StartWebAuthnRegistrationCommand({ AccessToken: owner.token }), o)).catch(tokenRefused);
    const options = objectOf(out.CredentialCreationOptions);
    if (options && typeof options.challenge === "string") return { options };
    logShape("StartWebAuthnRegistration", out, "no creation options with a challenge", out.CredentialCreationOptions);
    return odd();
  }

  async registerFinish(owner: PasskeyOwner, credential: unknown): Promise<PasskeyAdded> {
    if (!objectOf(credential)) return { ok: false, why: "refused" };
    try { await this.call("CompleteWebAuthnRegistration", (c, o) => c.send(new CompleteWebAuthnRegistrationCommand({ AccessToken: owner.token, Credential: credential as never }), o)); return { ok: true }; }
    catch (e) { return this.outcome(e); }
  }

  async start(email: string, person: Person | null): Promise<PasskeyStart> {
    this.send();
    let out;
    try {
      out = await this.call("AdminInitiateAuth", (c, o) => c.send(new AdminInitiateAuthCommand({ UserPoolId: this.poolId, ClientId: this.clientId, AuthFlow: "USER_AUTH",
        AuthParameters: { USERNAME: email, PREFERRED_CHALLENGE: "WEB_AUTHN", SECRET_HASH: this.secretHash(email) } }), o));
    } catch (e) { if (e instanceof Said) return { ok: false }; throw e; }
    // Not a staff member here: refused whatever Cognito said, but only after asking it (the same round trip either way).
    if (!person) return { ok: false };
    if (out.ChallengeName !== "WEB_AUTHN") { if (!out.ChallengeName && out.AuthenticationResult) { logShape("AdminInitiateAuth", out, "signed in with no challenge"); return odd(); } return { ok: false }; }
    // PF-4bp-stg2 (a), the Lead's root cause (A): AWS does not promise ChallengeParameters.USERNAME on WEB_AUTHN, and
    // staging's start 502'd without it. Cognito's own username where it is given, else the alias this start sent (the
    // email, the same value whose SECRET_HASH was sent), which finish then answers with.
    const given = out.ChallengeParameters?.USERNAME, username = typeof given === "string" && given ? given : email;
    const options = objectOf(out.ChallengeParameters?.CREDENTIAL_REQUEST_OPTIONS);
    if (typeof out.Session !== "string" || !out.Session) { logShape("AdminInitiateAuth", out, "no Session"); return odd(); }
    if (!options || typeof options.challenge !== "string") { logShape("AdminInitiateAuth", out, "no request options with a challenge"); return odd(); }
    return { ok: true, session: out.Session, username, options };
  }

  /** QA-1060: Cognito's request options' shape (the recorded fake's field order: challenge, rpId, timeout,
   *  userVerification, allowCredentials), for the door's decoy before any real start. */
  decoyOptions(): PasskeyJson {
    return { challenge: "", ...(this.rpId ? { rpId: this.rpId } : {}), timeout: COGNITO_REQUEST_TIMEOUT_MS, userVerification: "required", allowCredentials: [] };
  }

  async finish(a: { session: string; username: string }, credential: unknown): Promise<PasskeyFinish> {
    this.send();
    if (!objectOf(credential)) return { ok: false, why: "refused" };
    let out;
    try {
      out = await this.call("AdminRespondToAuthChallenge", (c, o) => c.send(new AdminRespondToAuthChallengeCommand({ UserPoolId: this.poolId, ClientId: this.clientId, ChallengeName: "WEB_AUTHN",
        Session: a.session, ChallengeResponses: { USERNAME: a.username, CREDENTIAL: JSON.stringify(credential), SECRET_HASH: this.secretHash(a.username) } }), o));
    } catch (e) {
      // Fresh review (stg2 fix): the answer named the email when start had no USERNAME (fix a, not yet proven on AWS), so a
      // refusal says which error it was and whether the email was the name, never a value; nothing changes for the person.
      if (e instanceof Said) console.warn(`passkeys: Cognito refused the passkey answer (${nameOf(e.said)}; answered with ${a.username.includes("@") ? "the email" : "the pool username"})`);
      return this.outcome(e);
    }
    // A further challenge (passkey MFA off for the person: the pool asks for another step) is refused, never answered.
    if (out.ChallengeName) { console.warn(`passkeys: Cognito asked for another step after a passkey (${String(out.ChallengeName).replace(/[^A-Z_]/g, "").slice(0, 40)})`); return { ok: false, why: "refused" }; }
    const r = out.AuthenticationResult, access = r?.AccessToken;
    if (typeof access !== "string" || !access) { logShape("AdminRespondToAuthChallenge", out, "no access token"); return odd(); }
    // PF-4bp-stg2 (b): the pool username (the access token's `username` claim), so refresh's SECRET_HASH names the pool
    // username even when the start had only the email; the attempt's username when the token has no such claim.
    return { ok: true, username: usernameOf(access) ?? a.username, token: access, expiresIn: typeof r?.ExpiresIn === "number" && r.ExpiresIn > 0 ? r.ExpiresIn : 3600,
      ...(typeof r?.RefreshToken === "string" && r.RefreshToken ? { refreshToken: r.RefreshToken } : {}) };
  }

  async list(owner: PasskeyOwner): Promise<PasskeyItem[]> {
    const out: PasskeyItem[] = [];
    let next: string | undefined;
    for (let page = 0; page < LIST_PAGES; page++) {
      const r = await this.call("ListWebAuthnCredentials", (c, o) => c.send(new ListWebAuthnCredentialsCommand({ AccessToken: owner.token, ...(next ? { NextToken: next } : {}) }), o)).catch(tokenRefused);
      if (!Array.isArray(r.Credentials)) { logShape("ListWebAuthnCredentials", r, "no Credentials list"); return odd(); }
      for (const c of r.Credentials) {
        const at = c.CreatedAt instanceof Date ? c.CreatedAt.getTime() : NaN;
        if (typeof c.CredentialId !== "string" || !c.CredentialId || !Number.isFinite(at)) { logShape("ListWebAuthnCredentials", c, "a credential with no id or time"); return odd(); }
        out.push({ id: c.CredentialId, name: typeof c.FriendlyCredentialName === "string" && c.FriendlyCredentialName ? c.FriendlyCredentialName.slice(0, 200) : null, addedAt: at });
      }
      next = typeof r.NextToken === "string" && r.NextToken ? r.NextToken : undefined;
      if (!next) break;
    }
    return out.sort((x, y) => x.addedAt - y.addedAt);
  }

  async remove(owner: PasskeyOwner, id: string): Promise<PasskeyRemoved> {
    try {
      await this.call("DeleteWebAuthnCredential", (c, o) => c.send(new DeleteWebAuthnCredentialCommand({ AccessToken: owner.token, CredentialId: id }), o), ["ResourceNotFoundException"]);
      return { ok: true };
    } catch (e) {
      if (e instanceof Said && e.said === "ResourceNotFoundException") return { ok: false, why: "not-found" };
      return tokenRefused(e);
    }
  }

  async mfa(owner: PasskeyOwner, on: boolean) {
    // PF-4bp-stg2 (e): passkey MFA needs another MFA method on ("The user must also have at least one other MFA method
    // such as SMS, TOTP, or email activated to prevent account lockout": WebAuthnMfaSettingsType.Enabled, SDK 3.1161.0),
    // and our staff use TOTP (set up through Cognito, cognito-sign-in.ts), so its preference is turned on first (a no-op
    // when it already is). Turning passkey MFA off leaves TOTP as it is.
    if (on) await this.call("SetUserMFAPreference", (c, o) => c.send(new SetUserMFAPreferenceCommand({ AccessToken: owner.token, SoftwareTokenMfaSettings: { Enabled: true } }), o)).catch(tokenRefused);
    await this.call("SetUserMFAPreference", (c, o) => c.send(new SetUserMFAPreferenceCommand({ AccessToken: owner.token, WebAuthnMfaSettings: { Enabled: on } }), o)).catch(tokenRefused);
  }

  /** Concept M2: a fresh access token for a passkey session's refresh token, through this (the Passkey) client with
   *  SECRET_HASH for the pool username the sign-in named; "ended" when Cognito refuses it. */
  async refresh(username: string, refreshToken: string): Promise<{ ok: true; token: string; expiresIn: number; refreshToken?: string } | { ok: false }> {
    this.send();
    let out;
    try {
      out = await this.call("AdminInitiateAuth", (c, o) => c.send(new AdminInitiateAuthCommand({ UserPoolId: this.poolId, ClientId: this.clientId, AuthFlow: "REFRESH_TOKEN_AUTH",
        AuthParameters: { REFRESH_TOKEN: refreshToken, SECRET_HASH: this.secretHash(username) } }), o));
    } catch (e) {
      // QA-1078: a refused refresh names Cognito's error (its name only, never a value) before "ended".
      if (e instanceof Said) { console.warn(`passkeys: Cognito refused a refresh (${nameOf(e.said)})`); return { ok: false }; }
      throw e;
    }
    const r = out.AuthenticationResult, access = r?.AccessToken;
    if (out.ChallengeName || typeof access !== "string" || !access) { logShape("AdminInitiateAuth REFRESH_TOKEN_AUTH", out, out.ChallengeName ? "a challenge" : "no access token"); return odd(); }
    return { ok: true, token: access, expiresIn: typeof r?.ExpiresIn === "number" && r.ExpiresIn > 0 ? r.ExpiresIn : 3600, ...(typeof r?.RefreshToken === "string" && r.RefreshToken ? { refreshToken: r.RefreshToken } : {}) };
  }
}
/** An access token Cognito no longer takes (NotAuthorizedException): the person signs in again (the guard has already
 *  checked it, so rare). Any other error passes on. */
const tokenRefused = (e: unknown): never => {
  if (e instanceof Said) return problem(401, "Sign in again", "Your session has ended. Sign in again.", { code: "TOKEN_REFUSED" });
  throw e;
};
