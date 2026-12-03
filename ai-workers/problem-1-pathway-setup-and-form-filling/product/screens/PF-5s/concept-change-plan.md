# Concept addendum: Change plan on Plan and billing (R1.91-2, PF-5s S6 + PF-16 part 1a's screen)

Status: **draft for the tech lead's approval** (P-223 (4): no board; an independent challenger first, `challenge-change-plan.md`). No build before approval. Written 3 Dec IST from `origin/main` fb3168220. Wording, plan names and prices Sample; tax and refund readings Unconfirmed: no counsel.

## 1. Job and journey
An Owner moves the firm to another plan or period and sees exactly what it costs and when it applies **before** confirming. Persona: the firm's Owner (Admin sees the plan, not the control). Item R1.91 "Plans, change, cancel…", Done when: "an Owner changes plan (proration shown first), goes yearly … cancels". Requirements: SA-4-28 (the rail computes proration), SA-4-29 (raise now, lower at period end, interval switch same machinery), SA-4-31 (cancel at period end), SA-4-49 (no refund), SA-3-58 / SA3-D17 (a lower plan only when usage fits; list what to reduce; no override), SA-2-22 ("only Active, Public plans").

## 2. Layers: on main, and new
| Layer | On main | New in this part |
|---|---|---|
| Data | `platform_plan` (prices), `platform_subscription`, PF-15b booking | none (no migration) |
| Rules | `PlanChanges` (kinds trial / now / renewal / repair; stale, conflicts, hold, booked) | none |
| API | `POST change-plan/preview`, `change-plan`, `change-plan/withdraw` (Owner only); `GET /api/public/plans` (active plans, Stripe's prices); `GET billing` (`cancelAtPeriodEnd`) | **`GET /api/platform/billing/change-plan`** (Owner only, read): `{ period: "month"\|"year", booked: { plan: {code,name}, period, effectiveAt } \| null }` from `PlanChangePort.current` + `PlanBookings.open` (Q1) |
| UI | Plan and billing (`billing-page.tsx`): plan, status, dates ("Cancels on <date>" already from `cancelAtPeriodEnd`), Manage plan and billing, card, invoices | **Change plan** button + side panel (`plan-change-panel.tsx`), the booked line with Withdraw, words in `plan-change-contract.ts` |
| Team's code | the team's admin has no firm-side plan change (Not built there) | — |

## 3. Business rules (each: one pass and one fail check, §6)
* **BR-1 Owner only (SA-4-28; PF-16 keys `agent/subscription:upgrade|downgrade`).** The Owner sees Change plan; Admin, Billing and Case Officer do not (Admin keeps "Only the Owner can change the plan or cancel."). The API 403 stays the guard.
* **BR-2 The choices (SA-2-22).** Active plans from `GET /api/public/plans` × Monthly / Yearly; the current plan-and-period is marked "Current" and cannot be picked; a period with no price shows "Not offered" and cannot be picked.
* **BR-3 Preview first (SA-4-28, SA-4-29).** Picking a choice asks `preview`; Confirm stays off until that choice's preview is shown. The preview says, by kind: *trial* "Changes now. Nothing is charged; your trial still ends <date>."; *now* "Changes today. You pay <amount> now (prorated by Stripe for the rest of this period), then <price>/<period> from <date>."; *renewal* "Changes on <date>, at your renewal. Nothing is charged now and nothing is refunded."; *repair* "Your billing already shows <plan>; this brings our record in line. Nothing is charged." Plus "Prices are shown before applicable taxes."
* **BR-4 Confirm what was shown.** Confirm sends the preview's own `prorationDate`, `kind` and `amountDueNowCents`. `PREVIEW_STALE` → the panel previews again and says "The amount or timing changed. Check it again before confirming." (never charges a number not shown).
* **BR-5 Lower plan only when usage fits (SA-3-58, SA3-D17).** Preview conflicts (or a 409 `DOWNGRADE_CONFLICTS`) are listed in their own words ("You have 8 staff; Starter allows 3: remove 5") with links to Team where it applies; Confirm stays off; no override.
* **BR-6 The result.** Applied: a success notice "You're on <plan>, <period>." and the summary re-read from our record. Booked: under the plan "Moves to <plan>, <period> on <date>" with **Withdraw** (asks once: "Keep your current plan after <date>?"); withdrawn → the line goes.
* **BR-7 Hold and not ready (409 `BILLING_NOT_ACTIVE`, `NO_BILLING_ACCOUNT`, 503 `BILLING_NOT_SET_UP`).** On hold the button is off with "Pay the open invoice first: Update card or pay." Others: the server's words in the panel, nothing changed.
* **BR-8 Money failures say nothing changed.** 402 `PAYMENT_FAILED` → its words + an "Update card or pay" button (the existing card hand-off); 503 `BILLING_UNAVAILABLE`/`BILLING_UNCONFIRMED`, 409 `PLAN_CHANGE_IN_PROGRESS`, `PLAN_CHANGE_BOOKED`, `PLAN_RAISE_NOT_BOOKED` → their words; Confirm is one press (busy, no double submit).
* **BR-9 Cancel shown back (SA-4-31).** The cancel stays in Stripe's portal (Manage plan and billing); our dates line shows "Cancels on <date>" from `cancelAtPeriodEnd` (on main); with a cancel set, Change plan says "Your subscription is set to cancel on <date>. Undo the cancel in Manage plan and billing to change plan." (Q2).

## 4. Layout (EXPERIENCE §3 **Side panel**, 520 px, sections not tabs)
Plan card: `Change plan` (outline; the one filled button stays Manage plan and billing, BIC-11) beside the card button. Panel "Change plan": (1) **Period**: a two-way switch Monthly · Yearly (starts on the current period); (2) **Plan**: radio cards, each name, price/period + "+ tax", seat limit, "Current" tag; (3) **What happens**: the BR-3 sentence, a two-row figure "Due now / Then", the "no refund" line for renewal moves, conflicts (BR-5); footer: Cancel · **Confirm change** (label names the move: "Pay $X and change" / "Book for <date>" / "Change now"). States: loading plans (skeleton rows), preview loading ("Working out the price with Stripe…"), preview error, conflicts, stale, booked, hold, long plan names wrap, 400/1024/1440 px. Board: `design/change-plan-board.html` (self-contained).

## 4b. Best in class (Unverified: from product knowledge, not fetched this session)
Stripe's own portal and the leading SaaS billing pages show the prorated amount and the date before the confirm and name the move on the button; we copy that. Beyond them: the downgrade names what to remove before booking (most refuse later or not at all), and the booked move is visible with one-step Withdraw.

## 4c. Scorecard
§6 scope is case-side screens; this is the firm's billing page: N/A by scope. The [M] states of §4 are all drawn (above).

## 5. Copy
Button tooltip (Admin): none (the existing line). Panel hint: "You'll see the price before anything changes." Empty plans: "No other plans are offered right now." Plans error: "We couldn't load the plans. Try again." Withdraw done: "Withdrawn. You stay on <plan> after <date>."

## 6. Contract and tests
Endpoints: §2. Shapes: `plan-change-contract.ts` (zod, Node-readable like `billing-contract.ts`). Check `tests/check_pf16_plan_change_browser.ts` on the fake ports and the Sample plans (Starter, Team, Pro, monthly and yearly; Sample prices), each line one pass + one fail:
BR-1 Owner sees the button / Admin does not and `POST preview` as Admin is 403 · BR-2 public plans and both periods listed, current marked / current and an unpriced period cannot be picked · BR-3 each of trial, now, renewal shows its sentence and amount / Confirm off before the preview · BR-4 confirm sends the preview's three values / a stale answer re-previews and charges nothing · BR-5 8 staff → Starter lists "remove 5", Confirm off / 3 staff → books · BR-6 raise applied, summary re-read / renewal booked shows the line, Withdraw removes it · BR-7 held firm: button off with words / active firm: on · BR-8 declined card: words + card button, plan unchanged / double press sends one change · BR-9 `cancelAtPeriodEnd` shows "Cancels on" and the cancel-set words / not set: neither. Plus keyboard (panel traps focus, Escape closes, focus back to the button), axe at 400/1024/1440.
The new GET: `check_pf16_billing_rules.ts` gains Owner 200 with period and booking / Admin 403.

## 6b. Capability or scaffolding
Every element is capability (*Needed for the proof*, j_91 R1.91-4). Nothing scaffolded; the fake ports are the tests', the Stripe sandbox is j_91's.

## 7. Questions for the tech lead (recommendation first)
1. **The current period and the booking for the page:** a new Owner-only `GET /api/platform/billing/change-plan` in PF-16's module (recommended: PF-5's `account.ts` untouched, ~30 lines) vs two fields added to `GET billing`.
2. **Change plan while a cancel is set:** block with the BR-9 words (recommended: a price change does not lift a cancel set at period end (Unverified: to confirm in the Stripe docs at build), so a raise would charge a firm that is leaving; the Owner undoes it in the portal first) vs allow.
3. **Yearly default:** the switch starts on the firm's current period (recommended; no nudge, no invented saving line) vs starting on Yearly.

## Definition of ready
Acceptance test: `tests/check_pf16_plan_change_browser.ts` (BR-1..BR-9, pass and fail each). Row: R1.91-2 in `screens/R1.91/shape.md`. Decisions: Q1-Q3 answered by the tech lead; challenger's Blockers and Majors fixed or answered.
