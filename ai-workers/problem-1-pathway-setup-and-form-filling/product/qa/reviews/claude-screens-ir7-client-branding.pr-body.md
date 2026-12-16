screens: IR-7 part A — the signing page wears the firm's brand and shows "What you are signing" before "Send me a code"

**IR-7 part A (Lead 48, Lead 49; second track, investor-ready rows; brief `product/design/second-track-IR-rows-2026-12-07.md` line 71), screens lane.** Concept `product/screens/IR-7/concept.md` (r2, approved by Lead 49 after an independent challenger, P-939, P-223 (4)). No migration, no schema change, no shared contract changed, nothing in `api/src/person-link*.ts`, `features/case-firm-door.ts`, `prisma/**`, `deploy/**`, identity, billing or Stripe. Live AI off, US$0. Part B (the other client pages, `/link`) is a separate later PR: it waits on #5534 and IR-1.

## Explainer
What changed: the public signing page `/sign/:token` now carries the sending firm's brand (banner, logo beside the name, tagline, its colour on the header's rule and the primary button, its favicon; ExpatReady's neutral `#1f4e79` when none is set or the stored colour no longer passes 4.5:1). On a waiting retainer link, a "What you are signing" block (the representative's name and licensing body, the fees with their total, the version, the sent and open-until dates) shows above "Send me a code". The licence number shows only once the browser holds a live door session (the right code, or consent when the firm has the code off). Expired and ended links keep the brand; an unknown link shows no brand and no firm.
Why: IR-7 (investor-ready audit): the client could not tell who sent the link or what they were about to sign before asking for a code.
What could break: the door's answer gains `brand` (every state) and `summary` (waiting only); FO-6cs's page and the booking pages' brand read share `publicBrandOf` (pf13c and fo6cs re-run green).

## Plan and choices
1. **One brand reader.** `api/src/platform/branding/images.ts` `publicBrandOf(db, base, firm)` and `NEUTRAL_BRAND`; `publicBranding` (booking pages) calls the same reader. The door reads it from the firm the token names (never a key from the address), without `publicFirm`; on any error, the neutral brand.
2. **The summary is the sent version's** (`fo_retainer_version.merge_values` by the request's `documentVersionId`): representative, licensing body, fees and `fees.total` as held at send; a fee with no amount answers `null` ("Amount not stated"); no page count (not stored).
3. **Licence number after the session.** `state(token, cookies)` passes the door's own `liveSession(f, cookies, codeRequired)`; the page re-reads the state once the session starts.
4. **Web.** `SignFrame({ firm, brand })` reuses the booking pages' `BrandImage`, `brandStyle`, `samePath`, `useFavicon` (read only); `WhatYouSign` in `sign-page.tsx`; the brand is kept across ended views.

## Challenge findings and the r2 change that answers each (Lead 49 (2))
| # | Finding (`product/screens/IR-7/challenge.md`) | r2 answer (`concept.md`) | Built |
|---|---|---|---|
| B1 | The licence number before the code breaks AG-1-31 and FO-6-4 rule 2; the conflict was routed to the tech lead, not the founder | BR-6: licence only with a live door session; §6 three licence test lines; §7 question to the founder | `door.ts` `summary(f, live)`; BR-6 four lines in `check_ir7_door_brand`; CB-2/CB-3 in the browser |
| M1 | BR-2's "as printed" premise is false: merge values hold the representative's facts whether or not the template prints them | BR-2 "held with the sent version" | BR-2 pass and fail (credential changed after send → unchanged) |
| M2 | Fees before the code go beyond the email and FO-6cs's recorded answer, unstated | BR-1 gate; §7 question | Fees before the code: the founder's decision (below) |
| M3 | Part B cannot draw the firm header without touching the Studio frame | §7 part B note; touch list B | Part B not in this PR; `components/frame.tsx` untouched |
| m1 | BR-8's wording against the facts | BR-9 | BR-9 line (firm key only inside image links) |
| m2 | Firm status | BR-7 (no `publicFirm`), BR-7 test, §4 suspended-firm state | `publicBrandOf` without `publicFirm`; BR-7 lines |
| m3 | Two sources for the fees | BR-3, §2 Masters | Fees and total only from `merge_values`; BR-3 lines |
| m4 | Cost per poll | §4 Polling | Brand and summary kept from the first answer; one re-read for the licence |
| m5 | The step indicator is outside the row | Stepper dropped (§4, §6b) | Not built |
| m6 | Brief lines missing | Definition of ready (Mutation, Breaker) | Mutation and breaker below |
| m7 | The footer copy is a dead end | §4 footer, §5 | Footer "Reply to <firm>'s email." only when there is a firm |

## Done when; stop after 3 tries on any step
* `tests/check_ir7_client_brand_browser.ts` shows the logo, the brand colour on the rule and "Send me a code", and the summary above it at 375, 1024 and 1440 px; no licence before the code, the licence after it; expired keeps the brand, unknown shows none; neutral colour with no brand; axe clean, no sideways scroll, keyboard reaches "Send me a code"; the dates in the browser's own zone (CB-6); a firm on payment hold shows no broken image (CB-7); a 64-letter unbroken name scrolls nothing at 320 px (CB-8) → 35/35.
* `tests/check_ir7_door_brand.ts` green, a pass and a fail per BR-1 … BR-10 → 22/22.
Mutation: the `liveSession` gate on `licenceNumber` removed in `api/src/front-office/signing/door.ts` -> `tests/check_ir7_door_brand.ts` fails (run here: 18/21, the three BR-6 fail lines "code on, no session cookie", "a made-up session cookie", "code off, before consent" red); restored.

## Checks and results
* `check_ir7_door_brand.ts 4617 xr_studio_screens_ir7` (isolated copy, `PLATFORM_IDENTITY=local`): 22/22. `check_ir7_client_brand_browser.ts`: 35/35, twice in a row (after the CB-5 keyboard walk waits for the step to draw).
* Neighbours on the same copy: `check_fo6cs_signing_page_browser.ts` 86/86 (again after round 1's fixes), `check_fo6_door.ts` 42/42, `check_pf13c_booking_brand_browser.ts` 28/28.
* `typecheck.mjs`: no new type errors (15 known on main). `eslint` on the changed files: clean (two errors in `signing/service.ts`, unchanged from main, not this PR's). `graph.mjs --check`: exit 0. `count-any.mjs`: 413 (baseline 433).
* Module cards: rows `api/src/front-office/MODULE.rows/IR-7.md`, `api/src/platform/MODULE.rows/IR-7.md`, `web/src/MODULE.rows/IR-7.md`. (`module-cards.py` also reports `api/src/MODULE.cases.md` at 41 lines: on main already, not this PR's.)
* Walk at 1440 px (P-352): a sent retainer link → the branded page with the summary → Send me a code → the code → consent shows the licence number; screenshots in `product/screens/IR-7/screenshots/` (local).

Duplicate check: no open PR names IR-7 (search `IR-7`, 7 Dec 14:xx IST; Lead 48's read 13:3x IST); main has no brand on `/sign/:token`.
Docs read: none (no new library API).

On the demo: send a retainer from a firm with a brand set, then open the emailed `/sign/<token>` link.
Cost: US$0 (no model call, no vendor call, no live mail).

## Founder's decision (concept §7; 7 Dec 15:2x IST, via Lead 50; the Lead records it in DECISIONS)
What may the signing page show before the client enters the emailed code? The founder chose the recommended option, final: firm, document, version, dates, the representative's name and licensing body, and the fees before the code; the licence number only after the code (or after consent when the firm has the code off). Built to it: `door.ts` `summary()` answers `licenceNumber` only with a live door session (BR-6), proven by the four BR-6 lines and the mutation above.

## Reviews
Round 1 at ef4ae7e229 (`product/screens/IR-7/review.md`, fresh reviewer on Opus; `break-report.md`, breaker at 4ba8ebd77b, the same code): reviewer Changes (2 Important, 2 Nit, 1 Pre-existing; journey 9.5/10), breaker no Blocker or Major (3 Minor). Answered in e2f3fcdfae:
* I1 (reviewer) and m2 (breaker): "Sent" and "Open until" were UTC dates, a day late in the evening west of UTC. The door now answers `sentAt` and `expiresAt` as full times; the page shows them in the browser's own zone ("7 Dec 2026"). CB-6 opens the page in UTC+14 and UTC-11: each shows its own day, and the two never match.
* I2: three named states had no test. Added: BR-1 fail (a waiting consultation link answers `summary: null`, with the brand) and CB-7 (BR-7: the firm on payment hold, its logo link 404, no broken image). Known gap: no fault-injection line for a failed brand read (the `catch` in `brand()` answering the neutral brand); the breaker's corrupt stored settings answered the neutral colour, never a 500.
* N1 (no "From" line in the summary): not added; the firm's name is in the header and the heading. N2 ("Dec 7, 2026" for "7 Dec 2026"): fixed with I1.
* P1 (pre-existing on main): `resume` asks `/session` before any session exists, so a first open logs 401s in the console. Not this row's; for a later row.
* m1 (breaker): the footer scrolled sideways at 320 px with a 64-letter unbroken firm name: it wraps now (CB-8). m3: a large amount squeezed the fee columns at 320 px: amounts and the total wrap below `sm` (no line; visual).
Round 2 at e2f3fcdfae (diff-only, the same reviewer; `review.md` "Round 2"): Approve. Both Important fixed at the root; door 22/22 and browser 35/35 re-run on the reviewer's own copy. The tail after e2f3fcdfae is records only (this body and the review file).

Reviewer: Approve e2f3fcdfae0513e9cde414b663f747dd6649430b
