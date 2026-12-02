# PF-8cf part 2: independent review, round 1 (R1.1, the app behind CloudFront)

Head `3299501988342627fee4bf687096959813c7a622`, branch `claude/quirky-curie-ul4h6m`. Diff `origin/main...3299501988342627f` (code in f9b719e52).
Rules: root `REVIEW.md`. Risky PR (§5): it touches sign-in (the per-address sign-in limit and its audit address).
No screen changes, so there is no 1440 px walk and no journey score (journey test not applicable: no screen in this PR).

**0 Important, 1 Nit, 1 Pre-existing**

## What I ran
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf8cf_edge_address.ts 4561`: **25 passed, 0 failed**.
* `deploy/cdk` `npm test`: 176 passed, 0 failed (the CDK checks import `SETTINGS`; the new optional setting changes no finding).
* `tsc -p studio/api/tsconfig.json --noEmit`: no errors.
* curl on :4561: `/link` and `/sign/abc` answer 200 with `Referrer-Policy: no-referrer` and `Cache-Control: no-cache`; `/assets/missing.js` GET and HEAD answer 404 `no-store` `text/plain`; `/api/nope` keeps its own 404 problem answer with no added cache header; a deep link answers the page with `no-cache`; `/ASSETS/x.js` (wrong case) answers the page with `no-cache` (CloudFront path patterns are case-sensitive too, so it goes to the uncached default behaviour: fine).

## Each Done-when line: a pass and a fail
| Line | Pass | Fail case (goes red without the change) |
|---|---|---|
| cloudfront: `203.0.113.9, 198.51.100.7` gives the viewer; forged `6.6.6.6, …` still gives the viewer | `check_pf8cf_edge_address.ts:21-22` | `:23` (last-hop rule gives the edge); the rule before this row fails `:21-22` |
| without the setting the last hop is kept | `:24` | `:25` |
| other values refused by the loader in words | `:30-34` | `:37-41` (five bad values, each naming `PLATFORM_EDGE` and "none or cloudfront") |
| `/assets/<real>` immutable; missing 404 `no-store`, not the page; `/` `no-cache` | `:47`, `:51` | `:49-50`; on main a real asset answers `public, max-age=0`, a missing one the page 200, `/` no Cache-Control, so `:47-51` go red |

## Checks asked for
* **Address rule vs CloudFront + ALB append order.** CloudFront appends the viewer's address to whatever the viewer sent; the load balancer, pinned by part 1 to `append` with no client port (`deploy/cdk/lib/service.ts:279,287`, checked by `service-checks.ts:550-551`, planted fails `edge.test.ts:260-262,280`), appends the edge. So the second-to-last hop is the viewer, and any forged value sits further left and is never read. Empty entries are dropped before counting, and Node joins repeated `X-Forwarded-For` headers in order, so neither shifts the position. The fallback is `r.ip`, which is the socket address because no `trust proxy` is set anywhere in `api/src` (so a single forged hop cannot leak through `req.ip`). Holds.
* **`signInAddressOf`'s default `platformConfig().edge`.** Evaluated only when no second argument is given. Production: `features/platform-staff-read.ts` (which registers the controller) already reads the loader at import, so the config is loaded before any request. Tests: the only other direct caller, `check_pf4bs_sign_in.ts:177-178`, sets `PLATFORM_ENVIRONMENT=local` at `:41` before importing; every test that mounts the controller (`check_pf4b_session_reads.ts:43`, `check_pf19r_senders.ts:37`, `check_pf19b2_ses.ts:355`, `check_pf19r_every_sender.ts:180`) sets it too. The new check always passes the edge explicitly. Safe.
* **Static block vs /api, /sign/, /link, deep links.** The `/assets/` 404 route matches only `^/assets/` and sits after `useStaticAssets`, so real files are served first; `setHeaders` runs before serve-static's own Cache-Control, which only fills an unset header, so `immutable` stands. The catch-all page route is unchanged except for one `no-cache` header; `/api/` is still excluded by its pattern. Confirmed by curl above.
* **settings.ts is additive.** One optional setting (`PLATFORM_EDGE`, not secret, not required), one new `edge` field set by the only builder of `PlatformConfig` (no hand-built `PlatformConfig` literal exists in the tree), no rule across settings changed. The trim and empty-is-unset rule is the loader's existing one (A574 decision in the PR body): accepted.

## Findings
**N1. Nit (comment placement).** `api/src/platform/config/settings.ts:70-74`: the new lines are inserted between PF-8b F2b's comment ("the domain firm addresses live under…") and the `PLATFORM_ADDRESS_SUFFIX` setting it describes, so that comment now reads as if it were about `PLATFORM_EDGE`. Fix: move the `PLATFORM_EDGE` comment and line below `PLATFORM_ADDRESS_SUFFIX` (line 75).

The breaker's m2 (`/index.html` served by the static handler with `public, max-age=0`, not `no-cache`) and m3 (`check_pf8cf_edge_address.ts:57` names no-referrer but does not assert it) are real and I confirmed both; I do not repeat them here (REVIEW.md §4). Neither is Important: the edge never caches `/index.html` (default behaviour `CachingDisabled`) and nothing links to it, and the no-referrer header is verified by curl above and by the FO-6cs check.

**P1. Pre-existing (rate-limit key granularity).** The breaker's M1 (`break-report-part2.md`): over IPv6 each address is its own sign-in limit key, so one /64 gives unlimited keys. Facts confirmed by reading `routes.ts:22-23` and `sign-in.ts`. I tag it Pre-existing rather than Important for this PR: the cause is the limiter keying by the full address, a class already logged for the other limiters (PF-5 break m2, "one IPv6 /64 gives unlimited keys"), plus part 1's `enableIpv6: true` (merged in #4603). This PR's rule is the one the row specifies, and the alternative before it (every viewer behind one edge sharing one key) is worse. The fix also does not belong in `signInAddressOf`, which feeds the audit address too: group IPv6 by /64 in the limiter's key (`sign-in.ts`), for every per-address limiter. The tech lead decides whether the breaker's Major holds; if it does, it is a short follow-up, not a reason this diff is wrong.

## Questions for the tech lead (left-out work, P-582)
1. An X-row for P1: IPv6 /64 grouping of every per-address limiter key (sign-in, sign-up, signing door, fill links), before edge mode serves real clients.
2. The breaker's m1 (`PLATFORM_EDGE=cloudfront` on a stack not behind CloudFront lets a person choose their address): a cross-check in `taskSettingFindings` that `PLATFORM_EDGE` appears only in edge-mode templates would close it on the deploy side; out of this row's touch list.
3. The other `req.ip` readers (FO-3's B-12 note) stay on the socket address behind CloudFront, as the row says; they need their own row.

Reviewer: Approve 3299501988342627fee4bf687096959813c7a622

## Round 2 (diff only, P-277): `3299501988342627f..590f11f960d0401a443ab33834b3b0100cd6a12d`

**1 Important, 0 Nit, 0 Pre-existing**

Ran: `check_pf8cf_edge_address.ts 4561` 30 passed, 0 failed; `curl -I :4561/index.html` gives `no-cache`; `limitKeyOf` called directly on 13 forms (short, long, upper case, zone id, `::1`, IPv4-mapped, embedded IPv4): each IPv6 form groups by its first four hextets, and IPv4 or IPv4-mapped addresses come back unchanged.

| Earlier item | Status | Failing case |
|---|---|---|
| N1 (comment placement) | Fixed: `settings.ts:72-75`, `PLATFORM_EDGE` now below `PLATFORM_ADDRESS_SUFFIX` | n/a (order only) |
| Breaker m2 (`/index.html`) | Fixed: `main.ts:261`, the static handler sets `no-cache` on `/index.html` | `check_pf8cf_edge_address.ts:66-67` (red on the round-1 head: `public, max-age=0`) |
| Breaker m3 (no-referrer not read) | Fixed: `check_pf8cf_edge_address.ts:64-65` reads `Referrer-Policy` | the line goes red if the header is removed |
| P1 / breaker M1 (IPv6 /64) | The key function is right and tested (`:32-35`); the door's use of it is not tested, see R2-1 | — |

Nothing else moved: the sign-in audit line records no address (`sign-in.ts:194`), so reassigning `address` to the key in `password()` and `code()` changes only the counters, as the PR says.

**R2-1. Important (test proves nothing: the wiring).** `sign-in.ts:199-200` (`password()`) and `:223` (`code()`) call `limitKeyOf`. No check drives the door with IPv6 addresses: `check_pf8cf_edge_address.ts:32-35` call `limitKeyOf` alone, and `check_pf4bs_sign_in.ts` uses IPv4 only (no `2001:db8`/`limitKeyOf` in `tests/` other than the four pure lines). Failing case: delete both `address = limitKeyOf(address);` lines and the `limitKeyOf` in `pair`. All 30 + 49 checks still pass, yet M1 is back (each IPv6 address opens a fresh counter). This is a sign-in fix on a risky PR (REVIEW.md §5), so the claim "the limits count an IPv6 /64 as one" needs a test that goes red. Fix: in `check_pf4bs_sign_in.ts`, next to its per-address block (`:171-176`, it already sends `X-Forwarded-For` through `from`), send `LIMITS.address` refused tries from `2001:db8::1` … `2001:db8::25`. Then `2001:db8::99` must get 429 `TOO_MANY_TRIES`, and `2001:db8:0:1::1` must still sign in (200). Add one wrong code from inside that /64 to cover `code()`'s path too, or say why one door covers both.

Reviewer: Block 590f11f960d0401a443ab33834b3b0100cd6a12d
