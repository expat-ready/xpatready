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
//   * B3 STAGING-FIRM-BY-HAND (Lead 9, option (b)): WALL_KIND=film1 makes only the Film 1 firm's Owner login, named by
//     WALL_FIRM and WALL_EMAIL (required, no default, never printed), never adding a firm (section 6); the workflow's
//     own guard steps for kind film1 (inputs firm_key and owner_email: in no env: block, read from the event, masked
//     first, validated, then kept in $GITHUB_ENV; REVIEW-7614) (section 7).
// No server, no database, no AWS call, no model call (US$0). A later dispatch is modelled by the door forgetting its used step, never by waiting for the clock.
//   tsx studio/tests/check_staging_wall_user_job.ts
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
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
  "ecs run-task") echo "arn:aws:ecs:ca-central-1:1:task/xr-staging-AppCluster-abc/task123";;
  "ecs describe-tasks") case "$*" in *lastStatus*) echo STOPPED;; *exitCode*) cat "$FAKE_DIR/exit";; esac;;
  "cognito-idp admin-set-user-password") for a in "$@"; do case "$a" in file://*) jq -r .Password "\${a#file://}" > "$FAKE_DIR/password";; esac; done;;
  *) echo "fake aws: unexpected call: $*" >&2; exit 99;;
esac
`); chmodSync(join(fakeBin, "aws"), 0o755);

type Run = { code: number | null; out: string; calls: string; dir: string; st: State };
async function run(name: string, o: { dry?: "0" | "1" | null; exit?: number; secret?: object; door?: Door; st?: State; email?: string; putFails?: boolean; race?: object; late?: number; lateRead?: boolean; kind?: "leaver" | "film1"; firm?: string; name?: string }): Promise<Run> {
  const dir = join(work, name); mkdirSync(dir);
  writeFileSync(join(dir, "secret.json"), JSON.stringify(o.secret ?? SMOKE)); writeFileSync(join(dir, "exit"), String(o.exit ?? 0)); if (o.putFails) writeFileSync(join(dir, "put-fails"), ""); if (o.race) writeFileSync(join(dir, "race"), JSON.stringify(o.race)); if (o.late) writeFileSync(join(dir, "late"), String(o.late)); if (o.lateRead) writeFileSync(join(dir, "lateread"), "");
  const st: State = o.st ?? { password: null, key: null, lastStep: -1, terms: [randomUUID()], tokens: [], keys32: [] };
  const doors = await fakeDoors(st, o.door ?? {}, join(dir, "password"));
  const env: NodeJS.ProcessEnv = { PATH: `${fakeBin}:${process.env.PATH}`, HOME: work, FAKE_DIR: dir, STAGING_URL: `http://127.0.0.1:${doors.port}`, WALL_POLL_SECONDS: "0" };
  if (o.dry !== null) env.WALL_DRY_RUN = o.dry ?? "1";
  if (o.email) env.WALL_EMAIL = o.email;
  if (o.kind) env.WALL_KIND = o.kind;
  if (o.firm) env.WALL_FIRM = o.firm;
  if (o.name) env.WALL_NAME = o.name;
  const r = await new Promise<{ code: number | null; out: string }>((resolve) => {
    const p = spawn("bash", [script], { env }); let out = "";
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
  ok("R15-C4, B3: WALL_KIND other than wall, leaver or film1 is refused (exit 2) before any call", k.code === 2 && /WALL_KIND must be wall, leaver or film1/.test(k.out) && k.calls === "", k.out);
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

// 6. B3 STAGING-FIRM-BY-HAND (Lead 9, 17 Dec 19:4x IST, option (b)): WALL_KIND=film1, the Film 1 firm's Owner login
//    only, merged as {"film1": {...}} into the same secret; the firm is never added by this kind
const FILM_FIRM = "film-firm", FILM_OWNER = "owner@film-firm.example.com";
const BOTH = { ...WALLED, leaver: { email: LEAVER, password: `L-${randomBytes(9).toString("base64url")}!`, totpKey: base32(randomBytes(20)) } };
{
  const noFirm = await run("film1-no-firm", { kind: "film1", email: FILM_OWNER });
  ok("B3 film1: no WALL_FIRM is refused (exit 2) before any call", noFirm.code === 2 && /WALL_FIRM is required with WALL_KIND=film1/.test(noFirm.out) && noFirm.calls === "", noFirm.out);
  const noEmail = await run("film1-no-email", { kind: "film1", firm: FILM_FIRM });
  ok("B3 film1: no WALL_EMAIL is refused (exit 2) before any call (no Sample default address)", noEmail.code === 2 && /WALL_EMAIL is required with WALL_KIND=film1/.test(noEmail.out) && noEmail.calls === "", noEmail.out);
  const demo = await run("film1-demo", { kind: "film1", firm: "sample-demo", email: FILM_OWNER });
  ok("B3 film1: WALL_FIRM sample-demo is refused (exit 2) before any call (this kind never seeds a firm)", demo.code === 2 && /sample-demo is refused with WALL_KIND=film1/.test(demo.out) && demo.calls === "", demo.out);
  // STAGING-WALL-USER-ONE-LINE (Lead 11 on #7614): grep matched line by line, so a value with a line break passed when one line was valid
  const lfFirm = await run("film1-lf-firm", { kind: "film1", firm: `${FILM_FIRM}\nBASH_ENV=/tmp/x`, email: FILM_OWNER });
  const crEmail = await run("film1-cr-email", { kind: "film1", firm: FILM_FIRM, email: `${FILM_OWNER}\rinjected-line` });
  ok("ONE-LINE script: a WALL_FIRM with an LF or a WALL_EMAIL with a CR is refused (exit 2) before any call, printing neither value",
    [lfFirm, crEmail].every((x) => x.code === 2 && /WALL_FIRM and WALL_EMAIL must be one line/.test(x.out) && x.calls === "" && !x.out.includes("BASH_ENV") && !x.out.includes("injected-line") && !x.out.includes(FILM_FIRM) && !x.out.includes(FILM_OWNER)),
    `${lfFirm.code} ${lfFirm.out} | ${crEmail.code} ${crEmail.out}`);
  const named = await run("film1-named", { kind: "film1", firm: FILM_FIRM, email: FILM_OWNER, name: "Film Owner" });
  ok("B3 film1: WALL_NAME is refused (exit 2) before any call (the walk sets the Owner's name on screen)", named.code === 2 && /WALL_NAME is not taken with WALL_KIND=film1/.test(named.out) && named.calls === "", named.out);
  const isWall = await run("film1-is-wall", { kind: "film1", firm: FILM_FIRM, email: WALL, secret: BOTH });
  const isLeaver = await run("film1-is-leaver", { kind: "film1", firm: FILM_FIRM, email: LEAVER, secret: BOTH });
  ok("B3 film1: WALL_EMAIL the secret's wall or leaver is refused before any task, nothing written",
    isWall.code === 1 && /is the secret's wall user/.test(isWall.out) && isLeaver.code === 1 && /is the secret's leaver user/.test(isLeaver.out)
      && !/ecs run-task/.test(isWall.calls + isLeaver.calls) && !writes(isWall) && !writes(isLeaver), isWall.out + isLeaver.out);
}
{
  const r = await run("film1-dry", { kind: "film1", firm: FILM_FIRM, email: FILM_OWNER, secret: BOTH, door: { member: FILM_OWNER, firm: FILM_FIRM } });
  const cmd = overridesOf(r)?.containerOverrides[0].command ?? [];
  ok("B3 film1 dry run (the default): exit 0; the task ran first-owner.ts --accept-in-task --dry-run on WALL_FIRM with WALL_EMAIL and the stack's staff pool, no --name; nothing written",
    r.code === 0 && /PASS {2}film1: DRY RUN: the Film 1 firm is on staging/.test(r.out) && /write the "film1" field/.test(r.out)
      && JSON.stringify(cmd.slice(3)) === JSON.stringify(["tools/first-owner.ts", "--accept-in-task", "--firm", FILM_FIRM, "--email", FILM_OWNER, "--expect-pool", POOL, "--dry-run"])
      && !writes(r) && JSON.stringify(secretOf(r)) === JSON.stringify(BOTH), { out: r.out, cmd });
  ok("B3 film1 dry run: prints no secret, and neither the firm key nor the Owner's email", clean(r, [BOTH.wall.password, BOTH.wall.totpKey, BOTH.leaver.password, BOTH.leaver.totpKey, FILM_FIRM, FILM_OWNER]), r.out);
}
{
  const gone = await run("film1-gone", { kind: "film1", firm: FILM_FIRM, email: FILM_OWNER, exit: 3 });
  ok("B3 film1: the Film 1 firm not on staging (task exit 3): the job ends 3, says this kind adds no firm and to ask the tech lead, nothing written, the key not printed",
    gone.code === 3 && /the Film 1 firm is not on staging, and the film1 kind adds no firm/.test(gone.out) && !gone.out.includes(FILM_FIRM) && /ask the tech lead/.test(gone.out) && !writes(gone), gone.out);
  const five = await run("film1-five", { kind: "film1", firm: FILM_FIRM, email: FILM_OWNER, exit: 5 });
  ok("B3 film1: a task exit 5 (sample-demo's seeding answer) is a failure for this kind, never a pass, nothing written", five.code === 1 && !/PASS/.test(five.out) && !writes(five), five.out);
  const refused = await run("film1-refused", { kind: "film1", firm: FILM_FIRM, email: FILM_OWNER, exit: 2 });
  ok("B3 film1: the task refused (exit 2, e.g. a staff member has signed in): the job fails (1), names the stream, nothing written",
    refused.code === 1 && /first-Owner task refused \(exit 2; its words: CloudWatch/.test(refused.out) && !writes(refused), refused.out);
}
{
  const r = await run("film1-real", { kind: "film1", dry: "0", firm: FILM_FIRM, email: FILM_OWNER, secret: BOTH, door: { member: FILM_OWNER, firm: FILM_FIRM } });
  const sec = secretOf(r) as Record<string, unknown> & { film1?: { email: string; password: string; totpKey: string } };
  ok("B3 film1 pass: a real run exits 0; the \"film1\" field holds the door's key and the set password; the smoke fields, the wall and the leaver are kept",
    r.code === 0 && sec.film1?.email === FILM_OWNER && sec.film1?.password === r.st.password && sec.film1?.totpKey === r.st.keys32.at(-1)
      && sec.email === SMOKE.email && sec.password === SMOKE.password && sec.totpKey === SMOKE.totpKey
      && JSON.stringify(sec.wall) === JSON.stringify(BOTH.wall) && JSON.stringify(sec.leaver) === JSON.stringify(BOTH.leaver)
      && /PASS {2}film1: the "film1" field was written/.test(r.out) && /the B3 walk \(tests\/staging\/firm_by_hand.ts\) signs in with it/.test(r.out), r.out);
  ok("B3 film1 pass: the task ran first-owner.ts without --dry-run", (overridesOf(r)?.containerOverrides[0].command ?? []).includes("tools/first-owner.ts") && !(overridesOf(r)?.containerOverrides[0].command ?? ["--dry-run"]).includes("--dry-run"));
  ok("B3 film1 pass: prints no password, key, token or other secret, and neither the firm key nor the Owner's email", clean(r, [BOTH.wall.password, BOTH.wall.totpKey, BOTH.leaver.password, BOTH.leaver.totpKey, FILM_FIRM, FILM_OWNER]), r.out);
  r.st.lastStep = -1;   // a later dispatch (as above)
  const again = await run("film1-again", { kind: "film1", dry: "0", firm: FILM_FIRM, email: FILM_OWNER, secret: sec, st: r.st, door: { member: FILM_OWNER, firm: FILM_FIRM } });
  ok("B3 film1: a second run changes nothing (no task, no password, no write)", again.code === 0 && /nothing changed/.test(again.out) && !/run-task/.test(again.calls) && !writes(again), again.out);
  const elsewhere = await run("film1-other-firm", { kind: "film1", dry: "0", firm: FILM_FIRM, email: FILM_OWNER, secret: sec, st: { ...r.st, lastStep: -1 }, door: { member: FILM_OWNER, firm: "some-other-firm" } });
  ok("B3 film1: a film1 login that signs in on another firm is a FAIL that names neither firm key", elsewhere.code === 1 && /not on the Film 1 firm \(GET me names another firm\)/.test(elsewhere.out) && !elsewhere.out.includes(FILM_FIRM) && !elsewhere.out.includes("some-other-firm"), elsewhere.out);
}

// 7. B3 (Lead 9, 20:1x IST): the workflow's own guard steps for kind film1, run as GitHub runs them (bash -e, the
//    inputs in env), with a fake gh that reports no busy run: firm_key and owner_email required, validated, masked first
{
  const wf = readFileSync(join(studio, "../../../../.github/workflows/staging-wall-user.yml"), "utf8");
  const steps = [...wf.matchAll(/^ {6}- name: (.+)\n {8}run: \|\n((?: {10}.*\n|\n)+)/gm)].map((m) => ({ name: m[1]!, body: m[2]!.replace(/^ {10}/gm, "") }));
  const guard = steps.filter((x) => /^main only|^no staging deploy/.test(x.name)).map((x) => x.body).join("\n");
  ok("B3 workflow: kind film1 is offered, with the inputs firm_key and owner_email (no default) and no name input",
    /options: \[wall, leaver, film1\]/.test(wf) && /^ {6}firm_key:\n/m.test(wf) && /^ {6}owner_email:\n/m.test(wf) && !/^ {6}(firm|email|name|owner_name):\n/m.test(wf)
      && !/firm_key:\n(?: {8}.*\n)*? {8}default:/.test(wf) && !/owner_email:\n(?: {8}.*\n)*? {8}default:/.test(wf) && steps.length >= 3, wf.slice(0, 400));
  // REVIEW-7614 item 2: GitHub prints a step's env: block in its log header before the step runs, so no env: block
  // (workflow, job or step) may name the two inputs; nor may any expression ${{ inputs.firm_key / owner_email }}
  const envBlocks = [...wf.matchAll(/^( *)env:\n((?:\1 {2}.*\n)+)/gm)].map((m) => m[2]!);
  ok("REVIEW-7614: no env: block names firm_key, owner_email or FILM_FIRM / FILM_EMAIL, and no ${{ }} expression reads those inputs",
    envBlocks.length >= 1 && envBlocks.every((b) => !/firm_key|owner_email|FILM_FIRM|FILM_EMAIL/.test(b)) && !/\$\{\{[^}]*inputs\.(firm_key|owner_email)/.test(wf)
      && /jq -r '\.inputs\.firm_key \/\/ ""' "\$GITHUB_EVENT_PATH"/.test(wf) && /jq -r '\.inputs\.owner_email \/\/ ""' "\$GITHUB_EVENT_PATH"/.test(wf), envBlocks);
  const gh = join(work, "ghbin"); mkdirSync(gh); writeFileSync(join(gh, "gh"), "#!/usr/bin/env bash\necho 0\n"); chmodSync(join(gh, "gh"), 0o755);
  let gi = 0;
  const guardRun = (kind: string, firm: string, email: string) => {
    const ev = join(work, `event-${++gi}.json`), genv = join(work, `github-env-${gi}`);
    writeFileSync(ev, JSON.stringify({ inputs: { dry_run: "true", kind, ...(firm ? { firm_key: firm } : {}), ...(email ? { owner_email: email } : {}) } })); writeFileSync(genv, "");
    const env = { PATH: `${gh}:${process.env.PATH}`, GITHUB_REF: "refs/heads/main", GITHUB_REPOSITORY: "expat-ready/xpatready", STAGING_URL: "https://staging.example", ROLE_ARN: "arn:aws:iam::1:role/r", WALL_KIND: kind, GITHUB_EVENT_PATH: ev, GITHUB_ENV: genv };
    try { return { code: 0, out: execFileSync("bash", ["-e", "-c", guard], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }), kept: readFileSync(genv, "utf8") }; }
    catch (e) { const x = e as { status: number; stdout: string; stderr: string }; return { code: x.status, out: `${x.stdout}${x.stderr}`, kept: readFileSync(genv, "utf8") }; }
  };
  const shown = (out: string, ...v: string[]) => out.split("\n").filter((l) => !l.startsWith("::add-mask::")).some((l) => v.some((s) => l.includes(s)));
  const good = guardRun("film1", FILM_FIRM, FILM_OWNER);
  ok("B3 workflow guard: film1 with a valid firm_key and owner_email (read from the event) passes, masking both first, printing neither elsewhere, and only then keeps them in $GITHUB_ENV",
    good.code === 0 && good.out.startsWith(`::add-mask::${FILM_FIRM}\n::add-mask::${FILM_OWNER}\n`) && !shown(good.out, FILM_FIRM, FILM_OWNER)
      && good.kept === `FILM_FIRM=${FILM_FIRM}\nFILM_EMAIL=${FILM_OWNER}\n`, good);
  const plain = guardRun("wall", "", "");
  ok("B3 workflow guard: kind wall without the film1 inputs passes and keeps nothing in $GITHUB_ENV", plain.code === 0 && plain.kept === "", plain);
  const cases: [string, string, string, RegExp][] = [
    ["film1", "", FILM_OWNER, /needs the inputs firm_key and owner_email/], ["film1", FILM_FIRM, "", /needs the inputs firm_key and owner_email/],
    ["film1", "Bad Key!", FILM_OWNER, /firm_key must be a firm key/], ["film1", "sample-demo", FILM_OWNER, /may not be the Sample firm/],
    ["film1", FILM_FIRM, "not-an-email", /owner_email must be a plain email address/], ["wall", FILM_FIRM, "", /for kind film1 only/], ["leaver", "", FILM_OWNER, /for kind film1 only/],
  ];
  const bad = cases.map(([k, f, e, re]) => ({ k, f, e, r: guardRun(k, f, e), re }));
  ok("B3 workflow guard: missing, malformed or Sample firm_key, a malformed owner_email, and film1 inputs on another kind are each refused (exit 1) with their own words, printing no value",
    bad.every((b) => b.r.code === 1 && b.re.test(b.r.out) && !shown(b.r.out, ...[b.f, b.e].filter((v) => v.length > 3)) && b.r.kept === ""), bad.map((b) => `${b.k} ${b.r.code} ${b.r.out}`).join(" | "));
  // STAGING-WALL-USER-ONE-LINE (Lead 11 on #7614): grep matched line by line, so `good<LF>BASH_ENV=/tmp/x` passed and its second
  // line became a $GITHUB_ENV variable for the steps holding the AWS credentials; a mask also covers one line only
  for (const [input, br] of [["firm_key", "LF"], ["firm_key", "CR"], ["owner_email", "LF"], ["owner_email", "CR"]] as const) {
    const sep = br === "LF" ? "\n" : "\r", extra = "BASH_ENV=/tmp/x";
    const f = input === "firm_key" ? `${FILM_FIRM}${sep}${extra}` : FILM_FIRM, e = input === "owner_email" ? `${FILM_OWNER}${sep}${extra}` : FILM_OWNER;
    const r = guardRun("film1", f, e);
    ok(`ONE-LINE workflow guard: a ${input} with a ${br} is refused (exit 1, "must be one line"), nothing is kept in $GITHUB_ENV, and neither value is printed outside a mask line`,
      r.code === 1 && /::error::firm_key and owner_email must be one line/.test(r.out) && r.kept === "" && !shown(r.out, FILM_FIRM, FILM_OWNER, extra), r);
  }
}

rmSync(work, { recursive: true, force: true });
process.exit(summary() ? 1 : 0);
