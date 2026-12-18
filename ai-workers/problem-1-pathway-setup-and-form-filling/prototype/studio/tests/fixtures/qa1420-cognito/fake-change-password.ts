// QA-1420: a recorded fake of Amazon Cognito's ChangePassword for the staff pool, as the AWS SDK's own `requestHandler` (the
// pattern of tests/fixtures/pf4bp-passkey): the real CognitoIdentityProviderClient builds each request (AWS JSON 1.1, the
// operation in X-Amz-Target), this handler keeps it in `seen` and answers from memory in Cognito's shapes. No network; US$0.
//   ChangePassword {PreviousPassword, ProposedPassword, AccessToken} → {} and the password changed, when:
//     - the access token is one it issued (else NotAuthorizedException);
//     - after `limit` wrong previous passwords for the user → LimitExceededException (Cognito's "Attempt limit exceeded");
//     - PreviousPassword is the user's (else NotAuthorizedException, counted);
//     - ProposedPassword meets the pool's policy (the CDK's: 12+, upper, lower, digit; else InvalidPasswordException);
//     - ProposedPassword is not among the last `history` passwords (else PasswordHistoryPolicyViolationException).
//   Unknown outcomes (review r1 Important 1): `applyThenFail(type)` changes the password and then answers that error once;
//     `applyThenHang(ms)` changes it and answers only after `ms` (past the adapter's deadline, so the SDK aborts).
//   Any other operation → a 400 UnknownOperationException, so an Admin call would show in `seen` and fail the check.
// Shapes: the SDK's models in the installed 3.1161.0 (ChangePasswordRequest, ChangePasswordCommand.d.ts's errors), read
// 18 Dec 2026. Not captured from a live pool: which error a real pool sends after repeated wrong previous passwords is
// not verified here (the staging walk's).
import { randomBytes } from "node:crypto";
import { Readable } from "node:stream";

type HttpRequest = { method: string; hostname: string; path: string; headers: Record<string, string>; body?: unknown };
type Body = { PreviousPassword?: string; ProposedPassword?: string; AccessToken?: string };
type User = { email: string; token: string; passwords: string[]; wrong: number };

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  ({ response: { statusCode: status, headers: { "content-type": "application/x-amz-json-1.1", "x-amzn-requestid": "qa1420-recorded-0001", ...headers }, body: Readable.from([Buffer.from(JSON.stringify(body))]) } });
const error = (status: number, type: string, message: string) => json(status, { __type: type, message }, { "x-amzn-errortype": `${type}:` });
const policyOk = (p: string) => p.length >= 12 && /[A-Z]/.test(p) && /[a-z]/.test(p) && /[0-9]/.test(p);

export function fakeCognitoChangePassword(o: { limit?: number; history?: number } = {}) {
  const limit = o.limit ?? 5, history = o.history ?? 3;
  const users = new Map<string, User>(), byToken = new Map<string, User>(), seen: { op: string; body: Body; target: string }[] = [];
  let failNext: string | null = null, afterApply: string | null = null, beforeFail: (() => Promise<void>) | null = null, hangMs = 0, badBody = false;
  async function answer(req: HttpRequest, signal?: AbortSignal) {
    const raw = typeof req.body === "string" ? req.body : req.body ? new TextDecoder().decode(req.body as Uint8Array) : "";
    const target = String(req.headers["x-amz-target"] ?? req.headers["X-Amz-Target"] ?? ""), op = target.split(".")[1] ?? "", body: Body = raw ? JSON.parse(raw) : {};
    seen.push({ op, body, target });
    if (failNext) { const t = failNext; failNext = null; return error(t === "InternalErrorException" ? 500 : 400, t, "Refused."); }
    if (op !== "ChangePassword") return error(400, "UnknownOperationException", "Not recorded.");
    const u = byToken.get(String(body.AccessToken));
    if (!u) return error(400, "NotAuthorizedException", "Invalid Access Token");
    if (u.wrong >= limit) return error(400, "LimitExceededException", "Attempt limit exceeded, please try after some time.");
    if (body.PreviousPassword !== u.passwords[0]) { u.wrong++; return error(400, "NotAuthorizedException", "Incorrect username or password."); }
    const next = String(body.ProposedPassword ?? "");
    if (!policyOk(next)) return error(400, "InvalidPasswordException", "Password does not conform to policy.");
    if (u.passwords.slice(0, history).includes(next)) return error(400, "PasswordHistoryPolicyViolationException", "Password has previously been used.");
    u.passwords.unshift(next); u.wrong = 0;
    if (afterApply) { const t = afterApply; afterApply = null; if (beforeFail) { const f = beforeFail; beforeFail = null; await f(); } return error(t === "InternalErrorException" ? 500 : 400, t, "Refused."); }
    if (hangMs) {   // as a real handler: the SDK's abortSignal ends the wait with an AbortError (the change already made)
      const ms = hangMs; hangMs = 0;
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(resolve, ms);
        signal?.addEventListener("abort", () => { clearTimeout(t); reject(Object.assign(new Error("Request aborted"), { name: "AbortError" })); }, { once: true });
      });
    }
    if (badBody) { badBody = false; return { response: { statusCode: 200, headers: { "content-type": "application/x-amz-json-1.1", "x-amzn-requestid": "qa1420-recorded-0002" }, body: Readable.from([Buffer.from("{not json")]) } }; }
    return json(200, {});
  }
  return {
    users, seen,
    /** A pool user with a password and an access token (made up here; the app's guard is not under test). */
    add(email: string, password: string) { const u: User = { email, token: `access.${randomBytes(24).toString("base64url")}`, passwords: [password], wrong: 0 }; users.set(email, u); byToken.set(u.token, u); return u; },
    passwordOf(email: string) { return users.get(email)?.passwords[0]; },
    failOnce(type: string) { failNext = type; },
    /** Changes the password, then fails with `type`; `before` runs first (a test starts a competing lock there). */
    applyThenFail(type: string, before?: () => Promise<void>) { afterApply = type; beforeFail = before ?? null; },
    applyThenHang(ms: number) { hangMs = ms; },
    /** Changes the password, then answers 200 with a body the SDK cannot read (review r2 Nit 6). */
    applyThenBadBody() { badBody = true; },
    requestHandler: { async handle(req: HttpRequest, o?: { abortSignal?: AbortSignal }) { return answer(req, o?.abortSignal); }, updateHttpClientConfig() {}, httpHandlerConfigs() { return {}; }, destroy() {} },
  };
}
