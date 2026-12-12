// DD-1a (P-947; ZAP Mediums SEC-2a rule 10038 "CSP Header Not Set", SEC-2b rule 10020 "Missing Anti-clickjacking
// Header"): helmet's security headers on every answer. Each "Done when" line of the row is a case below:
//  (1) on a running copy, the SPA shell, three staff pages, one client-link page and one /api answer each carry
//      Content-Security-Policy with frame-ancestors ('self'); the public booking page keeps any-site framing (*), its embed;
//      nosniff on each, no X-Powered-By, no X-Frame-Options; no HSTS on a local copy;
//  (2) HSTS is absent locally and present when the environment is not local (unit check on the setting);
//  (3) the pages draw in Chromium under the policy with no CSP violation (the inline theme line's hash matches the build).
// Fails on main before DD-1a (no CSP); a mutation removing the middleware from main.ts fails (1). No model call (US$0).
//   zsh studio/tools/isolated.sh dd1a 4661 start && tsx studio/tests/check_dd1a_security_headers.ts 4661
import { join } from "node:path";
import { chromium } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { frameAncestorsFor, helmetOptions, inlineScriptHashes } from "../api/src/platform/http/security-headers.ts";

const PORT = Number(process.argv[2] ?? 4661), BASE = `http://127.0.0.1:${PORT}`;
const STUDIO = join(import.meta.dirname, "..");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };

// (2) the setting, without a server
const hsts = (o: ReturnType<typeof helmetOptions>) => o.strictTransportSecurity;
ok("DD-1a (2) pass: off a local copy (test, production) HSTS is on, one year, no includeSubDomains (as the edge)", typeof hsts(helmetOptions({ local: false })) === "object" && (hsts(helmetOptions({ local: false })) as { maxAge: number }).maxAge === 31536000, hsts(helmetOptions({ local: false })));
ok("DD-1a (2) fail: on a local copy (plain http) HSTS is off", hsts(helmetOptions({ local: true })) === false);
const dir = (o: ReturnType<typeof helmetOptions>) => (o.contentSecurityPolicy as { directives: Record<string, unknown> }).directives;
ok("DD-1a (2) upgrade-insecure-requests only off a local copy", Array.isArray(dir(helmetOptions({ local: false })).upgradeInsecureRequests) && dir(helmetOptions({ local: true })).upgradeInsecureRequests === null);
ok("DD-1a (1) frame-ancestors: 'self' for staff and client pages, * for the public booking page only", frameAncestorsFor("/cases") === "'self'" && frameAncestorsFor("/link") === "'self'" && frameAncestorsFor("/book/firm/intro") === "*" && frameAncestorsFor("/booking") === "'self'" && frameAncestorsFor("/api/public/booking/x") === "'self'");
const hashes = inlineScriptHashes(join(STUDIO, "web", "dist", "index.html"));
ok("DD-1a (3) the built index.html's inline theme script has its sha256 source (and an unbuilt app none)", hashes.length === 1 && /^'sha256-[A-Za-z0-9+/=]{44}'$/.test(hashes[0]) && inlineScriptHashes(null).length === 0, hashes);

// (1) the running copy
const pages: [string, string, "self" | "any"][] = [
  ["the SPA shell", "/", "self"], ["staff: cases", "/cases", "self"], ["staff: clients", "/clients", "self"], ["staff: settings", "/settings", "self"],
  ["client link", "/link", "self"], ["/api answer", "/api/session", "self"], ["a built asset", "/brand/favicon-dark.svg", "self"],
  ["public booking page (embedded on a firm's site)", "/book/sample-firm/intro", "any"],
];
for (const [what, path, frame] of pages) {
  const r = await fetch(BASE + path, { redirect: "manual" }).catch((e: unknown) => String(e));
  if (typeof r === "string") { ok(`DD-1a (1) ${what} ${path} answers`, false, r); continue; }
  const h = r.headers, status = r.status; await r.arrayBuffer();
  const csp = h.get("content-security-policy") ?? "";
  const fa = /(?:^|;)\s*frame-ancestors ([^;]+)/.exec(csp)?.[1]?.trim();
  ok(`DD-1a (1) ${what} ${path} (${status}): Content-Security-Policy with frame-ancestors ${frame === "any" ? "*" : "'self'"}`, !!csp && fa === (frame === "any" ? "*" : "'self'") && /default-src 'self'/.test(csp), csp || "no Content-Security-Policy");
  ok(`DD-1a (1) ${what} ${path}: nosniff, no X-Powered-By, no X-Frame-Options, no HSTS on a local copy`, h.get("x-content-type-options") === "nosniff" && !h.get("x-powered-by") && !h.get("x-frame-options") && !h.get("strict-transport-security"), Object.fromEntries(h));
}

// (3) the pages draw under the policy
try {
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  try {
    for (const path of ["/", "/cases", "/clients", "/link"]) {
      const page = await browser.newPage();
      const violations: string[] = [];
      page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) violations.push(m.text()); });
      await page.goto(BASE + path, { waitUntil: "networkidle" });
      const drawn = await page.locator("#root *").count();
      ok(`DD-1a (3) ${path} draws in Chromium with no CSP violation`, drawn > 0 && violations.length === 0, { drawn, violations });
      await page.close();
    }
  } finally { await browser.close(); }
} catch (e) { ok("DD-1a (3) Chromium opens the pages", false, String(e)); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
