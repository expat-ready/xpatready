// The token scan PL-22b's check and PL-22c's guard share (P-993 (3), P-994): off-token corner radii and raw hex colours
// written in one file's code (comments are not code). Moved here unchanged from tests/check_pl22b_components.ts (PL-22c),
// so the components check and the whole-app guard read every form the same way. A radius is on the tokens when
// Tailwind 4's value for it (read from node_modules/tailwindcss/theme.css, not remembered) is one of the token file's
// scale.radius values (4/8/12 px), or it is none/full, or it reads an --er-radius-* token.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

export const STUDIO = join(import.meta.dirname, "..", "..");
// The token file's radii, in px.
export const tokens = JSON.parse(readFileSync(join(STUDIO, "web", "src", "styles", "tokens.tokens.json"), "utf8"));
export const RADII = Object.entries(tokens.scale.radius).filter(([k]) => !k.startsWith("$")).map(([, v]) => (v as { $value: { value: number; unit: string } }).$value).map((v) => (v.unit === "rem" ? v.value * 16 : v.value));

// Tailwind's own radius scale, read from the installed package (4.3.1): --radius-<name> and the bare `rounded`'s --radius.
const theme = readFileSync(join(STUDIO, "node_modules", "tailwindcss", "theme.css"), "utf8");
export const TW = new Map<string, number>([...theme.matchAll(/--radius(?:-([a-z0-9]+))?:\s*([\d.]+)rem;/g)].map((m) => [m[1] ?? "", Number(m[2]) * 16]));

/** The off-token corner radii written in one file's code strings (comments are not code). */
const SIDE = "(?:s|e|t|r|b|l|ss|se|ee|es|tl|tr|br|bl)";
const RADIUS = new RegExp(String.raw`(?<![\w-])(?:[\w\[\]&>:*@/=-]+:)?!?rounded(?:-${SIDE})?(?:-(\[[^\]\s]+\]|\([^)\s]+\)|[a-z0-9]+))?!?(?![\w-])`, "g");
const TOKEN_VAR = /^var\(--er-radius-(?:sm|md|lg)\)$/;
const onToken = (suffix: string | undefined) => {
  if (suffix === undefined) return RADII.includes(TW.get("") ?? -1);
  if (suffix === "none" || suffix === "full") return true;
  // Tailwind 4 reads a variable as rounded-(--x) or rounded-[var(--x)]; rounded-[--x] is not a variable to it (review r1 Nit 1).
  if (/^\[var\(--er-radius-(?:sm|md|lg)\)\]$|^\(--er-radius-(?:sm|md|lg)\)$/.test(suffix)) return true;
  if (TW.has(suffix)) return RADII.includes(TW.get(suffix)!);
  return false; // an arbitrary value (rounded-[8px]) is never the token, even at the same size: it would not follow a token change
};
// Every CSS radius property, whole or one corner, in kebab or camel case (breaker r1 B3-B5): border-radius,
// border-top-left-radius, borderStartStartRadius, ...
// With a -webkit- prefix too (PL-22c breaker r1 m2: WebkitBorderRadius, -webkit-border-radius).
const PROP = String.raw`(?:-?webkit-?)?border-?(?:(?:top|bottom|start|end)-?(?:left|right|start|end)-?)?radius`;
const PROP_KEY = new RegExp(`^${PROP}$`, "i");
const CSS_DECL = new RegExp(String.raw`(?<![\w-])(${PROP})\s*:\s*([^;"'\`}\]]+)`, "gi");
// A Tailwind radius variable redefined (breaker r1 m1): rounded-lg then draws whatever --radius-lg says.
const RADIUS_VAR = /--radius(?:-[a-z0-9]+)?\s*:/i;
/** Raw hex colours in one string: count-hex's pattern, but `_` (a space in Tailwind 4 arbitrary values) also ends a
 *  colour (breaker r1 B1: shadow-[0_0_0_1px_#7c3aed]). */
const HEX = /(?<![A-Za-z0-9&#-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![A-Za-z0-9-])/g;
/** A hex colour written URL-encoded, as in an inline SVG data URI (`fill='%23123456'`; PL-22c part 4 breaker m2). */
const ENC_HEX = /%23(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-fA-F])/g;
const keyText = (n: ts.PropertyName | ts.Node, src: ts.SourceFile) => (ts.isComputedPropertyName(n) ? n.expression.getText(src) : n.getText(src)).replace(/^["'`]|["'`]$/g, "");
const tokenValue = (e: ts.Expression) => (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) && TOKEN_VAR.test(e.text.trim());

/** A style sheet's code with its comments blanked, read in one left-to-right pass (PL-22c part 2 breaker m1): a quoted
 *  string and an unquoted url(…) are code whatever they hold ("a//b", url(//cdn…)); outside them "/*" opens a block
 *  comment and, in .scss only, "//" opens a line comment (so "// see /*" on one line hides nothing on the next). */
export function cssCode(text: string, scss: boolean): string {
  let out = "", i = 0;
  while (i < text.length) {
    const c = text[i], two = text.slice(i, i + 2);
    if (c === '"' || c === "'") { let j = i + 1; while (j < text.length && text[j] !== c && text[j] !== "\n") j += text[j] === "\\" ? 2 : 1; out += text.slice(i, j + 1); i = j + 1; continue; }
    if (/^url\(/i.test(text.slice(i, i + 4))) { let j = i + 4; while (j < text.length && /\s/.test(text[j])) j++; if (text[j] !== '"' && text[j] !== "'") { const k = text.indexOf(")", j); const e = k < 0 ? text.length : k + 1; out += text.slice(i, e); i = e; continue; } }
    if (two === "/*") { const k = text.indexOf("*/", i + 2); i = k < 0 ? text.length : k + 2; out += " "; continue; }
    if (scss && two === "//") { const k = text.indexOf("\n", i); i = k < 0 ? text.length : k; continue; }
    out += c; i++;
  }
  return out;
}

/** Off-token corner radii and raw hex colours written in one file's code (comments are not code). A class name built at
 *  run time (`rounded-${s}`, "rounded-" + "md") is not resolved: a code check cannot know its value. */
export function scanFile(file: string, text: string): { radii: string[]; hex: string[] } {
  const radii: string[] = [], hex: string[] = [];
  // Style sheets: .css and the forms Vite bundles as CSS with nothing installed (.pcss, .postcss); .scss, .sass and .less
  // also take // line comments. Code: JS and TS in any module form. Any other text (JSON, SVG, HTML: Vite imports them and
  // Tailwind reads them through @source) is read whole as text (PL-22c part 4 breaker m1).
  if (/\.(?:css|pcss|postcss)$/.test(file)) { scanString(cssCode(text, false), radii, hex); return { radii, hex }; }
  if (/\.(?:scss|sass|less)$/.test(file)) { scanString(cssCode(text, true), radii, hex); return { radii, hex }; }
  if (!/\.(?:[jt]sx?|[cm][jt]s)$/.test(file)) { scanString(text, radii, hex); return { radii, hex }; }
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /\.[jt]sx$/.test(file) ? ts.ScriptKind.TSX : /\.[cm]?js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS);
  const walk = (n: ts.Node) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isJsxText(n)) scanString(n.text, radii, hex);
    if (ts.isPropertyAssignment(n)) {
      const k = keyText(n.name, src);
      if (PROP_KEY.test(k) && !tokenValue(n.initializer)) radii.push(n.getText(src));
      if (/^--radius/i.test(k)) radii.push(n.getText(src));
    }
    if (ts.isShorthandPropertyAssignment(n) && PROP_KEY.test(n.name.text)) radii.push(n.getText(src)); // { borderRadius }: a value the check cannot read
    // el.style.borderRadius = "6px" and el.style.setProperty("border-radius", "6px") (PL-22c breaker r1 m2).
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && (ts.isPropertyAccessExpression(n.left) || ts.isElementAccessExpression(n.left))) {
      const k = ts.isPropertyAccessExpression(n.left) ? n.left.name.text : keyText(n.left.argumentExpression, src);
      if (PROP_KEY.test(k) && !tokenValue(n.right)) radii.push(n.getText(src));
    }
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === "setProperty" && n.arguments.length >= 2) {
      const [k, v] = n.arguments;
      if ((ts.isStringLiteral(k) || ts.isNoSubstitutionTemplateLiteral(k)) && (PROP_KEY.test(k.text) || /^--radius/i.test(k.text)) && !tokenValue(v)) radii.push(n.getText(src));
    }
    ts.forEachChild(n, walk);
  };
  walk(src);
  return { radii, hex };
}
function scanString(s: string, radii: string[], hex: string[]) {
  for (const m of s.matchAll(RADIUS)) if (!onToken(m[1])) radii.push(m[0]);
  for (const m of s.matchAll(CSS_DECL)) if (!TOKEN_VAR.test(m[2].trim().replace(/_/g, " ").replace(/\s*!important$/, ""))) radii.push(m[0]);
  if (RADIUS_VAR.test(s)) radii.push(s.match(RADIUS_VAR)![0]);
  for (const m of s.matchAll(HEX)) hex.push(m[0]);
  for (const m of s.matchAll(ENC_HEX)) hex.push(m[0]);
}
export const offTokenRadii = (file: string, text: string) => scanFile(file, text).radii;
export const rawHex = (file: string, text: string) => scanFile(file, text).hex.length;
