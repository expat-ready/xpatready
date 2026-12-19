// STAGING-RESET-PROVINCIAL (R1.1): the staging reset (tools/staging-reset.ts) loaded none of the five provincial streams
// on staging (run 49305975887: "Simulated people work only on a local copy", ACTOR_HEADER_REFUSED, core.ts
// refuseActorHeader) because its calls named simulated people in `x-actor`. It now acts as staging's three real Sample
// content staff (their sessions as `x-system-session`, the Studio door's header) and the refusal stays. One pass and one
// fail per rule:
//   1. the reset's source sends no `x-actor` header at all (fails on main: its loopbackCall set one);
//   2. its calls, made against a recording server, carry the acting person's session and never `x-actor`: the author's
//      for user-A (and a call naming nobody), the reviewer's for user-C, the approver's for user-B; anybody else is
//      refused before any request leaves;
//   3. the sessions the job hands over are read whole or refused in words (none, not JSON, one missing, one shared, a
//      value that is not a token), and the refusal never echoes a value;
//   4. with no sessions the streams step fails in its own words before the service's server starts (never a fallback to
//      a simulated person);
//   5. the sessions end: endContentSessions ends exactly the three Sample content staff's sessions;
//   6. the simulated header stays refused off a local copy: with PLATFORM_ENVIRONMENT=test (every setting made by this
//      run), core.ts refuseActorHeader refuses `x-actor` on a Studio route 401 ACTOR_HEADER_REFUSED, and leaves a request
//      carrying our staff's session to the Studio door;
//   7. the job (tools/staging-reset-task.sh) signs the same three people in, hands their sessions over in the task's
//      environment on a real reset only, never a dry run or a Stripe set-up (never its command line), and its authenticator helpers are the content-staff
//      job's own (tests/check_staging_content_staff_job.ts checks those against the app's totp());
//   8. (review I1 on #7521) the job itself, run with a stub `aws` (no AWS account): the task it starts gets
//      --expect-role = the service task definition's own role (the sign-in loop must not overwrite it), the three
//      people's distinct sessions in its environment on a real run, and nothing but the command on a dry run.
// Mutation (named in the PR): put back `"x-actor": actor` in callHeaders → checks 1 and 2 fail.
// No database, no AWS account, no network beyond 127.0.0.1, no model call, US$0.
//   tsx --tsconfig api/tsconfig.json tests/check_staging_reset_actor.ts
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer, type IncomingHttpHeaders } from "node:http";
import { join } from "node:path";

// The settings of staging (the test environment, every value made by this run) before any app module loads: the app
// reads its settings once (settings.ts platformConfig).
const rand = (k: number) => randomBytes(k).toString("hex").slice(0, k);
Object.assign(process.env, {
  PLATFORM_ENVIRONMENT: "test", PLATFORM_COGNITO_USER_POOL_ID: `ca-central-1_${rand(9)}`, PLATFORM_COGNITO_CLIENT_ID: rand(26),
  PLATFORM_STRIPE_SECRET_KEY: ["sk", "test", rand(32)].join("_"), PLATFORM_STRIPE_WEBHOOK_SECRET: ["whsec", rand(32)].join("_"),
  PLATFORM_SES_REGION: "ca-central-1", PLATFORM_SES_SENDER: "no-reply@sample.example", PLATFORM_BOLDSIGN_API_KEY: rand(40),
  PLATFORM_ZOOM_CLIENT_ID: rand(22), PLATFORM_ZOOM_CLIENT_SECRET: rand(32), PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN: rand(22),
  PLATFORM_SECRET_BOX_KEYS: `1:${randomBytes(32).toString("base64")}`, PLATFORM_SECRET_BOX_KEY_VERSION: "1", PLATFORM_FILES: "local",
  DATABASE_URL: "postgresql://nobody@127.0.0.1:1/none",   // never opened by this check
});
const reset = await import("../tools/staging-reset.ts");
const STUDIO = join(import.meta.dirname, "..");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };

// ---- 1. no x-actor header in the reset's source ----
const src = readFileSync(join(STUDIO, "tools", "staging-reset.ts"), "utf8");
ok("1. the staging reset sends no x-actor header (no `\"x-actor\":` key, no setHeader of it)", !/["'`]x-actor["'`]\s*[:\]]/i.test(src) && !/setHeader\(\s*["'`]x-actor/i.test(src));

const { sessionCall, callHeaders, contentSessionsOf, endContentSessions, realSteps, CONTENT_ROLE_OF, CONTENT_EMAIL_OF, SESSIONS_ENV } = reset as Partial<typeof reset>;
if (!sessionCall || !callHeaders || !contentSessionsOf || !endContentSessions || !realSteps || !CONTENT_ROLE_OF || !CONTENT_EMAIL_OF || !SESSIONS_ENV) {
  ok("the reset acts as the content staff (sessionCall, contentSessionsOf, endContentSessions exported)", false, "missing: the reset still calls as simulated people");
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(1);
}

const tok = () => [randomBytes(12), randomBytes(24), randomBytes(16)].map((b) => b.toString("base64url")).join(".");
const sessions = { author: tok(), reviewer: tok(), approver: tok() };

// ---- 2. calls against a recording server ----
const seen: IncomingHttpHeaders[] = [];
const server = createServer((req, res) => { seen.push(req.headers); req.resume(); req.on("end", () => { res.setHeader("content-type", "application/json"); res.end("{\"ok\":true}"); }); });
await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
const port = (server.address() as { port: number }).port;
try {
  const call = sessionCall(port, sessions);
  for (const [actor, role] of [["user-A", "author"], ["user-C", "reviewer"], ["user-B", "approver"], [undefined, "author"]] as const) {
    seen.length = 0;
    const r = await call("POST", "/program-nodes", { kind: "STREAM" }, actor);
    const h = seen[0] ?? {};
    ok(`2. a call as ${actor ?? "nobody named"} carries the ${role}'s session and no x-actor`, r.status === 200 && h["x-system-session"] === sessions[role] && h["x-actor"] === undefined && h["x-staff-session"] === undefined, { status: r.status, keys: Object.keys(h) });
  }
  seen.length = 0;
  let threw = "";
  try { await call("GET", "/library/changes", undefined, "user-D"); } catch (e) { threw = e instanceof Error ? e.message : String(e); }
  ok("2. a call as anybody else (user-D) is refused before any request leaves", /none of the three Sample content staff/.test(threw) && seen.length === 0, { threw, sent: seen.length });
  ok("2. every simulated person the stream loader names maps to one content role", JSON.stringify(CONTENT_ROLE_OF) === JSON.stringify({ "user-A": "author", "user-C": "reviewer", "user-B": "approver" })
    && /const AUTHOR = "user-A", REVIEWER = "user-C", APPROVER = "user-B";/.test(readFileSync(join(STUDIO, "tools", "provincial-streams-load.ts"), "utf8")));
} finally { server.close(); }

// ---- 3. the handed-over sessions ----
const good = contentSessionsOf(JSON.stringify(sessions));
ok("3. three signed-in sessions are read whole", typeof good === "object" && good.author === sessions.author && good.reviewer === sessions.reviewer && good.approver === sessions.approver);
for (const [name, raw] of [
  ["none", undefined], ["empty", ""], ["not JSON", "{author:"], ["the approver missing", JSON.stringify({ author: sessions.author, reviewer: sessions.reviewer })],
  ["one session for two people", JSON.stringify({ ...sessions, reviewer: sessions.author })], ["a value that is not a token", JSON.stringify({ ...sessions, author: "user-A" })],
] as const) {
  const r = contentSessionsOf(raw);
  ok(`3. refused in words: ${name}`, typeof r === "string" && r.length > 10 && !Object.values(sessions).some((t) => r.includes(t)), r);
}

// ---- 4. no sessions: the streams step fails before the server starts ----
let words = "";
const t0 = Date.now();
try { await realSteps({} as never, "", "no content staff sessions were given (test)").streams(); } catch (e) { words = e instanceof Error ? e.message : String(e); }
ok("4. with no sessions the streams step fails in its own words, at once (no server, no simulated person)", words === "no content staff sessions were given (test)" && Date.now() - t0 < 2_000, words);

// ---- 5. the sessions end ----
const updates: unknown[] = [];
const n = await endContentSessions({ platSystemStaff: { updateMany: (async (a: unknown) => { updates.push(a); return { count: 3 }; }) as never } }, new Date("2026-12-17T03:00:00Z"));
const u = updates[0] as { where?: { email?: { in?: string[] } }; data?: { sessionsEndedAt?: Date } } | undefined;
ok("5. endContentSessions ends the three Sample content staff's sessions, and no one else's", n === 3 && updates.length === 1
  && JSON.stringify([...(u?.where?.email?.in ?? [])].sort()) === JSON.stringify(["content.approver.sample@expatready.example.com", "content.author.sample@expatready.example.com", "content.reviewer.sample@expatready.example.com"])
  && u?.data?.sessionsEndedAt?.toISOString() === "2026-12-17T03:00:00.000Z", updates);
const { SAMPLE_SYSTEM_STAFF } = await import("../api/src/platform/system-identity/sample-staff.ts");
ok("5. the three emails are sample-staff.ts's content author, reviewer and approver", (["author", "reviewer", "approver"] as const).every((r) => SAMPLE_SYSTEM_STAFF.some((p) => p.email === CONTENT_EMAIL_OF[r] && p.role === `platform-content-${r}`)));

// ---- 6. the simulated header stays refused off a local copy ----
const { refuseActorHeader } = await import("../api/src/core.ts");
const { offLocal } = await import("../api/src/demo-off.ts");
ok("6. setup: these settings load as the test environment (off a local copy)", offLocal());
const refusal = (headers: Record<string, string>, path: string) => { try { refuseActorHeader(headers, path); return null; } catch (e) { const x = e as { getStatus?: () => number; getResponse?: () => unknown }; return { status: x.getStatus?.(), body: x.getResponse?.() as { code?: string } }; } };
for (const path of ["/api/program-nodes", "/api/combinations", "/api/library/changes"]) {
  const r = refusal({ "x-actor": "user-A" }, path);
  ok(`6. x-actor on ${path} is refused 401 ACTOR_HEADER_REFUSED on staging`, r?.status === 401 && r.body?.code === "ACTOR_HEADER_REFUSED", r);
}
ok("6. a call carrying our staff's session (as the reset's) is left to the Studio door", refusal({ "x-system-session": sessions.author }, "/api/program-nodes") === null);

// ---- 7. the job ----
const sh = readFileSync(join(STUDIO, "tools", "staging-reset-task.sh"), "utf8");
const people = /^PEOPLE="([^"]+)"/m.exec(sh)?.[1].split(" ").map((p) => p.split("=")) ?? [];
ok("7. the job signs in the same three people, by role", JSON.stringify(Object.fromEntries(people)) === JSON.stringify(CONTENT_EMAIL_OF), people);
const cmdLine = /^cmd=.*$/m.exec(sh)?.[0] ?? "";
ok("7. the sessions reach the task in its environment, never its command line", cmdLine.includes("tools/staging-reset.ts") && !/session/i.test(cmdLine)
  && sh.includes(`environment: [{name: "${SESSIONS_ENV}"`) && /if \$dry == 1 or \$stripe == 1 then \{\} else \{environment:/.test(sh));   // TRIAL-START staging part: a Stripe set-up run gets no session either
ok("7. the job reads the content staff's sign-ins from their own secret and the stack's own-staff pool", sh.includes('SECRET_ID="xr/staging/CONTENT_STAFF"') && /AppPoolownstaff/.test(sh) && sh.includes("PLATFORM_SYSTEM_COGNITO_CLIENT_ID"));
const content = readFileSync(join(STUDIO, "tools", "staging-content-staff.sh"), "utf8");
const fn = (s: string, name: string) => { const i = s.indexOf(`\n${name}() {`); return i < 0 ? null : s.slice(i, s.indexOf("\n}", i) + 2); };
ok("7. its authenticator helpers (b32hex, hmac_sha1, totp) are the content-staff job's own", ["hexbin", "b32hex", "hmac_sha1", "totp"].every((f) => fn(sh, f) !== null && fn(sh, f) === fn(content, f)));
ok("7. no token is printed: each is masked and kept in files under a private temp folder", sh.includes("umask 077") && /mask "\$\(cat "\$TMP\/tok"\)"/.test(sh) && !/echo[^\n]*AccessToken/.test(sh));

// ---- 8. the job, run with a stub aws ----
const STUB = String.raw`#!/usr/bin/env bash
# a stand-in for the AWS CLI: the staging stack's answers (Sample ids), and run-task records its overrides
args="$*"; file=""
[ -n "$STUB_CALLS" ] && echo "$1 $2" >> "$STUB_CALLS"
for a in "$@"; do case "$a" in file://*) file=$(printf %s "$a" | sed "s|^file://||");; esac; done
case "$1 $2" in
  "sts get-caller-identity") echo 123456789012;;
  "cloudformation list-stack-resources") printf 'AWS::ECS::Cluster\tAppCluster\txr-staging-AppCluster1\nAWS::ECS::TaskDefinition\tAppTask1A2B3C4D\tarn:aws:ecs:ca-central-1:123456789012:task-definition/xrstagingAppTask7031B6E4:9\nAWS::Cognito::UserPool\tAppPoolownstaff1A2B3C4D\tca-central-1_SamplePool1\n';;
  "cloudformation describe-stacks") case "$args" in *AppMigrateSecurityGroup*) echo sg-0sample;; *) echo subnet-0sample;; esac;;
  "ecs describe-task-definition") echo '{"family":"xrstagingAppTask7031B6E4","taskRoleArn":"arn:aws:iam::123456789012:role/xr-staging-AppTaskTaskRoleSAMPLE1","containerDefinitions":[{"name":"studio","environment":[{"name":"PLATFORM_SYSTEM_IDENTITY","value":"cognito"},{"name":"PLATFORM_SYSTEM_COGNITO_USER_POOL_ID","value":"ca-central-1_SamplePool1"},{"name":"PLATFORM_SYSTEM_COGNITO_CLIENT_ID","value":"sampleclient1"}]}]}';;
  "secretsmanager get-secret-value") echo '{"content.author.sample@expatready.example.com":{"password":"pw-a","totpKey":"JBSWY3DPEHPK3PXP"},"content.reviewer.sample@expatready.example.com":{"password":"pw-r","totpKey":"KRSXG5CTMVRXEZLU"},"content.approver.sample@expatready.example.com":{"password":"pw-p","totpKey":"MZXW6YTBOI======"}}';;
  "cognito-idp admin-initiate-auth") echo '{"ChallengeName":"SOFTWARE_TOKEN_MFA","Session":"sample-session"}';;
  "cognito-idp admin-respond-to-auth-challenge") u=$(jq -r .ChallengeResponses.USERNAME "$file" | cut -d. -f2); echo "{\"AuthenticationResult\":{\"AccessToken\":\"h.$u.s\"}}";;
  "ecs run-task") cp "$file" "$STUB_OUT"; echo None;;
  *) echo "stub aws: not expected: $1 $2" >&2; exit 1;;
esac
`;
const runJob = (dry: "0" | "1", stripe: "0" | "1" = "0") => {
  const dir = mkdtempSync(join(tmpdir(), "reset-job-")), out = join(dir, "overrides.json"), calls = join(dir, "calls.txt");
  try {
    writeFileSync(join(dir, "aws"), STUB); chmodSync(join(dir, "aws"), 0o755);
    const r = spawnSync("bash", [join(STUDIO, "tools", "staging-reset-task.sh")], { encoding: "utf8", timeout: 120_000, env: { PATH: `${dir}:${process.env.PATH}`, HOME: dir, RESET_DRY_RUN: dry, RESET_STRIPE_SETUP: stripe, STUB_OUT: out, STUB_CALLS: calls } });
    let o: { containerOverrides?: { name?: string; command?: string[]; environment?: { name: string; value: string }[] }[] } | null = null;
    try { o = JSON.parse(readFileSync(out, "utf8")); } catch { /* the job did not reach run-task */ }
    let made = ""; try { made = readFileSync(calls, "utf8"); } catch { /* no call */ }
    return { code: r.status, log: `${r.stdout}${r.stderr}`, o: o?.containerOverrides?.[0] ?? null, calls: made.split("\n").filter(Boolean) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
};
for (const dry of ["0", "1"] as const) {
  const { code, log, o } = runJob(dry), cmd = o?.command ?? [], at = cmd.indexOf("--expect-role");
  ok(`8. ${dry === "1" ? "dry" : "real"} run: the job reaches run-task (stub) and the task gets --expect-role = the task definition's role`, o !== null && at > 0 && cmd[at + 1] === "xr-staging-AppTaskTaskRoleSAMPLE1" && cmd.includes("--dry-run") === (dry === "1"), { code, cmd, log: log.slice(-1200) });
  const env = o?.environment ?? [];
  if (dry === "1") ok("8. dry run: no session reaches the task (no environment override)", o !== null && env.length === 0, env.map((e) => e.name));
  else {
    const s = env.length === 1 && env[0].name === SESSIONS_ENV ? contentSessionsOf(env[0].value) : "no sessions";
    ok("8. real run: the three people's distinct sessions reach the task's environment, by role", typeof s === "object" && s.author === "h.author.s" && s.reviewer === "h.reviewer.s" && s.approver === "h.approver.s", s);
    ok("8. real run: no token or password is printed", !/h\.(author|reviewer|approver)\.s|pw-[arp]\b/.test(log), log.slice(-600));
  }
}

// TRIAL-START staging part (review m1 on #7899): with the Stripe set-up ticked, the job signs nobody in (no Secrets
// Manager or Cognito call), hands the task no environment, and the task's command carries --stripe-setup (and
// --dry-run only on a dry run); unticked, the reset's command carries no --stripe-setup.
for (const dry of ["0", "1"] as const) {
  const { code, log, o, calls } = runJob(dry, "1"), cmd = o?.command ?? [];
  ok(`8. Stripe set-up, ${dry === "1" ? "dry" : "real"} run: no content staff signed in (no Secrets Manager or Cognito call), no environment override, the command has --stripe-setup${dry === "1" ? " and --dry-run" : " and no --dry-run"}`,
    o !== null && !calls.some((c) => /^(secretsmanager|cognito-idp) /.test(c)) && (o.environment ?? []).length === 0 && cmd.includes("--stripe-setup") && cmd.includes("--dry-run") === (dry === "1"),
    { code, cmd, calls, env: o?.environment, log: log.slice(-800) });
}
{ const { o } = runJob("0"); ok("8. the reset unticked: its command carries no --stripe-setup", o !== null && !(o.command ?? []).includes("--stripe-setup"), o?.command); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
