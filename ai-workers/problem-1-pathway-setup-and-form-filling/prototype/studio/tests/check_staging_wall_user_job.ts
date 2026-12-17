// STAGING-PRODUCTION-READY (R1.1; founder D1 and D3, 17 Dec): tools/staging-wall-user.sh WALL_KIND=people, the job that
// gives staging's firm people to Film 1's own people on plus-aliases of the Owner's address, run here against a fake of
// our own sign-in doors (one person per address: the old smoke user, the old leaver, the old wall and the new people) and
// a fake `aws`. It replaces this file's earlier wall and leaver cases (STAGING-SEED part 2, Lead 6 on #6466; R15-C4,
// Lead 4 on #6509) and reuses SE-4b's (#6939, closed by Lead 8) pattern. Both sides:
//   * the settings: any kind but people, WALL_FIRM, WALL_EMAIL, a bad WALL_DRY_RUN: exit 2, no call; an example.com base:
//     exit 1, nothing written; the list of people equals tools/staging-member.ts STAGING_PEOPLE;
//   * dry run (the default): one attach task per person with --dry-run, --email its alias, the stack's staff pool; no
//     password set, no secret written, the secret unchanged;
//   * a real run: owner, then caseofficer, then firm2: attached, password set, authenticator set up through our doors,
//     staged, a fresh sign-in, terms accepted, GET me checked; the top level, "leaver" and "wall" hold the new people; the
//     old smoke user and the old leaver deactivated by a retire task --by the Film 1 Owner's staff id; nothing left under
//     "people" or "retired"; the old wall dropped with a WARN;
//   * a rerun changes nothing (no task, no password, no write);
//   * a refused attach for the Owner: exit 1, nothing promoted, the secret's top level unchanged;
//   * a stop after staging (the fresh sign-in refused once): the walks' fields unchanged, people.owner kept; a rerun
//     promotes it;
//   * a refused retire: exit 1, the field already the new person, the old one kept under retired; a rerun retires it;
//   * a person whose GET me names another Film 1 actor: never promoted;
//   * nothing printed holds a password, a key, a token or an address.
// No server, no database, no AWS call, no model call (US$0).
// Mutation: promote before the fresh sign-in (move the promote above the signs_in check) → the stop-after-staging case
// changes the top level (fails).
//   tsx --tsconfig api/tsconfig.json studio/tests/check_staging_wall_user_job.ts
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { base32, totp } from "../api/src/platform/identity/session/sign-in.ts";
import { recorder } from "./runtime/api.ts";
import { STAGING_PEOPLE, aliasOf } from "../tools/staging-member.ts";

const { ok, summary } = recorder();
const studio = join(import.meta.dirname, "..");
const script = join(studio, "tools/staging-wall-user.sh");
const work = mkdtempSync(join(tmpdir(), "people-job-"));
const POOL = "ca-central-1_Wall1234";
const BASE = "someone@firm.test";   // .test is reserved: never a real address
type Cred = { email: string; password: string; totpKey: string };
const cred = (email: string): Cred => ({ email, password: `P-${randomBytes(9).toString("base64url")}!`, totpKey: base32(randomBytes(20)) });
const SMOKE = cred(BASE), OLD_LEAVER = cred("old.leaver@firm.test"), OLD_WALL = cred("old.wall@firm.test");
const START = { ...SMOKE, leaver: OLD_LEAVER, wall: OLD_WALL };
const ID = { smoke: randomUUID(), leaver: randomUUID(), wall: randomUUID(), "user-R": randomUUID(), "user-O": randomUUID(), "user-S": randomUUID() };

type Person = { firm: string; staffId: string; actorId: string; password: string | null; key: Buffer | null; lastStep: number; terms: string[]; active: boolean };
type Door = { refuseCodeOnce?: string; actorOf?: Record<string, string> };
type State = { people: Map<string, Person>; tokens: string[]; keys32: string[]; refused: Set<string> };
const newState = (): State => {
  const people = new Map<string, Person>();
  const old = (c: Cred, firm: string, staffId: string, actorId: string) => people.set(c.email, { firm, staffId, actorId, password: c.password, key: Buffer.from(base32ToHex(c.totpKey), "hex"), lastStep: -1, terms: [], active: true });
  old(SMOKE, "sample-firm", ID.smoke, ID.smoke); old(OLD_LEAVER, "sample-firm", ID.leaver, ID.leaver); old(OLD_WALL, "sample-demo", ID.wall, ID.wall);
  return { people, tokens: [], keys32: [], refused: new Set() };
};
function base32ToHex(s: string) { const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = "", out = ""; for (const c of s.replace(/=+$/, "")) bits += A.indexOf(c).toString(2).padStart(5, "0"); for (let i = 0; i + 8 <= bits.length; i += 8) out += parseInt(bits.slice(i, i + 8), 2).toString(16).padStart(2, "0"); return out; }

function fakeDoors(st: State, door: Door, dir: string) {
  const attempts = new Map<string, string>(), live = new Map<string, string>();
  const send = (res: import("node:http").ServerResponse, status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  const sync = () => {
    // the fake aws's AdminSetUserPassword and the tasks' effects, read from its files
    const pw = join(dir, "passwords");
    if (existsSync(pw)) for (const f of readdirSync(pw)) {
      const email = decodeURIComponent(f), p = readFileSync(join(pw, f), "utf8").trim();
      const s = STAGING_PEOPLE.find((x) => aliasOf(BASE, x.suffix) === email);
      if (!s) continue;
      const cur = st.people.get(email);
      if (!cur) st.people.set(email, { firm: s.firm, staffId: ID[s.actor], actorId: door.actorOf?.[s.actor] ?? s.actor, password: p, key: null, lastStep: -1, terms: [randomUUID()], active: true });
      else cur.password = p;
    }
    const ret = join(dir, "retired.log");
    if (existsSync(ret)) for (const id of readFileSync(ret, "utf8").split("\n").filter(Boolean)) for (const p of st.people.values()) if (p.staffId === id) p.active = false;
  };
  const server = createServer((req, res) => {
    let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", () => {
      sync();
      const path = new URL(req.url ?? "/", "http://x").pathname, m = req.method;
      if (m === "POST" && path === "/api/platform/session/sign-in") {
        const b = JSON.parse(raw) as { email?: string; password?: string };
        const p = st.people.get(b.email ?? "");
        if (!p || !p.active || !p.password || b.password !== p.password) return send(res, 401, { status: 401, code: "SIGN_IN_REFUSED" });
        const attempt = randomBytes(24).toString("base64url"); attempts.set(attempt, b.email!);
        if (!p.key) { p.key = randomBytes(20); st.keys32.push(base32(p.key)); return send(res, 200, { step: "set-up", attempt, key: base32(p.key) }); }
        return send(res, 200, { step: "code", attempt });
      }
      if (m === "POST" && path === "/api/platform/session/sign-in/code") {
        const b = JSON.parse(raw) as { attempt?: string; code?: string };
        const email = attempts.get(b.attempt ?? ""), p = email ? st.people.get(email) : undefined;
        if (!email || !p?.key) return send(res, 401, { status: 401, code: "SIGN_IN_REFUSED" });
        const at = Math.floor(Date.now() / 30_000);
        // the job's clock is the fake `date` (30 s later at each read: no real waiting), so any step after the last one
        // used, up to the fake clock's reach, is taken; a code is still taken once (a step at or before lastStep never)
        const hit = Array.from({ length: 2000 }, (_, i) => Math.max(p.lastStep + 1, at - 1) + i).find((t) => totp(p.key!, t) === b.code);
        if (hit === undefined) return send(res, 401, { status: 401, code: "CODE_REFUSED" });
        p.lastStep = hit; attempts.delete(b.attempt!);
        // a fresh sign-in after the set-up refused once (a run that stops after staging)
        if (door.refuseCodeOnce === email && !st.refused.has(email) && p.terms.length) { st.refused.add(email); return send(res, 401, { status: 401, code: "CODE_REFUSED" }); }
        const token = `eyJ.${randomBytes(18).toString("base64url")}.sig`; live.set(token, email); st.tokens.push(token);
        return send(res, 200, { token, tokenType: "Bearer", expiresIn: 3600 });
      }
      const t = /^Bearer (.+)$/.exec(String(req.headers.authorization ?? ""))?.[1] ?? "", who = live.get(t), p = who ? st.people.get(who) : undefined;
      if (!who || !p) return send(res, 401, { status: 401, code: "NOT_SIGNED_IN" });
      if (m === "POST" && path === "/api/platform/session/sign-out") { live.delete(t); return send(res, 200, { signedOut: true }); }
      if (m === "GET" && path === "/api/platform/me/terms") return send(res, 200, { pending: p.terms.map((id) => ({ id, kind: "terms", version: "1" })) });
      if (m === "POST" && path === "/api/platform/me/terms/accept") { const b = JSON.parse(raw) as { versionIds?: string[] }; p.terms = p.terms.filter((id) => !(b.versionIds ?? []).includes(id)); return send(res, 200, { pending: p.terms }); }
      if (m === "GET" && path === "/api/platform/me") return send(res, 200, { email: who, firmKey: p.firm, staffId: p.staffId, actorId: p.actorId, roles: [] });
      return send(res, 404, { status: 404 });
    });
  });
  return new Promise<{ port: number; close: () => void }>((r) => server.listen(0, "127.0.0.1", () => r({ port: (server.address() as { port: number }).port, close: () => server.close() })));
}

// The fake aws: every call logged; file:// inputs copied beside the log; the secret, passwords and task exits kept in files
const fakeBin = join(work, "bin"); mkdirSync(fakeBin);
writeFileSync(join(fakeBin, "aws"), `#!/usr/bin/env bash
echo "$*" >> "$FAKE_DIR/calls.log"
for a in "$@"; do case "$a" in file://*) n=$(ls "$FAKE_DIR" | wc -l); cp "\${a#file://}" "$FAKE_DIR/in-$n.json"; echo "in-$n.json" >> "$FAKE_DIR/inputs.list";; esac; done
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
  "cloudformation list-stack-resources") printf 'AWS::ECS::Cluster\\tAppCluster68CC0559\\txr-staging-AppCluster-abc\\nAWS::ECS::TaskDefinition\\tAppTask786C7957\\tarn:aws:ecs:ca-central-1:1:task-definition/xrstagingAppTask:7\\nAWS::ECS::TaskDefinition\\tAppMigrateF2FDD66B\\tarn:aws:ecs:ca-central-1:1:task-definition/xrstagingAppMigrate:7\\nAWS::Cognito::UserPool\\tAppPoolstaff2F6C69E5\\t${POOL}\\nAWS::Cognito::UserPool\\tAppPoolclients0A1B2C3D\\tca-central-1_Other999\\n';;
  "cloudformation describe-stacks") case "$*" in *AppMigrateSecurityGroup*) echo sg-1;; *AppAppSubnets*) echo subnet-a,subnet-b;; esac;;
  "ecs describe-task-definition") echo '{"family":"xrstagingAppTask","containerDefinitions":[{"name":"studio","image":"x@sha256:1"}],"taskRoleArn":"arn:t","executionRoleArn":"arn:e","networkMode":"awsvpc","requiresCompatibilities":["FARGATE"],"cpu":"1024","memory":"2048","revision":7}';;
  "ecs register-task-definition") echo "arn:aws:ecs:ca-central-1:1:task-definition/xr-staging-wall-owner:1";;
  "ecs run-task") for a in "$@"; do case "$a" in file://*) f="\${a#file://}";; esac; done
    c=$(jq -c '.containerOverrides[0].command' "$f"); echo "$c" >> "$FAKE_DIR/tasks.log"
    kind=attach; case "$c" in *--retire-in-task*) kind=retire;; esac; echo $kind > "$FAKE_DIR/last-kind"
    e=0; [ -f "$FAKE_DIR/exit-$kind" ] && e=$(head -1 "$FAKE_DIR/exit-$kind") && sed -i 1d "$FAKE_DIR/exit-$kind"; [ -n "$e" ] || e=0; echo "$e" > "$FAKE_DIR/last-exit"
    if [ $kind = retire ] && [ "$e" = 0 ] && ! printf '%s' "$c" | grep -q -- --dry-run; then printf '%s' "$c" | jq -r '.[(index("--staff") + 1)]' >> "$FAKE_DIR/retired.log"; fi
    echo "arn:aws:ecs:ca-central-1:1:task/xr-staging-AppCluster-abc/task123";;
  "ecs describe-tasks") case "$*" in *lastStatus*) echo STOPPED;; *exitCode*) cat "$FAKE_DIR/last-exit";; esac;;
  "cognito-idp admin-set-user-password") mkdir -p "$FAKE_DIR/passwords"; for a in "$@"; do case "$a" in file://*) u=$(jq -r .Username "\${a#file://}" | jq -sRr @uri | sed 's/%0A$//'); jq -r .Password "\${a#file://}" > "$FAKE_DIR/passwords/$u";; esac; done;;
  *) echo "fake aws: unexpected call: $*" >&2; exit 99;;
esac
`); chmodSync(join(fakeBin, "aws"), 0o755);
// the fake date: "date +%s" answers a clock 30 s later at each call (the job's code_file waits for a later 30-second step)
writeFileSync(join(fakeBin, "date"), `#!/usr/bin/env bash
if [ "$*" = "+%s" ]; then c=$(cat "$FAKE_DIR/clock" 2>/dev/null || /bin/date +%s); c=$(( (c / 30 + 1) * 30 + 1 )); echo $c > "$FAKE_DIR/clock"; echo $c; else exec /bin/date "$@"; fi
`); chmodSync(join(fakeBin, "date"), 0o755);

type Run = { code: number | null; out: string; calls: string; dir: string; st: State; tasks: string[][] };
async function run(name: string, o: { dry?: "0" | "1" | null; secret?: object; door?: Door; st?: State; attach?: number[]; retire?: number[]; env?: Record<string, string>; putFails?: boolean; from?: Run }): Promise<Run> {
  const dir = join(work, name); mkdirSync(dir);
  writeFileSync(join(dir, "secret.json"), o.from ? readFileSync(join(o.from.dir, "secret.json"), "utf8") : JSON.stringify(o.secret ?? START));
  if (o.from && existsSync(join(o.from.dir, "passwords"))) { mkdirSync(join(dir, "passwords")); for (const f of readdirSync(join(o.from.dir, "passwords"))) writeFileSync(join(dir, "passwords", f), readFileSync(join(o.from.dir, "passwords", f))); }
  if (o.from && existsSync(join(o.from.dir, "clock"))) writeFileSync(join(dir, "clock"), readFileSync(join(o.from.dir, "clock")));   // a later dispatch: the clock goes on
  if (o.from && existsSync(join(o.from.dir, "retired.log"))) writeFileSync(join(dir, "retired.log"), readFileSync(join(o.from.dir, "retired.log")));
  if (o.attach) writeFileSync(join(dir, "exit-attach"), o.attach.join("\n") + "\n");
  if (o.retire) writeFileSync(join(dir, "exit-retire"), o.retire.join("\n") + "\n");
  if (o.putFails) writeFileSync(join(dir, "put-fails"), "");
  const st = o.st ?? o.from?.st ?? newState();
  const doors = await fakeDoors(st, o.door ?? {}, dir);
  const env: NodeJS.ProcessEnv = { PATH: `${fakeBin}:${process.env.PATH}`, HOME: work, FAKE_DIR: dir, STAGING_URL: `http://127.0.0.1:${doors.port}`, WALL_POLL_SECONDS: "0", ...o.env };
  if (o.dry !== null && !o.env?.WALL_DRY_RUN) env.WALL_DRY_RUN = o.dry ?? "1";
  const r = await new Promise<{ code: number | null; out: string }>((resolve) => {
    const p = spawn("bash", [script], { env }); let out = "";
    p.stdout.on("data", (c) => (out += c)); p.stderr.on("data", (c) => (out += c));
    p.on("close", (code) => resolve({ code, out }));
  });
  doors.close();
  const read = (f: string) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), "utf8") : "");
  return { ...r, calls: read("calls.log"), dir, st, tasks: read("tasks.log").split("\n").filter(Boolean).map((l) => JSON.parse(l) as string[]) };
}
type Secret = Cred & { leaver?: Cred; wall?: Cred; people?: Record<string, Cred>; retired?: Record<string, Cred> };
const secretOf = (r: Run) => JSON.parse(readFileSync(join(r.dir, "secret.json"), "utf8")) as Secret;
const arg = (t: string[], f: string) => t[t.indexOf(f) + 1];
const writes = (r: Run) => /admin-set-user-password|put-secret-value/.test(r.calls);
const alias = (s: string) => aliasOf(BASE, s);
const clean = (r: Run) => [SMOKE.password, SMOKE.totpKey, OLD_LEAVER.password, OLD_WALL.password, ...[...r.st.people.values()].map((p) => p.password ?? "-none-"), ...r.st.keys32, ...r.st.tokens].every((s) => !r.out.includes(s)) && !/[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/.test(r.out);

// 0. the settings
{
  const sh = readFileSync(script, "utf8");
  const list = /^PEOPLE="([^"]+)"/m.exec(sh)?.[1] ?? "";
  ok("0 the job's people list equals tools/staging-member.ts STAGING_PEOPLE (suffix, firm, actor, field)", list === STAGING_PEOPLE.map((p) => `${p.suffix}:${p.firm}:${p.actor}:${p.field || "-"}`).join(" "), list);
  for (const [name, env] of [["kind wall", { WALL_KIND: "wall" }], ["kind leaver", { WALL_KIND: "leaver" }], ["WALL_FIRM", { WALL_FIRM: "sample-firm" }], ["WALL_EMAIL", { WALL_EMAIL: BASE }], ["WALL_DRY_RUN yes", { WALL_DRY_RUN: "yes" }]] as const) {
    const r = await run(`usage-${name.replace(/\W/g, "")}`, { env: env as Record<string, string> });
    ok(`0 ${name}: exit 2 before any call`, r.code === 2 && r.calls === "", r.out);
  }
  const ex = await run("example-base", { secret: { ...START, email: "smoke-staff@sample-firm.example.com" } });
  ok("0 an example.com base address: exit 1, no task, nothing written", ex.code === 1 && /example\.com address: D1/.test(ex.out) && !/run-task/.test(ex.calls) && !writes(ex), ex.out);
}

// 1. the dry run (the default)
{
  const r = await run("dry", { dry: null });
  ok("1 dry run: exit 0, a DRY RUN line per person, nothing written, the secret unchanged",
    r.code === 0 && (r.out.match(/DRY RUN: user-[ROS] of sample-(firm|solo)/g) ?? []).length === 3 && !writes(r) && JSON.stringify(secretOf(r)) === JSON.stringify(START), r.out);
  ok("1 dry run: one attach task per person with --dry-run, its Film 1 actor and firm, its alias and the stack's staff pool",
    r.tasks.length === 3 && STAGING_PEOPLE.every((p, i) => { const t = r.tasks[i]!; return t.includes("--attach-in-task") && t.includes("--dry-run") && arg(t, "--actor") === p.actor && arg(t, "--firm") === p.firm && arg(t, "--email") === alias(p.suffix) && arg(t, "--expect-pool") === POOL; }), r.tasks);
  ok("1 dry run: the task family copy from the service's task, FARGATE, no public address, no deregister",
    /describe-task-definition --task-definition arn:aws:ecs:ca-central-1:1:task-definition\/xrstagingAppTask:7/.test(r.calls) && /run-task --cluster xr-staging-AppCluster-abc .*--launch-type FARGATE .*assignPublicIp=DISABLED/.test(r.calls) && !/deregister/.test(r.calls), r.calls);
  ok("1 dry run: prints no secret and no address", clean(r), r.out);
}

// 2. a real run, then a rerun
let real: Run;
{
  const r = real = await run("real", { dry: "0" });
  const s = secretOf(r), newOf = (sfx: string) => r.st.people.get(alias(sfx))!;
  ok("2 real run: exit 0", r.code === 0, r.out);
  ok("2 the top level is the Film 1 Owner on +owner, with the password and key the door knows", s.email === alias("owner") && s.password === newOf("owner").password && !!newOf("owner").key && s.totpKey === base32(newOf("owner").key!), { email: s.email });
  ok("2 \"leaver\" is the Film 1 Case officer on +caseofficer; \"wall\" the second firm's Owner on +firm2", s.leaver?.email === alias("caseofficer") && s.leaver.password === newOf("caseofficer").password && s.wall?.email === alias("firm2") && s.wall.password === newOf("firm2").password, { leaver: s.leaver?.email, wall: s.wall?.email });
  ok("2 nothing is left under people or retired", s.people === undefined && s.retired === undefined, Object.keys(s));
  const retires = r.tasks.filter((t) => t.includes("--retire-in-task"));
  ok("2 the old smoke user and the old leaver were deactivated by a retire task --by the Film 1 Owner's staff id, on sample-firm",
    retires.length === 2 && retires.every((t) => arg(t, "--by") === ID["user-R"] && arg(t, "--firm") === "sample-firm" && !t.includes("--dry-run")) && retires.map((t) => arg(t, "--staff")).sort().join() === [ID.smoke, ID.leaver].sort().join()
      && !r.st.people.get(SMOKE.email)!.active && !r.st.people.get(OLD_LEAVER.email)!.active, retires);
  ok("2 the old wall is not retired (only Owner of sample-demo) and the run says so in a WARN", r.st.people.get(OLD_WALL.email)!.active && /WARN {2}firm2: the old wall user/.test(r.out), r.out);
  ok("2 each new person's pending terms were accepted", STAGING_PEOPLE.every((p) => newOf(p.suffix).terms.length === 0));
  ok("2 one AdminSetUserPassword per new person, each for its alias", (r.calls.match(/admin-set-user-password/g) ?? []).length === 3);
  ok("2 prints no secret and no address", clean(r), r.out);
}
{
  const r = await run("rerun", { dry: "0", from: real });
  ok("2 a rerun: exit 0, no task, no password, no secret write", r.code === 0 && r.tasks.length === 0 && !writes(r) && JSON.stringify(secretOf(r)) === JSON.stringify(secretOf(real)), r.out);
  const d = await run("rerun-dry", { from: real });
  ok("2 a dry rerun: exit 0, no task, nothing written", d.code === 0 && d.tasks.length === 0 && !writes(d), d.out);
}

// 3. a refused attach for the Owner
{
  const r = await run("owner-refused", { dry: "0", attach: [2] });
  ok("3 the Owner's attach refused: exit 1, no password set, the walks' fields unchanged", r.code === 1 && !/admin-set-user-password/.test(r.calls) && secretOf(r).email === SMOKE.email && secretOf(r).leaver?.email === OLD_LEAVER.email && r.tasks.length === 1, r.out);
  const m = await run("owner-missing", { dry: "0", attach: [3] });
  ok("3 the Owner missing on staging (exit 3): the job ends 3, asks the tech lead, nothing more written", m.code === 3 && /ask the tech lead/.test(m.out) && secretOf(m).email === SMOKE.email, m.out);
  const w = await run("write-refused", { dry: "0", putFails: true });
  ok("3 PutSecretValue refused: the job stops before any task (break B1)", w.code === 1 && /SmokeStaffWrite/.test(w.out) && w.tasks.length === 0 && !/admin-set-user-password/.test(w.calls), w.out);
}

// 4. a stop after staging: the fresh sign-in refused once
{
  const st = newState();
  const r = await run("stop-staged", { dry: "0", st, door: { refuseCodeOnce: alias("owner") } });
  const s = secretOf(r);
  ok("4 a fresh sign-in refused after the set-up: exit 1, the top level still the old smoke user, people.owner staged", r.code === 1 && s.email === SMOKE.email && s.people?.owner?.email === alias("owner") && s.leaver?.email === OLD_LEAVER.email, { out: r.out, keys: Object.keys(s) });
  const again = await run("stop-staged-rerun", { dry: "0", from: r });
  const s2 = secretOf(again);
  ok("4 a rerun promotes the staged Owner without a new attach or password for it, then finishes the rest", again.code === 0 && s2.email === alias("owner") && s2.people === undefined && s2.retired === undefined
    && !again.tasks.some((t) => t.includes("--attach-in-task") && arg(t, "--actor") === "user-R") && (again.calls.match(/admin-set-user-password/g) ?? []).length === 2, again.out);
}

// 5. a refused retire
{
  const r = await run("retire-refused", { dry: "0", retire: [2, 0] });
  const s = secretOf(r);
  ok("5 the old smoke user's retire refused: exit 1; the top level is the Film 1 Owner; the old one kept under retired.owner, still active", r.code === 1 && s.email === alias("owner") && s.retired?.owner?.email === SMOKE.email && r.st.people.get(SMOKE.email)!.active && s.leaver?.email === alias("caseofficer"), { out: r.out });
  const again = await run("retire-refused-rerun", { dry: "0", from: r });
  ok("5 a rerun retires it and empties retired", again.code === 0 && secretOf(again).retired === undefined && !again.st.people.get(SMOKE.email)!.active && again.tasks.length === 1, again.out);
}

// 6. a person whose GET me names another actor
{
  const r = await run("wrong-actor", { dry: "0", door: { actorOf: { "user-R": "user-T" } } });
  ok("6 the new Owner's GET me names another Film 1 actor: exit 1, never promoted", r.code === 1 && secretOf(r).email === SMOKE.email && /not the Film 1 person user-R/.test(r.out), r.out);
}

console.log(`(work folder ${work})`);
process.exit(summary() ? 1 : 0);
