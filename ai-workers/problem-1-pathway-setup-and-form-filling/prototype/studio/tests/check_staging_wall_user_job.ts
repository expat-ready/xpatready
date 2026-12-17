// STAGING-PRODUCTION-READY (R1.1; founder D1 and D3, 17 Dec; P-1051; the tech lead, Lead 8 on #7522: promote-only):
// tools/staging-wall-user.sh WALL_KIND=people, run here against a fake of our own sign-in doors and a fake `aws` (the
// secret only). The founder's hand walk stages Film 1's people as people.<suffix>; the job signs each in afresh, checks
// GET me and moves it to the field the walks read. It replaces this file's earlier wall and leaver cases (STAGING-SEED
// part 2, #6466; R15-C4, #6509). Both sides:
//   * the settings: any kind but people, WALL_FIRM, WALL_EMAIL, a bad WALL_DRY_RUN: exit 2, no call; an example.com base:
//     exit 1, nothing written; the job's names equal samples/firms.json's (user-R, user-O, user-S);
//   * the job holds no task, no admin password, no attach, no terms accept (agents never type a password: P-1051);
//   * dry run (the default): each staged person signed in and checked; nothing written;
//   * a real run: the top level, "leaver" and "wall" hold the staged people; "people" is gone; the people replaced left
//     the secret with a WARN (STAGING-DISABLE-GRANT); a rerun only checks (no write);
//   * nothing staged: a WARN, exit 1 for the Owner (it comes first), nothing written;
//   * staged people that must not be promoted: another address than the alias, another name, the Case officer on another
//     firm, the second firm on the Owner's firm, an Owner without agent/staff:manage, pending terms, a wrong password:
//     each exit 1, its field unchanged, it stays staged;
//   * the break pass: extra keys on a staged entry, an entry changed after its check, an address with a second line, a
//     GET me without a firm id, keys as a string, the end line after a partial run;
//   * nothing printed holds a password, a key, a token or an address.
// No server, no database, no AWS call, no model call (US$0).
// Mutation: skip the check of a staged person (check ".people.$SFX" → true) → 20 of 36 fail (the 4 cases among them).
//   tsx --tsconfig api/tsconfig.json studio/tests/check_staging_wall_user_job.ts
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { base32, totp } from "../api/src/platform/identity/session/sign-in.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const studio = join(import.meta.dirname, "..");
const script = join(studio, "tools/staging-wall-user.sh");
const work = mkdtempSync(join(tmpdir(), "people-job-"));
const BASE = "someone@firm.test";   // .test is reserved: never a real address
const alias = (s: string) => BASE.replace("@", `+${s}@`);
type Film = { suffix: string; field: "" | "leaver" | "wall"; user: string; name: string };
const FILM: Film[] = [
  { suffix: "owner", field: "", user: "user-R", name: "Elena Marchetti" },
  { suffix: "caseofficer", field: "leaver", user: "user-O", name: "Jordan Reyes" },
  { suffix: "firm2", field: "wall", user: "user-S", name: "Hannah Lindqvist" },
];

type Cred = { email: string; password: string; totpKey: string };
const cred = (email: string): Cred => ({ email, password: `P-${randomBytes(9).toString("base64url")}!`, totpKey: base32(randomBytes(20)) });
const SMOKE = cred(BASE), OLD_LEAVER = cred("old.leaver@firm.test"), OLD_WALL = cred("old.wall@firm.test");
const NEW = Object.fromEntries(FILM.map((f) => [f.suffix, cred(alias(f.suffix))])) as Record<string, Cred>;
const FIRM = { one: randomUUID(), two: randomUUID(), demo: randomUUID() };
const START = { ...SMOKE, leaver: OLD_LEAVER, wall: OLD_WALL };
const STAGED = { ...START, people: NEW };

type Person = { firmId: string; staffId: string; name: string; manager: boolean; password: string; key: Buffer; lastStep: number; terms: number; me?: Record<string, unknown> };
type State = { people: Map<string, Person>; tokens: string[] };
function base32ToHex(s: string) { const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = "", out = ""; for (const c of s.replace(/=+$/, "")) bits += A.indexOf(c).toString(2).padStart(5, "0"); for (let i = 0; i + 8 <= bits.length; i += 8) out += parseInt(bits.slice(i, i + 8), 2).toString(16).padStart(2, "0"); return out; }
const newState = (change: Partial<Record<string, Partial<Person>>> = {}): State => {
  const people = new Map<string, Person>();
  const add = (c: Cred, p: Omit<Person, "password" | "key" | "lastStep" | "staffId">) => people.set(c.email.toLowerCase(), { ...p, staffId: randomUUID(), password: c.password, key: Buffer.from(base32ToHex(c.totpKey), "hex"), lastStep: -1, ...change[c.email] });
  add(SMOKE, { firmId: FIRM.one, name: "Smoke staff", manager: true, terms: 0 });
  add(OLD_LEAVER, { firmId: FIRM.one, name: "Sample Leaver", manager: false, terms: 0 });
  add(OLD_WALL, { firmId: FIRM.demo, name: "Sample Wall Owner", manager: true, terms: 0 });
  add(NEW.owner, { firmId: FIRM.one, name: "Elena Marchetti", manager: true, terms: 0 });
  add(NEW.caseofficer, { firmId: FIRM.one, name: "Jordan Reyes", manager: false, terms: 0 });
  add(NEW.firm2, { firmId: FIRM.two, name: "Hannah Lindqvist", manager: true, terms: 0 });
  return { people, tokens: [] };
};

function fakeDoors(st: State, onMe?: (email: string) => void) {
  const attempts = new Map<string, string>(), live = new Map<string, string>();
  const send = (res: import("node:http").ServerResponse, status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  const server = createServer((req, res) => {
    let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", () => {
      const path = new URL(req.url ?? "/", "http://x").pathname, m = req.method;
      if (m === "POST" && path === "/api/platform/session/sign-in") {
        const b = JSON.parse(raw) as { email?: string; password?: string };
        const p = st.people.get((b.email ?? "").toLowerCase());
        if (!p || b.password !== p.password) return send(res, 401, { status: 401, code: "SIGN_IN_REFUSED" });
        const attempt = randomBytes(24).toString("base64url"); attempts.set(attempt, b.email!.toLowerCase());
        return send(res, 200, { step: "code", attempt });
      }
      if (m === "POST" && path === "/api/platform/session/sign-in/code") {
        const b = JSON.parse(raw) as { attempt?: string; code?: string };
        const email = attempts.get(b.attempt ?? ""), p = email ? st.people.get(email) : undefined;
        if (!email || !p) return send(res, 401, { status: 401, code: "SIGN_IN_REFUSED" });
        const at = Math.floor(Date.now() / 30_000);
        // the job's clock is the fake `date` (30 s later at each read: no real waiting); a code is still taken once
        const hit = Array.from({ length: 2000 }, (_, i) => Math.max(p.lastStep + 1, at - 1) + i).find((t) => totp(p.key, t) === b.code);
        if (hit === undefined) return send(res, 401, { status: 401, code: "CODE_REFUSED" });
        p.lastStep = hit; attempts.delete(b.attempt!);
        const token = `eyJ.${randomBytes(18).toString("base64url")}.sig`; live.set(token, email); st.tokens.push(token);
        return send(res, 200, { token, tokenType: "Bearer", expiresIn: 3600 });
      }
      const t = /^Bearer (.+)$/.exec(String(req.headers.authorization ?? ""))?.[1] ?? "", who = live.get(t), p = who ? st.people.get(who) : undefined;
      if (!who || !p) return send(res, 401, { status: 401, code: "NOT_SIGNED_IN" });
      if (m === "POST" && path === "/api/platform/session/sign-out") { live.delete(t); return send(res, 200, { signedOut: true }); }
      if (m === "GET" && path === "/api/platform/me/terms") return send(res, 200, { pending: Array.from({ length: p.terms }, () => ({ id: randomUUID(), kind: "terms", version: "1" })) });
      if (m === "GET" && path === "/api/platform/me") { onMe?.(who); return send(res, 200, { email: who, displayName: p.name, firmId: p.firmId, firmKey: "k", staffId: p.staffId, actorId: p.staffId, roles: [], keys: p.manager ? ["agent/staff:manage", "case:read"] : ["case:read"], ...p.me }); }
      return send(res, 404, { status: 404 });
    });
  });
  return new Promise<{ port: number; close: () => void }>((r) => server.listen(0, "127.0.0.1", () => r({ port: (server.address() as { port: number }).port, close: () => server.close() })));
}

// The fake aws: the secret only; every call logged; any other call is an error
const fakeBin = join(work, "bin"); mkdirSync(fakeBin);
writeFileSync(join(fakeBin, "aws"), `#!/usr/bin/env bash
echo "$*" >> "$FAKE_DIR/calls.log"
case "$1 $2" in
  "secretsmanager get-secret-value") case "$*" in
      *AWSPREVIOUS*) [ -f "$FAKE_DIR/prev.json" ] && jq -n --rawfile s "$FAKE_DIR/prev.json" --arg v "$(cat "$FAKE_DIR/prev.ver")" '{VersionId: $v, SecretString: $s}';;
      *"--query VersionId"*) cat "$FAKE_DIR/ver" 2>/dev/null || echo v0;;
      *) jq -n --rawfile s "$FAKE_DIR/secret.json" --arg v "$(cat "$FAKE_DIR/ver" 2>/dev/null || echo v0)" '{VersionId: $v, SecretString: $s}';;
    esac;;
  "secretsmanager put-secret-value") [ -f "$FAKE_DIR/put-fails" ] && { echo "An error occurred (AccessDeniedException) when calling the PutSecretValue operation" >&2; exit 254; }
    n=$(( $(cat "$FAKE_DIR/n" 2>/dev/null || echo 0) + 1 )); echo $n > "$FAKE_DIR/n"
    cp "$FAKE_DIR/secret.json" "$FAKE_DIR/prev.json"; cp "$FAKE_DIR/ver" "$FAKE_DIR/prev.ver" 2>/dev/null || echo v0 > "$FAKE_DIR/prev.ver"
    for a in "$@"; do case "$a" in file://*) cp "\${a#file://}" "$FAKE_DIR/secret.json";; esac; done; echo "v$n" > "$FAKE_DIR/ver"
    case "$*" in *"--query VersionId"*) echo "v$n";; esac;;
  *) echo "fake aws: unexpected call: $*" >&2; exit 99;;
esac
`); chmodSync(join(fakeBin, "aws"), 0o755);
// the fake date: "date +%s" answers a clock 30 s later at each call (the job's code_file waits for a later 30-second step)
writeFileSync(join(fakeBin, "date"), `#!/usr/bin/env bash
if [ "$*" = "+%s" ]; then c=$(cat "$FAKE_DIR/clock" 2>/dev/null || /bin/date +%s); c=$(( (c / 30 + 1) * 30 + 1 )); echo $c > "$FAKE_DIR/clock"; echo $c; else exec /bin/date "$@"; fi
`); chmodSync(join(fakeBin, "date"), 0o755);

type Run = { code: number | null; out: string; calls: string; dir: string; st: State };
async function run(name: string, o: { dry?: "0" | "1" | null; secret?: object; st?: State; env?: Record<string, string>; putFails?: boolean; from?: Run; onMe?: (email: string, dir: string) => void }): Promise<Run> {
  const dir = join(work, name); mkdirSync(dir);
  writeFileSync(join(dir, "secret.json"), o.from ? readFileSync(join(o.from.dir, "secret.json"), "utf8") : JSON.stringify(o.secret ?? STAGED));
  if (o.from && existsSync(join(o.from.dir, "clock"))) writeFileSync(join(dir, "clock"), readFileSync(join(o.from.dir, "clock")));   // a later dispatch: the clock goes on
  if (o.putFails) writeFileSync(join(dir, "put-fails"), "");
  const st = o.st ?? o.from?.st ?? newState();
  const doors = await fakeDoors(st, o.onMe && ((e) => o.onMe!(e, dir)));
  const env: NodeJS.ProcessEnv = { PATH: `${fakeBin}:${process.env.PATH}`, HOME: work, FAKE_DIR: dir, STAGING_URL: `http://127.0.0.1:${doors.port}`, ...o.env };
  if (o.dry !== null && !o.env?.WALL_DRY_RUN) env.WALL_DRY_RUN = o.dry ?? "1";
  const r = await new Promise<{ code: number | null; out: string }>((resolve) => {
    const p = spawn("bash", [script], { env }); let out = "";
    p.stdout.on("data", (c) => (out += c)); p.stderr.on("data", (c) => (out += c));
    p.on("close", (code) => resolve({ code, out }));
  });
  doors.close();
  const read = (f: string) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), "utf8") : "");
  return { ...r, calls: read("calls.log"), dir, st };
}
type Secret = Cred & { leaver?: Cred; wall?: Cred; people?: Record<string, Cred> };
const secretOf = (r: Run) => JSON.parse(readFileSync(join(r.dir, "secret.json"), "utf8")) as Secret;
const writes = (r: Run) => /put-secret-value/.test(r.calls);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const clean = (r: Run) => [SMOKE, OLD_LEAVER, OLD_WALL, ...Object.values(NEW)].every((c) => !r.out.includes(c.password) && !r.out.includes(c.totpKey)) && r.st.tokens.every((t) => !r.out.includes(t)) && !/[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/.test(r.out);

// 0. the settings and what the job never does
{
  const sh = readFileSync(script, "utf8");
  const firms = JSON.parse(readFileSync(join(studio, "samples/firms.json"), "utf8")) as { firms: { users: { id: string; name: string }[] }[] };
  const nameOf = (id: string) => firms.firms.flatMap((f) => f.users).find((u) => u.id === id)?.name;
  const list = /^PEOPLE="([^"]+)"/m.exec(sh)?.[1] ?? "";
  ok("0 the job's people, fields and names equal Film 1's (samples/firms.json user-R, user-O, user-S)", FILM.every((f) => nameOf(f.user) === f.name) && list === FILM.map((f) => `${f.suffix}|${f.field || "-"}|${f.name.replace(/ /g, "_")}`).join(" "), list);
  const code = sh.split("\n").filter((l) => !l.startsWith("#")).join("\n");
  ok("0 the job holds no task, no admin password, no attach, no terms accept (P-1051: agents never type a password)", !/run-task|admin-set-user-password|attach-in-task|retire-in-task|me\/terms\/accept|openssl rand/.test(code));
  for (const [name, env] of [["kind wall", { WALL_KIND: "wall" }], ["kind leaver", { WALL_KIND: "leaver" }], ["WALL_FIRM", { WALL_FIRM: "sample-firm" }], ["WALL_EMAIL", { WALL_EMAIL: BASE }], ["WALL_DRY_RUN yes", { WALL_DRY_RUN: "yes" }]] as const) {
    const r = await run(`usage-${name.replace(/\W/g, "")}`, { env: env as Record<string, string> });
    ok(`0 ${name}: exit 2 before any call`, r.code === 2 && r.calls === "", r.out);
  }
  const ex = await run("example-base", { secret: { ...STAGED, email: "smoke-staff@sample-firm.example.com" } });
  ok("0 an example.com base address: exit 1, nothing written", ex.code === 1 && /example\.com address: D1/.test(ex.out) && !writes(ex), ex.out);
}

// 1. the dry run (the default)
{
  const r = await run("dry", { dry: null });
  ok("1 dry run: exit 0, a check and a DRY RUN line per person, nothing written", r.code === 0 && FILM.every((f) => new RegExp(`PASS {2}${f.suffix}: DRY RUN`).test(r.out)) && !writes(r) && same(secretOf(r), STAGED), r.out);
  ok("1 dry run: prints no secret and no address", clean(r), r.out);
}

// 2. the real run, and a rerun
{
  const r = await run("real", { dry: "0" });
  const s = secretOf(r);
  ok("2 real run: exit 0", r.code === 0, r.out);
  ok("2 the top level is the staged Owner (Elena Marchetti on +owner), with its own password and key", s.email === NEW.owner.email && s.password === NEW.owner.password && s.totpKey === NEW.owner.totpKey, { email: s.email === NEW.owner.email });
  ok("2 \"leaver\" is the staged Case officer, \"wall\" the staged second firm's Owner", same(s.leaver, NEW.caseofficer) && same(s.wall, NEW.firm2));
  ok("2 nothing is left under people; the old smoke user, leaver and wall left the secret", s.people === undefined && !JSON.stringify(s).includes(SMOKE.password) && !JSON.stringify(s).includes(OLD_LEAVER.password) && !JSON.stringify(s).includes(OLD_WALL.password), Object.keys(s));
  ok("2 a WARN per person replaced names STAGING-DISABLE-GRANT", (r.out.match(/WARN {2}\w+: the person it replaced .*STAGING-DISABLE-GRANT/g) ?? []).length === 3, r.out);
  ok("2 prints no secret and no address", clean(r), r.out);
  const again = await run("rerun", { dry: "0", from: r });
  ok("2 a rerun: exit 0, each already in place, no secret write", again.code === 0 && !writes(again) && same(secretOf(again), s) && (again.out.match(/is already the secret's/g) ?? []).length === 3, again.out);
  const d = await run("rerun-dry", { from: again });   // a later dispatch: after the rerun
  ok("2 a dry rerun: exit 0, nothing written", d.code === 0 && !writes(d), d.out);
}

// 3. nothing staged yet, and a staged Owner only
{
  const r = await run("none", { dry: "0", secret: START });
  ok("3 nothing staged: exit 1 at the Owner, a WARN, nothing written", r.code === 1 && /WARN {2}owner: Elena Marchetti is not staged yet/.test(r.out) && !writes(r), r.out);
  const o = await run("owner-only", { dry: "0", secret: { ...START, people: { owner: NEW.owner } } });
  const s = secretOf(o);
  ok("3 only the Owner staged: exit 0, the top level promoted, \"leaver\" and \"wall\" unchanged, a WARN each", o.code === 0 && s.email === NEW.owner.email && same(s.leaver, OLD_LEAVER) && same(s.wall, OLD_WALL) && /WARN {2}caseofficer: Jordan Reyes is not staged yet/.test(o.out) && /WARN {2}firm2: /.test(o.out), o.out);
  const w = await run("put-refused", { dry: "0", putFails: true });
  ok("3 PutSecretValue refused: exit 1, the secret unchanged", w.code === 1 && same(secretOf(w), STAGED), w.out);
}

// 4. staged people that must not be promoted: exit 1, the field unchanged, still staged
{
  const cases: [string, string, object | null, Partial<Record<string, Partial<Person>>>, string, RegExp][] = [
    ["another address", "caseofficer", { people: { ...NEW, caseofficer: { ...NEW.caseofficer, email: "someone+other@firm.test" } } }, {}, "leaver", /not on the \+caseofficer alias/],
    ["another name", "caseofficer", null, { [NEW.caseofficer.email]: { name: "Sample Leaver" } }, "leaver", /another person than Jordan Reyes/],
    ["the Case officer on another firm", "caseofficer", null, { [NEW.caseofficer.email]: { firmId: FIRM.two } }, "leaver", /not on the Owner's firm/],
    ["the second firm on the Owner's firm", "firm2", null, { [NEW.firm2.email]: { firmId: FIRM.one } }, "wall", /on the Owner's firm, not a second firm/],
    ["pending terms", "firm2", null, { [NEW.firm2.email]: { terms: 1 } }, "wall", /terms version\(s\) are pending/],
    ["a wrong password", "caseofficer", null, { [NEW.caseofficer.email]: { password: "another" } }, "leaver", /does not sign in/],
  ];
  for (const [name, who, extra, change, field, says] of cases) {
    const r = await run(`bad-${name.replace(/\W/g, "")}`, { dry: "0", secret: { ...STAGED, ...(extra ?? {}) }, st: newState(change) });
    const s = secretOf(r) as unknown as Record<string, unknown> & Secret;
    const was = field === "leaver" ? OLD_LEAVER : OLD_WALL;
    ok(`4 ${name}: exit 1, "${field}" unchanged, people.${who} still staged, the others promoted`, r.code === 1 && same(s[field], was) && !!s.people?.[who] && s.email === NEW.owner.email && says.test(r.out), r.out);
  }
  const m = await run("bad-owner-no-manage", { dry: "0", st: newState({ [NEW.owner.email]: { manager: false } }) });
  ok("4 an Owner without agent/staff:manage: exit 1, the secret unchanged", m.code === 1 && same(secretOf(m), STAGED) && /does not hold agent\/staff:manage/.test(m.out), m.out);
  const n = await run("bad-owner-name", { dry: "0", st: newState({ [NEW.owner.email]: { name: "Smoke staff" } }) });
  ok("4 an Owner of another name: exit 1, the secret unchanged", n.code === 1 && same(secretOf(n), STAGED), n.out);
}

// 5. the break pass (break-report.md): B1, B2, S1, S2, S3 and the keys nit
{
  const edit = (dir: string, f: (s: Secret) => Secret) => writeFileSync(join(dir, "secret.json"), JSON.stringify(f(JSON.parse(readFileSync(join(dir, "secret.json"), "utf8")) as Secret)));
  // B1: extra keys on a staged entry never reach the secret's fields
  const b1 = await run("b1-extra-keys", { dry: "0", secret: { ...START, people: { owner: { ...NEW.owner, leaver: cred("nobody@firm.test"), wall: "gone", people: {} } } } });
  const s1 = secretOf(b1);
  ok("5 B1 the staged Owner's extra keys are not merged: \"leaver\" and \"wall\" keep their people, the top level only the Owner's three", b1.code === 0 && same(s1.leaver, OLD_LEAVER) && same(s1.wall, OLD_WALL) && s1.email === NEW.owner.email && Object.keys(s1).sort().join() === "email,leaver,password,totpKey,wall", { keys: Object.keys(s1), out: b1.out });
  // B2: the entry changes after its check: never promoted
  const gone = await run("b2-removed", { dry: "0", onMe: (e, dir) => { if (e === NEW.caseofficer.email) edit(dir, (x) => { delete x.people!.caseofficer; return x; }); } });
  ok("5 B2 the staged Case officer removed while it is checked: exit 1, \"leaver\" keeps the old person (never null)", gone.code === 1 && same(secretOf(gone).leaver, OLD_LEAVER) && !/now Jordan Reyes/.test(gone.out), gone.out);
  const restaged = await run("b2-restaged", { dry: "0", onMe: (e, dir) => { if (e === NEW.caseofficer.email) edit(dir, (x) => ({ ...x, people: { ...x.people, caseofficer: { ...NEW.caseofficer, password: "another-one" } } })); } });
  ok("5 B2 the Case officer re-staged while it is checked: exit 1, the unchecked entry is not promoted", restaged.code === 1 && same(secretOf(restaged).leaver, OLD_LEAVER) && secretOf(restaged).people?.caseofficer?.password === "another-one", restaged.out);
  // S1: an address with a second line is refused before anything is masked or printed
  const nl = await run("s1-newline", { dry: "0", env: { GITHUB_ACTIONS: "true" }, secret: { ...STAGED, email: "someone@firm.test\nprivate.person@home.test" } });
  ok("5 S1 an email with a second line: exit 1, nothing written, the second line never printed", nl.code === 1 && !writes(nl) && !nl.out.includes("home.test"), nl.out);
  // S2: GET me without a firm id never shifts the staff id into the firm
  const nofirm = await run("s2-no-firm", { dry: "0", st: newState({ [NEW.firm2.email]: { me: { firmId: null } } }) });
  ok("5 S2 the second firm's GET me with no firm id: exit 1, \"wall\" unchanged", nofirm.code === 1 && same(secretOf(nofirm).wall, OLD_WALL) && /no firm or staff id/.test(nofirm.out), nofirm.out);
  // keys nit: keys as a string is not an array holding the Owner's key
  const kstr = await run("keys-string", { dry: "0", st: newState({ [NEW.owner.email]: { me: { keys: "agent/staff:manage-NOT" } } }) });
  ok("5 keys given as a string: the Owner is refused (no substring match)", kstr.code === 1 && same(secretOf(kstr), STAGED), kstr.out);
  // review nit 2: a Case officer who manages staff is never the walk's leaver
  const mgr = await run("nit2-co-manager", { dry: "0", st: newState({ [NEW.caseofficer.email]: { manager: true } }) });
  ok("5 review nit 2: a Case officer holding agent/staff:manage: exit 1, \"leaver\" unchanged", mgr.code === 1 && same(secretOf(mgr).leaver, OLD_LEAVER) && /must not/.test(mgr.out), mgr.out);
  // S3: the end line says how many fields hold their person
  const part = await run("s3-partial", { dry: "0", secret: { ...START, people: { owner: NEW.owner } } });
  ok("5 S3 only the Owner staged: the end line says 1 of 3, never that the people are Film 1's", /1 of 3 fields hold their Film 1 person/.test(part.out) && !/three fields hold/.test(part.out), part.out);
}

process.exit(summary() ? 1 : 0);
