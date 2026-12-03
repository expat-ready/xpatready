# qa I · capability R1.5, R1.36, R1.91 · 3 Dec 2026

**Run:** `/qa capability`, started by Lead 6 (founder A589). Cloud qa lane, main **c2ed00c1e** (holds 5a4a58600 and today's merges: R1.5 PF-4bs part 3a #4660 and part 2b #4678; R1.36 PF-20f #4641; R1.91 part 1 #4658). Isolated copies `qai_a` :4471 and `qai_b` :4472 only, `PLATFORM_IDENTITY=local`, live AI off, US$0, no priced button clicked (Stripe hand-off buttons looked at, never pressed). The shared demo :4400 is not running in this cloud container: the read-only demo walk was not possible (said, not skipped silently). No built-in browser in this cloud session: the person walks are scripted Playwright in a real Chromium, driven only by what a person sees (labels, buttons, words), then read underneath (API answers, audit rows).

## Verdicts

| Row | Was | Now | Clauses confirmed | Gaps, nearest part first |
|---|---|---|---|---|
| R1.5 | Partial | **Partial** | 3 of 5 (1, 4, 5) | PF-4bs part 3b (set-password on `/sign-in/callback`, "Send a new set-password link") · PF-4bs part 4 (callback, first Owner) · PF-4br (28 days unused) · QA-831 (repeated wrong passwords told "don't match") · QA-832 · QA-833 · the real-pool lines (wrong code, expired code, repeated tries on Cognito; AWS, P-780 (1)) · QA-643 (passkey) |
| R1.36 | Not built | **Partial** (engine only; nothing a person can reach) | 0 of 3 | FO-12b (the four lead recipes) · FO-12c (message many with consent) · PF-20s (Automatic messages page, Timings) · FO-12s (recipes, follow-up and message-many screens) · J-36 (`j_36`) |
| R1.91 | Not built | **Partial** | 1 of 3 (3) | R1.91-2 Change plan panel on our page (proration first, yearly; concept addendum first) · R1.91-3 billing emails (PF-16 part 2) · R1.91-4 `j_91` on Stripe test mode (needs the founder's test key in a GitHub secret; walks.yml is the Lead's file) · our own Update card and Cancel (today: Stripe's portal only) |

P-606: no row has all its parts merged, so none can be Works; the Partial shown is the walked share (clauses.tsv), with the missing parts named.

## Suites on c2ed00c1e (each once, isolated copy)

`check_pf4bs_sign_in` 89/89 · `check_pf4bs_signin_page_browser` 30/30 · `j_5` 28/28 · `check_pf20_engine` 62/62 · `check_pf16_stripe_setup` 69/69 · `check_pf16_billing_rules` 41/41 · `j_90` 34/34 (ends at R1.91's first step: Owner offered "Manage plan and billing"). All exit 0. Not rerun: the full `run-suites.sh`, coverage (c8) and the graph: out of this capability round's time; lane G walks merges.

## R1.5 — staff sign-in with two-step (walk: `tests/qa/check_qa_r1_5_signin_walk.ts`)

Walked as a new Case Officer (fresh invite each run) on the new sign-in card, at 400, 1024 and 1440 px, **twice each (6 runs): the same results every run, no flakiness** (20/22 at 400 and 1024, 22/24 at 1440; the 2 fails are QA-831 and QA-833, failing on purpose until fixed).

Works:
* W1 keyboard only: Email, Tab, Password, Enter → set-up step with the key as text and an `otpauth://` link; the code by keyboard → signed in. axe clean, no sideways scroll at every width; at 640 px (standing in for 200% zoom) the code step has no sideways scroll and axe is clean.
* **Sign-in only with the second step:** the password door's answer is `{attempt, key, otpauth, step, words}`, no token (API probe and the page keeps no session until the code).
* W2 a wrong code → "That code didn't work. Check the code in your authenticator app and try again." on the code step, four times; the fifth ends the attempt, back on the password step, email kept, signed out.
* W3 a code from 4 minutes ago → the same words, still on the code step; the code already used in this 30-second window is refused (used once); the next window's code with a **double click** signs in once, no error.
* W4 reload on the code step → back to the password step, signed out (the attempt lives in memory only); Back keeps nothing.
* W5 empty fields stopped before sending ("Please fill out this field."); a 312-character email → "That is not an email address (name@example.com)."; a Cyrillic email and password → "That email and password don't match.", no page error. Another address still reaches the code step while one is slowed.
* W6 two tabs: tab 1 signs in, tab 2 reloads with no page error.
* Underneath: a `platform.staff.sign_in` audit line per sign-in. Lock-out at the next request on deactivation: `j_5` W3 and DW1 (28/28).

Found:
* **QA-831 (UX · Major):** after 5 wrong passwords for one email from one address, every try, **the right password included**, says "That email and password don't match." (`sign-in.ts` `password()`: over `byEmailAddress`/`byEmail` it answers `refused()`, deliberately, break m2). A real person locked out for 15 minutes is told their correct password is wrong, with no wait time; "Too many sign-in tries from here. Wait 15 minutes" exists but is used only at the address limit (25). Screenshot `r1.5-repeated-wrong-passwords-1440.png`.
* **QA-832 (UX · Minor):** after the fifth wrong code the page says "That took too long. Start again." (`ATTEMPT_EXPIRED` answers both cases); the person was not slow. Screenshot `r1.5-five-wrong-codes-1440.png`.
* **QA-833 (Gap · Minor):** a wrong code writes no audit line (`sign_in_refused` only at the password door; audit for the walked person after 5 wrong codes and an old code: `sign_in` 2, `money_keys_granted` 1, nothing else). Someone who has the password and is guessing the second step leaves no trace in the firm's trail.

## R1.36 — simple automation, message many with consent

No route, no screen: `api/src/platform/automation/` has no controller and `web/src` has no automation, recipe or message-many page. A person cannot switch a recipe on, enrol a lead or send to many, so no clause is walked. Underneath, `check_pf20_engine` 62/62 on this commit proves the engine's half of clauses 1 and 3: at its time the consented person's MARKETING step is SENT and the person without consent SKIPPED with the gate's reason (DW1); switching a recipe off ends its runs and no queued message is sent afterwards, one audit line with the counts (DW4); the quiet person is not enrolled (PF-20f n6); firm walls hold (DW7). Clause 2 (message many) has nothing on main (FO-12c).

## R1.91 — plans, change, cancel, invoices, card, yearly (walk: `tests/qa/check_qa_r1_91_plan_walk.ts`, twice)

* The Owner's Plan and billing page shows the plan and invoices; its plan controls are Stripe's (Manage plan and billing → the Customer Portal). **No Change plan, yearly, Update card or Cancel step on our own screen** (W1 gap checks fail on purpose until R1.91-2). Screenshot `r1.91-owner-billing-1440.png`.
* **A non-Owner refused** (clause 3): a Case Officer opening `/settings/billing` by URL reads "Plan details are for the firm's Owner and Admin." and sees no plan button (`r1.91-officer-billing-1024.png`); the API answers 403 in words to their preview and change ("Your roles do not include the permission this needs (agent/subscription:upgrade, agent/subscription:downgrade)."), and to invoices.
* Wrong input: an empty plan and period "week" → 422 "2 fields need a change: plan: This is required. period: This is not one of the allowed choices. Nothing was saved."
* On the Sample firm (the six data), the Owner's preview is 409 NO_BILLING_ACCOUNT "Your free trial has not started yet. Sign in again to finish starting it." The Sample firm has no billing account; the proration preview on a trial firm is proved by `check_pf16_billing_rules` and `j_90`. The words "Sign in again" read oddly to an Owner already signed in (noted for R1.91-2's concept, no row).
* Each change's email (clause 2): nothing on main (R1.91-3).

## Could not test

The shared demo :4400 (not running here); the real Cognito pool and passkeys (AWS, P-780 (1)); Stripe test mode (no test key in this lane, by design); coverage and graph this round.

## Questions for the Lead

1. QA-831: is "don't match" over the per-person limit intended (break m2: say nothing about the limit to a guesser)? If yes, qa asks for words that do not tell a person their right password is wrong, e.g. "That didn't work. If you're sure of your password, wait 15 minutes and try again." Owning part: PF-4bs 3b.
2. QA-833: should a wrong code write `platform.staff.sign_in_refused` (why "wrong code"), as a wrong password does?

## Suggestions

* *Needed for the proof · Capability:* J-5's walk to sign in through the password card (today it uses the stand-in) once PF-4bs 3b merges, so R1.5's clause 5 is on `walks.yml`.
* *Needed for the proof · Scaffolding:* give the Sample firm a trial billing account in the seed, so R1.91's screens can be walked on the six.
* *Later · Capability:* a distinct "Too many wrong codes" answer at the attempt's fifth wrong code (QA-832).
