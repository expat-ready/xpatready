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
