// PL-10 (CR-354): raw hex colour ratchet for web/src. Counts hex colours (#rgb, #rgba, #rrggbb, #rrggbbaa) written in
// code: string and template literals and JSX text in .ts/.tsx/.js/.mjs (read with the TypeScript parser, so comments and
// "#2624"-style references in comments are not counted), and declarations in .css with comments removed. Skips the
// generated web/src/styles/tokens.css: its colours come from the token file. Fails when the total rises above
// tools/hex-baseline.json. New colours go in web/src/styles/tokens.tokens.json; lower the baseline when a screen moves
// its colours to tokens; never raise it.
//   node studio/tools/count-hex.mjs                   check against the baseline (exit 1 on a rise)
//   node studio/tools/count-hex.mjs --against <ref>   check against the total at that commit (a merge-queue batch)
//   node studio/tools/count-hex.mjs --list            every file with its count
// Test: studio/tests/check_pl10_tokens.ts.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import ts from "../node_modules/typescript/lib/typescript.js";

// HEX_ROOT (env) points the count at another studio-shaped folder (web/src, tools/hex-baseline.json): the test proves a rise fails.
const STUDIO = process.env.HEX_ROOT || join(import.meta.dirname, "..");
const AREA = "web/src";
/** This script's own path, and where a studio-shaped folder keeps its baseline (a test uses both without naming folders). */
export const SCRIPT = fileURLToPath(import.meta.url);
export const baselineOf = (root) => join(root, "tools", "hex-baseline.json");
export const GENERATED = ["web/src/styles/tokens.css"];
const HEX = /(?<![\w&#])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
const wanted = (f) => /\.(tsx?|m?js|css)$/.test(f) && !f.endsWith(".d.ts") && !GENERATED.includes(f);
const files = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : [p]; });
const hexIn = (s) => (s.match(HEX) ?? []).length;

/** Raw hex colours written in one file's code (not its comments). */
export function countHex(file, text) {
  if (file.endsWith(".css")) return hexIn(text.replace(/\/\*[\s\S]*?\*\//g, ""));
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : file.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  let n = 0;
  const walk = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) n += hexIn(node.text);
    ts.forEachChild(node, walk);
  };
  walk(src);
  return n;
}

export function perFile() {
  return Object.fromEntries(files(join(STUDIO, AREA)).map((f) => relative(STUDIO, f)).filter(wanted).map((f) => [f, countHex(f, readFileSync(join(STUDIO, f), "utf8"))]));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const per = perFile();
  const total = Object.values(per).reduce((s, n) => s + n, 0);
  const base = JSON.parse(readFileSync(baselineOf(STUDIO), "utf8"));
  const at = process.argv.indexOf("--against");
  if (at > 0) {
    const ref = process.argv[at + 1];
    const git = (...a) => execFileSync("git", a, { cwd: STUDIO, encoding: "utf8", maxBuffer: 1 << 28 });
    const top = git("rev-parse", "--show-prefix").trim();
    const old = git("ls-tree", "-r", "--name-only", ref, "--", AREA).split("\n").filter(wanted);
    base.total = old.reduce((s, f) => s + countHex(f, git("show", `${ref}:${top}${f}`)), 0);
  }
  if (process.argv.includes("--list")) for (const [f, n] of Object.entries(per).filter(([, n]) => n).sort((a, b) => b[1] - a[1])) console.log(`${String(n).padStart(4)}  ${f}`);
  if (total > base.total) { console.log(`FAIL  raw hex colours in ${AREA}: ${total}, above ${base.total}. Put the colour in web/src/styles/tokens.tokens.json and use its token.`); process.exit(1); }
  console.log(`PASS  raw hex colours in ${AREA}: ${total} (at most ${base.total})${total < base.total && at < 0 ? `: lower tools/hex-baseline.json to ${total}` : ""}`);
}
