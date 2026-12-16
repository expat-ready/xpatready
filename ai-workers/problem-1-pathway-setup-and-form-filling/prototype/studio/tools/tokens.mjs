// PL-10 (CR-354, P-944): one design-token file for the web app and the email layout. Reads the DTCG 2025.10 file
// web/src/styles/tokens.tokens.json and writes, byte for byte, the two files built from it:
//   web/src/styles/tokens.css                              the CSS custom properties the web app reads (Tailwind @theme)
//   api/src/platform/messages/layout/email-tokens.ts       the email layout's colours, sizes and spacing
// Our own code, no package (STANDARDS §1). Never edit the two outputs by hand: --check fails on any difference.
//   node studio/tools/tokens.mjs           write both files from the token file
//   node studio/tools/tokens.mjs --check   exit 1 when either file differs from what the token file builds
// Groups: `erv2` → :root (--erv2-*: the team's palette and ramps, never read by components); `color`, `shadow`, `font`
// → @theme (--color-*, --shadow-*, --font-*); `scale` → :root (--er-font-size-*, --er-space-*, --er-radius-*: named
// apart from Tailwind's own --text-*, --spacing and --radius-* so no utility changes); `email` → email-tokens.ts only.
// A colour's dark-theme value is its $extensions["com.expatready.modes"].dark (the [data-theme='dark'] sheet).
// Test: studio/tests/check_pl10_tokens.ts.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// TOKENS_ROOT (env) points the script at another studio-shaped folder: the test runs --check on a hand-edited copy there.
const STUDIO = process.env.TOKENS_ROOT || join(import.meta.dirname, "..");
/** This script's own path, so a test can run it without naming its folder (select-suites reads folder names). */
export const SCRIPT = fileURLToPath(import.meta.url);
export const PATHS = {
  json: join(STUDIO, "web", "src", "styles", "tokens.tokens.json"),
  css: join(STUDIO, "web", "src", "styles", "tokens.css"),
  ts: join(STUDIO, "api", "src", "platform", "messages", "layout", "email-tokens.ts"),
};
const MODES = "com.expatready.modes";
const WIDTH = 120;

const isToken = (n) => n && typeof n === "object" && "$value" in n;
const children = (g) => Object.entries(g).filter(([k]) => !k.startsWith("$"));

/** Every token under a group, depth first, with its path and its type (own, else the nearest group's). */
function walk(group, path = [], type) {
  const t = group.$type ?? type;
  return children(group).flatMap(([k, n]) => {
    if (!/^[a-z0-9-]+$/.test(k)) throw new Error(`token name "${[...path, k].join(".")}": lower case letters, digits and - only`);
    return isToken(n) ? [{ path: [...path, k], node: n, type: n.$type ?? t }] : walk(n, [...path, k], t);
  });
}

const hex2 = (n) => Math.round(n * 255).toString(16).padStart(2, "0");
/** A colour $value as CSS hex. Its sRGB components and its hex must agree (a hand edit of one alone is refused). */
function colour(v, where) {
  if (typeof v !== "object" || v.colorSpace !== "srgb" || !Array.isArray(v.components) || v.components.length !== 3 || typeof v.hex !== "string") throw new Error(`${where}: a colour is { colorSpace: "srgb", components: [r, g, b], hex }`);
  const fromParts = "#" + v.components.map(hex2).join("");
  if (fromParts !== v.hex.toLowerCase()) throw new Error(`${where}: components ${JSON.stringify(v.components)} give ${fromParts}, hex says ${v.hex}`);
  return v.hex.toLowerCase() + (v.alpha === undefined || v.alpha === 1 ? "" : hex2(v.alpha));
}
const dimension = (v, where) => { if (typeof v?.value !== "number" || !["px", "rem", "em"].includes(v.unit)) throw new Error(`${where}: a dimension is { value, unit }`); return `${v.value}${v.unit}`; };
/** Words in lines of at most `max` characters (a longer word keeps its own line). */
const words = (text, max) => { const out = []; let line = ""; for (const w of text.split(/\s+/)) { if (line && line.length + 1 + w.length > max) { out.push(line); line = w; } else line = line ? `${line} ${w}` : w; } if (line) out.push(line); return out; };
const family = (v, sep) => (Array.isArray(v) ? v : [v]).map((f) => (/\s/.test(f) ? `'${f}'` : f)).join(sep);

export function build(doc) {
  const all = new Map(walk(doc).map((t) => [t.path.join("."), t]));
  const ref = (s) => typeof s === "string" && /^\{[a-z0-9.-]+\}$/.test(s) ? s.slice(1, -1) : null;
  const cssName = (path) => {
    const [g, ...rest] = path;
    if (g === "scale") return `--er-${rest.join("-")}`;
    if (["erv2", "color", "shadow", "font"].includes(g)) return `--${path.join("-")}`;
    return null;
  };
  /** A value as CSS: an alias becomes var(--name) when the target has a CSS name, else the target's own value. */
  const css = (v, type, where) => {
    const r = ref(v);
    if (r) { const t = all.get(r); if (!t) throw new Error(`${where}: alias {${r}} names no token`); const n = cssName(t.path); return n ? `var(${n})` : css(t.node.$value, t.type, r); }
    if (type === "color") return colour(v, where);
    if (type === "dimension") return dimension(v, where);
    if (type === "fontFamily") return family(v, ", ");
    if (type === "shadow") return (Array.isArray(v) ? v : [v]).map((s) => [s.inset ? "inset" : "", css(s.offsetX, "dimension", where), css(s.offsetY, "dimension", where), s.blur ? css(s.blur, "dimension", where) : "", s.spread ? css(s.spread, "dimension", where) : "", css(s.color, "color", where)].filter(Boolean).join(" ")).join(", ");
    if (type === "number") return String(v);
    throw new Error(`${where}: type ${type} has no CSS form here`);
  };
  /** The final value (aliases followed), for files that cannot read CSS variables. */
  const plain = (v, type, where) => { const r = ref(v); if (r) { const t = all.get(r); if (!t) throw new Error(`${where}: alias {${r}} names no token`); return plain(t.node.$value, t.type, r); } return type === "fontFamily" ? family(v, ",") : css(v, type, where); };

  const wrap = (text, indent) => {
    const out = words(text, WIDTH - indent.length - 3);
    if (out.length === 1) return [`${indent}/* ${out[0]} */`];
    return [`${indent}/* ${out[0]}`, ...out.slice(1, -1).map((l) => `${indent}   ${l}`), `${indent}   ${out.at(-1)} */`];
  };
  /** One sheet: each group's description as a heading, each token's description above its declaration. */
  const sheet = (groups, pick) => {
    const lines = [];
    for (const [gpath, g] of groups) {
      const toks = walk(g, gpath).map((t) => all.get(t.path.join("."))).filter(pick);
      if (!toks.length) continue;
      if (lines.length) lines.push("");
      if (g.$description && pick.describe) lines.push(...wrap(`── ${g.$description} ──`, "  "));
      for (const t of toks) { const v = pick.value(t); if (t.node.$description && pick.describe) lines.push(...wrap(t.node.$description, "  ")); lines.push(`  ${cssName(t.path)}: ${v};`); }
    }
    return lines;
  };
  const sub = (top) => children(doc[top] ?? {}).map(([k, g]) => [[top, k], g]);
  const light = Object.assign(() => true, { value: (t) => css(t.node.$value, t.type, t.path.join(".")), describe: true });
  const dark = Object.assign((t) => t.node.$extensions?.[MODES]?.dark !== undefined, { value: (t) => css(t.node.$extensions[MODES].dark, t.type, `${t.path.join(".")} (dark)`), describe: false });
  const groupsOf = (...tops) => tops.flatMap((top) => (children(doc[top] ?? {}).some(([, n]) => isToken(n)) ? [[[top], doc[top]]] : sub(top)));

  const block = (text) => ["/**", ...text.split("\n").flatMap((p) => (p ? words(p, WIDTH - 3) : [""])).map((l) => (l ? ` * ${l}` : " *")), " */"];
  const header = doc.$description ? block(doc.$description) : [];
  const darkNote = doc.$extensions?.[MODES]?.dark?.$description;
  const cssText = [
    "/* GENERATED by studio/tools/tokens.mjs from tokens.tokens.json (PL-10). Do not edit: change the token file and run",
    "   node studio/tools/tokens.mjs; studio/tests/check_pl10_tokens.ts fails on a hand edit. */",
    ...header,
    "",
    ":root {",
    ...sheet([...groupsOf("erv2"), ...groupsOf("scale")], light),
    "}",
    "",
    "@theme {",
    ...sheet(groupsOf("color", "shadow", "font"), light),
    "}",
    "",
    ...(darkNote ? block(darkNote) : []),
    "[data-theme='dark'] {",
    "  color-scheme: dark;",
    "",
    ...sheet(groupsOf("color"), dark),
    "}",
    "",
  ].join("\n");

  const email = walk(doc.email ?? {}, ["email"], doc.email?.$type);
  const tree = {};
  for (const t of email) { let o = tree; const keys = t.path.slice(1).map((k) => k.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase())); for (const k of keys.slice(0, -1)) o = o[k] ??= {}; o[keys.at(-1)] = plain(t.node.$value, t.type, t.path.join(".")); }
  const tsText = [
    "// GENERATED by studio/tools/tokens.mjs from web/src/styles/tokens.tokens.json (PL-10). Do not edit: change the token",
    "// file and run node studio/tools/tokens.mjs; studio/tests/check_pl10_tokens.ts fails on a hand edit.",
    `export const EMAIL_TOKENS = ${JSON.stringify(tree, null, 2).replace(/"([a-zA-Z0-9]+)":/g, "$1:")} as const;`,
    "",
  ].join("\n");
  return { css: cssText, ts: tsText };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = build(JSON.parse(readFileSync(PATHS.json, "utf8")));
  if (process.argv.includes("--check")) {
    const bad = [["css", PATHS.css], ["ts", PATHS.ts]].filter(([k, p]) => { try { return readFileSync(p, "utf8") !== out[k]; } catch { return true; } });
    for (const [, p] of bad) console.log(`FAIL  ${p} differs from what tokens.tokens.json builds: run node studio/tools/tokens.mjs (never edit it by hand)`);
    if (!bad.length) console.log("PASS  tokens.css and email-tokens.ts match tokens.tokens.json byte for byte");
    process.exit(bad.length ? 1 : 0);
  }
  writeFileSync(PATHS.css, out.css); writeFileSync(PATHS.ts, out.ts);
  console.log(`wrote ${PATHS.css} and ${PATHS.ts}`);
}
