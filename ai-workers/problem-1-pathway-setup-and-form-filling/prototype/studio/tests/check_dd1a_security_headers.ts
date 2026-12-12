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
ok("DD-1a (1) frame-ancestors: 'self' for staff and client pages, * for the public booking page only", frameAncestorsFor("/cases") === "'self'" && frameAncestorsFor("/link") === "'self'" && frameAncestorsFor("/book/firm/intro") === "*" && frameAncestorsFor("/book") === "*" && frameAncestorsFor("/bookings") === "'self'" && frameAncestorsFor("/booking") === "'self'" && frameAncestorsFor("/api/public/booking/x") === "'self'");
const scripts = dir(helmetOptions({ local: false })).scriptSrc as string[];
ok("DD-1a (3) fail: script-src allows WebAssembly only, never JavaScript eval or inline script ('unsafe-eval', 'unsafe-inline')", scripts.includes("'wasm-unsafe-eval'") && !scripts.includes("'unsafe-eval'") && !scripts.includes("'unsafe-inline'"), scripts);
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
    // Review round 1 (Important 1 and 2): the share dialog frames a blob: PDF (share-dialog.tsx), and pdf.js compiles
    // WebAssembly for JBIG2 and JPEG 2000 images (document-preview.tsx): both must pass the policy.
    const page = await browser.newPage();
    const refused: string[] = [];
    page.on("console", (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) refused.push(m.text()); });
    await page.goto(BASE + "/cases", { waitUntil: "networkidle" });
    const framed = await page.evaluate(() => new Promise<string>((done) => {
      document.addEventListener("securitypolicyviolation", (e) => done(`refused: ${e.violatedDirective}`), { once: true });
      const f = document.createElement("iframe");
      f.src = URL.createObjectURL(new Blob(["%PDF-1.4\n%%EOF\n"], { type: "application/pdf" }));
      document.body.append(f); setTimeout(() => done("framed"), 1500);
    }));
    ok("DD-1a (3) a blob: PDF is framed under the policy (the share dialog's preview of the client copy)", framed === "framed", { framed, refused });
    const wasm = await page.evaluate(async () => { try { await WebAssembly.compile(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); return "compiled"; } catch (e) { return String(e); } });
    ok("DD-1a (3) WebAssembly compiles under the policy (pdf.js's JBIG2, JPEG 2000 and colour decoders)", wasm === "compiled", wasm);
    // CI on 1413552b1e (check_as2cs_share_browser, "Failed to fetch"): reading a blob: the page made itself must pass connect-src.
    const read = await page.evaluate(async () => { try { return await (await fetch(URL.createObjectURL(new Blob(["ok"])))).text(); } catch (e) { return String(e); } });
    ok("DD-1a (3) a blob: URL the page made is read by fetch under the policy (connect-src blob:)", read === "ok", read);
    await page.close();
  } finally { await browser.close(); }
} catch (e) { ok("DD-1a (3) Chromium opens the pages", false, String(e)); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
