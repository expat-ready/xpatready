Shared contract: `api/src/platform/config/settings.ts` (PF-24's loader) gains one optional setting, `PLATFORM_EDGE`. No schema, no new package, no `.github/` change. App code in `api/src/main.ts` (the static block only) and `identity/session/routes.ts` (`signInAddressOf`), plus one new test.

Item: **R1.1** (Hosting, data, backups and logs in Canada), row **PF-8cf part 2** (the app behind CloudFront). Part 1, the CDK edge mode, is merged in #4603. Lead 18's brief: one small PR, reviewer plus breaker (new infra). Founder A574: decide within contracts and record the reason here.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md for "PLATFORM_EDGE", "signInAddressOf" and "immutable" (only the PF-8cf row); open PRs (none touch `signInAddressOf` or `main.ts`'s static block; #3421 touches `main.ts`'s keep-alive line and #3659 touches `settings.ts` for the Google client, different lines; whichever lands second rebases); main's code (no `PLATFORM_EDGE`); qa/BUGS.md (none). None found.

## What and why
1. **`PLATFORM_EDGE`** (`none` | `cloudfront`, unset `none`) joins the loader under web-address. Any other value refuses to start, naming the setting. Part 1 already sets it in the edge task.
   * **Decision (A574):** it keeps the loader's rule for every setting, so a value is trimmed and an empty value counts as unset (`settings.ts` line 151). A special case for one setting would break the contract.
2. **`signInAddressOf`**: with `cloudfront`, the person is the **second-to-last** X-Forwarded-For hop. CloudFront appends the viewer, and the load balancer appends the edge after it. Anything earlier was sent by the person and is never read. Without the setting, the last hop is used, as today.
   * **Why it can be trusted:** part 1's `edgeFindings` lets only this distribution reach the load balancer, and it pins the load balancer to *append* the header (never preserve) with no client port.
   * **Decision (A574):** with fewer than two hops in edge mode, the socket's address is used, never the single value. Nothing but CloudFront should reach the app there, and a single hop could have been forged. The other `req.ip` readers (FO-3's B-12 note) are not this row's.
3. **`main.ts` static block**, in every environment:
   * a real `/assets/` file answers `Cache-Control: public, max-age=31536000, immutable` (hashed build names never change);
   * a missing `/assets/` file answers a plain **404 `no-store`**, never the page. Part 1's `/assets/*` behaviour (minimum and default TTL 0) then follows the app, so CloudFront never keeps the page under an asset's name during a rolling deploy;
   * the page itself answers `no-cache`, so a new build is seen at once.
   * The `/sign/` and `/link` no-referrer rule is unchanged. `/api` answers keep their own headers.

Explainer
What changed: behind CloudFront, the app now reads a person's address from the right place in the forwarded-address header, so each person gets their own sign-in limit and their own address in the audit trail; the web app's build files are kept by browsers and CloudFront for a year, a missing one is a plain "not found", and the page itself is checked fresh each time.
Why: through CloudFront the last address in the header is CloudFront's own, so without this every person signing in through the same CloudFront location would share one limit and one audit address; and a page cached under a build file's name during a deploy would break the app for visitors.
What could break: if `PLATFORM_EDGE=cloudfront` were set on a stack that is not behind CloudFront, the address read would be one hop too early (part 1 sets it only in edge mode, and the loader refuses any other value); a link to an old build file that no longer exists now gets "not found" instead of the page.

## Review round 1 (head 3299501)
| Reviewer (Opus) | Breaker (Opus) |
|---|---|
| **Approve**: 0 Important, N1 (comment placement), P1 = the breaker's M1 (limiter key by IPv6 /64) | **1 Major** (M1: over IPv6 one person gets fresh per-address sign-in counters; CloudFront brings IPv6), 3 Minor |

Fixed in 7c623b7bd and the next commit, each with a failing test:
- **M1:** `sign-in.ts` `limitKeyOf`: the per-address and per-email-and-address limits count an IPv6 /64 as one; IPv4 and IPv4-mapped count as given; the recorded address is unchanged. **Decision (A574):** the limiter key, not `signInAddressOf`, because that also feeds the audit address (the reviewer's advice).
- **m2:** `/index.html` itself answers `no-cache`.
- **m3:** the `/sign/<token>` line reads `Referrer-Policy`.
- **N1:** the setting moved below `PLATFORM_ADDRESS_SUFFIX`.
- **m1** (`PLATFORM_EDGE=cloudfront` set without CloudFront): a configuration mistake only edge mode makes today. Left for a deploy-side row: the reviewer's question 2.

## Review round 2 (diff 3299501..590f11f96)
| Reviewer (Opus) | Breaker (Opus) |
|---|---|
| **Block**: R2-1 (Important) — no test sent IPv6 addresses through the door, so removing the wiring left every check green | **no Major**; r2-m1 (a /48, such as 6to4, is still 65,536 keys: a known residual, allocation sizes Unconfirmed), r2-m2 (unreachable address-form splits) |

R2-1 is fixed in ddb361b35. `check_pf4bs_sign_in.ts` sends 25 refused tries from 25 addresses in one IPv6 /64 through the door. A new address in that /64 then gets 429 `TOO_MANY_TRIES`, and another /64 signs in. 50 passed, 0 failed.
Mutation: the door without `limitKeyOf` (both doors and the pair key): check_pf4bs_sign_in.ts fails (exit 1)
Round 3 needs the Lead's `Lead allows round 3:` line or a fresh reviewer (REVIEW.md §6).

## Plan
1. Loader, address rule, static block. Done.
2. `tests/check_pf8cf_edge_address.ts`: the pure lines and the HTTP lines on an isolated copy. Done.
3. Reviewer plus breaker on the exact head; fix each Important with a failing test; then the Reviewer line and the label.

## Done when (`tests/check_pf8cf_edge_address.ts`; usage `zsh studio/tools/isolated.sh pf8cf 4561 start && tsx studio/tests/check_pf8cf_edge_address.ts 4561`)
- [x] With `PLATFORM_EDGE=cloudfront`, `X-Forwarded-For: 203.0.113.9, 198.51.100.7` gives `203.0.113.9`. A forged `6.6.6.6, 203.0.113.9, 198.51.100.7` still gives `203.0.113.9`. **Fail case:** without the setting the edge would be taken. A single hop falls back to the socket's address, not the forged value. A list-valued header reads the same.
- [x] Without the setting the last hop is kept, as today. **Fail case:** a forged first hop is not taken.
- [x] The loader reads `cloudfront` and `none`; unset or empty is `none`, and spaces are trimmed (the loader's rule). **Fail case:** `CloudFront`, `cdn`, `cloud front`, `true` and `none,cloudfront` are each refused in words, naming `PLATFORM_EDGE`.
- [x] `/assets/<real file>` answers 200 `immutable`. `/assets/missing-0000.js` answers 404 `no-store`. **Fail case:** that answer is not the page. `/`, a deep link and `/sign/<token>` answer the page with `no-cache`. `/api/health/live` keeps its own headers.

Stop after 3 tries on any step, then ask the tech lead (LR-121).

Mutation: `signInAddressOf` taking the last hop always (the rule before this row): check_pf8cf_edge_address.ts fails (exit 1)
Mutation: the loader taking any string for `PLATFORM_EDGE` (z.string() in place of the enum): check_pf8cf_edge_address.ts fails (exit 1)
Mutation: `main.ts` without the `/assets/` 404 route (a missing asset gets the page, 200 no-cache, as on main): check_pf8cf_edge_address.ts fails (exit 1), 23 passed and 2 failed on a restarted isolated copy

## Checks
- `check_pf8cf_edge_address.ts`: **30 passed, 0 failed** on isolated copy pf8cf :4561 (live AI off), on the round-1 fixes.
- Existing suites that read the changed files, by their usage lines: `check_pf4bs_sign_in.ts` 49 passed, 0 failed; `check_pf8b_host_suffix.ts` 17 of 17; `check_pf24_secrets.ts` 84 passed, 0 failed.
- eslint on the four files: exit 0. `count-any.mjs --against origin/main`: 415 at base, 415 now.
- `tsc -p api --noEmit` ran out of memory in this cloud container (8 GB heap); the PR's types job runs it.

No screen changes, so there is no 1440 px walk. **On the demo:** nothing visible. The web app's files now carry the cache headers above (`curl -I http://localhost:4400/assets/<file>`).

## Cost
US$0. Live AI off.

Docs read: none (no new library API; express's `res.status`, `setHeader`, `type`, `send` and serve-static's `setHeaders` are already used in this file's neighbourhood and in Nest's `useStaticAssets` options)

DECISIONS rows A556/A565: on the Lead's records PR

## Questions for the tech lead
None blocking. For the AWS proof (from #4603's fresh review): one signed-in API request through the distribution, to show the `Authorization` header and the second-to-last-hop address arrive as tested here.

Context share: about 75% of this session's window.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6RiziKTpc7k4mqDPk
