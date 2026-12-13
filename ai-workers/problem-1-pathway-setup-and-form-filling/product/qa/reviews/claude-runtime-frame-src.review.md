# Fresh review: PR #6832 (runtime SEC-2c, ZAP 10055 "CSP: Wildcard Directive": frame-src narrowed)

1 Important, 1 Nit, 0 Pre-existing

* Reviewer: a fresh reviewer context (REVIEW.md §6: no earlier round on this PR), whole head `d1d5e13875825736fc99262e969e28dca7bed327`.
* Scope: `git diff origin/main...HEAD -- …/prototype` (security-headers.ts, signing/choose.ts, adapters/boldsign.ts,
  features/front-office-signing.ts, main.ts, tests/check_dd1a_security_headers.ts). The head's last commit is a clean
  merge of main that touches none of these files.
* Not a screen, so there is no screen walk and no journey score. The rail for this change is j_54 (stand-in signing),
  which the caller ran at 22/22.
* Not a risky PR under §5: no money, permission, schema, CI or merge-rule path.

## What I checked

1. **The BoldSign page origin.**
   * `https://app-ca.boldsign.com` matches every observed sign link:
     * the 6 Dec sandbox run (`qa/reports/2026-12-06-capability-r154-boldsign.md` W2, W7);
     * the recorded stand-in vendor;
     * the adapter's only API base, `api-ca`.
   * Frames in `web/src`:
     * the client door (`public-sign/sign-page.tsx:281`) and the firm signer (`retainers/firm-sign.tsx:118`) both frame the signing port's link;
     * the share dialog (`share-dialog.tsx:116`) frames a `blob:` URL;
     * `runtime/form-view.tsx:96` is `srcDoc` (sandboxed), which frame-src does not govern;
     * the booking embed code is for firms' own sites.
   * The hosted pay page is a top-level `location.assign`, not a frame.
   * There is no Stripe, Zoom, Google or other third-party embed. No page needs a host that frame-src now refuses.
2. **The import in main.ts.**
   * `registerFeatures` (main.ts:242) has already loaded `features/front-office-signing.ts` by the same file URL under tsx (the Dockerfile CMD runs tsx too). So the dynamic import at main.ts:245 hits the module cache.
   * `signerFrameOrigin()` only re-reads the already-loaded config. It prints no warning (the half-set note is in `signingFeatureFor`).
   * No ordering or side-effect problem.
3. **Routes that set their own CSP.**
   * These routes replace the header outright with `default-src 'none'` or `sandbox` policies, so frame-src from helmet does not apply to them, as before: branding, billing stand-in, fake mailbox, case documents, fake pay page, stand-in signing page (`frame-ancestors 'self'`, unchanged), any-document, sales public (`frameAncestors`), identity, share, fake calendar, screen02.
   * This PR changes none of them.
4. **Do the fail steps fail on main?** Yes. I loaded main's `security-headers.ts` next to the head's and ran the same predicates:

   ```
   main ["'self'","blob:","https:"] wide: 1 exact: false
   head ["'self'","blob:"]          wide: 0 exact: true
   ```

   * The running-header regex (`frame-src 'self' blob:(;|$)`) and the browser step (`https://frame-check.invalid/` must raise a frame-src violation) both fail on main, where `https:` lets the frame through.
   * `frameSources` refuses a trailing slash, upper case, an explicit `:443`, `https:`, `*`, a wildcard host, http and a path.
   * `""` gives `'self' blob:`. That is correct, because no signer is bound.
5. **Rule 12 (files belong to the row).** The row's Touch list names only security-headers.ts and the test. The other four files are what "read from the signing configuration" needs, so they belong to the row.

## Findings

### 1. Important: the BoldSign-bound header is not proved through the running app (test proves only the parts)
* **Where:** `api/src/main.ts:245` (`signerOrigin: (await import("./features/front-office-signing.ts")).signerFrameOrigin()`), with `tests/check_dd1a_security_headers.ts:42,46`.
* **Bug class:** wiring untested; claim not proved.
* **Problem:** the row's Done when says frame-src "adds exactly the one configured host when one is set".
  * The test proves the parts separately: `helmetOptions({ signerOrigin: BOLDSIGN_SIGN_PAGE })` at line 42, and `signingFrameOrigin(signingChoiceOf(...))` at line 46.
  * It never proves that the running process passes the configured origin into the middleware. `signerFrameOrigin()` and the `signerOrigin:` argument at main.ts:245 have no test.
  * The running-copy steps (line 60 and the browser step at line 95) cover only the no-signer case.
  * A mutation that drops `signerOrigin: …` from main.ts, or makes `signerFrameOrigin` return `null`, passes every listed check.
* **Impact:** with BoldSign bound (the founder's sandbox on the Mac, and staging or production once the webhook secret is deployed), the client door and the firm signer's frame would then be refused by CSP. A client sees a blank signing frame on the retainer, and no check catches it.
* **Fix:** add a running-copy pass step with BoldSign bound and check the served header. For example, start a second isolated copy with Sample settings: `tools/isolated.sh` passes extra `NAME=value` arguments to the app, so `PLATFORM_BOLDSIGN_API_KEY=Sample-… PLATFORM_BOLDSIGN_WEBHOOK_SECRET=Sample-…`. Then assert that `/` and `/sign/x` carry `frame-src 'self' blob: https://app-ca.boldsign.com`.
  * Confirm that start-up makes no vendor call.
  * A cheaper alternative, if a second copy is too slow: a unit step that calls `signerFrameOrigin()` under a loaded config with both secrets set, plus a source check that main.ts passes it.
  * Either way, add the mutation line (drop `signerOrigin` from main.ts, and the step fails).

### 2. Nit: the comment says staging uses the same-origin stand-in page; it uses the in-memory fake (wrong comment)
* **Where:** `api/src/platform/http/security-headers.ts:13-14`. The row text says the same.
* **Bug class:** inaccurate comment.
* **Problem:** staging runs `PLATFORM_ENVIRONMENT=test` (`deploy/cdk/test/service.test.ts:233`) without the webhook secret.
  * So `signingChoiceOf` picks `"fake"`, the in-memory fake, whose links are `https://signing.fake.invalid/…` (`signing/port.ts:154`). The FO-3c consultation agreement's own fake links there as well. These are not same-origin.
  * The outcome is still right: those frames never loaded (`.invalid` does not resolve), and now CSP refuses them instead. No behaviour is lost.
* **Fix:** reword to "a local copy frames its same-origin stand-in page; staging's in-memory fake links to `signing.fake.invalid`, which never loads; neither needs an outside host".

## Questions (left-out work, P-582)
* **The BoldSign adapter's link check is wider than frame-src.**
  * `adapters/boldsign.ts:64` accepts any `*.boldsign.com` sign link.
  * frame-src allows only `app-ca.boldsign.com`. If the vendor ever answers with another subdomain, the adapter passes it on and the browser refuses it.
  * The builder already asks the Lead for this row: narrow `Link` to `BOLDSIGN_SIGN_PAGE`, and frame BoldSign's real page once in J-54's BoldSign route (pr-comments file). I agree; it is not a finding here.
* **Not yet run.** The row's post-deploy steps (zap-baseline on main showing no 10055, with 10038 and 10020 still PASS, and the data-room re-scan line) wait on the deploy and the Founder desk (P-911), as the row allows.

Fresh reviewer: Changes d1d5e13875825736fc99262e969e28dca7bed327


## Round 2 (diff only): `d1d5e13875..af573172ef`

0 Important, 0 Nit, 0 Pre-existing (new in this diff)

* Read only `git diff d1d5e13875825736fc99262e969e28dca7bed327..af573172ef3b134b0d6df7c673447e1330a5e845`.
  * Code: `security-headers.ts` (comment) and `tests/check_dd1a_security_headers.ts`.
  * Records: the PR body and this file.
* **Finding 1 (Important, wiring untested): fixed, root cause.** Each link of the chain now has its own failing step:
  * (a) A child process loads the real configuration loader through `features/front-office-signing.ts`. `signerFrameOrigin()` is BoldSign's page with both settings set, and null with the key only or with neither.
    * I re-ran the probe by hand on af573172 (`env -i`, `PLATFORM_ENVIRONMENT=local`, the stand-in's Sample values). It printed `https://app-ca.boldsign.com`, `null` and `null`.
  * (b) A source check that main.ts's `securityHeaders` call passes `signerOrigin: (await import("./features/front-office-signing.ts")).signerFrameOrigin()`. The string is present once in main.ts, and the regex's `[^}]*` spans the call's other arguments, which contain no `}`.
  * (c) Optional: a copy started with BoldSign bound must serve `frame-src 'self' blob: https://app-ca.boldsign.com`.
    * The caller reports 46/46 with (c) on port 4463, and that both mutations (drop `signerOrigin` from main.ts; make `signerFrameOrigin` return null) fail.
    * I did not start copies myself.
  * (a) and (b) run on every invocation, so the plain CI run covers the wiring without (c).
* **Finding 2 (Nit, wrong comment): fixed.** `security-headers.ts:13-14` now says staging's in-memory fake opens no page.
  * The test file's header (line 9, "staging's stand-in") keeps the old wording. That line sits outside this diff, so it is not raised (§6).
* **Nothing new in the diff is wrong.**
  * The probe's temp folder under the system temp directory is not removed after a run. It is a few bytes per run, within a check, and not worth a finding.
  * The child's environment carries only PATH, HOME and the named settings. No real key is used: both values are the stand-in's made-up Sample strings.

Fresh reviewer: Approve af573172ef3b134b0d6df7c673447e1330a5e845


## Fresh reviewer 2: whole head `70ec9c050ede261ea9d084c29f6ce1eafc9b5e85`

0 Important, 1 Nit, 0 Pre-existing

* Reviewer: a new fresh reviewer context (REVIEW.md §6: no earlier round of mine on this PR). HEAD confirmed as
  `70ec9c050e` after `git fetch origin claude/runtime-frame-src`. I formed this view from the code before reading the
  records above.
* Scope: `git diff origin/main...HEAD -- …/prototype` (security-headers.ts, signing/choose.ts, adapters/boldsign.ts,
  features/front-office-signing.ts, main.ts, tests/check_dd1a_security_headers.ts).
* This is a security-header change, not a screen, so there is no walk and no journey score.
* Not a risky PR under §5: no money, permission or sign-in, schema, CI or merge-rule path.

### What I checked
1. **The row's claim (SEC-2c, ZAP 10055 "CSP: Wildcard Directive").** `security-headers.ts:36-41` `frameSources` gives
   `'self' blob:` with no signer, and adds one exact https origin when a signer is bound. It throws on `https:`, `*`, a
   wildcard host, http or a path. The origin comes from the signing configuration: `choose.ts:30-32` returns the origin
   only for the `boldsign` choice, and `front-office-signing.ts:72-74` reads it through the same loader the feature uses.
   `main.ts:245` passes it to `securityHeaders`. frame-ancestors is unchanged.
2. **The host value.** `BOLDSIGN_SIGN_PAGE = https://app-ca.boldsign.com` (`boldsign.ts:28`) matches the sandbox walk
   (`qa/reports/2026-12-06-capability-r154-boldsign.md` W2), the recorded stand-in vendor (`tests/lib/boldsign-stand-in.ts:52`)
   and the adapter tests (`check_fo6v_adapter.ts:126`).
3. **Every frame in `web/src`.** Two pages frame the signing link: `public-sign/sign-page.tsx:281` and
   `retainers/firm-sign.tsx:118`. The share dialog frames a `blob:` (`share-dialog.tsx:116`). `runtime/form-view.tsx:96`
   is `srcDoc` and sandboxed. No page needs a host that the narrowed frame-src now refuses. Routes that set their own CSP
   (branding, billing stand-in, mailbox, case documents, fake pay, stand-in signing page, any-document) replace the
   header, and this PR changes none of them.
4. **main.ts import order.** `registerFeatures` has already loaded `features/front-office-signing.ts`, so the dynamic
   import at main.ts:245 hits the module cache. `signerFrameOrigin()` prints no note (the half-set warning is in
   `signingFeatureFor`). There is no side effect or ordering problem.
5. **CodeQL (the 2 high alerts on af573172ef).** The served step (`check_dd1a_security_headers.ts:130-132`) splits the
   header on `;` and compares the `frame-src` directive as an exact string, so the host-built RegExp is gone.
   Every other RegExp in the diff is a literal: the `wide` filter (`:46`), the probe's `ORIGIN=` (`:59`), the main.ts
   source check (`:64`) and the running-header check (`:82`). There is no `new RegExp` in the diff or in the touched
   source folders. The only remaining hostname check, `boldsign.ts:64` (`endsWith(".boldsign.com")` on a parsed URL),
   is unchanged and is not a regexp.
6. **Re-run of the non-server steps (this head, no server on 4999):** `tsx … check_dd1a_security_headers.ts 4999` gave
   13 passed. All 7 SEC-2c unit and wiring steps PASS, including the child-process probe (bound → the page origin;
   half set or none → `null`) and the main.ts wiring check. The 9 failures are only the running-copy and Chromium
   steps, which have no server, as expected. I did not start copies, so the 46/46 on 4462/4463 and the `4462 4462`
   mutation are the builder's evidence.
7. **Rule 12 (every file belongs to the row).** The Touch list names security-headers.ts and the test. choose.ts,
   boldsign.ts, front-office-signing.ts and main.ts are what "read from the signing configuration" needs. No other
   §9 rule is touched.

### Findings
1. **Nit: the test header still says "staging's stand-in" (inaccurate comment).**
   * Where: `tests/check_dd1a_security_headers.ts:9`.
   * Problem: staging runs the in-memory fake (`signing.fake.invalid` links), not the same-origin stand-in page, as
     `security-headers.ts:13-14` now says correctly.
   * Fix: change it to "a local copy's stand-in page, staging's in-memory fake".

### Questions (left-out work, P-582)
* The adapter's link check (`boldsign.ts:64`) accepts any `*.boldsign.com` sign link, while frame-src allows only
  `app-ca.boldsign.com`. If the vendor answers with another subdomain, the browser refuses it instead of the adapter.
  The builder has already asked the Lead for an FO-6v row to narrow `Link` to `BOLDSIGN_SIGN_PAGE`, so I make no
  finding here.
* There is no browser proof yet that BoldSign's real page loads under the narrowed header. This needs a BoldSign-keyed
  J-54 on the Mac or on staging (only the founder holds the keys, rule 80). j_54 22/22 covers the stand-in route only.
* The row's post-deploy steps (zap-baseline on main showing no 10055, with 10038 and 10020 still PASS, plus the
  data-room re-scan line) wait for the deploy and the Founder desk (P-911).

Fresh reviewer: Approve 70ec9c050ede261ea9d084c29f6ce1eafc9b5e85
