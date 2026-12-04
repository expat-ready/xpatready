// PF-8s part 1 (R1.15; SA-8-3, AG-16-18): the sealed-store report, run where the database is (on AWS, as a one-off task
// on the migration task definition, PF-8s part 2's S7; locally against a copy). One JSON line: for each registered store
// (api/src/platform/secret-box/stores.ts STORES), counts by format only, never a value; a row id only for an "other" row.
// Reads DATABASE_URL once, in one read-only transaction; changes nothing. Exit 0 when read, 2 when the read failed
// (its error class only, never the message, which could carry the address).
//   tsx --tsconfig studio/api/tsconfig.json studio/tools/sealed-store-report.ts              the counts (needs DATABASE_URL)
//   tsx --tsconfig studio/api/tsconfig.json studio/tools/sealed-store-report.ts --sources    every secret setting the code reads, with its source (no database)
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { SETTINGS } from "../api/src/platform/config/settings.ts";
import { sealedStoreReport, secretSources } from "../api/src/platform/secret-box/stores.ts";

const STUDIO = join(import.meta.dirname, "..");
/** Every .ts and .mjs file of the API (the code in the image that reads settings). */
export function apiCode(root = join(STUDIO, "api", "src")): string[] {
  const out: string[] = [];
  const walk = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (/\.(ts|mjs)$/.test(n) && !/\.test\.ts$/.test(n)) out.push(readFileSync(p, "utf8")); } };
  walk(root);
  out.push(readFileSync(join(STUDIO, "deploy", "container-entry.mjs"), "utf8"));
  return out;
}

if (process.argv[1] === import.meta.filename) {
  if (process.argv.includes("--sources")) {
    const { sources, findings } = secretSources({ settings: SETTINGS, serviceTs: readFileSync(join(STUDIO, "deploy", "cdk", "lib", "service.ts"), "utf8"), code: apiCode() });
    console.log(JSON.stringify({ report: "secret-sources", sources, findings }));
    process.exit(findings.length ? 1 : 0);
  }
  const url = process.env.DATABASE_URL;
  if (!url) { console.log(JSON.stringify({ report: "sealed-store", error: "DATABASE_URL is not set" })); process.exit(2); }
  delete process.env.DATABASE_URL;
  try {
    const db = new pg.Client({ connectionString: url });
    await db.connect();
    console.log(JSON.stringify(await sealedStoreReport(db)));
    await db.end();
  } catch (e) {
    console.log(JSON.stringify({ report: "sealed-store", error: `the read failed (${(e as { code?: string }).code ?? (e as Error).name})` }));
    process.exit(2);
  }
}
