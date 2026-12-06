# Review: PF-5s-p3 (hold banner on Home and Tasks for every staff member; Home loads on hold)

Reviewer: fresh Opus context, round 1, head `ddbac55782444d4d831e539d6a06f0df690a8a86` on `claude/screens-hold-banner`, diff `origin/main...ddbac5578`.
Rules: root `REVIEW.md` (wins), `.claude/skills/screen-review`, `.claude/skills/journey-test` (report: `journey-test-reviewer-2026-12-06.md` beside this file).

**1 Important, 2 Nit, 0 Pre-existing.** Journey score **8.5 / 10** (pass, no criterion at 0).
Verdict: **Ship after fixes** (Changes). Risky-path note (REVIEW.md §5): the PR adds a route that a firm on payment hold can still reach, so it touches permissions. The one Important must be fixed before Approve.

## What I ran (isolated copy `rev_pf5sp3` on :4661, `PLATFORM_IDENTITY=local`, built from the head)
* `tests/check_pf5sp3_hold_banner_browser.ts 4661 xr_studio_rev_pf5sp3` with `JOURNEY_STRICT=1`: **12/12 pass**.
* Neighbour `tests/check_pf21s_complaints_browser.ts 4661 xr_studio_rev_pf5sp3`: **119/120, 1 FAIL** (Important 1).
* A walk of my own as the Owner of the held Sample solo firm at 400, 512 (1024 at 200 % zoom) and 1024 px: keyboard only to "Go to Plan and billing", then Enter, then Plan and billing, then Tasks. I also timed Home on hold twice (Nit 1).

## Findings
1. **Important. A neighbour check now fails, and the PR body's neighbour line is an unfilled placeholder.** Bug class: weakened or broken check (frame request allowlist).
   `HoldBanner` is mounted in the frame (`web/src/modules/platform/frame.tsx:128`), so every staff page now calls `GET /api/platform/billing/hold`. `tests/check_pf21s_complaints_browser.ts:469` allows only the frame's known reads (`billing/banner`, `tasks/badge`, `platform/banner`). Output: `FAIL PF-21s: the pages call only PF-21's complaints routes … — ["GET /api/platform/billing/hold"]` (119/120).
   The PR body (`qa/reviews/claude-screens-hold-banner.pr-body.md:36`) still reads `Neighbour suites (…): NEIGHBOURS_RESULT`, so the change ships unverified against the suites that `frame.tsx` selects.
   Fix: add `&& x !== "GET /api/platform/billing/hold"` to that filter, and name PF-5s-p3 in the assertion's label and comment the way PF-16, PF-29f and PF-114 are named. Then run the frame's neighbour suites (or the PR's full check run) and replace the placeholder with the real result. Search the other suites for any further frame allowlist; I found only this one (`git grep "tasks/badge" -- tests acceptance`).
2. **Nit. A held firm's paused reads are retried.** Bug class: needless retry on a final answer.
   `home/home-page.tsx:50` and `tasks/home-section.tsx:303` keep the app default `retry: 1` (`web/src/lib/api.ts:52`). Each 402 PAYMENT_HOLD is asked twice: 4 answers on one Home load. "Needs you" shows its skeleton until about 1.75 s, while the banner is up at about 0.47 s (two runs). Fix: `retry: (n, e) => !isHoldError(e) && n < 1` on both queries.
3. **Nit. The banner can lag behind a payment for up to a minute.** Bug class: stale cache after a write.
   `trial-banner.tsx:353` caches `["pf", "billing-hold", token]` for 60 s, but Plan and billing's `reread` (`saas/billing-page.tsx:85`) refreshes only `["pf", "billing", …]`. When the Owner pays the open invoice on the page, the page updates but the "on hold" banner can stay until the cache runs out. Fix: also invalidate `["pf", "billing-hold", token]` in `reread`.

## Judged as asked
* **Is `@AnyStaff @HoldOpen` on `GET billing/hold` a safe widening?** Yes. `banner.ts:95-97` reads only the session's own firm (`s.firmId`) and returns one boolean, writing nothing. Any staff member of a held firm already learns the same fact from the 402 detail of every paused route (`billing/routes.ts:41`, `HOLD_WORDS`). The route carries `@AnyStaff` with its reason (`banner.ts:58`). The gate is otherwise unchanged: H1 proves `me/needs-you` still answers 402. The check fails if the route loses either decorator (Case Officer 403, or 402).
* **Words:** "Your firm's subscription is on hold. Most of the app is paused until a payment goes through." These match Plan and billing's own `PAYMENT_HOLD` tip (`saas/billing-contract.ts:37`). Staff without the billing key are told "Your firm's Owner or an Admin can add a card or pay the open invoice." They are plain words with ExpatReady's facts only. They name no regulator, no years and no duty, so they fit SA-2-38 (record-keeping notice on departure screens) and the 11 Oct "own facts only" rule. The trial banner answers `show: false` on hold, so the Owner never sees two banners.
* **402 handling:** "Needs you" shows a muted "Paused while your firm's subscription is on hold." only for `402` + `code: PAYMENT_HOLD` (`isHoldError`). Any other error still shows the danger notice with Try again. "My Tasks" draws nothing on hold. Both are correct.
* **Accessibility:** axe WCAG 2.2 A/AA shows 0 violations at 1024 and 1440 (H4). There is no sideways scroll at 400, 512 or 1024 (my walk). The link is reached by keyboard (6 Tabs at 400 px, 38 at 1024 px behind the side menu) and opens Plan and billing on Enter. The `Notice` is `role="status"` (warn tone), the same as the trial banner.
* **Does the check prove the Done-when lines?** Pass: yes. H1 and H2 cover both roles, Home's heading, the paused line and no "Could not load what needs you." Fail side: yes. H3 checks `held: false` and no banner on Home or Tasks. axe at 1024 and 1440: yes (H4). The PR's mutation (banner off, hold branch off, so H2 fails) is credible and matches the assertions.

## D1-D20 (one line each)
D1 Requirement fit 4: the row's three Done-when lines are met · D2 Data integrity 5: read only, firm-scoped · D3 Reuse 5: reuses `Notice`, the trial banner's link style and the billing tip's words · D4 Rule integrity N/A · D5 Stability 4: reload is safe; Nit 3 on staleness · D6 Freshness N/A · D7 AI trust N/A · D8 Orientation 5: banner above the page title on every staff page · D9 Flow 5: Owner gets the link, others are told whom to ask · D10 Language 5 · D11 Feedback and state 4: about 1.3 s of skeleton before "paused" (Nit 2) · D12 Visual 4: warn tone, team tokens · D13 Accessibility 5: axe clean, keyboard, 200 % zoom · D14 Team look 4 · D15 Speed 4 · D16 Testability 3: the new check is good, but it broke a neighbour check that was not run (Important 1) · D17 and D20: simulated only · D18 Provenance N/A · D19 Closure 4: the Owner can go from the banner to paying.

## BIC-01 to BIC-20 (EXPERIENCE.md §6)
N/A for all 20: §6 scores case screens, and this row changes the staff frame, Home and Tasks.

## Questions (left-out work, P-582)
* The Tasks page's own lists still end in "Could not load the tasks." on hold (PR Notes; my 1024 px walk shows skeletons first). The row asked only for the banner there. The Lead may want an X-row so they say "Paused" the way Home now does.

## What I could not check
A real screen reader (how the `role="status"` banner is announced on each page change). An intended user's unaided walk (D17, D20). `graph.mjs` was not run, because it rewrites `GRAPH.md` and I write only this folder; the PR states G1, G2, G4 and G5 are 0.

Reviewer: Changes ddbac55782444d4d831e539d6a06f0df690a8a86
