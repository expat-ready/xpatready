// DD-3 (CR-713, R1.1): the production image runs tsc's output (api/tsconfig.build.json, each .js beside its .ts), and
// tsc's rewriteRelativeImportExtensions rewrites import paths only. A file name written as a string the code then loads
// (new Worker(new URL("./x.ts", import.meta.url)), new URL("./x.ts", …) handed to a loader) stays ".ts" in the image and
// fails there (review round 1, Important: the docx worker). This sweep refuses a literal .ts/.tsx/.mts file name inside
// new URL( or new Worker( in the code the API compiles; the name is built from the loading file's own kind instead
// (extname(fileURLToPath(import.meta.url)), features.ts SRC_EXT). No server, no database, no model call (US$0).
//   tsx --tsconfig api/tsconfig.json studio/tests/check_dd3_compiled_paths.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { SRC_EXT } from "../api/src/features.ts";

const STUDIO = dirname(dirname(fileURLToPath(import.meta.url))), PROTOTYPE = dirname(STUDIO);
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail)}` : ""}`); };

/** Each `new URL(` or `new Worker(` whose first argument holds a literal file name ending in .ts, .tsx or .mts. */
export function literalTsLoads(source: string): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(/new\s+(?:URL|Worker)\s*\(\s*(?:new\s+URL\s*\(\s*)?(["'`])([^"'`]*?\.(?:ts|tsx|mts))\1/g)) out.push(m[0]);
  return out;
}

const walk = (d: string, acc: string[] = []): string[] => {
  for (const e of readdirSync(d)) {
    if (e === "node_modules" || e === "tests" || e.startsWith(".")) continue;
    const p = join(d, e);
    if (statSync(p).isDirectory()) walk(p, acc); else if (/\.ts$/.test(e) && !/\.d\.ts$/.test(e)) acc.push(p);
  }
  return acc;
};
// The code api/tsconfig.build.json compiles: all of api/src and what it imports (engine, ports, contracts, p2, p5, the shared contracts).
const roots = [join(STUDIO, "api", "src"), join(STUDIO, "engine"), join(STUDIO, "ports"), join(STUDIO, "contracts"), join(PROTOTYPE, "contracts"), join(PROTOTYPE, "p5")];
const files = [...roots.flatMap((r) => walk(r)), ...readdirSync(join(PROTOTYPE, "p2")).filter((f) => /\.ts$/.test(f)).map((f) => join(PROTOTYPE, "p2", f))];
const hits = files.flatMap((f) => literalTsLoads(readFileSync(f, "utf8")).map((h) => `${relative(PROTOTYPE, f)}: ${h}`));

ok("DD-3 pass: no new URL( or new Worker( names a literal .ts file in the code the API compiles", hits.length === 0, hits.length ? hits.slice(0, 5) : undefined);
ok("DD-3 pass: the sweep read the compiled code (api/src, engine, ports, contracts, p2, p5)", files.length > 300, files.length);
const docx = readFileSync(join(STUDIO, "api", "src", "front-office", "retainers", "docx.ts"), "utf8");
ok("DD-3 pass: the docx worker is started from the file of docx.ts's own kind", /new Worker\(new URL\(`\.\/docx-worker\$\{extname\(fileURLToPath\(import\.meta\.url\)\)\}`, import\.meta\.url\)/.test(docx));
ok("DD-3 pass: under tsx the loaders' kind is .ts (the compiled image's is .js)", SRC_EXT === ".ts", SRC_EXT);
// Planted fails: each shape the image would break on is caught; a built name and a .mjs worker are not.
ok("DD-3 fail: new Worker(new URL(\"./w.ts\", import.meta.url)) is caught", literalTsLoads(`const w = new Worker(new URL("./w.ts", import.meta.url));`).length === 1);
ok("DD-3 fail: new URL('../x/y.mts', import.meta.url) and new Worker(`./z.tsx`) are caught", literalTsLoads(`new URL('../x/y.mts', import.meta.url); new Worker(\`./z.tsx\`)`).length === 2);
ok("DD-3 pass: a name built from the file's own kind, and a .mjs worker, are not findings", literalTsLoads("new Worker(new URL(`./w${extname(fileURLToPath(import.meta.url))}`, import.meta.url)); new Worker(new URL(\"./xfa.mjs\", import.meta.url));").length === 0);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
