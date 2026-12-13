// STAGING-SEED part 2 (Lead 6 on #6466): tools/staging-wall-user.sh, the job that makes staging's wall user, run here
// against a fake of our own sign-in doors and a fake `aws`. Both sides:
//   * dry run (the default): the first-Owner task runs with --dry-run and the stack's own staff pool, and nothing is
//     written (no password set, no secret written; the task definition copy stays registered, review I2); its exit 3 (no such firm)
//     ends the job with 3 and "ask the tech lead"; its exit 2 (refused) ends it with 1; its exit 5 (sample-demo not here
//     yet, STAGING-DEMO-FIRM) ends it 0 saying a real run adds it, and a real run's exit 5 fails;
//   * a real run: the password set through AdminSetUserPassword (from a file, never the command line), the
//     authenticator set up through our doors with the key the door showed, the pending terms accepted, a fresh
//     sign-in proven, then the secret holds the smoke user's fields unchanged and a "wall" that signs in;
//   * a second run changes nothing (no task, no password, no write); a wall that does not sign in is a FAIL that
//     writes nothing; the smoke user's own email is refused; a door that asks for a code at the first sign-in is a FAIL
//     that writes nothing;
//   * nothing printed holds the wall password, the key, a token or the smoke user's password;
//   * R15-C4: WALL_KIND=leaver makes the staging walk's leaver on the smoke user's own firm (section 5).
// No server, no database, no AWS call, no model call (US$0). A later dispatch is modelled by the door forgetting its used step, never by waiting for the clock.
//   tsx studio/tests/check_staging_wall_user_job.ts
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { base32, totp } from "../api/src/platform/identity/session/sign-in.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const studio = join(import.meta.dirname, "..");
const script = join(studio, "tools/staging-wall-user.sh");
const work = mkdtempSync(join(tmpdir(), "wall-job-"));
const POOL = "ca-central-1_Wall1234";
const WALL = "wall-owner@sample-demo.example.com";
const SMOKE_HEX = randomBytes(20).toString("hex"), SMOKE_ID = randomUUID();
const SMOKE = { email: "smoke-staff@sample-firm.example.com", password: `S-${randomBytes(9).toString("base64url")}!`, totpKey: base32(Buffer.from(SMOKE_HEX, "hex")) };
const LEAVER = "leaver-r15c4@staging-walk.example.com";

type Door = { codeFirst?: boolean; termsFail?: boolean; firm?: string; member?: string; smoke?: { keys: string[] } };
type State = { password: string | null; key: Buffer | null; lastStep: number; terms: string[]; tokens: string[]; keys32: string[] };
function fakeDoors(st: State, door: Door, pwFile: string) {
  const attempts = new Map<string, "code" | "set-up" | "smoke">();
  const live = new Set<string>(), smokeTokens = new Set<string>();
  const member = door.member ?? WALL, smokeKey = Buffer.from(SMOKE_HEX, "hex");
  let smokeStep = -1;
  const send = (res: import("node:http").ServerResponse, status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  const server = createServer((req, res) => {
    let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", () => {
      const path = new URL(req.url ?? "/", "http://x").pathname, m = req.method;
      if (m === "POST" && path === "/api/platform/session/sign-in") {
        const b = JSON.parse(raw) as { email?: string; password?: string };
        if (existsSync(pwFile)) st.password = readFileSync(pwFile, "utf8").trim();   // AdminSetUserPassword, through the fake aws
        const attempt = randomBytes(24).toString("base64url");
        // R15-C4: the smoke user signs in too (WALL_KIND=leaver reads its firm), when the door knows it
        if (door.smoke && b.email === SMOKE.email && b.password === SMOKE.password) { attempts.set(attempt, "smoke"); return send(res, 200, { step: "code", attempt }); }
        if (!st.password || b.email !== member || b.password !== st.password) return send(res, 401, { status: 401, code: "SIGN_IN_REFUSED" });
        if (!st.key && !door.codeFirst) {
          st.key = randomBytes(20); st.keys32.push(base32(st.key)); attempts.set(attempt, "set-up");
          return send(res, 200, { step: "set-up", attempt, key: base32(st.key) });
        }
        attempts.set(attempt, "code"); return send(res, 200, { step: "code", attempt });
      }
      if (m === "POST" && path === "/api/platform/session/sign-in/code") {
        const b = JSON.parse(raw) as { attempt?: string; code?: string };
        const at = Math.floor(Date.now() / 30_000);
        if (b.attempt && attempts.get(b.attempt) === "smoke") {
          const hit = [at - 1, at, at + 1].find((t) => t > smokeStep && totp(smokeKey, t) === b.code);
          if (hit === undefined) return send(res, 401, { status: 401, code: "CODE_REFUSED" });
          smokeStep = hit; attempts.delete(b.attempt);
          const token = `eyJ.${randomBytes(18).toString("base64url")}.smoke`; live.add(token); smokeTokens.add(token); st.tokens.push(token);
          return send(res, 200, { token, tokenType: "Bearer", expiresIn: 3600 });
        }
        if (!b.attempt || !attempts.has(b.attempt) || !st.key) return send(res, 401, { status: 401, code: "SIGN_IN_REFUSED" });
        const hit = [at - 1, at, at + 1].find((t) => t > st.lastStep && totp(st.key!, t) === b.code);
        if (hit === undefined) return send(res, 401, { status: 401, code: "CODE_REFUSED" });
        st.lastStep = hit; attempts.delete(b.attempt);
        const token = `eyJ.${randomBytes(18).toString("base64url")}.sig`; live.add(token); st.tokens.push(token);
        return send(res, 200, { token, tokenType: "Bearer", expiresIn: 3600 });
      }
      const t = /^Bearer (.+)$/.exec(String(req.headers.authorization ?? ""))?.[1] ?? "";
      if (!live.has(t)) return send(res, 401, { status: 401, code: "NOT_SIGNED_IN" });
      if (m === "POST" && path === "/api/platform/session/sign-out") { live.clear(); return send(res, 200, { signedOut: true }); }
      if (m === "GET" && path === "/api/platform/me/terms") return send(res, 200, { pending: st.terms.map((id) => ({ id, kind: "terms", version: "1", url: "/terms", publishedAt: "2026-12-01" })) });
      if (m === "POST" && path === "/api/platform/me/terms/accept") {
        if (door.termsFail) return send(res, 500, { status: 500, code: "INTERNAL" });
        const b = JSON.parse(raw) as { versionIds?: string[] };
        st.terms = st.terms.filter((id) => !(b.versionIds ?? []).includes(id));
        return send(res, 200, { pending: st.terms });
      }
      // As the real app: GET /api/platform/me is open under the terms gate (terms/gate.ts) and names the person's firm
      if (m === "GET" && path === "/api/platform/me" && smokeTokens.has(t)) return send(res, 200, { email: SMOKE.email, firmKey: "sample-firm", staffId: SMOKE_ID, keys: door.smoke?.keys ?? [] });
      if (m === "GET" && path === "/api/platform/me") return send(res, 200, { email: member, firmKey: door.firm ?? "sample-demo" });
      return send(res, 404, { status: 404 });
    });
  });
  return new Promise<{ port: number; close: () => void }>((r) => server.listen(0, "127.0.0.1", () => r({ port: (server.address() as { port: number }).port, close: () => server.close() })));
}

// SE-4b: a door for several people at once. Each person: the password the fake aws set (password.<email>), the key its
// set-up showed, the last code step used, pending terms, and the roles GET me answers (wrongRoles: a door answering other roles).
type Person = { key: Buffer | null; lastStep: number; terms: string[]; roles: string[] };
type Estate = { people: Record<string, Person>; wrongRoles?: Record<string, string[]> };
function fakeEstate(e: Estate, dir: string, st: State) {
  const attempts = new Map<string, string>(), live = new Map<string, string>();
  const send = (res: import("node:http").ServerResponse, status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  const server = createServer((req, res) => {
    let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", () => {
      const path = new URL(req.url ?? "/", "http://x").pathname, m = req.method;
      if (m === "POST" && path === "/api/platform/session/sign-in") {
        const b = JSON.parse(raw) as { email?: string; password?: string }, who = e.people[b.email ?? ""], pw = join(dir, `password.${b.email}`);
        if (!who || !existsSync(pw) || readFileSync(pw, "utf8").trim() !== b.password) return send(res, 401, { status: 401, code: "SIGN_IN_REFUSED" });
        const attempt = randomBytes(24).toString("base64url"); attempts.set(attempt, b.email!);
        if (!who.key) { who.key = randomBytes(20); st.keys32.push(base32(who.key)); return send(res, 200, { step: "set-up", attempt, key: base32(who.key) }); }
        return send(res, 200, { step: "code", attempt });
      }
      if (m === "POST" && path === "/api/platform/session/sign-in/code") {
        const b = JSON.parse(raw) as { attempt?: string; code?: string }, email = attempts.get(b.attempt ?? ""), who = email ? e.people[email] : undefined;
        if (!who?.key) return send(res, 401, { status: 401, code: "SIGN_IN_REFUSED" });
        const at = Math.floor(Date.now() / 30_000), hit = [at - 1, at, at + 1].find((t) => t > who.lastStep && totp(who.key!, t) === b.code);
        if (hit === undefined) return send(res, 401, { status: 401, code: "CODE_REFUSED" });
        who.lastStep = hit; attempts.delete(b.attempt!);
        const token = `eyJ.${randomBytes(18).toString("base64url")}.est`; live.set(token, email!); st.tokens.push(token);
        return send(res, 200, { token, tokenType: "Bearer", expiresIn: 3600 });
      }
      const t = /^Bearer (.+)$/.exec(String(req.headers.authorization ?? ""))?.[1] ?? "", email = live.get(t), who = email ? e.people[email] : undefined;
      if (!who) return send(res, 401, { status: 401, code: "NOT_SIGNED_IN" });
      if (m === "POST" && path === "/api/platform/session/sign-out") { live.delete(t); return send(res, 200, { signedOut: true }); }
      if (m === "GET" && path === "/api/platform/me") return send(res, 200, { email, firmKey: "sample-firm", roles: e.wrongRoles?.[email!] ?? who.roles });
      if (m === "GET" && path === "/api/platform/me/terms") return send(res, 200, { pending: who.terms.map((id) => ({ id, kind: "terms", version: "1", url: "/terms", publishedAt: "2026-12-01" })) });
      if (m === "POST" && path === "/api/platform/me/terms/accept") { const b = JSON.parse(raw) as { versionIds?: string[] }; who.terms = who.terms.filter((id) => !(b.versionIds ?? []).includes(id)); return send(res, 200, { pending: who.terms }); }
      return send(res, 404, { status: 404 });
    });
  });
  return new Promise<{ port: number; close: () => void }>((r) => server.listen(0, "127.0.0.1", () => r({ port: (server.address() as { port: number }).port, close: () => server.close() })));
}

// The fake aws: every call logged; file:// inputs copied beside the log; the secret, the password and the task's exit kept in files
const fakeBin = join(work, "bin"); mkdirSync(fakeBin);
writeFileSync(join(fakeBin, "aws"), `#!/usr/bin/env bash
echo "$*" >> "$FAKE_DIR/calls.log"
for a in "$@"; do case "$a" in file://*) n=$(ls "$FAKE_DIR" | wc -l); cp "\${a#file://}" "$FAKE_DIR/in-$n.json"; echo "in-$n.json" >> "$FAKE_DIR/inputs.list";; esac; done
case "$1 $2" in
  "secretsmanager get-secret-value") case "$*" in
      *AWSPREVIOUS*) [ -f "$FAKE_DIR/prev.json" ] && jq -n --rawfile s "$FAKE_DIR/prev.json" --arg v "$(cat "$FAKE_DIR/prev.ver")" '{VersionId: $v, SecretString: $s}';;
      *"--query VersionId"*) cat "$FAKE_DIR/ver" 2>/dev/null || echo v0
        # a "lateread" file: just after this current-version read, another writer adds {"hand":"later"} (once; review round 5)
        if [ -f "$FAKE_DIR/lateread" ]; then cp "$FAKE_DIR/secret.json" "$FAKE_DIR/prev.json"; cp "$FAKE_DIR/ver" "$FAKE_DIR/prev.ver"; jq -c '. + {hand: "later"}' "$FAKE_DIR/prev.json" > "$FAKE_DIR/secret.json"; echo vlateread > "$FAKE_DIR/ver"; rm "$FAKE_DIR/lateread"; fi;;
      *) jq -n --rawfile s "$FAKE_DIR/secret.json" --arg v "$(cat "$FAKE_DIR/ver" 2>/dev/null || echo v0)" '{VersionId: $v, SecretString: $s}';;
    esac;;
  "secretsmanager put-secret-value") [ -f "$FAKE_DIR/put-fails" ] && { echo "An error occurred (AccessDeniedException) when calling the PutSecretValue operation" >&2; exit 254; }
    # a "race" file: another writer's value lands just before this put (once), as a hand edit in the gap would
    if [ -f "$FAKE_DIR/race" ]; then cp "$FAKE_DIR/secret.json" "$FAKE_DIR/prev.json"; cp "$FAKE_DIR/ver" "$FAKE_DIR/prev.ver" 2>/dev/null || echo v0 > "$FAKE_DIR/prev.ver"; cp "$FAKE_DIR/race" "$FAKE_DIR/secret.json"; echo vrace > "$FAKE_DIR/ver"; rm "$FAKE_DIR/race"; fi
    n=$(( $(cat "$FAKE_DIR/n" 2>/dev/null || echo 0) + 1 )); echo $n > "$FAKE_DIR/n"
    cp "$FAKE_DIR/secret.json" "$FAKE_DIR/prev.json"; cp "$FAKE_DIR/ver" "$FAKE_DIR/prev.ver" 2>/dev/null || echo v0 > "$FAKE_DIR/prev.ver"
    for a in "$@"; do case "$a" in file://*) cp "\${a#file://}" "$FAKE_DIR/secret.json";; esac; done; echo "v$n" > "$FAKE_DIR/ver"
    case "$*" in *"--query VersionId"*) echo "v$n";; esac
    # a "late" file holding a put number: just after that put, another writer adds {"hand":"later"} on top of it (once)
    if [ -f "$FAKE_DIR/late" ] && [ "$(cat "$FAKE_DIR/late")" = "$n" ]; then cp "$FAKE_DIR/secret.json" "$FAKE_DIR/prev.json"; cp "$FAKE_DIR/ver" "$FAKE_DIR/prev.ver"; jq -c '. + {hand: "later"}' "$FAKE_DIR/prev.json" > "$FAKE_DIR/secret.json"; echo vlate > "$FAKE_DIR/ver"; rm "$FAKE_DIR/late"; fi;;
  "cloudformation list-stack-resources") printf 'AWS::ECS::Cluster\\tAppCluster68CC0559\\txr-staging-AppCluster-abc\\nAWS::ECS::TaskDefinition\\tAppTask786C7957\\tarn:aws:ecs:ca-central-1:1:task-definition/xrstagingAppTask:7\\nAWS::ECS::TaskDefinition\\tAppMigrateF2FDD66B\\tarn:aws:ecs:ca-central-1:1:task-definition/xrstagingAppMigrate:7\\nAWS::Cognito::UserPool\\tAppPoolstaff2F6C69E5\\t${POOL}\\nAWS::Cognito::UserPool\\tAppPoolclients0A1B2C3D\\tca-central-1_Other999\\n';;
  "cloudformation describe-stacks") case "$*" in *AppMigrateSecurityGroup*) echo sg-1;; *AppAppSubnets*) echo subnet-a,subnet-b;; esac;;
  "ecs describe-task-definition") echo '{"family":"xrstagingAppTask","containerDefinitions":[{"name":"studio","image":"x@sha256:1"}],"taskRoleArn":"arn:t","executionRoleArn":"arn:e","networkMode":"awsvpc","requiresCompatibilities":["FARGATE"],"cpu":"1024","memory":"2048","revision":7}';;
  "ecs register-task-definition") echo "arn:aws:ecs:ca-central-1:1:task-definition/xr-staging-wall-owner:1";;
  "ecs run-task") act=""; for a in "$@"; do case "$a" in file://*) act=$(jq -r '.containerOverrides[0].command as $c | ($c | index("--actor")) as $i | if $i then $c[$i + 1] else empty end' "\${a#file://}");; esac; done
    echo "arn:aws:ecs:ca-central-1:1:task/xr-staging-AppCluster-abc/task123\${act:+-$act}";;   # SE-4b: one task per estate person
  "ecs describe-tasks") case "$*" in *lastStatus*) echo STOPPED;; *exitCode*) id=""; prev=""; for a in "$@"; do [ "$prev" = --tasks ] && id="\${a##*/}"; prev="$a"; done
      if [ -f "$FAKE_DIR/exit.$id" ]; then cat "$FAKE_DIR/exit.$id"; else cat "$FAKE_DIR/exit"; fi;; esac;;
  "cognito-idp admin-set-user-password") for a in "$@"; do case "$a" in file://*) jq -r .Password "\${a#file://}" > "$FAKE_DIR/password"; jq -r .Password "\${a#file://}" > "$FAKE_DIR/password.$(jq -r .Username "\${a#file://}")";; esac; done;;
  *) echo "fake aws: unexpected call: $*" >&2; exit 99;;
esac
`); chmodSync(join(fakeBin, "aws"), 0o755);

type Run = { code: number | null; out: string; calls: string; dir: string; st: State };
async function run(name: string, o: { dry?: "0" | "1" | null; exit?: number; secret?: object; door?: Door; st?: State; email?: string; putFails?: boolean; race?: object; late?: number; lateRead?: boolean; kind?: "leaver" | "estate"; firm?: string; exits?: Record<string, number>; estate?: Estate; carry?: string; firmsPatch?: (f: any) => void }): Promise<Run> {
  const dir = join(work, name); mkdirSync(dir);
  // break m2: a run on a copy of the script beside a changed samples/firms.json (the file is read next to the script)
  let at = script;
  if (o.firmsPatch) {
    mkdirSync(join(dir, "copy/tools"), { recursive: true }); mkdirSync(join(dir, "copy/samples"));
    const f = JSON.parse(readFileSync(join(studio, "samples/firms.json"), "utf8")); o.firmsPatch(f);
    writeFileSync(join(dir, "copy/samples/firms.json"), JSON.stringify(f)); at = join(dir, "copy/tools/staging-wall-user.sh"); writeFileSync(at, readFileSync(script));
  }
  writeFileSync(join(dir, "secret.json"), JSON.stringify(o.secret ?? SMOKE)); writeFileSync(join(dir, "exit"), String(o.exit ?? 0)); if (o.putFails) writeFileSync(join(dir, "put-fails"), ""); if (o.race) writeFileSync(join(dir, "race"), JSON.stringify(o.race)); if (o.late) writeFileSync(join(dir, "late"), String(o.late)); if (o.lateRead) writeFileSync(join(dir, "lateread"), "");
  const st: State = o.st ?? { password: null, key: null, lastStep: -1, terms: [randomUUID()], tokens: [], keys32: [] };
  // SE-4b: the passwords staging's pool already holds (an earlier run's AdminSetUserPassword), carried into a later run
  if (o.carry) for (const f of readdirSync(o.carry).filter((n) => n.startsWith("password."))) writeFileSync(join(dir, f), readFileSync(join(o.carry, f)));
  for (const [actor, code] of Object.entries(o.exits ?? {})) writeFileSync(join(dir, `exit.task123-${actor}`), String(code));
  const doors = o.estate ? await fakeEstate(o.estate, dir, st) : await fakeDoors(st, o.door ?? {}, join(dir, "password"));
  const env: NodeJS.ProcessEnv = { PATH: `${fakeBin}:${process.env.PATH}`, HOME: work, FAKE_DIR: dir, STAGING_URL: `http://127.0.0.1:${doors.port}`, WALL_POLL_SECONDS: "0" };
  if (o.dry !== null) env.WALL_DRY_RUN = o.dry ?? "1";
  if (o.email) env.WALL_EMAIL = o.email;
  if (o.kind) env.WALL_KIND = o.kind;
  if (o.firm) env.WALL_FIRM = o.firm;
  const r = await new Promise<{ code: number | null; out: string }>((resolve) => {
    const p = spawn("bash", [at], { env }); let out = "";
    p.stdout.on("data", (c) => (out += c)); p.stderr.on("data", (c) => (out += c));
    p.on("close", (code) => resolve({ code, out }));
  });
  doors.close();
  const calls = existsSync(join(dir, "calls.log")) ? readFileSync(join(dir, "calls.log"), "utf8") : "";
  return { ...r, calls, dir, st };
}
const secretOf = (r: Run) => JSON.parse(readFileSync(join(r.dir, "secret.json"), "utf8")) as Record<string, unknown> & { wall?: { email: string; password: string; totpKey: string } };
const inputs = (r: Run) => (existsSync(join(r.dir, "inputs.list")) ? readFileSync(join(r.dir, "inputs.list"), "utf8").split("\n").filter(Boolean) : []).map((f) => JSON.parse(readFileSync(join(r.dir, f), "utf8")) as Record<string, unknown>);
const overridesOf = (r: Run) => (inputs(r).find((j) => j.containerOverrides) ?? null) as { containerOverrides: { name: string; command: string[] }[] } | null;
const clean = (r: Run, extra: string[] = []) => [SMOKE.password, SMOKE.totpKey, ...(r.st.password ? [r.st.password] : []), ...r.st.keys32, ...r.st.tokens, ...extra].every((s) => !r.out.includes(s));
const st32 = (r: Run, key: string) => r.st.keys32.includes(key);
const writes = (r: Run) => /admin-set-user-password|put-secret-value/.test(r.calls);

// 1. the dry run (the default, no WALL_DRY_RUN at all)
{
  const r = await run("dry", { dry: null });
  const ov = overridesOf(r);
  ok("dry run: exit 0 with the DRY RUN line naming the steps a real run takes", r.code === 0 && /PASS {2}wall: DRY RUN: sample-demo is on staging/.test(r.out) && /No app data and no secret were written/.test(r.out), r.out);
  ok("dry run: nothing written (no AdminSetUserPassword, no PutSecretValue) and the secret unchanged", !writes(r) && JSON.stringify(secretOf(r)) === JSON.stringify(SMOKE), r.calls);
  ok("dry run: the task ran first-owner.ts --accept-in-task --dry-run in the container 'studio' with the stack's staff pool (not the client pool)",
    !!ov && ov.containerOverrides[0]!.name === "studio" && ov.containerOverrides[0]!.command.includes("--dry-run") && ov.containerOverrides[0]!.command.includes("--accept-in-task")
      && ov.containerOverrides[0]!.command[ov.containerOverrides[0]!.command.indexOf("--expect-pool") + 1] === POOL && ov.containerOverrides[0]!.command[ov.containerOverrides[0]!.command.indexOf("--firm") + 1] === "sample-demo", JSON.stringify(ov));
  ok("dry run: the copy was registered under xr-staging-wall-owner from the service's task (AppTask…, not AppMigrate…), and no deregister is tried (review I2: no grant may)",
    /describe-task-definition --task-definition arn:aws:ecs:ca-central-1:1:task-definition\/xrstagingAppTask:7/.test(r.calls) && !/deregister-task-definition/.test(r.calls)
      && inputs(r).some((j) => j.family === "xr-staging-wall-owner" && JSON.stringify(j.containerDefinitions) === '[{"name":"studio","image":"x@sha256:1"}]' && !("revision" in j)), r.calls);
  ok("dry run: the task runs in the stack's cluster on FARGATE with the migration security group and app subnets, no public address",
    /run-task --cluster xr-staging-AppCluster-abc .*--launch-type FARGATE .*subnets=\[subnet-a,subnet-b\],securityGroups=\[sg-1\],assignPublicIp=DISABLED/.test(r.calls), r.calls);
  ok("dry run: prints no secret", clean(r), r.out);
}
{
  const r = await run("dry-gone", { exit: 3 });
  ok("dry run, no such firm on staging (task exit 3): the job ends 3 and says to ask the tech lead, nothing written", r.code === 3 && /not on staging.*ask the tech lead/.test(r.out) && !writes(r), r.out);
}
{
  const r = await run("dry-five", { exit: 5 });
  ok("dry run, sample-demo not on staging yet (task exit 5, STAGING-DEMO-FIRM): exit 0, says a real run adds it through seedDemoFirm, never that it is on staging, nothing written",
    r.code === 0 && /DRY RUN: sample-demo is not on staging yet; a real run \(dry_run false\) first adds it through seedDemoFirm/.test(r.out) && !/sample-demo is on staging/.test(r.out) && !writes(r) && JSON.stringify(secretOf(r)) === JSON.stringify(SMOKE), r.out);
}
{
  const r = await run("real-five", { dry: "0", exit: 5 });
  ok("a real run whose task answers exit 5 (dry run only): the job fails (1), no password set and the secret unchanged", r.code === 1 && /exit 5 \(dry run only\) on a real run/.test(r.out) && !/admin-set-user-password/.test(r.calls) && JSON.stringify(secretOf(r)) === JSON.stringify(SMOKE), r.out);
}
{
  const r = await run("dry-refused", { exit: 2 });
  ok("dry run, the task refused (exit 2): the job fails (1), names the CloudWatch stream, nothing written", r.code === 1 && /refused \(exit 2; its words: CloudWatch \/xr\/staging\/app, stream studio\/studio\/task123\)/.test(r.out) && !writes(r), r.out);
}
{
  const r = await run("dry-four", { exit: 4 });
  ok("dry run, the wall user already on the firm's staff (exit 4): exit 0, says so, nothing written", r.code === 0 && /already on its staff/.test(r.out) && !writes(r), r.out);
}
{
  const r = await run("smoke-email", { email: SMOKE.email });
  ok("WALL_EMAIL the smoke user's own email: refused before any task, nothing written", r.code === 1 && /smoke user's own email/.test(r.out) && !/run-task/.test(r.calls) && !writes(r), r.out);
}
{
  const r = await run("bad-dry", { dry: "yes" as "1" });
  ok("WALL_DRY_RUN other than 1 or 0 is refused (exit 2) before any call", r.code === 2 && r.calls === "", r.out);
}

// 2. a real run, then a second run
const real = await run("real", { dry: "0" });
const wall = secretOf(real).wall;
ok("real run: exit 0; the write proven before any change (the same value put back first), the wall written, then the fresh sign-in last",
  real.code === 0 && /PASS {2}wall: the "wall" field was written/.test(real.out) && (real.calls.match(/put-secret-value/g) ?? []).length === 2
    && real.calls.indexOf("put-secret-value") < real.calls.indexOf("run-task") && /PASS {2}wall: a fresh sign-in.*\n?$/.test(real.out.trim()), real.out);
ok("real run: the password was set through AdminSetUserPassword on the stack's staff pool from a file (Permanent), never on the command line",
  /cognito-idp admin-set-user-password --region ca-central-1 --cli-input-json file:\/\//.test(real.calls) && !!real.st.password && !real.calls.includes(real.st.password), real.calls);
ok("real run: the authenticator was set up through our door (the key it showed), the terms accepted, a fresh sign-in passed",
  /authenticator app was set up/.test(real.out) && /pending terms were accepted/.test(real.out) && /fresh sign-in/.test(real.out) && real.st.terms.length === 0 && real.st.tokens.length === 2, real.out);
ok("real run: the secret keeps the smoke user's fields and holds a wall of the door's key and the set password",
  !!wall && secretOf(real).email === SMOKE.email && secretOf(real).password === SMOKE.password && secretOf(real).totpKey === SMOKE.totpKey
    && wall.email === WALL && wall.password === real.st.password && wall.totpKey === real.st.keys32[0], JSON.stringify(Object.keys(secretOf(real))));
ok("real run: the task ran without --dry-run", !overridesOf(real)!.containerOverrides[0]!.command.includes("--dry-run"));
ok("real run: prints no password, key, token or smoke secret", clean(real), real.out);
{
  real.st.lastStep = -1;   // a later dispatch: the door has used no step of it yet (a fresh step, no clock wait; LR-151)
  const again = await run("again", { dry: "0", secret: secretOf(real), st: real.st });
  ok("a second run: exit 0, the wall already signs in, nothing changed (no task, no password, no write)",
    again.code === 0 && /signs in .*no pending terms.*nothing changed/.test(again.out) && !/run-task|register-task-definition/.test(again.calls) && !writes(again) && JSON.stringify(secretOf(again)) === JSON.stringify(secretOf(real)), again.out + again.calls);
  ok("a second run: prints no secret", clean(again), again.out);
}
{
  const broken = { ...secretOf(real), wall: { ...wall!, password: "Wrong-1aA" } };
  const r = await run("broken", { dry: "0", secret: broken, st: { ...real.st, lastStep: -1 } });
  ok("a wall in the secret that does not sign in: FAIL, nothing written (never overwritten by the job)", r.code === 1 && /does not sign in/.test(r.out) && !writes(r) && !/run-task/.test(r.calls), r.out);
  ok("that FAIL prints neither wall password", clean(r, ["Wrong-1aA"]), r.out);
}
{
  const r = await run("code-first", { dry: "0", door: { codeFirst: true }, exit: 4 });
  ok("the door asks for a code at the first sign-in (an authenticator set up earlier): FAIL, the secret not written",
    r.code === 1 && /not the authenticator set-up/.test(r.out) && JSON.stringify(secretOf(r)) === JSON.stringify(SMOKE), r.out);
}

{
  const other = { ...secretOf(real), wall: { ...wall!, email: "someone-else@sample-other.example.com" } };
  const r = await run("other-wall", { dry: "0", secret: other, st: { ...real.st, terms: [randomUUID()] } });
  ok("break R2-1: a wall in the secret that is not WALL_EMAIL is never signed in nor has terms accepted: FAIL, nothing changed",
    r.code === 1 && /not WALL_EMAIL/.test(r.out) && !writes(r) && !/run-task/.test(r.calls), r.out);
}
// 3. Break B1: a failure after the authenticator is set up keeps the wall (its key); a rerun, dry or real, only reports
//    the pending terms and accepts nothing (Lead 7 on #6561: accepting them is a separate, named run)
{
  const st: State = { password: null, key: null, lastStep: -1, terms: [randomUUID()], tokens: [], keys32: [] };
  const half = await run("half", { dry: "0", door: { termsFail: true }, st });
  const kept = secretOf(half).wall;
  ok("break B1: the terms accept fails after the set-up: exit 1, says the wall is saved, and the secret holds the door's key and the set password",
    half.code === 1 && /the wall is saved: a rerun reports its state/.test(half.out) && !!kept && kept.totpKey === st.keys32[0] && kept.password === st.password && secretOf(half).email === SMOKE.email, half.out);
  ok("break B1: that failure prints no secret", clean(half), half.out);
  half.st.lastStep = -1;   // a later dispatch (as above)
  const dryLeft = await run("half-dry", { dry: "1", secret: secretOf(half), st: half.st });
  ok("break B1: a dry run then signs in, lists the 1 pending terms version as a WARN and writes nothing", dryLeft.code === 0 && /WARN {2}wall: the wall user .* signs in, but has 1 pending terms/.test(dryLeft.out) && !writes(dryLeft) && half.st.terms.length === 1, dryLeft.out);
  half.st.lastStep = -1;   // a later dispatch (as above)
  const finish = await run("half-finish", { dry: "0", secret: secretOf(half), st: half.st });
  ok("Lead 7: a real rerun changes nothing it did not create: the pending terms listed (WARN, a separate named run), none accepted, no task, no password, no secret write",
    finish.code === 0 && /WARN {2}wall: .*1 pending terms.*separate, named run/.test(finish.out) && !/were accepted/.test(finish.out) && half.st.terms.length === 1 && !/run-task|admin-set-user-password|put-secret-value/.test(finish.calls), finish.out + finish.calls);
}
{
  const r = await run("put-refused", { dry: "0", putFails: true });
  ok("break B1: a real run whose secret write is refused stops before any change (no task, no password), naming the grant",
    r.code === 1 && /PutSecretValue was refused before any change.*SmokeStaffWrite/.test(r.out) && !/run-task|admin-set-user-password/.test(r.calls), r.out);
}

// 4. Copilot on #6561, and review R4-I1 (a write that lands AFTER ours is never undone)
{
  const r = await run("late-check", { dry: "0", late: 1 });
  ok("R4-I1: a write that lands just after the check's write is left as it is (never put back over), and the run stops before any change",
    r.code === 1 && /just after this run's check and was left as it is/.test(r.out) && secretOf(r).hand === "later" && (r.calls.match(/put-secret-value/g) ?? []).length === 1 && !/run-task|admin-set-user-password/.test(r.calls), r.out);
}
{
  const r = await run("late-read", { dry: "0", lateRead: true });
  ok("review round 5: a write that lands between the current-version read and the previous-version read is left as it is (ours is then the previous one), and the run stops before any change",
    r.code === 1 && /just after this run's check and was left as it is/.test(r.out) && secretOf(r).hand === "later" && (r.calls.match(/put-secret-value/g) ?? []).length === 1 && !/run-task|admin-set-user-password/.test(r.calls), r.out);
}
{
  const r = await run("late-merge", { dry: "0", late: 2 });
  const s = secretOf(r);
  ok("R4-I1: a write that lands just after the wall's merge and keeps it is left as it is: the wall counts as written, the later edit stays, the run passes",
    r.code === 0 && s.hand === "later" && !!s.wall && s.wall.password === r.st.password && s.email === SMOKE.email && (r.calls.match(/put-secret-value/g) ?? []).length === 2 && /fresh sign-in/.test(r.out), r.out);
}
{
  const r = await run("race", { dry: "0", race: { ...SMOKE, hand: "edit" } });
  ok("Copilot: a write that lands between the read and the probe is put back (the probe never deletes it), and the run stops before any change",
    r.code === 1 && /another write reached .* put back/.test(r.out) && secretOf(r).hand === "edit" && !/run-task|admin-set-user-password/.test(r.calls), r.out);
}
{
  const r = await run("no-password", { dry: "1", secret: { email: SMOKE.email, totpKey: SMOKE.totpKey } });
  ok("Copilot: a secret without the smoke user's password is refused before anything (as deploy-smoke's own guard)", r.code === 1 && /is not the smoke user's object/.test(r.out) && !/run-task/.test(r.calls), r.out);
}
{
  const st2: State = { ...real.st, terms: [randomUUID()], lastStep: -1 };
  const r = await run("other-firm", { dry: "0", secret: secretOf(real), st: st2, door: { firm: "sample-firm" } });
  ok("Copilot: credentials that sign in on another firm are a FAIL before any terms call (nothing accepted, nothing written)",
    r.code === 1 && /not on sample-demo \(GET me names sample-firm\); nothing was accepted/.test(r.out) && st2.terms.length === 1 && !writes(r), r.out);
}

// 5. R15-C4 (QA-1090; Lead 4 on #6509): WALL_KIND=leaver makes the staging walk's leaver, a Case officer of the smoke
//    user's own firm, through tools/staging-member.ts, into the secret's "leaver" field (the smoke fields and any wall kept)
const MANAGE = ["agent/case:read", "agent/staff:manage"];
const WALLED = { ...SMOKE, wall: { email: WALL, password: `W-${randomBytes(9).toString("base64url")}!`, totpKey: base32(randomBytes(20)) } };
{
  const r = await run("leaver-dry", { kind: "leaver", secret: WALLED, door: { smoke: { keys: MANAGE }, member: LEAVER, firm: "sample-firm" } });
  const cmd = overridesOf(r)?.containerOverrides[0].command ?? [];
  ok("R15-C4 leaver dry run: exit 0; the smoke user signed in once and was signed out; the task ran staging-member.ts --accept-in-task --dry-run on the smoke user's firm as the smoke user (its staff id), with the stack's staff pool; nothing written",
    r.code === 0 && /PASS {2}leaver: DRY RUN: the smoke user's firm is on staging/.test(r.out) && /INFO {2}leaver: the smoke user signs in, is on its firm with agent\/staff:manage, and was signed out/.test(r.out)
      && JSON.stringify(cmd.slice(3)) === JSON.stringify(["tools/staging-member.ts", "--accept-in-task", "--firm", "sample-firm", "--email", LEAVER, "--inviter", SMOKE_ID, "--expect-pool", POOL, "--dry-run"])
      && !writes(r) && JSON.stringify(secretOf(r)) === JSON.stringify(WALLED), { out: r.out, cmd });
  ok("R15-C4 leaver dry run: prints no secret (the smoke user's password, key and token, the wall's password)", clean(r, [WALLED.wall.password, WALLED.wall.totpKey]), r.out);
}
{
  const r = await run("leaver-no-manage", { kind: "leaver", dry: "0", door: { smoke: { keys: ["agent/case:read"] }, member: LEAVER } });
  ok("R15-C4 leaver fail: a smoke user without agent/staff:manage stops the job (exit 1) before any task, password or write, naming the key",
    r.code === 1 && /FAIL {2}leaver: the smoke user does not hold agent\/staff:manage/.test(r.out) && !/ecs run-task/.test(r.calls) && !writes(r), r.out);
}
{
  const r = await run("leaver-firm", { kind: "leaver", firm: "sample-demo" });
  ok("R15-C4 leaver: WALL_FIRM is refused with WALL_KIND=leaver (exit 2; the firm is the smoke user's own), before any call", r.code === 2 && /WALL_FIRM is not taken/.test(r.out) && r.calls === "", r.out);
  const k = await run("leaver-kind", { kind: "bogus" as "leaver" });
  ok("R15-C4: WALL_KIND other than wall, leaver or estate is refused (exit 2) before any call", k.code === 2 && /WALL_KIND must be wall, leaver or estate/.test(k.out) && k.calls === "", k.out);
  const same = await run("leaver-is-wall", { kind: "leaver", email: WALL, secret: WALLED, door: { smoke: { keys: MANAGE } } });
  ok("R15-C4 leaver fail: WALL_EMAIL the secret's wall user is refused (the wall and the leaver are two people), nothing written",
    same.code === 1 && /is the secret's wall user/.test(same.out) && !writes(same) && !/ecs run-task/.test(same.calls), same.out);
}
{
  const r = await run("leaver-real", { kind: "leaver", dry: "0", secret: WALLED, door: { smoke: { keys: MANAGE }, member: LEAVER, firm: "sample-firm" } });
  const sec = secretOf(r) as Record<string, unknown> & { leaver?: { email: string; password: string; totpKey: string } };
  const cmd = overridesOf(r)?.containerOverrides[0].command ?? [];
  ok("R15-C4 leaver pass: a real run exits 0; the \"leaver\" field holds the door's key and the set password; the smoke fields and the wall are kept",
    r.code === 0 && sec.leaver?.email === LEAVER && sec.leaver?.password === r.st.password && sec.leaver?.totpKey === r.st.keys32.at(-1)
      && sec.email === SMOKE.email && sec.password === SMOKE.password && sec.totpKey === SMOKE.totpKey && JSON.stringify(sec.wall) === JSON.stringify(WALLED.wall)
      && /PASS {2}leaver: the "leaver" field was written/.test(r.out) && /the next staging-walk run's deactivation step \(R15-C4\) uses it/.test(r.out), r.out);
  ok("R15-C4 leaver pass: the task ran staging-member.ts without --dry-run, as the smoke user", cmd.includes("tools/staging-member.ts") && !cmd.includes("--dry-run") && cmd.includes(SMOKE_ID), cmd);
  ok("R15-C4 leaver pass: prints no password, key, token or smoke secret", clean(r, [WALLED.wall.password, WALLED.wall.totpKey]), r.out);
}

// 6. SE-4b (concept product/screens/SE-4/concept.md §3 (a), (c), §5): WALL_KIND=estate gives each user of sample-firm in
//    samples/firms.json a sign-in through staging-member.ts --attach-in-task, merged as "estate".<actor id>
const FILE_PEOPLE = (JSON.parse(readFileSync(join(studio, "samples/firms.json"), "utf8")) as { firms: { key: string; users: { id: string; email?: string; duties: string[] }[] }[] }).firms.find((f) => f.key === "sample-firm")!.users;
const ROLES: Record<string, string[]> = { "user-R": ["CASE_MANAGER", "OWNER"], "user-O": ["CASE_OFFICER"], "user-T": ["CASE_MANAGER"] };
const addr = (u: { id: string; email?: string }) => (u.email ?? `${u.id}@sample-firm.example.com`).toLowerCase();
const estateOf = (): Estate => ({ people: Object.fromEntries(FILE_PEOPLE.map((u) => [addr(u), { key: null, lastStep: -1, terms: [randomUUID()], roles: ROLES[u.id]! }])) });
const tasksOf = (r: Run) => inputs(r).filter((j) => j.containerOverrides).map((j) => (j as { containerOverrides: { command: string[] }[] }).containerOverrides[0].command);
type Est = { email: string; password: string; totpKey: string };
const estateIn = (r: Run) => ((secretOf(r) as { estate?: Record<string, Est> }).estate ?? {});
ok("SE-4b: the test's people are the file's sample-firm users (user-R, user-O, user-T)", JSON.stringify(FILE_PEOPLE.map((u) => u.id)) === JSON.stringify(Object.keys(ROLES)), FILE_PEOPLE.map((u) => u.id));
{
  const r = await run("estate-dry", { kind: "estate", secret: WALLED, estate: estateOf() });
  const cmds = tasksOf(r);
  ok("SE-4b dry run pass: exit 0; one DRY RUN line per person naming its roles; one attach task per person with --dry-run, its actor and the stack's staff pool",
    r.code === 0 && FILE_PEOPLE.every((u) => r.out.includes(`PASS  estate-${u.id}: DRY RUN: would get a sign-in on sample-firm with roles ${JSON.stringify([...ROLES[u.id]!].sort())}`))
      && cmds.length === 3 && cmds.every((c, i) => c.includes("--attach-in-task") && c.includes("--dry-run") && c[c.indexOf("--actor") + 1] === FILE_PEOPLE[i]!.id && c[c.indexOf("--expect-pool") + 1] === POOL && c[c.indexOf("--firm") + 1] === "sample-firm"),
    { out: r.out, cmds });
  ok("SE-4b dry run: nothing written (no password, no secret write) and the secret unchanged; one task definition copy for the whole run",
    !writes(r) && JSON.stringify(secretOf(r)) === JSON.stringify(WALLED) && (r.calls.match(/register-task-definition/g) ?? []).length === 1, r.calls);
}
{
  const f = await run("estate-firm", { kind: "estate", firm: "sample-demo", estate: estateOf() });
  const e = await run("estate-email", { kind: "estate", email: "x@sample-firm.example.com", estate: estateOf() });
  ok("SE-4b fail: WALL_FIRM or WALL_EMAIL with WALL_KIND=estate is refused (exit 2) before any call", f.code === 2 && e.code === 2 && /not taken with WALL_KIND=estate/.test(f.out) && f.calls === "" && e.calls === "", { f: f.out, e: e.out });
}
{
  // a mixed real run: user-R made; user-O missing on staging (task exit 3, a WARN); user-T made but its Home answers other roles (BR-6 fail)
  const est = estateOf(); est.wrongRoles = { [addr(FILE_PEOPLE[2]!)]: ["OWNER"] };
  const r = await run("estate-mixed", { kind: "estate", dry: "0", secret: WALLED, estate: est, exits: { "user-O": 3 } });
  const e = estateIn(r), sec = secretOf(r);
  ok("SE-4b pass and fail in one run: exit 1; user-R made and merged; user-O a WARN (missing on staging, nothing written for it); user-T merged but FAIL on its roles (BR-6)",
    r.code === 1 && /PASS {2}estate-user-R: a fresh sign-in passed; Home reads sample-firm and its own roles \["CASE_MANAGER","OWNER"\]/.test(r.out)
      && /WARN {2}estate-user-O: missing on staging/.test(r.out) && /FAIL {2}estate-user-T: signed in again, but GET me gave roles \["OWNER"\]/.test(r.out)
      && Object.keys(e).sort().join() === "user-R,user-T" && !existsSync(join(r.dir, "password.user-o@sample-firm.example.com")), r.out);
  ok("SE-4b: the nested merge keeps the smoke fields, the wall and every other person (two people in \"estate\")",
    sec.email === SMOKE.email && sec.password === SMOKE.password && JSON.stringify(sec.wall) === JSON.stringify(WALLED.wall)
      && e["user-R"]!.email === addr(FILE_PEOPLE[0]!) && e["user-R"]!.password === readFileSync(join(r.dir, `password.${addr(FILE_PEOPLE[0]!)}`), "utf8").trim() && st32(r, e["user-R"]!.totpKey), e);
  ok("SE-4b: the making run accepted each made person's pending terms (Sample acceptances)", est.people[addr(FILE_PEOPLE[0]!)]!.terms.length === 0, est.people);
  ok("SE-4b: prints no password, key or token", clean(r, [WALLED.wall.password, WALLED.wall.totpKey, ...Object.values(e).flatMap((x) => [x.password, x.totpKey])]), r.out);
  // the rerun that finishes: user-O now on staging (exit 0); user-T's Home fixed; the door forgets the used steps (a later dispatch)
  delete est.wrongRoles; for (const p of Object.values(est.people)) p.lastStep = -1;
  const again = await run("estate-finish", { kind: "estate", dry: "0", secret: sec, estate: est, carry: r.dir });
  const e2 = estateIn(again), tasks2 = tasksOf(again);
  ok("SE-4b: a rerun finishes the rest: exit 0; user-R and user-T sign in already (no task for them); only user-O's attach task runs and it is merged",
    again.code === 0 && /PASS {2}estate-user-R: signs in already/.test(again.out) && /PASS {2}estate-user-T: signs in already/.test(again.out)
      && tasks2.length === 1 && tasks2[0]![tasks2[0]!.indexOf("--actor") + 1] === "user-O" && Object.keys(e2).sort().join() === "user-O,user-R,user-T"
      && JSON.stringify(e2["user-R"]) === JSON.stringify(e["user-R"]) && JSON.stringify(e2["user-T"]) === JSON.stringify(e["user-T"]), again.out);
  for (const p of Object.values(est.people)) p.lastStep = -1;
  const third = await run("estate-rerun", { kind: "estate", dry: "0", secret: secretOf(again), estate: est, carry: again.dir });
  ok("SE-4b BR-4 pass: a third run changes nothing: exit 0, every person signs in already with its own roles, no task, no password set, no secret write",
    third.code === 0 && FILE_PEOPLE.every((u) => new RegExp(`PASS {2}estate-${u.id}: signs in already`).test(third.out)) && tasksOf(third).length === 0 && !/admin-set-user-password|put-secret-value|run-task|register-task-definition/.test(third.calls)
      && JSON.stringify(secretOf(third)) === JSON.stringify(secretOf(again)), third.out);
  ok("SE-4b: every cloudformation call names the stack xr-staging only (no setting picks another stack)", [r, again, third].every((x) => x.calls.split("\n").filter((l) => l.startsWith("cloudformation")).every((l) => /--stack-name xr-staging( |$)/.test(l))), r.calls);
}
{
  const r = await run("estate-refused", { kind: "estate", dry: "0", secret: SMOKE, estate: estateOf(), exits: { "user-R": 2, "user-O": 2, "user-T": 2 } });
  ok("SE-4b fail: attach tasks that refuse (exit 2) are a FAIL each naming the CloudWatch stream; exit 1; no password set and no person written",
    r.code === 1 && (r.out.match(/FAIL {2}estate-user-[ROT]: the attach task refused \(exit 2; its words: CloudWatch \/xr\/staging\/app, stream studio\/studio\/task123-user-[ROT]\)/g) ?? []).length === 3
      && !/admin-set-user-password/.test(r.calls) && !("estate" in secretOf(r)), r.out);
}
{
  const r = await run("estate-is-smoke", { kind: "estate", dry: "0", secret: { ...SMOKE, email: "representative@sample-firm.example.com" }, estate: estateOf() });
  ok("SE-4b fail: a file person whose address is the secret's smoke user is never one of the estate (FAIL for it, no task for it, nothing written for it)",
    r.code === 1 && /FAIL {2}estate-user-R: its address is the secret's smoke, wall or leaver user/.test(r.out) && !tasksOf(r).some((c) => c.includes("user-R")), r.out);
}
{
  // break M1: an entry there but partial ({email, password}, no key) or not an object: FAIL for that person, nothing changed for it
  const partial = { ...SMOKE, estate: { "user-R": { email: "representative@sample-firm.example.com", password: "hand-typed" }, "user-O": "x" } };
  const r = await run("estate-partial", { kind: "estate", dry: "0", secret: partial, estate: estateOf(), exits: { "user-R": 4, "user-O": 0 } });
  const tasks = tasksOf(r), sec = secretOf(r) as any;
  ok("SE-4b break M1 fail: a partial or malformed \"estate\" entry is a FAIL with nothing changed: no task, no password set, the entry kept as it was; the others go on",
    r.code === 1 && /FAIL {2}estate-user-R: the secret's "estate".user-R is not \{email, password, totpKey\}; nothing changed/.test(r.out) && /FAIL {2}estate-user-O: the secret's "estate".user-O is not/.test(r.out)
      && !tasks.some((c) => c.includes("user-R") || c.includes("user-O")) && !existsSync(join(r.dir, "password.representative@sample-firm.example.com"))
      && JSON.stringify(sec.estate["user-R"]) === JSON.stringify(partial.estate["user-R"]) && sec.estate["user-O"] === "x" && typeof sec.estate["user-T"]?.totpKey === "string", r.out);
}
{
  // break M2 (the wall's R4-I1): another writer edits the secret just after user-R's merge landed (put 2; put 1 is the write proof)
  const r = await run("estate-late", { kind: "estate", dry: "0", secret: SMOKE, estate: estateOf(), late: 2 });
  const sec = secretOf(r) as any;
  ok("SE-4b break M2 pass: a write that lands just after a person's merge and keeps it counts as written: no 'key is lost', the fresh sign-in and roles run, the later edit stays, exit 0",
    r.code === 0 && !/key is lost/.test(r.out) && /PASS {2}estate-user-R: a fresh sign-in passed/.test(r.out) && sec.hand === "later" && Object.keys(sec.estate).sort().join() === "user-O,user-R,user-T", r.out);
}
{
  // break r2-m1: a value holding a line break, one of whose lines matches the guard, is still refused (the whole value is checked)
  const r = await run("estate-newline", { kind: "estate", dry: "1", secret: SMOKE, estate: estateOf(), exits: { "user-A\nx y": 0 },
    firmsPatch: (f: any) => { const u = f.firms.find((x: any) => x.key === "sample-firm").users; u[0].id = "user-A\nx y"; u[1].email = "b@sample-firm.example.com\n\"evil"; } });
  ok("SE-4b break r2-m1 fail: an actor id or an address holding a line break is a FAIL for that person (no task for either); the other still runs",
    r.code === 1 && /FAIL {2}estate-user-A\nx y: its actor id is not 1-17/.test(r.out) && /its address is not a plain one/.test(r.out) && tasksOf(r).length === 1, r.out);
}
{
  // review I-4 (break B1 for estate): the secret write is proven before any change; refused, nothing is made
  const r = await run("estate-put-refused", { kind: "estate", dry: "0", secret: SMOKE, estate: estateOf(), putFails: true });
  ok("SE-4b review I-4 fail: a refused secret write stops the estate run before any change: exit 1, no task, no task definition copy, no password set",
    r.code === 1 && /could not be written before any change/.test(r.out) && !/run-task|register-task-definition|admin-set-user-password/.test(r.calls) && !("estate" in secretOf(r)), r.out);
}
{
  // break m2: an actor id the task's started-by cannot carry is a per-person FAIL, never the whole job's end
  const r = await run("estate-actor", { kind: "estate", dry: "1", secret: SMOKE, estate: estateOf(), firmsPatch: (f: any) => { f.firms.find((x: any) => x.key === "sample-firm").users[0].id = "user-with-a-much-too-long-id"; } });
  ok("SE-4b break m2 fail: an actor id longer than 17 characters is a FAIL for that person (no task for it); the others still run",
    r.code === 1 && /FAIL {2}estate-user-with-a-much-too-long-id: its actor id is not 1-17/.test(r.out) && tasksOf(r).length === 2, r.out);
}

rmSync(work, { recursive: true, force: true });
process.exit(summary() ? 1 : 0);
