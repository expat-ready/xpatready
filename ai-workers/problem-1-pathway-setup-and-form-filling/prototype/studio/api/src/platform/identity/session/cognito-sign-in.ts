// PF-4bs part 2b (R1.5; concept r3 §2, approved by the tech lead 24 Nov on #3214): SignInPort's Cognito adapter, the staff
// pool's server-side sign-in through @aws-sdk/client-cognito-identity-provider 3.1161.0 (PF-Lc gate, #1820), signed by the
// task's role. CI and lanes answer it from recorded shapes through the SDK's `requestHandler`, never the network
// (tests/fixtures/pf4bs-cognito). The calls, as the SDK's own models describe them (dist-types/models, read 3 Dec 2026):
//   The password step calls AdminInitiateAuth, AuthFlow ADMIN_USER_PASSWORD_AUTH ("Server-side username-password authentication with the
//     password sent directly in the request"), USERNAME = the email (the pool's sign-in alias; the challenge answers below use the pool's username, USER_ID_FOR_SRP), with ContextData carrying the
//     caller's address (concept §2 door 1). The answer:
//       ChallengeName SOFTWARE_TOKEN_MFA → step "code";
//       ChallengeName MFA_SETUP → AssociateSoftwareToken {Session} ("To set up time-based one-time password (TOTP) MFA, use
//         the session returned ... as an input to AssociateSoftwareToken") → SecretCode (the key, base32) and a new Session
//         → step "set-up";
//       tokens with no challenge → refused 503: the pool is not requiring two-step sign-in (P-567), so nobody signs in;
//       any other challenge (NEW_PASSWORD_REQUIRED: a temporary password; staff never get one, AdminCreateUser SUPPRESS) → refused.
//     NotAuthorizedException, UserNotFoundException, PasswordResetRequiredException, UserNotConfirmedException → refused
//     (the door's one 401: the reason is never said).
//   code, step "code": AdminRespondToAuthChallenge SOFTWARE_TOKEN_MFA {USERNAME, SOFTWARE_TOKEN_MFA_CODE}.
//   code, step "set-up": VerifySoftwareToken {Session, UserCode, FriendlyDeviceName} → Status SUCCESS and a Session ("This
//     session ID satisfies an MFA_SETUP challenge"), then AdminRespondToAuthChallenge MFA_SETUP {USERNAME} with that Session.
//   A wrong code (CodeMismatchException, EnableSoftwareTokenMFAException) → "code"; a code already used (ExpiredCodeException)
//   → "old-code" (QA-833: the same answer, only the refusal line's reason differs; to confirm on staging which one a pool sends);
//   an ended session (NotAuthorizedException) → "expired". The answer's AccessToken and ExpiresIn go to the door, which
//   runs our authenticate before answering; the ID token is dropped here. PF-4br part 1: the RefreshToken goes to the door
//   too, which seals it into the HttpOnly cookie (session/refresh.ts) and never answers it.
//   PF-4br part 1, refresh: AdminInitiateAuth, AuthFlow REFRESH_TOKEN_AUTH, AuthParameters {REFRESH_TOKEN} ("Receive new
//     ID and access tokens when you pass a REFRESH_TOKEN parameter with a valid refresh token as the value", models_0.d.ts,
//     AdminInitiateAuthRequest.AuthFlow, read in the installed 3.1161.0 on 4 Dec 2026). NotAuthorizedException (a refresh
//     token revoked by AdminUserGlobalSignOut, or past the client's RefreshTokenValidity) → "ended". With refresh token
//     rotation on (RefreshTokenRotationType, same file) the answer carries a new RefreshToken, which replaces the old one.
// Every other provider error becomes the port's own problem through provider.ts's mapProviderError (busy 503, not set up
// 503, unreachable 503, else 502); the SDK's text, the password, the code and Cognito's Session are never logged or passed
// on: a log line names the call and a known error's name only. One port call's whole time with Cognito: 3 s.
// Not verified against a real pool (no AWS in this row; the staging proof is the founder's, not a merge gate): whether a
// Session stays usable after a wrong code (if Cognito ends it, the next try is "expired" and the page starts again); the
// real length of Cognito's Session (the fake's is 1,000 characters; the sealed attempt must stay under 2,000).
import { AdminInitiateAuthCommand, AdminRespondToAuthChallengeCommand, AssociateSoftwareTokenCommand, CognitoIdentityProviderClient, ConfirmForgotPasswordCommand, ForgotPasswordCommand, SetUserMFAPreferenceCommand, VerifySoftwareTokenCommand,
  type AuthenticationResultType, type CognitoIdentityProviderClientConfig } from "@aws-sdk/client-cognito-identity-provider";
import { problem } from "../keys.ts";
import type { IdentityConfig } from "../port.ts";
import { COGNITO_DEADLINE_MS, mapProviderError } from "./provider.ts";
import type { RecoverAnswer, RecoverPort } from "./recover.ts";
import type { CodeAnswer, PasswordAnswer, Person, SignInPort, Step } from "./sign-in.ts";

export type CognitoSignInOptions = {
  /** Tests and lanes: the SDK's request handler with recorded answers, and made-up keys (never a real one in a file). */
  requestHandler?: CognitoIdentityProviderClientConfig["requestHandler"];
  credentials?: CognitoIdentityProviderClientConfig["credentials"];
  /** One port call's whole time with Cognito, every request and retry together (default COGNITO_DEADLINE_MS). */
  deadlineMs?: number;
  /** ContextData's ServerName: the host the sign-in page is served from (STUDIO_PUBLIC_URL's host). */
  serverName?: string;
  /** ContextData's ServerPath: the door this adapter serves (default the firm staff's; SA7-AUTH-STG1: our own staff's). */
  serverPath?: string;
};
const POOL_ID = /^ca-central-1_[0-9A-Za-z]+$/;
const NOT_SET_UP = "SIGN_IN_NOT_SET_UP";
/** Provider answers the adapter turns into the door's one refusal (the reason is never said to the caller). */
const REFUSED = new Set(["NotAuthorizedException", "UserNotFoundException", "PasswordResetRequiredException", "UserNotConfirmedException"]);
/** A wrong or used code on either code call. */
const WRONG_CODE = new Set(["CodeMismatchException", "EnableSoftwareTokenMFAException", "ExpiredCodeException"]);
/** Error names a log line may print as they are; any other prints as "OtherError" (a name is provider text). */
const KNOWN = new Set([...REFUSED, ...WRONG_CODE, "TooManyRequestsException", "LimitExceededException", "AccessDeniedException", "ResourceNotFoundException",
  "UnrecognizedClientException", "CredentialsProviderError", "InvalidParameterException", "InternalErrorException", "InvalidSignatureException", "ExpiredTokenException",
  "TimeoutError", "AbortError", "InvalidUserPoolConfigurationException", "SoftwareTokenMFANotFoundException", "TooManyFailedAttemptsException",
  "InvalidPasswordException", "PasswordHistoryPolicyViolationException", "CodeDeliveryFailureException", "UserLambdaValidationException", "UnexpectedLambdaException", "InvalidLambdaResponseException"]);
/** AG1-RECOVER: ConfirmForgotPassword's answers the door turns into its one "code didn't work" (the reason is never said). */
const RESET_CODE = new Set(["CodeMismatchException", "ExpiredCodeException", "UserNotFoundException", "NotAuthorizedException", "UserNotConfirmedException"]);
const RESET_RULE = new Set(["InvalidPasswordException", "PasswordHistoryPolicyViolationException"]);
const RESET_SLOW = new Set(["TooManyFailedAttemptsException", "LimitExceededException"]);
/** A provider answer this file handles itself (never leaves it). */
class Said extends Error { constructor(readonly said: string) { super(said); } }
const noSecondStep = (): never => problem(503, "Sign-in not set up", "Sign-in is refused: this server's sign-in pool did not ask for the second step, and every staff member must use two-step sign-in.", { code: "TWO_STEP_REQUIRED" });
const startAgain = (): never => problem(401, "Start again", "That took too long. Start again.", { code: "ATTEMPT_EXPIRED" });
const ENDED = new Set(["NotAuthorizedException"]);
const odd = (): never => problem(502, "Sign-in provider error", "The sign-in service answered in a way we cannot use. Try again.", { code: "SIGN_IN_PROVIDER_ERROR" });

export class CognitoSignIn implements SignInPort, RecoverPort {
  readonly via = "cognito" as const;
  private readonly client: Pick<CognitoIdentityProviderClient, "send"> | null;
  private readonly notReady: string | null;
  private readonly poolId: string;
  private readonly clientId: string;
  private readonly deadlineMs: number;
  private readonly serverName: string;
  private readonly serverPath: string;
  constructor(config: IdentityConfig["cognito"], o: CognitoSignInOptions = {}) {
    this.poolId = config.userPoolId ?? ""; this.clientId = config.clientId ?? "";
    this.notReady = !config.userPoolId || !config.clientId ? "Staff sign-in is not set up on this server (no Cognito pool or app client is configured)."
      : !POOL_ID.test(config.userPoolId) ? "Staff sign-in is not set up on this server: the Cognito pool must be in ca-central-1." : null;
    this.deadlineMs = o.deadlineMs ?? COGNITO_DEADLINE_MS;
    this.serverName = o.serverName ?? "unknown";
    this.serverPath = o.serverPath ?? "/api/platform/session/sign-in";
    this.client = this.notReady ? null : new CognitoIdentityProviderClient({
      region: "ca-central-1", maxAttempts: 2,
      ...(o.credentials ? { credentials: o.credentials } : {}),
      requestHandler: o.requestHandler ?? { requestTimeout: this.deadlineMs, connectionTimeout: 1_000 },
    });
  }
  /** Whether the adapter can sign anyone in (a pool and an app client in ca-central-1 are configured). */
  get ready() { return !this.notReady; }
  private send(): Pick<CognitoIdentityProviderClient, "send"> { return this.client ?? problem(503, "Sign-in not set up", this.notReady!, { code: NOT_SET_UP }); }

  /** One Cognito request; the names in `handled` come back as Said, every other error as the port's problem. */
  private async call<T>(op: string, signal: AbortSignal, run: (c: Pick<CognitoIdentityProviderClient, "send">, o: { abortSignal: AbortSignal }) => Promise<T>, handled: Set<string>): Promise<T> {
    const c = this.send();
    try { return await run(c, { abortSignal: signal }); } catch (e) {
      const err = e as { name?: unknown; $metadata?: { httpStatusCode?: number } }, raw = typeof err?.name === "string" ? err.name : "";
      const name = KNOWN.has(raw) ? raw : signal.aborted ? "AbortError" : "OtherError", status = err?.$metadata?.httpStatusCode;
      if (handled.has(name)) throw new Said(name);
      console.warn(`sign-in: Cognito ${op} refused (${name}${status ? ` ${status}` : ""})`);
      // break m3: this server's access to Cognito refused → sign-in words, not the admin API's.
      if (name === "AccessDeniedException" || name === "UnrecognizedClientException" || name === "CredentialsProviderError") return problem(503, "Sign-in not set up", "Staff sign-in is not set up on this server (its access to the sign-in service is refused).", { code: NOT_SET_UP });
      return mapProviderError(name, status);
    }
  }

  async password(email: string, password: string, person: Pick<Person, "staffId"> | null, from = "unknown"): Promise<PasswordAnswer> {
    this.send();
    const signal = AbortSignal.timeout(this.deadlineMs);
    let out;
    try {
      out = await this.call("AdminInitiateAuth", signal, (c, o) => c.send(new AdminInitiateAuthCommand({
        UserPoolId: this.poolId, ClientId: this.clientId, AuthFlow: "ADMIN_USER_PASSWORD_AUTH", AuthParameters: { USERNAME: email, PASSWORD: password },
        ContextData: { IpAddress: from, ServerName: this.serverName, ServerPath: this.serverPath, HttpHeaders: [] },
      }), o), REFUSED);
    } catch (e) { if (e instanceof Said) return { ok: false }; throw e; }
    // Not a staff member here: refused whatever Cognito says, but only after asking it, so a known email and an unknown one
    // cost the same round trip (the door's settle evens out the rest).
    if (!person) return { ok: false };
    if (!out.ChallengeName && out.AuthenticationResult) return noSecondStep();
    if (typeof out.Session !== "string" || !out.Session) return odd();
    // Any other challenge (a temporary password, SMS): refused, and said so in the audit line (break m4).
    if (out.ChallengeName !== "SOFTWARE_TOKEN_MFA" && out.ChallengeName !== "MFA_SETUP") return { ok: false, why: "challenge" };
    // The challenge answers take the pool's username, not the email, which is an alias in a pool with signInAliases email
    // (review r1 #1): "You must use the username and not an alias in the ChallengeResponses" (SDK 3.1161.0 models_0.d.ts,
    // AdminRespondToAuthChallengeRequest). Cognito names it in ChallengeParameters.USER_ID_FOR_SRP.
    const username = out.ChallengeParameters?.USER_ID_FOR_SRP;
    if (typeof username !== "string" || !username) return odd();
    if (out.ChallengeName === "SOFTWARE_TOKEN_MFA") return { ok: true, step: "code", session: out.Session, username };
    let set;
    try { set = await this.call("AssociateSoftwareToken", signal, (c, o) => c.send(new AssociateSoftwareTokenCommand({ Session: out.Session }), o), ENDED); }
    catch (e) { if (e instanceof Said) return startAgain(); throw e; }   // break m3: an ended Session is "start again", never "not set up"
    if (typeof set.SecretCode !== "string" || !/^[A-Z2-7]{16,}=*$/.test(set.SecretCode) || typeof set.Session !== "string" || !set.Session) return odd();
    return { ok: true, step: "set-up", session: set.Session, username, key: set.SecretCode };
  }

  async code(a: { session: string; username: string; step: Step }, code: string): Promise<CodeAnswer> {
    this.send();
    const signal = AbortSignal.timeout(this.deadlineMs), handled = new Set([...WRONG_CODE, "NotAuthorizedException"]);
    try {
      let session = a.session, result: AuthenticationResultType | undefined;
      if (a.step === "set-up") {
        const v = await this.call("VerifySoftwareToken", signal, (c, o) => c.send(new VerifySoftwareTokenCommand({ Session: a.session, UserCode: code, FriendlyDeviceName: "ExpatReady" }), o), handled);
        if (v.Status !== "SUCCESS") return { ok: false, why: "code" };
        if (typeof v.Session !== "string" || !v.Session) return odd();
        session = v.Session;
        const r = await this.call("AdminRespondToAuthChallenge", signal, (c, o) => c.send(new AdminRespondToAuthChallengeCommand({
          UserPoolId: this.poolId, ClientId: this.clientId, ChallengeName: "MFA_SETUP", Session: session, ChallengeResponses: { USERNAME: a.username } }), o), handled);
        result = r.AuthenticationResult;
      } else {
        const r = await this.call("AdminRespondToAuthChallenge", signal, (c, o) => c.send(new AdminRespondToAuthChallengeCommand({
          UserPoolId: this.poolId, ClientId: this.clientId, ChallengeName: "SOFTWARE_TOKEN_MFA", Session: session, ChallengeResponses: { USERNAME: a.username, SOFTWARE_TOKEN_MFA_CODE: code } }), o), handled);
        result = r.AuthenticationResult;
      }
      const access = result?.AccessToken;
      if (typeof access !== "string" || !access) return odd();
      // PF-4bp-stg2 (e): a set-up that VerifySoftwareToken accepted also turns the person's TOTP MFA preference on, which
      // passkey MFA needs ("The user must also have at least one other MFA method such as SMS, TOTP, or email activated":
      // WebAuthnMfaSettingsType, SDK 3.1161.0); staging's staff member had none (UserMFASettingList null, 11 Dec). A
      // refusal here never fails the sign-in: logged by name, and the passkey door turns it on again before passkey MFA.
      if (a.step === "set-up") {
        try { await this.call("SetUserMFAPreference", signal, (c, o) => c.send(new SetUserMFAPreferenceCommand({ AccessToken: access, SoftwareTokenMfaSettings: { Enabled: true } }), o), new Set()); }
        catch (e) { console.warn(`sign-in: TOTP MFA preference not set after set-up (${e instanceof Said ? e.said : (e as { getStatus?: () => number })?.getStatus?.() ?? "error"}); the passkey door sets it`); }
      }
      const refreshToken = typeof result?.RefreshToken === "string" && result.RefreshToken ? result.RefreshToken : undefined;
      return { ok: true, username: a.username, token: access, expiresIn: typeof result?.ExpiresIn === "number" && result.ExpiresIn > 0 ? result.ExpiresIn : 3600, ...(refreshToken ? { refreshToken } : {}) };
    } catch (e) {
      if (!(e instanceof Said)) throw e;
      // QA-833: ExpiredCodeException is a code already used: "old-code" (the same answer; only the refusal line's reason differs).
      return { ok: false, why: e.said === "NotAuthorizedException" ? "expired" : e.said === "ExpiredCodeException" ? "old-code" : "code" };
    }
  }

  /** AG1-RECOVER (R1.5): ForgotPassword {ClientId, Username: the email (the pool's sign-in alias), UserContextData
   *  {IpAddress}} on the public App client (no secret, so no SecretHash; preventUserExistenceErrors on: deploy/cdk/lib/service.ts).
   *  Cognito makes the code and hands it to our custom email sender ("Reset your password", email-sender.ts), which mails
   *  it through MailPort from the SES sender sign-up uses. Nothing comes back to the door: it answers the same words for
   *  every email whatever happens here (no enumeration), so every error is logged by name and swallowed by the door. */
  async forgot(email: string, from = "unknown"): Promise<{ localCode?: undefined }> {
    this.send();
    const signal = AbortSignal.timeout(this.deadlineMs);
    await this.call("ForgotPassword", signal, (c, o) => c.send(new ForgotPasswordCommand({ ClientId: this.clientId, Username: email, UserContextData: { IpAddress: from } }), o), new Set());
    return {};
  }
  /** AG1-RECOVER: ConfirmForgotPassword {ClientId, Username, ConfirmationCode, Password} ("The new password that your user
   *  wants to set", SDK 3.1161.0 models_0.d.ts). A wrong, used or expired code, or nobody by that email → "code" (one answer);
   *  a password the pool's policy refuses → "rule" (our words, never Cognito's); Cognito's own try limit → "slow". */
  async confirmForgot(email: string, code: string, password: string, from = "unknown"): Promise<RecoverAnswer> {
    this.send();
    const signal = AbortSignal.timeout(this.deadlineMs);
    try {
      await this.call("ConfirmForgotPassword", signal, (c, o) => c.send(new ConfirmForgotPasswordCommand({ ClientId: this.clientId, Username: email, ConfirmationCode: code, Password: password, UserContextData: { IpAddress: from } }), o), new Set([...RESET_CODE, ...RESET_RULE, ...RESET_SLOW]));
      return { ok: true };
    } catch (e) {
      if (!(e instanceof Said)) throw e;
      return { ok: false, why: RESET_RULE.has(e.said) ? "rule" : RESET_SLOW.has(e.said) ? "slow" : "code" };
    }
  }

  /** PF-4br part 1: a fresh access token for a refresh token (REFRESH_TOKEN_AUTH), or "ended" when Cognito refuses it. */
  async refresh(refreshToken: string): Promise<{ ok: true; token: string; expiresIn: number; refreshToken?: string } | { ok: false }> {
    this.send();
    const signal = AbortSignal.timeout(this.deadlineMs);
    let out;
    try {
      out = await this.call("AdminInitiateAuth", signal, (c, o) => c.send(new AdminInitiateAuthCommand({
        UserPoolId: this.poolId, ClientId: this.clientId, AuthFlow: "REFRESH_TOKEN_AUTH", AuthParameters: { REFRESH_TOKEN: refreshToken } }), o), ENDED);
    } catch (e) { if (e instanceof Said) return { ok: false }; throw e; }
    const r = out.AuthenticationResult, access = r?.AccessToken;
    if (out.ChallengeName || typeof access !== "string" || !access) return odd();
    return { ok: true, token: access, expiresIn: typeof r?.ExpiresIn === "number" && r.ExpiresIn > 0 ? r.ExpiresIn : 3600, ...(typeof r?.RefreshToken === "string" && r.RefreshToken ? { refreshToken: r.RefreshToken } : {}) };
  }
}
