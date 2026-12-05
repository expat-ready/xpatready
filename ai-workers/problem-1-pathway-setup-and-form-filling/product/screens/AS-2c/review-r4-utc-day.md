# AS-2c review, push after the merge Approve: `git diff 3008530755 b00b9e6724` (PR #5102, the firm's day on the client copy)

Reviewed: head `b00b9e672418331b5fc9ed0733b35d4f85a1f0e6`, **diff only** (2 commits, `d281d6dc6e` and `b00b9e6724`, 2 files) against `3008530755`. The previous round approved `61b5e087c8` (`review-r3-merge.md`); `3008530755` added only records. This is a diff-only review of a push after Approve (REVIEW.md §6, P-293), so it counts as a round. It raises nothing outside that diff.
The PR is risky (schema and migration, LR-133), but this push touches neither: it changes `share.ts` and its test.
Journey score: none this time. The push changes only which day the copy prints, not a screen, route or step. Round 2's reviewer journey, **9/10** (`journey-test-reviewer-2026-12-05-r2.md`), still stands.

**0 Important, 1 Nit, 0 Pre-existing**

## What the diff holds
* `api/src/front-office/assessment/share.ts:93-95`: the firm's zone is read with `readSetting(this.db, ctx.firmId, TIME_ZONE.key)`. The module-level `day = toISOString().slice(0,10)` is replaced by `day = (d) => localDate(zone, d)`. That `day` is used for `run_on` (`r.createdAt`) and `reviewed` (`reviews[0].at`); `shared_on` is `localDate(zone, new Date())` (`:126`).
* `tests/check_as2c_client_copy.ts:159`: DW4's expected "Assessed on" is `created_at at time zone 'America/Toronto'`.
* `tests/check_as2c_client_copy.ts:249-260`: new DW12. It sets the firm's zone to Pacific/Kiritimati (UTC+14) and then Pacific/Pago_Pago (UTC-11), shares, and checks that "Copy made on" is the firm's day. It then writes America/Toronto back.

## Checks run
* `python3 -I product/tools/utc-day-check.py origin/main` with HEAD = `b00b9e6724`: `ok utc-day: no added app-code line cuts a timestamp to a day`. The CI `fast` job's red cause is gone.
* I did not run the suites. The builder reports check_as2c_client_copy 30/30, pf11 71/71, pf21d 84/84 and j_107 23/23 on a fresh isolated copy, plus the DW12 mutation to the UTC day failing 2 cases.

## The questions asked
1. **Is the change correct for `run_on` and `reviewed` too?** Yes. Both are stored instants (`timestamptz` read as `Date`), and `localDate(zone, instant)` gives the wall-clock day in the zone. The client reads all three days in the same zone, so "Assessed on" can never be later than "Copy made on". `rules_as_of` comes from source dates that are already calendar days. It is not in the diff and was rightly left alone.
2. **Can `readSetting` fail, or read the wrong zone?**
   * **Wrong firm:** it cannot read another firm's zone. The read is scoped by `firmScope(ctx.firmId, …)` (`settings.ts:88`), and `ctx.firmId` is the signed-in staff's firm, the same one that scopes the assessment.
   * **No row:** it returns the registered default, America/Toronto (`settings.ts:221`).
   * **Bad value:** a stored value is checked on write (`ZONE_NAME` regex plus `isZone`). A row that no longer fits would throw, and the request would end in a 500. That is the same behaviour as firm-export, person-export and leads, so it is not new here.
   * **Office zone:** `offices/clock.ts` has a per-office zone. AG-7-99 says the case's office decides once a second office exists. An assessment comes before any case and has no office, so the firm's zone is right, as in `leads.ts:65`.
   * The read runs outside a transaction, like the review-setting read just above it. A zone changed mid-request only moves the day to the new zone, which is harmless.
3. **Does DW4's Toronto expectation hold when the scratch firm has no zone set?** Yes. Neither the seeds (`seed-sample-firms.ts`) nor the test write `platform.time_zone` before DW4, so the server falls back to the default America/Toronto. The SQL uses the same zone and the same stored `created_at`, so the two always agree, whatever the run time.
4. **Does DW12 leave state behind?** Only a firm-setting row holding America/Toronto, which equals the default, and two more share rows on `aP`.
   * DW9's `rowsN` and its "shared within the hour" count run before DW12 (`:196`, `:219`).
   * DW10 counts `mine` live and compares it with `keptOf(P)` (`:266-268`), so the 2 extra rows cancel out.
   * The review-setting "no row" check at `:141` comes earlier.
   * Nothing after DW10 reads these rows. No case is affected.
5. **Can it flake around midnight?**
   * DW4 compares one stored instant in one zone on both sides, so it cannot flake.
   * DW12 pass accepts the zone's day either before or after the call, so a share across local midnight passes.
   * DW12 fail compares the two copies' days. UTC+14 and UTC-11 are 25 hours apart, so their days always differ (by 1 or 2), even when midnight falls between the two calls. Neither zone has daylight saving.
   * The scratch connection sets `TimeZone=UTC`, but every expectation here names its zone explicitly, so that setting does not matter.

## Findings
1. **Nit** (test gap, symptom-level cover). Location: `tests/check_as2c_client_copy.ts:159` and `:249-260`. DW12 proves the zone only for "Copy made on". DW4 checks "Assessed on" in Toronto, which is the default zone, and "Reviewed … on" is checked only by a regex.
   * **Effect:** if `run_on` or `reviewed` went back to the UTC day, the suite would notice only when it runs between Toronto's evening and UTC midnight. The UTC-day check in CI guards the `toISOString().slice(0,10)` pattern, so the risk is small.
   * **Fix:** in DW12's Kiritimati loop, also assert `Assessed on ${localDate(zone, created_at)}` and the reviewed day. This is optional and does not block.

## Verdict
No open Important. The fix treats the root cause: every day the client reads now comes from one zone, the firm's. It does not only quiet the checker.

Verdict: Approve b00b9e672418331b5fc9ed0733b35d4f85a1f0e6
