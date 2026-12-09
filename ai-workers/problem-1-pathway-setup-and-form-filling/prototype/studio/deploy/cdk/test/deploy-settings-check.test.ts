// DEPLOY-ENV-PRECHECK: deploy.yml checks the live task definition against the new image's required settings before it
// changes anything (tools/deploy-settings-check.mjs). Each Done-when line: the "live" task definition is the synthesized
// service task in the ECS API's shape (what `aws ecs describe-task-definition` returns); a pass on it whole, a fail with
// PLATFORM_SES_SENDER removed (staging deploy #8, run 48194129203). Synth only: no AWS account, key or network. Run: npm test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { allStacks, buildApp } from "../lib/app.ts";
import { loaderSettings, taskDefinitions } from "../lib/service-checks.ts";
// @ts-expect-error a plain .mjs tool with no types: only its two functions are used
import { loaderSettings as toolSettings, missingSettings } from "../../../tools/deploy-settings-check.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const STUDIO = join(HERE, "..", "..", "..");
const LOADER = join(STUDIO, "api", "src", "platform", "config", "settings.ts");
const TOOL = join(STUDIO, "tools", "deploy-settings-check.mjs");
const WORKFLOW = join(STUDIO, "..", "..", "..", "..", ".github", "workflows", "deploy.yml");
const SETTINGS = loaderSettings(readFileSync(LOADER, "utf8"));
const SES_SENDER = "PLATFORM_SES_SENDER";
const F3 = { "xr:domain": "none", "xr:sesSender": "verified@sample.example", "xr:certArn": "arn:aws:acm:ca-central-1:123456789012:certificate/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b" };

type C = { Name: string; Environment?: { Name: string; Value: unknown }[]; Secrets?: { Name: string; ValueFrom: unknown }[] };
/** The synthesized service task as `describe-task-definition` gives it (lower-case keys; values as placeholder text). */
function live(stack: string) {
  const t = allStacks(buildApp({ context: F3 }).app).find((s) => s.name === stack)!.template;
  const c = (taskDefinitions(t).service![1].Properties!.ContainerDefinitions as C[])[0];
  return { taskDefinition: { family: stack, containerDefinitions: [{ name: c.Name,
    environment: (c.Environment ?? []).map((e) => ({ name: e.Name, value: typeof e.Value === "string" ? e.Value : "resolved" })),
    secrets: (c.Secrets ?? []).map((e) => ({ name: e.Name, valueFrom: `arn:aws:secretsmanager:ca-central-1:123456789012:secret:${e.Name}` })) }] } };
}
const without = (td: ReturnType<typeof live>, name: string) => {
  const c = structuredClone(td); const k = c.taskDefinition.containerDefinitions[0];
  k.environment = k.environment.filter((e) => e.name !== name); k.secrets = k.secrets.filter((e) => e.name !== name); return c;
};
const dir = mkdtempSync(join(tmpdir(), "deploy-settings-"));
const run = (td: unknown, stage: string) => { const f = join(dir, `${stage}-${Math.random()}.json`); writeFileSync(f, JSON.stringify(td));
  return spawnSync(process.execPath, [TOOL, f, LOADER, "--stage", stage], { encoding: "utf8" }); };

test("DEPLOY-ENV-PRECHECK the tool reads the same settings as cdk's loaderSettings (taskSettingFindings' list)", () => {
  assert.deepEqual(toolSettings(readFileSync(LOADER, "utf8")), SETTINGS);
  assert.ok(SETTINGS.some((x) => x.name === SES_SENDER && x.required), "PLATFORM_SES_SENDER is a required setting");
});

test("DEPLOY-ENV-PRECHECK pass: the full live task definition of each stage passes (exit 0)", () => {
  for (const [stack, stage] of [["xr-staging", "staging"], ["xr-production", "production"]]) {
    assert.deepEqual(missingSettings(live(stack), SETTINGS, stage), [], stack);
    const r = run(live(stack), stage);
    assert.equal(r.status, 0, `${stack}: ${r.stdout}${r.stderr}`);
  }
});

test("DEPLOY-ENV-PRECHECK fail: PLATFORM_SES_SENDER removed stops the deploy (exit 1) and names it, no value printed", () => {
  const td = without(live("xr-staging"), SES_SENDER);
  const r = run(td, "staging");
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /::error::PLATFORM_SES_SENDER: required by the new image, not in the live task definition/);
  assert.match(r.stdout, /refused before anything changed/);
  assert.ok(!r.stdout.includes("verified@sample.example") && !r.stdout.includes("arn:aws:secretsmanager"), "names only, never a value");
});

test("DEPLOY-ENV-PRECHECK fail: each missing one named; a blank plain value, a missing secret, a wrong environment, half a pair", () => {
  const base = live("xr-staging");
  const blank = structuredClone(base); blank.taskDefinition.containerDefinitions[0].environment.find((e) => e.name === SES_SENDER)!.value = "  ";
  assert.deepEqual(missingSettings(blank, SETTINGS, "staging"), [`${SES_SENDER}: required by the new image, not in the live task definition`]);
  const two = without(without(base, SES_SENDER), "PLATFORM_STRIPE_SECRET_KEY");
  const f = missingSettings(two, SETTINGS, "staging").join("\n");
  assert.match(f, /PLATFORM_STRIPE_SECRET_KEY: required/); assert.match(f, /PLATFORM_SES_SENDER: required/);
  assert.match(missingSettings(base, SETTINGS, "production").join("\n"), /PLATFORM_ENVIRONMENT: not "production"/);
  assert.match(missingSettings(without(base, "PLATFORM_ENVIRONMENT"), SETTINGS, "staging").join("\n"), /PLATFORM_ENVIRONMENT: not supplied/);
  const half = structuredClone(base); half.taskDefinition.containerDefinitions[0].environment.push({ name: "PLATFORM_META_APP_ID", value: "12345" });
  if (!half.taskDefinition.containerDefinitions[0].secrets.some((s) => s.name === "PLATFORM_META_APP_SECRET"))
    assert.match(missingSettings(half, SETTINGS, "staging").join("\n"), /PLATFORM_META_APP_SECRET: missing, half of a pair/);
  assert.equal(run({ taskDefinition: { containerDefinitions: [] } }, "staging").status, 1);
  assert.equal(run(base, "nowhere").status, 2);
});

test("DEPLOY-ENV-PRECHECK deploy.yml: in staging and production the check runs before the migration task", () => {
  const y = readFileSync(WORKFLOW, "utf8");
  for (const job of ["staging", "production"]) {
    const start = y.indexOf(`\n  ${job}:\n`), end = y.indexOf("\n  production:\n", start + 1);
    const block = y.slice(start, job === "staging" ? end : undefined);
    const check = block.indexOf("- name: the new image's required settings"), migrate = block.indexOf("- name: migration task");
    assert.ok(start > 0 && check > 0 && migrate > 0 && check < migrate, `${job}: the settings check must come before the migration task`);
    assert.ok(block.slice(check, migrate).includes("tools/deploy-settings-check.mjs"), `${job}: the step runs the tool`);
  }
});
