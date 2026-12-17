// PL-10 (CR-354, P-944): one design-token file, web/src/styles/tokens.tokens.json (DTCG 2025.10), for the web app and
// the email layout. Proves: tools/tokens.mjs rebuilds tokens.css and email-tokens.ts byte for byte from it and a hand
// edit of either is caught; a colour whose components and hex disagree is refused; the type scale has at most 5 sizes;
// the email layout reads its colours and sizes from the file (no raw hex or px in its code, and every value shows in a
// rendered email); the raw hex count in web/src is recorded (tools/hex-baseline.json) and a rise fails; every text
// colour is at least 4.5:1 on every surface in the light and the dark sheet; no type size in web/src is off the scale
// (QA-1110, tools/type-scale.mjs). Each rule has a failing case. No server,
// no model call (US$0).
//   tsx studio/tests/check_pl10_tokens.ts
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import ts from "typescript";
import { build, PATHS, SCRIPT as TOKENS } from "../tools/tokens.mjs";
import { baselineOf, countHex, SCRIPT as COUNT_HEX } from "../tools/count-hex.mjs";
import { offScale, scaleOf, SCRIPT as TYPE_SCALE } from "../tools/type-scale.mjs";
import { EMAIL_TOKENS } from "../api/src/platform/messages/layout/email-tokens.ts";
import { emailLayout } from "../api/src/platform/messages/layout/email-layout.ts";
import type { EmailBrand } from "../api/src/platform/branding/branding.ts";

const STUDIO = join(import.meta.dirname, "..");
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`); };
const node = (args: string[]) => spawnSync(process.execPath, args, { cwd: STUDIO, encoding: "utf8" });
type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- the token file is free-form JSON

const doc: Doc = JSON.parse(readFileSync(PATHS.json, "utf8"));
const built = build(doc);

// 1. The generated files are the token file's output, byte for byte; a hand edit is caught.
const check = node([TOKENS, "--check"]);
ok("PL-10 1: tokens.mjs --check passes: tokens.css and email-tokens.ts are what tokens.tokens.json builds, byte for byte", check.status === 0, check.stdout.trim());
const css = readFileSync(PATHS.css, "utf8"), tsOut = readFileSync(PATHS.ts, "utf8");
ok("PL-10 1: tokens.css equals the build", css === built.css);
ok("PL-10 1: email-tokens.ts equals the build", tsOut === built.ts);
const handEdited = css.replace("--erv2-primary-600: #0862c5;", "--erv2-primary-600: #0862c6;");
const copy = mkdtempSync(join(tmpdir(), "pl10-")), styles = join(copy, "web", "src", "styles"), layout = join(copy, "api", "src", "platform", "messages", "layout");
mkdirSync(styles, { recursive: true }); mkdirSync(layout, { recursive: true });
copyFileSync(PATHS.json, join(styles, "tokens.tokens.json")); copyFileSync(PATHS.ts, join(layout, "email-tokens.ts"));
writeFileSync(join(styles, "tokens.css"), css);
const asIs = spawnSync(process.execPath, [TOKENS, "--check"], { cwd: STUDIO, encoding: "utf8", env: { ...process.env, TOKENS_ROOT: copy } });
writeFileSync(join(styles, "tokens.css"), handEdited);
const edited = spawnSync(process.execPath, [TOKENS, "--check"], { cwd: STUDIO, encoding: "utf8", env: { ...process.env, TOKENS_ROOT: copy } });
ok("PL-10 1 fail case: on a copy, --check passes as built and exits 1 after a one-character hand edit of tokens.css, naming the file", asIs.status === 0 && edited.status === 1 && /tokens\.css differs/.test(edited.stdout), { asIs: asIs.status, edited: edited.status });
const twice = build(JSON.parse(JSON.stringify(doc)));
ok("PL-10 1: the build is stable (same file, same bytes)", twice.css === built.css && twice.ts === built.ts);

// 2. DTCG shape: a colour is { colorSpace: "srgb", components, hex } and the two must agree; an alias must name a token.
const bad: Doc = JSON.parse(JSON.stringify(doc)); bad.erv2.palette.blue.$value.hex = "#0862c6";
let refused = ""; try { build(bad); } catch (e) { refused = (e as Error).message; }
ok("PL-10 2 fail case: a colour whose hex disagrees with its components is refused", /components .* give #0862c5, hex says #0862c6/.test(refused), refused);
const dangling: Doc = JSON.parse(JSON.stringify(doc)); dangling.color.text.$value = "{erv2.neutral.950}";
refused = ""; try { build(dangling); } catch (e) { refused = (e as Error).message; }
ok("PL-10 2 fail case: an alias to a token that does not exist is refused", /names no token/.test(refused), refused);
const sizes = Object.keys(doc.scale["font-size"]).filter((k) => !k.startsWith("$"));
ok("PL-10 2: the type scale has at most 5 sizes", sizes.length >= 1 && sizes.length <= 5, sizes);
ok("PL-10 2: the file holds colour, type scale, spacing, radius and shadow", ["erv2", "color", "scale", "shadow"].every((g) => doc[g]) && ["font-size", "space", "radius"].every((g) => doc.scale[g]));

// 3. The email layout reads its colours and sizes from the file.
const layoutPath = join(STUDIO, "api", "src", "platform", "messages", "layout", "email-layout.ts");
const layoutSrc = ts.createSourceFile(layoutPath, readFileSync(layoutPath, "utf8"), ts.ScriptTarget.Latest, true);
const literals: string[] = [];
const walk = (n: ts.Node) => { if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) literals.push(n.text); if (ts.isNumericLiteral(n)) literals.push(`${n.text}#num`); ts.forEachChild(n, walk); };
walk(layoutSrc);
const raw = literals.filter((s) => /#[0-9a-f]{3,8}\b|\d+px|^\d+#num$/i.test(s) && s !== "10#num");
ok("PL-10 3: email-layout.ts has no raw hex colour, px size or number in its code (only the token file's values; parseInt's radix 10 aside)", raw.length === 0, raw);
ok("PL-10 3: email-layout.ts imports EMAIL_TOKENS from the generated email-tokens.ts", /import \{ EMAIL_TOKENS as T \} from "\.\/email-tokens\.ts"/.test(layoutSrc.text));
const brand = { name: "Sample Firm", colour: "#0862c5", footer: "1 Sample Street" } as EmailBrand;
const html = await emailLayout(brand, { subject: "Sample", text: "Hello" });
const flat = (o: object): string[] => Object.values(o).flatMap((v) => (typeof v === "object" ? flat(v) : [String(v)]));
const missing = flat(EMAIL_TOKENS).filter((v) => !html.includes(v) && v !== EMAIL_TOKENS.size.logo);
ok("PL-10 3: a rendered email shows every email token's value (colours, sizes, spacing; the logo default only draws with a logo)", missing.length === 0, missing);
const recoloured: Doc = JSON.parse(JSON.stringify(doc)); recoloured.email.color.text.$value = { colorSpace: "srgb", components: [0, 0, 0], hex: "#000000" };
ok("PL-10 3: a colour changed in the token file reaches the email tokens the layout reads", build(recoloured).ts.includes(`text: "#000000"`) && !built.ts.includes(`text: "#000000"`));

// 4. Raw hex count in web/src: recorded, and a rise fails.
const counted = node([COUNT_HEX]);
ok("PL-10 4: count-hex.mjs passes against its baseline file", counted.status === 0, counted.stdout.trim());
const baseline = JSON.parse(readFileSync(baselineOf(STUDIO), "utf8")).total;
ok("PL-10 4: the baseline is recorded as a number", Number.isInteger(baseline) && baseline > 0, baseline);
ok("PL-10 4: a hex colour in code counts, in a comment it does not", countHex("x.tsx", `// #2624 and #abcdef\nconst a = "text-[#abcdef]"; const b = \`#fff \${a}\`;`) === 2 && countHex("x.css", "/* #ffffff */ a { color: #ffffff; }") === 1);
const hexCopy = mkdtempSync(join(tmpdir(), "pl10-hex-"));
mkdirSync(join(hexCopy, "web", "src"), { recursive: true }); mkdirSync(dirname(baselineOf(hexCopy)), { recursive: true });
writeFileSync(baselineOf(hexCopy), JSON.stringify({ total: 2 }));
const hexRun = (n: number) => { writeFileSync(join(hexCopy, "web", "src", "page.tsx"), `export const c = [${Array.from({ length: n }, () => '"#123456"').join(", ")}]; // #abcdef in a comment\n`); return spawnSync(process.execPath, [COUNT_HEX], { cwd: STUDIO, encoding: "utf8", env: { ...process.env, HEX_ROOT: hexCopy } }); };
const atBase = hexRun(2), above = hexRun(3);
ok("PL-10 4 fail case: on a copy with baseline 2, count-hex.mjs passes at 2 and exits 1 at 3", atBase.status === 0 && above.status === 1 && /above 2/.test(above.stdout), { atBase: atBase.status, above: above.stdout.trim() });
rmSync(copy, { recursive: true, force: true }); rmSync(hexCopy, { recursive: true, force: true });

// 5. Contrast (WCAG 2.2 SC 1.4.3): every --color-text* on every --color-surface*, light and dark, at least 4.5:1.
const all = new Map<string, Doc>();
const collect = (g: Doc, path: string[]) => { for (const [k, v] of Object.entries(g)) if (!k.startsWith("$") && v && typeof v === "object") { if ("$value" in v) all.set([...path, k].join("."), v); else collect(v, [...path, k]); } };
collect(doc, []);
const resolve = (v: unknown): string => typeof v === "string" && v.startsWith("{") ? resolve(all.get(v.slice(1, -1))!.$value) : (v as { hex: string }).hex;
// The light sheet's text-muted is index.css's override, neutral-700 (Screen 01: neutral-600 is below 4.5:1 on the surface).
const indexCss = readFileSync(join(STUDIO, "web", "src", "styles", "index.css"), "utf8");
const muted = indexCss.match(/:root:not\(\[data-theme='dark'\]\) \{ --color-text-muted: var\(--erv2-([a-z]+)-(\d+)\); \}/);
const sheet = (mode: "light" | "dark") => Object.fromEntries([...all].filter(([k]) => k.startsWith("color.")).map(([k, t]) => [k.slice(6), resolve(mode === "dark" ? t.$extensions?.["com.expatready.modes"]?.dark ?? t.$value : t.$value)]));
const light = sheet("light"); if (muted) light["text-muted"] = resolve(`{erv2.${muted[1]}.${muted[2]}}`);
ok("PL-10 5 setup: index.css's light text-muted override is read", !!muted && light["text-muted"] === "#595959", light["text-muted"]);
const lum = (hex: string) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
for (const [mode, s] of [["light", light], ["dark", sheet("dark")]] as const) {
  const texts = Object.keys(s).filter((k) => k === "text" || k.startsWith("text-")), surfaces = Object.keys(s).filter((k) => k.startsWith("surface"));
  ok(`PL-10 5 setup ${mode}: text and surface colours read from the token file`, texts.length >= 5 && surfaces.length === 3, { texts, surfaces });
  for (const t of texts) for (const b of surfaces) { const r = ratio(s[t], s[b]); ok(`PL-10 5 ${mode}: --color-${t} on --color-${b} is at least 4.5:1`, r >= 4.5, `${s[t]} on ${s[b]}: ${r.toFixed(2)}:1`); }
}
ok("PL-10 5 fail case: the team's own neutral-600 on the light surface (about 4.43:1) is below 4.5:1 and refused", ratio(resolve("{erv2.neutral.600}"), light.surface) < 4.5, ratio(resolve("{erv2.neutral.600}"), light.surface).toFixed(2));

// 6. QA-1110, QA-1123: every type size in web/src is on the token file's scale; any off-scale size fails, no baseline.
const typed = node([TYPE_SCALE]);
ok("QA-1110 6: type-scale.mjs passes: no type size in web/src is off the team scale", typed.status === 0, typed.stdout.trim().split("\n").slice(-3).join(" | "));
ok("QA-1110 6: the scale it checks is the token file's (12, 14, 16, 18, 24 px)", scaleOf(STUDIO).join(",") === "12,14,16,18,24", scaleOf(STUDIO));
const sc = scaleOf(STUDIO), found = (f: string, s: string) => offScale(f, s, sc).map((b: { found: string }) => b.found.split(" (")[0]);
const mixed = found("x.tsx", `const a = <p className="text-[11px] md:text-[13px] text-[12px] text-[0.8rem]"><h1 className="text-xl">Hi</h1></p>;`).sort();
ok("QA-1110 6 fail case: 11 px, 13 px, 12 px written as a one-off, a rem one-off and text-xl (20 px) are each found",
  JSON.stringify(mixed) === JSON.stringify(["md:text-[13px]", "text-[0.8rem]", "text-[11px]", "text-[12px]", "text-xl"].sort()), mixed);
ok("QA-1110 6 fail case: an inline fontSize of 13 and a CSS font-size of 13px are found; 14px and the --er-font-size token are not",
  JSON.stringify(found("x.tsx", `const s = { fontSize: 13 }; const t = { fontSize: "14px" };`)) === JSON.stringify(["fontSize: 13"]) && JSON.stringify(found("x.css", `a { font-size: 13px; } b { font-size: 14px; } c { font-size: var(--er-font-size-sm); }`)) === JSON.stringify(["font-size: 13px"]));
ok("QA-1110 6: on-scale classes, colour one-offs and comments are not counted (text-xs, sm:text-sm, text-2xl/7, text-[#abcdef], // text-[13px])",
  found("x.tsx", `// text-[13px] in a comment\nconst a = <p className="text-xs sm:text-sm text-base text-lg text-2xl/7 text-[#abcdef] text-text-muted">x</p>;`).length === 0);
// Round 1 review (#6883): every Tailwind 4 form that sets a font size is caught; colours, scale tokens and sentences are not.
const ONE_OFFS = ["text-[1.5vw]", "text-[10pt]", "text-[50%]", "text-[calc(1rem-3px)]", "text-[clamp(1rem,2vw,2rem)]", "text-[larger]", "text-(length:--x)", "text-[length:var(--x)]", "[&>p]:text-[11px]", "!text-xl", "text-xl!", "text-3xl/7"];
const missed = ONE_OFFS.filter((c) => found("x.tsx", `const a = "${c}";`).length !== 1);
ok("QA-1110 6 fail case: vw, pt, %, calc(), clamp(), a keyword, length: hints, an arbitrary variant, ! either side and a /line-height are each found", missed.length === 0, missed);
const COLOURS = ["text-[#abcdef]", "text-[rgb(1,2,3)]", "text-[var(--color-text)]", "text-(--color-x)", "text-[color:var(--x)]", "text-[--x]", "text-text-muted", "text-2xl/7"];
const flagged = COLOURS.filter((c) => found("x.tsx", `const a = "${c}";`).length);
ok("QA-1110 6: colour one-offs, a bare var() (Tailwind reads it as colour) and on-scale sizes with a line height are not counted", flagged.length === 0, flagged);
const CODE: Record<string, string> = { "JSX fontSize={11}": `const t = <text fontSize={11}>x</text>;`, 'JSX fontSize="11"': `const t = <text fontSize="11">x</text>;`, "shorthand { fontSize }": `const o = { fontSize };`, "style.fontSize =": `el.style.fontSize = "13px";`, "font: \"13px Inter\"": `const o = { font: "13px Inter" };`, "setProperty": `el.style.setProperty("font-size", "13px");` };
const codeMissed = Object.entries(CODE).filter(([, s]) => found("x.tsx", s).length !== 1).map(([k]) => k);
ok("QA-1110 6 fail case: a font size in code is found as a JSX attribute, a shorthand it cannot read, style.fontSize =, a font shorthand and setProperty", codeMissed.length === 0, codeMissed);
const CSS: Record<string, string> = { "@apply text-[13px]": `a { @apply text-[13px]; }`, "@apply text-xl": `a { @apply font-bold text-xl; }`, "font: 13px/1.4": `a { font: 13px/1.4 Inter; }`, "--text-xs: 11px": `@theme { --text-xs: 11px; }`, "font-size: 10pt": `a { font-size: 10pt; }` };
const cssMissed = Object.entries(CSS).filter(([, s]) => found("x.css", s).length !== 1).map(([k]) => k);
ok("QA-1110 6 fail case: in CSS, @apply off the scale, a font shorthand, a redefined Tailwind size and a pt size are found", cssMissed.length === 0, cssMissed);
const fine = [found("x.tsx", `const o = { fontSize: "var(--er-font-size-sm)", font: "600 14px/1.4 Inter" }; const t = <text fontSize={14}>Use text-xl for headings</text>;`), found("x.css", `a { font-size: var(--text-sm); } b { font-size: inherit; } c { font-family: Inter; --text-xs--line-height: 1rem; }`)].flat();
ok("QA-1110 6: scale tokens, inherit, 14 px in code and a sentence naming text-xl are not counted", fine.length === 0, fine);
// Round 2 review (#6883): a new theme size, a redefined scale token, CSS inside code strings and more key forms are found;
// !important, a token with a fallback and named colours are not.
const R2: Record<string, [string, string]> = { "@theme --text-2xs: 10px": ["x.css", `@theme { --text-2xs: 10px; }`], "--er-font-size-sm: 13px outside tokens.css": ["x.css", `:root { --er-font-size-sm: 13px; }`], "cssText": ["x.ts", `el.style.cssText = "font-size: 13px";`], "a template sheet": ["x.js", "const CSS = `h2{font-size:1.25rem}`;"], '"font-size" key': ["x.ts", `const o = { "font-size": 13 };`], '["fontSize"] key': ["x.ts", `const o = { ["fontSize"]: 13 };`], 'setProperty("font")': ["x.ts", `el.style.setProperty("font", "13px Inter");`], "{ fontSize = 13 } default": ["x.ts", `function f({ fontSize = 13 }) { return fontSize; }`] };
const r2Missed = Object.entries(R2).filter(([, [f, s]]) => found(f, s).length !== 1).map(([k]) => k);
ok("QA-1110 6 fail case: a new --text-* size, a scale token redefined outside tokens.css, CSS in a code string, quoted and computed keys, setProperty(\"font\") and a default are each found", r2Missed.length === 0, r2Missed);
const r2Fine = [found("x.css", `a { font-size: 14px !important; } b { font-size: var(--er-font-size-sm, 14px); } c { --text-xs--line-height: 1rem; }`), found("x.tsx", `const a = "text-[red] text-[theme(colors.red.500)]";`)].flat();
ok("QA-1110 6: !important on a scale size, a scale token with a fallback, a --text-*--line-height sub-key and named or theme() colours are not counted", r2Fine.length === 0, r2Fine);
const typeCopy = mkdtempSync(join(tmpdir(), "pl10-type-"));
mkdirSync(join(typeCopy, "web", "src", "styles"), { recursive: true }); copyFileSync(PATHS.json, join(typeCopy, "web", "src", "styles", "tokens.tokens.json"));
const typeRun = (cls: string) => { writeFileSync(join(typeCopy, "web", "src", "page.tsx"), `export const P = () => <p className="${cls}">x</p>;\n`); return spawnSync(process.execPath, [TYPE_SCALE], { cwd: STUDIO, encoding: "utf8", env: { ...process.env, TYPE_ROOT: typeCopy } }); };
const onScale = typeRun("text-sm"), offScaleRun = typeRun("text-[13px]");
ok("QA-1110 6 fail case: on a copy, type-scale.mjs passes with text-sm and exits 1 with text-[13px], naming the file and line", onScale.status === 0 && offScaleRun.status === 1 && /web\/src\/page\.tsx:1 {2}text-\[13px\]/.test(offScaleRun.stdout), { onScale: onScale.status, off: offScaleRun.stdout.trim() });
// UI-BAR-ENFORCE item 2 (R1.80): spacing off the 4 px grid is a ratchet (type-scale.mjs --space, SPACE_BASELINE).
const spaceRun = (code: string, base = "0") => { writeFileSync(join(typeCopy, "web", "src", "page.tsx"), code); return spawnSync(process.execPath, [TYPE_SCALE, "--space"], { cwd: STUDIO, encoding: "utf8", env: { ...process.env, TYPE_ROOT: typeCopy, SPACE_BASELINE: base } }); };
const spaceBad = ["<p className=\"p-1.5\">x</p>", "<p className=\"md:gap-0.5\">x</p>", "<p className=\"mt-[13px]\">x</p>", "<p className=\"px-px\">x</p>", "<p style={{ padding: 10 }}>x</p>", "<p style={{ marginTop: \"6px\" }}>x</p>", "<p className=\"[&_li]:pl-2.5\">x</p>", "<p className=\"p-0.75\">x</p>"].filter((c) => spaceRun(`export const P = () => ${c};\n`).status !== 1);
ok("UI-BAR-ENFORCE fail case: a half step, an arbitrary one-off, p-px and an off-grid style padding or margin each fail type-scale.mjs --space at baseline 0", spaceBad.length === 0, spaceBad);
const spaceGood = spaceRun(`export const P = () => <p className="p-2 gap-4 mt-[8px] px-[var(--er-space-sm)] -mx-1" style={{ padding: 16, margin: "0 auto" }}>p-1.5 in words</p>;\n`);
ok("UI-BAR-ENFORCE: grid steps, an 8 px arbitrary, a space token, 16 and 0 auto pass at baseline 0 (JSX text is not read)", spaceGood.status === 0, spaceGood.stdout);
const spaceToken = spaceRun(`export const P = () => <p className="p-(--er-space-sm) gap-[var(--er-space-md)]" style={{ padding: "var(--er-space-sm)", margin: "var(--er-space-xs) 0" }}>x</p>;\nconst css = "a { padding: var(--er-space-lg); }";\n`);
ok("UI-BAR-ENFORCE (review r1 I4): the space token passes in every form (p-(--x), [var(--x)], style and CSS var())", spaceToken.status === 0, spaceToken.stdout);
ok("UI-BAR-ENFORCE fail case: one more off-grid step than the baseline fails, naming file and line", /page\.tsx:1 {2}p-1\.5/.test(spaceRun(`export const P = () => <p className="p-1.5">x</p>;\n`).stdout));
const spaceHead = spawnSync(process.execPath, [TYPE_SCALE, "--space"], { cwd: STUDIO, encoding: "utf8" });
ok("UI-BAR-ENFORCE: the head's spacing off the 4 px grid is at most SPACE_BASELINE", spaceHead.status === 0, spaceHead.stdout.slice(-300));
rmSync(typeCopy, { recursive: true, force: true });

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
