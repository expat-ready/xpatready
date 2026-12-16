Title: records: domain check before the Google OAuth / Microsoft publisher verification sitting (8 Dec)

**Records only (no app code, no DNS or account changes, no sign-ins).** One new file: `product/design/domain-check-2026-12-08.md`. Why: the founder chose "Yes, start today (Recommended)" (~07:4x IST 8 Dec) on Google OAuth verification (with CASA) and Microsoft publisher verification (SA-8-68/70); step 1 of his sitting needs a verified domain with a public homepage and privacy policy.

## What the file finds
* **Domain chosen: expatready.com** (P-607 (2); `deploy/cdk/lib/service.ts:13`; accounts register rows 7-9: DNS at Cloudflare, Workspace mailbox, GoDaddy registrar). No other candidate: expatready.ca and the other TLDs appear only as test inputs or a placeholder.
* **Live checks blocked from this cloud lane** (3 tries: curl, web fetch, web search; the proxy answers 403 "no rule or network setting allows this host"). The file gives the Lead three read-only commands to run on the Mac.
* **No homepage row exists** (`real-product-path-2026-11-30.md:179`); the app is not served on the domain (P-890), so the in-app `/legal/privacy` and `/legal/terms` are not live there.
* **Privacy text** (`web/src/modules/platform/legal/legal-text.ts`) is Sample, no counsel, and says nothing about Google user data or Limited Use.
* **Microsoft Partner email domain: not recorded**; an `@expatready.com` Workspace address is the likely match. P-621 (Microsoft deferred, 16 Nov) is reversed by today's answer and needs recording.
* Records mismatch: P-607 says DNS on Route 53; the accounts register (29 Nov) says Cloudflare.

## Ready / missing
Domain chosen: ready. Search Console verified: unknown. Homepage live: unknown, no row. Privacy on the domain: missing. Terms on the domain: missing. Matching email domain: likely, not recorded.

## Checks
Records only: no app code, no migration, no tests touched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowc3i7Vu18He28gMn6
