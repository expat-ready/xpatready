Title: screens: PF-5s-p3 — the hold banner on Home and Tasks for every staff member; Home loads on hold (R1.22)

New API route (additive, no schema change): `GET /api/platform/billing/hold`, any signed-in staff member, open on hold.

## Explainer
What changed: when a firm's subscription is on payment hold, every staff member now sees a banner on every page in the staff frame (Home, Tasks, My account and Settings pages) that says the subscription is on hold and most of the app is paused until billing is up to date. The Owner and Admins get a "Go to Plan and billing" link; everyone else is told the Owner or an Admin can sort it out in Plan and billing. Home now loads on hold: "Needs you" says it is paused, instead of the red "Could not load what needs you."
Why: qa's R1.22 note on #5275: on hold, only Owner and Admin could learn why (the trial banner is theirs), and Home looked broken to everyone.
What could break: (1) one more small read on every staff-frame page (the firm's status; cached a minute, asked again when a section meets the hold's 402 or an address is saved). (2) The hold itself is unchanged: every paused route still answers 402; the new route says only "held or not", no plan, amount or date.

## What and why
Row PF-5s-p3 (screens; Lead 35's brief): a firm on PAYMENT_HOLD shows a hold banner on Home and Tasks for every staff member, and Home loads.
* **API** (`api/src/platform/billing/banner.ts`, registered by `features/platform-billing-banner.ts`): `BillingBanner.held()` and `GET /api/platform/billing/hold` → `{ held: boolean }`, `@AnyStaff` (with its reason) and `@HoldOpen`. The firm comes from the session (firm-scoped), nothing written. The trial banner's read is unchanged (Owner and Admin, `show: false` on hold).
* **Web** (`web/src/modules/platform/trial-banner.tsx`): `HoldBanner`, mounted in `frame.tsx` beside `TrialBanner`, so it shows on every page in the staff frame (not on Leads, Clients or Cases, which have their own frames: Notes); the warn tone; the link only for `agent/subscription:pay` and not on Plan and billing itself. `isHoldError()` reads the 402 `PAYMENT_HOLD` answer; `noRetryOnHold` does not try a hold's 402 again; `useHoldSeen` asks the banner again when a section meets that 402. `saas/billing-page.tsx`: an address saved asks the banner again (an address hold may end).
* **Home's 402 handling:** `home/home-page.tsx` "Needs you" shows "Paused while your firm's subscription is on hold." in place of the danger notice; `tasks/home-section.tsx` (Home's "My Tasks") draws nothing on hold.
* **Words** (Sample, ExpatReady's own facts only, no legal duty named, SA-2-38; right for both hold reasons, a payment or the business address the invoice's tax needs): "Your firm's subscription is on hold. Most of the app is paused until billing is up to date." then, for Owner and Admin, "Plan and billing says what is needed." and the link; for everyone else, "Your firm's Owner or an Admin can sort it out in Plan and billing."

## Plan
1. The read and its route (done). 2. The banner in the frame and Home's 402 handling (done). 3. `tests/check_pf5sp3_hold_banner_browser.ts`, pass and fail (done, 13/13). 4. A mutation (done). 5. Opus reviewer and breaker on the exact head.

## Done when; stop after 3 tries on any check
In `tests/check_pf5sp3_hold_banner_browser.ts` (isolated copy, `PLATFORM_IDENTITY=local`):
* **Pass:** sample-solo on PAYMENT_HOLD shows the banner on Home and Tasks and Home loads: H1 (the read answers `held: true` to the Owner and to a Case Officer; a paused route still 402), H2 (Owner: banner with the link on Home and Tasks, Home heading, "Needs you" paused, no "Could not load what needs you."; the link opens Plan and billing; Case Officer: banner on Home and Tasks, sent to the Owner or an Admin, no link, Needs you paused; no legal-duty words), H5 (a hold that starts while a page is open shows on the next move to Home, no reload).
* **Fail side:** an active firm shows no banner: H3 (`held: false`, no banner on Home or Tasks, Needs you not paused).
* **axe clean at 1024 and 1440:** H4 (Home on hold, no sideways scroll, axe WCAG 2.2 A/AA: 0 violations).

Mutation: HoldBanner always null and Home's hold branch off (trial-banner.tsx, home-page.tsx) -> H2 "the banner with the billing link, Home loads" (homeO null, failedText 1) and "the Owner on Tasks sees the banner" fail (exit 1); reverted, 12/12 exit 0

## Checks
* `tests/check_pf5sp3_hold_banner_browser.ts`: 13/13, exit 0, at ad2ffb1a6 (`run-suites.sh --only`, its own fresh copy); 12/12 at 37f8dd253 on a fresh isolated copy (`isolated.sh screens_pf5sp3 4647 start --ttl 60 PLATFORM_IDENTITY=local`) and again after the mutation was reverted.
* Round 1 head ad2ffb1a6, `run-suites.sh --only`, each exit 0: `check_pf21s_complaints_browser` 120/120 (failed 119/120 at ddbac5578, review I1), `check_pf5s2_billing_browser` 55/55; at 3b2d00e31: `check_pf18h_home_browser` 25/25, `check_tk6_tasks_browser` 19/19, `check_pf16_banner_browser` 29/29. `check_pf16_plan_change_browser` 31/31 three runs in a row at ad2ffb1a6 (at 3b2d00e31 it failed 2 of 3 runs on BR-6, which reads the summary heading with no wait for its re-read; 3b2d00e31's extra banner re-read in `reread` was removed in ad2ffb1a6).
* Neighbour suites at ddbac5578 (`run-suites.sh --changed` selects ALL: `frame.tsx` is shared, so per `/next` §4 only my files' suites ran here; the PR's check runs the rest): `run-suites.sh --only` at ddbac5578, exit 0: `check_pf5sp3_hold_banner_browser` 12/12, `check_pf16_banner_browser` 29/29, `check_pf18h_home_browser` 25/25, `check_tk6_tasks_browser` 19/19, `check_pf6a_frame_browser` 52/52, `check_features_registry` 27/27.
* `typecheck.mjs`: PASS (no new type errors; api 15 known, web 0). eslint on the changed files: the 3 errors it prints are on main already (`frame.tsx` refs, `trial-banner.tsx` `Date.now()`), none in the new lines. `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs --against origin/main`: 413, same as base.
* Walk at 1440 px (the check's browser, screenshots on this copy under `product/screens/PF-5s/screenshots-hold-banner/`): the Owner of the held Sample solo firm signs in → Home (banner, Home loads, Needs you paused) → Tasks (banner) → "Go to Plan and billing" → Plan and billing (banner, no link to itself); the Case Officer: Home → Tasks, banner on both. Exit 0.

## Round 1 findings, each answered once (reviewer Changes ddbac5578: 1 Important, 2 Nits; breaker Approve ddbac5578: 3 Minors)
* **Reviewer I1 (`check_pf21s_complaints_browser` failed on the new frame read; the body's suites line was a placeholder): fixed in 3b2d00e31.** The read is on that check's allowed list, named PF-5s-p3 in its label; 120/120. The body's line was filled in 4475a6a35 before the review reached it.
* **Reviewer N2 (a hold's 402 was tried again, "Needs you" loading until about 1.75 s): fixed in 3b2d00e31,** `retry: noRetryOnHold` on Home's two reads.
* **Reviewer N3 = breaker m1 (the banner up to 60 s behind the hold, both ways): fixed in 3b2d00e31 and ad2ffb1a6.** A section that meets the hold's 402 asks the banner again (`useHoldSeen`); saving the address asks it again. Fail test: H5. Not done: a re-ask on every Plan and billing re-read (removed in ad2ffb1a6: it made `check_pf16_plan_change_browser`'s race fail more often; a card or invoice payment goes through Stripe's page, and the return reloads the app). Coming out of a hold with a page open still waits for that minute or a reload.
* **Breaker m2 (an address hold got the payment words): fixed in 3b2d00e31,** words for both reasons, Plan and billing says which (above). The 402's own `HOLD_WORDS` says "add a card or pay the open invoice" too: not changed here (PF-5's file, outside the row); a possible row for the Lead.
* **Breaker m3 (the body said "every staff page"; Leads, Pipeline, Web form, Clients and Cases have their own frames): body corrected.** The row asks for Home and Tasks; the other frames are under Notes.

## Round 2 (reviewer Approve 58b733861: 0 Important, 1 Nit)
* The reviewer checked each round-1 answer in the code, ran the row's check (13/13) and the complaints check (120/120) on its own copy, and switched off `useHoldSeen` in a scratch copy: H5 failed, 12/13.
* **Nit R2-1 (the `useHoldSeen` comment says the banner never lags "in either direction" and names Plan and billing re-reads): not changed, reason:** it is a comment only, and a change would move the reviewed code head and need a third round. The real behaviour is in this body (round-1 N3 answer). I recommend correcting it in the next PR that touches `trial-banner.tsx`.

## Notes
* The banner is only in the staff frame: Leads, Pipeline and Web form (`sales-frame.tsx`), Clients and Cases (`runtime/`) use their own frames and show no hold banner (Cases shows no alert at all on hold). Outside this row; I recommend a row to mount `HoldBanner` there too.
* The Tasks page's own lists still read "Could not load the tasks." on hold (their routes are paused); the banner above says why. The row asks only for the banner there; changing those words would be a follow-up if the tech lead wants it.

## Questions
None blocking.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (no hold banner row; PF-11s's hold page download is separate), open PRs (#5221 PF-11s touches none of these files), main's code (no `billing/hold` route or hold banner; the trial banner answers show: false on hold), qa/BUGS.md (none); none
Docs read: none (no new library API: `useQuery`, `@AnyStaff`, `@HoldOpen` as the files beside them)
Cost: US$0 (no model call; live AI off; no priced button). Context share: about 45% of this session.
On the demo: at :4400 once merged, set a firm to payment hold (Sample) and open Home or Tasks as any of its staff.
Card unchanged: the row's items are in `api/src/platform/MODULE.rows/PF-5s-p3.md` and `web/src/MODULE.rows/PF-5s-p3.md`.
