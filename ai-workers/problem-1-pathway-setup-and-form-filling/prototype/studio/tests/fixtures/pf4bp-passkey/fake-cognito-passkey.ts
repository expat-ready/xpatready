// PF-4bp part 2: the recorded fake Cognito for the staff pool's passkey calls (cognito-passkey.ts). As the PF-4bs fake
// (tests/fixtures/pf4bs-cognito/fake-sign-in.ts) it is the AWS SDK's own `requestHandler`: the real
// CognitoIdentityProviderClient builds and signs each request (AWS JSON 1.1, the operation in X-Amz-Target, made-up keys),
// this handler keeps it in `seen` and answers from memory in Cognito's shapes. Nothing reaches the network; US$0.
// One pool (relying party `rpId`) and its Passkey client with a secret. It keeps:
//   StartWebAuthnRegistration {AccessToken} → CredentialCreationOptions (rp.id the pool's, user verification required,
//     attestation none); an access token it did not issue → NotAuthorizedException.
//   CompleteWebAuthnRegistration {AccessToken, Credential} → {} after its own checks (written here, apart from the app's
//     webauthn.ts): no open registration → WebAuthnChallengeNotFoundException; rpIdHash not the pool's →
//     WebAuthnRelyingPartyMismatchException; an origin not on the relying party → WebAuthnOriginNotAllowedException; no
//     user verification, wrong challenge or type → NotAuthorizedException.
//   AdminInitiateAuth USER_AUTH {USERNAME, PREFERRED_CHALLENGE WEB_AUTHN, SECRET_HASH} on the Passkey client: a wrong
//     SECRET_HASH or an unknown person → NotAuthorizedException (a pool that prevents existence errors); a person with a
//     passkey → ChallengeName WEB_AUTHN, Session, ChallengeParameters {CREDENTIAL_REQUEST_OPTIONS (a JSON string)}, and
//     USERNAME only when a test turns it on (PF-4bp-stg2: AWS does not promise it, and staging's answer had none);
//     a person with none → ChallengeName PASSWORD (not verified: what a real pool offers then).
//   AdminRespondToAuthChallenge WEB_AUTHN {USERNAME (the pool username or the alias the start sent), CREDENTIAL (a JSON
//     string), SECRET_HASH of that USERNAME}: tokens shaped as Cognito's (payload `username` = the sub); the session once only; the
//     same checks as registration plus the signature and the credential being the person's → tokens; another relying
//     party → WebAuthnRelyingPartyMismatchException (concept §7 M4's recorded answer); anything else → NotAuthorizedException.
// PF-4bp part 4 (PR 1), the same way:
//   ListWebAuthnCredentials {AccessToken, NextToken} → Credentials [{CredentialId, FriendlyCredentialName, RelyingPartyId,
//     AuthenticatorTransports, CreatedAt (epoch seconds)}], PAGE at a time with NextToken (the real page size: not known).
//   DeleteWebAuthnCredential {AccessToken, CredentialId}: not the token's user's → ResourceNotFoundException.
//   SetUserMFAPreference {AccessToken, WebAuthnMfaSettings {Enabled}} → {} (kept as `mfa` on the user).
//   AdminRespondToAuthChallenge WEB_AUTHN while the user's passkey MFA is off → ChallengeName SOFTWARE_TOKEN_MFA (not
//     verified: what a pool requiring MFA asks after a passkey when passkey MFA is off; the staging proof's).
//   AdminInitiateAuth REFRESH_TOKEN_AUTH {REFRESH_TOKEN, SECRET_HASH of the user's pool username} on the Passkey client →
//     a new access token keeping the sign-in's auth time; a token from another client, revoked, or a wrong hash →
//     NotAuthorizedException (not verified: which username a real pool hashes for a refresh).
// Shapes: the SDK's models in the installed 3.1161.0 (AdminInitiateAuthRequest.AuthParameters "USER_AUTH", "WEB_AUTHN"
// ChallengeResponses, StartWebAuthnRegistrationResponse.CredentialCreationOptions, CompleteWebAuthnRegistrationRequest,
// errors.d.ts WebAuthn*Exception), read 7 Dec 2026. **Not captured from a live pool** and not verified: the
// ChallengeParameters names USERNAME and CREDENTIAL_REQUEST_OPTIONS (the concept's, §5), which challenge a person with no
// passkey gets, and which exception a real pool sends for each failed check. The staging proof (the founder's deploy) is
// where they are confirmed.
import { createHash, createHmac, createPublicKey, randomBytes, randomUUID, verify, type KeyObject } from "node:crypto";
import { Readable } from "node:stream";
import { uncbor } from "./authenticator.ts";

type HttpRequest = { method: string; hostname: string; path: string; headers: Record<string, string>; body?: unknown };
type Cred = { id?: string; response?: { attestationObject?: string; clientDataJSON?: string; authenticatorData?: string; signature?: string } } | null;
type Body = { AccessToken?: string; CredentialId?: string; NextToken?: string; WebAuthnMfaSettings?: { Enabled?: boolean }; Credential?: Cred; UserPoolId?: string; ClientId?: string; AuthFlow?: string; AuthParameters?: Record<string, string>; ChallengeName?: string; Session?: string; ChallengeResponses?: Record<string, string> };
type User = { sub: string; /** QA-1078: the pool username when a test gives one other than the sub. */ username?: string; email: string; token: string; keys: { id: string; key: KeyObject; count: number; at: number }[]; adding: string | null; mfa: boolean; refresh: Set<string>;
  /** PF-4bp-stg2 (e): TOTP MFA turned on (UserMFASettingList); a TOTP authenticator registered (set up). */
  totp: boolean; totpRegistered: boolean };
/** Passkeys per ListWebAuthnCredentials page here (Sample: small, so a person with 3 or more pages through). */
const PAGE = 2;

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  ({ response: { statusCode: status, headers: { "content-type": "application/x-amz-json-1.1", "x-amzn-requestid": "pf4bp-recorded-0001", ...headers }, body: Readable.from([Buffer.from(JSON.stringify(body))]) } });
const error = (status: number, type: string, message: string, extra: Record<string, string> = {}) => json(status, { __type: type, message, ...extra }, { "x-amzn-errortype": `${type}:` });
const sha = (x: Buffer | string) => createHash("sha256").update(x).digest();
const b64u = (s: unknown) => Buffer.from(String(s ?? ""), "base64url");
class Refuse extends Error { constructor(readonly type: string) { super(type); } }

export function fakeCognitoPasskey(poolId: string, clientId: string, clientSecret: string, rpId: string, now: () => number = Date.now) {
  const users = new Map<string, User>(), byToken = new Map<string, User>(), sessions = new Map<string, { email: string; challenge: string }>(), seen: { op: string; body: Body }[] = [];
  const hash = (username: string) => createHmac("sha256", clientSecret).update(username + clientId).digest("base64");
  const originOk = (origin: unknown) => { try { const u = new URL(String(origin)); return u.protocol === "https:" && (u.hostname === rpId || u.hostname.endsWith(`.${rpId}`)); } catch { return false; } };
  /** The client data and authenticator data checks both ceremonies share. */
  const check = (cdRaw: Buffer, type: string, challenge: string, authData: Buffer) => {
    const cd = JSON.parse(cdRaw.toString("utf8"));
    if (!authData.subarray(0, 32).equals(sha(rpId))) throw new Refuse("WebAuthnRelyingPartyMismatchException");
    if (!originOk(cd.origin)) throw new Refuse("WebAuthnOriginNotAllowedException");
    if (cd.type !== type || cd.challenge !== challenge || !(authData[32] & 0x01) || !(authData[32] & 0x04)) throw new Refuse("NotAuthorizedException");
  };
  // PF-4bp-stg2: shaped as a Cognito access token (header.payload.signature) whose payload names the pool `username`
  // (the sub here) and the Passkey client, as a real one does; the fake still knows it by the whole string.
  const access = (u: User) => {
    const part = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const t = `${part({ alg: "RS256", kid: "fake" })}.${part({ sub: u.sub, username: u.username ?? u.sub, client_id: clientId, token_use: "access" })}.${randomBytes(16).toString("base64url")}`;
    byToken.set(t, u); return t;
  };
  const tokens = (u: User) => { const rt = `refresh.${randomBytes(32).toString("base64url")}`; u.refresh.add(rt); return json(200, { ChallengeParameters: {}, AuthenticationResult: { AccessToken: access(u), ExpiresIn: 3600, TokenType: "Bearer", RefreshToken: rt, IdToken: "id.fake" } }); };

  const failNext: string[] = [], dropNext: string[] = [], failOp = new Map<string, { type: string; message?: string; reasonCode?: string }>();
  // PF-4bp-stg2: the WEB_AUTHN challenge carries USERNAME only when a test asks (AWS does not promise it; staging's had none).
  let giveUsername = false, emailAnswer = true;   // emailAnswer off: the pool refuses the email as the answer's USERNAME (fresh review: not known which a real pool does)
  function answer(req: HttpRequest) {
    const raw = typeof req.body === "string" ? req.body : req.body ? new TextDecoder().decode(req.body as Uint8Array) : "";
    const op = String(req.headers["x-amz-target"] ?? req.headers["X-Amz-Target"] ?? "").split(".")[1] ?? "", body: Body = raw ? JSON.parse(raw) : {};
    seen.push({ op, body });
    const once = failOp.get(op);
    if (once) { failOp.delete(op); return error(400, once.type, once.message ?? "Refused.", once.reasonCode ? { reasonCode: once.reasonCode } : {}); }
    try {
      switch (op) {
        case "StartWebAuthnRegistration": {
          const u = byToken.get(String(body.AccessToken));
          if (!u) return error(400, "NotAuthorizedException", "Invalid Access Token");
          u.adding = randomBytes(32).toString("base64url");
          return json(200, { CredentialCreationOptions: { challenge: u.adding, rp: { id: rpId, name: "xr-staging-staff" }, user: { id: Buffer.from(u.sub).toString("base64url"), name: u.sub, displayName: u.email },
            pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], timeout: 180000, attestation: "none",
            authenticatorSelection: { residentKey: "required", userVerification: "required" }, excludeCredentials: u.keys.map((k) => ({ type: "public-key", id: k.id })) } });
        }
        case "CompleteWebAuthnRegistration": {
          const u = byToken.get(String(body.AccessToken));
          if (!u) return error(400, "NotAuthorizedException", "Invalid Access Token");
          const challenge = u.adding; u.adding = null;
          if (!challenge) return error(400, "WebAuthnChallengeNotFoundException", "Challenge not found or expired.");
          const c = body.Credential, att = uncbor(b64u(c?.response?.attestationObject))[0] as Map<string, unknown>, authData = att.get("authData") as Buffer;
          check(b64u(c?.response?.clientDataJSON), "webauthn.create", challenge, authData);
          const len = authData.readUInt16BE(53), id = authData.subarray(55, 55 + len), cose = uncbor(authData, 55 + len)[0] as Map<number, Buffer>;
          const key = createPublicKey({ key: { kty: "EC", crv: "P-256", x: cose.get(-2)!.toString("base64url"), y: cose.get(-3)!.toString("base64url") }, format: "jwk" });
          u.keys.push({ id: id.toString("base64url"), key, count: 0, at: now() });
          return json(200, {});
        }
        case "AdminInitiateAuth": {
          if (failNext.length) { const t = failNext.shift()!; return error(400, t, "Refused."); }
          if (body.UserPoolId !== poolId || body.ClientId !== clientId) return error(400, "ResourceNotFoundException", "User pool client does not exist.");
          if (body.AuthFlow === "REFRESH_TOKEN_AUTH") {
            const rt = String(body.AuthParameters?.REFRESH_TOKEN ?? ""), u = [...users.values()].find((x) => x.refresh.has(rt));
            if (!u || body.AuthParameters?.SECRET_HASH !== hash(u.sub)) return error(400, "NotAuthorizedException", "Invalid Refresh Token");
            return json(200, { ChallengeParameters: {}, AuthenticationResult: { AccessToken: access(u), ExpiresIn: 3600, TokenType: "Bearer", IdToken: "id.fake" } });
          }
          if (body.AuthFlow !== "USER_AUTH") return error(400, "InvalidParameterException", "Auth flow not enabled for this client");
          const email = String(body.AuthParameters?.USERNAME ?? "").toLowerCase(), u = users.get(email);
          if (body.AuthParameters?.SECRET_HASH !== hash(String(body.AuthParameters?.USERNAME ?? ""))) return error(400, "NotAuthorizedException", "Client secret hash does not match.");
          if (!u) return error(400, "NotAuthorizedException", "Incorrect username or password.");
          const session = randomBytes(256).toString("base64url");
          if (!u.keys.length || body.AuthParameters?.PREFERRED_CHALLENGE !== "WEB_AUTHN") { sessions.set(session, { email, challenge: "" }); return json(200, { ChallengeName: "PASSWORD", Session: session, ChallengeParameters: {}, AvailableChallenges: ["PASSWORD"] }); }
          const challenge = randomBytes(32).toString("base64url");
          sessions.set(session, { email, challenge });
          const params: Record<string, string> = { ...(giveUsername ? { USERNAME: u.sub } : {}), CREDENTIAL_REQUEST_OPTIONS: JSON.stringify({ challenge, rpId, timeout: 180000, userVerification: "required", allowCredentials: u.keys.map((k) => ({ type: "public-key", id: k.id })) }) };
          // PF-4bp-stg2: a test can drop a parameter from the next WEB_AUTHN challenge (which ones a real pool sends: not known).
          for (const k of dropNext.splice(0)) delete params[k];
          return json(200, { ChallengeName: "WEB_AUTHN", Session: session, ChallengeParameters: params });
        }
        case "AdminRespondToAuthChallenge": {
          if (body.UserPoolId !== poolId || body.ClientId !== clientId) return error(400, "ResourceNotFoundException", "User pool client does not exist.");
          const s = sessions.get(String(body.Session)); sessions.delete(String(body.Session));
          const r = body.ChallengeResponses ?? {}, u = s && users.get(s.email);
          if (!s || !u || body.ChallengeName !== "WEB_AUTHN" || !s.challenge || (r.USERNAME !== u.sub && r.USERNAME !== u.username && (!emailAnswer || r.USERNAME !== s.email)) || r.SECRET_HASH !== hash(String(r.USERNAME))) return error(400, "NotAuthorizedException", "Invalid session for the user.");
          const c = JSON.parse(String(r.CREDENTIAL ?? "null")) as Cred, authData = b64u(c?.response?.authenticatorData), cdRaw = b64u(c?.response?.clientDataJSON);
          check(cdRaw, "webauthn.get", s.challenge, authData);
          const k = u.keys.find((x) => x.id === c?.id);
          if (!k || !verify("sha256", Buffer.concat([authData, sha(cdRaw)]), k.key, b64u(c?.response?.signature))) return error(400, "NotAuthorizedException", "Incorrect passkey.");
          const count = authData.readUInt32BE(33);
          if (count <= k.count && (count || k.count)) return error(400, "NotAuthorizedException", "Incorrect passkey.");
          k.count = count;
          if (!u.mfa) return json(200, { ChallengeName: "SOFTWARE_TOKEN_MFA", Session: randomBytes(64).toString("base64url"), ChallengeParameters: {} });
          return tokens(u);
        }
        case "ListWebAuthnCredentials": {
          const u = byToken.get(String(body.AccessToken));
          if (!u) return error(400, "NotAuthorizedException", "Invalid Access Token");
          const from = body.NextToken ? Number(Buffer.from(body.NextToken, "base64url").toString()) : 0, page = u.keys.slice(from, from + PAGE);
          return json(200, { Credentials: page.map((k, i) => ({ CredentialId: k.id, FriendlyCredentialName: `Passkey ${from + i + 1}`, RelyingPartyId: rpId, AuthenticatorTransports: ["internal"], CreatedAt: k.at / 1000 })),
            ...(from + PAGE < u.keys.length ? { NextToken: Buffer.from(String(from + PAGE)).toString("base64url") } : {}) });
        }
        case "DeleteWebAuthnCredential": {
          const u = byToken.get(String(body.AccessToken));
          if (!u) return error(400, "NotAuthorizedException", "Invalid Access Token");
          const i = u.keys.findIndex((k) => k.id === body.CredentialId);
          if (i < 0) return error(400, "ResourceNotFoundException", "Credential not found.");
          u.keys.splice(i, 1);
          return json(200, {});
        }
        case "SetUserMFAPreference": {
          const u = byToken.get(String(body.AccessToken));
          if (!u) return error(400, "NotAuthorizedException", "Invalid Access Token");
          // PF-4bp-stg2 (e): WebAuthn MFA on needs another MFA method on (WebAuthnMfaSettingsType: "The user must also have
          // at least one other MFA method such as SMS, TOTP, or email activated"); TOTP on needs a registered authenticator.
          // Staging's refusal was InvalidParameterException; its message and reasonCode here are made up (not captured).
          const b2 = body as Body & { SoftwareTokenMfaSettings?: { Enabled?: boolean } };
          if (b2.SoftwareTokenMfaSettings?.Enabled === true && !u.totpRegistered) return error(400, "InvalidParameterException", "User has not verified software token mfa");
          if (body.WebAuthnMfaSettings?.Enabled === true && !(b2.SoftwareTokenMfaSettings?.Enabled ?? u.totp)) return error(400, "InvalidParameterException", "At least one other MFA method must be enabled");
          if (typeof b2.SoftwareTokenMfaSettings?.Enabled === "boolean") u.totp = b2.SoftwareTokenMfaSettings.Enabled;
          if (typeof body.WebAuthnMfaSettings?.Enabled === "boolean") u.mfa = body.WebAuthnMfaSettings.Enabled;
          return json(200, {});
        }
        default: return error(400, "InvalidParameterException", `Unknown operation ${op}`);
      }
    } catch (e) {
      if (e instanceof Refuse) return error(400, e.type, "Refused.");
      return error(400, "NotAuthorizedException", "Invalid credential.");
    }
  }
  return {
    seen, users,
    /** The next AdminInitiateAuth answers with this error type (break m3: account states Cognito reports as errors). */
    failNext(type: string) { failNext.push(type); },
    /** PF-4bp-stg2: the next WEB_AUTHN challenge comes without these ChallengeParameters. */
    dropNext(...names: string[]) { dropNext.push(...names); },
    /** The next call of `op` answers with this error type (part 4: a failing MFA call, m5). */
    failOnce(op: string, type: string, o: { message?: string; reasonCode?: string } = {}) { failOp.set(op, { type, ...o }); },
    /** PF-4bp-stg2: whether the next WEB_AUTHN challenges carry USERNAME (the pool username). Default: not. */
    usernameInChallenge(on: boolean) { giveUsername = on; },
    emailInAnswer(on: boolean) { emailAnswer = on; },
    /** AdminUserGlobalSignOut's effect on refresh tokens (every one of the person's ends). */
    /** QA-1078: give the person a pool username other than their sub (the access token's `username` claim). A refresh's
     *  SECRET_HASH still takes the sub, as AWS says for a pool without username as a sign-in attribute ("Computing secret
     *  hash values", docs.aws.amazon.com/cognito/latest/developerguide/signing-up-users-in-your-app.html, read 12 Dec 2026). */
    poolUsername(email: string, name: string) { const u = users.get(email.toLowerCase()); if (u) u.username = name; },
    signOut(email: string) { users.get(email.toLowerCase())?.refresh.clear(); },
    requestHandler: { async handle(req: HttpRequest) { return answer(req); }, updateHttpClientConfig() {}, httpHandlerConfigs() { return {}; }, destroy() {} },
    /** A confirmed person in the pool, signed in (an access token the fake recognises), with no passkey. */
    add(email: string) { const u: User = { sub: randomUUID(), email: email.toLowerCase(), token: `access.${randomBytes(24).toString("base64url")}`, keys: [], adding: null, mfa: false, refresh: new Set(), totp: false, totpRegistered: true }; users.set(u.email, u); byToken.set(u.token, u); return u; },
  };
}
