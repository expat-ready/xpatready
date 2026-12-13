Entry points: DD-1a (P-947): `platform/http/security-headers.ts` `securityHeaders(app, { local, indexHtml })` (helmet, mounted first in main.ts), `helmetOptions`, `frameAncestorsFor` (`*` on /book/… only), `inlineScriptHashes`.
Tests: tests/check_dd1a_security_headers.ts
