// QA-1110, QA-1123 (EXPERIENCE §1 [M], BIC-19): every type size in web/src is on the team scale that
// web/src/styles/tokens.tokens.json holds (scale.font-size: 12, 14, 16, 18, 24 px). Fails on any size off it, with no
// baseline: a Tailwind size class whose size is off the scale (text-xl is 20 px, text-3xl 30 px …), any arbitrary
// text-[…] or text-(…) that is not a colour (13px, 1.5vw, 10pt, 50%, calc(), clamp(), larger, length:…: a one-off even
// when its value is on the scale), a CSS font-size, font shorthand or @apply off the scale, a sheet that redefines a
// Tailwind size (--text-xs: …), and a fontSize (object key, shorthand, JSX attribute, style.fontSize =, setProperty) or
// font shorthand in code off it; a size the check cannot read (a variable) fails too. Scale tokens (var(--er-font-size-*),
// var(--text-xs|sm|base|lg|2xl)) and inherit pass. Reads code only (string and template literals in .ts/.tsx/.js/.mjs,
// through the TypeScript parser, not JSX text; .css with comments removed), so a comment or sentence naming a size is not
// counted. Skips the generated web/src/styles/tokens.css (its sizes come from the token file).
//   node studio/tools/type-scale.mjs          check (exit 1 on any off-scale size, each named with file and line)
// TYPE_ROOT (env) points the check at another studio-shaped folder (web/src and the token file): the test proves a fail.
// UI-BAR-ENFORCE item 2 (R1.80, 17 Dec): spacing. The token file's scale.space is "a 4 px grid" (4, 8, 16, 24, 32 px).
// --space counts padding, margin and gap off that grid in the same code: a Tailwind fractional step (p-0.5, gap-1.5, p-0.75, m-px …),
// an arbitrary p-[…]/gap-[…] whose value is not a multiple of 4 px or a var(--er-space-*) token, and a CSS or style
// padding/margin/gap value off the grid. Main held SPACE_BASELINE when the check began (mostly Tailwind half steps), so it
// is a ratchet like count-hex.mjs, not zero: a rise fails; a fall asks to lower the number in the same PR.
// (Corner radii are already zero-baseline in tests/check_pl22_tokens_guard.ts, PL-22c, so radius is not counted here.)
//   node studio/tools/type-scale.mjs --space  check spacing (exit 1 on a rise above SPACE_BASELINE; --list: each one)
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

const NAMED = /(?<![\w-])(?:[\w&>[\]=*.:-]+:)?!?text-(xs|sm|base|lg|[2-9]?xl)!?(?=$|[\s"'`/!};])/g;
// Every arbitrary text-[…] or text-(…) is a one-off size unless it is a colour (Tailwind 4 reads a colour, or a bare var(),
// as text colour; anything else, a length, %, calc(), clamp(), a keyword or a length: hint, as a font size).
const ARBITRARY = /(?<![\w-])(?:[\w&>[\]=*.:-]+:)?!?text-(\[[^\]\s]+\]|\([^)\s]+\))/g;
const COLOUR = /^(?:color:|#|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(|var\(--color|var\(--[\w-]*colou?r|(?:currentcolor|transparent|inherit)$|--color)/i;
const SIZE_WORDS = /^(?:xx?x?-small|small|medium|large|xx?x?-large|smaller|larger|math)$/i;
const isColour = (v) => COLOUR.test(v) || /^(?:var\()?--(?!text-|er-font-size)[\w-]+\)?$/.test(v) || /^theme\(colou?rs?[.(]/i.test(v) || (/^[a-z]+$/i.test(v) && !SIZE_WORDS.test(v));
/** A size value is on the scale: a px/rem/em number on it, a scale token (--er-font-size-*, --text-xs|sm|base|lg|2xl) or inherit. */
const onScale = (v, scale) => {
  const t = String(v).trim().replace(/\s*!important$/i, "");
  if (/^(?:inherit|var\(--er-font-size-(?:xs|sm|md|lg|xl)(?:,[^)]*)?\)|var\(--text-(?:xs|sm|base|lg|2xl)(?:,[^)]*)?\))$/.test(t)) return true;
  const m = t.match(/^(\d*\.?\d+)(px|rem)?$/);
  return !!m && scale.includes(m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1]));
};
/** The size inside a CSS font shorthand ("italic 600 13px/1.4 Inter" → "13px"), or null when it names none. */
const shorthandSize = (v) => (String(v).match(/(?:^|\s)((?:\d*\.?\d+)(?:px|rem|em|pt|%|vw|vh)|xx?-small|small|medium|large|xx?-large|smaller|larger)(?=\/|\s|$)/) ?? [])[1] ?? null;

/** Off-scale sizes in one file's code: [{ line, found }]. */
export function offScale(file, text, scale) {
  const bad = [];
  const lineOf = (pos) => text.slice(0, pos).split("\n").length;
  const scan = (s, at) => {
    for (const m of s.matchAll(NAMED)) if (!scale.includes(TAILWIND[m[1]])) bad.push({ line: lineOf(at + m.index), found: `${m[0]} (${TAILWIND[m[1]]} px)` });
    for (const m of s.matchAll(ARBITRARY)) if (!isColour(m[1].slice(1, -1))) bad.push({ line: lineOf(at + m.index), found: `${m[0]} (a one-off size)` });
  };
  // CSS rules, in a .css file or in a code string (cssText, a template sheet): at is the code's offset in the file.
  const css = (code, at, sheet) => {
    for (const m of code.matchAll(/(?<![\w-])font-size\s*:\s*([^;}"'`]+)/g)) if (!onScale(m[1], scale)) bad.push({ line: lineOf(at + m.index), found: `font-size: ${m[1].trim()}` });
    for (const m of code.matchAll(/(?<![\w-])font\s*:\s*([^;}"'`]+)/g)) { const v = shorthandSize(m[1]); if (v && !onScale(v, scale)) bad.push({ line: lineOf(at + m.index), found: `font: ${m[1].trim()}` }); }
    for (const m of code.matchAll(/@apply\s+([^;}]+)/g)) scan(m[1], at + m.index + m[0].indexOf(m[1]));
    // A sheet that defines a Tailwind size (a new --text-<name> makes a new text-<name> class; redefining a built-in one
    // moves it) or the scale's own --er-font-size-* (only the generated tokens.css, from the token file, may).
    // Sub-keys such as --text-xs--line-height are not sizes.
    if (sheet) for (const m of code.matchAll(/(?<![\w-])(--text-[a-z0-9]+(?:-[a-z0-9]+)*|--er-font-size-[a-z0-9-]+)\s*:\s*([^;}]+)/gi)) if (!/--text-[a-z0-9-]*--/i.test(m[1])) bad.push({ line: lineOf(at + m.index), found: `${m[1]}: ${m[2].trim()} (defines a type size outside the token file)` });
  };
  if (file.endsWith(".css")) {
    css(text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " ")), 0, true);
    return bad;
  }
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : file.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  const valueOf = (init) => {
    if (!init) return { known: false };
    if (ts.isJsxExpression(init)) return valueOf(init.expression);
    if (ts.isNumericLiteral(init)) return { known: true, v: init.text };
    if (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) return { known: true, v: init.text };
    return { known: false };
  };
  const sizeAt = (node, name, init) => { const r = valueOf(init); if (!r.known || !onScale(r.v, scale)) bad.push({ line: lineOf(node.getStart(src)), found: `${name}: ${init ? init.getText(src) : "(shorthand)"}${r.known ? "" : " (a size the check cannot read: use a scale class)"}` }); };
  const fontAt = (node, init) => { const r = valueOf(init); const v = r.known ? shorthandSize(r.v) : null; if (!r.known || (v && !onScale(v, scale))) bad.push({ line: lineOf(node.getStart(src)), found: `font: ${init.getText(src)}` }); };
  const nameOf = (n) => { if (!n) return null; if (ts.isComputedPropertyName(n)) return nameOf(n.expression); const t = ts.isIdentifier(n) || ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? n.text : null; return t === "font-size" ? "fontSize" : t; };
  const walk = (node) => {
    // Code strings only: JSX text is what a person reads, never a class list.
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) { scan(node.text, node.getStart(src)); css(node.text, node.getStart(src), false); }
    if (ts.isPropertyAssignment(node) && nameOf(node.name) === "fontSize") sizeAt(node, "fontSize", node.initializer);
    if (ts.isBindingElement(node) && node.initializer && nameOf(node.propertyName ?? node.name) === "fontSize") sizeAt(node, "fontSize", node.initializer);
    if (ts.isPropertyAssignment(node) && nameOf(node.name) === "font") fontAt(node, node.initializer);
    if (ts.isShorthandPropertyAssignment(node) && node.name.text === "fontSize") sizeAt(node, "fontSize", undefined);
    if (ts.isJsxAttribute(node) && nameOf(node.name) === "fontSize") sizeAt(node, "fontSize", node.initializer);
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(node.left)) {
      if (node.left.name.text === "fontSize") sizeAt(node, "fontSize", node.right);
      if (node.left.name.text === "font") fontAt(node, node.right);
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "setProperty" && node.arguments.length >= 2) {
      const prop = valueOf(node.arguments[0]).v;
      if (prop === "font-size") sizeAt(node, "font-size", node.arguments[1]);
      if (prop === "font") fontAt(node, node.arguments[1]);
    }
    ts.forEachChild(node, walk);
  };
  walk(src);
  return bad;
}

/** Spacing off the 4 px grid, counted 17 Dec 2026 on origin/main c69e7067c0 (613; 612 at 79ec80a4a0, before SIGNUP-SOON's third
 *  mt-0.5, fresh reviewer I1 on #7534). Set before the ratchet reached main; from its merge on: lower it, never raise it. */
export const SPACE_BASELINE = 613;
const SPACE_UTIL = String.raw`(?:p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y)`;
const SPACE_CLASS = new RegExp(String.raw`(?<![\w-])(?:[\w&>[\]=*.:-]+:)?!?-?${SPACE_UTIL}-(px|\d+\.\d+|\[[^\]\s]+\]|\([^)\s]+\))!?(?=$|[\s"'\`/!};])`, "g");
/** A spacing value is on the grid: 0, auto, a px or rem multiple of 4 px, or a --er-space-* / --spacing token. */
export const onGrid = (v) => {
  // Unwrap a Tailwind arbitrary value: [x] whole, (--x) as var(--x) (review r1 I4: the old strip ate var()'s own ")").
  let t = String(v).trim().replace(/\s*!important$/i, "");
  if (/^\[.*\]$/.test(t)) t = t.slice(1, -1); else if (/^\(--[\w-]+\)$/.test(t)) t = `var${t}`;
  if (/^(?:0|auto|none|inherit|var\(--(?:er-space-[\w-]+|spacing[\w-]*)(?:,[^)]*)?\))$/.test(t)) return true;
  const m = t.match(/^-?(\d*\.?\d+)(px|rem)?$/);
  if (!m) return false;
  const px = m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1]);
  return px % 4 === 0;
};
const SPACE_PROP = /(?<![\w-])(?:padding|margin|gap|row-gap|column-gap)(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?\s*:\s*([^;}"'`]+)/g;
const SPACE_KEY = /^(?:padding|margin)(?:Top|Right|Bottom|Left|Inline|Block|InlineStart|InlineEnd|BlockStart|BlockEnd|X|Y)?$|^(?:gap|rowGap|columnGap)$/;

/** Spacing off the grid in one file's code: [{ line, found }]. */
export function offGrid(file, text) {
  const bad = [];
  const lineOf = (pos) => text.slice(0, pos).split("\n").length;
  const scan = (str, at) => { for (const m of str.matchAll(SPACE_CLASS)) { const v = m[1]; if (v === "px" || /^\d+\.\d+$/.test(v) || !onGrid(v)) bad.push({ line: lineOf(at + m.index), found: m[0] }); } };
  const css = (code, at) => { for (const m of code.matchAll(SPACE_PROP)) for (const v of m[1].trim().split(/\s+/)) if (!onGrid(v)) { bad.push({ line: lineOf(at + m.index), found: m[0].trim() }); break; } };
  if (file.endsWith(".css")) {
    const code = text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
    css(code, 0);
    for (const m of code.matchAll(/@apply\s+([^;}]+)/g)) scan(m[1], m.index + m[0].indexOf(m[1]));
    return bad;
  }
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : file.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  const walk = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) { scan(node.text, node.getStart(src)); css(node.text, node.getStart(src)); }
    if (ts.isPropertyAssignment(node) && (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) && SPACE_KEY.test(node.name.text)) {
      const i = node.initializer;
      const v = ts.isNumericLiteral(i) ? i.text : ts.isStringLiteral(i) || ts.isNoSubstitutionTemplateLiteral(i) ? i.text : null;
      if (v !== null && v.trim().split(/\s+/).some((x) => !onGrid(x))) bad.push({ line: lineOf(node.getStart(src)), found: node.getText(src) });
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

export function checkSpace(root = STUDIO) {
  return files(join(root, AREA)).map((f) => relative(root, f)).filter(wanted).flatMap((f) => offGrid(f, readFileSync(join(root, f), "utf8")).map((b) => ({ file: f, ...b })));
}

if (import.meta.url === `file://${process.argv[1]}` && process.argv.includes("--space")) {
  const bad = checkSpace(), base = Number(process.env.SPACE_BASELINE ?? SPACE_BASELINE);
  if (process.argv.includes("--list") || bad.length > base) for (const b of bad) console.log(`  ${b.file}:${b.line}  ${b.found}`);
  if (bad.length > base) { console.log(`FAIL  spacing off the 4 px grid in ${AREA}: ${bad.length}, above ${base}. Use the grid (p-1, p-2, p-4, p-6, p-8 …) or a --er-space-* token.`); process.exit(1); }
  console.log(`PASS  spacing off the 4 px grid in ${AREA}: ${bad.length} (at most ${base})${bad.length < base ? `: lower SPACE_BASELINE in tools/type-scale.mjs to ${bad.length}` : ""}`);
} else if (import.meta.url === `file://${process.argv[1]}`) {
  const scale = scaleOf(), bad = check();
  for (const b of bad) console.log(`  ${b.file}:${b.line}  ${b.found}`);
  if (bad.length) { console.log(`FAIL  ${bad.length} type sizes in ${AREA} are off the team scale (${scale.join(", ")} px). Use text-xs, text-sm, text-base, text-lg or text-2xl.`); process.exit(1); }
  console.log(`PASS  every type size in ${AREA} is on the team scale (${scale.join(", ")} px)`);
}
