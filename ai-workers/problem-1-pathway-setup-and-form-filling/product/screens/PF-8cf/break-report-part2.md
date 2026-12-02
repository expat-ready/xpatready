# PF-8cf part 2: break report, round 1 (R1.1, the app behind CloudFront)

Head `3299501988342627fee4bf687096959813c7a622`, branch `claude/quirky-curie-ul4h6m`. Isolated copy on :4561 (PLATFORM_EDGE unset, so none).
`signInAddressOf` was called directly with `none` and `cloudfront` from a scratch script (tsx, `studio/api/tsconfig.json`).
The row's check `tests/check_pf8cf_edge_address.ts 4561` gives 25 passed, 0 failed. Nothing was edited except this file.

## Findings

**M1 (Major): over IPv6, one person can leave the per-address sign-in limit behind.**
- What I did: with `cloudfront`, I passed `X-Forwarded-For: 2001:db8::1, 130.176.1.1`, then `2001:db8::2, …`, and so on.
- Expected: the address the limit counts stands for one person.
- Actual: each value comes back exactly as sent (`"2001:db8::1"`, `"2001:db8::2"` …), so each one opens a new counter in `Tries` (`sign-in.ts:156`, 25 per 15 min).
- Why it matters: part 1 turns IPv6 on at the distribution (`deploy/cdk/lib/edge.ts:115`, `enableIpv6: true`, on main). The domain-mode load balancer has no `ipAddressType`, so it is IPv4 only. IPv6 sign-ins reach the app only through this row.
- Effect: a home or VPS customer usually gets a whole /64 (Unconfirmed: the usual size given out), which is 2^64 addresses that rotate for free. Two limits lose their force:
  - the per-address limit, which is meant to stop one stranger trying passwords on many emails;
  - the per-email backstop (25 from every address). `sign-in.ts:15-16` says it holds because "a stranger must use many addresses" to lock a person out; over IPv6 that costs nothing.
- Side effect: rotating 50,000 addresses pushes everyone else's counters out of the map (`sign-in.ts:113`, `cap = 50_000`, oldest deleted first). That clears the limits of real attackers who are being counted.
- Where: `api/src/platform/identity/session/routes.ts:22-23`. The address is used exactly as sent, with no grouping by IPv6 prefix.

**m1 (Minor): a value that passes but means something else. `PLATFORM_EDGE=cloudfront` without CloudFront lets the person choose their own address.**
- What I did: called with `cloudfront` and `X-Forwarded-For: 6.6.6.6, 198.51.100.50`. This is a load balancer facing the internet: the person sends `6.6.6.6` and the load balancer adds their real address.
- Actual: the answer is `"6.6.6.6"`. Sending a new value on each try gets past every per-address limit, and the audit address is whatever the person wants.
- Why it can happen:
  - The loader accepts `PLATFORM_EDGE=cloudfront` together with any `PLATFORM_ADDRESS_SUFFIX`. For example, `loadPlatformConfig({PLATFORM_ENVIRONMENT:"local", PLATFORM_EDGE:"cloudfront", PLATFORM_ADDRESS_SUFFIX:"expatready.com"})` is accepted, with no rule across the two settings (`settings.ts:74`, `:210`).
  - On the deploy side, `PLATFORM_EDGE` is checked only inside `edgeFindings` (`deploy/cdk/lib/service-checks.ts:668`). A domain-mode or F3 template that carries `PLATFORM_EDGE=cloudfront` breaks no guard.
- Today only edge mode writes the setting (`service.ts:298`), so this needs a configuration mistake to happen. It is not a working attack now.

**m2 (Minor): `/index.html` is the page without `no-cache`.**
- What I did: `curl -sI :4561/index.html`, and also `--path-as-is /assets/../index.html` and `/assets/%2e%2e/index.html`.
- Expected: the done-when says "`index.html` answers `no-cache`".
- Actual: all three return 200 `text/html` with `Cache-Control: public, max-age=0`, the static server's default. Only the catch-all route sets `no-cache` (`main.ts:266`).
- The edge does not cache it (the default behaviour is `CachingDisabled`), and a browser revalidates `max-age=0`. The impact is small, but the header differs from the rule.

**m3 (Minor): the check's no-referrer line does not test for no-referrer.**
- `tests/check_pf8cf_edge_address.ts:57` is named "/sign/<token> keeps its no-referrer page and is no-cache". It asserts only `status === 200 && cache === "no-cache"`.
- If someone removed the `Referrer-Policy` header from `main.ts:266`, this line would still pass.

## What held

- **(a) The client address, `cloudfront`.** I modelled what CloudFront and the load balancer actually send: the person's own value, then `, viewer`, then `, edge`. Every forged case gave `203.0.113.9`:
  - extra hops in front;
  - empty entries and runs of commas, such as `, ,,V,, E,`;
  - spaces and tabs;
  - a comma inside quotes (`"6.6.6.6, 7.7.7.7", V, E`);
  - a trailing comma after the forged hop;
  - the header given twice (as an array);
  - a 20,000-character forged hop;
  - Arabic-Indic digits.
- The person never controls the last two hops, so they cannot choose their recorded address (IPv6 rotation is M1).
- A single hop, an empty value or only commas falls back to the socket address and never uses the forged value. Long values are cut to 64 characters.
- **`none` mode is unchanged:** the last hop is kept, as before this row.
- **IPv6 with a port** (`[2001:db8::1]:443`) cannot arrive: part 1 writes `xff_client_port.enabled=false` and sets append mode (`service.ts:279,287`).
- **(b) The cache.**
  - A real asset answers `public, max-age=31536000, immutable`. So do HEAD, `?v=2`, `Range` (206) and `If-None-Match` (304).
  - `/assets/missing.js`, with `?x=1`, `//` inside, `%00`, `;y` or `/assets/../missing` answers 404 `no-store` with plain text. So do `/assets/`, and HEAD of a missing asset (404, 9 bytes).
  - No `/api` answer gets `immutable`: `/api/health/live` is `no-store`. `/api/assets/x` is a problem+json 404 without the header. `setHeaders` touches only files under `web/dist/assets`, and that folder holds only hashed files.
  - Path tricks that return the page: `/ASSETS/x`, `/assets%2fx`, `/%61ssets/missing.js`, `//assets/missing.js` and `/assets\missing.js`. All of them get 200 `index.html` with `no-cache`, never `immutable`.
  - Why none of those is cached: CloudFront patterns are case-sensitive and do not merge `//`, so most of these go to the `CachingDisabled` default behaviour. `%61ssets` may be normalised into the `/assets/*` behaviour (Unconfirmed: CloudFront's RFC 3986 normalisation). Even then, `no-cache` with a minimum TTL of 0 is not stored (Unconfirmed: AWS docs not read from this lane).
  - `/assets` and `/assets/..` redirect with 301 and carry no cache header.
  - `/sign/abc`, `/SIGN/abc`, `//sign/abc`, `/%73ign/abc`, `/link` and `/link?x=1` all answer `Referrer-Policy: no-referrer` plus `no-cache`, on GET and HEAD.
  - `/link/` and `/LINK` do not send no-referrer. That comes from the unchanged condition on `main.ts:266` and was there before this row, and that page's token is in the fragment. Noted, not a finding.
- **(c) The loader.**
  - `CLOUDFRONT`, `cloudfront` followed by a zero-width space, `cloudfront,none`, `0` and `false` are each refused in words, naming `PLATFORM_EDGE`.
  - Trimmed values (`" cloudfront\n"`, `"\tnone"`) and an empty value (read as none) follow the loader's rule for every setting.
  - The only "passes but means something else" case is m1.

Breaker: 1 Major

## Round 2 (diff 3299501..590f11f; :4561 on this head, check 30 passed, 0 failed)

What I attacked: `limitKeyOf` (`sign-in.ts:138-144`), called with 33 address strings, plus the m2 and m3 fixes on :4561.

**M1 (IPv6 rotation): fixed.**
- These all give `2001:db8:0:0::/64`: `2001:db8::1`, `2001:DB8::2`, `2001:db8:0:0:1::`, `2001:db8::`, `" 2001:db8::3 "` and `2001:0db8:0000:0000::1`.
- `2001:db8::1:2:3:4:5` gives `2001:db8:0:1::/64` (correct).
- Zone ids are stripped: `fe80::1%eth0` and `fe80::2%25en0` both give `fe80:0:0:0::/64`.
- Embedded IPv4 tails: `2001:db8::1.2.3.4` and `1:2:3::4.5.6.7` give the right /64. The zero fill is one group too long when the tail is IPv4, but only the first four groups are kept, so the key is unaffected.
- Callers: `password` (both the per-address and the per-email-and-address counters) and `code` both use the key. No other sign-in counter reads the raw address.
- The real address is still what gets recorded. After the reassignment, the variable feeds only the counters; no line writes it.

**r2-m1 (Minor): a /64 is not the most one person can hold.**
- `2002:0102:0304:1::1` gives `2002:102:304:1::/64`. One IPv4 holder owns the whole 6to4 block `2002:<v4>::/48`, which is 65,536 keys. Free tunnel brokers also hand out /48s (Unconfirmed).
- Effect: each key still gets 25 tries per 15 minutes, and the 50,000-key cap can still be flushed. The comment marks allocation sizes Unconfirmed, so this is a known residual, not a way around the fix.

**r2-m2 (Minor): some forms are split or merged wrongly. None can be reached behind CloudFront.**
- Split: `::ffff:1.2.3.4`, `::FFFF:1.2.3.4` and `1.2.3.4` are three different keys.
- Merged: `0:0:0:0:0:ffff:1.2.3.4`, `::ffff:0102:0304`, `::ffff:0:1.2.3.4`, `::1.2.3.4`, `::5.6.7.8`, `::1` and `::` all share `0:0:0:0::/64`.
- Malformed strings come back unchanged (`2001:db8::g`, `2001:00db8::1`, `[2001:db8::1]`, `2001:db8::1/64`).
- Why none is reachable: behind CloudFront the counted hop is written by CloudFront in one form for each viewer, not by the person (Unconfirmed: that form was not checked on AWS). In `none` mode the socket always reports one form for a given client.

**Out of scope, noted only:** the signing door counts by its own `ipOf` (`front-office/signing/door.controller.ts:91`). The spec says the other `req.ip` readers are not this row's.

**m2: fixed.** These all answer `no-cache` on :4561: `/index.html`, `/assets/../index.html`, `/assets/%2e%2e/index.html`, `/INDEX.HTML` and `/index.html?x`.

**m3: fixed.** The check now reads `Referrer-Policy` (`check_pf8cf_edge_address.ts:64-65`).

**m1 (cross-setting check):** left for a deploy-side row, as stated. It is still Minor.

Breaker: no Major
