Title: screens: PRICING-APPLY — migration: /pricing shows the founder's four bands, allowance and per-application price from the plan table (P-1044)

**Migration** (money path, P-823; the Lead reads the diff before Ready, P-423): two folders. `20261217130000_platform__pricing_apply_columns` is additive (two nullable columns on `platform_plan`, no default). `20261217130100_platform__pricing_apply_bands` is data only (UPDATE, INSERT; no table, column, type, constraint, policy or function change). No shared contract changed. US$0, live AI off, no Stripe call, never :4400.

## Explainer
What changed: /pricing now shows the founder's prices (P-1044, Option B, 17 Dec 08:1x IST) as four plans per firm: Solo CAD 149, Up to 4 users CAD 279, Up to 10 users CAD 449, Above 10 users CAD 599 a month. Each card names its band and says how many prepared applications are included each month and what one more costs: "Up to 40 prepared applications a month, then CAD 29 each". The monthly prices no longer say Sample. The yearly prices are not decided, so they still say "(Sample)" on each card, and the lead line says so.
Why: row PRICING-APPLY (BACKLOG.md), the founder's answer P-1044; AIW-D142 (per-firm user bands), AIW-D111/D115/D199 (an allowance and a price per extra application in every plan).
What could break: the Team and Firm plans' seats drop to 4 and 10 (the bands). That goes through PF-15's change rows (`platform_limit_change`), so a firm already live on them keeps 5 or 20 until its first renewal at least 30 days later (SA-3-43). On a fresh database (CI, isolated copies) there is no live firm, so the Sample firm's Team plan has 4 seats at once. Its seed has exactly 4 people, so a suite that invites into it may have one seat fewer than before (see Checks and Questions).

## What and why
* `prisma/migrations/20261217130000_platform__pricing_apply_columns/migration.sql`: `platform_plan.included_applications INTEGER` and `overage_price_cents INTEGER`, nullable, no default (null = not set: no line on /pricing). Separate from the figures so this folder stays on the additive allowlist and the next one is data only, as the row asks. Schema: `prisma/schema/platform.prisma`, model PlatformPlan, the two fields.
* `prisma/migrations/20261217130100_platform__pricing_apply_bands/migration.sql`, data only:
  * solo / team / firm keep their codes (subscriptions, sign-up's `defaultPlan`, the Sample seed and the Stripe lookup keys use them) and take the band names Solo, Up to 4 users, Up to 10 users; one new plan `large`, Above 10 users, 25 seats (the "above 10" edge, a Proposal in AIW-D142: Sample), its case and storage limits copied from `firm` (as QA-871 did for `internal`).
  * monthly cents 14900 / 27900 / 44900 / 59900; allowance 8 / 20 / 40 / 80; overage 2900 on all four; currency CAD.
  * yearly cents 149000 / 279000 / 449000 / 599000: research §5's rule (10 × monthly), **Sample** (P-1044: yearly prices and discounts not decided).
  * seats team 5 → 4 and firm 20 → 10 by one `platform_limit_change` insert each (`approved_by` `system:migration-pricing-apply`), the only way a limit changes after a migration (PF-15 part 2, MODULE.md); written only where the value differs.
  * `stripe_monthly_price_id` / `stripe_yearly_price_id` cleared: the v1 Stripe prices were made for the Sample amounts and a Stripe price cannot change, so an old price is never offered for a band that now costs more. /pricing reads the table's cents until the set-up script makes new prices (see Questions).
  * The rollback is written at the top of each folder.
* `api/src/platform/firms/signup.ts` `plans()`: each plan adds `includedApplications` and `overage` (`{ amountCents, currency }`), from the plan table; shown only, nothing charges the overage.
* `web/src/modules/platform/signup/pricing-included.ts`: `allowance(plan)` and the "What's included" line "Up to N prepared applications a month, then CAD X each" (none when the allowance is not set; "No prepared applications included" at 0).
* `web/src/modules/platform/signup/pricing-page.tsx`: four cards (2 columns at md, 4 at xl); the lead line drops "Plan names and prices are Sample."; on Yearly each price carries "(Sample)" (`[data-price-sample]`) and the lead line adds "Yearly prices are Sample: not decided yet."; both hidden while recording (P-1019, as the page's other Sample words).
* `web/src/components/sample-ribbon-words.ts`: the ribbon now says "…cases and yearly prices here are made up…" (the monthly prices are the founder's).
* `web/src/modules/platform/signup/api.ts`: the zod schema reads the two new fields (default null).
* `tests/check_pricing_apply.ts` (new): the row's check. `tests/check_pl3_pricing_browser.ts`: its "from the plan table" expectation now includes the allowance facts (it builds the expected words from the same `included()`).
* Cards: `api/src/platform/MODULE.rows/PRICING-APPLY.md`, `web/src/MODULE.rows/PRICING-APPLY.md`.

## Done when
Row: "tests/check_pricing_apply.ts passes (4 plan cards, a seat band and an allowance line on each, P-1044's figures on the cards, no Sample label on monthly prices, axe clean) and the PL-3 and PL-12 checks still pass; stop after 3 tries a step."
* `zsh studio/tools/isolated.sh screens_pricing 4598 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pricing_apply.ts screens_pricing 4598` on the head: **24 passed, 0 failed, exit 0** (PA1 four cards in band order; PA2 band, seat and allowance line on each; PA3 $149 / $279 / $449 / $599 per month, CAD, and the same cents in the table and the API; PA4 no Sample on monthly, "(Sample)" on every yearly price; PA5 an allowance changed in the table shows after a reload; PA6 seats by change rows `firm:20->10,team:5->4`; PA7 axe no serious or critical and no sideways scroll at 1440 and 375, Monthly and Yearly).
* The same check with the studio as on main 0cbb16e6 (git stash, fresh copy): **7 passed, 17 failed, exit 1** (three cards Solo/Team/Firm at $49/$99/$199, no allowance column or line, "Plan names and prices are Sample.", no change rows).
* `check_pl3_pricing_browser.ts`: **13/13, exit 0**. `check_pl12_bring_clients.ts`: **24/24, exit 0**. Same copy, head.
* Stop after 3 tries a step: 1 try for the build; the check was reworded once so main fails on its lines rather than on the missing column.

Mutation: the allowance line removed from `included()` (pricing-included.ts) -> tests/check_pricing_apply.ts fails: 18 passed, 6 failed, exit 1 (PA2 on all four cards, PA2 "exactly the plan table", PA5), on its own copy from a scratch worktree (screens_pricing_mut :4599).

## Checks
* Plan-, seat- and billing-sensitive suites (`run-suites.sh --only`, 24 suites, on this head): running in the lane; results follow in this body. CI's `pr-suites` runs the full set (a migration is a risky class: `full-suites-when.py` says full=true).

Duplicate check: searched BACKLOG*.md (PRICING-APPLY, PF-122 names this row as the price source; no other build row), open and closed PRs (titles: pricing, PRICING-APPLY: only the merged research #7517 and PL-3/PL-12), main's code (`included_applications`, `overage`, `check_pricing_apply`: none). none. PF-122 (Plan and billing shows the same prices) is a separate row; it reads the same plan table.

Task spec: `task-spec.py PRICING-APPLY` answers "no Release 1 row PRICING-APPLY"; built from the BACKLOG row and DECISIONS P-1044 word for word, and `design/pricing-research-2026-12-17.md` §5-§6 for where the figures live.

Docs read: none (no new library API; Prisma's `Int?` and `@map` as already used in this schema).

On the demo: none (staging only, P-1045; never :4400). On an isolated copy, open /pricing: four cards; switch to Yearly to see the Sample tags.

Cost: US$0. Context share: this lane's session only.

## Lead read (P-423, P-823)
Money and migration path: this PR asks for the Lead's read of the two migration folders and the seat changes. Lead 9 or the next Lead posts `Lead read the diff: <head sha>`.

## Questions
* Question for the tech lead: the row says "a data-only migration", but the allowance and the per-application price have no column today (research §6 says the same: "the per-application price needs one more column"). I added two nullable columns in their own additive folder and kept the figures in a data-only folder. The alternative, the allowance as a new `platform_limit_metric` value, needs an enum change too and puts a price in a limits table. I recommend the columns as built.
* Question for the tech lead: seats follow the bands (Team 5 → 4, Firm 20 → 10) through PF-15's change rows, so live firms keep their seats until a renewal 30+ days on. The migration writes no audit line and sends no "Live-plan removal notice" (`sendNotices` is app code). With no paying firm (P-1006) I recommend leaving it; if staging has a firm on Team with 5 people, PF-15's own notice can be sent from the console.
* Question for the tech lead: the old Stripe price ids are cleared. New Stripe prices need a new lookup-key version (`stripe-setup.ts` `-v1` → `-v2`, "the tech lead's call", stripe-setup.ts:6-8). I recommend a small row: `-v2` keys and one set-up run on staging's test account, after this merges.
* Question for the tech lead: the above-10 band is stored as 25 seats (the Proposal edge, Sample), so its card says "Up to 25 seats". If the founder wants it open-ended, seats_limit cannot be null (PF-15: seats are never Unlimited); I recommend keeping 25 until he sets the edge.
* Note: no Sample word was added or kept on the monthly prices or plan names. The page-wide ribbon still shows in demo mode (IR-2a) and now names only the yearly prices.
