Title: screens: PRICING-APPLY — migration: /pricing shows the founder's four bands, allowance and per-application price from the plan table (P-1044)

**Migration** (money path, P-823; the Lead reads the diff before Ready, P-423): two folders. `20261217130000_platform__pricing_apply_columns` is additive (two nullable columns on `platform_plan`, no default). `20261217130100_shared__pricing_apply_bands` is data only (UPDATE, INSERT; no table, column, type, constraint, policy or function change). No shared contract changed. US$0, live AI off, no Stripe call, never :4400.

## Explainer
What changed: /pricing now shows the founder's prices (P-1044, Option B, 17 Dec 08:1x IST) as four plans per firm: Solo CAD 149, Up to 4 users CAD 279, Up to 10 users CAD 449, Above 10 users CAD 599 a month. Each card names its band and says how many prepared applications are included each month and what one more costs: "Up to 40 prepared applications a month, then CAD 29 each". The monthly prices no longer say Sample. The yearly prices are not decided, so they still say "(Sample)" on each card, and the lead line says so.
Why: row PRICING-APPLY (BACKLOG.md), the founder's answer P-1044; AIW-D142 (per-firm user bands), AIW-D111/D115/D199 (an allowance and a price per extra application in every plan).
What could break: the Team and Firm plans' seats drop to 4 and 10 (the bands). That goes through PF-15's change rows (`platform_limit_change`), so a firm already live on them keeps 5 or 20 until its first renewal at least 30 days later (SA-3-43). On a fresh database (CI, isolated copies) there is no live firm, so the Sample firm's Team plan has 4 seats at once. Its seed has exactly 4 people, so a suite that invites into it may have one seat fewer than before (see Checks and Questions).
Paid checkout on staging is off until STRIPE-PRICES-V2: the migration clears the old Stripe price ids, and the new -v2 prices come with that row after this merge.

## What and why
* `prisma/migrations/20261217130000_platform__pricing_apply_columns/migration.sql`: `platform_plan.included_applications INTEGER` and `overage_price_cents INTEGER`, nullable, no default (null = not set: no line on /pricing). Separate from the figures so this folder stays on the additive allowlist and the next one is data only, as the row asks. Schema: `prisma/schema/platform.prisma`, model PlatformPlan, the two fields.
* `prisma/migrations/20261217130100_shared__pricing_apply_bands/migration.sql`, data only:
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
* `tests/check_pricing_apply.ts` (new): the row's check. `tests/check_pl3_pricing_browser.ts`: its "from the plan table" expectation now includes the allowance facts (it builds the expected words from the same `included()`). Other suites: "Suites changed" below.
* Cards: `api/src/platform/MODULE.rows/PRICING-APPLY.md`, `web/src/MODULE.rows/PRICING-APPLY.md`.

## Done when
Row: "tests/check_pricing_apply.ts passes (4 plan cards, a seat band and an allowance line on each, P-1044's figures on the cards, no Sample label on monthly prices, axe clean) and the PL-3 and PL-12 checks still pass; stop after 3 tries a step."
* `zsh studio/tools/isolated.sh screens_pricing 4598 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pricing_apply.ts screens_pricing 4598` on d17dae0e: **25 passed, 0 failed, exit 0** (PA1 four cards in band order; PA2 band, seat and allowance line on each; PA3 $149 / $279 / $449 / $599 per month, CAD, and the same cents in the table and the API; PA4 no Sample on monthly, "(Sample)" on every yearly price, and one note outside the cards that the case, storage and top-band user limits are Sample (review I2); PA5 an allowance changed in the table shows after a reload; PA6 seats by change rows `firm:20->10,team:5->4`; PA7 axe no serious or critical and no sideways scroll at 1440 and 375, Monthly and Yearly).
* The same check with the studio as on main 0cbb16e6 (git stash, fresh copy): **7 passed, 17 failed, exit 1** (three cards Solo/Team/Firm at $49/$99/$199, no allowance column or line, "Plan names and prices are Sample.", no change rows).
* `check_pl3_pricing_browser.ts`: **13/13, exit 0**. `check_pl12_bring_clients.ts`: **24/24, exit 0**. Same copy, d17dae0e.
* Stop after 3 tries a step: 1 try for the build; the check was reworded once so main fails on its lines rather than on the missing column; the other suites took 2 rounds (13 red, then 3, then 0).

Mutation: the allowance line removed from `included()` (pricing-included.ts) -> tests/check_pricing_apply.ts fails: 18 passed, 6 failed, exit 1 (PA2 on all four cards, PA2 "exactly the plan table", PA5), on its own copy from a scratch worktree (screens_pricing_mut :4599).

## Checks
* CI's `pr-suites` runs the full set (a migration is a risky class: `full-suites-when.py` says full=true). In the lane, the plan-, seat-, sign-up- and billing-sensitive suites ran (`run-suites.sh --only`, then re-runs after each fix). First run, 24 suites: 13 red, every one from this change (Team 5 → 4 seats; old names, cents and three plans typed into the checks; PF-15's change rows), plus IR-2a's demo-story timeout. Fixed in edcdd294 (see "Suites changed" below). Final results on this head:
  * `check_pricing_apply.ts` 25/25, `check_pl3_pricing_browser.ts` 13/13, `check_pl12_bring_clients.ts` 24/24 (d17dae0e, one copy); `check_se2_front_office_person.ts` 27/0 and `check_pf3_platform_schema.ts` 75/0 after the review fixes.
  * `check_pf3_platform_schema.ts` 75/0; `check_pf4_identity.ts` 121/121 (by its own usage line, copy `pf4` :4541); `check_pf4b_session_reads.ts` 57/0; `check_pf4bs_callback.ts` 35/0; `check_pf4c_batch_invite.ts` 24/0; `check_pf5_exit_clock.ts` 34/0; `check_pf5_signup_billing.ts` 107/0; `check_pf5cog_signup.ts` 25/0; `check_pf5s1_signup_browser.ts` 54/54; `check_pf5s2_billing_browser.ts` 55/55; `check_pf6_staff_browser.ts` 93/93; `check_pf12b_bypass_audit.ts` 70/0; `check_pf15_cases.ts` 53/0; `check_pf15_limits.ts` 69/0; `check_pf16_billing_emails.ts` 47/0; `check_pf16_billing_rules.ts` 58/0; `check_pf16_plan_change_browser.ts` 34/34; `check_pf16_stripe_setup.ts` 69/0; `check_pf17_console.ts` 50/0; `check_pf19r_senders.ts` 27/0; `check_pf118_snapshot.ts` 45/0; `check_billing_no_customer.ts` 27/0; `check_signup_soon.ts` 17/17; `check_r190_invited_signup.ts` 18/18; journey `j_89.ts` 17/17 (copy `j89` :4489).
  * Not green here: `check_ir2a_sample_ribbon_browser.ts` 39/40 twice, its setup line "Demo › Load the finished story" (`{"status":202,"state":"running"}` after its 420 s wait: the story was still loading in this container, not failed). Its 39 page lines pass, including the ribbon's new words. Not checked on main here; CI's run on GitHub's machines is the judge.
* `npm run typecheck`: PASS, no new type errors (api 15 known, web 0). `eslint` on the changed files: exit 0. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.

## Suites changed (each to the bands, never to hide a fault)
* `tests/lib/sample-seat.ts` (`freeSampleSeat`, used by PF-4, PF-4b, PF-4bs, PF-5 exit clock, PF-19r, j_6), `check_pf17_console.ts`, `check_pf16_plan_change_browser.ts`: on the suite's own database the Team plan is lent its old fifth seat (`update … set seats_limit = 5 where code = 'team' and seats_limit < 5`), as j_5 and j_6 already lend seats. Their seat arithmetic was written for 5 seats; the Sample firm seeds 4 people.
* `check_pf15_cases.ts`, `check_pf12b_bypass_audit.ts`: "nothing changed" counts change rows other than the migration's two (`approved_by <> 'system:migration-pricing-apply'`).
* `check_pf15_limits.ts`: the limits list includes `large` (as `firm`). `check_pf16_stripe_setup.ts`: four active plans; solo's cents put back as read, not as 4900. `check_pf5_signup_billing.ts`: cents read from the table; the plan count from the table. `check_pf5s1_signup_browser.ts`: Team's band name and allowance digits are its own facts; the carried plan is checked by its stored name. `check_pf16_plan_change_browser.ts`: Firm's and Team's names read from the table. `j_89.ts`: the allowance and overage digits count as stored values.
* `check_pf3_platform_schema.ts`: in the demo-copy diff, only the added lines for columns a later migration adds are left out (a table is skipped only when every changed line is such a column), as a later CREATE already was;
* `check_se2_front_office_person.ts`: the seat limit is read from the Team plan in the table (it was typed as 5). the "no Sample plans" case hides the plans by code instead of deleting them (PF-15's change rows keep a plan row, ON DELETE RESTRICT, and are never removed).
* `api/src/platform/seed-sample-firms.ts`: the seed's plan read selects the id only, so it runs on a database migrated part of the way (PF-3's check), as its subscription insert already does with named columns.

Duplicate check: searched BACKLOG*.md (PRICING-APPLY, PF-122 names this row as the price source; no other build row), open and closed PRs (titles: pricing, PRICING-APPLY: only the merged research #7517 and PL-3/PL-12), main's code (`included_applications`, `overage`, `check_pricing_apply`: none). none. PF-122 (Plan and billing shows the same prices) is a separate row; it reads the same plan table.

Task spec: `task-spec.py PRICING-APPLY` answers "no Release 1 row PRICING-APPLY"; built from the BACKLOG row and DECISIONS P-1044 word for word, and `design/pricing-research-2026-12-17.md` §5-§6 for where the figures live.

Docs read: none (no new library API; Prisma's `Int?` and `@map` as already used in this schema).

On the demo: none (staging only, P-1045; never :4400). On an isolated copy, open /pricing: four cards; switch to Yearly to see the Sample tags.

Cost: US$0. Context share: this lane's session only.

## Review round 1 (fresh reviewer, Changes 35326773)
* I1 (Important) SE-2 failed `{"used":4,"limit":4}`: fixed in d17dae0e, the check reads Team's seats from `platform_plan`; failing on 12ea5f46 (the reviewer's run), 27/0 now.
* I2 (Important) the 25-seat edge was not labelled Sample (AGENTS rule 4): fixed, /pricing shows one line under the cards, "Case and storage limits, and the user limit of the top band, are Sample." (hidden in recording mode, P-1019); check line PA4 (review I2) fails without it (24/25, exit 1, pricing-page.tsx from 35326773) and passes with it (25/25).
* N1 (Nit) PF-3's leave-out was wider than needed: fixed, only later-added columns are left out; 75/0.
* N2 (Nit) no audit or notice for the seat change: left to the tech lead (second question below).
* Pre-existing: case and storage limits unlabelled: covered by the same Sample line as I2.
* The reviewer's PL-12 setup stop ("the configured Sample did not load 409") did not reproduce here: 24/24 on d17dae0e.

## Lead read (P-423, P-823)
Money and migration path: this PR asks for the Lead's read of the two migration folders and the seat changes. Lead 9 or the next Lead posts `Lead read the diff: <head sha>`.

## Questions
* Question for the tech lead: the row says "a data-only migration", but the allowance and the per-application price have no column today (research §6 says the same: "the per-application price needs one more column"). I added two nullable columns in their own additive folder and kept the figures in a data-only folder. The alternative, the allowance as a new `platform_limit_metric` value, needs an enum change too and puts a price in a limits table. I recommend the columns as built.
* Question for the tech lead: seats follow the bands (Team 5 → 4, Firm 20 → 10) through PF-15's change rows, so live firms keep their seats until a renewal 30+ days on. The migration writes no audit line and sends no "Live-plan removal notice" (`sendNotices` is app code). With no paying firm (P-1006) I recommend leaving it; if staging has a firm on Team with 5 people, PF-15's own notice can be sent from the console.
* Question for the tech lead: the old Stripe price ids are cleared. New Stripe prices need a new lookup-key version (`stripe-setup.ts` `-v1` → `-v2`, "the tech lead's call", stripe-setup.ts:6-8). I recommend a small row: `-v2` keys and one set-up run on staging's test account, after this merges.
* Question for the tech lead: the above-10 band is stored as 25 seats (the Proposal edge, Sample), so its card says "Up to 25 seats". If the founder wants it open-ended, seats_limit cannot be null (PF-15: seats are never Unlimited); I recommend keeping 25 until the founder sets the edge.
* Question for the tech lead: the Team band's 4 seats meet the Sample firm's 4 seeded people exactly, so seven suites now lend the old fifth seat on their own copy. I recommend that over re-writing each suite's arithmetic; the alternative is seeding the Sample firm on the Up to 10 users band (a seed change outside this row).
* Note: no Sample word was added or kept on the monthly prices or plan names. The page-wide ribbon still shows in demo mode (IR-2a) and now names only the yearly prices.
