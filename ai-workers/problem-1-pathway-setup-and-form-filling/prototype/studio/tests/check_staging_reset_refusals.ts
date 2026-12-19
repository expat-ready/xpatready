// L-PIPE11 STAGING-RESET (P-951): tools/staging-reset.ts refuses any production target by environment name, account and
// role before any write. One pass and one fail per rule:
//   * each of the three refusals (PLATFORM_ENVIRONMENT production, the production account, a production role) exits 2
//     and calls no step: the steps factory is never even built, so nothing is read or written;
//   * a role ARN is read for its account and role only (the keys beside it are dropped); no ECS endpoint → refused;
//   * the staging task's own facts pass: a real run calls the steps in order, a dry run only reads;
//   * the tool's own process, with PLATFORM_ENVIRONMENT=production and a database that does not exist, exits 2 with the
//     refusal: it never opened the database (an open would have failed with exit 1).
// No database, no network, no AWS account, no model call, US$0.
//   tsx --tsconfig api/tsconfig.json tests/check_staging_reset_refusals.ts
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { readOnlySql, resetArgsOf, roleOf, stagingReset, stagingResetRefusal, stripeSetupArgs, taskFacts, type ResetArgs, type ResetSteps, type TaskFacts } from "../tools/staging-reset.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };

const STAGING = "111111111111", PROD = "222222222222";
const args: ResetArgs = { expectAccount: STAGING, expectRole: "xr-staging-TaskRole", dryRun: false };
const staging: TaskFacts = { environment: "test", account: STAGING, role: "xr-staging-TaskRole" };

/** Steps that record each call; built counts how often the factory itself ran. */
function recorder() {
  const calls: string[] = []; let built = 0;
  const steps = (): ResetSteps => { built++; return {
    firms: async () => { calls.push("firms"); return "ok"; }, frontOffice: async () => { calls.push("frontOffice"); return "ok"; },
    settings: async () => { calls.push("settings"); return "ok"; }, streams: async () => { calls.push("streams"); return { lines: [], bad: 0 }; },
    survey: async () => { calls.push("survey"); return []; },
  }; };
  return { calls, steps, built: () => built };
}

// ---- the three refusals, each before any step ----
for (const [name, facts, words] of [
  ["environment: PLATFORM_ENVIRONMENT=production", { ...staging, environment: "production" }, /Refused \(environment\)/],
  ["account: the production account", { ...staging, account: PROD }, /Refused \(account\)/],
  ["role: a production role", { ...staging, role: "xr-production-TaskRole" }, /Refused \(role\)/],
] as const) {
  const r = recorder(), out = await stagingReset(facts, args, r.steps);
  ok(`refused before any write, ${name}: exit 2 with its words`, out.code === 2 && words.test(out.lines[0]), out);
  ok(`refused before any write, ${name}: no step built or called`, r.built() === 0 && r.calls.length === 0, r.calls);
}
// the same refusals hold when the flags name production too (a flag alone never opens the door)
ok("role: --expect-role naming production is refused even when the task's role matches it", /Refused \(role\)/.test(stagingResetRefusal({ ...staging, role: "xr-production-TaskRole" }, { ...args, expectRole: "xr-production-TaskRole" }) ?? ""));
ok("account: --expect-account set to the task's own production account still needs the role to be staging's", /Refused \(role\)/.test(stagingResetRefusal({ environment: "test", account: PROD, role: "xr-production-TaskRole" }, { ...args, expectAccount: PROD, expectRole: "xr-production-TaskRole" }) ?? ""));
ok("environment: local and unset are refused too", /Refused \(environment\)/.test(stagingResetRefusal({ ...staging, environment: "local" }, args) ?? "") && /unset/.test(stagingResetRefusal({ ...staging, environment: "" }, args) ?? ""));
ok("role: a staging role other than --expect-role is refused", /Refused \(role\)/.test(stagingResetRefusal({ ...staging, role: "xr-staging-OtherRole" }, args) ?? ""));
ok("account or role not readable → refused", /Refused \(account\)/.test(stagingResetRefusal({ ...staging, account: null }, args) ?? "") && /Refused \(role\)/.test(stagingResetRefusal({ ...staging, role: null }, args) ?? ""));

// ---- the staging task passes ----
{
  const r = recorder(), out = await stagingReset(staging, args, r.steps);
  ok("pass: the staging task's own facts run every step in order, exit 0", out.code === 0 && r.calls.join(",") === "firms,frontOffice,settings,streams", { out, calls: r.calls });
  const d = recorder(), dry = await stagingReset(staging, { ...args, dryRun: true }, d.steps);
  ok("pass: --dry-run only reads (survey), writes nothing, exit 0", dry.code === 0 && d.calls.join(",") === "survey" && /Nothing was written/.test(dry.lines.at(-1) ?? ""), { dry, calls: d.calls });
  const out2 = await stagingReset(staging, args, () => ({ ...recorder().steps(), frontOffice: async () => { throw new Error("no such table"); } }));
  ok("a failed step stops the run (exit 1, named), the later steps do not run", out2.code === 1 && /FAIL front office/.test(out2.lines.at(-1) ?? ""), out2);
}

// review I1: a failure in step d is named, the lines of a-c are kept, and only the first line of its message is shown
{
  const out = await stagingReset(staging, args, () => ({ ...recorder().steps(), streams: async () => { throw new Error("the service's server stopped while starting (exit 1)\nCommand failed: node -e postgresql://u:SECRET@h/db"); } }));
  ok("I1: a streams failure exits 1 with its own words, the earlier steps' lines kept", out.code === 1 && out.lines.length === 4 && /^FAIL provincial streams: the service's server stopped while starting/.test(out.lines[3]) && /^settings:/.test(out.lines[2]), out);
  ok("I1: nothing after the message's first line (a command line, an address) is shown", !/SECRET|postgresql:/.test(JSON.stringify(out)), out);
}
// review N2: the read door takes one select only
ok("N2: one select passes the read door", readOnlySql("select count(*) from config_release where status='RELEASED'") !== null);
ok("N2: a second statement, or anything but a select, is refused", readOnlySql("select 1; delete from platform_firm") === null && readOnlySql("delete from platform_firm") === null && readOnlySql("with x as (delete from t returning 1) select 1") === null);

// ---- arguments and the role ARN ----
ok("args: both expectations required", typeof resetArgsOf(["--expect-account", STAGING]) === "string" && typeof resetArgsOf(["--expect-role", "r"]) === "string");
ok("args: an account id is 12 digits", typeof resetArgsOf(["--expect-account", "12", "--expect-role", "r"]) === "string");
ok("args: an unknown flag (-dry-run) is refused, never read as a real run", typeof resetArgsOf(["--expect-account", STAGING, "--expect-role", "r", "-dry-run"]) === "string");
ok("args: the good form parses", JSON.stringify(resetArgsOf(["--expect-account", STAGING, "--expect-role", "r", "--dry-run"])) === JSON.stringify({ expectAccount: STAGING, expectRole: "r", dryRun: true }));
// TRIAL-START staging part (Lead 21 on #7890): --stripe-setup runs the Stripe set-up after the same refusals, dry when the reset is dry.
const ss = resetArgsOf(["--expect-account", STAGING, "--expect-role", "r", "--dry-run", "--stripe-setup"]), ssReal = resetArgsOf(["--expect-account", STAGING, "--expect-role", "r", "--stripe-setup"]);
ok("args: --stripe-setup parses, and passes the dry run on to the set-up as its --dry-run; without --dry-run, none",
  typeof ss !== "string" && ss.stripeSetup === true && ss.dryRun && stripeSetupArgs(ss).join(" ") === "--tsconfig api/tsconfig.json api/src/platform/billing/stripe-setup.ts --dry-run"
    && typeof ssReal !== "string" && !ssReal.dryRun && !stripeSetupArgs(ssReal).includes("--dry-run"), { ss, ssReal });
ok("args fail: --stripe-setup still needs both expectations, and a misspelt -stripe-setup is refused", typeof resetArgsOf(["--stripe-setup"]) === "string" && typeof resetArgsOf(["--expect-account", STAGING, "--expect-role", "r", "-stripe-setup"]) === "string");
ok("args: without --stripe-setup the reset is as before (no stripeSetup field)", typeof ssReal !== "string" && !("stripeSetup" in (resetArgsOf(["--expect-account", STAGING, "--expect-role", "r"]) as object)));
// Review m1 on #7899: the refusals run before the set-up, in the real process: production → refused (exit 2), and the
// set-up never starts (it would print "stripe set-up:").
{
  const run = (env: Record<string, string>) => spawnSync(join(import.meta.dirname, "..", "node_modules", ".bin", "tsx"), ["--tsconfig", "api/tsconfig.json", "tools/staging-reset.ts", "--expect-account", STAGING, "--expect-role", "xr-staging-AppTaskTaskRoleX", "--stripe-setup"],
    { cwd: join(import.meta.dirname, ".."), encoding: "utf8", timeout: 60_000, env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ...env } });
  const prod = run({ PLATFORM_ENVIRONMENT: "production", PLATFORM_STRIPE_SECRET_KEY: ["sk", "test", "x".repeat(24)].join("_") }), off = run({ PLATFORM_ENVIRONMENT: "test", PLATFORM_STRIPE_SECRET_KEY: ["sk", "test", "x".repeat(24)].join("_") });
  ok("process: --stripe-setup is refused before the set-up starts: production → exit 2 (environment); not an ECS task → exit 2 (account); no \"stripe set-up:\" line either time",
    prod.status === 2 && /Refused \(environment\)/.test(prod.stderr) && off.status === 2 && /Refused \(account\)/.test(off.stderr) && !/stripe set-up:/.test(prod.stdout + prod.stderr + off.stdout + off.stderr),
    { prod: [prod.status, prod.stderr.slice(0, 200)], off: [off.status, off.stderr.slice(0, 200)] });
}
ok("ARN: a role ARN gives its account and name", JSON.stringify(roleOf(`arn:aws:iam::${STAGING}:role/xr-staging-TaskRole`)) === JSON.stringify({ account: STAGING, role: "xr-staging-TaskRole" }));
ok("ARN: a path is not the name", roleOf(`arn:aws:iam::${STAGING}:role/service/xr-staging-TaskRole`)?.role === "xr-staging-TaskRole");
ok("ARN: an assumed-role ARN gives the role, not the session", roleOf(`arn:aws:sts::${STAGING}:assumed-role/xr-staging-TaskRole/abc123`)?.role === "xr-staging-TaskRole");
ok("ARN: anything else is not read", roleOf("xr-staging-TaskRole") === null && roleOf(undefined) === null);
{
  let asked = "";
  const t = await taskFacts({ PLATFORM_ENVIRONMENT: "test", AWS_CONTAINER_CREDENTIALS_RELATIVE_URI: "/v2/credentials/x" }, async (u) => { asked = u; return { RoleArn: `arn:aws:iam::${STAGING}:role/xr-staging-TaskRole`, AccessKeyId: "AKIA-not-kept", SecretAccessKey: "not-kept", Token: "not-kept" }; });
  ok("facts: read from ECS's own endpoint; only the account and role are kept", asked === "http://169.254.170.2/v2/credentials/x" && JSON.stringify(t) === JSON.stringify(staging) && !/not-kept|AKIA/.test(JSON.stringify(t)), t);
  const none = await taskFacts({ PLATFORM_ENVIRONMENT: "test" });
  ok("facts: no ECS endpoint (not a task) → account and role not readable → refused", none.account === null && /Refused \(account\)/.test(stagingResetRefusal(none, args) ?? ""), none);
  const broken = await taskFacts({ PLATFORM_ENVIRONMENT: "test", AWS_CONTAINER_CREDENTIALS_RELATIVE_URI: "/v2/x" }, async () => { throw new Error("down"); });
  ok("facts: an endpoint that fails → not readable → refused", broken.role === null && !!stagingResetRefusal(broken, args));
}

// ---- the tool's own process: refused before the database is opened ----
{
  const STUDIO = join(import.meta.dirname, "..");
  const env = { ...process.env, PLATFORM_ENVIRONMENT: "production", DATABASE_URL: "postgresql://nobody@127.0.0.1:1/none", AWS_CONTAINER_CREDENTIALS_RELATIVE_URI: "" };
  const p = spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", "api/tsconfig.json", "tools/staging-reset.ts", "--expect-account", STAGING, "--expect-role", "xr-staging-TaskRole"], { cwd: STUDIO, env, encoding: "utf8", timeout: 120_000 });
  ok("process: PLATFORM_ENVIRONMENT=production → exit 2 with the refusal, the database never opened", p.status === 2 && /Refused \(environment\)/.test(p.stderr) && !/failed|ECONNREFUSED/.test(p.stderr + p.stdout), { status: p.status, err: p.stderr.slice(-300) });
  const u = spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", "api/tsconfig.json", "tools/staging-reset.ts", "--expect-account", STAGING], { cwd: STUDIO, env, encoding: "utf8", timeout: 120_000 });
  ok("process: missing --expect-role → usage, exit 2", u.status === 2 && /usage:/.test(u.stderr), { status: u.status });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
