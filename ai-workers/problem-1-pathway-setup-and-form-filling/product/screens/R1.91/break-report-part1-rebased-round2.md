# R1.91 part 1, rebased: round 2 break report on the diff only (d096b0d9c..6205b1772)

Breaker, money path. Scope: `git diff d096b0d9 6205b1772`. The code is in ac97eed53; the other two commits only add review reports.
- Code under test:
  - `portalProblems` (`stripe-setup.ts:70-95`) now walks PORTAL_FEATURES, which is defined at `ports/billing.ts:130-133`.
  - The test file has 9 new cases (`check_pf16_stripe_setup.ts:193-213`).
  - The relay's command line now catches a refusal (`stripe-relay.ts:160-162`).
- Method: a detached worktree of 6205b1772 in the scratchpad, since removed, plus the probe `scratchpad/p3.mts`. No network, port 4400 not used, `git status` clean apart from this report.
- Runs on 6205b1772:
  - `check_pf16_stripe_setup.ts`: 69 passed, 0 failed.
  - `tsc --noEmit -p api/tsconfig.json`: no errors in the three files.

## Attempts

| # | What I fed `portalProblems` | Expected | Actual |
|---|---|---|---|
| 1 | Stripe's full real shape (customer_update.allowed_updates `[]`; payment_method_configuration; cancellation_reason and proration_behavior under cancel; products, default_allowed_updates, proration_behavior, schedule_at_period_end and trial_update_behavior under subscription_update; business_profile; login_page) | no problem | `[]`. Only the keys PORTAL_FEATURES lists are compared, so extra keys never give a false conflict. **Held.** |
| 2 | customer_update `enabled:false` with `allowed_updates:["address","tax_id"]` | no problem (Stripe ignores allowed_updates while the feature is off) | `[]` **Held.** |
| 3 | subscription_update `enabled:false` with `products` set; cancel `proration_behavior:"create_prorations"` | no problem (switching is off; at period end nothing is prorated) | `[]` **Held.** |
| 4 | one feature `null` | a conflict | "plan switching is not set, it must be off (…)" **Held** (fails closed). |
| 5 | `enabled: null` / `enabled: "false"` (a string) | a conflict, never a pass | "plan switching is null, …" / "… is \"false\", …": strict `===`, so not truthy. **Held.** |
| 6 | `mode` missing, or `mode: null` | a conflict | "cancel mode is null, not \"at_period_end\" …" **Held.** Wording: see m2. |
| 7 | `active` missing | deactivated | "the configuration is deactivated" **Held.** |
| 8 | five settings wrong at once | five lines, in PORTAL_FEATURES order, each naming the setting and why | 5 lines, as expected. **Held.** |
| 9 | `features: null` as a whole | a conflict | throws a TypeError (`stripe-setup.ts:87`). See m1. |
| 10 | a feature added to PORTAL_FEATURES without words | caught | `PORTAL_WORDS` is a `Record<keyof typeof PORTAL_FEATURES, …>`, so tsc refuses it. **Held.** |
| 11 | the relay's command line with a live key, no key, a malformed key, or a signing key that is not `whsec_` | one line, exit 2 | "relay: refused — a live key is refused: test-mode keys only" (and the other three), each with exit 2, no stack trace. **Held.** |
| 12 | the old drift case at `check:191` | still passes on the new words | It passes: "plan switching is on" and "at period end" both appear. **Held.** |

## Findings (all Minor)

**m1 Minor: `features: null` throws instead of naming a conflict.** (`stripe-setup.ts:87`)
- `f[feature]?.[k]` guards a missing feature, but not a missing `features` object.
- Stripe's API always returns `features`, so this is unreachable in practice.
- If it ever happened, the CLI's catch prints "stripe set-up: failed — Cannot read properties of null …" and writes nothing. That fails closed, but the words name no cause.

**m2 Minor (wording): a missing `enabled` reads "not set", while a missing `mode` reads "null".**
- `:91` handles `enabled`; `:92` handles other keys with `got ?? null`.
- So "cancel mode is null" means the setting is absent, and "plan switching is null" means Stripe sent a null. Two words cover three states.
- Also, `('at period end')` repeats the "why" text right after it.

**m3 Minor (tests): `/at period end/` matches any cancel line.** (`check:207`, `:191`)
- The "why" text for cancel ("cancel takes effect at period end, never at once") contains the phrase.
- So the "cancel at once" case and the old drift case would also pass on "cancel is off …".
- The `p.length === 1` assertion plus the separate "cancel off" case keep each rule covered. A tighter pattern (`/cancel mode is "immediately"/`) would pin which rule fired.

Nothing in this diff can write a wrong price id, pass a drifted portal, or reach Stripe with a live key.

Verdict: Approve 6205b1772b88c1cdde1e6208983900600ad41d8a
Blocker/Major findings: none.
