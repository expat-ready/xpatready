// L-PIPE9 P9 (P-946; Release 1 row R1.5, PF-4bs): real two-step sign-in, not stubs. Every code here is made by otplib
// (the standard RFC 6238 library, STANDARDS §1 line in the PR), from the key the sign-in page shows, read off its
// otpauth:// address the way an authenticator app reads the QR code; the app's own TOTP function is never used to
// make a code. Through the running server's real doors (POST /api/platform/session/sign-in, /sign-in/code), on PF-4's
// local stand-in provider (PLATFORM_IDENTITY=local: Cognito is not reachable from a copy). Each named test has a pass
// and a fail.
//   T1 set-up: the password door asks a new person to set up, with a key and an otpauth:// address otplib parses
//      (SHA1, 6 digits, 30 s, issuer ExpatReady); otplib's code for that key signs in and the token reads /platform/me;
//      a code for another key is refused (401 CODE_REFUSED), never a token.
//   T2 the next sign-in asks for a code only (no key shown again); otplib's code for the next 30-second step signs in;
//      the same code again on a new attempt (a replay), a code from 3 steps back and one 2 steps ahead are refused.
//   T3 the RFC 6238 test vectors and 200 random keys and steps: otplib and the app's verifier agree (the door accepts
//      what any authenticator app shows).
//   T4 recovery (the product's way, question 3 decided: an Owner or Admin resets a person's two-step sign-in; there are
//      no self-service recovery codes in Release 1): the person cannot reset their own; an Owner, just signed in, can;
//      the person's session ends at once, they are mailed, the audit line is written, and their two-step method reads
//      none. KNOWN (printed, not counted): since TEAM-RESET-TWO-STEP the local stand-in asks for set-up after a reset,
//      as Cognito does (it shows the same key again, derived from the staff id; Cognito issues a new one).
// Every value is Sample. No model call, US$0, never :4400.
//   zsh studio/tools/isolated.sh pipe9_two_step 4615 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pipe9_two_step.ts 4615 xr_studio_pipe9_two_step
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { generate, verifySync } from "otplib";
import { parse as parseUri } from "@otplib/uri";
import { base32, LOCAL_SAMPLE_PASSWORD, totp as appTotp } from "../api/src/platform/identity/session/sign-in.ts";

const PORT = Number(process.argv[2] ?? 4615), DB = process.argv[3] ?? "xr_studio_pipe9_two_step", BASE = `http://127.0.0.1:${PORT}`;
if (PORT === 4400 || !/^xr_studio_[a-z0-9_]+$/.test(DB) || /^xr_studio_(demo|screens|forms|runtime|evidence|qa)$/.test(DB)) { console.log("refused: an isolated copy only, never the demo or a lane's database"); process.exit(2); }
const PSQL = existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-XAtqc", q], { encoding: "utf8" }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); return !!c; };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other API checks
type Res = { status: number; body: any };
const call = async (method: string, path: string, json?: unknown, token?: string): Promise<Res> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: json === undefined ? undefined : JSON.stringify(json) });
  const text = await r.text();
  return { status: r.status, body: text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null };
};
const now = () => Math.floor(Date.now() / 1000);
/** The code an authenticator app shows for `key` at `epoch` (seconds), by otplib. */
const code = (key: string, epoch = now()) => generate({ secret: key, epoch });
const password = (email: string) => call("POST", "/platform/session/sign-in", { email, password: LOCAL_SAMPLE_PASSWORD });
const answer = (attempt: string, c: string) => call("POST", "/platform/session/sign-in/code", { attempt, code: c });
/** Waits until at least `s` seconds are left in the current 30-second step, so a code made now is still good on arrival. */
const roomInStep = async (s = 8) => { const left = 30 - (now() % 30); if (left < s) await new Promise((r) => setTimeout(r, (left + 1) * 1000)); };   // Flaky-reason: TOTP codes live in 30-second steps: wait out the end of a step so a code is not read in one step and sent in the next (RFC 6238)

async function rfc(): Promise<void> {
  // T3: RFC 6238 Appendix B (SHA-1, seed "12345678901234567890"), 8 digits there; 6 digits are its last 6.
  const seed = Buffer.from("12345678901234567890"), key = base32(seed);
  const vectors: [number, string][] = [[59, "94287082"], [1111111109, "07081804"], [1111111111, "14050471"], [1234567890, "89005924"], [2000000000, "69279037"], [20000000000, "65353130"]];
  const both = await Promise.all(vectors.map(async ([t, want]) => ({ t, want: want.slice(2), lib: await code(key, t), app: appTotp(seed, Math.floor(t / 30)) })));
  ok("T3 pass: RFC 6238's test vectors: otplib and the app's verifier both give each one", both.every((x) => x.lib === x.want && x.app === x.want), both);
  const bad: unknown[] = [];
  for (let i = 0; i < 200; i++) {
    const s = randomBytes(20), k = base32(s), step = Math.floor(Math.random() * 2 ** 31);
    const lib = await code(k, step * 30), app = appTotp(s, step);
    if (lib !== app) bad.push({ k, step, lib, app });
  }
  ok("T3 pass: 200 random 20-byte keys at random steps: otplib's code is the app's, every time", bad.length === 0, bad.slice(0, 3));
  const other = base32(randomBytes(20));
  ok("T3 fail: a code for another key is not the key's code (otplib's own verify refuses it)", !verifySync({ secret: key, token: await code(other, 59), epoch: 59 }).valid || (await code(other, 59)) === (await code(key, 59)));
}

async function main(): Promise<number> {
  await rfc();
  // The person: an active staff member of sample-firm who is no Owner (an Owner resets them in T4); the Owner resets.
  const person = sql(`select s.id || '|' || s.email from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status = 'ACTIVE'
    and not exists (select 1 from platform_role_grant g where g.staff_id = s.id and g.ended_at is null and g.role = 'OWNER') order by s.email limit 1`);
  const owner = sql(`select s.email from platform_staff s join platform_firm f on f.id = s.firm_id join platform_role_grant g on g.staff_id = s.id and g.ended_at is null
    where f.key = 'sample-firm' and g.role = 'OWNER' and s.status = 'ACTIVE' order by s.email limit 1`);
  const [staffId, email] = person.split("|");
  if (!ok("setup: an active non-Owner staff member and an Owner of the Sample firm", !!staffId && !!email && !!owner, { person, owner })) return 1;

  // ---- T1 set-up
  const p1 = await password(email);
  const uri = typeof p1.body?.otpauth === "string" ? (() => { try { return parseUri(p1.body.otpauth); } catch (e) { return { error: String(e) }; } })() : null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the parsed address is read loosely
  const u = uri as any;
  ok("T1 pass: the password door asks a new person to set up, with a key and an otpauth:// address an authenticator reads (SHA1, 6 digits, 30 s, issuer ExpatReady)",
    p1.status < 300 && p1.body?.step === "set-up" && typeof p1.body?.key === "string" && u?.type === "totp" && u?.params?.secret === p1.body.key
      && /^sha1$/i.test(String(u?.params?.algorithm)) && Number(u?.params?.digits) === 6 && Number(u?.params?.period) === 30 && u?.params?.issuer === "ExpatReady" && String(u?.label ?? "") === `ExpatReady:${email}`,
    { status: p1.status, step: p1.body?.step, uri });
  const key = p1.body?.key as string;
  const wrong = await answer(p1.body?.attempt, await code(base32(randomBytes(20))));
  ok("T1 fail: a code for another key is refused (401 CODE_REFUSED), and no token leaves", wrong.status === 401 && wrong.body?.code === "CODE_REFUSED" && !wrong.body?.token, wrong);
  await roomInStep();
  const s1 = await answer(p1.body?.attempt, await code(key));
  const me1 = await call("GET", "/platform/me", undefined, s1.body?.token);
  ok("T1 pass: otplib's code for the shown key finishes set-up: a token, and it reads the person's own identity", s1.status < 300 && typeof s1.body?.token === "string" && me1.status === 200 && JSON.stringify(me1.body).includes(staffId), { s1: s1.status, me: me1.status });

  // ---- T2 the next sign-in: a code only; the next step's code works; replay, old and far-ahead codes do not
  const p2 = await password(email);
  ok("T2 pass: the next sign-in asks for a code only; the key is never shown again", p2.status < 300 && p2.body?.step === "code" && p2.body?.key === undefined && p2.body?.otpauth === undefined, p2.body);
  const used = await code(key);   // T1's code, already accepted in this step
  const replay = await answer(p2.body?.attempt, used);
  const back = await answer(p2.body?.attempt, await code(key, now() - 90));
  const ahead = await answer(p2.body?.attempt, await code(key, now() + 60 + 30));
  ok("T2 fail: the code already used (a replay on a new attempt), one 3 steps back and one 2+ steps ahead are refused (401), no token",
    [replay, back, ahead].every((r) => r.status === 401 && !r.body?.token), [replay.status, back.status, ahead.status]);
  const usedStep = Math.floor((now() + 30) / 30);
  const next = await answer(p2.body?.attempt, await code(key, now() + 30));
  ok("T2 pass: otplib's code for the next 30-second step (the window the door allows) signs in", next.status < 300 && typeof next.body?.token === "string", next);
  const token = next.body?.token as string;

  // ---- T4 recovery: an Owner or Admin resets the person's two-step sign-in
  const self = await call("POST", `/platform/staff/${staffId}/reset-two-step`, {}, token);
  ok("T4 fail: nobody resets their own two-step sign-in (403)", self.status === 403, self);
  const ownerToken = (await call("POST", "/platform/session/local", { firmKey: "sample-firm", email: owner, secondStep: true })).body?.token as string | undefined;
  const audits = () => Number(sql(`select count(*) from audit_event where action = 'platform.staff.two_step_reset' and entity_key = '${staffId}'`));
  const before = audits(), resetAt = sql("select now()");
  const reset = await call("POST", `/platform/staff/${staffId}/reset-two-step`, {}, ownerToken);
  ok("T4 pass: an Owner who just signed in resets the person's two-step sign-in (200, the method now none, the person notified)",
    reset.status === 200 && reset.body?.twoStep?.method === null && reset.body?.notified === true, reset);
  const after = await call("GET", "/platform/me", undefined, token);
  ok("T4 pass: the person's session ends at once (their token is refused)", after.status === 401, after.status);
  ok("T4 pass: one audit line platform.staff.two_step_reset for the person", audits() === before + 1, { before, after: audits() });
  const mails = () => Number(sql(`select count(*) from msg_outbox where subject_kind = 'STAFF' and subject_id = '${staffId}' and class = 'TRANSACTIONAL' and lower(address) = lower('${email}') and created_at >= '${resetAt}'`));
  let mailed = 0; for (let i = 0; i < 20 && !(mailed = mails()); i++) await new Promise((r) => setTimeout(r, 500));   // Flaky-reason: a bounded poll for a condition (the reset notice row is written after the answer), stops as soon as it is there
  ok("T4 pass: the person is mailed (one transactional email to their address in the outbox, sent after the commit)", mailed === 1, mailed);
  const staff = await call("GET", `/platform/staff/${staffId}`, undefined, ownerToken);
  ok("T4 pass: the person's record reads no two-step method until they set it up again", staff.status === 200 && JSON.stringify(staff.body).includes('"twoStep":{"method":null'), { status: staff.status, twoStep: staff.body?.twoStep });
  // The stand-in refuses a step at or before the last it accepted (T2 used the next step): wait for a fresh one first.
  while (Math.floor(now() / 30) <= usedStep) await new Promise((r) => setTimeout(r, 1000));   // Flaky-reason: the next step's code needs the next 30-second step (RFC 6238): waits for the clock, not for a retry
  await roomInStep();
  const p3 = await password(email);
  const oldStillWorks = p3.body?.step === "code" && (await answer(p3.body?.attempt, await code(key))).status < 300;
  console.log(`KNOWN (not counted; row for the Lead): after the reset, the next sign-in asks for ${p3.body?.step ?? "?"}, and the old authenticator ${oldStillWorks ? "STILL signs in on the local stand-in (it derives the same key again; Cognito issues a new one)" : p3.body?.step === "set-up" ? "still finishes that set-up on the local stand-in, which shows the same key again (Cognito issues a new one)" : "no longer signs in"}`);
  return fail;
}

const failed = await main();
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(failed ? 1 : 0);
