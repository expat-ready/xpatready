# Review: DD-1a, security headers through helmet (round 1)

Branch `claude/runtime-dd1a-helmet`, head `62f0e5b0fbf1b74fe27573757a6bcbafb6623c1a`, against `origin/main` 145bf8b43a. This is an app-wide middleware PR, not a screen, so it has no screen-review rubric and no journey score. Not risky under REVIEW.md §5: it touches no money, permissions or sign-in, schema or migration, or CI.

**2 Important, 1 Nit, 0 Pre-existing**

How I checked: I read the diff and the PR body, then started isolated copy `rev_dd1a` on :4671 (since stopped). There I read the headers with `curl -I` and ran a Chromium probe on `/cases` under the served policy. I compared the policy against every frame, worker, fetch, popup, form and wasm use in `web/src`, and spot-checked the SQL table's "C" rows (names put into the SQL text from code) on 145bf8b43a.

## Findings

1. **Important.** `api/src/platform/http/security-headers.ts:45`. Bug class: CSP too narrow (a regression). `frameSrc: ["'self'", "https:"]` has no `blob:`. AS-2cs's share preview frames a blob URL: `web/src/modules/front-office/assessment/share/share-dialog.tsx:116` uses `src={preview.data.url}`, and `share/contract.ts:28` makes that URL with `URL.createObjectURL`. So the PDF preview of the client copy no longer draws. The local walk did not catch this because, with no PDF converter here, the copy is Word and takes the download branch. A copy with a PDF converter takes the frame. Probe on :4671: `Framing 'blob:http://127.0.0.1:4671/…' violates the following Content Security Policy directive: "frame-src 'self' https:". The request has been blocked.` **Fix:** add `"blob:"` to `frameSrc`. Add a Chromium case to `check_dd1a_security_headers.ts` that frames a blob PDF and finds no violation.

2. **Important.** `api/src/platform/http/security-headers.ts:38`. Bug class: CSP too narrow (a regression). `scriptSrc` has no `'wasm-unsafe-eval'`, so WebAssembly cannot compile. That applies in the page and also in the pdf.js worker: `/assets/pdf.worker-*.js` is served with the same CSP header, which `curl -I` confirmed. pdf.js 6.5.438 decodes JBIG2 and JPEG 2000 images, and does ICC colour, with `jbig2.wasm`, `openjpeg.wasm` and `qcms_bg.wasm` (`web/src/runtime/document-preview.tsx:78-80`, `wasmUrl`). Its `*_nowasm_fallback.js` files are not shipped in `web/dist/pdfjs/wasm/`, so the worker throws "JBig2 failed to initialize" or "OpenJPEG failed to initialize". Those images do not draw in the staff document preview, and they are typical of scanned passports and certificates. Probe on :4671: `WebAssembly.compile(): Compiling or instantiating WebAssembly module violates the following Content Security policy directive because 'unsafe-eval' is not an allowed source of script…`. **Fix:** add `"'wasm-unsafe-eval'"` to `scriptSrc`. It allows WebAssembly only, never JavaScript `eval`. Add a case that previews a PDF holding a JPX or JBIG2 image, or at least one where `WebAssembly.compile` succeeds in the page under the policy.

3. **Nit.** `api/src/platform/http/security-headers.ts:21`. Bug class: path-match boundary. `/^\/+book\//` misses a bare `/book`. On a firm's own address that path is the firm's list page (`web/src/modules/front-office/booking-public/site.tsx:2-4`), so if a firm frames it, it now gets `'self'`. The embed code only offers `/book/<firm>/<type>` (`booking/settings/contract.ts:33`), so this is minor. **Fix:** `/^\/+book(?:\/|$)/i`; `/booking` still gets `'self'`.

## Judged and fine
* **Booking embed:** `/book/…` gets `frame-ancestors *` (checked on :4671). The manage page is also under `/book/`. Assets and API answers are not documents, so frame-ancestors does not apply to them, and COOP is ignored inside an iframe.
* **FO-2 web form embed:** `form.js` keeps its own `Cross-Origin-Resource-Policy: cross-origin` (embed.ts:28). Its fetches from the firm's page are CORS reads, which our CSP does not govern. The form read still sends its own frame-ancestors (public.ts:84). helmet sends no COEP.
* **Signing frames** (`firm-sign.tsx:118`, `sign-page.tsx:280`): the provider is on `https:`, and the local fake page is on `'self'`. The fake provider, calendar, pay and mailbox pages, and the sandboxed file answers, each set their own CSP afterwards and replace helmet's, as before.
* **srcdoc:** the form view's `srcDoc` frame (`runtime/form-view.tsx:96`, `sandbox=""`) carries its own stricter page policy (`api/src/form-view.ts:11`).
* **COOP same-origin:** the only `window.open` calls are same-origin about:blank tabs that are then sent to a blob. Nothing reads `window.opener` and nothing uses postMessage across windows (`drafts.tsx` uses a BroadcastChannel). Stripe, BoldSign and video links are top-level navigations or `_blank` anchors.
* **connect-src and form-action:** every fetch goes to `/api` on the same origin. The preview links are `/api/…` (`case-documents-preview.ts:49`), and S3 signed links are not fetched by the browser. No form posts to another host. The built bundle has no `eval` or `new Function`.
* **HSTS "local" check:** `offLocal()` is right. Unset or blank is refused at start; `ConfigRefused` is read as local, so the copy gets no HSTS, which is the safe way to fail. The cloud task sets `PLATFORM_ENVIRONMENT` explicitly (`deploy/cdk/lib/service.ts:293`), and `compose.test.yml` runs `local`. One year with no includeSubDomains matches the edge.
* **Inline-script hash:** this is the theme line only. Vite's module script has `src` and is excluded. No violation on `/`, `/cases`, `/clients` or `/link`.
* **SQL table:** I reproduced the count of 102 with `git grep -n -E '\$(query|execute)RawUnsafe' 145bf8b43a -- api/src engine`. I checked these C rows against the code and found them accurate: 3, 27, 28, 29, 34, 35, 36, 41-43 (the UNDOABLE check comes before use; `ts` only picks one of two type words), 72-73 (frozen list plus the NAME check), 78, 79, 80, 81, 83, 95 (a NaN would be a SQL error, not an injection) and 101. No call needs a fix.
* The page-local nosniff removals are safe: helmet now sends nosniff on every answer, and `check_c65_documents_api` still asserts it on the file route.

## Questions (left out, for the tech lead)
* A PDF opened in a new tab through a blob URL (`runtime/documents-drawer.tsx:150-156`, `share/documents.tsx:17-21`, and share-dialog's "Open the preview in a new tab") inherits the page's CSP, including `object-src 'none'`. Headless Chromium has no PDF viewer, so I could not test whether the browsers' built-in PDF viewers still draw under that inherited policy. Please check once in headed Chrome, Safari and Firefox before SEC-2a's re-scan.
* Note: the `RESULT_SUITES` placeholder in the PR body at 62f0e5b0fb is filled by the builder's next commit, d7b80d046c (a PR-body-only change, not reviewed as a round).

Reviewer: Changes 62f0e5b0fbf1b74fe27573757a6bcbafb6623c1a

---

# Review: DD-1a, round 2 (diff only)

Head `ea20ff492618de5bd599887cca8a4d599cbc3d50`. I read only `git diff 62f0e5b0fb..ea20ff4926` (REVIEW.md §6.2, P-277): `security-headers.ts`, `check_dd1a_security_headers.ts` and the PR body. Still not risky under §5 (no money, permissions or sign-in, schema or migration, or CI). This is not a screen, so there is no journey score.

**0 Important, 0 Nit, 0 Pre-existing**

How I checked: I started isolated copy `rev_dd1a` on :4671 (since stopped) and ran `tsx tests/check_dd1a_security_headers.ts 4671`. It gave **28 passed, 0 failed, exit 0**. For a negative control, I ran the two new browser cases on `/cases` twice in Chromium. The first run swapped in round 1's policy through route interception (no `'wasm-unsafe-eval'`, `frame-src 'self' https:`). The second kept the served policy. Old policy: `refused: frame-src` and `CompileError: WebAssembly.compile(): Compiling or instantiating WebAssembly module violate…`. New policy: `framed` and `compiled`. So both cases can fail, and they fail on the right cause. `curl -I`: `/book`, `/book/` and `/book/sample-firm/intro` get `frame-ancestors *`, and `/bookings` gets `'self'`. The pdf.js worker asset is served with `script-src 'self' 'wasm-unsafe-eval' …`, so the worker's WebAssembly decoders are covered too.

## Round-1 findings
1. **Important 1 (frame-src lacked `blob:`): fixed, root cause.** `security-headers.ts:45` now reads `frameSrc: ["'self'", "blob:", "https:"]`. The test is the browser case "a blob: PDF is framed under the policy" (`check_dd1a_security_headers.ts:61-73`). It fails under the old policy (the control above) and passes now.
2. **Important 2 (script-src lacked `'wasm-unsafe-eval'`): fixed, root cause.** `security-headers.ts:38`. The tests are the browser case "WebAssembly compiles under the policy" (`:74-75`; fails under the old policy, passes now) and the unit case at `:27-28`, which also stops `'unsafe-eval'` or `'unsafe-inline'` from creeping into script-src. The builder's note that an eval-refused browser case cannot fail under `page.evaluate` is accepted. The unit case covers that guard.
3. **Nit (bare `/book`): fixed.** `security-headers.ts:21` is `/^\/+book(?:\/|$)/i`. The unit case at `:26` covers `/book` → `*`, and `/bookings` and `/booking` → `'self'`. The query string is cut off before the match (`:49`), so `/book?x` also matches.

## Judged and fine (diff only)
* The PR body's new "Review rounds" section and its counts (24/4 before the fix, 28/0 after) match what I measured. The "What could break" line now names `blob:` frames and `'wasm-unsafe-eval'` in plain words.
* The `object-src 'none'` question from round 1 is now a "Question for the tech lead" in the PR body. It has a recommendation (a check by hand in headed browsers after staging's deploy, as part of SEC-2a) and the one-value fallback. It stays open for the tech lead and does not block.
* No judgement rule in REVIEW.md §9 is touched by this diff.

Reviewer: Approve ea20ff492618de5bd599887cca8a4d599cbc3d50

---

# Fresh reviewer (whole head)

Head `ed3868f914b5c69b912a2114fa59686f50e2b7da`, base `145bf8b43a`. Two rounds were already used, so this is a fresh review of the whole head (REVIEW.md §6.3). I read all of `git diff 145bf8b43a..ed3868f914` and judged it as if no earlier review existed. The PR is not risky under §5: it touches no money, permissions or sign-in, no schema or migration, and no CI or merge rules. It is not a screen either, so there is no journey score (the journey-test skill scores screens, modules and milestones).

**0 Important, 1 Nit, 0 Pre-existing**

## How I checked
* I started isolated copy `fr_dd1a` on :4672 twice (the second time with `PLATFORM_IDENTITY=local` for the browser suites). Both copies are now stopped, with their database and files removed.
* `tsx tests/check_dd1a_security_headers.ts 4672` gave **29 passed, 0 failed**.
* I ran the browser suites that could break under the policy, all on the same copy:
  * `check_csd5_preview_browser` 54/54: the pdf.js preview, with its worker, WebAssembly, cmaps and fonts.
  * `check_as2cs_share_browser` 50/50: the CI failure that led to `connect-src blob:`.
  * `check_fo4b_embed_browser` 45/45: the embed script on another site.
  * `check_fo6cs_signing_page_browser` 86/86: the signing iframe.
  * `check_fo5s_retainer_screens_browser` 66/66: the firm's retainer signing frame.
* **Framing from another origin**, using a plain host page on `localhost:4689` with no CSP of its own:
  * `/book/sample-firm/intro` loads in the iframe and draws (13 nodes under `#root`).
  * `/cases` is refused with `Framing 'http://127.0.0.1:4672/' violates … "frame-ancestors 'self'"` and `net::ERR_BLOCKED_BY_RESPONSE`.
  * So SEC-2b's (the missing anti-clickjacking header) fix and the booking embed both hold in a real browser.
* **Blob documents under the inherited policy:**
  * A real one-page PDF in a `blob:` iframe on `/cases` loads Chromium's PDF viewer (`chrome-extension://mhjf…/index.html` appears among the frames) with no console violation.
  * `window.open("", "_blank")` followed by setting `location.href` to a `blob:` PDF (the `share/documents.tsx:17-21` pattern) opens and stays open under `Cross-Origin-Opener-Policy: same-origin`.
  * This answers round 1's open question for Chromium. Safari and Firefox remain a check by hand.
* `curl -I`:
  * `/link` and `/sign/abc` keep `Referrer-Policy: no-referrer`.
  * `/api/public/embed/form.js` keeps `Cross-Origin-Resource-Policy: cross-origin`.
  * `/book/…` carries no `X-Frame-Options`.

## The policy, directive by directive (is anything broken, is anything wider than needed?)
* `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `script-src-attr 'none'`: correct. The web app uses no inline handlers and no `javascript:` URLs (grep found none).
* `script-src 'self' 'wasm-unsafe-eval' <sha256 of index.html's theme line>`: correct.
  * The hash is read from the built `index.html` at start. Vite's module script has a `src`, so the regex skips it.
  * WebAssembly is pdf.js's decoders. JavaScript eval stays refused: pdf.js's own `isEvalSupported` probe in the worker falls back on its own, and the preview suite passes.
* `style-src 'self' 'unsafe-inline'`: needed. React `style=` props, and the server pages (unsubscribe, the public not-found page) use inline styles.
* `img-src 'self' data: blob:`, `font-src 'self' data:`: correct.
  * Firm images are already cut to same-origin paths in the browser (`header-identity.ts:37` `logoPath`, `booking-public/brand.tsx:21` `samePath`, `branding-page.tsx:96` `sameOrigin`), so a `STUDIO_PUBLIC_URL` on another host does not break them.
  * Unsaved image previews are `blob:`.
* `connect-src 'self' blob:`: correct, and not wide. The browser can read a `blob:` URL only if its own origin made it. No browser code calls another host:
  * the tus upload `PATCH` goes to our own `/api`;
  * there is no WebSocket, EventSource or sendBeacon;
  * the embed script's fetch runs under the firm's page, not under this policy.
* `worker-src 'self' blob:`: works. Vite's `?worker` build is a same-origin file. `blob:` only admits workers the page made itself.
* `frame-src 'self' blob: https:`: works, but wider than needed (Nit 1).
* `form-action 'self'`: correct. The only server form is the unsubscribe page, which posts to itself. Payment and sign-in hand-offs are top-level navigations (`location.assign`), which `form-action` does not govern.
* `frame-ancestors`: `'self'` everywhere, `*` only on `/book` and `/book/…` (regex `security-headers.ts:21`, query cut at `:49`).
  * Routes that need something else still set their own whole CSP after helmet, so theirs replaces helmet's: the sandboxed file answers, the fake provider pages, and FO-2's form read with the firm's allowed sites (`front-office/sales/public.ts:84`).
* `upgrade-insecure-requests` and HSTS only when `offLocal()` (`main.ts:245`):
  * A non-local copy needs the full cloud configuration (Cognito and the rest), so it always runs behind the HTTPS edge.
  * A configuration the loader refuses reads as local (`demo-off.ts:14`), so a test app never gets HSTS.
  * One year, no `includeSubDomains`, as the edge sends.
* COOP `same-origin`, Origin-Agent-Cluster: nothing in the app uses `window.opener` or `postMessage` to another window (only a same-origin BroadcastChannel in `lib/sync/drafts.tsx`). Both `_blank` openers checked above still work. Browsers ignore COOP inside the booking iframe.
* No Cross-Origin-Resource-Policy, no X-Frame-Options: correct, for the reasons the header comment gives.
* The nosniff removals (`case-documents.ts:743`, `screen02.ts:172`): safe. Helmet runs first and both handlers only add headers. `check_c65_documents_api` still asserts nosniff on the document file route. The held-file route relies on the global header, which the DD-1a check proves on eight paths.
* SQL table:
  * I reproduced the count: `git grep -n -E '\$(query|execute)RawUnsafe' 145bf8b43a -- api/src engine | wc -l` gives 102, and the table has 102 rows.
  * I read rows 35 and 41-43 against `front-office/duplicates/merge/service.ts`. `move()` takes table and column from its callers' literals. Undo checks every `c.t.c.c` against `UNDOABLE`, and every id against `UUID`, before any statement runs. The `ts` flag only picks one of two type words.
  * The "no fix needed" claim holds for what I read.
* The test proves the "Done when" lines.
  * (1) HTTP cases on eight paths: the builder's mutation run with the `main.ts` line removed shows 16 FAIL.
  * (2) Unit cases for HSTS and upgrade-insecure-requests.
  * (3) Browser cases for drawing, `blob:` frame, WebAssembly and `blob:` fetch. Each fails on the directive it names. The `frame-src` violation is reported on the embedding document, which is where the test listens.

## Findings
1. **Nit: over-wide allow-list.** `security-headers.ts:45` `frameSrc: ["'self'", "blob:", "https:"]` lets the app's pages frame any HTTPS site. The only outside page the app frames is BoldSign's signing page, and the adapter already refuses any other host (`front-office/signing/adapters/boldsign.ts:61`: `boldsign.com` or `*.boldsign.com` only). Fix: `frameSrc: ["'self'", "blob:", "https://boldsign.com", "https://*.boldsign.com"]`, plus a unit case for it. Nothing breaks today, so this does not block.

## Questions (left out, for the tech lead)
* Safari and Firefox: a `blob:` PDF opened in a new tab inherits `object-src 'none'`. Chromium draws it (checked above). The other two browsers still need one check by hand at SEC-2a's (the missing CSP header) staging re-scan, as the PR body already asks.
* CI on this head was still running when I reviewed (`gates` success; `fast` and the `parts` shards in progress). The merge waits for them as usual.

Fresh reviewer: Approve ed3868f914b5c69b912a2114fa59686f50e2b7da
