// PL-22c (P-993 (3), P-994; EXPERIENCE §1): every page takes its colours and corner radii from the token file, and this
// guard keeps it so. It reads every code file in web/src (the generated styles/tokens.css aside: its colours are the
// token file's) with the scan PL-22b's components check uses (tests/lib/token-scan.ts): raw hex colours and corner radii
// off the 4/8/12 px tokens, in code only (comments are not code). The sweep lands by area, one PR each (the row: split
// by area when it passes 30 files). A swept area must read 0; an area not yet swept may not rise above what it held when
// the sweep began (LEFT below), and an area that falls below its LEFT numbers must have them lowered in the same PR, so a
// partial cut can never climb back (reviewer r1 Nit 3). Each part deleted its area's LEFT line; part 4 left only the
// embed's one file (the tech lead's answer on #7369, below), so the rest of web/src reads 0 and the guard is
// zero-baseline like #6883's type-scale.mjs. Not checked: a class name built at run
// time (`rounded-${s}`), and colours that are not hex (Tailwind's own palette, rgb()). No server, no model call (US$0).
//   tsx studio/tests/check_pl22_tokens_guard.ts
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { scanFile, rawHex, offTokenRadii } from "./lib/token-scan.ts";

const STUDIO = join(import.meta.dirname, "..");
const SRC = join(STUDIO, "web", "src");
// The token files: the token file itself and the tokens.css built from it (its colours are the token file's).
const GENERATED = ["styles/tokens.css", "styles/tokens.tokens.json"];
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`); };

/** What may stay off the tokens, with what it held on main f3a322b56 after PL-22b (this guard's own scan). Never raise
 *  a number. A file outside these keys must read 0. */
export const LEFT: Record<string, { hex: number; radius: number; keep?: Record<string, number> }> = {
  // Part 3 swept front-office/ and front-door/ but this one file: the firm's enquiry form drawn on the firm's own site,
  // in a shadow root, by plain JavaScript with no build step (STANDARDS §1), so it cannot read the app's colour roles.
  // The tech lead's answer on #7369 (option a): it keeps its own neutral look on a firm's site, with the firm's override
  // for the button and focus colour (--expatready-accent, --expatready-focus, falling back to #1d4ed8), and this one-file
  // ceiling stands: it may never rise. Its 4 corners (12/8/8/8 px) are already on the 4/8/12 scale (counted because
  // they are raw px, not the tokens).
  // `keep` is every value it holds and how many times, compared exactly, so no colour or corner can change behind the
  // same count, not even to another value on the list (part 4 breaker m3; round 2 reviewer Important 1).
  "modules/front-office/embed/form-embed.js": { hex: 14, radius: 4, keep: { "#fff": 3, "#b42318": 3, "#1d4ed8": 2, "#d5dae1": 2, "#4a5563": 2, "#1c2430": 1, "#8a94a3": 1, "border-radius:12px": 1, "border-radius:8px": 3 } },
};
// A key ending in "/" is an area (every file under it); any other key is one file, matched exactly, so a look-alike
// (form-embed.jsx, form-embed.js.ts) is not charged to the file's ceiling (part 3 breaker m1).
const areaOf = (f: string) => Object.keys(LEFT).find((a) => (a.endsWith("/") ? f.startsWith(a) : f === a));

/** What the guard finds in a set of files (path under web/src → text): per area left, and every finding outside them. */
export function judge(files: [string, string][]) {
  const left: Record<string, { hex: string[]; radius: string[] }> = {}, swept: string[] = [];
  for (const [f, text] of files) {
    if (GENERATED.includes(f)) continue;
    const { hex, radii } = scanFile(f, text);
    if (!hex.length && !radii.length) continue;
    const a = areaOf(f);
    if (a) { left[a] ??= { hex: [], radius: [] }; left[a].hex.push(...hex.map((h) => `${f}: ${h}`)); left[a].radius.push(...radii.map((r) => `${f}: ${r}`)); }
    else swept.push(...hex.map((h) => `${f}: ${h}`), ...radii.map((r) => `${f}: ${r}`));
  }
  const rose = Object.entries(left).filter(([a, v]) => v.hex.length > LEFT[a].hex || v.radius.length > LEFT[a].radius).map(([a, v]) => `${a} hex ${v.hex.length}/${LEFT[a].hex}, radius ${v.radius.length}/${LEFT[a].radius}`);
  const fell = Object.entries(LEFT).map(([a, n]) => [a, n, left[a] ?? { hex: [], radius: [] }] as const).filter(([, n, v]) => v.hex.length < n.hex || v.radius.length < n.radius).map(([a, n, v]) => `${a} hex ${v.hex.length}/${n.hex}, radius ${v.radius.length}/${n.radius}: ${v.hex.length || v.radius.length ? `lower LEFT to { hex: ${v.hex.length}, radius: ${v.radius.length} }` : "it reads 0: delete its LEFT line"}`);
  const norm = (v: string) => v.toLowerCase().replace(/\s+/g, "");
  const strayed = Object.entries(LEFT).flatMap(([a, n]) => {
    if (!n.keep) return [];
    const v = left[a] ?? { hex: [], radius: [] }, held: Record<string, number> = {}, want: Record<string, number> = {};
    for (const x of [...v.hex, ...v.radius]) { const k = norm(x.slice(x.indexOf(": ") + 2)); held[k] = (held[k] ?? 0) + 1; }
    for (const [k, c] of Object.entries(n.keep)) want[norm(k)] = (want[norm(k)] ?? 0) + c;
    return [...new Set([...Object.keys(held), ...Object.keys(want)])].filter((k) => (held[k] ?? 0) !== (want[k] ?? 0)).map((k) => `${a}: ${k} ${held[k] ?? 0}/${want[k] ?? 0}`);
  });
  return { left, swept, rose, fell, strayed };
}

// Every file under web/src but notes (.md), type declarations (.d.ts) and binary files (images, fonts): JSON, SVG, HTML
// and the CSS forms Vite bundles are read too (part 4 breaker m1).
const BINARY = /\.(?:png|jpe?g|gif|webp|avif|ico|bmp|woff2?|ttf|otf|eot|pdf|zip|mp4|webm|mp3|wav)$/i;
const read = () => (readdirSync(SRC, { recursive: true, withFileTypes: true }) as import("node:fs").Dirent[]).filter((d) => d.isFile()).map((d) => join(d.parentPath, d.name).slice(SRC.length + 1)).filter((f) => !/\.md$/i.test(f) && !f.endsWith(".d.ts") && !BINARY.test(f)).map((f) => [f.split("\\").join("/"), readFileSync(join(SRC, f), "utf8")] as [string, string]);
const all = read();
ok("PL-22c setup: web/src is read (at least 500 code files)", all.length >= 500, all.length);

// 1. The app as it is.
const now = judge(all);
ok("PL-22c 1: no raw hex colour and no off-token corner radius in a swept part of web/src (App.tsx, components/, pages/, …)", now.swept.length === 0, now.swept.slice(0, 40));
ok("PL-22c 1: no area still to sweep rose above what it held when the sweep began", now.rose.length === 0, now.rose);
ok("PL-22c 1 (part 4): a file left off the tokens holds exactly its recorded values, each as many times (a colour or a corner cannot change behind the same count)", now.strayed.length === 0, now.strayed);
ok("PL-22c 1: no area still to sweep fell below its LEFT numbers without lowering them (a partial cut is locked in)", now.fell.length === 0, now.fell);
const stale = Object.entries(LEFT).filter(([a, n]) => (n.hex || n.radius) && !now.left[a]).map(([a]) => a);
ok("PL-22c 1: an area that reads 0 has no LEFT line (delete it in the sweep's PR, so it can never rise again)", stale.length === 0, stale);
console.log(`      left off the tokens: ${Object.entries(now.left).map(([a, v]) => `${a} ${v.hex.length} hex, ${v.radius.length} radius`).join("; ") || "none"}`);

// 2. Fail cases: a planted colour or radius in a swept page, and a rise in an area still to sweep.
const page = (cls: string) => `export const P = () => <div className="${cls}">x</div>;`;
ok("PL-22c 2 mutation: a planted #123456 in a page fails the guard", judge([["pages/x.tsx", page("text-[#123456]")]]).swept.length === 1);
ok("PL-22c 2 mutation: a planted rounded-md in a page fails the guard", judge([["pages/x.tsx", page("rounded-md")]]).swept.length === 1);
ok("PL-22c 2 mutation: a planted rounded-md in App.tsx and a planted hex in a shared component each fail the guard", judge([["App.tsx", page("rounded-md")], ["components/x.tsx", page("bg-[#fff]")]]).swept.length === 2);
// The rise and fall cases use the first area still to sweep that holds a finding of any kind (breaker m2: they took
// only a rounded-md, so an area with hex alone, like styles/, would have skipped them). With LEFT empty (the last part)
// there is nothing to rise or fall, and the guard says so; an area left in LEFT with no finding fails section 1.
const oneFile = all.find(([f, t]) => { if (GENERATED.includes(f)) return false; const r = scanFile(f, t); return areaOf(f) && (r.hex.length || r.radii.length); })?.[0], oneArea = oneFile && areaOf(oneFile);
// One more finding in the key: a new file under an area ("/" key), or a line added to the one file a file key names
// (round 2 Nit: a planted neighbour is not charged to a file key).
const grow = (key: string, cls: string): [string, string][] => key.endsWith("/") ? [...all, [`${key}zz-planted.tsx`, page(cls)]] : all.map(([f, t]) => [f, f === key ? `${t}\nvar zzPlanted = "${cls}";` : t] as [string, string]);
if (oneArea) {
  const grownR = judge(grow(oneArea, "rounded-md"));
  ok(`PL-22c 2 mutation: one more off-token radius in an area still to sweep (${oneArea}) fails the guard`, grownR.rose.some((r) => r.startsWith(oneArea)), grownR.rose);
  const grownH = judge(grow(oneArea, "text-[#123456]"));
  ok(`PL-22c 2 mutation: one more raw hex in an area still to sweep (${oneArea}) fails the guard`, grownH.rose.some((r) => r.startsWith(oneArea)), grownH.rose);
  const cut = judge(all.filter(([f]) => f !== oneFile));
  ok(`PL-22c 2 fail case: a file with findings gone from an area still to sweep (${oneArea}), with LEFT not lowered, fails the guard`, cut.fell.some((r) => r.startsWith(oneArea)), cut.fell);
} else ok("PL-22c 2: no area is left to sweep (LEFT is empty), so there is no rise or fall to test", Object.keys(LEFT).length === 0, Object.keys(LEFT));
const sweptBack = judge([...all, ["runtime/zz-planted.tsx", page("rounded-md")], ["runtime/zz-planted2.tsx", page("text-[#123456]")]]);
ok("PL-22c 2 mutation (part 2): runtime/ is swept, so a planted rounded-md or #123456 there fails the guard", sweptBack.swept.filter((s) => s.startsWith("runtime/zz-planted")).length === 2, sweptBack.swept);
const sweptFO = judge([...all, ["modules/front-office/zz-planted.tsx", page("rounded-md")], ["modules/front-door/zz-planted.tsx", page("text-[#123456]")], ["modules/front-office/embed/zz-planted.js", `var c = "#123456";`]]);
ok("PL-22c 2 mutation (part 3): front-office/ and front-door/ are swept outside form-embed.js, so a planted rounded-md, #123456 there (even beside the embed) fails the guard", sweptFO.swept.filter((s) => s.includes("zz-planted")).length === 3, sweptFO.swept);
const sweptP4 = judge([...all, ["modules/platform/zz-planted.tsx", page("rounded-md")], ["modules/platform/branding/zz-planted.tsx", page("text-[#123456]")], ["styles/levels.css", ":root { --lv0: #595959; }"], ["styles/index.css", `${all.find(([f]) => f === "styles/index.css")?.[1] ?? ""}\n:root { --radius: 0.375rem; }`]]);
ok("PL-22c 2 mutation (part 4): platform/ and styles/ are swept, so a planted rounded-md, #123456, a level colour written back in a sheet of its own and an off-scale --radius in index.css each fail the guard", ["modules/platform/zz-planted.tsx", "modules/platform/branding/zz-planted.tsx", "styles/levels.css", "styles/index.css"].every((f) => sweptP4.swept.some((s) => s.startsWith(`${f}:`))), sweptP4.swept);
ok("PL-22c 2 (part 4): only the embed's one file stays off the tokens (the tech lead's answer on #7369); every area line is gone", JSON.stringify(Object.keys(LEFT)) === JSON.stringify(["modules/front-office/embed/form-embed.js"]), Object.keys(LEFT));
const sweptForms = judge([...all, ["styles/zz.pcss", ".a { color: #123456; border-radius: 6px; }"], ["modules/platform/zz.json", `{ "c": "rounded-md bg-[#123456]" }`], ["modules/platform/zz.svg", `<svg><path fill="#123456"/></svg>`], ["modules/platform/zz-uri.tsx", page("bg-[url('data:image/svg+xml,<svg_fill=%23123456/>')]")]]);
ok("PL-22c 2 mutation (part 4 breaker m1, m2): a colour or corner in a .pcss sheet, a JSON file, an SVG, or URL-encoded (%23) in a data URI each fail the guard", ["styles/zz.pcss: #123456", "styles/zz.pcss: border-radius: 6px", "modules/platform/zz.json: rounded-md", "modules/platform/zz.json: #123456", "modules/platform/zz.svg: #123456", "modules/platform/zz-uri.tsx: %23123456"].every((x) => sweptForms.swept.includes(x)), sweptForms.swept);
ok("PL-22c 2 (part 4): the token file itself (tokens.tokens.json) is not read, like the tokens.css built from it", judge([["styles/tokens.tokens.json", `{ "a": { "hex": "#123456" } }`]]).swept.length === 0);
const embedSwap = judge(all.map(([f, t]) => [f, f === "modules/front-office/embed/form-embed.js" ? t.replace("border-radius:12px", "border-radius:6px").replace("#1c2430", "#ff00ff") : t] as [string, string]));
ok("PL-22c 2 mutation (part 4 breaker m3): in form-embed.js, a corner changed to 6 px and a colour changed to #ff00ff each fail the guard at the same count", embedSwap.rose.length === 0 && ["border-radius:6px 1/0", "#ff00ff 1/0"].every((v) => embedSwap.strayed.some((x) => x.endsWith(`: ${v}`))), embedSwap.strayed);
const embedSame = judge(all.map(([f, t]) => [f, f === "modules/front-office/embed/form-embed.js" ? t.replace("border-radius:12px", "border-radius:8px").replace("#1c2430", "#1d4ed8") : t] as [string, string]));
ok("PL-22c 2 mutation (part 4 round 2 Important 1): in form-embed.js, the 12 px corner changed to 8 px and a colour changed to another of its own colours each fail the guard (counts per value, not a set)", embedSame.rose.length === 0 && ["border-radius:12px 0/1", "border-radius:8px 4/3", "#1c2430 0/1", "#1d4ed8 3/2"].every((v) => embedSame.strayed.some((x) => x.endsWith(`: ${v}`))), embedSame.strayed);
const embedUp = judge([...all.map(([f, t]) => [f, f === "modules/front-office/embed/form-embed.js" ? t + `\nvar zz = "#123456";` : t] as [string, string])]);
ok("PL-22c 2 mutation (part 3): one more raw hex in form-embed.js fails the guard (its LEFT line is a ceiling)", embedUp.rose.some((r) => r.startsWith("modules/front-office/embed/form-embed.js")), embedUp.rose);
const EMB = "modules/front-office/embed/form-embed.js", embText = all.find(([f]) => f === EMB)?.[1] ?? "";
const traded = judge([...all.filter(([f]) => f !== EMB), [EMB, embText.replace(/#[0-9a-fA-F]{6}\b/, "red")], ["modules/front-office/embed/form-embed.jsx", page("text-[#123456]")], ["modules/front-office/embed/form-embed.js.ts", `const a = "rounded-md";`]]);
ok("PL-22c 2 fail case (part 3, breaker m1): a finding in a look-alike of the embed (form-embed.jsx, form-embed.js.ts) is swept, not charged to the embed's ceiling, even traded for one taken out of it", traded.swept.filter((x) => x.includes("form-embed.js")).length === 2, traded.swept);
const M2: Record<string, [string, string]> = {
  "WebkitBorderRadius: 6": ["pages/x.tsx", `const s = { WebkitBorderRadius: 6 };`],
  "-webkit-border-radius in CSS": ["pages/x.css", `.a { -webkit-border-radius: 6px; }`],
  'el.style.borderRadius = "6px"': ["pages/x.tsx", `el.style.borderRadius = "6px";`],
  'el.style["borderTopLeftRadius"] = "6px"': ["pages/x.tsx", `el.style["borderTopLeftRadius"] = "6px";`],
  'setProperty("border-radius", "6px")': ["pages/x.ts", `el.style.setProperty("border-radius", "6px");`],
  "rounded-md in a .cjs file": ["pages/x.cjs", `module.exports = "rounded-md";`],
  "rounded-md in a .mts file": ["pages/x.mts", `export const a = "rounded-md";`],
  "#123456 in a .scss file": ["pages/x.scss", `.a { color: #123456; }`],
};
const m2Missed = Object.entries(M2).filter(([, [f, s]]) => judge([[f, s]]).swept.length !== 1).map(([k]) => k);
ok("PL-22c 2 fail case: the breaker's round 1 forms (-webkit- radius, a radius set by assignment or setProperty, .cjs/.mts/.scss files) are each found once", m2Missed.length === 0, m2Missed);
ok("PL-22c 2: a radius set by assignment or setProperty to a token is not counted", judge([["pages/x.ts", `el.style.borderRadius = "var(--er-radius-md)"; el.style.setProperty("border-radius", "var(--er-radius-sm)");`]]).swept.length === 0);
ok("PL-22c 2: the generated tokens.css is not read (its colours are the token file's)", judge([["styles/tokens.css", ":root{--a:#123456}"]]).swept.length === 0 && !judge([["styles/tokens.css", ":root{--a:#123456}"]]).left["styles/"]);
const SCSS: [string, string, number][] = [
  ["a // line comment naming a colour", "// was #123456\n.a { color: red; } // and #654321", 0],
  ["a colour after a URL (https:)", ".a { background: url(https://x.test/a.png); color: #123456; }", 1],
  ["a colour after a protocol-relative URL", ".a { background: url(//cdn.test/a.png); color: #123456; }", 1],
  ["a colour after a spaced URL", ".a { background: url( //cdn.test/a.png); color: #123456; }", 1],
  ["a colour after a quoted URL", ".a { background: url('//cdn.test/a.png'); color: #123456; }", 1],
  ["a colour after a string holding //", '.a { content: "see //b"; color: #123456; }', 1],
  ["a colour after a // comment that holds /*", "// see /* below\n.a { color: #123456; }\n/* end */", 1],
  ["a // comment right after a colon", ".a { color: // was #654321\n red; }", 0],
];
const scssWrong = SCSS.filter(([, src, n]) => judge([["pages/x.scss", src]]).swept.length !== n).map(([k]) => k);
ok("PL-22c 2 (part 2, breaker m1): .scss comments are read with strings and url(…) in mind: a colour is found after a URL, a string or a // comment holding /*, and a colour inside a // comment is not", scssWrong.length === 0, scssWrong);
ok("PL-22c 2: a comment naming a colour or a radius is not code", judge([["pages/x.tsx", "// was #7c3aed and rounded-md\nexport const a = 1;"]]).swept.length === 0);
ok("PL-22c 2: the shared scan still finds PL-22b's forms (hex joined by _, a one-corner radius in code)", rawHex("x.tsx", `const a = "shadow-[0_0_0_1px_#7c3aed]";`) === 1 && offTokenRadii("x.tsx", `const s = { borderTopLeftRadius: 6 };`).length === 1);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
