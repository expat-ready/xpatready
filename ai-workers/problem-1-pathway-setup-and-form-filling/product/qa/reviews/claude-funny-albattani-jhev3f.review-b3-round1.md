# R1.62 (PF-4ps, the client login portal) part (b3), Home and Case page: review round 1

PR #5491 (draft), branch claude/funny-albattani-jhev3f, head 5744c49055b98688b210e566c7b1a3d56e421395, base origin/main ae9a36f0d. Reviewer context: fresh (did not build). Rules used: root REVIEW.md, screen-review and journey-test skills, the 18 judgement rules.

**1 Important, 3 Nit, 1 Pre-existing**

**Verdict: Ship after fixes (Changes).** One open Important (I1): a paused client who moves around inside the portal sees "We couldn't load this" in place of BR-6's "Your access is paused".

## What I ran (isolated copies on :4481 and :4483, AI_LIVE=off, PLATFORM_IDENTITY=local, US$0; both copies stopped afterwards)
* `check_pf4ps_portal_home_browser.ts 4481 xr_studio_rvb3`: **47 passed, 0 failed**.
* `journeys/j_62.ts rvj62 4483`: **21/21 passed** (W1-W5, DW1, DW2; Clients A and B created through the app's own lead → prospect → client → "Open the case" path).
* My own walk as Client A, signing in through the portal's Sign in form, at 375 and 1440 px and at 512 px with deviceScaleFactor 2 (the same as 1024 px at 200 % zoom): Home settled 870 ms after Sign in. Focus lands on the h1. Tab goes from the h1 to the cards in order. The browser's Back button, a reload on a Case page and the Not found page all worked. No sideways scroll at any width. An Arabic update with a 300-character unbroken word renders `dir=auto` with no overflow.
* Touch list (concept §8): only the files named for (b3) changed; copy.ts, contract.ts and states.tsx are untouched. CI on the head: lint, guard, pr-rules and CodeQL green. The suite jobs were skipped because the PR is a draft, so the Done-when line "suites green in CI on the head" is not proved yet.

## Findings
**I1 Important: a paused (or firm-not-available) client is not shown BR-6's page on (b3)'s pages.** Bug class: session state swallowed as a generic error; the test only reloads.
* Where: `web/src/modules/portal/case-page.tsx:37-39` and `home-page.tsx:76-81`, `:142`, `:155`.
* What happens: `portalApi` keeps the session on `CLIENT_PAUSED` and `FIRM_NOT_AVAILABLE` (KEEPS_SESSION). Every other read failure on these pages draws `ReadFailed`, which reads "We couldn't load this. Try again.".
* Why the gate does not catch it: moving between Home and a Case page reuses the same `PortalGate` instance (same element type in the same place), so `/me` is not read again and the gate never draws the state.
* Repro on :4481:
  1. Client A signs in and waits 3 s on Home.
  2. The Owner suspends the client (`POST /api/platform/clients/:id/portal/suspend`).
  3. The client clicks a case card.
  4. The h1 reads "We couldn't load this" with the box "We couldn't load this. Try again." It still reads so after 2.8 s, and Try again fails every time.
  5. Only a full reload shows "Your access is paused".
* Concept BR-6 says `CLIENT_PAUSED` → the Paused page, never a misleading state. J-62 W5 passes only because it calls `c.goto`/`c.reload` (j_62.ts:183, :187).
* Fix, inside (b3)'s files: when a read's problem code is in `KEEPS_SESSION` (or `TITLES`), invalidate `["portal", firmKey, "me"]` so the gate redraws, or draw the gate's state. Add a fail check to `check_pf4ps_portal_home_browser.ts`: suspend, then an in-app card click and an in-app "Your cases" back click each show "Your access is paused".

**N1 Nit: the Not found tab title says "Your case".** Bug class: page title does not match the page (WCAG 2.4.2 Page Titled).
* Where: `routes.tsx:15`, `case-page.tsx:19`.
* The h1 reads "We can't find that case" but the tab reads "Your case · Sample immigration firm" (seen at 375 and 1440).
* Fix: give Not found its own tab title "We can't find that case · <firm>", or log it for a (b2) follow-up, since PortalFrame owns the title.

**N2 Nit: the Case page's "Stage" words live outside `HOME` and differ from Home's.** Bug class: copy not in one place.
* Where: `case-page.tsx:49`.
* The label "Stage" and "Not shown yet" are literals; Home says "Stage: not shown yet".
* Fix: move both into `HOME`.

**N3 Nit: the Case page's error state says the same thing twice.** Bug class: duplicated words.
* Where: `case-page.tsx:39`.
* The h1 "We couldn't load this" is followed by the box "We couldn't load this. Try again."
* Fix: use the box alone under a neutral h1, or the h1 with only the button.

**P1 Pre-existing: the graph tool (`product/tools/graph.mjs`, G3) lists the portal's POST routes as reached by no test.** Bug class: tool cannot see calls.
* The routes are sign-in, session end and activate, which the browser checks and J-62 do call. The tool does not recognise calls made through `portalApi`. Log it for the tools row; nothing to change here.

## BR fit (concept §3, §4)
* **BR-1 (own cases only): Met.** Four wrong ids each get a 404 and draw identical pages. Client B's number is in no answer. Cards open their Case page.
* **BR-2 (staff and portal sessions never mix): Met.** Every answer is kept under `["portal",…]`, and the pages call only `portalApi`.
* **BR-6 (session states): Not met on in-app navigation** (I1).
* **BR-7 ("Last update"): Met.**
  * `lastUpdate` is matched to `updates[].at`. Both come from `fo_client_update.created_at`, and the stream holds only delivered updates (`activity/service.ts:86-100`), so the match always succeeds on Home.
  * The firm-zone day is shown, not the browser's: 23:30 Toronto time reads 10 Mar.
  * A refused (suppressed) update and a sign-in do not move "Last update".
* **BR-8 (firm brand): Met.** The firm's colour and name are drawn on Home.
* **States:** loading (skeletons), empty, error with Try again, long text (folds after 6 lines, "Show all" with `aria-expanded`), 120-character title wraps: all Met.

## D1-D20 (one line each)
D1 Requirement fit: ½, BR-6 gap (I1). · D2 Data integrity: 1, three reads, nothing written. · D3 Reuse: 1, the (b2) frame and gate, the booking pages' brand. · D4 Rule integrity: ½ (I1). · D5 Stability and recovery: ½, Try again loops while paused. · D6 Freshness and governance: 1, `no-store` stream, refetch on focus. · D7 AI trust: N/A. · D8 Orientation: 1, back link and h1 focus. · D9 Flow of information: 1, cases, then updates. · D10 Language: 1, plain words. · D11 Feedback and state: ½ (I1). · D12 Visual quality: 1 (screenshots). · D13 Accessibility and responsive: 1, axe clean at 3 widths in 5 states, 200 % zoom. · D14 Looks like the team's product: 1, the booking-page frame. · D15 Speed: 1 (870 ms). · D16 Testability: 1, pass and fail per rule, 3 mutations caught. · D17 First-use intuitiveness: simulated only. · D18 Provenance: 1, each update shows its day and case or "General". · D19 End-to-end closure: 1 (J-62). · D20 Pain solved: simulated only.

## Scorecard (EXPERIENCE §6, BIC checks; case-side scope per concept §4c)
* **Met:**
  * BIC-01: the firm comes from the link, never typed.
  * BIC-04: no optional field.
  * BIC-08: each case is a card with its stage and status.
  * BIC-11: one primary action per state.
  * BIC-13: the summary and the field use the same words.
  * BIC-14: nothing needed to act is in a tooltip.
  * BIC-19: no inputs and no red outside errors.
  * BIC-20: keyboard walk, 200 % zoom and plain words.
* **Partly:** BIC-18 (every state in §4), because the paused state is missed on in-app navigation (I1).
* **N/A (no questions, facts, documents, tasks or AI on these pages):** BIC-02, -03, -05, -06, -07, -09, -10, -12, -15, -16, -17.
* **UXL checks:** UXL-05 (Sign out top right), UXL-07 (case number chunked), UXL-09 (44 px targets at 375) and UXL-10 (no sideways scroll at 375) are all Met.

## Journey test (reviewer role; the one journey score for this check)
Journeys walked:
* J1, main path: J-62 W1-W5.
* J2: sign in, Home, a card, back, browser Back, reload a Case page.
* J3: Not found for an id with markup, plus the four ids in the check.
* J4, empty and error: from the check.
* J5, a long RTL update at 375 px.
* J6, break: suspend mid-session, then navigate (I1).

Score, each 0, ½ or 1:

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J-62 21/21 |
| Next step obvious | 1 | |
| Plain words | 1 | |
| Feedback and state | ½ | I1 |
| Correct data | 1 | API and stream read underneath |
| Error recovery | ½ | Try again loops while paused (I1) |
| Accessibility and screen sizes | 1 | |
| Speed | 1 | |
| Visual quality | 1 | |
| Trust and sources | 1 | each update shows its day and case or "General" |

**Journey score 9/10: pass** (8 or more and no 0). Fixing I1 lifts both ½ scores.

## Questions (left-out work, P-582 (anything a PR leaves out is named for the Lead))
* The Case page's opened and closed day uses the device's time zone (`case-page.tsx:51`), because `/api/portal/cases` sends instants. The PR names this gap. Add a follow-up row to make it the firm's day.
* `states.tsx` `SignedInLanding` is no longer routed: a tidy row for (b2)'s file.
* "Completes: R1.62": I agree with the builder's recommendation (yes; PF-4pm is R1.62-later per P-916). The Lead decides.

## What I could not check
* A real screen reader, and an intended client walking it unaided (D17 and D20 stay with the founder).
* The CI suites on the head (skipped while the PR is a draft).
* The team's client app (not in this clone).

Verdict: Changes 5744c49055b98688b210e566c7b1a3d56e421395
