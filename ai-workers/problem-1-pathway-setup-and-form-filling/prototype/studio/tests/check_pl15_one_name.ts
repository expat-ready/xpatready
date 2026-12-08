// PL-15 NAME-ONE (P-945, round-2 UX audit #5142 fix 2; BK-384/P-926 "ExpatReady everywhere"): one product name. The tab,
// the header and the sign-in page name the app "ExpatReady". The folder scan (no "Product Studio", "Pathway Configurator"
// or "Expat Ready" anywhere in web/src or web/index.html, any case, comments too) runs in check_ir9_plain_words.ts, the
// web/src scanner that already runs for every web file, so this row adds no scanner to the suite selection
// (check-select-suites.sh: a page chooses fewer than 30 suites). A pass and a fail per rule. No server, no database (US$0).
//   tsx studio/tests/check_pl15_one_name.ts   (and tsx studio/tests/check_ir9_plain_words.ts for the scan)
import { readFileSync } from "node:fs";
import { join } from "node:path";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 2000)}` : ""}`); };
const ROOT = new URL("..", import.meta.url).pathname;

const TAB = /<title>ExpatReady<\/title>/, HEADER = /export const APP_NAME = "ExpatReady";/, SIGN_IN = 'document.title = "Sign in · ExpatReady"';
const html = readFileSync(join(ROOT, "web/index.html"), "utf8");
ok("PL-15 pass: the browser tab's first name (web/index.html <title>) is \"ExpatReady\"", TAB.test(html), html.match(/<title>.*<\/title>/)?.[0]);
ok("PL-15 fail: a tab named \"Expat Ready\" or \"Product Studio\" fails the same rule", !TAB.test(html.replace(/<title>.*<\/title>/, "<title>Expat Ready</title>")) && !TAB.test(html.replace(/<title>.*<\/title>/, "<title>Product Studio</title>")));
const frame = readFileSync(join(ROOT, "web/src/components/frame.tsx"), "utf8");
ok("PL-15 pass: the header's name (components/frame.tsx APP_NAME) is \"ExpatReady\"", HEADER.test(frame));
ok("PL-15 fail: a header named \"Pathway Configurator\" fails the same rule", !HEADER.test(frame.replace(HEADER, 'export const APP_NAME = "Pathway Configurator";')));
const signIn = readFileSync(join(ROOT, "web/src/pages/sign-in.tsx"), "utf8");
ok("PL-15 pass: the simulated-people sign-in page (pages/sign-in.tsx) names its tab \"Sign in · ExpatReady\"", signIn.includes(SIGN_IN));
ok("PL-15 fail: a sign-in tab named \"Sign in · Expat Ready\" fails the same rule", !signIn.replace(SIGN_IN, 'document.title = "Sign in · Expat Ready"').includes(SIGN_IN));

console.log(`\nPL-15 one name: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
