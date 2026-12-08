// PL-15 NAME-ONE (P-945, round-2 UX audit #5142 fix 2; BK-384/P-926 "ExpatReady everywhere"): one product name. A text
// scan of web/src and web/index.html finds no "Product Studio", "Pathway Configurator" or "Expat Ready" (any case), and
// the tab, the header and the sign-in page name the app "ExpatReady". The whole file is scanned, comments too, so no
// old name can hide in a string that sits beside a comment. A pass and a fail per rule. No server, no database (US$0).
//   tsx studio/tests/check_pl15_one_name.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 2000)}` : ""}`); };
const ROOT = new URL("..", import.meta.url).pathname;

const OLD = /Product Studio|Pathway Configurator|Expat Ready/i;
const files = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : /\.(tsx?|jsx?|html|css|json|md)$/.test(n) ? [p] : []; });
const hits = (paths: string[], read: (p: string) => string) => paths.flatMap((p) => read(p).split("\n").flatMap((line, i) => OLD.test(line) ? [`${p.slice(ROOT.length)}:${i + 1}: ${line.match(OLD)?.[0]}`] : []));

// ------------------------------------------------------------------------------------------- the scan
const web = files(join(ROOT, "web/src")).concat(join(ROOT, "web/index.html"));
const found = hits(web, (p) => readFileSync(p, "utf8"));
ok(`PL-15 pass: a text scan of web/src and web/index.html (${web.length} files) finds no "Product Studio", "Pathway Configurator" or "Expat Ready"`, web.length > 100 && found.length === 0, found);
// fail: the same scan catches each old name, in any case, in a planted file, and names the line
const planted: Record<string, string> = { "/x/a.tsx": "<p>Welcome to the Product Studio</p>", "/x/b.ts": "ok\nconst t = \"pathway configurator\";", "/x/c.html": "<title>Expat Ready</title>", "/x/d.tsx": "<p>ExpatReady · Content</p>" };
const caught = hits(Object.keys(planted), (p) => planted[p]);
ok("PL-15 fail: the scan catches \"Product Studio\", \"pathway configurator\" (lower case) and \"Expat Ready\", each on its own line; \"ExpatReady\" passes",
  caught.length === 3 && caught.some((h) => h.endsWith(":2: pathway configurator")) && !caught.some((h) => h.includes("d.tsx")), caught);

// ------------------------------------------------------------------------------------------- tab, header, sign-in say ExpatReady
const html = readFileSync(join(ROOT, "web/index.html"), "utf8");
ok("PL-15 pass: the browser tab's first name (web/index.html <title>) is \"ExpatReady\"", /<title>ExpatReady<\/title>/.test(html), html.match(/<title>.*<\/title>/)?.[0]);
const frame = readFileSync(join(ROOT, "web/src/components/frame.tsx"), "utf8");
ok("PL-15 pass: the header's name (frame.tsx APP_NAME) is \"ExpatReady\"", /export const APP_NAME = "ExpatReady";/.test(frame));
const signIn = readFileSync(join(ROOT, "web/src/pages/sign-in.tsx"), "utf8");
ok("PL-15 pass: the sign-in page names its tab \"Sign in · ExpatReady\"", signIn.includes('document.title = "Sign in · ExpatReady"'));
ok("PL-15 fail: a tab named \"Expat Ready\" would not pass the name rule", !/<title>ExpatReady<\/title>/.test("<title>Expat Ready</title>") && OLD.test("<title>Expat Ready</title>"));

console.log(`\nPL-15 one name: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
