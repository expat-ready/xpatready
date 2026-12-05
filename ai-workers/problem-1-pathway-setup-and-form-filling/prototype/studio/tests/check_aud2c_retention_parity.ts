// AUD-2c (map row 97; SA-11-14; P-571 (3)): the archive bucket's lock period (deploy/cdk/config/audit-archive.json, read by
// the CDK tree, which cannot import app code) equals the app's: production's years equal AUD-5's activity-log keep period
// (KEEP_PERIODS.activity_log) and the years PF-11c's close locks each archive copy for (ARCHIVE_YEARS); staging and the
// proof lock 1 day (Lead 61's ruling, comment 6900882697 on #1875). A pass on the real file and a fail on changed copies.
// No database, no server, no network, no model call (US$0).
//   tsx studio/tests/check_aud2c_retention_parity.ts
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ACTIVITY_LOG_YEARS, KEEP_PERIODS } from "../ports/keep-period.ts";
import { ARCHIVE_YEARS } from "../api/src/platform/firm-closure/closure.ts";

type Config = { productionRetentionYears: unknown; stagingRetentionDays: unknown; proofRetentionDays: unknown };
const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "deploy", "cdk", "config", "audit-archive.json");
const activityYears = KEEP_PERIODS.find((r) => r.class === "activity_log")?.years;

/** Every way the config differs from the app's numbers; empty when they agree. */
export function parityFindings(c: Config): string[] {
  const out: string[] = [];
  if (c.productionRetentionYears !== activityYears) out.push(`productionRetentionYears ${JSON.stringify(c.productionRetentionYears)} is not KEEP_PERIODS.activity_log's ${activityYears} years`);
  if (c.productionRetentionYears !== ARCHIVE_YEARS) out.push(`productionRetentionYears ${JSON.stringify(c.productionRetentionYears)} is not PF-11c's ARCHIVE_YEARS ${ARCHIVE_YEARS}`);
  if (c.stagingRetentionDays !== 1) out.push(`stagingRetentionDays ${JSON.stringify(c.stagingRetentionDays)} is not 1 (Lead 61's ruling)`);
  if (c.proofRetentionDays !== 1) out.push(`proofRetentionDays ${JSON.stringify(c.proofRetentionDays)} is not 1 (the one-day proof)`);
  return out;
}

let failed = 0;
const check = (name: string, ok: boolean, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `: ${detail}` : ""}`); if (!ok) failed++; };
const real = JSON.parse(readFileSync(FILE, "utf8")) as Config;
check("AUD-2c parity pass: config/audit-archive.json agrees with the app (7 years = activity_log = ARCHIVE_YEARS; staging and proof 1 day)", parityFindings(real).length === 0 && ACTIVITY_LOG_YEARS === 7, parityFindings(real).join("; "));
for (const [name, edit] of [
  ["production 6 years", { productionRetentionYears: 6 }], ["production 10 years", { productionRetentionYears: 10 }], ["production as a string", { productionRetentionYears: "7" }],
  ["staging 7 days", { stagingRetentionDays: 7 }], ["staging missing", { stagingRetentionDays: undefined }], ["proof 2555 days", { proofRetentionDays: 2555 }],
] as const) check(`AUD-2c parity fail: ${name} is caught`, parityFindings({ ...real, ...edit }).length >= 1, parityFindings({ ...real, ...edit }).join("; ") || "not caught");
console.log(`${failed ? "FAIL" : "PASS"}  check_aud2c_retention_parity: ${7 - failed}/7`);
process.exitCode = failed ? 1 : 0;
