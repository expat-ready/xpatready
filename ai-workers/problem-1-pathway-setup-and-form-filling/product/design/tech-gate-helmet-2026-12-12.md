# Technology gate note: helmet for the app's security headers (STANDARDS §1; DD-1a, P-947, SEC-2a, SEC-2b)

Written by the runtime lane (row DD-1a) for the tech lead. Builders never edit `ENVIRONMENT.md` (P-189), so this record waits here, as earlier gate notes did. Once the PR is approved, the tech lead copies it into `ENVIRONMENT.md` or links to it from there.

## Technology gate record: helmet 9.0.0
Read 12 Dec 2026 (IST) with `npm view helmet` and the package's own README (`node_modules/helmet/README.md`, 9.0.0).

* **What is pinned.** `helmet@9.0.0` (exact, in `prototype/studio/package.json` and its lock), integrity `sha512-qUB7OsI+3U0xCSYLJZE10TwIwG+I87WtJYUhSc/A/uEiWMYW8y425Ey8OODnZXm+P8WCr8qdtWEMHnH2D/bgfg==`, the newest release on reading. It has no dependencies. Licence MIT.
* **Problem.** The app sends no Content-Security-Policy and no anti-clickjacking header on its pages. SEC-2's ZAP baseline of staging (12 Dec, `design/data-room-2026-12/zap-baseline-2026-12-12.md`) found both as Medium: rule 10038 (SEC-2a) and rule 10020 (SEC-2b). P-947 (DD-1) asks for headers through "standard tools only (P-502)".
* **Options weighed.**
  1. Hand-written `res.setHeader` middleware. No dependency, but we would keep our own copy of a policy builder and its defaults.
  2. CloudFront's response-headers policy only (`deploy/cdk/lib/edge.ts`). It cannot vary `frame-ancestors` per route (the booking page is framed on firms' sites), and a local copy or a test copy without the edge would carry nothing.
  3. **helmet**, Express's standard header middleware. It is already on STANDARDS §1's default stack list ("pino; helmet; throttling"). One function call; per-request directive values are supported (used for `frame-ancestors`).

  Chosen: 3.
* **Integration and upkeep.** One file, `api/src/platform/http/security-headers.ts`, mounted first in `api/src/main.ts`. Test: `tests/check_dd1a_security_headers.ts`. Upgrade: Dependabot's npm update; read the release notes for default changes before merging (a major can add or change default headers).
* **What changes for the app.** Every answer now carries CSP (`frame-ancestors 'self'`; `*` on the public booking page `/book/…`), nosniff, Cross-Origin-Opener-Policy `same-origin`, Origin-Agent-Cluster, Referrer-Policy `strict-origin-when-cross-origin` (the edge's value; /link and /sign/ keep no-referrer), X-DNS-Prefetch-Control off, X-Download-Options, X-Permitted-Cross-Domain-Policies none, X-XSS-Protection 0, and no X-Powered-By. HSTS and `upgrade-insecure-requests` only off a local copy. Not sent: X-Frame-Options (per-route frame-ancestors instead) and Cross-Origin-Resource-Policy (the embed script is loaded by firms' sites).
* **Data and licence.** No data leaves the process. MIT, shipped in the app: the licence notice travels with the dependency (Unconfirmed: no counsel). Cost US$0.
* **When to reconsider.** If CSP needs nonces (a server-rendered page), or a page must load a third-party script (then add the host to the one policy, never a page-local exception).
