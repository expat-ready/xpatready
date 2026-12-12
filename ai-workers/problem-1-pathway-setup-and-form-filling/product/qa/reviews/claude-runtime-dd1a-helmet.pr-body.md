Title: runtime: DD-1a — security headers on every page through helmet (CSP with frame-ancestors, HSTS off a local copy) and a read of the 102 unsafe raw SQL calls

Changed shared contract: `package.json` and its lock (a new dependency, helmet 9.0.0, through STANDARDS §1's gate in this PR) and `api/src/main.ts` (one line, additive).

Row DD-1a (P-947, DD-1 SEC-EVIDENCE; production readiness). Fixes, in code, SEC-2's two ZAP Mediums: **SEC-2a** (rule 10038 "Content Security Policy (CSP) Header Not Set") and **SEC-2b** (rule 10020 "Missing Anti-clickjacking Header"). Those rows stay open: each is the staging re-scan after deploy. Also closes two ZAP Lows from the same report: 10021 (X-Content-Type-Options) and 10037 (X-Powered-By).

STANDARDS §1: helmet 9.0.0 (MIT, no dependencies). The gap: no CSP and no anti-clickjacking header on any page (ZAP Mediums 10038 and 10020 on staging). Options: hand-written header middleware, the CloudFront headers policy (it cannot vary frame-ancestors per route and does not reach a copy without the edge), or helmet. Why helmet: it is Express's standard header middleware and already on §1's default stack list. Full record: `design/tech-gate-helmet-2026-12-12.md`.

## Explainer
What changed: every answer the app sends (pages, built files, /api answers, refusals) now carries a Content-Security-Policy with `frame-ancestors`, plus helmet's other standard headers. A local copy gets no HSTS. Test and production copies get HSTS for one year. The public booking page `/book/…` keeps `frame-ancestors *`, because firms put it on their own sites in an `<iframe>` (booking settings' embed code, BR-11). Every other page is `frame-ancestors 'self'`.
Why: ZAP on staging found no CSP and no anti-clickjacking header (SEC-2, 12 Dec). P-947 asks for standard tools (P-502), and helmet is on STANDARDS §1's default stack list.
What could break: a page that loads a script, style, frame or connection from another host. The policy allows `'self'` only, plus `https:` and `blob:` frames (the signing provider's page, the share dialog's PDF preview), `data:`/`blob:` images, `blob:` workers, `blob:` reads by fetch (a blob the page made; never another host) and `'wasm-unsafe-eval'` (WebAssembly for pdf.js, never JavaScript eval). A Chromium walk of 38 page loads as user-A and user-O logged **no CSP violation**. The config, case, client, review, library, public (pricing, sign-up, legal, booking) and client-link pages drew in full, and one case was opened. The front-office, money, platform and account pages showed their platform sign-in gate (the simulated people have no platform session), so their full screens were not walked under the policy. Routes that set their own CSP still replace this one, as before: sandboxed file answers, fake provider pages, and FO-2's form read with the firm's allowed sites.

## Plan
1. Gate: `design/tech-gate-helmet-2026-12-12.md` (problem, options, upkeep, licence, when to reconsider). The tech lead copies it to `ENVIRONMENT.md`, as with earlier notes.
2. `api/src/platform/http/security-headers.ts`: helmet's options. Per-request `frame-ancestors`. The built index.html's one inline script (the theme line) is allowed by its sha256, read at start. No X-Frame-Options, so framing is decided per route by frame-ancestors (SEC-2b's note: a blanket SAMEORIGIN would break the booking embed). No Cross-Origin-Resource-Policy, so firms' sites can still load the embed script. Referrer-Policy is `strict-origin-when-cross-origin`, the edge's value. `/link` and `/sign/` keep `no-referrer`.
3. `main.ts`: mounted first, before demo-off and the body parsers. Local is read with the same `offLocal()` check that demo-off uses.
4. Deletes (the row's "Deletes"): the page-local `X-Content-Type-Options: nosniff` in `case-documents.ts:743` and `screen02.ts:172`, because the middleware now sets it on every answer. `check_c65_documents_api` still asserts it on that route. Kept, each named: the page-local CSPs in `case-documents-preview.ts`, `case-documents.ts`, `screen02.ts`, `platform/branding/routes.ts`, `front-office/assessment/share.ts`, `compliance/identity/routes.ts`, `signing/any-document/routes.ts` (all `sandbox`, stricter than the global one), the fake provider pages (`fake-pay-page.ts`, `fake-calendar-page.ts`, `signing/fake-page.ts`, `fake-mailbox-page.ts`, `billing/stand-in.ts`, which carry their own frame-ancestors) and `sales/public.ts` (the firm's allowed sites). Each is narrower than, or different from, the global policy, so it stays.
5. The SQL read (below).

## Done when; stop after 3 tries on any failing step, then "Question for the tech lead"
* A header check opens the SPA shell, three staff pages, one client-link page and one /api answer on a fresh isolated copy and finds Content-Security-Policy with frame-ancestors on each: `tests/check_dd1a_security_headers.ts` on isolated copy `dd1a` :4661 gave **28 passed, 0 failed, exit 0** (after review round 1). It covers `/`, `/cases`, `/clients`, `/settings`, `/link`, `/api/session`, a built file, and `/book/…` with `*`.
* It fails on today's main. Mutation: with the `securityHeaders` line removed from `main.ts` and the copy restarted, the same check gave **exit 1, 16 FAIL**, the first being "the SPA shell /: no Content-Security-Policy". The line was then restored.
* HSTS is absent locally and present when the environment is not local: unit cases "(2) pass" and "(2) fail" in the same check, which pass.
* Every page pack and suite still passes: `run-suites.sh --changed origin/main..HEAD` result below.
* The PR body holds the table of the 102 unsafe calls (below). **No call needs a fix**, so the fix-row column is "none" throughout.

Mutation: run. The `securityHeaders(...)` line was removed from `api/src/main.ts`, the dd1a copy restarted, and `check_dd1a_security_headers.ts 4661` exited 1 with 16 FAIL (every page's CSP and nosniff case). Restored, it exits 0.

## Checks and results
* `zsh studio/tools/isolated.sh dd1a 4661 start && tsx studio/tests/check_dd1a_security_headers.ts 4661`: 28/28, exit 0. Its part (3) draws `/`, `/cases`, `/clients` and `/link` in Chromium with no CSP violation.
* Walk at 1440 px (script in this lane's scratchpad): user-A and user-O through 19 pages each, plus one case opened, 0 violations, exit 0.
* `run-suites.sh --changed origin/main..HEAD`: selected every suite (`api/src/main.ts` is shared), so, as `/next` §4 says, the suites of the touched files and their risky neighbours were run by their usage lines on fresh isolated copies, and the PR's GitHub check runs the rest. `check_dd1a_security_headers` 25/0 (28/0 after round 1), `check_c65_documents_api` 74/74 (nosniff still on the document file after the page-local line was removed), `check_screen02_fix` 64/64, `check_fo4b_embed_browser` 45/45 (FO-2's embed script loaded and the form sent from another origin), `check_fo3st3_types_browser` 56/56 (public booking pages), `check_fo3_booking` 133/0, `check_pf8cf_edge_address` 15/0 and `check_pf0bp_body_errors` 15/0: each exit 0. `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 = 413, exit 0.
* eslint on the changed files: exit 0. `tsc` for the changed files: clean.
* `curl -I` on the copy: `/cases` carries CSP, COOP same-origin, Origin-Agent-Cluster, Referrer-Policy strict-origin-when-cross-origin, nosniff, X-DNS-Prefetch-Control off, X-Download-Options, X-Permitted-Cross-Domain-Policies none, X-XSS-Protection 0, no X-Powered-By, no HSTS (local). `/link` keeps `Referrer-Policy: no-referrer`. `/api/public/embed/form.js` keeps its own `Cross-Origin-Resource-Policy: cross-origin`.
* Duplicate check: searched `BACKLOG*.md` (DD-1, DD-1a, SEC-2a, SEC-2b only), the 23 open PRs (titles: no helmet, CSP or header row; files: #6512, #5972 and #5694 also touch `package.json`, and #5685 (SCAN-MULTIPART, last updated 7 Dec) touches `case-documents.ts`, but not the nosniff line), main's code at 145bf8b43a (no helmet; page-local CSPs only), and #6506's report (its two Mediums are this row's, as above); none.
* Docs read: helmet@9.0.0 options, contentSecurityPolicy directives (function values, `upgradeInsecureRequests: null`), strictTransportSecurity, xFrameOptions, crossOriginResourcePolicy, referrerPolicy (the package's own README, `node_modules/helmet/README.md`, 9.0.0; no Context7 in this cloud lane).
* Card unchanged: the module card's rows file `api/src/platform/MODULE.rows/DD-1a.md` carries the new entry point and test.

## The SQL read: the 102 `$queryRawUnsafe`/`$executeRawUnsafe` lines (39 files)
Measured on 145bf8b43a with `git grep -n -E '\$(query|execute)RawUnsafe' -- api/src engine`: 102 lines in 39 files, as the row says. Each line was read with the code that builds its text. Categories: **A** constant statement, no value (19). **B** constant text, every value a `$n` parameter (59). **C** the text also holds names or fragments that come from code only: a constant list, a two-way ternary, a typed literal, a number through `Math.floor`, or names checked against an allow-list before use; the values are still `$n` parameters (19). **D** a type or signature line, not a call (5). Nowhere does a person's input reach the SQL text, so no line needs a fix.

| # | file:line | parameterised | why safe | fix row |
|---|---|---|---|---|
| 1 | `api/src/cost-gate.ts:33` | n/a | D: a type or signature line, not a call | none |
| 2 | `api/src/cost-gate.ts:34` | no values | A: constant statement; no value | none |
| 3 | `api/src/demo.ts:671` | no values | C: table names read from information_schema (the database's own), quotes stripped; no value | none |
| 4 | `api/src/document-providers.ts:98` | yes | B: constant lock statement; key as $1 | none |
| 5 | `api/src/document-providers.ts:124` | yes | B: constant lock statement; key as $1 | none |
| 6 | `api/src/document-providers.ts:145` | yes | B: constant lock statement; key as $1 | none |
| 7 | `api/src/document-sets.ts:92` | yes | B: constant lock statement; key as $1 | none |
| 8 | `api/src/document-sets.ts:146` | yes | B: constant lock statement; key as $1 | none |
| 9 | `api/src/document-sets.ts:168` | yes | B: constant lock statement; key as $1 | none |
| 10 | `api/src/document-supplies.ts:117` | yes | B: constant lock statement; key as $1 | none |
| 11 | `api/src/document-supplies.ts:151` | yes | B: constant lock statement; key as $1 | none |
| 12 | `api/src/document-supplies.ts:176` | yes | B: constant lock statement; key as $1 | none |
| 13 | `api/src/document-supplies.ts:203` | yes | B: constant lock statement; key as $1 | none |
| 14 | `api/src/document-type-defaults.ts:105` | yes | B: constant lock statement; key as $1 | none |
| 15 | `api/src/document-type-defaults.ts:131` | yes | B: constant lock statement; key as $1 | none |
| 16 | `api/src/document-type-defaults.ts:151` | yes | B: constant lock statement; key as $1 | none |
| 17 | `api/src/documents/reupload-ask.ts:46` | no values | A: constant statement; no value | none |
| 18 | `api/src/documents/reupload-ask.ts:49` | no values | A: constant statement; no value | none |
| 19 | `api/src/documents/reupload-ask.ts:53` | no values | A: constant statement; no value | none |
| 20 | `api/src/documents/reupload-ask.ts:57` | no values | A: constant statement; no value | none |
| 21 | `api/src/draft-qd.ts:178` | yes | B: constant lock statement; key as $1 | none |
| 22 | `api/src/draft-qd.ts:251` | yes | B: constant lock statement; key as $1 | none |
| 23 | `api/src/features/platform-firm-walls.ts:26` | no values | A: the constant probe in firm-scope.ts appRoleProblems; no value | none |
| 24 | `api/src/form-field-condition.ts:323` | yes | B: constant lock statement; key as $1 | none |
| 25 | `api/src/form-field-condition.ts:347` | yes | B: constant lock statement; key as $1 | none |
| 26 | `api/src/form-field-gates.ts:69` | yes | B: constant lock statement; key as $1 | none |
| 27 | `api/src/front-office/booking/consultation-agreement/gate.ts:105` | yes (values); names from code | C: constants NEEDS_AGREEMENT_SQL, DECIDING_ORDER (status lists from code); values $1, $2 | none |
| 28 | `api/src/front-office/duplicates/merge/review.ts:348` | yes (values); names from code | C: table from the fixed list at :352 (fo_lead, fo_note, fo_call, fo_booking); values $1, $2 | none |
| 29 | `api/src/front-office/duplicates/merge/service.ts:49` | yes (values); names from code | C: TABLE[kind], a two-entry constant map; values $1, $2 | none |
| 30 | `api/src/front-office/duplicates/merge/service.ts:76` | no values | A: constant statement; no value | none |
| 31 | `api/src/front-office/duplicates/merge/service.ts:77` | no values | A: constant statement; no value | none |
| 32 | `api/src/front-office/duplicates/merge/service.ts:78` | no values | A: constant statement; no value | none |
| 33 | `api/src/front-office/duplicates/merge/service.ts:87` | yes | B: constant text; values as $n parameters | none |
| 34 | `api/src/front-office/duplicates/merge/service.ts:117` | yes (values); names from code | C: tables ROW_ORDER, columns from columns.ts COLUMNS (code); values $1-$3 | none |
| 35 | `api/src/front-office/duplicates/merge/service.ts:133` | yes (values); names from code | C: table/column from call sites' literals; `where` literal; values $1-$4 | none |
| 36 | `api/src/front-office/duplicates/merge/service.ts:140` | yes (values); names from code | C: `side` is "person_id" | "company_id" (typed literal); values $1-$3 | none |
| 37 | `api/src/front-office/duplicates/merge/service.ts:160` | yes | B: constant text; values as $n parameters | none |
| 38 | `api/src/front-office/duplicates/merge/service.ts:163` | yes | B: constant text; values $1-$3 | none |
| 39 | `api/src/front-office/duplicates/merge/service.ts:212` | yes | B: q is one of two constant strings; values $1-$3 | none |
| 40 | `api/src/front-office/duplicates/merge/service.ts:232` | yes | B: constant text; values as $n parameters | none |
| 41 | `api/src/front-office/duplicates/merge/service.ts:312` | yes (values); names from code | C: t/c from the stored merge record, each checked against UNDOABLE (columns.ts MOVE list) at :289 before use; values $1-$3 | none |
| 42 | `api/src/front-office/duplicates/merge/service.ts:327` | yes (values); names from code | C: columns from the stored record, checked against UNDOABLE at :289; values $1..$n | none |
| 43 | `api/src/front-office/duplicates/merge/service.ts:328` | yes (values); names from code | C: t/c from the stored record, checked against UNDOABLE at :289; values $1-$3 | none |
| 44 | `api/src/front-office/erase/eraser.ts:204` | yes | B: constant text; values as $n parameters | none |
| 45 | `api/src/front-office/erase/eraser.ts:208` | yes | B: constant text; values as $n parameters | none |
| 46 | `api/src/front-office/erase/eraser.ts:216` | yes | B: constant text; values as $n parameters | none |
| 47 | `api/src/front-office/erase/eraser.ts:219` | yes | B: constant text; values as $n parameters | none |
| 48 | `api/src/front-office/erase/eraser.ts:223` | yes | B: constant text; values as $n parameters | none |
| 49 | `api/src/front-office/erase/eraser.ts:229` | yes | B: constant text; values as $n parameters | none |
| 50 | `api/src/front-office/erase/eraser.ts:236` | yes | B: q from the constant KEPT_SQL; values $1-$5 (id lists as array parameters) | none |
| 51 | `api/src/front-office/erase/eraser.ts:238` | yes | B: q from the constant KEPT_SQL; values by args() | none |
| 52 | `api/src/front-office/erase/eraser.ts:243` | yes | B: q from the constant ERASE_SQL; values by args() | none |
| 53 | `api/src/front-office/erase/eraser.ts:247` | no values | A: constant statement; no value | none |
| 54 | `api/src/front-office/erase/eraser.ts:249` | yes | B: q from the constant INSERT_ONLY_SQL; ids as one array parameter | none |
| 55 | `api/src/health.ts:28` | no values | A: constant statement; no value | none |
| 56 | `api/src/library-corporate-rules.ts:30` | yes | B: constant lock statement; key as $1 | none |
| 57 | `api/src/library-corporate-rules.ts:90` | yes | B: constant lock statement; key as $1 | none |
| 58 | `api/src/library-corporate-rules.ts:131` | yes | B: constant lock statement; key as $1 | none |
| 59 | `api/src/library-corporate-rules.ts:151` | yes | B: constant lock statement; key as $1 | none |
| 60 | `api/src/library-corporate-rules.ts:174` | yes | B: constant lock statement; key as $1 | none |
| 61 | `api/src/library-score-grids.ts:272` | yes | B: constant lock statement; key as $1 | none |
| 62 | `api/src/library-score-grids.ts:312` | yes | B: constant lock statement; key as $1 | none |
| 63 | `api/src/library-score-grids.ts:331` | yes | B: constant lock statement; key as $1 | none |
| 64 | `api/src/library-score-grids.ts:359` | yes | B: constant lock statement; key as $1 | none |
| 65 | `api/src/must-verify.ts:70` | yes | B: constant lock statement; key as $1 | none |
| 66 | `api/src/must-verify.ts:94` | yes | B: constant lock statement; key as $1 | none |
| 67 | `api/src/must-verify.ts:114` | yes | B: constant lock statement; key as $1 | none |
| 68 | `api/src/official-pages.ts:67` | yes | B: constant text; values as $n parameters | none |
| 69 | `api/src/platform/analytics/nightly.ts:56` | n/a | D: a type or signature line, not a call | none |
| 70 | `api/src/platform/analytics/nightly.ts:102` | yes | B: constant COUNTS; values $1, $2 | none |
| 71 | `api/src/platform/analytics/nightly.ts:122` | yes | B: constant CUT; values $1, $2 | none |
| 72 | `api/src/platform/firm-closure/platform-purger.ts:39` | yes (values); names from code | C: t.table from the frozen PLATFORM_PURGE_TABLES, each checked by NAME at :30; value $1 | none |
| 73 | `api/src/platform/firm-closure/platform-purger.ts:48` | yes (values); names from code | C: as :39; value $1 | none |
| 74 | `api/src/platform/firm-closure/purge.ts:176` | n/a | D: a type or signature line, not a call | none |
| 75 | `api/src/platform/firm-closure/purge.ts:181` | yes | B: constant text; values as $n parameters | none |
| 76 | `api/src/platform/firm-scope.ts:675` | n/a | D: a type or signature line, not a call | none |
| 77 | `api/src/platform/firm-scope.ts:690` | no values | A: constant statement; no value | none |
| 78 | `api/src/platform/firm-scope.ts:691` | no values | C: a number (Math.max/Math.floor of a typed number); no value | none |
| 79 | `api/src/platform/firm-scope.ts:692` | no values | C: PROBE_TABLES, a frozen constant list; no value | none |
| 80 | `api/src/platform/identity/session/firm-lock.ts:45` | no values | C: constant FIRM_LOCK_WAIT "1500ms"; no value | none |
| 81 | `api/src/platform/identity/session/passkey-door.ts:238` | no values | C: constant FIRM_LOCK_WAIT; no value | none |
| 82 | `api/src/platform/identity/session/service.ts:162` | no values | A: constant statement; no value | none |
| 83 | `api/src/platform/identity/session/service.ts:222` | no values | C: constant PASSWORD_LOCK_WAIT "5s"; no value | none |
| 84 | `api/src/platform/messages/person-mail.ts:39` | yes | B: constant text; values $1-$4 (lists as array parameters) | none |
| 85 | `api/src/platform/messages/person-mail.ts:49` | yes | B: constant text; values as $n parameters | none |
| 86 | `api/src/platform/observability/health.ts:38` | no values | A: constant statement; no value | none |
| 87 | `api/src/platform/register/holds/adapter.ts:49` | yes | B: constant LEGAL_HOLD_LOCK.shared (ports/legal-hold.ts); value $1 | none |
| 88 | `api/src/platform/register/holds/service.ts:126` | yes | B: constant LEGAL_HOLD_LOCK.exclusive; value $1 | none |
| 89 | `api/src/platform/register/holds/service.ts:151` | yes | B: as :126 | none |
| 90 | `api/src/platform/settings/profile/service.ts:162` | yes | B: constant text; values as $n parameters | none |
| 91 | `api/src/platform/tasks/hosts.ts:95` | no values | A: constant statement; no value | none |
| 92 | `api/src/platform/tasks/hosts.ts:98` | no values | A: constant statement; no value | none |
| 93 | `api/src/platform/tasks/hosts.ts:106` | no values | A: constant statement; no value | none |
| 94 | `api/src/platform/trust/chain-read.ts:23` | no values | A: constant statement; no value | none |
| 95 | `api/src/platform/trust/chain-read.ts:24` | no values | C: a number (Math.max/Math.floor of a typed number); no value | none |
| 96 | `api/src/platform/trust/walls.ts:5` | n/a | D: a type or signature line, not a call | none |
| 97 | `api/src/platform/trust/walls.ts:23` | no values | A: constant catalogue read; no value | none |
| 98 | `api/src/pqr-drafts.ts:183` | yes | B: constant lock statement; key as $1 | none |
| 99 | `api/src/pqr-drafts.ts:232` | yes | B: constant lock statement; key as $1 | none |
| 100 | `api/src/question-condition.ts:50` | yes | B: constant lock statement; key as $1 | none |
| 101 | `api/src/rename-door.ts:104` | yes (values); names from code | C: table/column from a two-way ternary on kind (constants); values $1, $2 | none |
| 102 | `api/src/review-runs.ts:291` | yes | B: constant lock statement; key as $1 | none |

## Review rounds
* Round 1 on 62f0e5b0fb: **Changes**, with 2 Important and 1 Nit, all fixed in the round-1 commit, each with a case that failed first (24 passed, 4 failed before the fix; 28/0 after):
  * Important 1, `frame-src` had no `blob:`, so the share dialog's PDF preview of the client copy was refused. Fixed: `blob:` added. Case: "a blob: PDF is framed under the policy".
  * Important 2, `script-src` had no `'wasm-unsafe-eval'`, so pdf.js's WebAssembly decoders (JBIG2, JPEG 2000, colour) could not compile. Fixed: added. Cases: "WebAssembly compiles under the policy", and "script-src never holds 'unsafe-eval' or 'unsafe-inline'".
  * Nit, a bare `/book` (a firm's list of booking types) now also gets `frame-ancestors *`. Unit case added.

* CI on 1413552b1e: parts (12), `check_as2cs_share_browser`, failed twice with "Failed to fetch". The test reads the preview PDF's bytes with an in-page `fetch(blobUrl)`, and `connect-src 'self'` refused `blob:`. Fixed in 4795764a06 with `connect-src 'self' blob:` (a blob URL can only hold data the page made itself). A case that failed first: "a blob: URL the page made is read by fetch" (28 passed, 1 failed, then 29/0). On fresh isolated copies: `check_as2cs_share_browser` 50/50, and `check_csd5_preview_browser` (same pattern) 54/54, each exit 0.

## Questions
* Question for the tech lead (from review round 1): a PDF opened in a new tab through a blob URL (`documents-drawer.tsx:150-156`, `share/documents.tsx:17-21`) inherits the page's CSP, `object-src 'none'` included. Headless Chromium has no PDF viewer, so neither the reviewer nor I could check that the browsers' built-in viewers still draw it. Recommendation: one check by hand in headed Chrome, Safari and Firefox after staging's deploy, folded into SEC-2a's re-scan run. If a viewer refuses, the fix is one value (`object-src 'self' blob:`).
* Question for the tech lead: DD-1a sits under no R1 item and needs a focus-list line (the row asks for this question on its PR). Recommendation: list it under the DD track next to SEC-2a and SEC-2b, which wait for its deploy.
* Question for the tech lead: `/book/…` keeps `frame-ancestors *`, which is today's behaviour (no header at all). Narrowing it to each firm's own sites, as FO-2's form does, would need the firm's allowed-sites list for bookings, which does not exist. Recommendation: leave as is, and add a later row if wanted.

## On the demo
After the merge, at :4400 open any page and look at the response headers (browser devtools, Network): Content-Security-Policy with `frame-ancestors 'self'`. On `/book/<firm>/<type>` it is `frame-ancestors *`. Nothing on screen changes.

Cost: US$0 (no live AI). Context share: about 45%.
Risk: medium. A page loading something from another host would be blocked; the walk found none. Revert: revert this PR.
Size: M.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTtbv877ftdhdM9bh9
