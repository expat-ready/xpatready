// UI-1a (UI-SHELL-POLISH, R1.80; concept product/screens/UI-SHELL-POLISH/concept.md §3, §11.2, §13 G3/G4; P-1059, P-1078,
// P-1081): the studio's shell sheet, web/src/styles/shell.css, loaded after the team's tokens.css. Proves, each with a
// failing case:
//   T1 index.css loads shell.css after tokens.css (so its values win), and the sheet holds every token the concept names;
//   T2 the sheet adds no raw colour and no raw corner (every colour is a var() of the team's ramps or a color-mix of them),
//      so the team's tokens.css stays the one colour source; fail: a planted hex is caught;
//   T3 contrast, light and dark sheets (WCAG 1.4.3, 4.5:1): each status text on its own tint (info, ok, warn, danger, AI)
//      and the link colour on the selected tint; fail: a tint mixed at 60% falls under 4.5:1 and is caught;
//   T4 WCAG 1.4.11 (3:1, F9): the form-control edge (--color-border-input, which --color-border-strong now takes) on white
//      and on the page grey, and the focus ring on both; fail: the old edge (neutral-300) is 1.8:1 and is caught;
//   T5 the heading font is Inter for now (P-1081: no font files; UI-FONT puts Proxima Nova first later);
//   T6 focus and scroll padding (G3, G4): index.css draws :focus-visible with --focus-ring (2 px solid, 2 px offset) and
//      pads the scroller by --scroll-pad (header 56 + 56 = 112 px), or below the open-items row (--ws-top) when that is lower, the case page's --case-jump still first.
// Reads files only: no server, no model call (US$0).
//   tsx studio/tests/check_ui1a_shell_tokens.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { recorder } from "./runtime/api.ts";
import { scanFile } from "./lib/token-scan.ts";

const STYLES = join(import.meta.dirname, "..", "web", "src", "styles");
const { ok, summary } = recorder();
const tokensCss = readFileSync(join(STYLES, "tokens.css"), "utf8");
const shellCss = readFileSync(join(STYLES, "shell.css"), "utf8");
const indexCss = readFileSync(join(STYLES, "index.css"), "utf8");
const noComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

/** The declarations of every block whose selector passes `sel` (in order; a later one wins). */
function decls(css: string, sel: (s: string) => boolean): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of noComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!sel(m[1].trim())) continue;
    for (const d of m[2].split(";")) { const i = d.indexOf(":"); if (i > 0 && d.trim().startsWith("--")) out[d.slice(0, i).trim()] = d.slice(i + 1).trim(); }
  }
  return out;
}
const isLight = (s: string) => s === ":root" || s === "@theme" || s.endsWith("@theme");
const isDark = (s: string) => s.includes("[data-theme='dark']");
// The media blocks are nested ({ :root { … } }), so the flat matcher reads only their inner :root; those hold layout
// sizes, never a colour, so reading them with the light sheet is harmless.
const light = { ...decls(tokensCss, isLight), ...decls(shellCss, isLight) };
const dark = { ...light, ...decls(tokensCss, isDark), ...decls(shellCss, isDark) };

type RGB = [number, number, number];
const hex = (h: string): RGB => { const s = h.replace("#", ""); const f = s.length === 3 ? s.split("").map((c) => c + c).join("") : s.slice(0, 6); return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)) as RGB; };
/** A value to a colour: a hex, a var() (followed), or color-mix(in srgb, A p%, B). */
function colour(v: string, sheet: Record<string, string>, depth = 0): RGB {
  if (depth > 20) throw new Error(`loop at ${v}`);
  v = v.trim();
  if (/^#[0-9a-f]{3,8}$/i.test(v)) return hex(v);
  if (v === "white") return [255, 255, 255];
  const ref = /^var\((--[\w-]+)\)$/.exec(v);
  if (ref) { const next = sheet[ref[1]]; if (next === undefined) throw new Error(`${ref[1]} is not declared`); return colour(next, sheet, depth + 1); }
  const mix = /^color-mix\(in srgb,\s*(.+?)\s+(\d+(?:\.\d+)?)%,\s*(.+)\)$/.exec(v);
  if (mix) { const a = colour(mix[1], sheet, depth + 1), b = colour(mix[3], sheet, depth + 1), p = Number(mix[2]) / 100; return a.map((x, i) => Math.round(x * p + b[i] * (1 - p))) as RGB; }
  throw new Error(`cannot read colour ${v}`);
}
const lum = (c: RGB) => { const [r, g, b] = c.map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a: RGB, b: RGB) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const pair = (sheet: Record<string, string>, fg: string, bg: string) => Math.round(ratio(colour(`var(${fg})`, sheet), colour(`var(${bg})`, sheet)) * 100) / 100;

// T1
const iTokens = indexCss.indexOf('@import "./tokens.css"'), iShell = indexCss.indexOf('@import "./shell.css"');
ok("UI-1a T1: index.css imports shell.css after tokens.css", iTokens >= 0 && iShell > iTokens, { iTokens, iShell });
const NAMED = ["--header-h", "--side-w", "--gutter", "--page-max", "--card-pad", "--gap", "--scroll-pad", "--focus-ring", "--focus-offset", "--font-heading",
  "--color-selected", "--color-border-input", "--color-tint-info", "--color-tint-warn", "--color-tint-ok", "--color-tint-danger", "--color-tint-ai", "--shadow-raised", "--shadow-overlay"];
const shellNames = Object.keys({ ...decls(shellCss, () => true) });
const missing = NAMED.filter((n) => !shellNames.includes(n));
ok("UI-1a T1: shell.css holds every token concept §3 and §11.2 name", missing.length === 0, missing);
ok("UI-1a T1 fail: a token taken out is reported missing", !Object.keys(decls(shellCss.replace(/--color-tint-ai:[^;]+;/g, ""), () => true)).includes("--color-tint-ai"));
ok("UI-1a T1: the layout sizes are the concept's (header 56, menu 248, page 1200; gutter 16 → 24 → 32 px)", light["--header-h"] === "56px" && light["--side-w"] === "248px" && light["--page-max"] === "1200px"
  && /--gutter:\s*var\(--er-space-md\)/.test(shellCss) && /min-width:\s*768px\)\s*\{\s*:root\s*\{\s*--gutter:\s*var\(--er-space-lg\)/.test(shellCss) && /min-width:\s*1280px\)\s*\{\s*:root\s*\{\s*--gutter:\s*var\(--er-space-xl\)/.test(shellCss));

// T2
const found = scanFile("styles/shell.css", shellCss);
ok("UI-1a T2: shell.css has no raw hex colour and no raw corner radius (the team's ramps are the one colour source)", found.hex.length === 0 && found.radii.length === 0, found);
const planted = scanFile("styles/shell.css", shellCss.replace("--color-selected: var(--erv2-primary-50);", "--color-selected: #e6f4ff;"));
ok("UI-1a T2 fail: a planted hex in the sheet is caught", planted.hex.length === 1, planted.hex);
const colourValues = Object.entries(decls(shellCss, () => true)).filter(([k]) => k.startsWith("--color-")).map(([, v]) => v);
ok("UI-1a T2: every colour in the sheet is a var() of a token or a color-mix of them", colourValues.length >= 8 && colourValues.every((v) => /^(var\(--[\w-]+\)|color-mix\(in srgb, var\(--[\w-]+\) \d+%, var\(--[\w-]+\)\))$/.test(v)), colourValues);

// T3
const TEXT_ON_TINT: [string, string, string][] = [
  ["info / selected", "--color-text-link", "--color-selected"], ["info", "--color-text-link", "--color-tint-info"], ["done", "--color-text-ok", "--color-tint-ok"],
  ["needs you", "--color-text-warn", "--color-tint-warn"], ["error", "--color-text-danger", "--color-tint-danger"], ["AI", "--color-text-ai", "--color-tint-ai"],
  ["body text on selected", "--color-text", "--color-selected"],
];
for (const [label, sheet] of [["light", light], ["dark", dark]] as const) {
  const low = TEXT_ON_TINT.map(([n, fg, bg]) => [n, pair(sheet, fg, bg)] as const).filter(([, r]) => r < 4.5);
  ok(`UI-1a T3: every status text on its tint is at least 4.5:1 (${label} sheet)`, low.length === 0, low.length ? low : TEXT_ON_TINT.map(([n, fg, bg]) => `${n} ${pair(sheet, fg, bg)}`));
}
ok("UI-1a T3: the light tints are the concept's (§11.2) within 2 steps a channel (#E6F4FF, #E8F5EC, #FFF3E0, #FDECEC, #F3EFFE)",
  ([["--color-tint-info", "#e6f4ff"], ["--color-tint-ok", "#e8f5ec"], ["--color-tint-warn", "#fff3e0"], ["--color-tint-danger", "#fdecec"], ["--color-tint-ai", "#f3effe"]] as const)
    .every(([t, want]) => colour(`var(${t})`, light).every((x, i) => Math.abs(x - hex(want)[i]) <= 2)),
  ["--color-tint-info", "--color-tint-ok", "--color-tint-warn", "--color-tint-danger", "--color-tint-ai"].map((t) => colour(`var(${t})`, light).map((x) => x.toString(16).padStart(2, "0")).join("")));
const strong = { ...light, "--color-tint-ok": "color-mix(in srgb, var(--erv2-ok-500) 60%, var(--color-surface-raised))" };
ok("UI-1a T3 fail: a tint mixed at 60% puts the done text under 4.5:1 and is caught", pair(strong, "--color-text-ok", "--color-tint-ok") < 4.5, pair(strong, "--color-text-ok", "--color-tint-ok"));

// T4
for (const [label, sheet] of [["light", light], ["dark", dark]] as const) {
  const edges = { "input on card": pair(sheet, "--color-border-input", "--color-surface-raised"), "input on page": pair(sheet, "--color-border-input", "--color-surface"),
    "control edge (border-strong) on card": pair(sheet, "--color-border-strong", "--color-surface-raised"), "focus ring on card": pair(sheet, "--color-ring", "--color-surface-raised"), "focus ring on page": pair(sheet, "--color-ring", "--color-surface") };
  ok(`UI-1a T4: control edges and the focus ring are at least 3:1 (${label} sheet; WCAG 1.4.11, F9)`, Object.values(edges).every((r) => r >= 3), edges);
}
const oldEdge = pair({ ...light, "--color-border-strong": "var(--erv2-neutral-300)" }, "--color-border-strong", "--color-surface-raised");
ok("UI-1a T4 fail: the old control edge (neutral-300 on white) is under 3:1 and is caught", oldEdge < 3, oldEdge);
ok("UI-1a T4: --color-border-strong takes the input edge in both sheets", /:root\s*\{\s*--color-border-strong:\s*var\(--color-border-input\)/.test(noComments(shellCss)) && dark["--color-border-strong"] === "var(--color-border-input)");

// T5
ok("UI-1a T5: the heading font is Inter for now (--font-heading is --font-sans; P-1081, no font files)", light["--font-heading"] === "var(--font-sans)" && /^'Inter Variable'/.test(light["--font-sans"] ?? ""), light["--font-heading"]);

// T6
ok("UI-1a T6: :focus-visible draws --focus-ring (2 px solid, ring colour) at --focus-offset (2 px)", /:focus-visible\s*\{\s*outline:\s*var\(--focus-ring\);\s*outline-offset:\s*var\(--focus-offset\);/.test(indexCss)
  && light["--focus-ring"] === "2px solid var(--color-ring)" && light["--focus-offset"] === "2px");
// UI-9 (#7732): never less than --scroll-pad, and below the open-items row (--ws-top, #7779) when that row sticks taller.
ok("UI-1a T6: the scroller pads by the case page's --case-jump, else --scroll-pad or the open-items row's bottom + 16 px, whichever is lower on screen (56 + 56 = 112 px at least; WCAG 2.4.11, C43)", /html, main \{ scroll-padding-top: var\(--case-jump, max\(var\(--scroll-pad\), calc\(var\(--ws-top, 0px\) \+ 1rem\)\)\); \}/.test(indexCss)
  && light["--scroll-pad"] === "calc(var(--header-h) + 56px)");

process.exit(summary() ? 1 : 0);
