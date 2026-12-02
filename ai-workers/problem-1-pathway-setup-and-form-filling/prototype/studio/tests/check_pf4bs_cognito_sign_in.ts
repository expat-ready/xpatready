// PF-4bs part 2b (R1.5; concept r3 §2 and §6 item 2b, approved 24 Nov on #3214): the Cognito side of SignInPort
// (api/src/platform/identity/session/cognito-sign-in.ts) on the recorded fake Cognito (tests/fixtures/pf4bc-cognito: the
// SDK's own request handler, so the real client builds and signs every request and nothing reaches the network). The
// part's "Done when", a pass and a fail each: one contract suite on both adapters (pass; wrong password; wrong code; a code
// once); an ended or used provider session is "expired"; never a sign-in without the second step; a provider error is the
// port's error in our words; not set up → 503 with no call; the password in no log line (our lines and the SDK's logger).
// The door's own expiry, tampering and Nest's answers on Cognito: tests/check_pf4bs_sign_in.ts DW8. No AWS account, no
// network, no database, no model call (US$0).
//   tsx studio/tests/check_pf4bs_cognito_sign_in.ts
import { randomBytes, randomUUID } from "node:crypto";
import { runContract } from "../ports/contracts/contract.ts";
import { signInPortContract, type SignInHarness } from "../ports/contracts/sign-in-port.contract.ts";
import { fakeCognito, hotp, unb32 } from "./fixtures/pf4bc-cognito/fake-cognito.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
let printed = "";   // everything this process prints, scanned for the passwords and the made-up keys
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((chunk: unknown, ...a: unknown[]) => { printed += String(chunk); return (w as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof s.write; }
const sdkLog: string[] = [];   // everything the SDK's logger was handed (debug, info, warn, error)
const logger = Object.fromEntries(["trace", "debug", "info", "warn", "error"].map((k) => [k, (...a: unknown[]) => { sdkLog.push(a.map((x) => { try { return typeof x === "string" ? x : JSON.stringify(x); } catch { return String(x); } }).join(" ")); }])) as never;

const { LocalSignIn, LOCAL_SAMPLE_PASSWORD, SignInDoor } = await import("../api/src/platform/identity/session/sign-in.ts");
const { CognitoSignIn } = await import("../api/src/platform/identity/session/cognito-sign-in.ts");
const KEY_ID = `AKIAPF4BS${randomBytes(8).toString("hex").toUpperCase().slice(0, 11)}`, SECRET = `pf4bs-secret-${randomBytes(24).toString("base64url")}`;   // made by this run, never real
const POOL = "ca-central-1_Pf4bsPool", CLIENT = "pf4bs-staff-client", config = { userPoolId: POOL, clientId: CLIENT, mfaRequired: true };
const passwords: string[] = [];
const newPassword = () => { const p = `Pf4bs-pw-${randomBytes(9).toString("base64url")}`; passwords.push(p); return p; };
const personOf = () => ({ staffId: randomUUID(), firmId: randomUUID(), firmKey: "firm-a", active: true, locked: false });
let n = 0;
const makeCognito = (o: { sessionLength?: number } = {}) => {
  let t = Date.parse("2026-12-02T03:00:00Z");
  const fake = fakeCognito(POOL, { clientId: CLIENT, now: () => t, ...o });
  const port = new CognitoSignIn(config, { requestHandler: fake.requestHandler as never, credentials: { accessKeyId: KEY_ID, secretAccessKey: SECRET }, logger });
  const person = () => { const email = `pf4bs.person${++n}@example.com`, password = newPassword(); fake.person(email, password); return { email, password, person: personOf() }; };
  return { port, fake, person, now: () => t, advance: (ms: number) => { t += ms; } };
};
type Problem = { getStatus?: () => number; getResponse?: () => Record<string, string> };
const problemOf = async (f: () => Promise<unknown>) => {
  try { const v = await f(); return { value: v, status: 0, body: {} as Record<string, string>, text: "" }; }
  catch (e) { const x = e as Problem; return { value: null, status: x?.getStatus?.() ?? 0, body: x?.getResponse?.() ?? {}, text: JSON.stringify(x?.getResponse?.() ?? String(e)) }; }
};
/** The fake's `k`-th answer from now (1 = the next) is `body` with 200 (a malformed answer mid-call). */
const answerAt = (fake: ReturnType<typeof fakeCognito>, k: number, body: unknown) => {
  const h = fake.requestHandler as { handle: (...a: unknown[]) => Promise<unknown> }, first = h.handle.bind(h);
  let i = 0; h.handle = async (...a: unknown[]) => { if (++i === k) fake.overrideNext(body); return first(...a); };
};
const codeFrom = (key: string, at: number) => hotp(unb32(key), Math.floor(at / 30_000));

// ---------------------------------------------------------------------------- the port's contract, both adapters
await runContract(signInPortContract, "LocalSignIn", (): SignInHarness => {
  let t = Date.parse("2026-12-02T03:00:00Z");
  const port = new LocalSignIn(randomBytes(32), () => t);
  return { port, person: () => ({ email: `local.person${++n}@example.com`, password: LOCAL_SAMPLE_PASSWORD, person: personOf() }), now: () => t, advance: (ms) => { t += ms; } };
}, ok);
const contractFakes: ReturnType<typeof fakeCognito>[] = [];
await runContract(signInPortContract, "CognitoSignIn", (): SignInHarness => { const c = makeCognito(); contractFakes.push(c.fake); return c; }, ok);

// ------------------------------------------------------------------------------------ the requests are the SDK's
{
  const seen = contractFakes.flatMap((f) => f.seen);
  const inits = seen.filter((s) => s.op === "AdminInitiateAuth"), responds = seen.filter((s) => s.op === "AdminRespondToAuthChallenge");
  ok("PF-4bs 2b pass: every AdminInitiateAuth sent ADMIN_USER_PASSWORD_AUTH with the staff pool and its client, USERNAME and PASSWORD, signed with the given key (AWS JSON 1.1)",
    inits.length >= 8 && inits.every((s) => s.body.AuthFlow === "ADMIN_USER_PASSWORD_AUTH" && s.body.UserPoolId === POOL && s.body.ClientId === CLIENT && typeof s.body.AuthParameters?.USERNAME === "string" && typeof s.body.AuthParameters?.PASSWORD === "string" && s.headers["x-amz-target"] === "AWSCognitoIdentityProviderService.AdminInitiateAuth" && (s.headers.authorization ?? "").includes(KEY_ID)), inits.map((s) => s.body.AuthFlow));
  ok("PF-4bs 2b pass: every AdminRespondToAuthChallenge named SOFTWARE_TOKEN_MFA (with the code) or MFA_SETUP (after VerifySoftwareToken), with the pool and client",
    responds.length >= 6 && responds.every((s) => s.body.UserPoolId === POOL && s.body.ClientId === CLIENT && typeof s.body.ChallengeResponses?.USERNAME === "string" && ((s.body.ChallengeName === "SOFTWARE_TOKEN_MFA" && /^\d{6}$/.test(s.body.ChallengeResponses.SOFTWARE_TOKEN_MFA_CODE)) || (s.body.ChallengeName === "MFA_SETUP" && !("SOFTWARE_TOKEN_MFA_CODE" in s.body.ChallengeResponses)))), responds.map((s) => s.body.ChallengeName));
  const c = makeCognito(), p = c.person();
  const a = await c.port.password(p.email, p.password, p.person);
  const ops1 = c.fake.seen.map((s) => s.op);
  ok("PF-4bs 2b pass: a first sign-in is AdminInitiateAuth (MFA_SETUP) then AssociateSoftwareToken with that session; the key is Cognito's SecretCode",
    a.ok && a.step === "set-up" && JSON.stringify(ops1) === JSON.stringify(["AdminInitiateAuth", "AssociateSoftwareToken"]) && c.fake.seen[1].body.Session && typeof a.key === "string" && /^[A-Z2-7]{32}$/.test(a.key), { a, ops1 });
  const r = a.ok ? await c.port.code({ session: a.session, username: a.username, step: "set-up" }, codeFrom(a.key!, c.now())) : null;
  const ops2 = c.fake.seen.map((s) => s.op).slice(2);
  ok("PF-4bs 2b pass: set-up is VerifySoftwareToken then AdminRespondToAuthChallenge MFA_SETUP with Verify's session; the answer carries Cognito's access token and its lifetime",
    r?.ok && typeof r.token === "string" && r.token.startsWith("pf4bs-fake-access.") && r.expiresIn === 3600 && JSON.stringify(ops2) === JSON.stringify(["VerifySoftwareToken", "AdminRespondToAuthChallenge"]) && c.fake.seen[3].body.ChallengeName === "MFA_SETUP" && c.fake.users.get(p.email)!.totp, { r, ops2 });
  ok("PF-4bs 2b pass (review R2-1): the challenge's USERNAME is the username AdminInitiateAuth returned (USER_ID_FOR_SRP, the sub), never the email alias",
    a.ok && a.username === c.fake.users.get(p.email)!.sub && c.fake.seen[0].body.AuthParameters.USERNAME === p.email && c.fake.seen[3].body.ChallengeResponses.USERNAME === a.username && a.username !== p.email, a);
  const c2 = makeCognito(), p2 = c2.person(); c2.fake.overrideNext({ ChallengeName: "SOFTWARE_TOKEN_MFA", Session: "s".repeat(40), ChallengeParameters: {} });
  const noId = await c2.port.password(p2.email, p2.password, p2.person), again = await c2.port.password(p2.email, p2.password, p2.person);
  ok("PF-4bs 2b fail (break m1): an answer with no USER_ID_FOR_SRP falls back to the email (never an empty username); a normal answer for the same person gives the sub",
    noId.ok && noId.username === p2.email && again.ok && again.username === c2.fake.users.get(p2.email)!.sub, [noId, again]);
  const before = c.fake.seen.length, unknown = await c.port.password(`nobody@example.com`, p.password, null);
  const stranger = c.person(), noRow = await c.port.password(stranger.email, stranger.password, null);
  ok("PF-4bs 2b fail (review I1): an unknown person is asked of Cognito like anyone (equal time), and refused; a Cognito user with the right password but no staff row here is refused too, with no attempt (no AssociateSoftwareToken)",
    !unknown.ok && !noRow.ok && c.fake.seen.length === before + 2 && c.fake.seen.slice(before).every((x) => x.op === "AdminInitiateAuth"), { unknown, noRow, ops: c.fake.seen.slice(before).map((x) => x.op) });
}

// --------------------------------------------------------------------------- an ended or used session is "expired"
{
  const c = makeCognito(), p = c.person();
  const a = await c.port.password(p.email, p.password, p.person);
  if (a.ok) await c.port.code({ session: a.session, username: a.username, step: "set-up" }, codeFrom(a.key!, c.now()));
  c.advance(30_000);
  const b = await c.port.password(p.email, p.password, p.person); if (!b.ok) throw new Error("password");
  const at = { session: b.session, username: b.username, step: "code" as const };
  c.advance(14 * 60_000);
  const inTime = await c.port.code(at, c.fake.codeOf(p.email));
  ok("PF-4bs 2b pass: a code 14 minutes into the provider's session signs in", inTime.ok, inTime);
  const replay = await c.port.code(at, c.fake.codeOf(p.email, 30_000));
  ok("PF-4bs 2b fail: a used session (a replayed attempt) → expired (Cognito's NotAuthorizedException), never a second token", !replay.ok && replay.why === "expired", replay);
  c.advance(30_000);
  const d = await c.port.password(p.email, p.password, p.person); if (!d.ok) throw new Error("password");
  c.advance(15 * 60_000 + 1);
  const late = await c.port.code({ session: d.session, username: d.username, step: "code" }, c.fake.codeOf(p.email));
  ok("PF-4bs 2b fail: a code after the provider's 15 minutes → expired", !late.ok && late.why === "expired", late);
  const e = await c.port.password(p.email, p.password, p.person); if (!e.ok) throw new Error("password");
  const other = c.person(), wrongWho = await c.port.code({ session: e.session, username: c.fake.users.get(other.email)!.sub, step: "code" }, c.fake.codeOf(p.email, 30_000));
  ok("PF-4bs 2b fail: a session sent with another person's username → expired, no token", !wrongWho.ok && wrongWho.why === "expired", wrongWho);
  c.fake.disable(p.email);
  ok("PF-4bs 2b fail: a person turned off at Cognito → refused like a wrong password", !(await c.port.password(p.email, p.password, p.person)).ok);
}

// ------------------------------------------------------------------- never a sign-in without the second step
{
  const shapes: [string, unknown][] = [
    ["tokens with no challenge (a pool not requiring two-step)", { AuthenticationResult: { AccessToken: "no-second-step", ExpiresIn: 3600, TokenType: "Bearer" } }],
    ["NEW_PASSWORD_REQUIRED", { ChallengeName: "NEW_PASSWORD_REQUIRED", Session: "s".repeat(40), ChallengeParameters: {} }],
    ["SELECT_MFA_TYPE (another method on the pool)", { ChallengeName: "SELECT_MFA_TYPE", Session: "s".repeat(40), ChallengeParameters: {} }],
    ["SOFTWARE_TOKEN_MFA with no session", { ChallengeName: "SOFTWARE_TOKEN_MFA", ChallengeParameters: {} }],
  ];
  for (const [what, body] of shapes) {
    const c = makeCognito(), p = c.person(); c.fake.overrideNext(body);
    const r = await problemOf(() => c.port.password(p.email, p.password, p.person));
    ok(`PF-4bs 2b fail: AdminInitiateAuth answering ${what} → 502 SIGN_IN_PROVIDER_ERROR, no token`, r.status === 502 && r.body.code === "SIGN_IN_PROVIDER_ERROR" && !r.text.includes("no-second-step"), r);
  }
  {
    const c = makeCognito(), p = c.person();
    answerAt(c.fake, 2, { SecretCode: "not base32!", Session: "s".repeat(40) });
    const r = await problemOf(() => c.port.password(p.email, p.password, p.person));
    ok("PF-4bs 2b fail: a SecretCode that is not base32 → 502, never shown as a key", r.status === 502 && r.body.code === "SIGN_IN_PROVIDER_ERROR", r);
  }
  {
    const c = makeCognito(), p = c.person();
    const a = await c.port.password(p.email, p.password, p.person); if (!a.ok) throw new Error("password");
    const code = codeFrom(a.key!, c.now());
    answerAt(c.fake, 2, { ChallengeName: "SOFTWARE_TOKEN_MFA", Session: "s".repeat(40) });
    const r = await problemOf(() => c.port.code({ session: a.session, username: a.username, step: "set-up" }, code));
    ok("PF-4bs 2b fail: AdminRespondToAuthChallenge answering yet another challenge → 502, no token", r.status === 502 && r.body.code === "SIGN_IN_PROVIDER_ERROR", r);
  }
}

{
  const c = makeCognito(), p = c.person();
  const a = await c.port.password(p.email, p.password, p.person); if (!a.ok) throw new Error("password");
  answerAt(c.fake, 1, { Status: "ERROR", Session: "s".repeat(40) });
  const r = await c.port.code({ session: a.session, username: a.username, step: "set-up" }, codeFrom(a.key!, c.now()));
  ok("PF-4bs 2b fail: VerifySoftwareToken answering Status ERROR (no exception) → \"code\", and set-up is not finished (no AdminRespondToAuthChallenge)", !r.ok && r.why === "code" && !c.fake.seen.some((s) => s.op === "AdminRespondToAuthChallenge"), r);
}

// ------------------------------------------------------------------- a provider error → the port's error, our words
const MARK = "raw-aws-text-pf4bs";   // a provider message: the SDK's logger may print it (a test logger only; the app sets none), our answers never
for (const [what, f, status, code] of [
  ["TooManyRequestsException", { status: 400, type: "TooManyRequestsException", message: MARK }, 503, "SIGN_IN_PROVIDER_BUSY"],
  ["AccessDeniedException (the role may not call it)", { status: 400, type: "AccessDeniedException", message: MARK }, 503, "SIGN_IN_NOT_SET_UP"],
  ["InternalErrorException 500", { status: 500, type: "InternalErrorException", message: MARK }, 502, "SIGN_IN_PROVIDER_ERROR"],
  ["a dropped connection", "drop", 503, "SIGN_IN_PROVIDER_UNREACHABLE"],
] as const) {
  const c = makeCognito(), p = c.person(); c.fake.failNext(f as never); c.fake.failNext(f as never);
  const pw = await problemOf(() => c.port.password(p.email, p.password, p.person));
  ok(`PF-4bs 2b fail: ${what} at the password → ${status} ${code}, our words, never the provider's message`, pw.status === status && pw.body.code === code && !pw.text.includes("raw-aws-text") && typeof pw.body.detail === "string", pw);
}
{
  const c = makeCognito(), p = c.person();
  const a = await c.port.password(p.email, p.password, p.person); if (!a.ok) throw new Error("password");
  c.fake.failNext({ status: 400, type: "TooManyRequestsException", message: MARK }); c.fake.failNext({ status: 400, type: "TooManyRequestsException", message: MARK });
  const r = await problemOf(() => c.port.code({ session: a.session, username: a.username, step: "set-up" }, "123456"));
  ok("PF-4bs 2b fail: TooManyRequestsException at the code → 503 SIGN_IN_PROVIDER_BUSY (the door's try stays counted)", r.status === 503 && r.body.code === "SIGN_IN_PROVIDER_BUSY", r);
}
{
  const c = makeCognito(), p = c.person(); c.fake.failNext("drop");
  const r = await problemOf(() => c.port.password(p.email, p.password, p.person));
  ok("PF-4bs 2b fail (break m3): a dropped call is sent once, never resent (a single-use session must not be replayed by the SDK) → 503 SIGN_IN_PROVIDER_UNREACHABLE", r.status === 503 && r.body.code === "SIGN_IN_PROVIDER_UNREACHABLE" && c.fake.seen.length === 1, { r, seen: c.fake.seen.length });
}
ok("PF-4bs 2b pass: a refused call's log line names the call and the error's name only", /sign-in: Cognito AdminInitiateAuth refused \(TooManyRequestsException 400\)/.test(printed) && !/raw-aws-text/.test(printed));
ok("PF-4bs 2b pass: an expected refusal (a wrong password, a wrong code) writes no log line of ours", !/refused \((NotAuthorizedException|CodeMismatchException|EnableSoftwareTokenMFAException)/.test(printed));

// -------------------------------------------------------------------------- not set up: 503 and no call is made
for (const [what, cfg] of [["no app client configured", { ...config, clientId: null }], ["no pool configured", { ...config, userPoolId: null }], ["a pool outside ca-central-1", { ...config, userPoolId: "us-east-1_Abc" }]] as const) {
  const fake = fakeCognito(POOL, { clientId: CLIENT }), port = new CognitoSignIn(cfg, { requestHandler: fake.requestHandler as never, credentials: { accessKeyId: KEY_ID, secretAccessKey: SECRET } });
  const all = await Promise.all([() => port.password("a@example.com", "x", personOf()), () => port.code({ session: "s", username: "u", step: "code" }, "123456")].map(problemOf));
  // The door's gate answers first, whatever the body (DW6's rule): its other parts are never reached here.
  const door = new SignInDoor(port, null, null as never, { now: () => 0 } as never, null as never);
  const g1 = await problemOf(async () => door.password({}, "203.0.113.9")), g2 = await problemOf(async () => door.code({}, "203.0.113.9"));
  ok(`PF-4bs 2b fail: ${what} → notReady says why; the port and the door's gate (an empty body too) answer 503 SIGN_IN_NOT_SET_UP; no request is made`,
    typeof port.notReady === "string" && /not set up/.test(port.notReady) && [...all, g1, g2].every((p) => p.status === 503 && p.body.code === "SIGN_IN_NOT_SET_UP") && g1.body.detail === port.notReady && fake.seen.length === 0, [all, g1, g2]);
}
ok("PF-4bs 2b pass: a configured pool and client in ca-central-1 is ready (notReady null)", new CognitoSignIn(config).notReady === null);

// ------------------------------------------------------------------- the sealed attempt still fits a long session
{
  const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts"), { Secret } = await import("../api/src/platform/config/secret.ts");
  const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("t", randomBytes(32).toString("base64"))]]) });
  const sealed = (len: number) => box.seal({ firmId: "00000000-0000-0000-0000-000000000000", purpose: "sign-in-attempt" }, JSON.stringify({ s: "x".repeat(len), u: randomUUID(), st: "set-up", x: Date.now(), n: randomBytes(16).toString("base64url") })).length;
  let fits = 0; for (let len = 500; len <= 2048; len += 4) if (sealed(len) <= 2000) fits = len;
  console.log(`note: the longest provider session whose sealed attempt fits the door's 2000-character cap: ${fits} characters (the real length is on the staging proof list)`);
  ok("PF-4bs 2b pass: a 920-character session (the fake's) seals under the door's 2000-character cap", sealed(920) <= 2000, sealed(920));
}

// ------------------------------------------------------------------------- the passwords in no log line
ok("PF-4bs 2b pass: the SDK's logger was handed the requests (so the scan below reads something)", sdkLog.length > 20 && sdkLog.some((l) => /AdminInitiateAuth/.test(l)), sdkLog.length);
ok(`PF-4bs 2b fail: none of the ${passwords.length} passwords, the made-up key id or secret appears in anything printed or handed to the SDK's logger`,
  passwords.length > 10 && !passwords.some((p) => printed.includes(p) || sdkLog.some((l) => l.includes(p))) && ![KEY_ID, SECRET].some((k) => printed.includes(k) || sdkLog.some((l) => l.includes(k))), { printed: passwords.some((p) => printed.includes(p)), sdk: passwords.some((p) => sdkLog.some((l) => l.includes(p))) });

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
