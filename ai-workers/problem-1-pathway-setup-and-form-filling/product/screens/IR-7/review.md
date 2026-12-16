# IR-7 part A: review (fresh reviewer, round 1, head ef4ae7e229f03d812dcea5b219126530b1df7bed)

**2 Important, 2 Nit, 1 Pre-existing.** Verdict: **Ship after fixes** (Changes). Read against concept r2 (Lead 49), challenge.md, REVIEW.md, the judgement rules. Diff `origin/main...HEAD`, prototype only. Not a risky PR under REVIEW.md §5 (no money, schema or CI change), but a breaker: an unauthenticated route now answers more.

## What I ran (own isolated copy ir7rev on :4631, never :4400; US$0, live AI off, no priced button)
* `check_ir7_door_brand` 21/21. `check_ir7_client_brand_browser` (JOURNEY_STRICT=1) 30/30, no page error.
* My own walk (Playwright, script removed after): keyboard only at 1024 px (code on): Tab reaches "Send me a code" then "Decline to sign", focus moves to the step heading, Tab to the code field, the right code shows "Licence R700777 (Sample)"; reload keeps it (the cookie reaches the GET). 200 % zoom (512 CSS px at 2x): no sideways scroll. Decline: the "declined" page keeps the rule colour and logo. First view with the summary in 375-380 ms. Screenshots: `/tmp/claude-0/s/078576719907/scratchpad/shots/` (1024-waiting, 1024-after-code, 1024-after-reload, zoom200, 1440-waiting, declined).
* Graph (P-86, the screen graph check): G1, G2, G4, G5 0. G3 lists the door's POST routes, but only because the tests build the paths at run time, so the graph cannot see them. Not a finding.

## Issues, ranked
1. **Important (Must). Time-zone date shift: "Sent" and "Open until" are UTC dates.** `api/src/front-office/signing/door.ts:250` answers `sentAt/expiresAt.toISOString().slice(0, 10)`, and `sign-page.tsx:394` `day()` prints them with no zone. `expiresAt` is an instant (`signing/service.ts:89`, now + 14 days). Example: a firm in Toronto sends at 21:00 on 7 Dec (02:00 UTC on 8 Dec). The page says "Sent Dec 8 · Open until Dec 22", but the link ends at 21:00 Toronto time on 21 Dec, so the client is told a closing date one day late. (I could not show it live: the `fo_signature_request` trigger refuses to edit `sent_at`. The evidence is the code path above.) **Fix:** answer the two instants as full ISO times and format them in the browser's own zone, as the other `day()` helpers do (`saas/billing-contract.ts:43`). Add a test line with `expires_at` near midnight UTC.
2. **Important (Must). Missing named test: concept §6 states have no test.** `tests/check_ir7_door_brand.ts` has no line for (a) "BR-7 non-active firm → no broken image" (named in concept §6), (b) BR-1/BR-10 "consultation or other document → `summary: null`" (its header at line 3 promises it), or (c) BR-8 "a failed brand read answers the neutral brand, never a 500" (`door.ts` `brand()` catch). If someone removed the `documentKind !== "RETAINER"` guard or the `catch`, no test would fail. **Fix:** add (a) suspend the firm, open the link, the logo URL answers 404 and the browser page shows no `[data-brand-logo]`; (b) a consultation-agreement link answers `summary: null` and the page has no `[data-sign-summary]`; (c) if a fault cannot be injected, say so in the PR as a known gap.
3. **Nit. Missing "From" line in the card.** Concept §4 recommends "From · Representative …" and §5 lists the word "From". `WhatYouSign` (`sign-page.tsx:402-437`) has no "From". The firm is named in the header and the H1, so a client loses nothing. Add the line, or record the choice in build-notes.
4. **Nit. Date wording differs from the concept.** The concept writes "Sent 7 Dec 2026"; the page shows "Sent Dec 7, 2026" (`en-CA` with `month: "short"` gives month first, `sign-page.tsx:396`). Pick one and match the concept or the house form. Can go with fix 1.
5. **Pre-existing. A first open logs console 401s.** `sign-page.tsx:57` `resume` probes `/session` before any session exists, so each first open logs "Failed to load resource: 401". With a console-error listener, JOURNEY_STRICT (the strict journey check, LR-125) would count these. Seen in my walk. The probe is on main; log a later row.

Checked and held: the BR-6 licence gate is on the server (`liveSession`, code on needs the code-started session, a forged cookie answers null); BR-2 frozen at send (a credential edit after the send changes nothing); BR-5 no client data or id; BR-7 brand from the token's firm only, with `publicBranding` refactored to the same reader (same shape); BR-9 key only in image links; BR-10 404 carries no brand; decline and ended views keep the brand (`setView` wrapper); polls do not change the brand or summary; no migration, no per-row requests.

## D1-D20 (0-2)
D1 2 every BR present (gaps are test-side, #2) · D2 2 read-only, no writes · D3 2 one `publicBrandOf` for both reads, `booking-public/brand` reused · D4 2 null values left out, partial total worded · D5 2 reload keeps the licence; decline keeps the brand · D6 N/A · D7 N/A no AI · D8 2 firm logo, name and H1 say whose page · D9 2 summary then one primary · D10 2 plain words (#4 aside) · D11 2 loading skeleton, ended states · D12 2 brand rule, primary and focus in the firm colour, neutral fallback · D13 2 axe clean at 375/1024/1440, keyboard, 200 % · D14 2 same tokens and controls as FO-6cs (the signing page build) · D15 2 under 400 ms; about 9 small reads per poll, accepted in concept §4 · D16 1 #2 · D17 simulated only · D18 1 dates may mislead (#1); facts from the sent version · D19 2 the code, then the licence, then consent, then the frame, in one flow · D20 simulated only.

## BIC (EXPERIENCE §6; client page: concept 4c makes the rest N/A)
| Check | Result | Evidence |
|---|---|---|
| BIC-11 one primary per panel | Met | 1024-waiting: "Send me a code" the only filled button; "Continue to sign" after the code |
| BIC-19 low load by layout | Met | one heading per panel, no inputs before the code, no ids (`check_ir7_door_brand` BR-5) |
| BIC-20 accessible, keyboard | Met | keyboard walk above; zoom200 no sideways scroll; axe 0 serious/critical on 7 states |
| All other BIC | N/A | client-side page (concept 4c) |

## Journey test (reviewer role; scored per journey-test §6)
Journeys: J1 client, code on, reads the summary, sends a code, enters it, sees the licence (main, keyboard, 1024). J2 the same at 200 % zoom and 375. J3 reload after the code. J4 decline, the brand stays. J5 expired link. J6 unknown link (no brand). J7 firm with no brand (neutral). J8 code off, licence after consent (API). All held, except the date issue (#1).
| Criterion | Score | Evidence |
|---|---|---|
| task completed | 1 | J1 to J8 |
| next step obvious | 1 | one primary per step |
| plain words | 1 | "What you are signing", "Amount not stated" |
| feedback and state | 1 | skeleton, step list, ended sentences |
| correct data | ½ | UTC dates (#1) |
| error recovery | 1 | reload keeps the session; wrong code shows no licence |
| accessibility and sizes | 1 | axe, keyboard, 375/1024/1440, 200 % |
| speed | 1 | 380 ms to the summary |
| visual quality | 1 | screenshots |
| trust and sources | 1 | the sent version's own facts; licence only after the code |
**Score 9.5/10: pass.** To raise it: fix #1. The report is kept in this file because the brief allowed one file.

## Could not check
A real screen reader; an unaided walk by an intended client (D17, D20 stay with the founder); a suspended firm live (#2a); the UTC shift live (trigger, #1); mutation re-run (the builder reports that removing the `liveSession` gate turns 3 BR-6 lines red; the lines read as written would fail).

Reviewer: Changes ef4ae7e229f03d812dcea5b219126530b1df7bed
Verdict: Changes ef4ae7e229f03d812dcea5b219126530b1df7bed

## Round 2 (diff only: `git diff b634398bd9 e2f3fcdfae -- …/prototype`, REVIEW.md §6)
**0 Important, 0 Nit, 0 Pre-existing new.** I reran both checks on my own isolated copy ir7rev (:4631, stopped afterwards): `check_ir7_door_brand` 22/22 and `check_ir7_client_brand_browser` 35/35 with JOURNEY_STRICT=1.
* **#1 time-zone date shift: fixed at the root cause.** The door now answers the full ISO times (`door.ts:250`) and the contract checks them with `z.string().datetime()`. The page's `when()` prints them in the browser's own zone, as "7 Dec 2026". The fee's `dueOn` is a plain date, so it keeps the UTC `day()`. CB-6 shows the same moments as Kiritimati "Sent 7 Dec · Open until 21 Dec" and Pago Pago "Sent 6 Dec · Open until 20 Dec". Round 1's UTC string would have printed the same day in both zones and failed the fail line.
* **#2 missing named test: fixed.** There is now a BR-1 fail line for a consultation link: it answers `summary: null` and keeps the brand. CB-7 puts the firm on payment hold: the logo answers 404, the page shows 0 broken images and the header keeps the firm's colour. The failed-brand-read `catch` has no fault injection; it is named as a known gap in the PR, and I accept that reason under REVIEW.md §5.
* **#3 (Nit, no "From" line):** left as is, as allowed. **#4 (Nit, date wording):** fixed with #1, now "7 Dec 2026". **Breaker extras inside this diff:** the footer and fee amounts now wrap (`frame.tsx:42`, `sign-page.tsx:436-440`). CB-8 passes at 320 px with a 64-letter name. Nothing new found.

Reviewer: Approve e2f3fcdfae0513e9cde414b663f747dd6649430b
