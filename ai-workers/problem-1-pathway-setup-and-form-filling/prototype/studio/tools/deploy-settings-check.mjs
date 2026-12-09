#!/usr/bin/env node
// DEPLOY-ENV-PRECHECK: before deploy.yml changes anything (the migration task, the service), check that the live task
// definition supplies every setting the new image's loader requires. Staging deploy #8 (run 48194129203, 9 Dec) migrated
// the database, then the new image refused to start ("ConfigRefused … missing PLATFORM_SES_SENDER"): deploy.yml copies the
// live task definition and swaps only the image, so a setting a new image requires can be missing from it.
//   node tools/deploy-settings-check.mjs <task-definition.json> <settings.ts> --stage staging|production
// <task-definition.json>: `aws ecs describe-task-definition` output (the object, or its `taskDefinition`).
// <settings.ts>: the new image's api/src/platform/config/settings.ts (the checkout the image was built from).
// The list of settings is read as deploy/cdk's loaderSettings reads it (same pattern; test/deploy-settings-check.test.ts
// proves both give the same list): `s(...)` is required in test and production, `opt(...)` never.
// Also: PLATFORM_ENVIRONMENT set to the stage's value (staging runs test), and the loader's two name-only pairs (Google,
// Meta: both or neither). A plain value that is blank counts as missing (the loader trims it). Names only: no value is
// ever printed (a secret's valueFrom is an ARN; a plain value may be anything). Values' shapes are not checked here.
// Exit 0: nothing missing. Exit 1: each finding on its own `::error::` line. Exit 2: usage or unreadable input.
// US$0, no network, no dependency.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** Same pattern as deploy/cdk/lib/service-checks.ts loaderSettings. */
export function loaderSettings(source) {
  return [...source.matchAll(/\b(s|opt)\("[^"]+", "([A-Z0-9_]+)", (true|false)/g)].map((m) => ({ name: m[2], secret: m[3] === "true", required: m[1] === "s" }));
}

const PAIRS = [["PLATFORM_GOOGLE_CLIENT_ID", "PLATFORM_GOOGLE_CLIENT_SECRET"], ["PLATFORM_META_APP_ID", "PLATFORM_META_APP_SECRET"]];
const EXPECT = { staging: "test", production: "production" };

/** Plain-words findings for one ECS task definition (empty = every required setting is supplied). */
export function missingSettings(taskDefinition, settings, stage) {
  const td = taskDefinition?.taskDefinition ?? taskDefinition;
  const cs = Array.isArray(td?.containerDefinitions) ? td.containerDefinitions : [];
  if (cs.length !== 1) return [`the task definition has ${cs.length} containers, not exactly one: nothing could be checked`];
  const c = cs[0];
  const env = new Map((c.environment ?? []).map((e) => [e.name, String(e.value ?? "")]));
  const sec = new Set((c.secrets ?? []).map((e) => e.name));
  const has = (n) => sec.has(n) || (env.has(n) && env.get(n).trim() !== "");
  const out = [];
  const want = EXPECT[stage];
  if (!has("PLATFORM_ENVIRONMENT")) out.push("PLATFORM_ENVIRONMENT: not supplied (the loader has no default)");
  else if (env.get("PLATFORM_ENVIRONMENT")?.trim() !== want) out.push(`PLATFORM_ENVIRONMENT: not "${want}", the value the ${stage} stage runs`);
  for (const x of settings) if (x.required && !has(x.name)) out.push(`${x.name}: required by the new image, not in the live task definition`);
  for (const pair of PAIRS) if (pair.some(has)) for (const n of pair) if (!has(n)) out.push(`${n}: missing, half of a pair the new image takes both or neither of`);
  return out;
}

function main(argv) {
  const args = argv.slice(2), i = args.indexOf("--stage"), stage = i >= 0 ? args.splice(i, 2)[1] : "";
  if (args.length !== 2 || !(stage in EXPECT)) { console.error("usage: deploy-settings-check.mjs <task-definition.json> <settings.ts> --stage staging|production"); return 2; }
  let td, settings;
  try { td = JSON.parse(readFileSync(args[0], "utf8")); } catch { console.error(`cannot read the task definition ${args[0]} as JSON`); return 2; }
  try { settings = loaderSettings(readFileSync(args[1], "utf8")); } catch { console.error(`cannot read ${args[1]}`); return 2; }
  if (!settings.some((x) => x.name === "DATABASE_URL" && x.required)) { console.error(`${args[1]}: no settings found (the loader's text changed shape?): nothing was checked`); return 2; }
  const f = missingSettings(td, settings, stage);
  if (!f.length) { console.log(`every setting the new image requires is in the live task definition (${settings.filter((x) => x.required).length} required, stage ${stage})`); return 0; }
  for (const l of f) console.log(`::error::${l}`);
  console.log(`::error::refused before anything changed: ${f.length} setting${f.length > 1 ? "s" : ""} the new image needs ${f.length > 1 ? "are" : "is"} missing from the live task definition. Add ${f.length > 1 ? "them" : "it"} to the stack first (deploy/cdk, then cdk deploy), then run the deploy again (RUNBOOK-deploy.md)`);
  return 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.exitCode = main(process.argv);
