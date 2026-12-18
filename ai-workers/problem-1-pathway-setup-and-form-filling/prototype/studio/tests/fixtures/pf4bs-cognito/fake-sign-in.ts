// PF-4bs part 2b: the recorded fake Cognito for the staff pool's sign-in calls (cognito-sign-in.ts). As PF-4bc's fake
// (tests/fixtures/pf4bc-cognito/fake-cognito.ts) it is the AWS SDK's own `requestHandler`: the real
// CognitoIdentityProviderClient builds and signs each request (AWS JSON 1.1, the operation in X-Amz-Target, made-up keys),
// this handler keeps it in `seen` and answers from memory in Cognito's shapes. Nothing reaches the network; no AWS account
// is used (US$0). It keeps, for one pool and one app client whose username is the email: AdminInitiateAuth
// (ADMIN_USER_PASSWORD_AUTH → SOFTWARE_TOKEN_MFA once the person has an authenticator app, else MFA_SETUP; a wrong password or
// an unknown person → NotAuthorizedException, as a pool that prevents user-existence errors answers), AssociateSoftwareToken
// (a new key, base32), VerifySoftwareToken (RFC 6238 over the key, one step either way; a wrong code →
// EnableSoftwareTokenMFAException), AdminRespondToAuthChallenge (MFA_SETUP after a verified key; SOFTWARE_TOKEN_MFA with a
// code used once; a wrong code → CodeMismatchException), sessions that end after 15 minutes (the client's
// AuthSessionValidity) → NotAuthorizedException, and access tokens signed with a key made here, whose public half
// (`jwks`) the test gives CognitoIdentity.cacheJwks, so our guard verifies them as Cognito's.
//
// ---- Where each shape was read, and what is not verified ----
// **The answers were not captured from a live pool** (no AWS access in this row; the staging proof is the founder's, not a
// merge gate). Their shapes come from the SDK's own published models, read in the installed package
// (`@aws-sdk/client-cognito-identity-provider` 3.1161.0, `dist-types/models/models_0.d.ts` and `models_1.d.ts`), 3 Dec 2026:
//
// | Shape | Source quote |
// |---|---|
// | `AdminInitiateAuth` `AuthFlow` `ADMIN_USER_PASSWORD_AUTH`, `AuthParameters` `USERNAME`, `PASSWORD`; `ContextData` `IpAddress`, `ServerName`, `ServerPath`, `HttpHeaders` | `AdminInitiateAuthRequest`, `ContextDataType` |
// | the answer's `ChallengeName`, `Session`, `ChallengeParameters`, `AuthenticationResult` | `AdminInitiateAuthResponse`: "The session that must be passed to challenge-response requests" |
// | `MFA_SETUP` → `AssociateSoftwareToken` | "To set up time-based one-time password (TOTP) MFA, use the session returned ... as an input to AssociateSoftwareToken. Then, use the session returned ... with challenge name MFA_SETUP to complete sign-in." |
// | `AssociateSoftwareToken` → `SecretCode`, `Session` | `AssociateSoftwareTokenResponse` |
// | `VerifySoftwareToken` `Session`, `UserCode`, `FriendlyDeviceName` → `Status`, `Session` | `VerifySoftwareTokenRequest`: "The session ID from an AssociateSoftwareToken request"; `VerifySoftwareTokenResponse`: "This session ID satisfies an MFA_SETUP challenge" |
// | `MFA_SETUP` answer | `{"USERNAME": "[username]"}, "SESSION": "[Session ID from VerifySoftwareToken]"` |
// | `SOFTWARE_TOKEN_MFA` answer | `{"USERNAME": "[username]", "SOFTWARE_TOKEN_MFA_CODE": "[code]"}` |
// | `AuthenticationResult` `AccessToken`, `ExpiresIn`, `TokenType`, `RefreshToken`, `IdToken` | `AuthenticationResultType` |
// | errors `NotAuthorizedException`, `CodeMismatchException`, `EnableSoftwareTokenMFAException`, `ExpiredCodeException`, `TooManyRequestsException` | `dist-types/models/errors.d.ts` |
//
// **Not verified against a real pool:** the error each wrong code really gets (VerifySoftwareToken may answer
// CodeMismatchException; the adapter takes both as a wrong code); whether a Session stays usable after a wrong code (here it
// does); the real length of a Session (here 2,048 characters, the API reference's maximum); that the challenge answers take the
// pool's username (USER_ID_FOR_SRP) and refuse the email alias (here they do, as the SDK's model text says); the access token's exact claims beyond those our guard checks
// (`iss`, `client_id`, `token_use`, `sub`, `auth_time`, `exp`).
//
// PF-4bs part 4 adds the admin calls of the set-password callback on the same people (so one fake answers both adapters):
// AdminCreateUser (FORCE_CHANGE_PASSWORD, no password; UsernameExistsException for a known email), AdminGetUser (by `sub` or
// email: `UserAttributes` with `sub` and `email`, `Enabled`, `UserStatus`; UserNotFoundException), AdminSetUserPassword
// (`Permanent: true` → CONFIRMED; a password under the pool's policy, deploy/cdk/lib/service.ts `passwordPolicy`, →
// InvalidPasswordException). Shapes: `AdminSetUserPasswordRequest` ("Set to true to set a password that the user can
// immediately sign in with"), `AdminGetUserResponse.UserStatus`, `UserStatusType`, errors.d.ts `InvalidPasswordException`,
// read in the installed 3.1161.0 on 4 Dec 2026. Not verified against a real pool: Cognito's own words for a refused
// password (never passed on by the adapter), and whether a real pool answers AdminGetUser by `sub` when email is the alias.
//
// PF-4br part 1 adds the refresh flow on the same people: every token answer's RefreshToken is kept (person and sign-in
// time); AdminInitiateAuth with AuthFlow REFRESH_TOKEN_AUTH and AuthParameters {REFRESH_TOKEN} answers a new access token
// that keeps the original auth_time (no RefreshToken, unless `rotate()`), or NotAuthorizedException for a token it does not
// hold; AdminUserGlobalSignOut (Username, the sub) drops every refresh token of that person. Shapes:
// `AdminInitiateAuthRequest.AuthFlow` ("REFRESH_TOKEN_AUTH and REFRESH_TOKEN: Receive new ID and access tokens when you pass
// a REFRESH_TOKEN parameter with a valid refresh token as the value"), `AdminUserGlobalSignOutRequest` (UserPoolId,
// Username), `RefreshTokenRotationType`, read in the installed 3.1161.0 on 4 Dec 2026. Not verified against a real pool:
// that a refreshed access token keeps auth_time (AWS's token docs say auth_time is when the authentication happened).
//
// AG1-RECOVER adds a forgotten password and the Owner or Admin's two-step reset on the same people: ForgotPassword
// (ClientId, Username = the email alias; a confirmed, enabled person gets a 6-digit code for 1 hour, a new one replacing the
// old, handed to `onCustomEmail` as Cognito hands it to the custom email sender, `CustomEmailSender_ForgotPassword` with the
// code "encrypted" (here base64, the test decrypts it); anybody else gets the same answer and no code, as a client with
// preventUserExistenceErrors answers; the answer `CodeDeliveryDetails` {Destination masked, DeliveryMedium EMAIL,
// AttributeName email}); ConfirmForgotPassword (ClientId, Username, ConfirmationCode, Password: a wrong code or nobody →
// CodeMismatchException, past its hour → ExpiredCodeException, a password under the pool's policy → InvalidPasswordException;
// 5 wrong codes end it; else the password is set and the code used); AdminGetUserAuthFactors (UserMFASettingList,
// ConfiguredUserAuthFactors: PASSWORD, and SOFTWARE_TOKEN once an authenticator is set up) and AdminSetUserMFAPreference
// (SoftwareTokenMfaSettings Enabled false → the authenticator is forgotten, so the next sign-in answers MFA_SETUP as a
// pool that requires MFA does). Shapes: `ForgotPasswordRequest`, `ForgotPasswordResponse.CodeDeliveryDetails`,
// `ConfirmForgotPasswordRequest` ("The new password that your user wants to set"), `AdminSetUserMFAPreferenceRequest`,
// `AdminGetUserAuthFactorsResponse`, and the commands' @throws lists, read in the installed 3.1161.0 on 18 Dec 2026.
// Not verified against a real pool: whether ConfirmForgotPassword itself ends the person's refresh tokens (the door
// signs them out everywhere either way); that turning the TOTP preference off makes a pool with MFA required answer
// MFA_SETUP at the next sign-in (the row's staging walk shows it); Cognito's code length and validity (6 digits, 1 hour
// here, AWS's documented default for this code).
import { createHmac, createSign, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { Readable } from "node:stream";

type Body = { [k: string]: unknown; AuthFlow?: string; AuthParameters?: Record<string, string>; ChallengeName?: string; ChallengeResponses?: Record<string, string>; Session?: string; UserCode?: string; UserPoolId?: string; ClientId?: string; ContextData?: { IpAddress?: string } };
export type SeenCall = { op: string; body: Body; headers: Record<string, string>; raw: string };
type User = { sub: string; email: string; password: string; secret: Buffer | null; lastStep: number; status: "CONFIRMED" | "FORCE_CHANGE_PASSWORD"; enabled: boolean;
  /** PF-4bp-stg2 (e): TOTP MFA turned on as an MFA preference (SetUserMFAPreference). */
  totp?: boolean };
type Session = { email: string; kind: "mfa" | "setup" | "associated" | "verified"; until: number; secret?: Buffer };
type HttpRequest = { method: string; hostname: string; path: string; headers: Record<string, string>; body?: unknown };

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  ({ response: { statusCode: status, headers: { "content-type": "application/x-amz-json-1.1", "x-amzn-requestid": "pf4bs-recorded-0001", ...headers }, body: Readable.from([Buffer.from(JSON.stringify(body))]) } });
const error = (status: number, type: string, message: string) => json(status, { __type: type, message }, { "x-amzn-errortype": `${type}:` });
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const base32 = (b: Buffer) => { let bits = 0, v = 0, out = ""; for (const x of b) { v = (v << 8) | x; bits += 8; while (bits >= 5) { out += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } } return bits ? out + B32[(v << (5 - bits)) & 31] : out; };
export const fromBase32 = (s: string) => { let bits = 0, v = 0; const out: number[] = []; for (const ch of s.replace(/=+$/, "")) { v = (v << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(out); };
/** RFC 6238 (SHA-1, 30-second steps, 6 digits), written here from the RFC. */
export function totpAt(secret: Buffer, step: number) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", secret).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
const SESSION_MS = 15 * 60_000;

export function fakeSignIn(poolId: string, clientId: string, now: () => number) {
  const users = new Map<string, User>(), sessions = new Map<string, Session>(), seen: SeenCall[] = [];
  const forced: { status: number; type: string; message: string }[] = [];
  let tokensWithoutMfa = false, nextChallenge: string | null = null, hang = 0;
  const slowOps = new Map<string, number>();   // op → how long each of its answers waits (PF-4bs part 4: a race made visible)
  const forcedAt: { op: string; status: number; type: string; message: string }[] = [];
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const kid = `pf4bs-${randomBytes(4).toString("hex")}`;
  const jwks = { keys: [{ ...(publicKey.export({ format: "jwk" }) as Record<string, string>), kid, alg: "RS256", use: "sig" }] };
  const issuer = `https://cognito-idp.ca-central-1.amazonaws.com/${poolId}`;
  const b64 = (x: unknown) => Buffer.from(JSON.stringify(x)).toString("base64url");
  /** An access token as Cognito signs one (RS256). Its times are the test clock's (never behind the real clock), so a
   *  sign-in is dated as the door's own sign-ins and revocations are; the verifier checks only that it has not expired. */
  const accessToken = (u: User, signedInAt?: number) => {
    const t = Math.floor(now() / 1000), auth = signedInAt ?? t, head = b64({ kid, alg: "RS256" });
    const body = b64({ sub: u.sub, iss: issuer, client_id: clientId, origin_jti: randomUUID(), event_id: randomUUID(), token_use: "access", scope: "aws.cognito.signin.user.admin", auth_time: auth, exp: t + 3600, iat: t, jti: randomUUID(), username: u.sub });
    return `${head}.${body}.${createSign("RSA-SHA256").update(`${head}.${body}`).sign(privateKey).toString("base64url")}`;
  };
  /** A session id as long as a real one may be (2,048 characters, the API reference's maximum for Session). */
  const open = (s: Omit<Session, "until">) => { const id = randomBytes(1536).toString("base64url"); sessions.set(id, { ...s, until: now() + SESSION_MS }); return id; };
  const live = (id: unknown, kind: Session["kind"]) => { const s = typeof id === "string" ? sessions.get(id) : undefined; return s && s.kind === kind && s.until > now() ? s : null; };
  const ended = () => error(400, "NotAuthorizedException", "Invalid session for the user, session is expired.");
  const refreshTokens = new Map<string, { email: string; auth: number }>();   // PF-4br: refresh token → person and sign-in time
  const resets = new Map<string, { code: string; until: number; wrong: number }>();   // AG1-RECOVER: email → the newest reset code
  let customEmail: ((e: { triggerSource: string; request: { code: string; userAttributes: Record<string, string> } }) => Promise<unknown> | unknown) | null = null;
  let rotating = false, oddRefresh: { laterBy?: number; sub?: string } | null = null;   // PF-4br review: the next refresh answers another sign-in time or person
  const newRefresh = (u: User, auth: number) => { const r = `refresh.${randomBytes(48).toString("base64url")}`; refreshTokens.set(r, { email: u.email, auth }); return r; };
  const tokens = (u: User) => { const auth = Math.floor(now() / 1000); return json(200, { ChallengeParameters: {}, AuthenticationResult: { AccessToken: accessToken(u, auth), ExpiresIn: 3600, TokenType: "Bearer", RefreshToken: newRefresh(u, auth), IdToken: `id.${randomBytes(48).toString("base64url")}` } }); };
  const codeOk = (u: User, secret: Buffer, code: unknown) => {
    const at = Math.floor(now() / 30_000), hit = [at - 1, at, at + 1].find((t) => t > u.lastStep && totpAt(secret, t) === code);
    if (hit === undefined) return false;
    u.lastStep = hit; return true;
  };

  async function answer(req: HttpRequest) {
    const raw = typeof req.body === "string" ? req.body : req.body ? new TextDecoder().decode(req.body as Uint8Array) : "";
    const target = req.headers["x-amz-target"] ?? req.headers["X-Amz-Target"] ?? "", op = target.split(".")[1] ?? "";
    const body: Body = raw ? JSON.parse(raw) : {};
    seen.push({ op, body, headers: { ...req.headers }, raw });
    const at = forcedAt.findIndex((x) => x.op === op), f = at >= 0 ? forcedAt.splice(at, 1)[0] : forced.shift();
    if (f) return error(f.status, f.type, f.message);
    if ((op === "AdminInitiateAuth" || op === "AdminRespondToAuthChallenge") && (body.UserPoolId !== poolId || body.ClientId !== clientId)) return error(400, "ResourceNotFoundException", "User pool client does not exist.");
    switch (op) {
      case "AdminInitiateAuth": {
        if (body.AuthFlow === "REFRESH_TOKEN_AUTH") {
          const given = String(body.AuthParameters?.REFRESH_TOKEN ?? ""), k = refreshTokens.get(given), u = k && users.get(k.email);
          if (!k || !u || !u.enabled) return error(400, "NotAuthorizedException", "Invalid Refresh Token");
          if (rotating) refreshTokens.delete(given);
          const odd = oddRefresh; oddRefresh = null;
          const as = odd?.sub ? { ...u, sub: odd.sub } : u;
          return json(200, { ChallengeParameters: {}, AuthenticationResult: { AccessToken: accessToken(as, k.auth + (odd?.laterBy ?? 0)), ExpiresIn: 3600, TokenType: "Bearer", IdToken: `id.${randomBytes(48).toString("base64url")}`, ...(rotating ? { RefreshToken: newRefresh(u, k.auth) } : {}) } });
        }
        if (body.AuthFlow !== "ADMIN_USER_PASSWORD_AUTH") return error(400, "InvalidParameterException", "Auth flow not enabled for this client");
        const u = users.get(String(body.AuthParameters?.USERNAME ?? "").toLowerCase());
        if (!u || u.password !== body.AuthParameters?.PASSWORD) return error(400, "NotAuthorizedException", "Incorrect username or password.");
        if (tokensWithoutMfa) return tokens(u);
        if (nextChallenge) { const c = nextChallenge; nextChallenge = null; return json(200, { ChallengeName: c, Session: open({ email: u.email, kind: "mfa" }), ChallengeParameters: { USER_ID_FOR_SRP: u.sub } }); }
        return json(200, { ChallengeName: u.secret ? "SOFTWARE_TOKEN_MFA" : "MFA_SETUP", Session: open({ email: u.email, kind: u.secret ? "mfa" : "setup" }), ChallengeParameters: u.secret ? { USER_ID_FOR_SRP: u.sub } : { MFAS_CAN_SETUP: "[\"SOFTWARE_TOKEN_MFA\"]", USER_ID_FOR_SRP: u.sub } });
      }
      case "AssociateSoftwareToken": {
        const s = live(body.Session, "setup"); if (!s) return ended();
        const secret = randomBytes(20);
        return json(200, { SecretCode: base32(secret), Session: open({ email: s.email, kind: "associated", secret }) });
      }
      case "VerifySoftwareToken": {
        const s = live(body.Session, "associated"); if (!s) return ended();
        const u = users.get(s.email)!;
        if (!codeOk(u, s.secret!, body.UserCode)) return error(400, "EnableSoftwareTokenMFAException", "Code mismatch");
        return json(200, { Status: "SUCCESS", Session: open({ email: s.email, kind: "verified", secret: s.secret }) });
      }
      case "AdminRespondToAuthChallenge": {
        if (body.ChallengeName === "MFA_SETUP") {
          const s = live(body.Session, "verified"); if (!s || body.ChallengeResponses?.USERNAME !== users.get(s.email)?.sub) return ended();
          const u = users.get(s.email)!; u.secret = s.secret!; sessions.delete(String(body.Session));
          return tokens(u);
        }
        if (body.ChallengeName === "SOFTWARE_TOKEN_MFA") {
          const s = live(body.Session, "mfa"); if (!s || body.ChallengeResponses?.USERNAME !== users.get(s.email)?.sub) return ended();
          const u = users.get(s.email)!;
          if (!u.secret || !codeOk(u, u.secret, body.ChallengeResponses?.SOFTWARE_TOKEN_MFA_CODE)) return error(400, "CodeMismatchException", "Invalid code received for user");
          sessions.delete(String(body.Session));
          return tokens(u);
        }
        return error(400, "InvalidParameterException", "Unknown challenge");
      }
      case "AdminCreateUser": {
        const email = String((body.UserAttributes as { Name: string; Value: string }[] | undefined)?.find((a) => a.Name === "email")?.Value ?? body.Username ?? "").toLowerCase();
        if (users.has(email)) return error(400, "UsernameExistsException", "An account with the given email already exists.");
        const u: User = { sub: randomUUID(), email, password: "", secret: null, lastStep: -1, status: "FORCE_CHANGE_PASSWORD", enabled: true }; users.set(email, u);
        return json(200, { User: { Username: u.sub, Attributes: [{ Name: "sub", Value: u.sub }, { Name: "email", Value: u.email }], Enabled: true, UserStatus: u.status } });
      }
      case "AdminGetUser": {
        const name = String(body.Username ?? "").toLowerCase(), u = users.get(name) ?? [...users.values()].find((x) => x.sub === name);
        if (!u) return error(400, "UserNotFoundException", "User does not exist.");
        return json(200, { Username: u.sub, UserAttributes: [{ Name: "sub", Value: u.sub }, { Name: "email", Value: u.email }, { Name: "email_verified", Value: "true" }], Enabled: u.enabled, UserStatus: u.status });
      }
      case "AdminSetUserPassword": {
        const name = String(body.Username ?? "").toLowerCase(), u = users.get(name) ?? [...users.values()].find((x) => x.sub === name);
        if (!u) return error(400, "UserNotFoundException", "User does not exist.");
        const pw = String(body.Password ?? "");
        if (pw.length < 12 || !/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/[0-9]/.test(pw)) return error(400, "InvalidPasswordException", "Password does not conform to policy: Password not long enough");
        u.password = pw; if (body.Permanent === true) u.status = "CONFIRMED";
        return json(200, {});
      }
      case "AdminUserGlobalSignOut": {
        const name = String(body.Username ?? "").toLowerCase(), u = users.get(name) ?? [...users.values()].find((x) => x.sub === name);
        if (!u) return error(400, "UserNotFoundException", "User does not exist.");
        for (const [r, k] of refreshTokens) if (k.email === u.email) refreshTokens.delete(r);
        return json(200, {});
      }
      case "ForgotPassword": {
        if (body.ClientId !== clientId) return error(400, "ResourceNotFoundException", "User pool client does not exist.");
        const u = users.get(String(body.Username ?? "").toLowerCase());
        const delivery = { CodeDeliveryDetails: { Destination: "e***@e***", DeliveryMedium: "EMAIL", AttributeName: "email" } };
        if (!u || !u.enabled || u.status !== "CONFIRMED") return json(200, delivery);   // preventUserExistenceErrors: the same answer, no code
        const code = String(randomBytes(4).readUInt32BE(0) % 1_000_000).padStart(6, "0");
        resets.set(u.email, { code, until: now() + 60 * 60_000, wrong: 0 });
        await customEmail?.({ triggerSource: "CustomEmailSender_ForgotPassword", request: { code: Buffer.from(code).toString("base64"), userAttributes: { sub: u.sub, email: u.email, email_verified: "true" } } });
        return json(200, delivery);
      }
      case "ConfirmForgotPassword": {
        if (body.ClientId !== clientId) return error(400, "ResourceNotFoundException", "User pool client does not exist.");
        const u = users.get(String(body.Username ?? "").toLowerCase()), r = u && resets.get(u.email);
        if (!u || !r || r.wrong >= 5 || r.code !== body.ConfirmationCode) { if (r) r.wrong++; return error(400, "CodeMismatchException", "Invalid verification code provided, please try again."); }
        if (r.until <= now()) return error(400, "ExpiredCodeException", "Invalid code provided, please request a code again.");
        const pw = String(body.Password ?? "");
        if (pw.length < 12 || !/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/[0-9]/.test(pw)) return error(400, "InvalidPasswordException", "Password does not conform to policy: Password not long enough");
        u.password = pw; resets.delete(u.email);
        return json(200, {});
      }
      case "AdminGetUserAuthFactors": {
        const name = String(body.Username ?? "").toLowerCase(), u = users.get(name) ?? [...users.values()].find((x) => x.sub === name);
        if (!u) return error(400, "UserNotFoundException", "User does not exist.");
        return json(200, { Username: u.sub, PreferredMfaSetting: u.secret && u.totp ? "SOFTWARE_TOKEN_MFA" : undefined, UserMFASettingList: u.secret && u.totp ? ["SOFTWARE_TOKEN_MFA"] : [], ConfiguredUserAuthFactors: u.secret ? ["PASSWORD", "SOFTWARE_TOKEN"] : ["PASSWORD"] });
      }
      case "AdminSetUserMFAPreference": {
        const name = String(body.Username ?? "").toLowerCase(), u = users.get(name) ?? [...users.values()].find((x) => x.sub === name);
        if (!u) return error(400, "UserNotFoundException", "User does not exist.");
        if ((body as { SoftwareTokenMfaSettings?: { Enabled?: boolean } }).SoftwareTokenMfaSettings?.Enabled === false) { u.secret = null; u.totp = false; u.lastStep = -1; }
        return json(200, {});
      }
      case "SetUserMFAPreference": {
        // PF-4bp-stg2 (e): the person the access token names (its payload's sub; this fake's own tokens only) turns TOTP MFA
        // on; a person with no authenticator registered is refused.
        let sub = ""; try { sub = String(JSON.parse(Buffer.from(String(body.AccessToken ?? "").split(".")[1] ?? "", "base64url").toString()).sub ?? ""); } catch { /* not ours */ }
        const u = [...users.values()].find((x) => x.sub === sub);
        if (!u) return error(400, "NotAuthorizedException", "Invalid Access Token");
        const totp = (body as { SoftwareTokenMfaSettings?: { Enabled?: boolean } }).SoftwareTokenMfaSettings?.Enabled;
        if (totp === true && !u.secret) return error(400, "InvalidParameterException", "User has not verified software token mfa");
        if (typeof totp === "boolean") u.totp = totp;
        return json(200, {});
      }
      default: return error(400, "InvalidParameterException", `Unknown operation ${op}`);
    }
  }
  return {
    seen, users, sessions, jwks, refreshTokens,
    /** PF-4br: refresh token rotation on (each refresh answers a new RefreshToken and ends the old one). */
    rotate(on = true) { rotating = on; },
    /** PF-4br review: the next REFRESH_TOKEN_AUTH answers a token with auth_time `laterBy` seconds later, or another `sub`. */
    oddNextRefresh(o: { laterBy?: number; sub?: string }) { oddRefresh = o; },
    requestHandler: { async handle(req: HttpRequest, o?: { abortSignal?: AbortSignal }) {
      if (hang > 0) { hang--; const signal = o?.abortSignal; seen.push({ op: "(hung)", body: {}, headers: {}, raw: "" });
        await new Promise<never>((_, no) => { const stop = () => no(Object.assign(new Error("Request aborted"), { name: "AbortError" })); if (signal?.aborted) stop(); else signal?.addEventListener("abort", stop); setTimeout(stop, 30_000); }); }
      const wait = slowOps.get(String(req.headers["x-amz-target"] ?? req.headers["X-Amz-Target"] ?? "").split(".")[1] ?? "");
      if (wait) await new Promise((r) => setTimeout(r, wait));
      return answer(req);
    }, updateHttpClientConfig() {}, httpHandlerConfigs() { return {}; }, destroy() {} },
    /** A person in the pool with a password (the set-password step done), no authenticator app yet. */
    add(email: string, password: string, sub: string = randomUUID()) { const u: User = { sub, email: email.toLowerCase(), password, secret: null, lastStep: -1, status: "CONFIRMED", enabled: true }; users.set(u.email, u); return u; },
    /** PF-4bs part 4: an invited person whose password is not set yet (AdminCreateUser with SUPPRESS: FORCE_CHANGE_PASSWORD). */
    invited(email: string, sub: string = randomUUID()) { const u: User = { sub, email: email.toLowerCase(), password: "", secret: null, lastStep: -1, status: "FORCE_CHANGE_PASSWORD", enabled: true }; users.set(u.email, u); return u; },
    /** The person's current code (once their app is set up), `steps` 30-second steps from now. */
    code(email: string, steps = 0) { const u = users.get(email.toLowerCase())!; return totpAt(u.secret!, Math.floor(now() / 30_000) + steps); },
    /** The next call answers this error. */
    failNext(f: { status: number; type: string; message: string }) { forced.push(f); },
    /** The next call to `op` answers this error. */
    failAt(op: string, f: { status: number; type: string; message: string }) { forcedAt.push({ op, ...f }); },
    /** The next `n` calls never answer (until the caller's abortSignal ends them, as the SDK's handler does). */
    hangNext(n = 1) { hang += n; },
    /** Every call to `op` waits `ms` before it is answered (0: no wait). */
    slow(op: string, ms: number) { if (ms) slowOps.set(op, ms); else slowOps.delete(op); },
    /** Drops every error and hang still waiting (for calls a door never made). */
    clearForced() { forced.length = 0; forcedAt.length = 0; hang = 0; },
    /** AG1-RECOVER: what Cognito hands the custom email sender on ForgotPassword (the code base64 "encrypted"). */
    onCustomEmail(fn: typeof customEmail) { customEmail = fn; },
    /** AG1-RECOVER: the person's current reset code, if any (tests that read it without the mail). */
    resetCode(email: string) { return resets.get(email.toLowerCase())?.code ?? null; },
    /** A misconfigured pool: the password alone gives tokens, with no second step. */
    withoutMfa(on = true) { tokensWithoutMfa = on; },
    /** The next AdminInitiateAuth answers this challenge (e.g. NEW_PASSWORD_REQUIRED). */
    challengeNext(c: string) { nextChallenge = c; },
    /** R1.5 PF-4bp-lim: a sign-in made at Cognito directly, around our doors, as anyone holding the public App client's id
     *  can make one since PF-4bp-stg (#6349) allows ALLOW_USER_AUTH on it: InitiateAuth USER_AUTH (PREFERRED_CHALLENGE
     *  PASSWORD), then RespondToAuthChallenge SOFTWARE_TOKEN_MFA. The pool still checks the password and the app code
     *  (MFA required); the answer is the same access and refresh tokens a door's sign-in gets, or null when either is wrong.
     *  Recorded as op "InitiateAuth" in `seen` (no door ever makes that call: our doors use the admin flow). */
    direct(email: string, password: string, code: string) {
      const u = users.get(email.toLowerCase());
      seen.push({ op: "InitiateAuth", body: { AuthFlow: "USER_AUTH", ClientId: clientId }, headers: {}, raw: "" });
      if (!u || u.status !== "CONFIRMED" || !u.enabled || u.password !== password || !u.secret || !codeOk(u, u.secret, code)) return null;
      const auth = Math.floor(now() / 1000);
      return { AccessToken: accessToken(u, auth), RefreshToken: newRefresh(u, auth), ExpiresIn: 3600 };
    },
  };
}
