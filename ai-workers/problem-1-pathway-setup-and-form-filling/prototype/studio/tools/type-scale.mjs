// QA-1110, QA-1123 (EXPERIENCE §1 [M], BIC-19): every type size in web/src is on the team scale that
// web/src/styles/tokens.tokens.json holds (scale.font-size: 12, 14, 16, 18, 24 px). Fails on any size off it, with no
// baseline: a Tailwind size class whose size is off the scale (text-xl is 20 px, text-3xl 30 px …), any one-off
// arbitrary size (text-[13px], text-[0.8rem], text-[length:…]: a one-off even when its value is on the scale), a CSS
// font-size off the scale, or an inline fontSize off it. Reads code only (string and template literals and JSX text in
// .ts/.tsx/.js/.mjs, through the TypeScript parser; .css with comments removed), so a comment naming a size is not
// counted. Skips the generated web/src/styles/tokens.css (its sizes come from the token file).
//   node studio/tools/type-scale.mjs          check (exit 1 on any off-scale size, each named with file and line)
// TYPE_ROOT (env) points the check at another studio-shaped folder (web/src and the token file): the test proves a fail.
// Test: studio/tests/check_pl10_tokens.ts.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "../node_modules/typescript/lib/typescript.js";

const STUDIO = process.env.TYPE_ROOT || join(import.meta.dirname, "..");
const AREA = "web/src";
export const SCRIPT = fileURLToPath(import.meta.url);
export const GENERATED = ["web/src/styles/tokens.css"];
/** Tailwind 4's named font sizes, in px (its default theme; index.css overrides none of them). */
export const TAILWIND = { xs: 12, sm: 14, base: 16, lg: 18, xl: 20, "2xl": 24, "3xl": 30, "4xl": 36, "5xl": 48, "6xl": 60, "7xl": 72, "8xl": 96, "9xl": 128 };

/** The scale's sizes in px, from the token file. */
export function scaleOf(root = STUDIO) {
  const doc = JSON.parse(readFileSync(join(root, "web", "src", "styles", "tokens.tokens.json"), "utf8"));
  return Object.entries(doc.scale["font-size"]).filter(([k]) => !k.startsWith("$")).map(([, t]) => t.$value.value);
}

const NAMED = /(?<![\w-])(?:[\w-]+:)*text-(xs|sm|base|lg|[2-9]?xl)(?=$|[\s"'`/!}])/g;
const ARBITRARY = /(?<![\w-])(?:[\w-]+:)*text-\[(?:length:)?([^\]]+)\]/g;
const px = (v) => { const m = String(v).trim().match(/^(\d*\.?\d+)(px|rem|em)?$/); return m ? (m[2] === "rem" || m[2] === "em" ? Number(m[1]) * 16 : Number(m[1])) : null; };

/** Off-scale sizes in one file's code: [{ line, found }]. */
export function offScale(file, text, scale) {
  const bad = [];
  const lineOf = (pos) => text.slice(0, pos).split("\n").length;
  const scan = (s, at) => {
    for (const m of s.matchAll(NAMED)) if (!scale.includes(TAILWIND[m[1]])) bad.push({ line: lineOf(at + m.index), found: `${m[0]} (${TAILWIND[m[1]]} px)` });
    for (const m of s.matchAll(ARBITRARY)) { const v = px(m[1]); if (v !== null || /^length:/.test(m[0].split("[")[1])) bad.push({ line: lineOf(at + m.index), found: `${m[0]} (a one-off size${v !== null ? `, ${v} px` : ""})` }); }
  };
  if (file.endsWith(".css")) {
    const code = text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
    for (const m of code.matchAll(/font-size\s*:\s*([^;}]+)/g)) { const v = px(m[1]); if (!/^var\(--er-font-size-/.test(m[1].trim()) && (v === null || !scale.includes(v))) bad.push({ line: lineOf(m.index), found: `font-size: ${m[1].trim()}` }); }
    return bad;
  }
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : file.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  const walk = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) scan(node.text, node.getStart(src));
    if (ts.isPropertyAssignment(node) && /^"?fontSize"?$/.test(node.name.getText(src))) {
      const init = node.initializer, v = ts.isNumericLiteral(init) ? Number(init.text) : ts.isStringLiteral(init) ? px(init.text) : null;
      if (v === null || !scale.includes(v)) bad.push({ line: lineOf(node.getStart(src)), found: `fontSize: ${init.getText(src)}` });
    }
    ts.forEachChild(node, walk);
  };
  walk(src);
  return bad;
}

const files = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : [p]; });
const wanted = (f) => /\.(tsx?|m?js|css)$/.test(f) && !f.endsWith(".d.ts") && !GENERATED.includes(f);

export function check(root = STUDIO) {
  const scale = scaleOf(root);
  return files(join(root, AREA)).map((f) => relative(root, f)).filter(wanted).flatMap((f) => offScale(f, readFileSync(join(root, f), "utf8"), scale).map((b) => ({ file: f, ...b })));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const scale = scaleOf(), bad = check();
  for (const b of bad) console.log(`  ${b.file}:${b.line}  ${b.found}`);
  if (bad.length) { console.log(`FAIL  ${bad.length} type sizes in ${AREA} are off the team scale (${scale.join(", ")} px). Use text-xs, text-sm, text-base, text-lg or text-2xl.`); process.exit(1); }
  console.log(`PASS  every type size in ${AREA} is on the team scale (${scale.join(", ")} px)`);
}
