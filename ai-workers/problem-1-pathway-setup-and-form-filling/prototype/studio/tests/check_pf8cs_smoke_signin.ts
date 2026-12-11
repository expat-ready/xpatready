// PF-8cs (R1.1 (b)): tools/deploy-smoke.sh's signed-in step (check 6), run against a fake of our own sign-in doors and a
// fake `aws` command, both sides twice: the right authenticator key PASSES (signed in, Home's read 200, signed out, the
// token then 401); a wrong key FAILS with our own words (SIGN_IN_WORDS.code, imported from the door itself); no secret is
// a SKIP that names its reason (absent, not readable, no credentials, no aws command, production). Also: a wrong
// password FAILS with our words, a user who has not finished set-up FAILS, a malformed secret FAILS, the script's code
// matches the door's own RFC 6238 code (totp() from sign-in.ts), the secret's name matches the deploy role's read grant,
// and nothing the script prints holds the password, the key, a code or the token.
// QA-1075 (check 7, report only): with the session live, the script reads one case as after a click (x-actor and
// x-staff-session) and as a fresh page load or new tab (x-actor alone), against a fake of the case door: off a local copy
// (the door wants the session) it prints a WARN with 200 and 403 SIMULATED_PERSON_REFUSED and never counts a failure; a
// door that answers both 200 PASSES; no case falls back to the list; no sign-in is a SKIP; no case id or token is printed.
// No server, no database, no AWS call, no model call (US$0).
//   tsx studio/tests/check_pf8cs_smoke_signin.ts
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, mkdtempSync, readFileSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SIGN_IN_WORDS, base32, totp } from "../api/src/platform/identity/session/sign-in.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const studio = join(import.meta.dirname, "..");
const script = join(studio, "tools", "deploy-smoke.sh");
const SECRET_ID = "xr/staging/SMOKE_STAFF_TOTP";
const work = mkdtempSync(join(tmpdir(), "pf8cs-"));

// The smoke staff user (generated here; Sample, never a real credential)
const EMAIL = "smoke-staff@sample-firm.example.com";
const PASSWORD = `Smoke-${randomBytes(9).toString("base64url")}!"\\x`;   // a quote and a backslash: the body is JSON-escaped
const KEY = randomBytes(20), KEY32 = base32(KEY);
const WRONG32 = base32(randomBytes(20));

type Mode = { step?: "code" | "set-up"; /** QA-1075: "local" answers a case read without a session too; "none": no case */ door?: "local"; cases?: "none" };
const CASE_ID = `c0ffee00-${randomBytes(4).toString("hex")}-4a5b-8c9d-${randomBytes(6).toString("hex")}`;
/** A fake of our own doors, the shapes routes.ts and sign-in.ts answer (problem JSON with `detail` and `code`). */
function fakeStudio(mode: Mode = {}) {
  const tokens = new Map<string, boolean>();   // token → still live
  const attempts = new Set<string>();
  let lastStep = -1;
  const seen = { signInBodies: [] as unknown[], codeTries: 0, signOuts: 0, caseReads: [] as { url: string; actor?: string; session?: string; auth?: string; cookie?: string; live: boolean }[] };
  const send = (res: ServerResponse, status: number, body: unknown, type = "application/json") => { res.writeHead(status, { "content-type": type }); res.end(typeof body === "string" ? body : JSON.stringify(body)); };
  const problem = (res: ServerResponse, status: number, detail: string, code: string) => send(res, status, { type: `https://expatready.local/problems/${code.toLowerCase()}`, title: "Sign in again", status, detail, code });
  const bearer = (req: IncomingMessage) => /^Bearer (.+)$/.exec(String(req.headers.authorization ?? ""))?.[1];
  const server = createServer((req, res) => {
    let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", () => {
      const url = req.url ?? "/", m = req.method;
      if (m === "GET" && url === "/api/health/ready") return send(res, 200, { status: "ready", environment: "test" });
      if (m === "POST" && url === "/api/platform/session/local") return send(res, 404, { status: 404 });
      if (m === "GET" && url === "/") return send(res, 200, '<!doctype html><div id="root"></div>', "text/html");
      if (m === "POST" && url === "/api/platform/session/sign-in") {
        let b: { email?: unknown; password?: unknown };
        try { b = JSON.parse(raw); } catch { return send(res, 400, { status: 400 }); }
        seen.signInBodies.push(b);
        if (req.headers["content-type"] !== "application/json" || b.email !== EMAIL || b.password !== PASSWORD) return problem(res, 401, SIGN_IN_WORDS.refused, "SIGN_IN_REFUSED");
        const attempt = randomBytes(24).toString("base64url"); attempts.add(attempt);
        return send(res, 200, mode.step === "set-up" ? { step: "set-up", attempt, key: "not-the-key" } : { step: "code", attempt });
      }
      if (m === "POST" && url === "/api/platform/session/sign-in/code") {
        seen.codeTries++;
        let b: { attempt?: string; code?: string };
        try { b = JSON.parse(raw); } catch { return send(res, 400, { status: 400 }); }
        if (!b.attempt || !attempts.has(b.attempt)) return problem(res, 401, SIGN_IN_WORDS.refused, "SIGN_IN_REFUSED");
        const at = Math.floor(Date.now() / 30_000);
        const hit = [at - 1, at, at + 1].find((t) => t > lastStep && totp(KEY, t) === b.code);   // Cognito: a code is taken once
        if (hit === undefined) return problem(res, 401, SIGN_IN_WORDS.code, "CODE_REFUSED");
        lastStep = hit; attempts.delete(b.attempt);
        const token = `eyJ.${randomBytes(18).toString("base64url")}.sig`; tokens.set(token, true);
        return send(res, 200, { token, tokenType: "Bearer", expiresIn: 3600 });
      }
      // QA-1075: the case door (case-firm-door.ts staffSessionRequired): off a local copy a /api/runtime/* call needs a valid
      // x-staff-session, else 403 SIMULATED_PERSON_REFUSED "Sign in first"; with mode.door "local" it answers without one.
      if (m === "GET" && (url === "/api/runtime/cases" || url === `/api/runtime/cases/${CASE_ID}/questionnaire?mode=agent`)) {
        const h = (k: string) => (req.headers[k] === undefined ? undefined : String(req.headers[k]));
        const session = h("x-staff-session"), live = !!session && tokens.get(session) === true;
        seen.caseReads.push({ url, actor: h("x-actor"), session, auth: h("authorization"), cookie: h("cookie"), live });
        if (!live && mode.door !== "local") return send(res, 403, { type: "https://expatready.local/problems/simulated-person-refused", title: "Sign in first", status: 403, code: "SIMULATED_PERSON_REFUSED", detail: "Case pages need a signed-in staff member here." });
        return send(res, 200, url === "/api/runtime/cases" ? { cases: mode.cases === "none" ? [] : [{ id: CASE_ID, case_number: "S-1", reference: null, combination: "Sample", status: "open" }], next: null } : { case: { client: "Sample client" } });
      }
      if (m === "GET" && url === "/api/platform/me") { const t = bearer(req); return t && tokens.get(t) ? send(res, 200, { staffId: "s1", email: EMAIL }) : problem(res, 401, "Sign in again.", "NOT_SIGNED_IN"); }
      if (m === "POST" && url === "/api/platform/session/sign-out") { const t = bearer(req); if (!t || !tokens.get(t)) return problem(res, 401, "Sign in again.", "NOT_SIGNED_IN"); tokens.set(t, false); seen.signOuts++; return send(res, 200, { signedOut: true }); }
      send(res, 404, { status: 404 });
    });
  });
  return { server, seen, tokens };
}

// A fake `aws`: exactly the one call the script makes, answering as the real CLI does for each case.
const fakeBin = join(work, "bin"); mkdirSync(fakeBin);
const secretFile = join(work, "secret.json");
writeFileSync(join(fakeBin, "aws"), `#!/usr/bin/env bash
[ "$*" = "secretsmanager get-secret-value --region ca-central-1 --secret-id ${SECRET_ID} --query SecretString --output text" ] || { echo "fake aws: unexpected call: $*" >&2; exit 99; }
case "$FAKE_AWS" in
  ok) cat "$FAKE_SECRET";;
  notfound) echo "An error occurred (ResourceNotFoundException) when calling the GetSecretValue operation: Secrets Manager can't find the specified secret." >&2; exit 254;;
  denied) echo "An error occurred (AccessDeniedException) when calling the GetSecretValue operation: User: arn:aws:sts::123456789012:assumed-role/xr-github-deploy-staging/gh is not authorized to perform: secretsmanager:GetSecretValue" >&2; exit 254;;
  throttled) echo "An error occurred (ThrottlingException) when calling the GetSecretValue operation (reached max retries: 2): Rate exceeded" >&2; exit 254;;
  nocode) echo 'Could not connect to the endpoint URL: "https://secretsmanager.ca-central-1.amazonaws.com/"' >&2; exit 255;;
  expired) echo "An error occurred (ExpiredTokenException) when calling the GetSecretValue operation: The security token included in the request is expired" >&2; exit 254;;
  nocreds) echo 'Unable to locate credentials. You can configure credentials by running "aws configure".' >&2; exit 253;;
  *) echo "fake aws: FAKE_AWS not set" >&2; exit 98;;
esac
`);
chmodSync(join(fakeBin, "aws"), 0o755);
// A PATH with every tool the script needs and no aws (the "no aws command" case)
const bareBin = join(work, "bare"); mkdirSync(bareBin);
for (const t of ["bash", "env", "curl", "openssl", "mktemp", "rm", "grep", "head", "tr", "sed", "date", "od", "jq", "sleep", "cat", "dirname"]) {
  try { symlinkSync(execFileSync("bash", ["-c", `command -v ${t}`], { encoding: "utf8" }).trim(), join(bareBin, t)); } catch { /* not on this machine */ }
}
// R1.5-PROOF: the same tools and the fake aws, and no node, so check 9 (the passkey, check_r15_passkey_smoke.ts) is a SKIP
// here and this check reads check 6 alone (one sign-in, one sign-out on the fake)
const sixBin = join(work, "six"); mkdirSync(sixBin);
for (const t of ["bash", "env", "curl", "openssl", "mktemp", "rm", "grep", "head", "tr", "sed", "date", "od", "jq", "sleep", "cat", "dirname"]) {
  try { symlinkSync(execFileSync("bash", ["-c", `command -v ${t}`], { encoding: "utf8" }).trim(), join(sixBin, t)); } catch { /* not on this machine */ }
}
symlinkSync(join(fakeBin, "aws"), join(sixBin, "aws"));

async function smoke(name: string, opts: { aws?: string; secret?: string; mode?: Mode; expect?: "test" | "production"; noAws?: boolean }) {
  const fake = fakeStudio(opts.mode);
  await new Promise<void>((r) => fake.server.listen(0, "127.0.0.1", r));
  const port = (fake.server.address() as { port: number }).port;
  if (opts.secret !== undefined) writeFileSync(secretFile, opts.secret);
  const env: NodeJS.ProcessEnv = { PATH: opts.noAws ? bareBin : sixBin, HOME: work, SMOKE_EXPECT_ENVIRONMENT: opts.expect ?? "test", FAKE_AWS: opts.aws ?? "ok", FAKE_SECRET: secretFile };
  if (opts.expect === "production") env.SMOKE_FIRM_URL = `http://127.0.0.1:${port}`;
  const out = await new Promise<{ status: number | null; text: string }>((resolve) => {
    const p = spawn("bash", [script, `http://127.0.0.1:${port}`], { env });
    let text = ""; p.stdout.on("data", (c) => (text += c)); p.stderr.on("data", (c) => (text += c));
    const timer = setTimeout(() => p.kill("SIGKILL"), 90_000);
    p.on("close", (status) => { clearTimeout(timer); resolve({ status, text }); });
  });
  await new Promise<void>((r) => fake.server.close(() => r()));
  const lines = out.text.split("\n"), mine = lines.filter((l) => / {2}signed-in: /.test(l)), case7 = lines.filter((l) => / {2}case-read: /.test(l));
  console.log(`--- ${name} (exit ${out.status})\n${[...mine, ...case7].map((l) => `    ${l}`).join("\n")}`);
  return { ...out, lines, mine, case7, seen: fake.seen, tokens: fake.tokens, failed: Number(/^deploy-smoke: (\d+) check\(s\) failed/m.exec(out.text)?.[1] ?? 0) };
}
const secretOf = (key: string, extra: Record<string, unknown> = {}) => JSON.stringify({ email: EMAIL, password: PASSWORD, totpKey: key, ...extra });
/** No line holds the password, either key, the token or a code of the steps around now (the code the script sent). */
function leaks(text: string, tokens: Map<string, boolean>) {
  const at = Math.floor(Date.now() / 30_000);
  const needles = [PASSWORD, KEY32, WRONG32, KEY.toString("hex"), CASE_ID, ...tokens.keys(), ...[-4, -3, -2, -1, 0, 1].map((d) => totp(KEY, at + d))];
  return needles.filter((n) => text.includes(n)).length;
}
const only = (r: { mine: string[] }, kind: string) => r.mine.length > 0 && r.mine.every((l) => l.startsWith(kind));

// 0. The script's code is the door's code (RFC 6238 test vector, and the random key), and the secret's name is the grant's
{
  const fns = readFileSync(script, "utf8").match(/^hexbin\(\)[\s\S]*?(?=^signed_in\(\) \{)/m)?.[0] ?? "";
  const run = (hex: string, step: number) => execFileSync("bash", ["-c", `${fns}\ntotp "$1" "$2"`, "_", hex, String(step)], { encoding: "utf8" });
  const b32 = (k: string) => execFileSync("bash", ["-c", `${fns}\nb32hex "$1"`, "_", k], { encoding: "utf8" });
  const rfc = Buffer.from("12345678901234567890");
  const at = Math.floor(Date.now() / 30_000);
  ok("PF-8cs code: the script's RFC 6238 code is the door's own totp() (RFC 6238 SHA-1 vectors at 59 s and 1111111109 s, and today's step on a random key decoded from base32)",
    !!fns && run(rfc.toString("hex"), 1) === "287082" && run(rfc.toString("hex"), 37037036) === "081804" && b32(KEY32) === KEY.toString("hex") && b32(KEY32.toLowerCase()) === KEY.toString("hex")
    && run(b32(KEY32), at) === totp(KEY, at) && run(rfc.toString("hex"), 1) === totp(rfc, 1), { rfc: run(rfc.toString("hex"), 1) });
  const grant = readFileSync(join(studio, "deploy", "cdk", "lib", "deploy-access.ts"), "utf8").match(/SMOKE_STAFF_SECRET_ID = "([^"]+)"/)?.[1];
  ok("PF-8cs grant: the script reads the one secret the staging role may read (deploy-access.ts SMOKE_STAFF_SECRET_ID)", grant === SECRET_ID && readFileSync(script, "utf8").includes(`SMOKE_TOTP_SECRET_ID="${SECRET_ID}"`), { grant });
}

// 1. Both sides, twice each
for (const round of [1, 2]) {
  const r = await smoke(`right key, round ${round}`, { secret: secretOf(KEY32) });
  ok(`PF-8cs right code PASS (round ${round}): signed in through both doors, Home's read 200, signed out, the token then 401; no signed-in FAIL or SKIP`,
    r.mine.length === 2 && only(r, "PASS") && /signed in through our own sign-in page \(password, then authenticator code\) and GET \/api\/platform\/me answers 200/.test(r.mine[0]) && /signed out: .*the same token then answers 401/.test(r.mine[1])
    && r.seen.signOuts === 1 && [...r.tokens.values()].every((live) => !live), r.mine);
  ok(`PF-8cs right code (round ${round}): the password door got exactly {email, password} as JSON (a quote and a backslash in the password survive), one code try`,
    r.seen.signInBodies.length === 1 && JSON.stringify(r.seen.signInBodies[0]) === JSON.stringify({ email: EMAIL, password: PASSWORD }) && r.seen.codeTries === 1, { tries: r.seen.codeTries });
  ok(`PF-8cs right code (round ${round}): nothing printed holds the password, the key, a code or the token`, leaks(r.text, r.tokens) === 0);
  ok(`PF-8cs right code (round ${round}): check 9 (the passkey) is a SKIP here, with no node command (R1.5-PROOF; its own test is check_r15_passkey_smoke.ts)`, r.lines.some((l) => /^SKIP {2}passkey: the node command is not installed here/.test(l)));

  const w = await smoke(`wrong key, round ${round}`, { secret: secretOf(WRONG32) });
  ok(`PF-8cs wrong code FAIL (round ${round}): the step FAILS quoting our own words "${SIGN_IN_WORDS.code}", and the run exits 1`,
    w.mine.length === 1 && only(w, "FAIL") && w.mine[0].includes(SIGN_IN_WORDS.code) && w.mine[0].includes("answered 401") && w.status === 1
    && w.lines.some((l) => /^deploy-smoke: \d+ check\(s\) failed/.test(l)), w.mine);
  ok(`PF-8cs wrong code (round ${round}): nothing printed holds the password, either key or a code`, leaks(w.text, w.tokens) === 0);

  const n = await smoke(`no secret, round ${round}`, { aws: "notfound" });
  ok(`PF-8cs no secret SKIP (round ${round}): the step is a SKIP naming ${SECRET_ID} and that it does not exist, never a PASS`,
    n.mine.length === 1 && only(n, "SKIP") && n.mine[0].includes(SECRET_ID) && n.mine[0].includes("does not exist") && n.seen.signInBodies.length === 0, n.mine);
}

// 2. Every other way the secret cannot be had is a SKIP with its reason
for (const [name, opts, words] of [
  ["not readable", { aws: "denied" }, /may not read xr\/staging\/SMOKE_STAFF_TOTP \(it is absent, or the staging role's read grant SmokeStaffRead is not deployed yet\)/],
  ["no credentials", { aws: "nocreds" }, /no AWS credentials here/],
  ["expired credentials (review f1)", { aws: "expired" }, /the AWS credentials here are expired or not valid \(ExpiredTokenException\)/],
  ["no aws command", { noAws: true }, /the aws command is not installed here/],
  ["production", { expect: "production" as const }, /production has no smoke staff user/],
] as const) {
  const r = await smoke(name, opts);
  ok(`PF-8cs SKIP named: ${name}`, r.mine.length === 1 && only(r, "SKIP") && words.test(r.mine[0]) && r.seen.signInBodies.length === 0, r.mine);
}

// 3. The other refusals FAIL with a plain reason
{
  // review f1: any other aws error is a FAIL (never a SKIP or a PASS), naming its code, or saying it had none
  for (const [mode, words] of [["throttled", "(ThrottlingException)"], ["nocode", "(no error code in the aws answer)"]] as const) {
    const a = await smoke(`aws error: ${mode}`, { aws: mode });
    ok(`PF-8cs other aws error FAIL (${mode}): "reading ${SECRET_ID} failed ${words}", exit 1, the doors not asked`, a.mine.length === 1 && only(a, "FAIL") && a.mine[0].includes(`reading ${SECRET_ID} failed ${words}`) && a.status === 1 && a.seen.signInBodies.length === 0, a.mine);
  }
  const r = await smoke("wrong password", { secret: JSON.stringify({ email: EMAIL, password: "not-it", totpKey: KEY32 }) });
  ok(`PF-8cs wrong password FAIL: the password door's 401 with our words "${SIGN_IN_WORDS.refused}"`, r.mine.length === 1 && only(r, "FAIL") && r.mine[0].includes(SIGN_IN_WORDS.refused) && r.seen.codeTries === 0, r.mine);
  const s = await smoke("set-up not finished", { secret: secretOf(KEY32), mode: { step: "set-up" } });
  ok("PF-8cs set-up FAIL: a user who has not finished the authenticator set-up FAILS, and no code is sent", s.mine.length === 1 && only(s, "FAIL") && /has not finished setting up the authenticator app/.test(s.mine[0]) && s.seen.codeTries === 0, s.mine);
  for (const [name, secret] of [["not JSON", KEY32], ["no totpKey", JSON.stringify({ email: EMAIL, password: PASSWORD })], ["a bad key", secretOf("not base32 1!")]] as const) {
    const m = await smoke(`malformed: ${name}`, { secret });
    ok(`PF-8cs malformed secret FAIL (${name}): named, the doors not asked, nothing of the secret printed`, m.mine.length === 1 && only(m, "FAIL") && m.mine[0].includes(SECRET_ID) && m.seen.signInBodies.length === 0 && !m.text.includes(PASSWORD) && !m.text.includes(KEY32), m.mine);
  }
}

// 4. QA-1075: check 7, a case read after a click and as a fresh page load (REPORT-ONLY)
{
  const offLocal = await smoke("check 7, off a local copy (the door wants the session)", { secret: secretOf(KEY32) });
  const local = await smoke("check 7, a door that answers both", { secret: secretOf(KEY32), mode: { door: "local" } });
  const reads = offLocal.seen.caseReads, token = [...offLocal.tokens.keys()][0];
  ok("QA-1075 check 7 WARN: off a local copy one case reads 200 after a click and 403 SIMULATED_PERSON_REFUSED as a fresh page load or new tab, both printed, as a WARN",
    offLocal.case7.length === 1 && offLocal.case7[0].startsWith("WARN  case-read: one case (the case page's read")
    && offLocal.case7[0].includes("after a click 200; as a fresh page load or new tab (no staff session header yet) 403 SIMULATED_PERSON_REFUSED") && offLocal.case7[0].includes("never fails the deploy"), offLocal.case7);
  ok("QA-1075 check 7 never FAILS: its WARN adds no failure (the same failure count as a run whose case reads both pass), and check 6 still PASSES twice",
    !offLocal.lines.some((l) => l.startsWith("FAIL  case-read")) && offLocal.failed === local.failed && offLocal.mine.length === 2 && only(offLocal, "PASS"), { warn: offLocal.failed, pass: local.failed });
  ok("QA-1075 check 7 sends what the app sends: the list and the click read with x-actor and the live session as x-staff-session (never Authorization); the fresh read with x-actor alone (no session, no Authorization, no cookie), the same case",
    reads.length === 3 && reads[0].url === "/api/runtime/cases" && reads[1].url === `/api/runtime/cases/${CASE_ID}/questionnaire?mode=agent` && reads[2].url === reads[1].url
    && reads.slice(0, 2).every((r) => r.actor === "user-A" && r.session === token && r.live && r.auth === undefined)
    && reads[2].actor === "user-A" && reads[2].session === undefined && reads[2].auth === undefined && reads[2].cookie === undefined,
    reads.map((r) => ({ ...r, session: r.session ? "…" : r.session })));
  ok("QA-1075 check 7 runs while the session is live, before check 6's sign-out (the click read's token was still live; one sign-out after it)", reads[1]?.live === true && offLocal.seen.signOuts === 1);
  ok("QA-1075 check 7 PASS: a door that answers both reads 200 gives a PASS naming both codes", local.case7.length === 1 && local.case7[0] === "PASS  case-read: one case (the case page's read, GET /api/runtime/cases/<case>/questionnaire?mode=agent): after a click 200; as a fresh page load or new tab 200", local.case7);
  ok("QA-1075 check 7: nothing printed holds the case id, the token, the password, the key or a code", leaks(offLocal.text, offLocal.tokens) === 0 && leaks(local.text, local.tokens) === 0);
  const none = await smoke("check 7, no case to open", { secret: secretOf(KEY32), mode: { cases: "none" } });
  ok("QA-1075 check 7 with no case: the list itself is read both ways (200 after a click, 403 fresh), a WARN that says there was no case",
    none.case7.length === 1 && none.case7[0].startsWith("WARN  case-read: the case list (GET /api/runtime/cases answered 200, so no case was opened)") && none.case7[0].includes("after a click 200; as a fresh page load or new tab (no staff session header yet) 403 SIMULATED_PERSON_REFUSED")
    && none.seen.caseReads.length === 2 && none.seen.caseReads.every((r) => r.url === "/api/runtime/cases"), none.case7);
  const wrong = await smoke("check 7, check 6 not signed in", { secret: secretOf(WRONG32) });
  const prod = await smoke("check 7, production", { expect: "production" });
  ok("QA-1075 check 7 SKIP: with no signed-in session (a wrong key; production) it is a SKIP naming check 6, never a PASS, and no case is read",
    [wrong, prod].every((r) => r.case7.length === 1 && r.case7[0] === "SKIP  case-read: needs check 6's signed-in session (QA-1075, report only)" && r.seen.caseReads.length === 0), [wrong.case7, prod.case7]);
}

rmSync(work, { recursive: true, force: true });
process.exit(summary() ? 1 : 0);
