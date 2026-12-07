// PF-4bp part 2 (R1.5; concept product/screens/PF-4bp/concept.md r2.1 §2 F1-F2 and §5): PasskeyPort's Cognito adapter,
// through @aws-sdk/client-cognito-identity-provider 3.1161.0 (already on main, PF-Lc gate #1820). CI and lanes answer it
// from recorded shapes through the SDK's `requestHandler` (tests/fixtures/pf4bp-passkey), never the network. The calls,
// as the SDK's own models describe them (dist-types/models, read in the installed 3.1161.0 on 7 Dec 2026):
//   start: AdminInitiateAuth on the staff pool's Passkey client, AuthFlow USER_AUTH, AuthParameters {USERNAME (the email,
//     the pool's sign-in alias), PREFERRED_CHALLENGE: WEB_AUTHN, SECRET_HASH} ("USERNAME (required)", "PREFERRED_CHALLENGE",
//     "Add a SECRET_HASH parameter if your app client has a client secret": AdminInitiateAuthRequest.AuthParameters). The
//     answer's ChallengeName WEB_AUTHN ("Respond to the challenge with the results of a successful authentication with a
//     WebAuthn authenticator, or passkey, as CREDENTIAL") carries the request options in ChallengeParameters
//     CREDENTIAL_REQUEST_OPTIONS (a JSON string) and the pool's username in USERNAME. NOT verified: those two parameter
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
// SECRET_HASH = Base64(HMAC_SHA256(client secret, username + client id)), the formula the SDK's model links to (AWS
// "Computing secret hash values"; the link, not its page, read here: the page is the staging proof's to confirm).
// Every other provider error is the port's own problem through provider.ts mapProviderError; WebAuthnNotEnabledException
// and WebAuthnConfigurationMissingException are "not set up" (503). A log line names the call and a known error's name only.
import { AdminInitiateAuthCommand, AdminRespondToAuthChallengeCommand, CognitoIdentityProviderClient, CompleteWebAuthnRegistrationCommand, StartWebAuthnRegistrationCommand,
  type CognitoIdentityProviderClientConfig } from "@aws-sdk/client-cognito-identity-provider";
import { createHmac } from "node:crypto";
import { problem } from "../keys.ts";
import type { Secret } from "../../config/secret.ts";
import type { PasskeyAdded, PasskeyFinish, PasskeyJson, PasskeyOwner, PasskeyPort, PasskeyStart } from "./passkey.ts";
import { COGNITO_DEADLINE_MS, mapProviderError } from "./provider.ts";
import type { Person } from "./sign-in.ts";

export type CognitoPasskeyConfig = { userPoolId: string | null; passkeyClientId: string | null; passkeyClientSecret: Secret | null };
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
const NOT_ON = new Set(["WebAuthnNotEnabledException", "WebAuthnConfigurationMissingException", "AccessDeniedException", "UnrecognizedClientException", "CredentialsProviderError"]);
const KNOWN = new Set([...REFUSED, ...EXPIRED, ...NOT_ON, "TooManyRequestsException", "LimitExceededException", "ResourceNotFoundException", "InvalidParameterException",
  "InternalErrorException", "InvalidSignatureException", "ExpiredTokenException", "TimeoutError", "AbortError", "InvalidUserPoolConfigurationException"]);
class Said extends Error { constructor(readonly said: string) { super(said); } }
const odd = (): never => problem(502, "Sign-in provider error", "The sign-in service answered in a way we cannot use. Try again.", { code: "SIGN_IN_PROVIDER_ERROR" });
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
  constructor(c: CognitoPasskeyConfig, o: CognitoPasskeyOptions = {}) {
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

  private async call<T>(op: string, run: (c: Pick<CognitoIdentityProviderClient, "send">, o: { abortSignal: AbortSignal }) => Promise<T>): Promise<T> {
    const c = this.send(), signal = AbortSignal.timeout(this.deadlineMs);
    try { return await run(c, { abortSignal: signal }); } catch (e) {
      const err = e as { name?: unknown; $metadata?: { httpStatusCode?: number } }, raw = typeof err?.name === "string" ? err.name : "";
      const name = KNOWN.has(raw) ? raw : signal.aborted ? "AbortError" : "OtherError", status = err?.$metadata?.httpStatusCode;
      if (REFUSED.has(name) || EXPIRED.has(name)) throw new Said(name);
      console.warn(`passkeys: Cognito ${op} refused (${name}${status ? ` ${status}` : ""})`);
      if (NOT_ON.has(name)) return notOn("Passkeys are not set up on this server (the sign-in service refused them).");
      return mapProviderError(name, status);
    }
  }
  private outcome(e: unknown): { ok: false; why: "refused" | "expired" } {
    if (e instanceof Said) return { ok: false, why: EXPIRED.has(e.said) ? "expired" : "refused" };
    throw e;
  }

  async registerStart(owner: PasskeyOwner) {
    const out = await this.call("StartWebAuthnRegistration", (c, o) => c.send(new StartWebAuthnRegistrationCommand({ AccessToken: owner.token }), o)).catch((e) => {
      // an access token Cognito no longer takes: the person signs in again (the guard has already checked it, so rare)
      if (e instanceof Said) return problem(401, "Sign in again", "Your session has ended. Sign in again.", { code: "TOKEN_REFUSED" });
      throw e;
    });
    const options = objectOf(out.CredentialCreationOptions);
    return options && typeof options.challenge === "string" ? { options } : odd();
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
    if (out.ChallengeName !== "WEB_AUTHN") { if (!out.ChallengeName && out.AuthenticationResult) return odd(); return { ok: false }; }
    const username = out.ChallengeParameters?.USERNAME, options = objectOf(out.ChallengeParameters?.CREDENTIAL_REQUEST_OPTIONS);
    if (typeof out.Session !== "string" || !out.Session || typeof username !== "string" || !username || !options || typeof options.challenge !== "string") return odd();
    return { ok: true, session: out.Session, username, options };
  }

  async finish(a: { session: string; username: string }, credential: unknown): Promise<PasskeyFinish> {
    this.send();
    if (!objectOf(credential)) return { ok: false, why: "refused" };
    let out;
    try {
      out = await this.call("AdminRespondToAuthChallenge", (c, o) => c.send(new AdminRespondToAuthChallengeCommand({ UserPoolId: this.poolId, ClientId: this.clientId, ChallengeName: "WEB_AUTHN",
        Session: a.session, ChallengeResponses: { USERNAME: a.username, CREDENTIAL: JSON.stringify(credential), SECRET_HASH: this.secretHash(a.username) } }), o));
    } catch (e) { return this.outcome(e); }
    const r = out.AuthenticationResult, access = r?.AccessToken;
    if (out.ChallengeName || typeof access !== "string" || !access) return odd();
    return { ok: true, username: a.username, token: access, expiresIn: typeof r?.ExpiresIn === "number" && r.ExpiresIn > 0 ? r.ExpiresIn : 3600,
      ...(typeof r?.RefreshToken === "string" && r.RefreshToken ? { refreshToken: r.RefreshToken } : {}) };
  }
}
