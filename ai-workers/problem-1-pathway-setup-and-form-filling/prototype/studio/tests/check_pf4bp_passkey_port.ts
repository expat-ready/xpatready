// PF-4bp part 2 (R1.5 passkeys, QA-643; concept product/screens/PF-4bp/concept.md r2.1 §5 and §7): PasskeyPort's contract on
// both adapters (P-606 (8)): LocalPasskeys (the stand-in, its own WebAuthn check over node:crypto) and CognitoPasskeys (the
// staff pool's Passkey client, on the recorded fake Cognito, tests/fixtures/pf4bp-passkey). Each behaviour has a pass and a
// fail; the row's fail is "a passkey from another relying party is refused". Then the parts around the port: the loader's
// two optional settings (the stack's placeholder secret reads as unset), the Cognito adapter not set up (503, no call),
// SECRET_HASH, and the WebAuthn check's own refusals. No database, no network, no model call, US$0.
//   tsx studio/tests/check_pf4bp_passkey_port.ts
import { createHmac, createSign, generateKeyPairSync, generatePrimeSync, randomBytes, randomUUID } from "node:crypto";
import { ConfigRefused, loadPlatformConfig } from "../api/src/platform/config/settings.ts";
import { Secret } from "../api/src/platform/config/secret.ts";
import { CognitoPasskeys, invalidDetail, usernameOf } from "../api/src/platform/identity/session/cognito-passkey.ts";
import { CognitoIdentity } from "../api/src/platform/identity/cognito.ts";
import { LocalPasskeys } from "../api/src/platform/identity/session/passkey.ts";
import { cborDecode, coseKey, verifyRegistration, WebAuthnRefused } from "../api/src/platform/identity/session/webauthn.ts";
import { runContract } from "../ports/contracts/contract.ts";
import { passkeyPortContract, type PasskeyHarness } from "../ports/contracts/passkey-port.contract.ts";
import { cbor, softAuthenticator } from "./fixtures/pf4bp-passkey/authenticator.ts";
import { fakeCognitoPasskey } from "./fixtures/pf4bp-passkey/fake-cognito-passkey.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
let printed = "";   // everything this process prints, scanned for credential material
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((chunk: unknown, ...a: unknown[]) => { printed += String(chunk); return (w as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof s.write; }

const POOL = "ca-central-1_Pf4bpExample", CLIENT = "pf4bppasskeyclient0000000", MADE_UP_KEY = "pf4bp-made-up-client-key-00000000000000000000000000";
const FAKE_KEY = "a-made-up-key-0000000000000";
const RP = "staging.lab.expatready.com", ORIGIN = "https://app.staging.lab.expatready.com";
const KEYS = { accessKeyId: "AKIDEXAMPLEPF4BP", secretAccessKey: "made-up-secret-key-for-recorded-answers" };
const person = (staffId = randomUUID()) => ({ staffId, firmId: randomUUID(), firmKey: "sample-firm", active: true, locked: false });

/** PF-4bp-stg2 (e): one raw SetUserMFAPreference through the real SDK client on the fake; the error name, or "ok". */
async function fetchFake(fake: ReturnType<typeof fakeCognitoPasskey>, input: Record<string, unknown>) {
  const { CognitoIdentityProviderClient, SetUserMFAPreferenceCommand } = await import("@aws-sdk/client-cognito-identity-provider");
  const c = new CognitoIdentityProviderClient({ region: "ca-central-1", requestHandler: fake.requestHandler as never, credentials: KEYS });
  try { await c.send(new SetUserMFAPreferenceCommand(input as never)); return "ok"; } catch (e) { return (e as Error).name; }
}

async function main() {
  // ------------------------------------------------------------------ the contract, on both adapters
  const localOrigin = "http://localhost:4471";
  const local = (): PasskeyHarness => {
    const port = new LocalPasskeys(localOrigin, () => Date.now());
    return { port, rpId: "localhost", authenticator: () => softAuthenticator(localOrigin), mfaOn: (w) => port.mfaOf(w.person.staffId),
      async fresh() { const p = person(); return { email: `${p.staffId.slice(0, 8)}@example.test`, person: p, owner: { staffId: p.staffId, token: "local-token" } }; } };
  };
  const cognito = (): PasskeyHarness => {
    const fake = fakeCognitoPasskey(POOL, CLIENT, MADE_UP_KEY, RP);
    const port = new CognitoPasskeys({ userPoolId: POOL, passkeyClientId: CLIENT, passkeyClientSecret: new Secret("PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET", MADE_UP_KEY) }, { requestHandler: fake.requestHandler as never, credentials: KEYS });
    return { port, rpId: RP, authenticator: () => softAuthenticator(ORIGIN), mfaOn: (w) => !!fake.users.get(w.email.toLowerCase())?.mfa,
      async fresh() { const p = person(), email = `${p.staffId.slice(0, 8)}@example.test`, u = fake.add(email); return { email, person: p, owner: { staffId: p.staffId, token: u.token } }; } };
  };
  await runContract(passkeyPortContract, "LocalPasskeys", local, ok);
  await runContract(passkeyPortContract, "CognitoPasskeys", cognito, ok);

  // ------------------------------------------------------------------ Cognito: the calls themselves
  {
    const fake = fakeCognitoPasskey(POOL, CLIENT, MADE_UP_KEY, RP), sec = new Secret("PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET", MADE_UP_KEY);
    const port = new CognitoPasskeys({ userPoolId: POOL, passkeyClientId: CLIENT, passkeyClientSecret: sec }, { requestHandler: fake.requestHandler as never, credentials: KEYS });
    const u = fake.add("pass@example.test"), a = softAuthenticator(ORIGIN), p = person();
    const { options } = await port.registerStart({ staffId: p.staffId, token: u.token });
    await port.registerFinish({ staffId: p.staffId, token: u.token }, a.create(options));
    await port.mfa({ staffId: p.staffId, token: u.token }, true);
    const s = await port.start("pass@example.test", p);
    const init = fake.seen.find((x) => x.op === "AdminInitiateAuth")!.body;
    ok("PF-4bp pass: sign-in asks the Passkey client for USER_AUTH with PREFERRED_CHALLENGE WEB_AUTHN and a right SECRET_HASH (never a password)",
      s.ok && init.ClientId === CLIENT && init.AuthFlow === "USER_AUTH" && init.AuthParameters?.PREFERRED_CHALLENGE === "WEB_AUTHN" && init.AuthParameters?.PASSWORD === undefined
      && init.AuthParameters?.SECRET_HASH === createHmac("sha256", MADE_UP_KEY).update(`pass@example.test${CLIENT}`).digest("base64"), init);
    if (s.ok) {
      const f = await port.finish(s, a.get(s.options)), resp = fake.seen.filter((x) => x.op === "AdminRespondToAuthChallenge").pop()!.body;
      ok("PF-4bp-stg2 (a) pass: a WEB_AUTHN challenge WITHOUT USERNAME (as staging's) starts; the answer is USERNAME the email the start sent, SECRET_HASH of it, CREDENTIAL as JSON text; tokens come back",
        f.ok && !!f.token && !!f.refreshToken && s.username === "pass@example.test" && resp.ChallengeName === "WEB_AUTHN" && resp.ChallengeResponses?.USERNAME === "pass@example.test" && typeof resp.ChallengeResponses?.CREDENTIAL === "string"
        && resp.ChallengeResponses?.SECRET_HASH === createHmac("sha256", MADE_UP_KEY).update(`pass@example.test${CLIENT}`).digest("base64"), { f: { ...f, token: "…", refreshToken: "…" }, resp: { ...resp, ChallengeResponses: { ...resp.ChallengeResponses, CREDENTIAL: "…" } } });
      ok("PF-4bp-stg2 (b) pass: finish names the pool username from the access token's `username` claim (not the email the start had)", f.ok && f.username === u.sub, f.ok ? f.username : f);
    }
    // ---------------------------------------------------------------- part 4: list paging, the calls' shapes, refresh, MFA off
    {
      const owner = { staffId: p.staffId, token: u.token };
      for (let i = 0; i < 2; i++) { const { options: o2 } = await port.registerStart(owner); await port.registerFinish(owner, softAuthenticator(ORIGIN).create(o2)); }
      const before = fake.seen.length, l = await port.list(owner), calls = fake.seen.slice(before);
      ok("PF-4bp part 4 pass: a person with 3 passkeys (the fake's page is 2) lists all 3 across 2 pages, each with the pool's name and its time, on their own token",
        l.length === 3 && calls.length === 2 && calls.every((c) => c.op === "ListWebAuthnCredentials" && c.body.AccessToken === u.token) && calls[1].body.NextToken !== undefined
        && l.every((k) => /^Passkey \d$/.test(String(k.name)) && Math.abs(k.addedAt - Date.now()) < 60_000), { l, ops: calls.map((c) => c.op) });
      const m0 = fake.seen.length; await port.mfa(owner, true); const [t, m] = [fake.seen[m0], fake.seen[m0 + 1]];
      ok("PF-4bp part 4 pass (+ PF-4bp-stg2 (e)): passkey MFA on is SetUserMFAPreference SoftwareTokenMfaSettings {Enabled: true}, then WebAuthnMfaSettings {Enabled: true}, each on the person's own token (no Admin call, nothing else)",
        fake.seen.length === m0 + 2 && t.op === "SetUserMFAPreference" && t.body.AccessToken === u.token && JSON.stringify((t.body as { SoftwareTokenMfaSettings?: unknown }).SoftwareTokenMfaSettings) === '{"Enabled":true}' && Object.keys(t.body).sort().join() === "AccessToken,SoftwareTokenMfaSettings"
        && m.op === "SetUserMFAPreference" && m.body.AccessToken === u.token && JSON.stringify(m.body.WebAuthnMfaSettings) === '{"Enabled":true}' && Object.keys(m.body).sort().join() === "AccessToken,WebAuthnMfaSettings", [t, m]);
      let status = 0, code = "";
      const notIssued = ["access", "not-one-it-issued"].join(".");   // a token the fake never issued
      try { await port.list({ staffId: p.staffId, token: notIssued }); } catch (e) { const r = e as { getStatus?: () => number; getResponse?: () => { code?: string } }; status = r.getStatus?.() ?? 0; code = r.getResponse?.()?.code ?? ""; }
      ok("PF-4bp part 4 fail: a token the pool no longer takes lists nothing: 401 TOKEN_REFUSED (sign in again)", status === 401 && code === "TOKEN_REFUSED", { status, code });
      // refresh through the Passkey client (concept M2)
      const s2 = await port.start("pass@example.test", p);
      const f2 = s2.ok ? await port.finish(s2, a.get(s2.options)) : null;
      if (f2?.ok && f2.refreshToken) {
        const r0 = fake.seen.length, rr = await port.refresh(f2.username, f2.refreshToken), req = fake.seen[r0].body;
        ok("PF-4bp part 4 pass (M2): a passkey session's refresh token refreshes through the Passkey client, REFRESH_TOKEN_AUTH with SECRET_HASH of the pool username",
          rr.ok && !!rr.token && req.ClientId === CLIENT && req.AuthFlow === "REFRESH_TOKEN_AUTH" && req.AuthParameters?.REFRESH_TOKEN === f2.refreshToken
          && req.AuthParameters?.SECRET_HASH === createHmac("sha256", MADE_UP_KEY).update(`${u.sub}${CLIENT}`).digest("base64"), { ok: rr.ok, flow: req.AuthFlow });
        ok("PF-4bp part 4 fail (M2): the same refresh token hashed for the email (not the pool username), or after the person's global sign-out, is refused (not ok, no error)",
          !(await port.refresh("pass@example.test", f2.refreshToken)).ok && (fake.signOut("pass@example.test"), !(await port.refresh(f2.username, f2.refreshToken)).ok));
      } else ok("PF-4bp part 4 (M2): setup signed in with a refresh token", false, f2);
      await port.mfa(owner, false);
      const s3 = await port.start("pass@example.test", p);
      let f3: unknown; try { f3 = s3.ok ? await port.finish(s3, a.get(s3.options)) : "start not ok"; } catch (e) { f3 = `threw ${(e as { getStatus?: () => number }).getStatus?.() ?? e}`; }
      ok("PF-4bp part 4 fail (BR-4): with passkey MFA off the pool asks for another step after the passkey; that is refused, never a 502 and never answered",
        (f3 as { ok?: boolean; why?: string })?.ok === false && (f3 as { why?: string }).why === "refused" && fake.seen.filter((x) => x.op === "AdminRespondToAuthChallenge").length >= 1, f3);
    }
    // a wrong secret: Cognito refuses the hash, and the port answers { ok: false } (the door's decoy), never an error
    const wrong = new CognitoPasskeys({ userPoolId: POOL, passkeyClientId: CLIENT, passkeyClientSecret: new Secret("X", "another-made-up-secret-00000000000") }, { requestHandler: fake.requestHandler as never, credentials: KEYS });
    ok("PF-4bp fail: a wrong client secret's SECRET_HASH is refused by the pool, and start answers not ok", !(await wrong.start("pass@example.test", p)).ok);
    // break m3: a person whose password must be reset, or who never confirmed, is not ok, like anyone refused (never a 502)
    for (const t of ["PasswordResetRequiredException", "UserNotConfirmedException"]) {
      fake.failNext(t);
      let got: unknown; try { got = await port.start("pass@example.test", p); } catch (x) { got = `threw ${(x as { status?: number }).status ?? String(x)}`; }
      ok(`PF-4bp fail (break m3): ${t} from the pool is start not ok, never an error`, (got as { ok?: boolean })?.ok === false, got);
    }
    // PF-4bp-stg2 (step 0): staging's 502 left no log line. Every answer we cannot use now logs its shape (the challenge's
    // name and its parameter NAMES, never a value) before the 502, and an error we do not know logs its own name.
    const status502 = async (f: () => Promise<unknown>) => { try { await f(); return 0; } catch (e) { return (e as { getStatus?: () => number }).getStatus?.() ?? -1; } };
    fake.usernameInChallenge(true);
    {
      await port.mfa({ staffId: p.staffId, token: u.token }, true);   // part 4 left passkey MFA off
      const given = await port.start("pass@example.test", p), r0 = fake.seen.length, f = given.ok ? await port.finish(given, a.get(given.options)) : null, resp = fake.seen.slice(r0).find((x) => x.op === "AdminRespondToAuthChallenge")?.body;
      ok("PF-4bp-stg2 (a) pass: a challenge WITH USERNAME uses Cognito's (the pool username), never the email, in the answer and its SECRET_HASH",
        given.ok && given.username === u.sub && f?.ok === true && resp?.ChallengeResponses?.USERNAME === u.sub && resp?.ChallengeResponses?.SECRET_HASH === createHmac("sha256", MADE_UP_KEY).update(`${u.sub}${CLIENT}`).digest("base64"), given.ok ? given.username : given);
    }
    for (const drop of [["CREDENTIAL_REQUEST_OPTIONS"]]) {
      fake.dropNext(...drop);
      const from = printed.length, st = await status502(() => port.start("pass@example.test", p)), said = printed.slice(from);
      const kept = ["USERNAME", "CREDENTIAL_REQUEST_OPTIONS"].filter((k) => !drop.includes(k)).join(",");
      ok(`PF-4bp-stg2 (step 0): a WEB_AUTHN challenge without ${drop} is a 502 whose log line names the challenge and its parameter names (${kept}), never a value`,
        st === 502 && said.includes("passkeys: Cognito AdminInitiateAuth answered a shape we cannot use") && said.includes("ChallengeName WEB_AUTHN") && said.includes(`ChallengeParameters ${kept};`)
        && /Session yes \(\d+ chars\)/.test(said) && !said.includes(u.sub) && !said.includes("expatready") && !said.includes("public-key")
        // review r1 nit 1: no session, challenge or other token-like value (the fake's are base64url runs of 43+ characters)
        && !/[A-Za-z0-9_-]{40,}/.test(said), { st, said });
    }
    fake.usernameInChallenge(false);
    {
      const from = printed.length, n2 = await port.start("pass@example.test", null);
      ok("PF-4bp-stg2 (a) fail: the email fallback never starts anyone the staff list does not name (not ok, nothing logged)", !n2.ok && !printed.slice(from).includes("passkeys:"), n2);
    }
    {
      // Fresh review (stg2 fix), Important: no AWS text says a WEB_AUTHN answer may name the email. If a real pool refuses
      // it, the refusal now leaves a log line naming the error and that the email was the name (never the email itself).
      fake.emailInAnswer(false);
      const s = await port.start("pass@example.test", p), from = printed.length, f = s.ok ? await port.finish(s, a.get(s.options)) : null, said = printed.slice(from);
      fake.emailInAnswer(true);
      ok("PF-4bp-stg2 fresh review fail→pass: a pool that refuses the email in the answer is a plain refusal whose log line names the error and that the email was the name, never the email",
        s.ok && f?.ok === false && f.why === "refused" && said.includes("passkeys: Cognito refused the passkey answer (NotAuthorizedException; answered with the email)") && !said.includes("example.test"), { f, said });
      const s2 = await port.start("pass@example.test", p), from2 = printed.length, f2 = s2.ok ? await port.finish(s2, a.get(s2.options)) : null;
      ok("PF-4bp-stg2 fresh review pass: the same answer goes through (no refusal line) where the pool takes the email", f2?.ok === true && !printed.slice(from2).includes("refused the passkey answer"), f2);
    }
    {
      fake.failNext("SomethingNewException");
      const from = printed.length, st = await status502(() => port.start("pass@example.test", p)), said = printed.slice(from);
      ok("PF-4bp-stg2 (step 0): an error the port does not know is a 502 whose log line names it (raw SomethingNewException), never its message",
        st === 502 && said.includes("passkeys: Cognito AdminInitiateAuth refused (OtherError 400; raw SomethingNewException)") && !said.includes("Refused."), { st, said });
    }
    // PF-4bp-stg2 (d): staging's SetUserMFAPreference refusal (InvalidParameterException 400) named neither reason nor
    // message; now both, with anything value-like cut out.
    {
      const secretish = "Zx9" + randomBytes(24).toString("base64url");
      fake.failOnce("SetUserMFAPreference", "InvalidParameterException", { message: `User does not have TOTP enabled (a.person@example.test, ${secretish}, "quoted-thing")`, reasonCode: "MFA_NOT_CONFIGURED" });
      const from = printed.length, st = await status502(() => port.mfa({ staffId: p.staffId, token: u.token }, true)), said = printed.slice(from);
      ok("PF-4bp-stg2 (d) pass: an InvalidParameterException from SetUserMFAPreference logs its reasonCode and message (still the same 502)",
        st === 502 && said.includes("passkeys: Cognito SetUserMFAPreference refused (InvalidParameterException 400; reasonCode MFA_NOT_CONFIGURED; message \"User does not have TOTP enabled"), { st, said });
      ok("PF-4bp-stg2 (d) fail: an address, a token-like run or a quoted part of the message is cut out, never logged",
        !said.includes("example.test") && !said.includes(secretish) && !said.includes("quoted-thing") && said.includes("[cut]"), said);
      const m1 = ["User's attribute 'jane-doe' is invalid", 'Value "Jane-Smith at \'name\'', "+15551234567 for user j.doe_1"].map((m) => invalidDetail({ message: m, reasonCode: "X" }));
      ok("PF-4bp-stg2 break m1 fail→pass: a quoted, hyphenated, dotted or numbered word (a name, a phone number) is cut from the message",
        m1.every((d) => !/jane-doe|Jane-Smith|15551234567|j\.doe_1/.test(d)) && m1[0].includes("is invalid"), m1);
      ok("PF-4bp-stg2 (d): no reasonCode reads 'none'; another error type gets no detail", invalidDetail({ message: "Bad" }).includes("reasonCode none") && invalidDetail({ reasonCode: "A\nB c" }).includes("reasonCode ABc"));
    }
    // PF-4bp-stg2 (e): staging's staff member had no MFA method on (UserMFASettingList null), so WebAuthn MFA was refused.
    {
      const nm = fake.add("no-mfa-list@example.test"), owner2 = { staffId: randomUUID(), token: nm.token };
      const st = await status502(() => port.mfa(owner2, true));
      ok("PF-4bp-stg2 (e) pass: a person with no MFA method on (as staging's) gets passkey MFA: TOTP MFA is turned on first, then WebAuthn MFA",
        st === 0 && nm.totp && nm.mfa, { st, totp: nm.totp, mfa: nm.mfa });
      const before = fake.seen.length; await port.mfa(owner2, false);
      ok("PF-4bp-stg2 (e): passkey MFA off turns only WebAuthn off; TOTP stays on", !nm.mfa && nm.totp && fake.seen.length === before + 1, fake.seen.slice(before).map((x) => Object.keys(x.body).join()));
      const raw = fake.add("webauthn-only@example.test");
      const r = await fetchFake(fake, { AccessToken: raw.token, WebAuthnMfaSettings: { Enabled: true } });
      ok("PF-4bp-stg2 (e) fail: WebAuthn MFA alone (main's call) is refused by the pool's rule (InvalidParameterException), the staging refusal", r === "InvalidParameterException" && !raw.mfa, r);
      const noApp = fake.add("no-totp-app@example.test"); noApp.totpRegistered = false;
      const from = printed.length, st2 = await status502(() => port.mfa({ staffId: randomUUID(), token: noApp.token }, true)), said = printed.slice(from);
      ok("PF-4bp-stg2 (e) fail: a person with no TOTP authenticator registered still gets no passkey MFA: a 502 (the door logs it and the add still succeeds) whose line names the refusal",
        st2 === 502 && !noApp.mfa && said.includes("SetUserMFAPreference refused (InvalidParameterException 400; reasonCode none;"), { st2, said });
    }
    // a person with no passkey gets another challenge from the pool: never answered, never a password
    fake.add("nokey@example.test");
    const before = fake.seen.length, n = await port.start("nokey@example.test", person());
    ok("PF-4bp fail: a person with no passkey (the pool offers PASSWORD) is not ok, and nothing answers that challenge", !n.ok && fake.seen.slice(before).every((x) => x.op === "AdminInitiateAuth"), fake.seen.slice(before).map((x) => x.op));
  }
  // ------------------------------------------------------------------ PF-4bp-stg2 (b): the username claim
  {
    const b = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
    ok("PF-4bp-stg2 (b) pass: usernameOf reads an access token's `username` claim", usernameOf(`${b({ alg: "RS256" })}.${b({ username: "pool-user-1" })}.sig`) === "pool-user-1");
    ok("PF-4bp-stg2 (b) fail: a token with no `username` claim, a non-string one, or not a JWT gives none (finish keeps the attempt's username)",
      usernameOf(`${b({})}.${b({ sub: "x" })}.sig`) === null && usernameOf(`${b({})}.${b({ username: 7 })}.sig`) === null && usernameOf("opaque-token") === null && usernameOf("a.%%%.c") === null);
  }
  // ------------------------------------------------------------------ PF-4bp-stg2 (c): the verifier takes the Passkey client
  {
    const APP = "pf4bpstg2appclient", PASSKEY = "pf4bpstg2passkeyclient", POOL2 = "ca-central-1_Pf4bpStg2", KID = "pf4bp-stg2-key";
    const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const iss = `https://cognito-idp.ca-central-1.amazonaws.com/${POOL2}`, now = Math.floor(Date.now() / 1000), b = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const token = (client: string) => { const body = `${b({ alg: "RS256", kid: KID, typ: "JWT" })}.${b({ sub: "sub-stg2", iss, client_id: client, token_use: "access", scope: "aws.cognito.signin.user.admin", auth_time: now - 30, iat: now - 30, exp: now + 3600, jti: randomUUID(), username: "sub-stg2" })}`; return `${body}.${createSign("RSA-SHA256").update(body).sign(privateKey).toString("base64url")}`; };
    const jwks = { keys: [{ ...(publicKey.export({ format: "jwk" }) as Record<string, string>), kid: KID, alg: "RS256", use: "sig" }] } as never;
    const verifier = (passkeyClientId: string | null) => { const v = new CognitoIdentity({ userPoolId: POOL2, clientId: APP, mfaRequired: true, passkeyClientId }); v.cacheJwks(jwks); return v; };
    const res = async (v: CognitoIdentity, t: string) => { try { return (await v.verify(t)).lookup; } catch (e) { return `refused: ${(e as Error).message}`; } };
    const both = verifier(PASSKEY);
    const [app, pk, other] = [await res(both, token(APP)), await res(both, token(PASSKEY)), await res(both, token("another-client"))];
    ok("PF-4bp-stg2 (c) pass: with the Passkey client configured, the API takes a passkey sign-in's token (Passkey client) and still the App client's",
      JSON.stringify(app) === '{"identitySubject":"sub-stg2"}' && JSON.stringify(pk) === '{"identitySubject":"sub-stg2"}', { app, pk });
    ok("PF-4bp-stg2 (c) fail: another client's token is refused ('for another application')", typeof other === "string" && /another application/.test(other), other);
    const appOnly = await res(verifier(null), token(PASSKEY));
    ok("PF-4bp-stg2 (c) fail: with no Passkey client configured, a Passkey-client token is refused as before", typeof appOnly === "string" && /another application/.test(appOnly), appOnly);
  }
  {
    const off = new CognitoPasskeys({ userPoolId: POOL, passkeyClientId: CLIENT, passkeyClientSecret: null });
    let status = 0, code = "";
    try { await off.start("a@example.test", person()); } catch (e) { const r = (e as { getStatus?: () => number; getResponse?: () => { code?: string } }); status = r.getStatus?.() ?? 0; code = r.getResponse?.()?.code ?? ""; }
    ok("PF-4bp: with the Passkey client's secret not supplied (the placeholder) passkeys are not ready and every step answers 503 PASSKEYS_NOT_SET_UP", !off.ready && status === 503 && code === "PASSKEYS_NOT_SET_UP", { status, code });
  }

  // ------------------------------------------------------------------ the loader's two settings
  {
    const base = { PLATFORM_ENVIRONMENT: "local", PLATFORM_COGNITO_CLIENT_ID: "appclient000" };
    const c1 = loadPlatformConfig({ ...base, PLATFORM_COGNITO_PASSKEY_CLIENT_ID: "passkeyclient000", PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET: FAKE_KEY });
    ok("PF-4bp pass: the loader reads the Passkey client id and its secret (held as a Secret)", c1.cognito.passkeyClientId === "passkeyclient000" && c1.cognito.passkeyClientSecret?.reveal() === FAKE_KEY && String(c1.cognito.passkeyClientSecret) !== FAKE_KEY);
    const c2 = loadPlatformConfig({ ...base, PLATFORM_COGNITO_PASSKEY_CLIENT_ID: "passkeyclient000", PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET: JSON.stringify({ placeholder: "supplied at deploy", random: "abcdefghijklmnop" }) });
    ok("PF-4bp pass: the stack's placeholder secret (not supplied yet) reads as unset, so the server still starts with passkeys off", c2.cognito.passkeyClientSecret === null && c2.cognito.passkeyClientId === "passkeyclient000");
    const refused = (env: Record<string, string>) => { try { loadPlatformConfig({ ...base, ...env }); return ""; } catch (e) { return e instanceof ConfigRefused ? e.message : String(e); } };
    const m1 = refused({ PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET: FAKE_KEY });
    ok("PF-4bp fail: a secret with no Passkey client id stops the start-up, naming the id", m1.includes("PLATFORM_COGNITO_PASSKEY_CLIENT_ID"), m1);
    const m2 = refused({ PLATFORM_COGNITO_PASSKEY_CLIENT_ID: "appclient000" });
    ok("PF-4bp fail: the Passkey client id set to the public App client's is refused", m2.includes("never PLATFORM_COGNITO_CLIENT_ID"), m2);
    const m3 = refused({ PLATFORM_COGNITO_PASSKEY_CLIENT_ID: "passkeyclient000", PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET: JSON.stringify({ username: "x", password: "y" }) });
    ok("PF-4bp fail: any other JSON in the secret (the console's Key/value form) is refused, never read as the secret", m3.includes("PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET is set but not valid") && !m3.includes("password"), m3);
  }

  // ------------------------------------------------------------------ the WebAuthn check's own refusals (local stand-in)
  {
    const why = (f: () => unknown) => { try { f(); return "accepted"; } catch (e) { return e instanceof WebAuthnRefused ? e.why : `threw ${String(e)}`; } };
    ok("PF-4bp fail: CBOR it does not take (a float, a tag, an indefinite length, cut short, trailing bytes, a key twice) is refused, never thrown otherwise",
      [Buffer.from([0xf9, 0, 0]), Buffer.from([0xc0, 0]), Buffer.from([0x5f]), Buffer.from([0x58, 4, 1]), Buffer.concat([cbor(1), Buffer.from([0])]), Buffer.from([0xa2, 1, 1, 1, 2])].every((b) => why(() => cborDecode(b)) !== "accepted" && !why(() => cborDecode(b)).startsWith("threw")));
    const a = softAuthenticator("http://localhost:4471"), opts = { challenge: "c2FtcGxlLWNoYWxsZW5nZS0wMDAwMDAwMDAwMDA", rp: { id: "localhost" }, user: { id: "dXNlcg" } };
    const good = a.create(opts), e = { rpId: "localhost", origin: "http://localhost:4471", challenge: opts.challenge };
    ok("PF-4bp pass: a registration made for our relying party, origin and challenge is accepted", why(() => verifyRegistration(good, e)) === "accepted");
    const cases: [string, unknown, string][] = [
      ["another origin", a.create(opts, { origin: "http://localhost:9999" }), "origin not ours"],
      ["another challenge", good, "challenge not ours"],
      ["id and rawId differ", { ...good, rawId: "AAAAAAAAAAAAAAAAAAAAAA" }, "credential id and rawId differ"],
      ["attestation other than none", (() => { const g = JSON.parse(JSON.stringify(good)); g.response.attestationObject = cbor(new Map<string, unknown>([["fmt", "packed"], ["attStmt", new Map()], ["authData", Buffer.alloc(37)]])).toString("base64url"); return g; })(), "attestation not none"],
      ["not an object", "credential", "credential not an object"],
    ];
    // break m1 / m2: a key off the curve, or RSA with e = 1, is refused in our words, never thrown otherwise
    const ec = new Map<number, unknown>([[1, 2], [3, -7], [-1, 1], [-2, Buffer.alloc(32, 1)], [-3, Buffer.alloc(32, 2)]]);
    ok("PF-4bp fail (break m1): an EC point off the P-256 curve is refused (public key invalid)", why(() => coseKey(ec)) === "public key invalid", why(() => coseKey(ec)));
    const n = generateKeyPairSync("rsa", { modulusLength: 2048 }).publicKey.export({ format: "jwk" }).n!;
    const rsa = (e: Buffer) => new Map<number, unknown>([[1, 3], [3, -257], [-1, Buffer.from(n, "base64url")], [-2, e]]);
    ok("PF-4bp fail (break m2): an RSA key with exponent 1 (or 3) is refused; 65537 is taken",
      why(() => coseKey(rsa(Buffer.from([1])))) === "RSA exponent not 65537" && why(() => coseKey(rsa(Buffer.from([3])))) === "RSA exponent not 65537" && why(() => coseKey(rsa(Buffer.from([1, 0, 1])))) === "accepted",
      [why(() => coseKey(rsa(Buffer.from([1])))), why(() => coseKey(rsa(Buffer.from([1, 0, 1]))))]);
    // re-check m2: a prime modulus (d = e⁻¹ mod n−1 signs without the device), an even one, and one over 4096 bits are refused
    const withN = (nb: Buffer) => new Map<number, unknown>([[1, 3], [3, -257], [-1, nb], [-2, Buffer.from([1, 0, 1])]]);
    const prime = Buffer.from((generatePrimeSync(2048, { bigint: true }) as bigint).toString(16).padStart(512, "0"), "hex");
    const even = Buffer.from(n, "base64url"); even[even.length - 1] &= 0xfe;
    const huge = Buffer.concat([Buffer.from([0x80]), randomBytes(512)]); huge[huge.length - 1] |= 1;
    const weak = { prime: why(() => coseKey(withN(prime))), even: why(() => coseKey(withN(even))), huge: why(() => coseKey(withN(huge))) };
    ok("PF-4bp fail (break m2 re-check): an RSA modulus that is prime, even, or over 4096 bits is refused",
      weak.prime === "RSA modulus not a product of primes" && weak.even === "RSA modulus not a product of primes" && weak.huge === "RSA key over 4096 bits", weak);
    for (const [what, cred, want] of cases) { const got = why(() => verifyRegistration(cred, what === "another challenge" ? { ...e, challenge: "b3RoZXItY2hhbGxlbmdlLTAwMDAwMDAwMDAwMA" } : e)); ok(`PF-4bp fail: a registration with ${what} is refused (${want})`, got === want, got); }
  }

  ok("PF-4bp: nothing printed holds a client secret, a session or a credential", !printed.includes(MADE_UP_KEY) && !printed.includes("attestationObject") && !printed.includes('{"challenge"') && !printed.includes("expatready"));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
