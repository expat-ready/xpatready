2 Important, 2 Nit, 1 Pre-existing

# PRICING-APPLY review, round 1 (PR #7610)

Fresh reviewer (did not build this). Code reviewed: `git diff origin/main...12ea5f46e46b5300027afa430a21f89c921f05ad` (base 0cbb16e6).
Risky PR (money, migration): REVIEW.md §5 applies. Each Important must be fixed, or resolved with a one-line reason, before Approve.

## Findings

**I1 Important: a suite this change breaks, and the Sample firm is now full.** `studio/tests/check_se2_front_office_person.ts:85`.
Bug class: suite broken by the change, not run. SE-2 S2 fails on the head:
`FAIL SE-2 S2 pass: sample-firm uses 4 of its 5 seats (the Team (Sample) plan), by the app's own count — {"used":4,"limit":4}` (26 passed, 1 failed).
The PR body's suite list (the "plan-, seat-, sign-up- and billing-sensitive suites") leaves it out, so "every suite red from this change is fixed" is not proved.
It also shows what the seven seat-lending suites (`tests/lib/sample-seat.ts:18` and the rest) do not: on a fresh database (CI, isolated copies, a staging reset) the Sample firm has 4 people on a 4-seat plan, so its Owner cannot invite anyone.
The lending is honest for those suites, since they test invite mechanics and not the Sample firm's room. But no test now states the product fact.
Fix: take the Lead's answer to the PR's fifth Question first. Then either seed the Sample firm on the Up to 10 users band, or change SE-2 S2 to read the band's seats from the plan table (4 of 4) and state that the firm is full.
Then grep the suites for Team-seat arithmetic (`5 seats`, `limit === 5`, `of 5`) and run what it finds; CI's full `pr-suites` must be green on the head before Ready.

**I2 Important: an undecided seat cap is shown as fact on /pricing.**
`studio/prisma/migrations/20261217130100_platform__pricing_apply_bands/migration.sql:32`, shown by `web/src/modules/platform/signup/pricing-page.tsx` through `included()`.
Bug class: unlabelled guessed value (AGENTS.md rule 4).
P-1044 says "above 10 users" and sets no upper edge. The migration stores 25 and calls it Sample in a SQL comment only. The card reads "Above 10 users … Up to 25 seats" with no Sample word, and the ribbon no longer names prices (`sample-ribbon-words.ts:8`).
So a visitor with 30 users reads a cap that the founder never set, under a name that says there is none.
Fix: label that seat line Sample on the card while the edge is not decided (as the yearly prices are, hidden while recording), or resolve it with the Lead's one-line answer to the PR's fourth Question (for example, the founder sets the edge).

**N1 Nit: PF-3's demo-copy diff is widened to whole tables.** `studio/tests/check_pf3_platform_schema.ts:85`. Bug class: weakened check.
Any table that a later migration adds a column to (today `platform_plan`) is now left out of the demo-copy diff entirely, so later drift on that table would pass unseen.
Fix: leave out only the added columns (`included_applications`, `overage_price_cents`), not the table.

**N2 Nit: the migration's seat lowering writes no audit line and sends no notice.** `…_pricing_apply_bands/migration.sql:41-44`.
Bug class: audit gap on a limit change. PF-15's service writes one audit line per live firm and sends the "Live-plan removal notice". The migration does neither.
I checked the trigger path with a live firm, as the migration owner, in a rolled-back transaction on my copy. The firm keeps its old value until `effective_at` (renewal plus 30 days or more), as the PR says.
On staging, `sample-firm` gets a pending lowering with no record of it. With no paying firm (P-1006) this is safe to leave if the Lead says so (PR Question 2).
Optional fix: after the deploy, run `PlanLimitChanges.sendNotices(<change id>)` for the two change rows, or write the audit lines in a follow-up row.

**P1 Pre-existing: the case and storage limits on every card are Sample and carry no label.**
For example, "Up to 150 active individual cases": the migration comment calls them Sample, and so did main.
Bug class: unlabelled Sample value. Log for a later row; not this PR's to fix.

## Verified (no finding)
* Part 1 (`20261217130000`): additive only, two nullable INTEGER columns with no default. The schema has the matching `Int?` fields.
* Part 2: data only (UPDATE and INSERT). Plan codes are kept. The `large` insert and its limit rows are idempotent (`NOT EXISTS`, `ON CONFLICT`).
  The change rows are guarded by `seats_limit <> v.seats`; `approved_by` `system:` passes the CHECK. The trigger (`platform_limit_change_apply`) writes the seats.
  Rollback notes are in both folders. On my copy: team 5→4 and firm 20→10 lowered, the `internal` plan is untouched, and `large` has the firm's three limits.
* Clearing the Stripe price ids is safe in direction: `startTrial` returns no Checkout without an id (`signup.ts:420-421`), and plan change refuses with `PLAN_NOT_PURCHASABLE` (`plan-change/service.ts:65-66`), so no old Sample price is sold.
  Re-running `stripe-setup.ts` with `-v1` keys will report conflicts until the key version changes (PR Question 3); a follow-up row is needed before staging billing is shown.
* API (`signup.ts`): `includedApplications` and `overage` are read from the table, null stays null, nothing charges them. The web zod schema defaults the new fields to null.
* The other test edits follow the bands and hide no fault I could find: they read names and cents from the table instead of typing them, PF-15 and PF-12b count only change rows other than the migration's, and PF-3's plan "delete" became a rename because of `ON DELETE RESTRICT`.
  The exceptions are SE-2 (I1) and PF-3's diff filter (N1).

## What I ran (isolated copy `rev_pricing` :4612, AI_LIVE=off, PLATFORM_IDENTITY=local, US$0, no Stripe call; stopped after)
* `tsx tests/check_pricing_apply.ts rev_pricing 4612`: **24/24 passed, exit 0**.
* `tsx tests/check_pl3_pricing_browser.ts rev_pricing 4612`: **13/13 passed**.
* `tsx --tsconfig api/tsconfig.json tests/check_se2_front_office_person.ts 4612 xr_studio_rev_pricing`: **26 passed, 1 failed** (I1).
* `check_pl12_bring_clients.ts 4612 xr_studio_rev_pricing`: not judged here. It stopped at setup with `STOP  the configured Sample did not load 409` on a copy that other suites had already used. The builder's 24/24 stands unverified by me.
* SQL on the copy: the plan rows, the change rows (`team 5->4`, `firm 20->10`, approved_by `system:migration-pricing-apply`), the limits of `large`, and the probe in a rolled-back transaction (I2 and N2 evidence).
* CI on 12ea5f46: draft, so the suites were skipped; `reviewer-gate` waits for this line.

## Journey score (journey-test, reviewer role): 8.5 / 10, pass
I walked /pricing at 1440 and 375 px, on Monthly and then Yearly, then chose "Start free trial" on Above 10 users. Sign-up opened carrying "Above 10 users, yearly".
Task completed 1 · next step obvious 1 · plain words 1 · feedback and state 1 (the Yearly "(Sample)" tags appear and leave) · correct data ½ (I2) · error recovery ½ (the prices-unavailable branch was not walked) · accessibility and screen sizes 1 (axe clean at 1440 and 375, no sideways scroll) · speed 1 · visual quality 1 · trust and sources ½ (I2).
Not tested: a real screen reader, or an intended user's unaided walk (D17/D20 stay with the founder).

## Questions (for the Lead, from the builder's list)
I agree with the builder's recommendations on Questions 1 (two nullable columns in their own additive folder) and 3 (a `-v2` Stripe key row after merge). Questions 4 and 5 are the decisions that resolve I2 and I1.

Verdict: Changes
