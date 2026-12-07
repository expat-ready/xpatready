# R1.62 (PF-4ps, the client login portal) part (b3), Home and Case page: review round 2 (diff only)

PR #5491 (draft), branch claude/funny-albattani-jhev3f, head b9782dfd12030804e016b20cbd12061d6aaed7b4. Round 1 was on 5744c49055b98688b210e566c7b1a3d56e421395 (review-b3-round1.md). Per REVIEW.md §6 (P-277), I read only `git diff 5744c490..b9782dfd`: 4 files, +69 / -22 (home-page.tsx, case-page.tsx, routes.tsx and the browser check). Reviewer context: the same reviewer as round 1, not the builder.

**0 Important, 1 Nit, 1 Pre-existing** (the Pre-existing one is P1 from round 1, still open and not raised again)

## Round-1 findings: status
* **I1 Important (a paused client moving inside the portal saw "We couldn't load this"): Fixed, at the root cause.**
  * The fix: `ReadFailed` (`home-page.tsx:86-88`) treats a `KEEPS_SESSION` code (CLIENT_PAUSED, FIRM_NOT_AVAILABLE) as a session state, not a failed read. It invalidates the gate's `["portal", firmKey, "me"]` query and draws Loading.
  * Why this works: the server's one guard (`client-identity/service.ts` `authenticate`) answers /me with the same code. In TanStack Query v5 a failed refetch sets `isError` even while old data is kept, and `PortalGate` checks `isError` before it draws its children (`states.tsx:58`). So the gate draws BR-6's page whichever page the client moved to.
  * Every (b3) read goes through `ReadFailed`: the cases and stream reads on Home, and the case and stream reads on the Case page.
  * Two new fail checks cover it (a card click and the "Your cases" link after a suspend). The builder reports both fail with the fix removed.
* **N1 Nit (tab title on Not found): Fixed.** Seen in my walk:
  * The tab reads "We can't find that case · Sample immigration firm".
  * After "Go to your cases" it reads "Your cases · …".
  * After the browser's Back it reads "We can't find that case · …" again.
  * The restore on unmount takes the frame's title: Not found mounts only after the case read fails, a commit after the frame's effect has run.
* **N2 Nit ("Stage" copy outside HOME): Fixed** (`HOME.stageLabel`, `HOME.stageNotShown`).
* **N3 Nit (the error said the same thing twice): Fixed.** The h1 is now "Your case" and the box holds the one sentence.
* **P1 Pre-existing (graph.mjs cannot see portalApi calls):** unchanged and outside this diff, so it is not raised again.
* **Breaker items fixed in this diff, checked:**
  * Minor 1: the catch-all route `/portal/:firmKey/*` draws the portal's own "We can't find that page" behind PortalGate. React Router ranks the static `sign-in`, `forgot-password`, `activate/:token` and `cases/:id` above the splat. No other module mounts under `/portal/`, so the catch-all takes away no page.
  * Minor 3: Try again moves focus to the section heading (tabIndex -1).
  * Nit 3: the back arrow is aria-hidden.

## New findings (inside the diff only)
**N4 Nit: if the gate's /me succeeds after a section read answered CLIENT_PAUSED or FIRM_NOT_AVAILABLE, that section shows a loading skeleton with no way out.** Bug class: stuck loading state.
* Where: `web/src/modules/portal/home-page.tsx:86-88`.
* What happens: `ReadFailed` draws `Loading` for as long as the read's error holds a session code. Nothing reads that query again when /me comes back OK.
* Repro: route `/api/portal/cases` to answer 401 CLIENT_PAUSED while /me is fine. The cases section stayed `data-portal-cases="error"`, with a skeleton and no Try again, for 6 s and more.
* When it can happen: only in a race, because one guard answers both reads. The firm switches `portal.read` off, the read fails, and the firm switches it back on before /me is read. (An unsuspend ends the sessions, so /me then answers SESSION_ENDED and the client goes to Sign in, not into this state.) It is rare, so this is not blocking.
* Fix: once the invalidation settles, call `retry()` if the gate still has data. For example: `qc.invalidateQueries(...).then(() => { if (!qc.getQueryState(["portal", firmKey, "me", token])?.error) retry(); })`. Or fall back to the normal "We couldn't load this. Try again." box after the /me read.

## What I ran (isolated copies on :4491 only, AI_LIVE=off, PLATFORM_IDENTITY=local, US$0; both copies stopped afterwards)
* `check_pf4ps_portal_home_browser.ts 4491 xr_studio_rvb3b`: **52 passed, 0 failed**. This includes the two new BR-6 fail checks, the catch-all check and the focus-on-Try-again check.
* `journeys/j_62.ts rvj62b 4491`, on a fresh copy started with PROSPECT_WON_POLL_MS=500: **21/21 passed**.
* My own walk (a scratch script outside the repository, built on the check's fixture):
  * Client B, 375 px: Home settles, wait 3 s, the Owner suspends, then a card click. "Your access is paused" showed in 122 ms. The tab title and focus moved to that h1. There was Sign out and no Try again loop. The browser's Back while paused still showed Paused.
  * Client A, 1440 px, on a Case page: suspend, then an in-app move to another case (pushState + popstate). It showed Paused.
  * `/portal/sample-firm/nope` signed in showed "We can't find that page", with the tab "We can't find that page · Sample immigration firm" and focus on the h1.
  * Signed out, the same address went to Sign in. `/sign-in` and `/forgot-password` still draw their own pages (not the catch-all). An unknown firm's `/nope` went to Sign in.
  * No page errors.
  * Not proved by my walk: whether a window-focus refetch on the Case page shows Paused. My synthetic focus or visibilitychange event did not trigger a refetch in headless Chromium, so that check says nothing either way. The focus refetch is (b2)'s gate, outside this diff, so I raise nothing on it.
* CI on the head: lint, guard and pr-rules are green; CodeQL was still running. The suite jobs are skipped while the PR is a draft. As in round 1, "suites green in CI on the head" is not yet proved by CI.

## Journey test (reviewer role; the one journey score for this check)
Journeys walked:
* J1: J-62 W1-W5, DW1 and DW2 (21/21).
* J6, the round-1 break: suspend mid-session, then move inside the portal by card, by "Your cases" and by Back. Now Paused each time.
* J3: Not found and the new catch-all, with their tab titles and keyboard focus.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J-62 21/21 |
| Next step obvious | 1 | Paused has Sign out; Not found has "Go to your cases" |
| Plain words | 1 | N3 fixed |
| Feedback and state | 1 | I1 fixed (N4 is a narrow race only) |
| Correct data | 1 | |
| Error recovery | 1 | Try again keeps focus; no loop while paused |
| Accessibility and screen sizes | 1 | axe clean on the head's check; focus on the h1 or heading |
| Speed | 1 | Paused in 122 ms after the click |
| Visual quality | 1 | |
| Trust and sources | 1 | |

**Journey score 10/10: pass.**

## Questions (left-out work, P-582: anything a PR leaves out is named for the Lead)
The builder named these, and I agree they sit outside (b3)'s touch list. Each needs a follow-up row:
* Breaker Minor 2 and Nit 1: `workspace.tsx` decodes portal paths. A malformed %-escape gives a blank page, and the staff workspace keeps the portal path in sessionStorage.
* Breaker Minor 4 and round 1's Question: the Case page's opened and closed day is shown in the device's time zone.
* Breaker Nit 2: a 20,000-character id gets the server's 431.
* P1: graph.mjs cannot see calls made through `portalApi`.
* New (N4): the stuck-skeleton race above, if it is not fixed in this PR.

## What I could not check
* A real screen reader.
* The CI suites on the head (the PR is a draft).
* A window-focus refetch in headless Chromium (see above).

Verdict: Approve b9782dfd12030804e016b20cbd12061d6aaed7b4
