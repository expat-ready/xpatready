// R1.5-PROOF (Lead 98, 12:2x IST): tools/passkey-smoke.mjs (the software authenticator) and deploy-smoke.sh check 9, run
// against a fake of our own doors whose passkey side is the stand-in's real WebAuthn check (LocalPasskeys over
// webauthn.ts: the ES256 signature, the exact origin, the relying party hash, user present and verified, the sign count),
// and a fake `aws`. A real check, not a mirror: a tampered signature, another site's origin and a missing user verification
// are each refused by that check, and the script says so and still removes its passkey.
//   pass: the script signs in (password and code), adds a passkey, signs out, signs in with it (Home 200), removes it:
//         exit 0, five "ok" lines, the account ends with the passkeys it had (one added before the run is left alone);
//         deploy-smoke.sh check 9 prints them as PASS after check 6.
//   fail: bad-signature, wrong-origin and no-uv at the passkey sign-in are refused (401 PASSKEY_REFUSED), add-no-uv at the
//         add (422 PASSKEY_ADD_REFUSED), a relying party that is not the URL's host refused before any add; each exits 1,
//         and the account ends as it started. In deploy-smoke.sh a refusal is a WARN and the deploy passes (report only)
//         while PASSKEY_GATE is "warn"; set to "fail" the same refusal fails it (the mutation). SKIP on production, when
//         check 6 did not sign in, and with no node command.
// Nothing printed holds the email, the password, the key, a code, a token, a challenge or a credential id. No server, no
// database, no AWS call, no model call (US$0). The script waits for a 30-second step later than check 6's code (Cognito
// takes a code once), so the runs that sign in twice take up to a minute; they run side by side.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_r15_passkey_smoke.ts
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LocalPasskeys } from "../api/src/platform/identity/session/passkey.ts";
import { base32, totp, type Person } from "../api/src/platform/identity/session/sign-in.ts";
import { softAuthenticator } from "./fixtures/pf4bp-passkey/authenticator.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const studio = join(import.meta.dirname, "..");
const smokeJs = join(studio, "tools", "passkey-smoke.mjs"), deploySmoke = join(studio, "tools", "deploy-smoke.sh");
const work = mkdtempSync(join(tmpdir(), "r15proof-"));
const EMAIL = "smoke-staff@sample-firm.example.com";
const PASSWORD = `Smoke-${randomBytes(9).toString("base64url")}!"\\x`;
const KEY = randomBytes(20), KEY32 = base32(KEY), WRONG32 = base32(randomBytes(20));
const STAFF = "00000000-0000-4000-8000-0000000000a1";
const PERSON = { staffId: STAFF, firmId: "f", firmKey: "sample-firm", active: true, locked: false } as Person;

type Mode = { rp?: string; preexisting?: boolean; passkeysOff?: boolean; signOutFailsAfterDelete?: boolean };
/** A fake of our doors (routes.ts, sign-in.ts, passkey-door.ts shapes); the passkey side is LocalPasskeys itself. */
async function fakeStudio(mode: Mode = {}) {
  // Review r1 (Major): as identity/service.ts, a session's sign-in time is whole seconds (Cognito's auth_time) and a sign-out
  // writes its revocation in milliseconds; a session with authTime*1000 <= the person's last revocation is refused.
  const authTimes = new Map<string, number>();
  let revokedAt = 0;
  const tokens = new Map<string, boolean>(), attempts = new Set<string>(), pkAttempts = new Map<string, { session: string; username: string }>();
  let lastStep = -1;
  const seen = { challenges: [] as string[], signIns: 0, passkeySignIns: 0, deletes: 0, addAnswers: [] as number[], finishAnswers: [] as number[], revokedRefusals: 0 };
  const server = createServer();
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const port = new LocalPasskeys(origin, () => Date.now());
  const owner = (t: string) => ({ staffId: STAFF, token: t });
  let other: string | null = null;
  if (mode.preexisting) {   // a passkey the person had before the run: never touched by it
    const a = softAuthenticator(origin), o = await port.registerStart(owner("x"));
    const c = a.create(o.options); await port.registerFinish(owner("x"), c); await port.mfa(owner("x"), true); other = String(c.id);
  }
  const send = (res: ServerResponse, status: number, body?: unknown, type = "application/json") => { res.writeHead(status, { "content-type": type }); res.end(body === undefined ? "" : typeof body === "string" ? body : JSON.stringify(body)); };
  const problem = (res: ServerResponse, status: number, detail: string, code: string) => send(res, status, { type: `https://expatready.local/problems/${code.toLowerCase()}`, title: "Refused", status, detail, code });
  const live = (req: IncomingMessage) => { const t = /^Bearer (.+)$/.exec(String(req.headers.authorization ?? ""))?.[1]; if (!t || !tokens.get(t)) return null; if (authTimes.get(t)! * 1000 <= revokedAt) { seen.revokedRefusals++; return null; } return t; };
  const issue = () => { const t = `eyJ.${randomBytes(18).toString("base64url")}.sig`; tokens.set(t, true); authTimes.set(t, Math.floor(Date.now() / 1000)); return t; };
  server.on("request", (req, res) => {
    let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", async () => {
      const url = req.url ?? "/", m = req.method;
      let b: Record<string, any> = {};   // eslint-disable-line @typescript-eslint/no-explicit-any -- request bodies are read loosely in this fake
      try { b = raw ? JSON.parse(raw) : {}; } catch { return send(res, 400, { status: 400 }); }
      if (m === "GET" && url === "/api/health/ready") return send(res, 200, { status: "ready", environment: "test" });
      if (m === "POST" && url === "/api/platform/session/local") return send(res, 404, { status: 404 });
      if (m === "GET" && url === "/") return send(res, 200, '<!doctype html><div id="root"></div>', "text/html");
      if (m === "POST" && url === "/api/platform/session/sign-in") {
        if (b.email !== EMAIL || b.password !== PASSWORD) return problem(res, 401, "That didn't work.", "SIGN_IN_REFUSED");
        const attempt = randomBytes(24).toString("base64url"); attempts.add(attempt); return send(res, 200, { step: "code", attempt });
      }
      if (m === "POST" && url === "/api/platform/session/sign-in/code") {
        if (!attempts.has(b.attempt)) return problem(res, 401, "That didn't work.", "SIGN_IN_REFUSED");
        const at = Math.floor(Date.now() / 30_000), hit = [at - 1, at, at + 1].find((t) => t > lastStep && totp(KEY, t) === b.code);   // Cognito: a code once
        if (hit === undefined) return problem(res, 401, "That code didn't work.", "CODE_REFUSED");
        lastStep = hit; attempts.delete(b.attempt); seen.signIns++;
        return send(res, 200, { token: issue(), tokenType: "Bearer", expiresIn: 3600 });
      }
      if (m === "POST" && url === "/api/platform/session/sign-out") { if (mode.signOutFailsAfterDelete && seen.deletes > 0) return problem(res, 500, "Something went wrong.", "INTERNAL"); const t = live(req); if (!t) return problem(res, 401, "Sign in again.", "NOT_SIGNED_IN"); tokens.set(t, false); revokedAt = Date.now(); return send(res, 200, { signedOut: true }); }
      if (m === "GET" && url === "/api/platform/me") return live(req) ? send(res, 200, { staffId: STAFF }) : problem(res, 401, "Sign in again.", "NOT_SIGNED_IN");
      if (url.startsWith("/api/platform/me/passkeys")) {
        const t = live(req); if (!t) return problem(res, 401, "Sign in again.", "NOT_SIGNED_IN");
        if (m === "GET" && url === "/api/platform/me/passkeys") return send(res, 200, { passkeys: (await port.list(owner(t))).map((k) => ({ id: k.id, name: k.name, addedAt: new Date(k.addedAt).toISOString() })) });
        if (m === "POST" && url === "/api/platform/me/passkeys/start") {
          if (mode.passkeysOff) return problem(res, 503, "Passkeys are not set up on this server yet.", "PASSKEYS_NOT_SET_UP");
          const o = await port.registerStart(owner(t)); seen.challenges.push(String(o.options.challenge));
          return send(res, 200, { options: mode.rp ? { ...o.options, rp: { id: mode.rp, name: "ExpatReady" } } : o.options });
        }
        if (m === "POST" && url === "/api/platform/me/passkeys") {
          const r = await port.registerFinish(owner(t), b.credential);
          seen.addAnswers.push(r.ok ? 201 : 422);
          if (!r.ok) return problem(res, 422, "That passkey could not be added.", "PASSKEY_ADD_REFUSED");
          await port.mfa(owner(t), true); return send(res, 201, { added: true });
        }
        const del = /^\/api\/platform\/me\/passkeys\/([A-Za-z0-9_-]+)$/.exec(url);
        if (m === "DELETE" && del) {
          seen.deletes++;
          const r = await port.remove(owner(t), del[1]); if (!r.ok) return problem(res, 404, "Not found.", "PASSKEY_NOT_FOUND");
          await port.mfa(owner(t), (await port.list(owner(t))).length > 0); return send(res, 204);
        }
      }
      if (m === "POST" && url === "/api/platform/session/passkey/start") {
        const s = await port.start(String(b.email), b.email === EMAIL ? PERSON : null);
        if (!s.ok) return send(res, 200, { attempt: randomBytes(24).toString("base64url"), options: port.decoyOptions() });
        const attempt = randomBytes(24).toString("base64url"); pkAttempts.set(attempt, { session: s.session, username: s.username });
        seen.challenges.push(String(s.options.challenge));
        return send(res, 200, { attempt, options: s.options });
      }
      if (m === "POST" && url === "/api/platform/session/passkey") {
        const a = pkAttempts.get(b.attempt); pkAttempts.delete(b.attempt);
        const r = a ? await port.finish(a, b.credential) : { ok: false as const, why: "refused" as const };
        seen.finishAnswers.push(r.ok ? 200 : 401);
        if (!r.ok) return problem(res, 401, "That passkey isn't one you added to ExpatReady.", "PASSKEY_REFUSED");
        seen.passkeySignIns++; return send(res, 200, { token: issue(), tokenType: "Bearer", expiresIn: 3600 });
      }
      send(res, 404, { status: 404 });
    });
  });
  const ids = async () => (await port.list(owner("x"))).map((k) => k.id);
  return { server, origin, port, seen, tokens, ids, other, mfa: () => port.mfaOf(STAFF), close: () => new Promise<void>((r) => server.close(() => r())) };
}
type Fake = Awaited<ReturnType<typeof fakeStudio>>;

const run = (cmd: string, args: string[], env: NodeJS.ProcessEnv, stdin?: string) => new Promise<{ status: number | null; text: string }>((resolve) => {
  const p = spawn(cmd, args, { env });
  let text = ""; p.stdout.on("data", (c) => (text += c)); p.stderr.on("data", (c) => (text += c));
  const timer = setTimeout(() => p.kill("SIGKILL"), 150_000);
  p.on("close", (status) => { clearTimeout(timer); resolve({ status, text }); });
  p.stdin.end(stdin ?? "");
});
const secretOf = (key: string) => JSON.stringify({ email: EMAIL, password: PASSWORD, totpKey: key });

/** passkey-smoke.mjs alone against a fresh fake; the ids it had before, after. */
async function direct(name: string, o: { fault?: string; mode?: Mode; secret?: string } = {}) {
  const fake = await fakeStudio(o.mode), before = await fake.ids();
  const r = await run(process.execPath, [smokeJs, fake.origin], { PATH: process.env.PATH, ...(o.fault ? { PASSKEY_SMOKE_FAULT: o.fault } : {}) }, o.secret ?? secretOf(KEY32));
  const after = await fake.ids(); await fake.close();
  const lines = r.text.split("\n").filter(Boolean);
  console.log(`--- ${name} (exit ${r.status})\n${lines.map((l) => `    ${l}`).join("\n")}`);
  return { ...r, lines, fake, before, after };
}
/** Nothing printed holds the email, the password, either key, a code near now, a token, a challenge or a credential id. */
function leaks(text: string, fake: Fake, ids: string[]) {
  const at = Math.floor(Date.now() / 30_000);
  const needles = [EMAIL, PASSWORD, KEY32, WRONG32, KEY.toString("hex"), ...fake.tokens.keys(), ...fake.seen.challenges, ...ids, ...[-6, -5, -4, -3, -2, -1, 0, 1].map((d) => totp(KEY, at + d))];
  return needles.filter((n) => n && text.includes(n));
}
const okLines = (r: { lines: string[] }) => r.lines.filter((l) => l.startsWith("ok "));
const noLines = (r: { lines: string[] }) => r.lines.filter((l) => l.startsWith("no "));
const cleaned = (r: { lines: string[] }) => r.lines.some((l) => /^ok removed the passkey this run added .*as it started$/.test(l));

// 1. pass: the whole round, twice, and once with a passkey the person already had
{
  const [p1, p2, pre] = await Promise.all([direct("pass, round 1"), direct("pass, round 2"), direct("pass, with a passkey added before the run", { mode: { preexisting: true } })]);
  for (const [r, n] of [[p1, 1], [p2, 2]] as const) {
    ok(`R1.5-PROOF pass (round ${n}): exit 0; signed in, added (verified by the real check), signed out, signed in with the passkey (Home 200), removed: five ok lines, no "no"`,
      r.status === 0 && okLines(r).length === 5 && noLines(r).length === 0 && /^ok added a passkey \(ES256, attestation none, user verified\) for relying party 127\.0\.0\.1 from origin http:\/\/127\.0\.0\.1:\d+/.test(r.lines[1])
      && /^ok signed in with that passkey through our passkey door/.test(r.lines[3]) && cleaned(r) && r.fake.seen.passkeySignIns === 1 && r.fake.seen.addAnswers.join() === "201" && r.fake.seen.revokedRefusals === 0, r.lines);
    ok(`R1.5-PROOF pass (round ${n}): the account ends as it started (no passkey, passkey MFA off), every session signed out`, r.after.length === 0 && !r.fake.mfa() && [...r.fake.tokens.values()].every((v) => !v), { after: r.after.length });
    ok(`R1.5-PROOF pass (round ${n}): nothing printed holds the email, the password, the key, a code, a token, a challenge or a credential id`, leaks(r.text, r.fake, [...r.before, ...r.after]).length === 0, leaks(r.text, r.fake, []).length);
  }
  ok("R1.5-PROOF pass (a passkey from before the run): exit 0, the run's own passkey removed, the earlier one left as it was (1 before, 1 after, the same id)",
    pre.status === 0 && pre.before.length === 1 && pre.after.length === 1 && pre.after[0] === pre.fake.other && pre.fake.seen.deletes === 1 && cleaned(pre) && /the account has 1 passkey\(s\) before this run/.test(pre.lines[0]), pre.lines);
  ok("R1.5-PROOF pass (a passkey from before the run): no credential id printed, neither the earlier one nor the run's", leaks(pre.text, pre.fake, [String(pre.fake.other)]).length === 0);
}

// 2. fail: the real check refuses each fault, and the run still cleans up
{
  const faults = [
    ["bad-signature", "a tampered signature"], ["wrong-origin", "another site's origin"], ["no-uv", "no user verification"],
  ] as const;
  const runs = await Promise.all(faults.map(([f]) => direct(`fault: ${f}`, { fault: f })));
  faults.forEach(([, words], i) => {
    const r = runs[i];
    ok(`R1.5-PROOF fail (${words} at the passkey sign-in): the door's real check refuses it (401 PASSKEY_REFUSED), the script says so and exits 1`,
      r.status === 1 && r.fake.seen.finishAnswers.join() === "401" && r.fake.seen.passkeySignIns === 0 && noLines(r).length === 1 && /^no passkey sign-in: POST \/api\/platform\/session\/passkey answered 401 PASSKEY_REFUSED/.test(noLines(r)[0]), r.lines);
    ok(`R1.5-PROOF fail (${words}): the passkey is still removed (a new password sign-in, in the finally), the account ends as it started, nothing leaked`,
      cleaned(r) && /after a new password sign-in/.test(r.lines.find((l) => l.startsWith("ok removed")) ?? "") && r.after.length === 0 && !r.fake.mfa() && r.fake.seen.signIns === 2 && leaks(r.text, r.fake, r.before).length === 0, { after: r.after.length, signIns: r.fake.seen.signIns });
  });
  const [uvAdd, rp, wrong] = await Promise.all([direct("fault: add-no-uv", { fault: "add-no-uv" }), direct("relying party not the host", { mode: { rp: "another-site.example.com" } }), direct("wrong key", { secret: secretOf(WRONG32) })]);
  ok("R1.5-PROOF fail (no user verification at the add): refused by the real check (422 PASSKEY_ADD_REFUSED), exit 1, nothing added, nothing deleted",
    uvAdd.status === 1 && uvAdd.fake.seen.addAnswers.join() === "422" && uvAdd.after.length === 0 && uvAdd.fake.seen.deletes === 0 && /^no adding: POST \/api\/platform\/me\/passkeys answered 422 PASSKEY_ADD_REFUSED/.test(noLines(uvAdd)[0] ?? ""), uvAdd.lines);
  ok("R1.5-PROOF fail (relying party not the URL's host): refused before any add, exit 1, nothing added", rp.status === 1 && rp.fake.seen.addAnswers.length === 0 && rp.after.length === 0 && /relying party 'another-site\.example\.com', which is not 127\.0\.0\.1/.test(noLines(rp)[0] ?? ""), rp.lines);
  ok("R1.5-PROOF fail (a wrong authenticator key): the code is refused, exit 1, nothing added", wrong.status === 1 && wrong.after.length === 0 && /^no sign-in: the authenticator code answered 401 CODE_REFUSED/.test(noLines(wrong)[0] ?? "") && leaks(wrong.text, wrong.fake, []).length === 0, wrong.lines);
  const off = await direct("passkeys off on the server", { mode: { passkeysOff: true } });
  ok("R1.5-PROOF (review r2 R2-1): on a stage with a domain, 503 PASSKEYS_NOT_SET_UP is a refusal (passkeys broke), never a skip: exit 1, nothing added, signed out",
    off.status === 1 && /^no adding: POST \/api\/platform\/me\/passkeys\/start answered 503 PASSKEYS_NOT_SET_UP/.test(noLines(off)[0] ?? "") && !off.lines.some((l) => l.startsWith("skip")) && off.after.length === 0 && [...off.fake.tokens.values()].every((v) => !v), off.lines);
  const endFails = await direct("the last sign-out refused", { mode: { signOutFailsAfterDelete: true } });
  ok("R1.5-PROOF fail (Copilot on #6442): the clean-up's last sign-out answering 500 is said as a refusal, exit 1, though the passkey was removed",
    endFails.status === 1 && endFails.lines.some((l) => l.startsWith("ok removed")) && /^no clean-up: signing out answered 500/.test(noLines(endFails)[0] ?? "") && endFails.after.length === 0, endFails.lines);
  const bad = await direct("a malformed secret", { secret: "not json" });
  ok("R1.5-PROOF fail (a malformed secret): one plain line, exit 1, no door asked, nothing of the input printed", bad.status === 1 && bad.lines.length === 1 && /^no the secret on stdin is not a JSON object/.test(bad.lines[0]) && bad.fake.seen.signIns === 0 && !bad.text.includes("not json"), bad.lines);
  const https = await run(process.execPath, [smokeJs, "http://staging.example.com"], { PATH: process.env.PATH }, secretOf(KEY32));
  ok("R1.5-PROOF: a plain-HTTP URL other than 127.0.0.1 is refused (exit 2), and the fault switch works only on 127.0.0.1", https.status === 2 && /must be HTTPS/.test(https.text) && /const FAULT = local \?/.test(readFileSync(smokeJs, "utf8")));
}

// 3. deploy-smoke.sh check 9, after check 6, with a fake aws
const fakeBin = join(work, "bin"); mkdirSync(fakeBin);
writeFileSync(join(fakeBin, "aws"), `#!/usr/bin/env bash
[ "$*" = "secretsmanager get-secret-value --region ca-central-1 --secret-id xr/staging/SMOKE_STAFF_TOTP --query SecretString --output text" ] || { echo "fake aws: unexpected call" >&2; exit 99; }
cat "$FAKE_SECRET"
`);
chmodSync(join(fakeBin, "aws"), 0o755);
const nodeless = join(work, "nodeless"); mkdirSync(nodeless);   // every tool the script needs, the fake aws, and no node
for (const t of ["bash", "env", "curl", "openssl", "mktemp", "rm", "grep", "head", "tr", "sed", "date", "od", "jq", "sleep", "cat", "dirname"]) {
  try { symlinkSync(execFileSync("bash", ["-c", `command -v ${t}`], { encoding: "utf8" }).trim(), join(nodeless, t)); } catch { /* not on this machine */ }
}
symlinkSync(join(fakeBin, "aws"), join(nodeless, "aws"));
const gated = join(studio, "tools", `.deploy-smoke.gate-fail-${randomBytes(4).toString("hex")}.sh`);   // the mutation: PASSKEY_GATE=fail, beside the real script (same folder)
writeFileSync(gated, readFileSync(deploySmoke, "utf8").replace(/^PASSKEY_GATE=warn /m, "PASSKEY_GATE=fail "));
async function smoke(name: string, o: { script?: string; fault?: string; secret?: string; expect?: "test" | "production"; path?: string; insecure?: boolean; off?: boolean } = {}) {
  const fake = await fakeStudio(), secretFile = join(work, `secret-${randomBytes(6).toString("hex")}.json`);   // one per run: they run side by side
  writeFileSync(secretFile, o.secret ?? secretOf(KEY32));
  const env: NodeJS.ProcessEnv = { PATH: o.path ?? `${fakeBin}:${process.env.PATH}`, HOME: work, SMOKE_EXPECT_ENVIRONMENT: o.expect ?? "test", FAKE_SECRET: secretFile, ...(o.fault ? { PASSKEY_SMOKE_FAULT: o.fault } : {}), ...(o.insecure ? { SMOKE_INSECURE: "1" } : {}), ...(o.off ? { SMOKE_PASSKEY: "off" } : {}) };
  if (o.expect === "production") env.SMOKE_FIRM_URL = fake.origin;
  const r = await run("bash", [o.script ?? deploySmoke, fake.origin], env);
  const after = await fake.ids(); await fake.close();
  const lines = r.text.split("\n"), mine = lines.filter((l) => / {2}passkey: /.test(l));
  // checks 1 and 4 always fail here (the fake is plain HTTP on 127.0.0.1), so "the deploy passes" reads: those two are the only failures
  const failures = Number(/deploy-smoke: (\d+) check\(s\) failed/.exec(r.text)?.[1] ?? 0), fails = lines.filter((l) => l.startsWith("FAIL  "));
  const onlyHttps = failures === 2 && fails.length === 2 && fails.every((l) => /^FAIL {2}(https: .* is not HTTPS|first page: GET \/ 200, but not over HTTPS)/.test(l));
  console.log(`--- deploy-smoke: ${name} (exit ${r.status})\n${mine.map((l) => `    ${l}`).join("\n")}`);
  return { ...r, lines, mine, fake, after, failures, onlyHttps };
}
try {
  const [good, warned, failed, prod, nodomain, no6, nonode, off] = await Promise.all([
    smoke("right key"), smoke("a refused passkey sign-in, gate warn", { fault: "bad-signature" }), smoke("a refused passkey sign-in, gate fail (mutation)", { fault: "bad-signature", script: gated }),
    smoke("production", { expect: "production" }), smoke("no-domain staging", { insecure: true }), smoke("check 6 refused (wrong key)", { secret: secretOf(WRONG32) }), smoke("no node command", { path: nodeless }),
    smoke("SMOKE_PASSKEY=off (set by check_sec1_walls_smoke.ts)", { off: true }),
  ]);
  ok("R1.5-PROOF check 9 PASS: after check 6, five passkey PASS lines (signed in, added, signed out, signed in with it and Home 200, removed), no failure but the fake's plain HTTP (checks 1 and 4), the account ends as it started",
    good.onlyHttps && good.mine.length === 5 && good.mine.every((l) => l.startsWith("PASS  passkey: ")) && good.lines.some((l) => /^PASS {2}signed-in: signed out/.test(l)) && good.after.length === 0 && good.fake.seen.passkeySignIns === 1, good.mine);
  ok("R1.5-PROOF check 9 comes after check 6 and waits for a later code: two password sign-ins on one fake that takes a code once", good.fake.seen.signIns === 2 && good.lines.findIndex((l) => / {2}signed-in: /.test(l)) < good.lines.findIndex((l) => / {2}passkey: /.test(l)));
  ok("R1.5-PROOF check 9 report only: a refused passkey sign-in is a WARN saying it never fails the deploy, the clean-up still PASSES, and the run adds no failure (only checks 1 and 4, plain HTTP)",
    warned.onlyHttps && warned.mine.some((l) => /^WARN {2}passkey: passkey sign-in: .*401 PASSKEY_REFUSED.*\(report only, R1\.5-PROOF: never fails the deploy yet\)$/.test(l)) && warned.mine.some((l) => /^PASS {2}passkey: removed the passkey this run added/.test(l)) && !warned.mine.some((l) => l.startsWith("FAIL")) && warned.after.length === 0, warned.mine);
  ok("R1.5-PROOF mutation: PASSKEY_GATE=fail turns the same refusal into a FAIL: one failure more than the warn run (exit 1)", failed.status === 1 && failed.failures === warned.failures + 1 && failed.mine.some((l) => /^FAIL {2}passkey: passkey sign-in: .*401 PASSKEY_REFUSED/.test(l)) && true, failed.mine);
  ok("R1.5-PROOF check 9 SKIP named: production (no smoke staff user), no door asked", prod.mine.length === 1 && /^SKIP {2}passkey: production has no smoke staff user/.test(prod.mine[0]) && prod.fake.seen.challenges.length === 0, prod.mine);
  ok("R1.5-PROOF check 9 SKIP named (review r1 nit 3): no-domain staging (SMOKE_INSECURE=1) has passkeys off by design, no passkey door asked", nodomain.mine.length === 1 && /^SKIP {2}passkey: no-domain staging \(SMOKE_INSECURE=1\) has passkeys off by design/.test(nodomain.mine[0]) && nodomain.fake.seen.challenges.length === 0, nodomain.mine);
  ok("R1.5-PROOF check 9 SKIP named: check 6 did not sign in, so check 9 does not run", no6.mine.length === 1 && /^SKIP {2}passkey: needs check 6's password sign-in to have passed first/.test(no6.mine[0]) && no6.fake.seen.challenges.length === 0, no6.mine);
  ok("R1.5-PROOF check 9 SKIP named: no node command", nonode.mine.length === 1 && /^SKIP {2}passkey: the node command is not installed here/.test(nonode.mine[0]), nonode.mine);
  ok("R1.5-PROOF check 9 SKIP named: SMOKE_PASSKEY=off (the switch the SEC-1 test sets, never deploy.yml), no passkey door asked", off.mine.length === 1 && /^SKIP {2}passkey: turned off for this run \(SMOKE_PASSKEY=off/.test(off.mine[0]) && off.fake.seen.challenges.length === 0, off.mine);
  for (const r of [good, warned, failed]) ok(`R1.5-PROOF deploy-smoke (exit ${r.status}): nothing printed holds the email, the password, the key, a code, a token, a challenge or a credential id`, leaks(r.text, r.fake, r.after).length === 0);
  const src = readFileSync(deploySmoke, "utf8");
  ok("R1.5-PROOF: the secret reaches the script on stdin (printf, a builtin) and never on a command line; the gate ships as warn",
    /printf '%s' "\$secret" \| SMOKE_TOTP_USED_STEP="\$step6" node /.test(src) && /^PASSKEY_GATE=warn /m.test(src) && !/passkey-smoke\.mjs"? [^>]*\$secret/.test(src));
  ok("R1.5-PROOF: passkey-smoke.mjs imports only node: modules (no package, the deploy runner has none)", [...readFileSync(smokeJs, "utf8").matchAll(/^import .* from "([^"]+)";$/gm)].every((m) => m[1].startsWith("node:")));
} finally { rmSync(gated, { force: true }); }

rmSync(work, { recursive: true, force: true });
process.exit(summary() ? 1 : 0);
