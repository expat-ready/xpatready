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
//     passkey → ChallengeName WEB_AUTHN, Session, ChallengeParameters {USERNAME, CREDENTIAL_REQUEST_OPTIONS (a JSON string)};
//     a person with none → ChallengeName PASSWORD (not verified: what a real pool offers then).
//   AdminRespondToAuthChallenge WEB_AUTHN {USERNAME, CREDENTIAL (a JSON string), SECRET_HASH}: the session once only; the
//     same checks as registration plus the signature and the credential being the person's → tokens; another relying
//     party → WebAuthnRelyingPartyMismatchException (concept §7 M4's recorded answer); anything else → NotAuthorizedException.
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
type Body = { AccessToken?: string; Credential?: Cred; UserPoolId?: string; ClientId?: string; AuthFlow?: string; AuthParameters?: Record<string, string>; ChallengeName?: string; Session?: string; ChallengeResponses?: Record<string, string> };
type User = { sub: string; email: string; token: string; keys: { id: string; key: KeyObject; count: number }[]; adding: string | null };

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  ({ response: { statusCode: status, headers: { "content-type": "application/x-amz-json-1.1", "x-amzn-requestid": "pf4bp-recorded-0001", ...headers }, body: Readable.from([Buffer.from(JSON.stringify(body))]) } });
const error = (status: number, type: string, message: string) => json(status, { __type: type, message }, { "x-amzn-errortype": `${type}:` });
const sha = (x: Buffer | string) => createHash("sha256").update(x).digest();
const b64u = (s: unknown) => Buffer.from(String(s ?? ""), "base64url");
class Refuse extends Error { constructor(readonly type: string) { super(type); } }

export function fakeCognitoPasskey(poolId: string, clientId: string, clientSecret: string, rpId: string) {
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
  const tokens = (u: User) => json(200, { ChallengeParameters: {}, AuthenticationResult: { AccessToken: `access.${u.sub}.${randomBytes(16).toString("base64url")}`, ExpiresIn: 3600, TokenType: "Bearer", RefreshToken: `refresh.${randomBytes(32).toString("base64url")}`, IdToken: "id.fake" } });

  const failNext: string[] = [];
  function answer(req: HttpRequest) {
    const raw = typeof req.body === "string" ? req.body : req.body ? new TextDecoder().decode(req.body as Uint8Array) : "";
    const op = String(req.headers["x-amz-target"] ?? req.headers["X-Amz-Target"] ?? "").split(".")[1] ?? "", body: Body = raw ? JSON.parse(raw) : {};
    seen.push({ op, body });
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
          u.keys.push({ id: id.toString("base64url"), key, count: 0 });
          return json(200, {});
        }
        case "AdminInitiateAuth": {
          if (failNext.length) { const t = failNext.shift()!; return error(400, t, "Refused."); }
          if (body.UserPoolId !== poolId || body.ClientId !== clientId) return error(400, "ResourceNotFoundException", "User pool client does not exist.");
          if (body.AuthFlow !== "USER_AUTH") return error(400, "InvalidParameterException", "Auth flow not enabled for this client");
          const email = String(body.AuthParameters?.USERNAME ?? "").toLowerCase(), u = users.get(email);
          if (body.AuthParameters?.SECRET_HASH !== hash(String(body.AuthParameters?.USERNAME ?? ""))) return error(400, "NotAuthorizedException", "Client secret hash does not match.");
          if (!u) return error(400, "NotAuthorizedException", "Incorrect username or password.");
          const session = randomBytes(256).toString("base64url");
          if (!u.keys.length || body.AuthParameters?.PREFERRED_CHALLENGE !== "WEB_AUTHN") { sessions.set(session, { email, challenge: "" }); return json(200, { ChallengeName: "PASSWORD", Session: session, ChallengeParameters: {}, AvailableChallenges: ["PASSWORD"] }); }
          const challenge = randomBytes(32).toString("base64url");
          sessions.set(session, { email, challenge });
          return json(200, { ChallengeName: "WEB_AUTHN", Session: session, ChallengeParameters: { USERNAME: u.sub, CREDENTIAL_REQUEST_OPTIONS: JSON.stringify({ challenge, rpId, timeout: 180000, userVerification: "required", allowCredentials: u.keys.map((k) => ({ type: "public-key", id: k.id })) }) } });
        }
        case "AdminRespondToAuthChallenge": {
          if (body.UserPoolId !== poolId || body.ClientId !== clientId) return error(400, "ResourceNotFoundException", "User pool client does not exist.");
          const s = sessions.get(String(body.Session)); sessions.delete(String(body.Session));
          const r = body.ChallengeResponses ?? {}, u = s && users.get(s.email);
          if (!s || !u || body.ChallengeName !== "WEB_AUTHN" || !s.challenge || r.USERNAME !== u.sub || r.SECRET_HASH !== hash(String(r.USERNAME))) return error(400, "NotAuthorizedException", "Invalid session for the user.");
          const c = JSON.parse(String(r.CREDENTIAL ?? "null")) as Cred, authData = b64u(c?.response?.authenticatorData), cdRaw = b64u(c?.response?.clientDataJSON);
          check(cdRaw, "webauthn.get", s.challenge, authData);
          const k = u.keys.find((x) => x.id === c?.id);
          if (!k || !verify("sha256", Buffer.concat([authData, sha(cdRaw)]), k.key, b64u(c?.response?.signature))) return error(400, "NotAuthorizedException", "Incorrect passkey.");
          const count = authData.readUInt32BE(33);
          if (count <= k.count && (count || k.count)) return error(400, "NotAuthorizedException", "Incorrect passkey.");
          k.count = count;
          return tokens(u);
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
    requestHandler: { async handle(req: HttpRequest) { return answer(req); }, updateHttpClientConfig() {}, httpHandlerConfigs() { return {}; }, destroy() {} },
    /** A confirmed person in the pool, signed in (an access token the fake recognises), with no passkey. */
    add(email: string) { const u: User = { sub: randomUUID(), email: email.toLowerCase(), token: `access.${randomBytes(24).toString("base64url")}`, keys: [], adding: null }; users.set(u.email, u); byToken.set(u.token, u); return u; },
  };
}
