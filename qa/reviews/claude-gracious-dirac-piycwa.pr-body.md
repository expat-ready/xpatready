Title: runtime: ALL-SCREENS-SWEEP-BOOKING-SEED — the all-screens sweep always has a Sample booking for /front-office/bookings/:id

No migration; no shared contract changed (one test file, `studio/tests/check_all_screens_sweep_browser.ts`).

## Explainer
What changed: before the all-screens sweep opens any page, it checks that the Sample firm holds a booking. When it holds none, the firm's Owner books one through the product's own staff booking (the same service the demo seed uses), about a day ahead. The route `/front-office/bookings/:id` is still swept as five roles, never skipped.
Why: fix row ALL-SCREENS-SWEEP-BOOKING-SEED (Lead 3, 15 Dec 10:26 IST on #7186; also #7015). The sweep's only red was `/front-office/bookings/:id: an address to open (its Sample row)`.
What could break: nothing in the app (test-only). The sweep writes one Sample booking on its own throwaway copy, only when none exists.

## Cause (measured, not run order)
The Sample bookings come from PL-18 (`api/src/demo-bookings.ts`, run by the configured load that `cp1Family` calls). It writes the Owner's bookings for the office's **today** only: next quarter hour + 60 and + 150 minutes; a booking that would fall on the office's tomorrow is never written (its concept's rule M3). The office zone is America/Toronto. #7186's failing job started at 03:48 UTC = 22:48 in Toronto, so both bookings fell after midnight and neither was written. So the gap is the time of day (about 21:45 to 24:00 Toronto, 02:45 to 05:00 UTC), not the sweep being first in its part: each suite starts its own fresh copy (`isolated.sh … start` drops and recreates its database).

## Plan
1. In the sweep's setup (after the five sign-ins, before any route): if `select … from fo_booking … where f.key = 'sample-firm'` is empty, POST `/api/front-office/bookings` as the Owner (user-R) with PL-18's own inputs (`samples/demo-bookings.json`: the type `sample-free-consultation`, its host, the first lead's person), the type's first mode, `startsAt` = next quarter hour + 26 h, `bookAnyway` with the warnings PL-18 also accepts (never OVERLAP or CALENDAR_BUSY).
2. A check line either way: `setup: sample-firm holds a Sample booking … (PL-18's)` or `(none from PL-18 at this hour, so the Owner booked one)`. A refused booking FAILs there, by name, with the answer.
3. PL-18 itself is unchanged: "never a booking on tomorrow" stays its rule for the demo's Home.

## Done when
Done when: the sweep passes run first in a fresh part, twice, and passes at the hour that failed.
Mutation: tests/check_all_screens_sweep_browser.ts the setup booking removed -> with the server clock at 03:48 UTC, `/front-office/bookings/:id: an address to open (its Sample row)` fails (exit 1), the #7186 line.

## Checks
* **Reproduced on main's code** (the change stashed), server clock held at 2026-12-15 03:48 UTC (`faketime`, the clock ticks on; `LD_PRELOAD` passed as a server setting to `isolated.sh start`): `FAIL /front-office/bookings/:id: an address to open (its Sample row)`, 9/10, exit 1, `fo_booking` count 0. This is also the mutation above.
* **With the change, same clock:** the booking route alone, 10/10, exit 0 (setup PASS, the booking answered 201); then the **full sweep**: 800 visits (160 routes × 5 roles), page 484 · sign-in 291 · not-allowed 23 · not-found 2 · silent refusal 0 · error 0 · blank 0, no new finding, 10/10, exit 0.
* **Run first in a fresh part, twice:** `run-suites.sh --only "check_all_screens_sweep_browser.ts"` (its own fresh copy, the only suite): run 1 PASS 419 s 10/10; run 2 PASS 426 s 10/10 (real clock, after midnight Toronto, so PL-18's own bookings were there and setup said "PL-18's").
* `typecheck.mjs`: PASS, no new type errors (api 15 known, web 0).
* Not run here: the other suites (this PR changes no app code; the PR's checks run what it picks).

## Review findings, each answered once
A fresh reviewer (agent screen-reviewer, round 1) approved 4ba252ce28c2253f38418f04b986aa8804a8b3c2: 0 Blocker, 0 Important, 2 Nits. It re-checked the cause against the code and re-ran the booking route with the server clock at 03:48 UTC (10/10, exit 0, one SCHEDULED VIDEO booking written). Both Nits are listed here, not fixed, so the approved code stays as it is:
* **Nit, check_all_screens_sweep_browser.ts:105:** `timeZone: "America/Toronto"` is hard-coded where PL-18 reads the office zone from the feed. It is harmless today because the start time is about a day ahead and the warnings are accepted. Follow-up if the Sample office zone ever changes.
* **Nit, check_all_screens_sweep_browser.ts:100:** the zero-uuid stand-in when `typeId` is empty reads less clearly than a plain `typeId ? … : ""`. A missing type already fails the POST by name.

## Questions
None. Note for the tech lead: the same gap would hit any other check that reads PL-18's bookings late in Toronto's evening (e.g. Home's "Bookings today"); none failed in the runs seen, so no row is proposed.

Duplicate check: searched BACKLOG*.md (no ALL-SCREENS-SWEEP-BOOKING-SEED row yet: the Lead's comment on #7186 names it), open PRs (none touching check_all_screens_sweep_browser.ts), main's code at 6d8ee5fd8 (no booking set-up in the sweep) and qa/BUGS.md (none); none.
Docs read: none (no new library API).
Cost: US$0 (no model call; live AI off). Context share: about 25% of this session.
