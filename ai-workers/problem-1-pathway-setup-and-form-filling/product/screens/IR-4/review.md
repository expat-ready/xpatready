# IR-4 review: "Get your firm ready" checklist on the staff Home (round 1)

Reviewer: independent screen-reviewer (did not build it). Head `facaeb142e583f6dbba08d5d1b00065bb55118ba` on base `origin/main` 8612127a8.
Copy used: isolated `:4741`, database `xr_studio_ir4` (never :4400). Live AI off, US$0, no priced button pressed.

**1 Important, 3 Nit, 1 Pre-existing.**
**Verdict: Ship after fixes (Changes).** Not a risky PR under REVIEW.md §5: no money write, no schema, no CI. It only reads permission keys and the billing row. The one Important blocks Approve.

## Findings

**I-1 (Important) · wrong stored signal: "Set up billing" ticks itself at sign-up with no card.**
`api/src/platform/home/firm-ready.ts:58` counts billing as done when `stripeSubscriptionId !== null`. The concept calls that id "the card checkout's result", but it is not.
* Sign-up starts a no-card trial Checkout (`platform/firms/signup.ts:355`; `platform/billing/stripe.ts:124` `payment_method_collection: "if_required"`). Its completion stores the trialing subscription's id (`billing/webhook.ts:152` `stripeSubscriptionId: snap.id`).
* So every firm that finishes sign-up reads "Set up billing · Done" while the line under it still says "Add a card so your plan carries on after the trial."
* Reproduced on :4741: a TRIAL row with a stored trialing subscription id answers `billing: done: true`, "2 of 6 done" (screenshot `review-owner-1024.png`). The schema stores no card fact; `cardOnFile` is read live from Stripe (`billing/account.ts:56,62`).
* No test covers the billing item, so `check_ir4_firm_ready_browser.ts` stays 15/15 either way: a claim the tests do not prove.
* The read also takes `findFirst` with no status filter and no order. A firm with an old ENDED row can read the wrong row; `webhook.ts:127` picks the live, newest row.

Fix: base "done" on something stored that a card or payment really sets. With no card column today, the smallest honest choice is `status === "ACTIVE"` only, with the subscription read as the live, newest row. Otherwise word the step as what the id does mean. Add a failing-then-passing FR line: a TRIAL row with a Stripe subscription id is **not** done, and an ACTIVE row is.

**N-1 (Nit) · test proves nothing for three done conditions.** No line exercises web-form `enabled`, an active RETAINER template, or "Invite your team" through an unrevoked invitation. In the test, team ticks only from a staff row inserted directly. If any of those `where` clauses were changed, every test would still pass. Fix: one API-level FR line each (enable the seeded form through `PUT web-forms/:id/enabled`, upload a template, send then revoke an invitation).

**N-2 (Nit) · key mismatch for "Set up billing".** `firm-ready.ts:21` uses `agent/subscription:pay`, the key of the page's GET (`billing/routes.ts:69`). The write the step asks for, the card Checkout, needs `agent/subscription:update-card` (`billing/routes.ts:78`). Today both are held by OWNER and ADMIN only (`prisma/migrations/20261114015002_pf3_platform_tables/migration.sql:1130-1133`), so nobody sees a different list. Still, BR-2 says "the key its page's write needs". Fix: require update-card, or both keys, since the page itself needs pay.

**N-3 (Nit) · team counts people who are not on the team.** `firm-ready.ts:45-46` counts every `platformStaff` row (DEACTIVATED included) and every unrevoked invitation (expired included). Fix: `status: { in: ["ACTIVE","SUSPENDED"] }` as in `billing/account.ts:53`, and `expiresAt > now` if the invitation has one.

**P-1 (Pre-existing) · held Home logs 402 console errors.** On a PAYMENT_HOLD firm the Home logs five "Failed to load resource … 402" lines. The checklist adds one and correctly draws nothing. Under `JOURNEY_STRICT=1` the held Home would fail any journey. Logged for a later row (hold-aware Home reads), not this PR.

## Focus checks asked by the lead
1. **Done from stored state, never by a visit.**
   * Branding: needs both settings non-null. Upload and PUT only; FR3 proves the colour alone is not enough.
   * Hours: a version greater than 1 or a second set. The first read creates version 1 (`availability.ts:265-272`) and FR2 proves it ticks nothing. Only create, update and set-default bump the version (`availability.ts:131,152-153`).
   * Web form: seeded `enabled: false` (`firm-seed.ts:118`).
   * Retainer: created only by upload (`retainers/service.ts:308`).
   * Billing: fails, see I-1.
2. **Keys match each page's write route.**
   * branding `settings:edit` = `branding/routes.ts:50-54`.
   * team `staff:manage` = `identity/routes.ts:49`.
   * web-form `prospect:configure-form` = `sales/routes.ts:76`.
   * retainer `retainer:configure-template` = `retainers/routes.ts:48`.
   * hours: everyone (`availability.controller.ts:28-30`, `@AnyStaff`).
   * billing: see N-2.
   * Verified live: Case Officer gets 1 item, Admin gets 6, Owner gets 6.
3. **Firm scoping.** Every query goes through `firmScope(f, …)`. `firmId` and `staffId` come from `staffOf(r)` only, with no client input. FR3's fail line shows sample-firm is untouched.
4. **States.** Loading draws nothing, so there is no layout jump. Error shows a `role="alert"` Notice with "Try again" (forced 500 on :4741, `review-error-1440.png`). A held firm gets 402 and no list (`review-held-1440.png`). All done removes the list (FR2). The bar is `aria-hidden`, the count is in words, and Done is in words plus an icon.

## D1–D20 (1–5)
D1 4: BR-1 to BR-5 are built; BR-1 is broken for billing (I-1) · D2 4: read-only; billing reads an unordered row · D3 5: reuses `firmScope`, `staffOf`, `Notice`, the hold helpers · D4 N/A · D5 5: refetch on focus, Try again, hold kept apart · D6 N/A (read-only) · D7 N/A (no AI) · D8 5: Home crumb; the card sits above Needs you · D9 5: each step links to its page · D10 4: plain words; the billing "why" contradicts its Done state (I-1) · D11 4: count, Done, error and hold states drawn · D12 5: the Needs you card style (screenshots 1440, 1024, 200 %) · D13 5: axe clean on the section at 1024 and 200 %, and on Home at 375 and 1440; keyboard Tab and Enter (FR4) · D14 5: team tokens and components · D15 5: first draw under 0.6 s at 1024 and 200 %; six count queries in parallel, no request per row · D16 3: hours and branding have pass and fail lines; billing, web form, retainer and invitation conditions are untested (I-1, N-1) · D17 simulated only · D18 4: each step says why · D19 N/A (a start-up aid) · D20 simulated only.

## BIC scorecard (EXPERIENCE.md §6; a staff Home card, so most checks are case-side and N/A)
* BIC-10 (task list, not stepper): Met. Verb-led tasks with calculated status, as in `ir4-new-firm-owner-1440.png`.
* BIC-11 (one primary action per panel): Met. There are no buttons, only links.
* BIC-13 (errors say what and how to fix): Partly. "Could not load your checklist." with Try again; it does not say why.
* BIC-18 (states drawn and teaching): Met. Error, hold and all-done are handled; loading draws nothing, by design, so the page does not jump.
* BIC-19 (low load by layout): Met. One heading per card at 1440 and 1024.
* BIC-20 (accessible and keyboard-complete): Met. FR4 keyboard path and axe at 375, 1024, 1440 and 200 %.
* BIC-01–09, 12, 14–17: N/A (case-side).

## Graph and scaffolding
`node product/tools/graph.mjs --check` exit 0. Each element serves the checklist, and the new route is named by `tests/check_ir4_firm_ready_browser.ts`. No step relies on scaffolding: every link opens the product's own page.

## Journey score
**8.5 / 10: fail** ("trust and sources" is 0, "correct data" ½, both from I-1). The criteria are in `journey-test-reviewer-2026-12-07.md`. Fixing I-1 brings it to 10.

## Could not check
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). A real Stripe sign-up: I-1 is shown from the code path and a stored id, with no Stripe call.

## Questions (left out, for the Lead)
* The PR's question 1 ("Hide this list") stays with the Lead. It is not a finding.
* If the founder wants "card on file" as its own step, the product needs a stored card fact. It has none today, so that is a later row.

**Verdict: Changes** `facaeb142e583f6dbba08d5d1b00065bb55118ba`. Fix I-1.
Reviewer: Changes facaeb142e583f6dbba08d5d1b00065bb55118ba

## Round 2 (diff only: `facaeb142e..feefa64f2c1cd66c553d7e98371ea99c1c846f24`)

**0 Important, 1 Nit, 0 Pre-existing** (new ones in the diff only; round-1 items are referred to by number).
Copy: `:4742`, `xr_studio_ir4b`. I reran `check_ir4_firm_ready_browser.ts`: 22/22, exit 0.

**Round-1 findings:**
* **I-1, fixed at the root cause.** `firm-ready.ts:63-65` now reads the live row, newest and not ENDED (as `webhook.ts:127` does), and counts it done only when it is `ACTIVE`. The stored Stripe id no longer counts. FR5's billing line has a TRIAL row with a Stripe id read not done next to an older ENDED row, so it would fail under the round-1 condition.
* **N-1, fixed.** FR5 adds lines for the web form (switched through `PUT web-forms/:id/enabled`), the retainer template (inactive and CONSULTATION do not tick, RETAINER does) and the invitation (revoked, expired and accepted do not tick, an open one does).
* **N-2, fixed.** The billing step now needs `agent/subscription:update-card` (`billing/routes.ts:78`).
* **N-3, fixed.** Only ACTIVE staff count, and only open invitations (`revokedAt` null, `acceptedAt` null, `expiresAt` in the future).
* **P-1** is unchanged and still not this PR's.

**Also checked in the diff:**
* **Break M2:** on a one-seat plan the team step is hidden, using `seatLimitOf`, the same number the invitation's seat gate reads. A firm with no plan, or with no limit, keeps the step. FR5 checks this on sample-solo: 5 steps.
* **Break m3:** after "Try again", focus moves to the heading (`firm-ready.tsx:37-39`, `tabIndex={-1}`). FR4 tests it.
* Every new query is still firm-scoped.

**R2-N1 (Nit) · claim not proved: an empty second set still ticks "Set your hours".**
The comment at `firm-ready.ts:51-53` and the PR's answer to break m2 both say "an empty second set is not either". The code at `firm-ready.ts:54-55` still ticks the step in that case: `sets.some(x => x._count.windows > 0 && (x.version > 1 || sets.length > 1))` is true for the first-read "Normal hours" (version 1, the firm's windows) as soon as any second set exists.
Reproduced on :4742 with a new Sample Case Officer in sample-firm:
1. First read: "Normal hours" v1 with 5 windows, `hours: done false`.
2. `POST /api/front-office/me/availability-sets {name:"Spare"}` answers 201 with 0 windows.
3. `hours: done true`.

FR5's hours line tests only the empty-week case.
Not blocking: the person really has bookable hours (copied from the firm's), and the breaker rated m2 Minor.
Fix: count a set only on its own merits, `x._count.windows > 0 && (x.version > 1 || !x.isDefault)` (select `isDefault`). The first-read default at version 1 then never counts, and an extra set counts once it has a window. Alternatively, correct the comment and the answer. Add the empty-second-set case to FR5.

**Verdict round 2: Approve** (no open Important).
Reviewer: Approve feefa64f2c1cd66c553d7e98371ea99c1c846f24

## Follow-up round 1 (CR-814)

Head `143e5ccc27a25042c28aea169a76c1918ad7fffb` on base `origin/main` 145bf8b43a: the IR-4 follow-up row (`BACKLOG.md` ~1193), fixing the breaker's R2-m1 (hours) and R2-m2 (focus). This is a fix PR and not risky (no money, permissions, schema or CI).

**1 Important, 0 Nit, 0 Pre-existing**

Copy `:4771`, `xr_studio_rev_ir4` (never :4400), started and stopped by me. `tsx tests/check_ir4_firm_ready_browser.ts 4771 xr_studio_rev_ir4` gave **24/24, exit 0**. I then ran probes as new Sample Case Officers in the check's second firm, through the API and through the Availability page in headless Chromium.

**F-1 (Important) · false tick: making an empty set the default still ticks "Set your hours".**
Bug class: version counter read as the person's save. This fixes the symptom, not the root cause.

`api/src/platform/home/firm-ready.ts:56` is `windows > 0 && (version > 1 || !isDefault)`. Making another set the default demotes the old default and raises its version: `availability.ts:131` on POST `isDefault:true`, and `:152` on PATCH, the page's "Make default". So the untouched first-read "Normal hours" comes out with `isDefault false`, version 2 and the firm's 5 windows. It passes both halves of the rule, although the person saved none of those windows. This is the same cause the PR's own comment at `firm-ready.ts:50-53` rules out ("not setting them, even once another set exists").

Reproduced on the page, as a person would do it: open Availability, "Add a set" called Spare (no hours), press "Make default", go back to Home.
* Home went from "0 of 1 done" to no checklist at all, so the step reads as done.
* The Availability page at the same moment shows the warning "No hours: You offer no times on the booking page" (my screenshot, scratch only).

Reproduced on the API too:
* PATCH Spare `{isDefault:true}` gives sets `Spare default v2 0 windows` and `Normal hours v2 5 windows`, and `hours done:true`.
* POST `{name:"Empty", isDefault:true}` straight after the first read gives `done:true`.

main also ticks both cases (`sets.length > 1`), but this PR exists to stop exactly this: the first-read set counting once a second set exists. Unlike R2-m1, here the person really has no bookable hours.

Fix: decide from the person's own saves, not from `version`. One way: a set counts when it has windows and an `availability.set_created` or `availability.changed` audit line for its `setId` carries windows. A demotion writes no line for the demoted set, so it would not count. Any equivalent marker will do. Add an FR5 case: first read, then add an empty set, then Make default, and the step is not done. It must fail on today's head.

**The rule against every way a set is made or changed (check 1):**

| Path | Result | Right? |
|---|---|---|
| First read (`ensureDefault`): with the firm's hours, or empty | default v1, not done | yes |
| FO-1b copy (`copyFirmHoursTo`, at invitation acceptance or seeding), or the trigger `fo_booking_set_default` for windows written without a set | trigger makes the default at v1, not done | yes |
| POST with no windows | non-default, 0 windows, not done | yes (the new test) |
| POST with windows | non-default with windows, done | yes (probe D) |
| PATCH a window into the default or into an added set | v2 or non-default, done | yes (FR2, R2-m1 test) |
| PATCH with `windows: []` | 0 windows, not done | yes (FR5, empty week) |
| POST `isDefault:true`, or PATCH Make default, on an empty set | the demoted first-read set counts, done | **no: F-1** |
| PATCH with only a new name or time zone on Normal hours | v2, done | the "saved past version 1" rule the breaker accepted; not a finding |

**The focus effect (check 2), `firm-ready.tsx:40,43`.**
* The click sets the flag and calls `refetch()` in the same handler.
* The effect depends only on `[isSuccess, isFetching]`. In the error state both are false until the fetch starts, so the effect cannot run, and cannot clear the flag, before the next render shows `isFetching` true.
* When the reload ends, success or failure, `isFetching` turns false, the effect runs and clears the flag. Focus moves only when `isSuccess` is true.
* A second Try again while one is in flight cancels and restarts the fetch. `isFetching` stays true, and the flag ends with the restarted fetch.
* So the flag is neither cleared early nor carried past its own reload. R2-m2 is fixed at the root cause.

**The tests (check 3).**
* The R2-m1 line (`check_ir4_firm_ready_browser.ts:192-208`) on main's rule: Normal hours (5 windows) plus Spare, with `sets.length > 1` true, gives `emptySecond: true`, so the line fails. The builder's mutation result agrees. It does not cover F-1.
* The R2-m2 line (`:238-259`):
  * On main the flag survives the failed presses, so the background reload focuses `H2#firm-ready-h` and the line fails.
  * `waitFor` on the count proves the background reload really ran.
  * `refused >= 6` proves both presses went out.
  * FR4's success line still guards against a flag cleared too early.

**Journey score: 9 / 10, pass.** Same criteria as `journey-test-reviewer-2026-12-07.md`, rescored only for the two journeys this PR touches: the hours step, and Try again then a background reload.
* Feedback and state: ½. Home says done while Availability says "No hours".
* Correct data: ½. Same cause, F-1.
* Every other criterion: 1 (the IR-4 check's axe and width lines, the R2-m2 line, my page walk).

Fixing F-1 brings it to 10.

**Could not check:** a real screen reader.

**Questions (left out, for the Lead):** none beyond F-1.

**Verdict, follow-up round 1: Changes.** Fix F-1 with a failing test first.
Reviewer: Changes 143e5ccc27a25042c28aea169a76c1918ad7fffb

## Follow-up round 2 (CR-814)

Diff only (P-277, REVIEW.md §6): `git diff 143e5ccc27..407c59eca0d0f359954671ee7985a9415891b670`. It touches `firm-ready.ts` (the hours read), `tests/check_ir4_firm_ready_browser.ts` (FR5 hours now saved through the routes, plus a new F-1 case) and the PR body, which moved to `product/qa/reviews/`. A fix PR, not risky: no money, permissions, schema, migration or CI.

**0 Important, 1 Nit, 0 Pre-existing**

Copy `:4772`, `xr_studio_rev_ir4b` (never :4400), started and stopped by me in the same command. `npx tsx tests/check_ir4_firm_ready_browser.ts 4772 xr_studio_rev_ir4b` gave **25/25, exit 0**. That includes `IR-4 F-1 hours` (`madeDefault 200, emptyDefault false, weekend 201, createdDefault false`) and `IR-4 R2-m1 hours` (`emptySecond false, windowSecond true`).

**F-1: fixed, at the root cause.** `firm-ready.ts:58-65` no longer reads `version` or `isDefault`. A set counts only when it has a window now and an `availability.set_created` or `availability.changed` line names it in `detail.setId`. Only `createSet` and `updateSet` write those lines (`availability.ts:134` and `:159`), and they name only the set being saved. The demotion `updateMany` (`:131`, `:152`) writes no line for the set it demotes, so the demoted first-read "Normal hours" no longer counts.

**The audit-line rule against every writer of sets or windows (check 1):**

| Path | Line naming the set? | Result | New false tick or false not-done? |
|---|---|---|---|
| First read (`ensureDefault`, `availability.ts:264-272`) | none | not done | no |
| FO-1b copy (`booking-seed.ts:33-50`), trigger `fo_booking_set_default` (migration `20261119031000`:93), the migration's backfill (:65) | none | the untouched default is not done (as before) | no |
| POST, empty or with windows | `set_created`, its own id | done only with a window | no (POST with windows ticks, as before) |
| POST `isDefault:true` / PATCH Make default on an empty set | the line names the empty set only | not done (the F-1 test) | no: this is F-1, fixed |
| PATCH windows (filled or `[]`) | `changed`, its own id | done only with a window | no (FR2, FR5, R2-m1) |
| PATCH with only a new name, time zone or `isDefault` on the first-read Normal hours | `changed`, Normal hours | done | same as main and round 1 (`version > 1`), and accepted in round 1's table; not new |
| `deleteSet` | `set_deleted` (not read); the set and its windows are gone | an old line names an id that no longer exists, so it matches nothing | no |
| `chooseHostSet` | `type_set_changed` (not read); its set ids sit in `setId_before`/`setId_after`, never `setId` | no effect | no |
| `staff/:staffId/…` run by an Owner | `entityKey` is the target (`availability.ts:282`, `target()` gives the stored lower-case id), the actor is the Owner | the target's step ticks once a window is saved | same as main and round 1 (someone saved their hours); the Owner's own step does not tick |
| Support session | same entity, `entityKey` and `setId`; it only adds `supportSessionId` and `detail.supportReason` (`audit-event.ts:68-69`) | counts like the person's own save | no |

* **The detail really carries `setId`.** `audit-event.ts:69` stores `{ ...e.detail, ...flattenValues(before, after), …, firmId }`. The before/after keys are `name_`, `timeZone_`, `isDefault_` and `windows_` with a `_before` or `_after` suffix, so none of them overwrites `setId`.
* **Firm and walls.** The query goes through `firmScope(f, …)`. The adapter stores `firmId` in lower case, and so does `firmScope`. `entityKey` uses the same staff id that `staffOf` gives. `audit_event` has no row policy, only REVOKE UPDATE/TRUNCATE (`aud1a` migration:155), and Home already reads audit lines in `billing-emails.ts:93`. Demo reset deletes only the demo workspace's lines (`demo.ts:599`). Firm closure deletes a firm's lines only with the firm. No line a live set needs can disappear.

**N-1 (Nit) · query cost: the hours read scans the firm's whole audit trail.** Bug class: unindexed filter. At `firm-ready.ts:62` the only index that applies is `audit_event (firm_id, at)` (`audit.prisma:57`). Entity, `entityKey` and action are filtered row by row, and Home makes this read on every load and every visibilitychange reload, but only for a person with a filled set (`:61` returns early otherwise). It is fine at demo size. Fix, safe to leave: a `findFirst` (or `count`) with `detail: { path: ["setId"], … }` over the filled ids, so the read stops at the first match. An `(firm_id, entity, entity_key)` index would be a schema change, so it would be its own row.

**The tests (check 2).**
* `IR-4 F-1 hours` (`check_ir4_firm_ready_browser.ts:210-224`) uses the page's own Make default call (PATCH `isDefault:true`) and then POST `isDefault:true`.
* On round 1's rule the demoted Normal hours has v2, is not the default and has 5 windows, so `emptyDefault` comes out true and the line fails. This matches the builder's 24/25, exit 1.
* On main's rule both R2-m1 and F-1 fail, matching the builder's 23/25, exit 2. I checked this by reading the code. I did not rerun the mutations, because this review changes no code.
* FR5's hours case now saves through the routes. Writing rows straight into the database would leave no line, so this move was needed rather than cosmetic.
* None of the new tests covers an Owner saving hours for someone else. The behaviour there is unchanged from main, so this is not a finding.

**Journey score: 10 / 10, pass.** Same criteria as `journey-test-reviewer-2026-12-07.md`, rescored for the journeys this push touches.
* Feedback and state: 1 (was ½). Home no longer says done while Availability says "No hours".
* Correct data: 1 (was ½). Same cause, F-1.
* Every other criterion stays at 1: the 25/25 run, axe at 1440 and 375, no sideways scroll, no page error.

**Could not check:** a real screen reader. I did no new page walk: the F-1 case runs the same route the page's Make default calls.

**Questions (left out, for the Lead):** none.

**Verdict, follow-up round 2: Approve.** F-1 is fixed with a failing test, and no Important is open.
Reviewer: Approve 407c59eca0d0f359954671ee7985a9415891b670
