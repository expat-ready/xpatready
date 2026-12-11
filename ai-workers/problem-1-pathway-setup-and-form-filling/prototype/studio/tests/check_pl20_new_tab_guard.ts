// PL-20 (P-993 (1): in-app links open in the same tab): every `_blank` (a link's target="_blank", window.open's second
// argument) and every `window.open(` in web/src carries a `// new-tab: <reason>` comment on the same line, where industry
// practice puts a new tab (an outside site, or a file opened beside the app; WCAG G201). Links that leave the app's tab
// go through components/new-tab-link.tsx (its one marked line), each caller naming its reason; an in-app route is a
// React Router Link in the same tab. Comment-only lines are not read. No server, no database, no model call (US$0).
//   tsx --tsconfig api/tsconfig.json tests/check_pl20_new_tab_guard.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const STUDIO = join(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0, failed = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else failed++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond || detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`); };

/** A line that opens a new tab: `_blank` anywhere in code, or a call to window.open. */
export const NEW_TAB = /_blank|\b(?:window|globalThis|self)\s*(?:\.\s*open|\[\s*["'`]open["'`]\s*\])\s*(?:\?\.\s*)?\(|\btarget\s*=\s*\{?\s*["'`](?!_(?:self|parent|top)["'`])\w+["'`]/;
/** The reason, on the same line: `// new-tab: <words>`. */
export const MARK = /^\/\/\s*new-tab:\s*\S/;
/** The line's trailing `//` comment, found outside string literals (so a marker inside a string never counts). */
export function trailingComment(line: string): string {
  let q: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === "`") q = c;
    else if (c === "/" && line[i + 1] === "/") return line.slice(i);
  }
  return "";
}
/** The unmarked new-tab lines of one file's text, as "line: text". */
export function unmarked(text: string): string[] {
  return text.split("\n").flatMap((line, i) => {
    if (/^\s*(\*|\/\/)/.test(line) || /^\s*\/\*(?!.*\*\/\s*\S)/.test(line)) return [];
    return NEW_TAB.test(line) && !MARK.test(trailingComment(line)) ? [`${i + 1}: ${line.trim().slice(0, 140)}`] : [];
  });
}

// The rule on planted lines (the mutation the row asks for: an unmarked target="_blank" fails).
ok("PL-20 fail: a planted unmarked target=\"_blank\" is caught", unmarked(`<a href={u} target="_blank" rel="noopener noreferrer">x</a>`).length === 1);
ok("PL-20 fail: a planted unmarked window.open( is caught", unmarked(`const w = window.open("", "x");`).length === 1 && unmarked(`window.open (url)`).length === 1);
ok("PL-20 fail: a target built from a string is caught", unmarked(`const t = "_blank"; <a target={t}>x</a>`).length === 1);
ok("PL-20 fail: a reason on another line does not count", unmarked(`// new-tab: outside site\n<a target="_blank">x</a>`).length === 1);
ok("PL-20 fail: an empty reason does not count", unmarked(`<a target="_blank">x</a> // new-tab:`).length === 1);
ok("PL-20 fail (review N1): window[\"open\"](, window.open?.(, globalThis.open( and a named target are caught", unmarked(`window["open"](u)`).length === 1 && unmarked(`window.open?.(u)`).length === 1 && unmarked(`globalThis.open(u)`).length === 1 && unmarked(`<a target="_new">x</a>`).length === 1 && unmarked(`<a target="other">x</a>`).length === 1);
ok("PL-20 fail (review N1): a marker inside a string, or code after a closed /* */ comment, does not hide a new tab", unmarked(`const s = "// new-tab: x"; window.open(u);`).length === 1 && unmarked(`window.open(u, "// new-tab: x")`).length === 1 && unmarked(`/* x */ window.open(u);`).length === 1);
ok("PL-20 pass: target _self, _parent and _top are not new tabs", unmarked(`<a target="_self">x</a>`).length === 0 && unmarked(`<a target="_top">x</a>`).length === 0);
ok("PL-20 pass: a marked line with its reason passes", unmarked(`const w = window.open("", "_blank"); // new-tab: file beside the app`).length === 0);
ok("PL-20 pass: comment-only lines are not read", unmarked(` * a link with target="_blank" opens a new tab`).length === 0 && unmarked(`// window.open( is refused`).length === 0);

const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : /\.(ts|tsx|js|jsx)$/.test(n) ? [f] : []; });
const hits: string[] = [], kept: string[] = [];
for (const f of walk(join(STUDIO, "web/src"))) {
  const text = readFileSync(f, "utf8");
  for (const h of unmarked(text)) hits.push(`${relative(STUDIO, f)}:${h}`);
  text.split("\n").forEach((line, i) => { if (MARK.test(trailingComment(line))) kept.push(`${relative(STUDIO, f)}:${i + 1}`); });
}
ok("PL-20 pass (P-993 (1)): every _blank and window.open( in web/src names its reason with // new-tab:", hits.length === 0, { count: hits.length });
for (const h of hits) console.log(`      ${h}`);
ok("PL-20 pass: the shared new-tab link is the one marked link line (components/new-tab-link.tsx)", kept.some((k) => k.startsWith("web/src/components/new-tab-link.tsx:")), kept);
const links = walk(join(STUDIO, "web/src")).flatMap((f) => [...readFileSync(f, "utf8").matchAll(/<NewTabLink\b[^>]*?\breason=(?:"([^"]+)"|(\{))/g)].map((m) => `${relative(STUDIO, f)}: ${m[1] ?? "(not a written reason)"}`));
const KIND = /: (outside site|file beside the app|in-app page beside an unfinished task): \S/;   // the third: review I1, a question for the tech lead
ok("PL-20 pass: every kept new-tab link writes its reason, naming an outside site, a file beside the app or an in-app page beside an unfinished task", links.length > 0 && links.every((l) => KIND.test(l)), links.filter((l) => !KIND.test(l)));
console.log(`\n${pass} passed, ${failed} failed; kept: ${kept.length} marked lines, ${links.length} NewTabLink uses`);
process.exit(failed ? 1 : 0);
