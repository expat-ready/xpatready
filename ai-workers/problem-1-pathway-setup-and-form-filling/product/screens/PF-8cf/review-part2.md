# PF-8cf part 2 (app) + PF-8d: review, round 1

Reviewed: `6fc7214af82c9d0b189b166557babbe3c1e64011` on `claude/blissful-feynman-3yic1h` (`git diff origin/main...6fc7214af`, 10 files, +152 / -17).
Risky PR (REVIEW.md §5): it changes the sign-in doors' client address (`signInAddressOf`), so every Important finding must be fixed, or resolved with a one-line reason, before Approve.

**1 Important, 2 Nit, 0 Pre-existing**

## What was run
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf8cf_edge_address.ts` → **14 passed, 0 failed**.
* A throwaway probe (deleted afterwards; no source edited) ran `serveWeb` on a bare Nest app:
  * `HEAD /assets/<real>` gives 200 `immutable`, and a 304 revalidation keeps `immutable`.
  * `/assets/a%20b.js` and `/assets/app%2Dabc.js` (real files, encoded) give 200 `immutable`.
  * `/assets/missing.js?v=1`, `/assets/` and `/assets/sub/` give 404 `no-store`.
  * `/%61ssets/missing.js`, `/ASSETS/missing.js`, `//assets/missing.js`, `/assets/%2e%2e/index.html` and `/assets/..%2findex.html` give index.html with `no-cache`. That is never `immutable`, and CloudFront's `/assets/*` policy has minTtl and defaultTtl 0 (`deploy/cdk/lib/edge.ts:80`), so none of these is cached.
  * `/assets/sub` gives a 301 with no Cache-Control. With defaultTtl 0 it is not cached, and Vite builds no folders under `assets/`.
  * `POST /assets/x` reaches Nest's 404. CloudFront allows only GET and HEAD there.
  * `/link` keeps `no-referrer`, and `/favicon.svg` keeps serve-static's `max-age=0` (default behaviour, not cached).
* A second probe started with `PLATFORM_ENVIRONMENT=local PLATFORM_EDGE=cloudfront` and called `signInAddressOf(r)` with no second argument on `6.6.6.6, 203.0.113.9, 198.51.100.7`. It returned `203.0.113.9`, so the wiring works today. No check proves it, though (finding 1).

## Checks asked for
* **Hop choice and forged headers (a).** CloudFront appends the viewer to any X-Forwarded-For (XFF) the viewer sent. The load balancer, in `append` mode with the client port off, appends the CloudFront edge's address. Part 1 pins both (`deploy/cdk/lib/service.ts:279,287`, checked in `service-checks.ts:550-551`). So `hops[n-2]` is the viewer, and anything the viewer forged sits further left, where it is never read.
  * A single hop in cloudfront mode falls back to the last hop. That is the stricter reading (all requests share one edge address), never one the caller can choose.
  * Duplicate headers (`string[]`) are joined first, and the test covers that.
  * The reading is trusted only while the origin lock holds, as the row says. `PLATFORM_EDGE=cloudfront` on a load balancer open to the internet would make the address forgeable. Part 1 sets it only in edge mode, and the domain-mode templates are hash-identical, so that is not this PR's.
  * Correct.
* **Static ordering (b).** `useStaticAssets` (express.static, `fallthrough`) runs first. Then `GET /^\/assets\//` gives the 404 `no-store` (Express's `get` also answers HEAD). Then the non-/api fallback runs.
  * `setHeaders` runs inside send's `headers` event, before send's own `Cache-Control`, so it wins. The fallback's `setHeader("Cache-Control","no-cache")` before `sendFile` also wins, because send keeps an existing Cache-Control.
  * Encoded paths behave as listed above. Express matches the route regex on the raw path, so `/%61ssets/...` misses the 404 route and gets the page with `no-cache`. That is safe: never cached.
  * Firm addresses are unchanged. `WebAddressHostRouting` installs its middleware when the provider is built, inside `NestFactory.create`, which is before `serveWeb`. `public-paths.ts:20` serves `/assets/` on a firm's address only for a built file, so QA-756's "missing built file is the plain not-found" still holds.
  * As claimed.
* **The environment name on an open route (PF-8d).** It is acceptable. The value is one of three fixed words (`local`, `test`, `production`, or `not set`) and no other setting. It is needed without sign-in by `tools/deploy-smoke.sh:56-64`, the address already implies it, and the answer is `no-store`. No test on main asserts the exact keys of the ready answer (searched `tests/` for `health/ready`).
* **Anything on main relying on the old static block.**
  * The C6.16 `/link` and FO-6cs `/sign/` no-referrer line is moved word for word (`web-static.ts:35`). FO-6cs's `/Sign/` and `/%73ign/` cases (`check_fo6cs_signing_page_browser.ts:368`) still go through the same decode.
  * No test asserts the page's old `public, max-age=0` (searched for `max-age=0`).
  * PF-25's test adds its own catch-all and does not call `serveWeb`, so it is unaffected.
  * `check_pf4bs_sign_in.ts:185` calls with no edge in a process without `PLATFORM_EDGE`, so it still gets "none".
  * Nothing found.
* **Would each fail test fail on main?** Yes:
  * (a) The forged-hop test: main ignores the second argument and returns `198.51.100.7`.
  * (c) The refusal test: main's loader reads only `SETTINGS`, so it refuses nothing and `.edge` is undefined.
  * PF-8d: main has no `environment` field. The same holds for the added `check_pf23_observability.ts:329`.
  * (b) The missing-asset test: main sends index.html with 200.
  * The two "fail-guard" lines pass on main too, and are labelled as guards.

## Findings

1. **Important: the PLATFORM_EDGE-to-door wiring is not proved (bug class: test proves nothing, wiring untested).** The row's "Done when" reads: "with `PLATFORM_EDGE=cloudfront`, `X-Forwarded-For: 203.0.113.9, 198.51.100.7` gives `203.0.113.9`".
   * Every cloudfront case in `tests/check_pf8cf_edge_address.ts:29-32` passes `"cloudfront"` as an argument. The doors call `signInAddressOf(r)` (`routes.ts:49,51`), which reads the setting through `edgeOfThisServer()` (`routes.ts:27`), and no check ever runs that path with the setting on.
   * The only call without the argument (`:31`) runs while `PLATFORM_ENVIRONMENT` is unset, so `platformConfig()` throws and the bare `catch` returns `"none"`.
   * A mutation `edgeOfThisServer = () => "none"`, or a loader that drops `edge`, passes all 14 checks. In production every sign-in through CloudFront would then share the edge's address again: one per-address limit (`sign-in.ts:131`, 25 tries then 429) and one audit address.
   * Fix: set `process.env.PLATFORM_EDGE = "cloudfront"` beside `PLATFORM_ENVIRONMENT = "local"` before the first successful `platformConfig()` (the PF-8d pass step, `:46`). Then assert that `signInAddressOf(xff("6.6.6.6, 203.0.113.9, 198.51.100.7"))`, with no second argument, is `203.0.113.9`. Better still, post twice to `POST /api/platform/session` with different viewer hops, and check that the per-address limit counts them apart.
2. **Nit: a stale comment after the change (doc drift).** `api/src/platform/identity/session/sign-in.ts:20` still says "The address is the last X-Forwarded-For hop (the load balancer's, concept §2: the one trusted hop)". Fix: add "; behind CloudFront (PLATFORM_EDGE=cloudfront) the second-to-last, routes.ts `signInAddressOf`".
3. **Nit: catch-all swallow (over-broad catch).**
   * `routes.ts:27` and `health.ts:17` turn any error into `"none"` or `"not set"`, not just `ConfigRefused`.
   * The impact is small. A running server has already loaded its configuration (`features/platform-config.ts:8`), and the readiness answer's `"not set"` fails the smoke loudly. But a silent `"none"` on the sign-in path is the failure finding 1 cannot see.
   * Fix: catch only `ConfigRefused` and rethrow anything else, as `api/src/runtime.ts:33` does.

## Questions (left-out work, P-582)
* **PF-8d has no BACKLOG row.** `product/design/aws-staging-needs-2026-12-03.md:17` says so. Its code (`health.ts`, `check_pf23_observability.ts:329`) rides on PF-8cf, whose Touch list does not name `health.ts` (judgement rule 12: every file belongs to the row). The brief names it, so this is not a finding. The Lead should add the row, or a note on PF-8cf, so the runbook's "PF-8d merges before the first deploy" (`RUNBOOK-deploy.md:43`) points at something.
* **IPv6 viewers.** Part 1 turns IPv6 on, so after this PR the per-address sign-in limit is keyed on a full IPv6 address, and one viewer can rotate through a /64. The per-email backstop (25 from every address, `sign-in.ts:15`) still bounds a lock-out. Keying on the /64 for IPv6 is a later row if wanted.
* **AWS proof.** The row's breaker step should include a forged-XFF sign-in through the distribution. It would show the audit address is the viewer's, and that the `CloudFront appends the viewer` premise holds (this lane cannot read AWS's page).
* **Other readers.** The other `req.ip` readers (FO-3's B-12 note) stay on the last hop, as the row says; they are not this PR's.

## Journey test
Not run. This is an app-code row with no screen and no user journey (the brief says "not a screen"). No journey score.

**Verdict: Block** (one open Important on a risky sign-in PR). To fix: finding 1, a check that proves `PLATFORM_EDGE=cloudfront` reaches the doors without the argument. The Nits are optional.

Reviewer: Changes 6fc7214af82c9d0b189b166557babbe3c1e64011

---

# Round 2 (diff only: `git diff 6fc7214af 9683be461`, 4 files, +8 / -5)

Reviewed: `9683be4612c1999b9a4f35090a20a271657d9359`.

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff).

* **Finding 1: fixed.** The fix is to the root cause: the missing proof.
  * `tests/check_pf8cf_edge_address.ts:48` sets `PLATFORM_EDGE=cloudfront` before the process's first successful `platformConfig()`, which is the Readiness call on the next line.
  * `:50` then calls `signInAddressOf(xff("6.6.6.6, 203.0.113.9, 198.51.100.7"))` with no edge argument, the doors' own call, and expects `203.0.113.9`. With `edgeOfThisServer` always returning `"none"`, it would get `198.51.100.7` and fail.
  * The earlier no-argument call (`:31`) still runs before any configuration loads, so it keeps proving the "none" default.
* **Finding 2: fixed.** `sign-in.ts:20-21` now names the second-to-last hop behind CloudFront.
* **Finding 3: fixed.** `routes.ts:27` and `health.ts:17` return the fallback only for `ConfigRefused` and rethrow anything else, as `runtime.ts:33` does. `ConfigRefused` is exported by `settings.ts`, and the check already imports it from there.
* The tech lead's report says `check_pf8cf` passes 15/15, `check_pf4bs_sign_in` 89 and `check_pf4p_client_identity` 67, and that the mutation fails the new check. The diff is consistent with that; I did not rerun the suites at this head.

**Verdict: Approve**. No open Important finding; the risky-PR rule (§5) is met.

Reviewer: Approve 9683be4612c1999b9a4f35090a20a271657d9359
