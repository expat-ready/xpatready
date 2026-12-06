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

## Round 2 (diff only, `git diff ddbac5578..58b733861`, head `58b733861fc1f8b77e9e82543ebc2526068f7ad2`)

Reviewer: fresh Opus context, round 2, per root `REVIEW.md` and P-277 (only the diff since round 1 was read).

**0 Important, 1 Nit, 0 Pre-existing.** Journey score **8.5 / 10**, carried from round 1. I did not repeat the full journey because round 2 is diff only. The two things the diff changes in the journey, the words and the banner showing without a reload, were re-checked by the run below.

### What I ran
* Isolated copy `rev2_pf5sp3` on :4671 (`PLATFORM_IDENTITY=local`), built from the head:
  * `check_pf5sp3_hold_banner_browser.ts` with `JOURNEY_STRICT=1`: **13/13, exit 0** (H1 to H5).
  * `check_pf21s_complaints_browser.ts`: **120/120**.
* A mutation of my own, run in a throwaway worktree on :4672 and then removed: `useHoldSeen`'s effect switched off (`if (held && false)`). Result: **H5 FAIL, 12/13**. So H5 proves the round-1 Nit 3 fix and is not a test that always passes.

### Round 1 findings: is each answer true?
1. **Important 1 (the neighbour check failed; the body's suites line was a placeholder): fixed.** `tests/check_pf21s_complaints_browser.ts:469-470` now allows `GET /api/platform/billing/hold`, with PF-5s-p3 named in the comment and the label like the other frame reads. 120/120 on my copy. The body's Checks lines now hold real results. Root cause fixed, not a symptom.
2. **Nit 2 (a hold's 402 was retried): fixed.** `trial-banner.tsx:74` `noRetryOnHold = (n, e) => !isHoldError(e) && n < 1`. Any other error still gets the app default of one retry (`lib/api.ts:52` `retry: 1`). It is used on both of Home's reads (`home/home-page.tsx:50`, `tasks/home-section.tsx:14`).
3. **Nit 3 = breaker m1 (the banner lagged the hold): fixed for the direction that matters.** `useHoldSeen` (`trial-banner.tsx:77-80`) invalidates `HOLD_KEY(token)` in an effect keyed on the `held` boolean. It fires once each time a section's error becomes a hold. It cannot loop, because the banner query does not feed `error`. Both sections calling it at once is harmless: react-query cancels and replaces the duplicate refetch. Saving an address re-asks the banner (`saas/billing-page.tsx:130`). The PR body says plainly that a re-ask on every Plan and billing re-read was removed, because it made `check_pf16_plan_change_browser` BR-6 race more often, and that leaving a hold with a page open still waits up to a minute or a reload. A card or invoice payment goes through Stripe's page, and the return reloads the app, so I accept that.
   * **Hook order** in `tasks/home-section.tsx:14-18`: `useQuery` then `useHoldSeen` come before the early `return null`, so the hooks run in the same order on every render. The same is true in `home-page.tsx:50-52`.
4. **Breaker m2 (an address hold got the payment words): fixed.** `trial-banner.tsx` `HOLD_COPY` now reads:
   * for the Owner and Admin: "Most of the app is paused until billing is up to date. Plan and billing says what is needed."
   * for everyone else: "…Your firm's Owner or an Admin can sort it out in Plan and billing."

   Both are true for a payment hold and for an address hold. They are plain ExpatReady facts and name no duty (SA-2-38, the record-keeping notice on departure screens; H2's duty-word test passes). The 402's own `HOLD_WORDS` is left as it was. It is PF-5's file and outside this row, and the body puts it to the Lead as a possible row. That is correct scope.
5. **Breaker m3 (the "every staff page" claim): fixed in the body.** The Explainer now names the staff frame's pages, and Notes lists Leads, Pipeline, Web form, Clients and Cases as outside the row.

### Findings (round 2)
R2-1. **Nit. The doc comment says more than the code does.** Bug class: inaccurate comment.
  * `trial-banner.tsx:75-76` says `useHoldSeen` covers "Plan and billing after a change" and that the banner "never lags the hold … in either direction".
  * The code fires only when a section meets a hold's 402. Plan and billing re-asks only after an address save. Leaving a hold with a page open still waits up to a minute, as the PR body itself says.
  * Fix: "a section that meets a hold's 402 asks the banner again, so a hold that starts shows at once; leaving a hold shows after the cache (one minute) or a reload."

No other finding inside the diff. The H5 wait (`waitForTimeout(2_500)` against the app's 2 s `staleTime`) depends on that constant, but it is commented, and my run and the mutation both behaved as expected.

Reviewer: Approve 58b733861fc1f8b77e9e82543ebc2526068f7ad2

**Verdict: Approve** (no open Important; Nit R2-1 is optional.)

## Round 3: merge of main (`382a17baa1674dbe193aaf758f5cbf617fb873b0`)

Scope: only the merge was judged. It merges origin/main `ad77fe8202` into `624eaa386`, allowed by the Lead for QA-887 (P-933). This is not a full review, and I started no app copy. The builder runs this row's check and the complaints check on the merge.

**0 Important, 0 Nit, 0 Pre-existing.**

### (1) The merge is clean and leaves this PR's files alone
* `58b733861..624eaa386` changes only records: `product/qa/reviews/claude-screens-hold-banner.*` and this `review.md`.
* `comm -12 <(git diff --name-only d5cccb8e7 origin/main | sort) <(git diff --name-only d5cccb8e7 624eaa386 | sort)` returns nothing. So main and this PR share no file.
* `git diff --name-only 624eaa386 382a17baa1` shares no file with this PR's 17 files either.
* `git merge-tree --write-tree 624eaa386 ad77fe8202` gives tree `ae83b50cd15f…`. That is the same as `382a17baa1^{tree}`. So the merge commit is exactly the automatic merge: no conflict and no hand edit.

### (2) Does anything main brought in interact with this PR?
* **Frame, banners, Home, billing:** main changes none of these:
  * `frame.tsx`, `trial-banner.tsx`
  * `home/home-page.tsx`, `tasks/home-section.tsx`
  * `saas/billing-page.tsx`
  * `api/src/platform/billing/*`
  * `features/platform-billing-banner.ts`

  No line that main adds mentions `billing/hold` or the hold banner.
* **Shared code:** main changes `components/ui/controls.tsx`. `Dialog`'s `children` is now optional, and the body is not drawn when there is no children.
  * `billing-page.tsx:182` always passes children, so nothing changes there.
  * `frame.tsx`, `trial-banner.tsx`, `home-page.tsx` and `home-section.tsx` use only `Button`, `Field`, `Input` and `Notice`, which are unchanged.

  `account-sections.ts` gains a Calendar entry, which is navigation only.
* **New pages inside `PlatformFrame`:** main adds FO-3s5 My calendar (`my-calendar-page.tsx`). It mounts the frame, so it will show the hold banner like any other frame page. That is the row's intended behaviour.
* **Lists of the frame's allowed reads:** I checked every test that main changes or adds. None of them filters page requests against a list of the frame's reads:
  * fo3s5, fo4c, fo7s2, fo8f3, pf26s, pf4s, csw3 and the journeys `j_34`, `j_43`, `j_54`, `j_57`, `j_91`, `j_98`, `j_105`.
  * `check_fo8f3_offer_principal_browser.ts:155` counts only `GET …/clients/<id>/offer`.

  A wider search finds `j_90.ts`, `j_114.ts` and `check_pf16_banner_browser.ts`, which name the other frame reads but not `billing/hold`. These mention the reads in comments or wait for one read. None is an allow-list. Main does not change any of them. The only allow-list, `check_pf21s_complaints_browser.ts:469`, still lets `GET /api/platform/billing/hold` through after the merge.

No interaction found. Nit R2-1 is still optional, as in round 2.

Reviewer: Approve 382a17baa1674dbe193aaf758f5cbf617fb873b0

**Verdict: Approve** (no open Important.)
