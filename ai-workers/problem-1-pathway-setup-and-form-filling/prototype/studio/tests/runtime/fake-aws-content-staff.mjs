// STAGING-SYSTEM-POOL: a fake `aws` CLI for tests/check_staging_content_staff_job.ts, holding its state in the JSON file
// $FAKE_AWS_STATE. It stands in for exactly the calls tools/staging-content-staff.sh makes:
//   * Cognito (the double): users in one pool, AdminCreateUser, AdminSetUserPassword, AdminGetUser, the admin password
//     flow with Cognito's MFA_SETUP and SOFTWARE_TOKEN_MFA challenges, AssociateSoftwareToken and VerifySoftwareToken
//     (RFC 6238 codes, each 30-second step taken once per person), and access tokens signed RS256 with the test key at
//     $FAKE_AWS_KEY (kid $FAKE_KID), issued by the pool's address for its client;
//   * Secrets Manager: one secret with versions (AWSCURRENT, AWSPREVIOUS);
//   * CloudFormation, ECS and CloudWatch Logs: the xr-staging stack's resources and outputs, the service's task
//     definition (its PLATFORM_SYSTEM_* settings from the state), and run-task, which runs the task's command for real
//     (tools/staging-content-staff.ts) in the studio folder with the state's task settings, its output kept as the log.
// Every call is recorded (its arguments only: what a command line would show). Errors read as the CLI's own.
import { spawnSync } from "node:child_process";
import { createHmac, createSign, randomBytes, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const file = process.env.FAKE_AWS_STATE;
const st = JSON.parse(readFileSync(file, "utf8"));
const args = process.argv.slice(2);
const [service, op] = args;
st.calls.push(args.join(" "));
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const save = () => writeFileSync(file, JSON.stringify(st));
const out = (v) => { save(); process.stdout.write(typeof v === "string" ? `${v}\n` : JSON.stringify(v)); process.exit(0); };
const fail = (code, text = "refused") => { save(); process.stderr.write(`\nAn error occurred (${code}) when calling the ${op} operation: ${text}\n`); process.exit(254); };
const input = () => { const f = flag("--cli-input-json"); return f ? JSON.parse(readFileSync(f.replace(/^file:\/\//, ""), "utf8")) : {}; };
const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const b32 = (buf) => { let bits = 0, v = 0, s = ""; for (const b of buf) { v = (v << 8) | b; bits += 8; while (bits >= 5) { s += A[(v >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) s += A[(v << (5 - bits)) & 31]; return s; };
const unb32 = (s) => { let bits = 0, v = 0; const o = []; for (const c of s.replace(/=+$/, "")) { v = (v << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { o.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(o); };
const code = (key, step) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step)); const h = createHmac("sha1", unb32(key)).update(c).digest(); const o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, "0"); };
const stepOf = (key, c) => { const now = Math.floor(Date.now() / 30000); return [now, now - 1].find((s) => code(key, s) === c); };
const token = (email) => {
  const u = st.users[email], b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url"), t = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: "RS256", kid: process.env.FAKE_KID, typ: "JWT" })}.${b64({ iss: `https://cognito-idp.ca-central-1.amazonaws.com/${st.pool}`, token_use: "access", client_id: st.client, sub: u.sub, auth_time: t, iat: t, exp: t + 3600, username: u.sub })}`;
  const jwt = `${body}.${createSign("RSA-SHA256").update(body).sign(readFileSync(process.env.FAKE_AWS_KEY, "utf8")).toString("base64url")}`;
  (st.issued ??= []).push(jwt);
  return { AccessToken: jwt, IdToken: `id.${randomUUID()}`, RefreshToken: `refresh.${randomUUID()}`, ExpiresIn: 3600, TokenType: "Bearer" };
};
const session = (o) => { const id = randomBytes(24).toString("base64url"); st.sessions[id] = o; return id; };

if (service === "cognito-idp") {
  const i = input();
  if (i.UserPoolId !== undefined && i.UserPoolId !== st.pool) fail("AccessDeniedException", "not this job's pool");
  if (i.ClientId !== undefined && i.ClientId !== st.client) fail("ResourceNotFoundException", "no such client");
  const name = i.Username ?? i.AuthParameters?.USERNAME, u = name ? st.users[name] : undefined;
  switch (op) {
    case "admin-get-user":
      if (!u) fail("UserNotFoundException", "User does not exist.");
      out({ Username: i.Username, UserAttributes: [{ Name: "sub", Value: u.sub }, { Name: "email", Value: i.Username }], UserMFASettingList: u.mfa ? ["SOFTWARE_TOKEN_MFA"] : [] });
      break;
    case "admin-create-user":
      if (u) fail("UsernameExistsException", "User account already exists.");
      st.users[i.Username] = { sub: randomUUID(), password: null, temp: i.TemporaryPassword, mfa: false, key: null, emailSent: i.MessageAction !== "SUPPRESS" };
      out({ User: { Username: i.Username } });
      break;
    case "admin-set-user-password":
      if (!u) fail("UserNotFoundException");
      if (i.Permanent !== true) fail("InvalidParameterException", "the job sets a permanent password");
      u.password = i.Password; out({});
      break;
    case "admin-initiate-auth":
      if (i.AuthFlow !== "ADMIN_USER_PASSWORD_AUTH") fail("InvalidParameterException");
      if (!u || !u.password || i.AuthParameters?.PASSWORD !== u.password) fail("NotAuthorizedException", "Incorrect username or password.");
      out(u.mfa ? { ChallengeName: "SOFTWARE_TOKEN_MFA", Session: session({ email: i.AuthParameters.USERNAME, kind: "code" }) } : { ChallengeName: "MFA_SETUP", Session: session({ email: i.AuthParameters.USERNAME, kind: "setup" }) });
      break;
    case "associate-software-token": {
      const s = st.sessions[i.Session];
      if (!s || s.kind !== "setup") fail("NotAuthorizedException", "Invalid session");
      const key = b32(randomBytes(20));
      out({ SecretCode: key, Session: session({ email: s.email, kind: "verify", key }) });
      break;
    }
    case "verify-software-token": {
      const s = st.sessions[i.Session];
      if (!s || s.kind !== "verify") fail("NotAuthorizedException", "Invalid session");
      const step = stepOf(s.key, i.UserCode);
      if (step === undefined) fail("EnableSoftwareTokenMFAException", "Code mismatch");
      st.used[s.email] = step;
      out({ Status: "SUCCESS", Session: session({ email: s.email, kind: "verified", key: s.key }) });
      break;
    }
    case "admin-respond-to-auth-challenge": {
      const s = st.sessions[i.Session];
      if (!s || s.email !== i.ChallengeResponses?.USERNAME) fail("NotAuthorizedException", "Invalid session");
      delete st.sessions[i.Session];
      if (i.ChallengeName === "MFA_SETUP" && s.kind === "verified") { Object.assign(st.users[s.email], { mfa: true, key: s.key }); out({ AuthenticationResult: token(s.email) }); }
      if (i.ChallengeName === "SOFTWARE_TOKEN_MFA" && s.kind === "code") {
        const user = st.users[s.email], step = stepOf(user.key, i.ChallengeResponses.SOFTWARE_TOKEN_MFA_CODE);
        if (step === undefined || step <= (st.used[s.email] ?? -1)) fail("CodeMismatchException", "Invalid code received for user");
        st.used[s.email] = step; out({ AuthenticationResult: token(s.email) });
      }
      fail("InvalidParameterException", "unexpected challenge");
      break;
    }
    default: fail("InvalidAction", `the fake does not know ${op}`);
  }
}
if (service === "secretsmanager") {
  const sec = st.secret, query = flag("--query");
  // STAGING-PRODUCTION-READY: the staging Owner's secret, read only for its address ($FAKE_OWNER_EMAIL), never written
  if (flag("--secret-id") === "xr/staging/SMOKE_STAFF_TOTP" && op === "get-secret-value" && process.env.FAKE_OWNER_EMAIL) out(JSON.stringify({ email: process.env.FAKE_OWNER_EMAIL }));   // the job reads its email only
  if (flag("--secret-id") !== "xr/staging/CONTENT_STAFF") fail("AccessDeniedException", "not this job's secret");
  if (op === "get-secret-value") {
    const id = flag("--version-stage") === "AWSPREVIOUS" ? sec.previous : sec.current;
    if (!id) fail("ResourceNotFoundException", "no such version");
    const v = sec.versions.find((x) => x.id === id);
    out(query === "VersionId" ? v.id : { Name: "xr/staging/CONTENT_STAFF", VersionId: v.id, SecretString: v.value });
  }
  if (op === "put-secret-value") {
    const value = readFileSync(flag("--secret-string").replace(/^file:\/\//, ""), "utf8"), id = `v${sec.versions.length}-${randomUUID().slice(0, 8)}`;
    sec.versions.push({ id, value }); sec.previous = sec.current; sec.current = id;
    out(query === "VersionId" ? id : { VersionId: id });
  }
  fail("InvalidAction");
}
if (service === "cloudformation") {
  if (flag("--stack-name") !== "xr-staging") fail("ValidationError", "Stack does not exist");
  if (op === "list-stack-resources") out([
    "AWS::ECS::Cluster\tAppClusterEB0386A7\txr-staging-AppClusterEB0386A7-abc", "AWS::ECS::TaskDefinition\tAppTask786C7957\tarn:aws:ecs:ca-central-1:123456789012:task-definition/xrstagingAppTask7031B6E4:7",
    "AWS::ECS::TaskDefinition\tAppMigrate1A2B3C4D\tarn:aws:ecs:ca-central-1:123456789012:task-definition/xrstagingAppMigrate:3", "AWS::Cognito::UserPool\tAppPoolownstaff0D412439\t" + st.pool,
    "AWS::Cognito::UserPool\tAppPoolstaff5C3A2B1F\tca-central-1_FirmStaff1", "AWS::Cognito::UserPool\tAppPoolclients9F8E7D6C\tca-central-1_Clients1"].join("\n"));
  if (op === "describe-stacks") out(/AppMigrateSecurityGroup/.test(flag("--query")) ? "sg-0123456789abcdef0" : "subnet-aaaa1111,subnet-bbbb2222");
  fail("InvalidAction");
}
if (service === "ecs") {
  if (op === "describe-task-definition") out({ family: "xrstagingAppTask7031B6E4", containerDefinitions: [{ name: "studio", environment: Object.entries(st.sysEnv).map(([name, value]) => ({ name, value })) }] });
  if (op === "run-task") {
    const o = JSON.parse(readFileSync(flag("--overrides").replace(/^file:\/\//, ""), "utf8")), cmd = o.containerOverrides[0].command;
    const r = spawnSync(cmd[0], cmd.slice(1), { cwd: st.studio, env: { ...st.taskEnv, PATH: process.env.PATH, HOME: process.env.HOME }, encoding: "utf8" });
    const arn = `arn:aws:ecs:ca-central-1:123456789012:task/xr-staging-AppClusterEB0386A7-abc/${randomUUID().replace(/-/g, "")}`;
    st.tasks[arn] = { cmd, code: r.status ?? 1, log: `${r.stdout ?? ""}${r.stderr ?? ""}`.split("\n").filter(Boolean) };
    out(arn);
  }
  if (op === "describe-tasks") { const t = st.tasks[flag("--tasks")]; if (!t) fail("InvalidParameterException"); out(/exitCode/.test(flag("--query")) ? String(t.code) : "STOPPED"); }
  fail("InvalidAction");
}
if (service === "logs" && op === "get-log-events") {
  const id = flag("--log-stream-name").split("/").pop(), t = Object.entries(st.tasks).find(([arn]) => arn.endsWith(`/${id}`))?.[1];
  out({ events: (t?.log ?? []).map((message) => ({ message })), nextForwardToken: "f/1" });
}
fail("InvalidAction", `the fake does not know ${service} ${op}`);
