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
