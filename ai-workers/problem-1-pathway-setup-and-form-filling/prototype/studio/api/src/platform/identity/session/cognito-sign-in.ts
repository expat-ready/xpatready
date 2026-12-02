// PF-4bs part 2b (R1.5; concept r3 §2, approved by the tech lead 24 Nov on #3214): SignInPort on Amazon Cognito (the staff
// pool and its app client), through @aws-sdk/client-cognito-identity-provider 3.1161.0 (PF-Lc gate, #1820), signed by the
// task's role. CI and lanes answer it from recorded shapes through the SDK's `requestHandler` (tests/fixtures/pf4bc-cognito),
// never the network. The calls, in the SDK's own words (models_0.d.ts / models_1.d.ts, read in the installed package 2 Dec):
// * the password step: AdminInitiateAuth, AuthFlow ADMIN_USER_PASSWORD_AUTH ("Server-side username-password authentication with the
//   password sent directly in the request"), AuthParameters USERNAME and PASSWORD. The pool requires two-step, so the answer
//   is a challenge: SOFTWARE_TOKEN_MFA (the person has an authenticator app) → step "code"; MFA_SETUP ("For users who are
//   required to setup an MFA factor before they can sign in") → AssociateSoftwareToken with that session gives the
//   SecretCode and a new session → step "set-up" with the key. Any other answer (tokens without a second step, another
//   challenge) is refused as a provider error: never a sign-in without the second step.
// * code: SOFTWARE_TOKEN_MFA → AdminRespondToAuthChallenge {USERNAME, SOFTWARE_TOKEN_MFA_CODE}; set-up → VerifySoftwareToken
//   {Session, UserCode} ("This session ID satisfies an MFA_SETUP challenge"), then AdminRespondToAuthChallenge MFA_SETUP
//   {USERNAME} with that session (USERNAME: USER_ID_FOR_SRP, else the email). The answer's AccessToken is what PF-4's guard verifies.
// * Refusals by the error's name only (the SDK's message is never used, logged or passed on): at the password, wrong
//   password, unknown, turned off, unconfirmed or reset-required → {ok:false} (the door's one 401); at the code,
//   CodeMismatchException / EnableSoftwareTokenMFAException or VerifySoftwareToken's Status ERROR → "code";
//   NotAuthorizedException (the session ended or was used) and ExpiredCodeException → "expired". Every other error →
//   PF-4bc's mapProviderError (503 busy / not set up / unreachable, 502 otherwise). One call's whole time with Cognito: 3 s.
// * An unknown person (no staff row) is still asked of Cognito, then refused whatever Cognito says (review I1 on part 2b):
//   skipping the call made a known email answer slower than an unknown one whenever Cognito took longer than the door's
//   250 ms floor (a timing oracle). The staff client hides whether a user exists (deploy service.ts), so Cognito's own
//   answer tells nothing either; a right password for a Cognito user with no staff row here never opens an attempt.
// * No ContextData (concept §2 said "ContextData with the IP goes to Cognito"): it feeds threat protection, which the
//   Essentials tier does not have (concept §2, Unconfirmed); named in the PR, back with the threat-protection row.
// Unconfirmed against a real pool (on the staging proof list): whether a session survives a wrong code, at the code and at
// set-up (if not, the next try reads "expired": start again); two set-ups at once in two tabs; the TOTP window Cognito accepts; the real Session's length (the door refuses one whose
// sealed attempt passes its 2000-character cap with 502, never a cut attempt).
import { AdminInitiateAuthCommand, AdminRespondToAuthChallengeCommand, AssociateSoftwareTokenCommand, CognitoIdentityProviderClient,
  VerifySoftwareTokenCommand, type CognitoIdentityProviderClientConfig } from "@aws-sdk/client-cognito-identity-provider";
import { problem } from "../keys.ts";
import type { IdentityConfig } from "../port.ts";
import { COGNITO_DEADLINE_MS, mapProviderError } from "./provider.ts";
import type { CodeAnswer, PasswordAnswer, Person, SignInPort, Step } from "./sign-in.ts";

const POOL_ID = /^ca-central-1_[0-9A-Za-z]+$/;
const KEY = /^[A-Z2-7]{16,128}$/;   // the SecretCode as an authenticator app reads it (base32)
const PROVIDER_WORDS = "The sign-in service answered in a way we cannot use. Try again in a minute; if it keeps failing, tell support.";
const odd = (): never => problem(502, "Sign-in provider error", PROVIDER_WORDS, { code: "SIGN_IN_PROVIDER_ERROR" });
/** Error names a log line may print as they are; any other prints as "OtherError" (a name is provider text). */
const KNOWN = new Set(["TooManyRequestsException", "LimitExceededException", "AccessDeniedException", "NotAuthorizedException", "ResourceNotFoundException",
  "UnrecognizedClientException", "CredentialsProviderError", "InvalidParameterException", "InternalErrorException", "UserNotFoundException", "InvalidSignatureException",
  "ExpiredTokenException", "TimeoutError", "AbortError", "UnknownError", "InvalidUserPoolConfigurationException", "UserNotConfirmedException", "PasswordResetRequiredException",
  "CodeMismatchException", "ExpiredCodeException", "EnableSoftwareTokenMFAException", "SoftwareTokenMFANotFoundException", "MFAMethodNotFoundException", "CredentialsError"]);
const WRONG_PASSWORD = ["NotAuthorizedException", "UserNotFoundException", "UserNotConfirmedException", "PasswordResetRequiredException"];
const WRONG_CODE = ["CodeMismatchException", "EnableSoftwareTokenMFAException"];
const ENDED = ["NotAuthorizedException", "ExpiredCodeException"];

type Send = Pick<CognitoIdentityProviderClient, "send">;
export type CognitoSignInOptions = {
  requestHandler?: CognitoIdentityProviderClientConfig["requestHandler"];
  credentials?: CognitoIdentityProviderClientConfig["credentials"];
  /** Tests only: the SDK's logger (scanned for the password); unset in the app, so the SDK logs nothing. */
  logger?: CognitoIdentityProviderClientConfig["logger"];
  deadlineMs?: number;
};
/** A provider answer this file handles itself (never leaves it). */
class Said extends Error { constructor(readonly said: string) { super(said); } }

export class CognitoSignIn implements SignInPort {
  readonly via = "cognito" as const;
  /** Why this server cannot sign anyone in (no pool or client, or a pool outside ca-central-1); null when set up. */
  readonly notReady: string | null;
  private readonly client: Send | null;
  private readonly poolId: string;
  private readonly clientId: string;
  private readonly deadlineMs: number;
  constructor(config: IdentityConfig["cognito"], o: CognitoSignInOptions = {}) {
    this.poolId = config.userPoolId ?? ""; this.clientId = config.clientId ?? "";
    this.notReady = !config.userPoolId || !config.clientId ? "Staff sign-in is not set up on this server (no Cognito pool or app client is configured)."
      : !POOL_ID.test(config.userPoolId) ? "Staff sign-in is not set up on this server: the Cognito pool must be in ca-central-1." : null;
    this.deadlineMs = o.deadlineMs ?? COGNITO_DEADLINE_MS;
    this.client = this.notReady ? null : new CognitoIdentityProviderClient({
      // One try per request (break m3): a resend of a single-use session could answer "expired" after Cognito signed the
      // person in; a dropped call is the door's 503, and the person tries again.
      region: "ca-central-1", maxAttempts: 1,
      ...(o.credentials ? { credentials: o.credentials } : {}),
      ...(o.logger ? { logger: o.logger } : {}),
      requestHandler: o.requestHandler ?? { requestTimeout: this.deadlineMs, connectionTimeout: 1_000 },
    });
  }

  private ready(): Send { return this.client ?? problem(503, "Sign-in not set up", this.notReady!, { code: "SIGN_IN_NOT_SET_UP" }); }
  /** One Cognito request; `expected` error names come back as Said (no log line), every other error is logged by name
   *  and becomes the port's problem. */
  private async call<T>(op: string, signal: AbortSignal, run: (c: Send, o: { abortSignal: AbortSignal }) => Promise<T>, expected: string[] = []): Promise<T> {
    const client = this.ready();
    try { return await run(client, { abortSignal: signal }); } catch (e) {
      const err = e as { name?: unknown; $metadata?: { httpStatusCode?: number } }, raw = typeof err?.name === "string" ? err.name : "";
      const name = KNOWN.has(raw) ? raw : signal.aborted ? "AbortError" : "OtherError", status = err?.$metadata?.httpStatusCode;
      if (expected.includes(name)) throw new Said(name);
      console.warn(`sign-in: Cognito ${op} refused (${name}${status ? ` ${status}` : ""})`);
      return mapProviderError(name, status);
    }
  }
  private signal() { this.ready(); return AbortSignal.timeout(this.deadlineMs); }

  async password(email: string, password: string, person: Person | null): Promise<PasswordAnswer> {
    const signal = this.signal();
    if (!password) return { ok: false };
    let out;
    try {
      out = await this.call("AdminInitiateAuth", signal, (c, o) => c.send(new AdminInitiateAuthCommand({
        UserPoolId: this.poolId, ClientId: this.clientId, AuthFlow: "ADMIN_USER_PASSWORD_AUTH", AuthParameters: { USERNAME: email, PASSWORD: password },
      }), o), WRONG_PASSWORD);
    } catch (e) { if (e instanceof Said) return { ok: false }; throw e; }
    if (!person) return { ok: false };   // asked for equal time only: no staff row here, no attempt
    // The challenge's USERNAME is the user's username, never the email alias (review R2-1: "You must use the username and
    // not an alias in the ChallengeResponses", models_0.d.ts, said of SRP; that USER_ID_FOR_SRP comes on this flow too is
    // Unconfirmed, staging proof list). Without it, the email. Either way one pool gives one key per person, the key the
    // door counts wrong codes by.
    const username = out.ChallengeParameters?.USER_ID_FOR_SRP || email, session = out.Session;
    if (typeof session !== "string" || !session) return odd();
    if (out.ChallengeName === "SOFTWARE_TOKEN_MFA") return { ok: true, step: "code", session, username };
    if (out.ChallengeName === "MFA_SETUP") {
      const a = await this.call("AssociateSoftwareToken", signal, (c, o) => c.send(new AssociateSoftwareTokenCommand({ Session: session }), o));
      if (typeof a.SecretCode !== "string" || !KEY.test(a.SecretCode) || typeof a.Session !== "string" || !a.Session) return odd();
      return { ok: true, step: "set-up", session: a.Session, username, key: a.SecretCode };
    }
    // Tokens with no second step, NEW_PASSWORD_REQUIRED (nobody holds a suppressed invitation's temporary password) or
    // any other challenge: never a sign-in here.
    console.warn(`sign-in: Cognito AdminInitiateAuth answered ${out.ChallengeName ? "an unexpected challenge" : "without a second step"}`);
    return odd();
  }

  async code(a: { session: string; username: string; step: Step }, code: string): Promise<CodeAnswer> {
    const signal = this.signal();
    try {
      let session = a.session;
      const challenge = a.step === "set-up" ? "MFA_SETUP" : "SOFTWARE_TOKEN_MFA";
      if (a.step === "set-up") {
        const v = await this.call("VerifySoftwareToken", signal, (c, o) => c.send(new VerifySoftwareTokenCommand({ Session: session, UserCode: code, FriendlyDeviceName: "ExpatReady" }), o), [...WRONG_CODE, ...ENDED]);
        if (v.Status !== "SUCCESS") return { ok: false, why: "code" };
        if (typeof v.Session !== "string" || !v.Session) return odd();
        session = v.Session;
      }
      const out = await this.call("AdminRespondToAuthChallenge", signal, (c, o) => c.send(new AdminRespondToAuthChallengeCommand({
        UserPoolId: this.poolId, ClientId: this.clientId, ChallengeName: challenge, Session: session,
        ChallengeResponses: a.step === "set-up" ? { USERNAME: a.username } : { USERNAME: a.username, SOFTWARE_TOKEN_MFA_CODE: code },
      }), o), [...WRONG_CODE, ...ENDED]);
      const t = out.AuthenticationResult;
      if (out.ChallengeName || typeof t?.AccessToken !== "string" || !t.AccessToken) return odd();
      return { ok: true, username: a.username, token: t.AccessToken, expiresIn: typeof t.ExpiresIn === "number" && t.ExpiresIn > 0 ? t.ExpiresIn : 3600 };
    } catch (e) {
      if (!(e instanceof Said)) throw e;
      return { ok: false, why: WRONG_CODE.includes(e.said) ? "code" : "expired" };
    }
  }
}
