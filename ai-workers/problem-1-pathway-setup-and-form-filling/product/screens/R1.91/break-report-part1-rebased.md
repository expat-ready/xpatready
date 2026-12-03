# R1.91 part 1: break report on the rebased head (d096b0d9cc7b89ace07e57c8dfff8a1651737aa2)

Breaker, money path. Part 1 has no UI, so the code and the tests were attacked directly. No live Stripe calls, no network, port 4400 not used.
- Probes live in the scratchpad (`fake.mts`, `p1.mts`, `p2.mts`, `mut.py`, `mut2.py`). They reuse the PR's own recorded fake, copied from `check_pf16_stripe_setup.ts:29-96`. The mutation runs edit one rule at a time, re-run the check, and restore the file. `git status` is clean.
- `check_pf16_stripe_setup.ts`: 60 passed, 0 failed, 10 s. The live line is SKIPPED by name.
- `check_pf5_signup_billing.ts` (the portal hand-off's own suite): 107 passed, 0 failed.
- `tsc --noEmit -p api/tsconfig.json`: no errors in these files.

**What the rebase changed.** The four target files are byte-identical to round 2's 805a01724: `git diff 805a01724 d096b0d9` over `billing/`, the check and the relay shows only `webhook.ts`, where `FIRM_OF` is now exported (one word, unrelated). So round 2's findings n1-n7 still apply unchanged (see "Carried" below). Everything else here was checked fresh on this head.

## New findings (all Minor)

**N1 Minor: within 24 h, a re-run can write an archived price's id and call it "made".** (`stripe-setup.ts:111-117`)
- Repro (`p1.mts` P2): run once, so price P is made under `xr-plan-team-month-v1`. In the dashboard, archive P and remove its lookup key. Re-run with the same amount.
- What happens: the lookup finds nothing, so `prices.create` is sent again with the same idempotency key `xr-price-<key>-9900`. Stripe replays its first answer (`active: true`, the lookup key still set). The read-back at `:115` checks that replayed body, not Stripe's current price, so the check passes.
- Result: `prices = [{priceId: "price_rec0005", created: true}]` with no conflict, and `applyToPlans` writes P to platform_plan. Stripe now says P is `active: false`. Sign-up then shows that period with no price (`signup.ts:142` keeps only active prices), and checkout on it would be refused.
- Expected: a conflict, or a read-back by `prices.retrieve(made.id)` (the portal path already re-reads at `:120`).
- No wrong charge is possible, and it needs a dashboard edit inside 24 h.
- Side note: the PR's fake hands back the same object it stores, so a replay shows the price as it is now. Real Stripe replays the first answer. P2 had to replace the object to show this.

**N2 Minor (tests): six rules can be removed and the check stays green (60/60).** Mutation runs:
- `stripe-setup.ts:84-85`, batches of 10 lookup keys: changed to 50, it survives. The fake does not refuse more than 10 `lookup_keys`, and no case has more than 8 keys. Real Stripe allows at most 10. So 6 or more plans would break with this mutation, and no test would catch it.
- `:72`, `:75` and `:76` in `portalProblems`: removing the deactivated check, the card-update check or the invoice-history check each survives. Only plan switching and cancel mode are tested (`check:189-191`).
- `:114`, the amount inside the idempotency key: removing it survives (no case for an amount change inside 24 h).
- `:102`, `active: true` on the product list: removing it survives (round 2's n1 is still untested).
- `stripe-relay.ts:105`, stop()'s "one last pass": deleting it survives. `check:297` sees `evt_s1` delivered by the pass that was already in flight, not by a last pass.
- `stripe-relay.ts:80`, the failure-list cap: removing it survives.
- `keyProblem:38`: loosened to `/^(sk|rk)_test_/`, it survives. Nothing tests `sk_test_` with no body, or one with a bad character. The live-key line `:37` itself is killed.

All other rules were killed when removed: the archived, amount, currency, interval, count, usage, tax and plan checks; the dry-run guard; the read-back; reusing the existing product; the portal-problems write guard; `toLowerCase`; the `> 0` filter; the production refusal; unknown flags; and, in the relay, sort, the gave-up skip, `only`, 2xx, the shared pass, the start guard, the POST timer, and portal paging and its tag.

**N3 Minor: `waitFor` hides why the relay is failing.** (`stripe-relay.ts:119`)
- Repro (`p2.mts` W1): make `events.list` throw "Invalid API Key provided".
- `waitFor` swallows the failed pass (`.catch(() => 0)`) and, after 1200 ms, says only "relay: no invoice.paid event delivered within 1200 ms".
- A journey fails late, and the message never names the bad key or the outage. Same family as round 2's n6.

**N4 Minor: the live proof's SKIP line names a job that does not exist.** (`check_pf16_stripe_setup.ts:324`, `:329`)
- The line says "the GitHub Actions job runs it". No workflow under `.github/workflows/` mentions STRIPE.
- The check reads `STRIPE_TEST_SECRET_KEY`, while shape §3 names the Actions secret `PLATFORM_STRIPE_TEST_SECRET_KEY`. So today the live run never happens anywhere.
- No gap in behaviour. The words should match the wiring until part 4 adds the job.

## Carried from round 2: still present on this head (unchanged code, not re-counted)
- n1: an archived product made under 24 h ago gets the prices (`:102`, `:108`).
- n2: `portalProblems` skips `customer_update` (`:70-77`).
- n3: the dry run never reads the portal (`:93-95`).
- n4: a failed write leaves platform_plan partly written, while the CLI says "not written" (`:142`, `:177`).
- n5: stop() joins an old pass (`relay:105`).
- n6: an event is given up after about 10 s, and `waitFor` ignores `gaveUp`.
- n7: the live line sets the canonical prices from the test's own `PLANS`.

## What held
- **Price conflicts:** the archived, amount, currency, period, count, metered, one-time, tax-inclusive, tax-unspecified and other-plan conflict cases each write nothing to Stripe or platform_plan. A portal conflict also blocks the write (mutation-killed).
- **More than 10 plans and pagination:**
  - 13 plans gave lookups of 10 + 10 + 6 keys with page size 3; a re-run made 0, with the same ids and no conflict.
  - 100 plans (200 prices, products paged 5 at a time): the re-run made 0, with 100 products, in about 100 ms on the fake.
- **Amounts and currency:** a null, zero, negative or non-integer amount gives no price, and its column is cleared to null. Currency `cAd` is no conflict: the plan's currency is lowercased before it is compared with Stripe's.
- **Idempotency collisions:**
  - A product renamed inside 24 h after its product was archived: Stripe's "same parameters" 400 stops the run, and nothing is written.
  - Two runs at once with the same table: one product, 2 prices, 1 portal configuration, the same ids.
  - Two runs at once with different amounts: one wins; the other is refused with "already uses that lookup key" and writes nothing.
- **Live key, production and CLI flags:**
  - `sk_live_`/`rk_live_` exit 2 before any call or database read.
  - `PLATFORM_ENVIRONMENT=production` exits 2.
  - `--dryrun`, `-n` and `--dry-run=1` are refused.
  - The key's source is printed, never the key.
  - An unreachable database fails in one line with no stack trace.
- **Portal hand-off (`ensurePortalConfiguration`):** the only change in behaviour is that a tagged configuration past the first page is now found instead of being made again. The rest matches the old `StripeBilling.portal`: the same filter, tag, idempotency key and features, and the cache per process. The PF-5 portal lines pass (the features are sent with plan switching off).
- **Relay:**
  - Each event is signed per attempt (constructEvent accepts it), and another key is refused.
  - An event listed twice in one pass gets 1 POST.
  - Events go oldest first.
  - A POST that hangs is cut at its limit; `waitFor` and `stop` stay bounded even when the fetch ignores the abort.
  - stop() is for good: the state check plus the timer cleared at `:106`. That is two guards, so removing one alone is masked.
  - Starting it three times runs one loop.

Verdict: Approve d096b0d9cc7b89ace07e57c8dfff8a1651737aa2
Blocker/Major findings: none. N1-N4 and the carried n1-n7 are Minor.
