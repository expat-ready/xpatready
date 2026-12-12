// SEC-1 (P-999): tools/deploy-smoke.sh's check 8, the walls between firms shown live on staging, run here against a fake of
// our own doors with two firms and a fake `aws`. Both sides: a studio whose walls hold gives a PASS line per wall and
// "N of N walls held"; a studio with a planted breach (firm B reads firm A's lead, or A's lead changes after B's write, or
// B's lead list names A's lead) prints "WARN  walls: BREACH" and never "N of N"; report only, so neither run counts a
// failure (exit 0: a wall check never rolls staging back). Also: no "wall" user is a SKIP naming the field; a malformed one
// and the same firm twice are WARNs; firm A with no case says the case wall was not shown (never a pass); every run
// reuses the one probe lead (a fixed request id); nothing printed holds either password, key, token, code or record id.
// No server, no database, no AWS call, no model call (US$0).
//   tsx studio/tests/check_sec1_walls_smoke.ts
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { base32, totp } from "../api/src/platform/identity/session/sign-in.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const studio = join(import.meta.dirname, "..");
const script = join(studio, "tools", "deploy-smoke.sh");
const SECRET_ID = "xr/staging/SMOKE_STAFF_TOTP";
const work = mkdtempSync(join(tmpdir(), "sec1-"));

type User = { email: string; password: string; key: Buffer; firm: string };
const userOf = (firm: string, email: string): User => ({ email, password: `W-${randomBytes(9).toString("base64url")}!"\\x`, key: randomBytes(20), firm });
const A = userOf("firm-a-0000", "smoke-staff@sample-firm.example.com");
const B = userOf("firm-b-1111", "wall-staff@sample-solo.example.com");

type Mode = { breach?: "read" | "write" | "list" | "closedList" | "conflict" | "reason" | "marker"; sameFirm?: boolean; noCase?: boolean; noKeys?: boolean; forbidden?: boolean };
const KEYS = ["agent/prospect:show", "agent/prospect:create", "agent/prospect:edit", "agent/client:show"];
function fakeStudio(mode: Mode = {}) {
  const users = [A, mode.sameFirm ? { ...B, firm: A.firm } : B];
  const tokens = new Map<string, { user: User; live: boolean }>();
  const attempts = new Map<string, User>();
  const lastStep = new Map<User, number>();
  const leads = new Map<string, { id: string; firm: string; person: { id: string; givenNames: string; familyName: string }; notes: string[]; state: string }>();
  const receipts = new Map<string, string>();   // firm:requestId → lead id
  const caseA = { id: randomUUID(), firm: A.firm };
  const seen = { leadAdds: 0, leadCreates: 0, bWrites: 0, caseWrites: 0 };
  const send = (res: ServerResponse, status: number, body: unknown, type = "application/json") => { res.writeHead(status, { "content-type": type }); res.end(typeof body === "string" ? body : JSON.stringify(body)); };
  const notFound = (res: ServerResponse) => send(res, 404, { status: 404, title: "Not found", detail: "Not found.", code: "NOT_FOUND" });
  // As the real app: routes that declare permission keys (PF-4's guard) read only Authorization: Bearer; the runtime case
  // reads (case-firm-door.ts) read only x-staff-session beside x-actor. A sign-out ends every session of that person.
  const who = (req: IncomingMessage, door: "bearer" | "staff") => {
    const t = door === "bearer" ? /^Bearer (.+)$/.exec(String(req.headers.authorization ?? ""))?.[1] ?? "" : String(req.headers["x-staff-session"] ?? "");
    const s = tokens.get(t); return s?.live ? { token: t, user: s.user } : null;
  };
  const server = createServer((req, res) => {
    let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", () => {
      const url = new URL(req.url ?? "/", "http://x"), path = url.pathname, m = req.method;
      if (m === "GET" && path === "/api/health/ready") return send(res, 200, { status: "ready", environment: "test" });
      if (m === "POST" && path === "/api/platform/session/local") return send(res, 404, { status: 404 });
      if (m === "GET" && (path === "/" || path.startsWith("/front-office/"))) return send(res, 200, '<!doctype html><div id="root"></div>', "text/html");
      if (m === "POST" && path === "/api/platform/session/sign-in") {
        const b = JSON.parse(raw) as { email?: string; password?: string };
        const u = users.find((x) => x.email === b.email && x.password === b.password);
        if (!u) return send(res, 401, { status: 401, detail: "Refused.", code: "SIGN_IN_REFUSED" });
        const attempt = randomBytes(24).toString("base64url"); attempts.set(attempt, u);
        return send(res, 200, { step: "code", attempt });
      }
      if (m === "POST" && path === "/api/platform/session/sign-in/code") {
        const b = JSON.parse(raw) as { attempt?: string; code?: string };
        const u = b.attempt ? attempts.get(b.attempt) : undefined;
        if (!u) return send(res, 401, { status: 401, code: "SIGN_IN_REFUSED" });
        const at = Math.floor(Date.now() / 30_000);
        const hit = [at - 1, at, at + 1].find((t) => t > (lastStep.get(u) ?? -1) && totp(u.key, t) === b.code);
        if (hit === undefined) return send(res, 401, { status: 401, detail: "That code did not work.", code: "CODE_REFUSED" });
        lastStep.set(u, hit); attempts.delete(b.attempt!);
        const token = `eyJ.${randomBytes(18).toString("base64url")}.sig`; tokens.set(token, { user: u, live: true });
        return send(res, 200, { token, tokenType: "Bearer", expiresIn: 3600 });
      }
      const staffDoor = m === "GET" && /^\/api\/runtime\/cases(\/[^/]+(\/questionnaire)?)?$/.test(path);
      const me = who(req, staffDoor ? "staff" : "bearer");
      if (!me) return send(res, 401, { status: 401, code: "NOT_SIGNED_IN" });
      if (staffDoor && !req.headers["x-actor"]) return send(res, 403, { status: 403, code: "SIMULATED_PERSON_REFUSED" });
      if (!staffDoor && mode.forbidden && me.user !== A && !path.startsWith("/api/platform/")) return send(res, 403, { status: 403, detail: "Your roles do not include the permission this needs.", code: "MISSING_PERMISSION" });
      if (m === "GET" && path === "/api/platform/me") return send(res, 200, { staffId: `staff-${me.user.email}`, firmId: me.user.firm, email: me.user.email, keys: mode.noKeys && me.user !== A ? KEYS.slice(0, 1) : KEYS });
      if (m === "POST" && path === "/api/platform/session/sign-out") { for (const t of tokens.values()) if (t.user.email === me.user.email) t.live = false; return send(res, 200, { signedOut: true }); }
      if (m === "GET" && path === "/api/runtime/cases") return send(res, 200, { cases: me.user.firm === caseA.firm && !mode.noCase ? [{ id: caseA.id, case_number: "S-1" }] : [], next: null });
      const caseM = /^\/api\/runtime\/cases\/([^/]+)(\/questionnaire|\/notes)?$/.exec(path);
      if (caseM) { if (me.user !== A && m === "POST") seen.caseWrites++; if (caseM[1] === caseA.id && me.user.firm === caseA.firm) return send(res, 200, { case: { client: "Sample Client A" } }); return notFound(res); }
      if (m === "POST" && path === "/api/front-office/leads") {
        seen.leadAdds++;
        const b = JSON.parse(raw) as { requestId: string; givenNames: string; familyName: string };
        const k = `${me.user.firm}:${b.requestId}`;
        let id = receipts.get(k);
        if (!id) { id = randomUUID(); receipts.set(k, id); seen.leadCreates++; leads.set(id, { id, firm: me.user.firm, person: { id: randomUUID(), givenNames: b.givenNames, familyName: b.familyName }, notes: [], state: "OPEN" }); }
        return send(res, id && seen.leadCreates === seen.leadAdds ? 201 : 200, leads.get(id));
      }
      if (m === "GET" && path === "/api/front-office/leads") {
        const closed = url.searchParams.get("view") === "closed";
        const mine = [...leads.values()].filter((l) => l.firm === me.user.firm || (mode.breach === "list" && !closed) || (mode.breach === "closedList" && closed));
        return send(res, 200, { leads: mine });
      }
      const leadM = /^\/api\/front-office\/leads\/([^/]+)(?:\/(timeline|take|close|notes))?$/.exec(path);
      if (leadM) {
        const l = leads.get(leadM[1]);
        const theirs = l && l.firm === me.user.firm;
        if (m === "POST" && me.user !== A) seen.bWrites++;
        if (!l) return notFound(res);
        if (!theirs && mode.breach === "write" && leadM[2] === "notes") { l.notes.push(JSON.parse(raw).text); return notFound(res); }   // lands, answers 404 (break F1)
        if (!theirs && mode.breach === "conflict" && leadM[2] === "take") return send(res, 409, { status: 409, detail: "Someone already has this lead.", code: "ALREADY_TAKEN" });
        if (!theirs && mode.breach === "reason" && leadM[2] === "close") return send(res, 422, { status: 422, detail: "Choose a reason.", code: "UNPROCESSABLE" });
        if (!theirs && mode.breach === "marker" && m === "GET" && !leadM[2]) return send(res, 404, { status: 404, detail: `No lead ${l.id} for wallprobe@sample-firm.example.com.`, code: "NOT_FOUND" });   // break F3
        if (!theirs && !(mode.breach === "read" && m === "GET" && !leadM[2])) return notFound(res);
        // as the real app: the lead read has no notes; notes show on the timeline (break F1)
        if (leadM[2] === "timeline") return send(res, 200, { events: l.notes.map((n) => ({ kind: "note", text: n })) });
        return send(res, 200, { id: l.id, person: l.person, state: l.state });
      }
      const engM = /^\/api\/front-office\/people\/([^/]+)\/engagement$/.exec(path);
      if (engM) { const l = [...leads.values()].find((x) => x.person.id === engM[1]); return l && l.firm === me.user.firm ? send(res, 200, { lastSeen: null, activity: [] }) : notFound(res); }
      send(res, 404, { status: 404 });
    });
  });
  return { server, seen, tokens, leads, caseA };
}

const fakeBin = join(work, "bin"); mkdirSync(fakeBin);
const secretFile = join(work, "secret.json");
writeFileSync(join(fakeBin, "aws"), `#!/usr/bin/env bash
[ "$*" = "secretsmanager get-secret-value --region ca-central-1 --secret-id ${SECRET_ID} --query SecretString --output text" ] || { echo "fake aws: unexpected call: $*" >&2; exit 99; }
cat "$FAKE_SECRET"
`);
chmodSync(join(fakeBin, "aws"), 0o755);

type Fake = ReturnType<typeof fakeStudio>;
async function smoke(name: string, secret: string, mode: Mode = {}, keep?: Fake) {
  const fake = keep ?? fakeStudio(mode);
  await new Promise<void>((r) => fake.server.listen(0, "127.0.0.1", r));
  const port = (fake.server.address() as { port: number }).port;
  writeFileSync(secretFile, secret);
  const env: NodeJS.ProcessEnv = { PATH: `${fakeBin}:${process.env.PATH}`, HOME: work, SMOKE_EXPECT_ENVIRONMENT: "test", FAKE_SECRET: secretFile, SMOKE_PASSKEY: "off" }; // check 9 (R1.5-PROOF) has its own test
  const out = await new Promise<{ status: number | null; text: string }>((resolve) => {
    const p = spawn("bash", [script, `http://127.0.0.1:${port}`], { env });
    let text = ""; p.stdout.on("data", (c) => (text += c)); p.stderr.on("data", (c) => (text += c));
    const timer = setTimeout(() => p.kill("SIGKILL"), 120_000);
    p.on("close", (status) => { clearTimeout(timer); resolve({ status, text }); });
  });
  await new Promise<void>((r) => fake.server.close(() => r()));
  const lines = out.text.split("\n"), walls = lines.filter((l) => / {2}walls: /.test(l)), six = lines.filter((l) => / {2}signed-in: /.test(l));
  console.log(`--- ${name} (exit ${out.status})\n${walls.map((l) => `    ${l}`).join("\n")}`);
  return { ...out, lines, walls, six, fake };
}
const userJson = (u: User, key = base32(u.key)) => ({ email: u.email, password: u.password, totpKey: key });
const secretOf = (wall?: unknown) => JSON.stringify({ ...userJson(A), ...(wall === undefined ? {} : { wall }) });
const COUNT = 11;   // lead page, timeline, activity, take, close, note, open list, closed list, case page, questionnaire, A unchanged
function leaks(text: string, fake: Fake) {
  const at = Math.floor(Date.now() / 30_000);
  const needles = [A.password, B.password, base32(A.key), base32(B.key), A.key.toString("hex"), B.key.toString("hex"), ...fake.tokens.keys(), fake.caseA.id,
    ...[...fake.leads.values()].flatMap((l) => [l.id, l.person.id]), ...[-4, -3, -2, -1, 0, 1].flatMap((d) => [totp(A.key, at + d), totp(B.key, at + d)])];
  return needles.filter((n) => text.includes(n));
}

// The fake is plain HTTP, so check 1 fails in every run here: "exit as before" means the exit of a run with no wall user.
const base = await smoke("baseline: no wall user", secretOf());
const noWallFail = (r: { lines: string[]; status: number | null }) => !r.lines.some((l) => l.startsWith("FAIL  walls")) && r.status === base.status;
// 1. The walls hold: every wall a PASS, the count, exit as before; and the second run reuses the one probe lead
{
  const fake = fakeStudio();
  const r = await smoke("walls hold", secretOf(userJson(B)), {}, fake);
  const held = /walls: (\d+) of (\d+) walls held/.exec(r.walls.at(-1) ?? "");
  ok("SEC-1 walls hold: two firms signed in through our own page, each wall a PASS (lead page, timeline, activity, take, close, note, open and closed lists, case page, questionnaire, A unchanged), \"11 of 11 walls held\" (the 2 address lines INFO, not counted), no WARN",
    r.walls.some((l) => /PASS {2}walls: two firms signed in/.test(l)) && !!held && held[1] === held[2] && held[1] === String(COUNT) && !r.walls.some((l) => l.startsWith("WARN")) && r.walls.filter((l) => /PASS {2}walls: firm B/.test(l)).length === COUNT - 1 && r.walls.filter((l) => /^INFO {2}walls: firm B types/.test(l)).length === 2, r.walls);
  ok("SEC-1 walls hold: check 6 still PASSES both lines, no walls FAIL, the run exits as with no wall user", r.six.length === 2 && r.six.every((l) => l.startsWith("PASS")) && noWallFail(r), r.six);
  ok("SEC-1 walls hold: firm B's 3 lead writes (take, close, note) reached the doors and were refused, nothing written to A's case (break F2), firm A's lead has no note", fake.seen.bWrites === 3 && fake.seen.caseWrites === 0 && [...fake.leads.values()].every((l) => l.notes.length === 0), fake.seen);
  ok("SEC-1 walls hold: nothing printed holds a password, a key, a token, a code or a record id", leaks(r.text, fake).length === 0, leaks(r.text, fake));
  await new Promise((w) => setTimeout(w, (30 - (Date.now() / 1000) % 30 + 1) * 1000));   // Cognito takes a code once: the next 30-second step
  const r2 = await smoke("walls hold, second run (same studio)", secretOf(userJson(B)), {}, fake);
  ok("SEC-1 probe lead reused: the second run re-reads the one probe lead (2 adds, 1 lead made) and holds 11 of 11 again", fake.seen.leadAdds === 2 && fake.seen.leadCreates === 1 && fake.leads.size === 1 && r2.walls.some((l) => /11 of 11 walls held/.test(l)), fake.seen);
}

// 2. Planted breaches: each prints BREACH, never "N of N", still report only (exit 0)
for (const breach of ["read", "write", "list", "closedList", "conflict", "reason", "marker"] as const) {
  const r = await smoke(`planted breach: ${breach}`, secretOf(userJson(B)), { breach });
  const held = /walls: (\d+) of (\d+) walls held/.exec(r.walls.at(-1) ?? "");
  ok(`SEC-1 planted breach (${breach}): a "WARN  walls: BREACH" line, the count below the total, no walls FAIL and the exit as before (report only: never rolls staging back)`,
    r.walls.some((l) => /^WARN {2}walls: BREACH/.test(l)) && !!held && Number(held[1]) < Number(held[2]) && noWallFail(r), r.walls);
  ok(`SEC-1 planted breach (${breach}): nothing printed holds a password, a key, a token, a code or a record id`, leaks(r.text, r.fake).length === 0, leaks(r.text, r.fake));
}

// 3. Not shown is said, never passed
{
  const n = base;
  ok("SEC-1 no wall user: a SKIP naming the secret's \"wall\" field and the runbook, check 6 PASSES",
    n.walls.length === 1 && n.walls[0].startsWith("SKIP") && n.walls[0].includes(`${SECRET_ID} holds no second firm's staff user (its "wall" field`) && n.six.length === 2 && n.six.every((l) => l.startsWith("PASS")), n.walls);
  for (const [name, wall] of [["not an object", "x"], ["no totpKey", { email: B.email, password: B.password }], ["a bad key", userJson(B, "not base32 1!")]] as const) {
    const m = await smoke(`malformed wall user: ${name}`, secretOf(wall));
    ok(`SEC-1 malformed wall user (${name}): one WARN, check 6 still PASSES, exit as before, nothing of B's printed`, m.walls.length === 1 && m.walls[0].startsWith("WARN") && m.six.every((l) => l.startsWith("PASS")) && noWallFail(m) && !m.text.includes(B.password), m.walls);
  }
  const w = await smoke("wrong wall key", secretOf(userJson(B, base32(randomBytes(20)))));
  ok("SEC-1 wrong wall key: a WARN that the wall user's code was refused, no PASS of a wall, exit as before", w.walls.some((l) => /^WARN {2}walls: the wall user's authenticator code was refused \(401: That code did not work\.\)/.test(l)) && !w.walls.some((l) => /walls held/.test(l)) && noWallFail(w), w.walls);
  const s = await smoke("same firm", secretOf(userJson(B)), { sameFirm: true });
  ok("SEC-1 same firm: a WARN that no wall can be shown, no wall PASS, firm B signed out", s.walls.some((l) => /^WARN {2}walls: the smoke user and the wall user are staff of the same firm/.test(l)) && !s.walls.some((l) => /^PASS {2}walls: firm B/.test(l)) && [...s.fake.tokens.values()].every((t) => !t.live), s.walls);
  const c = await smoke("no case at firm A", secretOf(userJson(B)), { noCase: true });
  ok("SEC-1 no case: a WARN that the case wall was not shown live; the lead walls still PASS (9 of 9)", c.walls.some((l) => /^WARN {2}walls: firm A has no case on staging/.test(l)) && c.walls.some((l) => /9 of 9 walls held/.test(l)), c.walls);
}

// 3b. A refusal that is not the wall is never a held wall (review round 1, Important 1); the smoke user as the wall user (break F4)
{
  const k = await smoke("wall user without the keys", secretOf(userJson(B)), { noKeys: true });
  ok("SEC-1 wall user without the keys: a WARN naming the missing keys, no wall counted, firm B signed out",
    k.walls.some((l) => /^WARN {2}walls: the wall user lacks the permission key\(s\) agent\/prospect:create agent\/prospect:edit agent\/client:show/.test(l)) && !k.walls.some((l) => /walls held|^PASS {2}walls: firm B/.test(l)) && [...k.fake.tokens.values()].filter((t) => t.user.email === B.email).every((t) => !t.live), k.walls);
  const f = await smoke("every probe answers 403", secretOf(userJson(B)), { forbidden: true });
  ok("SEC-1 403 is not a wall: each 403 probe says \"not shown\" with its code, no lead wall PASSES, the count is below the total",
    f.walls.filter((l) => /^WARN {2}walls: firm B .*not shown: answered 403 MISSING_PERMISSION/.test(l)).length === 6 && !f.walls.some((l) => /^PASS {2}walls: firm B (reads firm A.s lead|takes|closes|adds)/.test(l)) && f.walls.some((l) => new RegExp(`walls: \\d+ of ${COUNT} walls held`).test(l) && !l.includes(`${COUNT} of ${COUNT}`)), f.walls);
  const same = await smoke("the wall user is the smoke user", secretOf({ ...userJson(A), email: A.email.toUpperCase() }));
  ok("SEC-1 the smoke user as the wall user: one WARN before any sign-in, check 6 still PASSES both lines (its sign-out not broken), exit as before",
    same.walls.length === 1 && /^WARN {2}walls: the "wall" user is the smoke user/.test(same.walls[0]) && same.six.length === 2 && same.six.every((l) => l.startsWith("PASS")) && noWallFail(same), [...same.walls, ...same.six]);
  const empty = await smoke("an empty wall key", secretOf(userJson(B, "")));
  ok("SEC-1 an empty wall totpKey: the malformed WARN, not \"holds no second firm's staff user\" (break F10)", empty.walls.length === 1 && /^WARN {2}walls: the "wall" field .* is not an object/.test(empty.walls[0]), empty.walls);
}

// 4. The runbook names the field the script reads
{
  const runbook = readFileSync(join(studio, "deploy", "RUNBOOK-deploy.md"), "utf8");
  ok("SEC-1 runbook: RUNBOOK-deploy.md §2 says how to add the wall user to the same secret (its \"wall\" field)", /"wall":\s*\{"email"/.test(runbook) && runbook.includes("SEC-1"));
}

rmSync(work, { recursive: true, force: true });
process.exit(summary() ? 1 : 0);
