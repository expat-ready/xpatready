0 Important, 2 Nit (new), 1 Nit carried (N2, for the tech lead)

# PRICING-APPLY review, round 2 (PR #7610)

Fresh reviewer (did not build this, did not write round 1). Code reviewed: only `git diff 35326773..b5ecf0c8` (commits d17dae0e and b5ecf0c8), and whether each round-1 finding is closed.

## Round-1 findings

| R1 | Status | Evidence |
|---|---|---|
| I1 SE-2 seat check | **Closed** | `studio/tests/check_se2_front_office_person.ts:86-87` reads `seats_limit` of `team` from `platform_plan` and states "uses 4 of its 4 seats" (the firm is full, as asked). On my copy: `PASS SE-2 S2 pass: sample-firm uses 4 of its 4 seats (the Team plan, as stored), by the app's own count`, **SE-2: 27 passed, 0 failed**; again through `run-suites.sh --only`: PASS 27/0. Grep for Team-seat arithmetic (`5 seats`, `limit === 5`, `seats_limit = 5`): the remaining hits are the seat-lending suites (`tests/lib/sample-seat.ts:18`, `check_pf17_console.ts:88`, `check_pf16_plan_change_browser.ts:53`, and the suites that call `freeSampleSeat`), which lend the fifth seat on their own database, or unrelated limits (cases, storage, batch sizes). |
| I2 25-seat edge unlabelled | **Closed** | `web/src/modules/platform/signup/pricing-page.tsx:74-75` shows one line under the cards, `LIMITS_SAMPLE` (`pricing-included.ts:45`): "Case and storage limits, and the user limit of the top band, are Sample.", hidden while recording (P-1019), outside every card, no price named. Check line PA4 (review I2) asserts exact text, not inside `[data-plan]`, no "price": PASS. This also covers round 1's P1 (case and storage limits). |
| N1 PF-3 leave-out too wide | **Closed** | `studio/tests/check_pf3_platform_schema.ts:84-93`: a "Changed the `t` table" line is dropped only when every sub-line under it is `[+] Added column` of a column a later migration adds (`laterCols`, `table.column`). Any other drift on `platform_plan` keeps the line and fails the check. The regex catches one `ADD COLUMN` per `ALTER TABLE` statement; a multi-column ALTER would leave its later columns uncaught, which fails loud (stricter), not silent. PF-3: **75 passed, 0 failed** (run-suites). |
| N2 no audit / notice for the seat lowering | Open, left to the tech lead | PR body "Questions", second bullet. With no paying firm (P-1006) this stays a Nit; not a blocker. |
| P1 case/storage limits unlabelled | Closed by the I2 line | as above |

## New findings (in the round-2 diff)

**N3 Nit: SE-2's header still says 5 seats.** `studio/tests/check_se2_front_office_person.ts:7`: "S2 seats: `sample-firm` uses 4 of its 5 seats". The check at :87 now reads the seats from the table. Bug class: stale comment. Fix: "uses 4 of its Team plan's seats (read from platform_plan)".

**N4 Nit: the PR body's "Suites changed" list has a sentence moved into the wrong bullet.** `product/qa/reviews/claude-screens-pricing-apply.pr-body.md:47-48`: the PF-3 bullet ends with ";" and the SE-2 bullet carries PF-3's "the "no Sample plans" case hides the plans by code…" sentence. Bug class: record wording. Fix: move that sentence back to the PF-3 bullet.

Note (not a finding): the Sample line is fixed text, not read from data. When the founder sets the top band's edge, the words must change with it; worth a line in the follow-up row.

## What I ran (isolated copy `rv2` :4597, `--ttl 60`, AI_LIVE=off, PLATFORM_IDENTITY=local, US$0, no Stripe or paid call; stopped after)
* `npx tsx tests/check_pricing_apply.ts rv2 4597` on b5ecf0c8: **25/25 passed, exit 0** (PA4 review I2 line included).
* `npx tsx --tsconfig api/tsconfig.json tests/check_se2_front_office_person.ts 4597 xr_studio_rv2`: **27 passed, 0 failed**.
* `bash product/tools/run-suites.sh --only "check_se2_front_office_person.ts check_pf3_platform_schema.ts"`: PF-3 PASS 75/0, SE-2 PASS 27/0 (commit b5ecf0c8).
* CI on b5ecf0c8: the PR is a draft, so `ci`, `pr-suites` and `gates` were skipped. Round 1's condition stands: CI's full `pr-suites` must be green on the head before Ready.

## Questions (for the Lead)
Questions 2 (N2), 4 (top-band edge) and 5 (seat lending vs seeding the Sample firm on a bigger band) remain the Lead's; nothing in round 2 blocks on them.

Verdict: Approve
