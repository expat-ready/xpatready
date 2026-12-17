// DD-1a (P-947; ZAP findings SEC-2a rule 10038 and SEC-2b rule 10020): security headers on every answer through helmet,
// mounted first in main.ts so pages, files, /api answers and refusals all carry them.
//  * Content-Security-Policy with frame-ancestors on every answer. `frame-ancestors 'self'` everywhere except the public
//    booking page /book/…, which a firm embeds on its own site in an <iframe> (booking settings' embed code, BR-11): it
//    keeps today's "any site may frame it" as `frame-ancestors *` (and /book itself, a firm's list of booking types). A route that sets its own CSP (the sandboxed file
//    answers, the fake provider pages, FO-2's form read with the firm's allowed sites) replaces this one, as before.
//  * The page's one inline script (index.html's theme line) is allowed by its sha256, read from the built index.html.
//  * No X-Frame-Options: frame-ancestors is the per-route answer (a blanket SAMEORIGIN would break the booking embed).
//  * Strict-Transport-Security and upgrade-insecure-requests off a local copy only (a local copy is plain http).
//  * Cross-Origin-Resource-Policy is not sent: the embed script /api/public/embed/form.js is loaded by firms' sites.
//  * Referrer-Policy strict-origin-when-cross-origin, as the edge sends today; /link and /sign/ keep no-referrer.
//  * SEC-2c (ZAP 10055 "CSP: Wildcard Directive", run 49089724668): frame-src is 'self' and blob: (the share dialog's PDF
//    preview) plus the one configured signing provider's page origin, never `https:` or `*`. A local copy's stand-in signing
//    page is same-origin and staging's in-memory fake opens no page, so they frame no outside host; BoldSign's page only when it is bound.
// Test: tests/check_dd1a_security_headers.ts.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import helmet, { type HelmetOptions } from "helmet";

type Req = { path?: string; url?: string };

/** `frame-ancestors` for one request: any site for the public booking page, else this site only. */
export function frameAncestorsFor(path: string): string {
  return /^\/+book(?:\/|$)/i.test(path) ? "*" : "'self'";
}

/** The sha256 sources of the inline scripts in a built index.html (none when there is no build). */
export function inlineScriptHashes(indexHtml: string | null): string[] {
  if (!indexHtml || !existsSync(indexHtml)) return [];
  const html = readFileSync(indexHtml, "utf8");
  return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => `'sha256-${createHash("sha256").update(m[1], "utf8").digest("base64")}'`);
}

/** SEC-2c: frame-src's sources: 'self', blob: and the configured signing page's origin (one exact https origin, else none). */
export function frameSources(signerOrigin: string | null | undefined): string[] {
  if (!signerOrigin) return ["'self'", "blob:"];
  const u = new URL(signerOrigin);
  if (u.protocol !== "https:" || u.origin !== signerOrigin || u.hostname.includes("*")) throw new Error(`frame-src: the signing page must be one exact https origin, not ${JSON.stringify(signerOrigin)}`);
  return ["'self'", "blob:", u.origin];
}

/** Helmet's settings for this app; `local` is a local copy (PLATFORM_ENVIRONMENT local); `signerOrigin` the bound signing page's. */
export function helmetOptions(opts: { local: boolean; scriptHashes?: string[]; signerOrigin?: string | null }): HelmetOptions {
  return {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'wasm-unsafe-eval'", ...(opts.scriptHashes ?? [])],   // WebAssembly only (pdf.js's JBIG2, JPEG 2000 and colour decoders), never JavaScript eval
        scriptSrcAttr: ["'none'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "blob:"],
        fontSrc: ["'self'", "data:"],
        connectSrc: ["'self'", "blob:"],   // a blob: the page made itself (a preview's bytes read back); never another host
        workerSrc: ["'self'", "blob:"],
        frameSrc: frameSources(opts.signerOrigin),   // SEC-2c: the signing page (/sign/, the retainer) when it is another origin; the share dialog's blob: PDF preview
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: [(req) => frameAncestorsFor(String((req as Req).path ?? (req as Req).url ?? "/").split("?")[0])],
        upgradeInsecureRequests: opts.local ? null : [],
      },
    },
    strictTransportSecurity: opts.local ? false : { maxAge: 31536000, includeSubDomains: false, preload: false },   // as the edge's HSTS_SECONDS
    xFrameOptions: false,
    crossOriginResourcePolicy: false,
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  };
}

/** The middleware: mount before every other handler. */
export function securityHeaders(app: { use: (...h: unknown[]) => unknown }, opts: { local: boolean; indexHtml: string | null; signerOrigin?: string | null }): void {
  app.use(helmet(helmetOptions({ local: opts.local, scriptHashes: inlineScriptHashes(opts.indexHtml), signerOrigin: opts.signerOrigin })));
}
