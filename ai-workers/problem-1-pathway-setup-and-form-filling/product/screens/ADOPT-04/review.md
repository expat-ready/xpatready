# ADOPT-04 review, round 1: code split per route, with a check on the chunks (CR-869)

PR #6866 · branch `claude/youthful-faraday-ramgvn` · head `10cd2f40edec2a9e98b3b682d64137bfd8da171a` · base `e742f4043f` · reviewer: a fresh context that did not build it, 13 Dec.
Read: root `REVIEW.md`, `rules/review-judgement-rules.md`, BACKLOG ADOPT-04 (line 1533) and the common ADOPT line (1520), `git diff origin/main...HEAD` (11 files). Not a risky PR (no money logic, permissions, schema, CI or merge rules: `client-money/routes.tsx` changes only how its pages are imported).

**4 Important, 1 Nit, 1 Pre-existing**

## What I ran (my own isolated copy on :4446, the screens range; never :4400; stopped at the end)
| Run | Result |
|---|---|
| `npx tsx tests/check_adopt04_chunks.ts` | exit 0 (94 staff, 6 portal, 19 public lazy pages; portal first load 716.1 kB / gzip 223.0 kB, matches the PR) |
| Builder's mutation: `import "@/modules/front-office/sales/leads-page";` in `portal/home-page.tsx` | exit 1, names the leads page and the staff frame; restored |
| **My mutation:** `App.tsx` `StructurePage` imported eagerly (`import { StructurePage } from "@/pages/structure"`) | **exit 0** while the portal's first load grows 716.1 → 796.2 kB (finding 1); restored |
| My mutation: `front-office/routes.tsx` `LeadsPage` eager | exit 1, but only because the leads page drags `platform/frame.tsx` (a lazy "page") into the entry, not because of the leads page |
| `check_bk3_frame_browser.cjs` · `check_pf4ps_portal_home_browser.ts` · `check_pf1_module_routes.ts` · `check_adopt03_error_boundary_browser.ts` | 431/431 · 52/52 · 28/28 · 88/88, each on a fresh copy, exit 0 |
| `check_pf30s_find_box_browser.ts` on this branch, then on **origin/main's** `web/src` (single 4-file build, fresh copy) | 95/98 both times, the same three "F12 r5-2 placeholder is not cut off" at 768/850/1024 px: the builder's "unchanged" claim holds (P1) |
| Builder's scratch walk (`adopt04_walk.ts`, copied in, run, deleted) | 55/55 |
| My probe: `/home` → click "Leads" with the leads chunk held 400 ms; then with the chunk aborted | header 1→**0**, nav 11→**0**, only the skeleton (screenshot `/tmp/claude-0/s/076557990332/scratchpad/rv-held-nav.png`); aborted: `[data-error-page]` "This page could not be shown", header 0 |

## Findings
1. **Important: the chunk check passes when a staff page is imported eagerly** (bug class: test proves nothing / false pass). `tests/check_adopt04_chunks.ts:61-70` builds the page list only from `lazyPage(() => import("…"))` text, and `:93` checks only those pages. A staff page imported the old way (a plain `import` in a `routes.tsx` or `App.tsx`) is in no list, lands in the entry chunk that every portal and public visitor downloads, and the check exits 0 (my StructurePage mutation, above). That is the most likely regression, because `web/src/modules/README.md:6-9` (the "how to add a module" page) still teaches eager page imports. The same blind spot covers a page written with single quotes, and a new public page left off the hand list `PUBLIC_PAGES` (`:32`), which then counts as staff and is never checked. Fix: add a second rule that does not depend on how the page was written. One way is to fail when the entry chunk's module list holds any file under `src/pages/`, `src/runtime/` or `src/modules/**` beyond a short named allowlist (the seam's `routes.tsx` files, `contract.ts`, `session.ts`, `portal/copy.ts`, `front-door/root*.ts(x)`, `claims.ts`, `target.ts`, `front-door-page.tsx`, `pages/workspace/setup-rail.tsx`). Another is to refuse a static import of a page file in any `routes.tsx` or `App.tsx`. Add the StructurePage mutation as a self-test, and update `modules/README.md` to `lazyPage`.
2. **Important: the staff frame disappears on every first visit to a staff page** (bug class: Suspense boundary above the frame / layout flash). `modules.tsx:111,114` and `App.tsx:67` put a fresh `Suspense` around each route's whole element. The module pages draw their own `PlatformFrame`, so while a page's chunk loads, the header, the menus and the open-items strip are replaced by a bare skeleton (probe above: header and nav 0). React always shows the fallback of a newly mounted boundary, and `WorkspaceRouter`'s `move()` (`components/workspace.tsx:184`) is not a transition anyway. The Studio's own pages do not do this (their `Suspense` sits inside `Frame`, `App.tsx` Shell). Fix: keep one `Suspense` that is already mounted around the `<Routes>` (inside `TabBoundary`) instead of one per route, and wrap the workspace's navigation state update in `React.startTransition`. React then keeps the current page and its frame on screen until the next chunk arrives, and the skeleton shows only on a cold first load. Prove it in finding 4's check: after a menu click with the chunk held, the header and menu are still there.
3. **Important: a chunk that fails to load (always after a deploy) shows the app-wide error page with no frame and no automatic recovery** (bug class: stale chunk after deploy). The demo updates itself on every merge, and `api/src/platform/http/web-static.ts:4-6` deliberately answers 404 for an old asset name. So every open staff tab that moves to a page it has not opened yet hits a rejected `import()`. The error goes past the frames' `RouteBoundary` (ADOPT-03), which sit inside the lazy page, and lands in `TabBoundary` → `ErrorPage` ("This page could not be shown", no header; probe above). React also caches the rejected `lazy`, so only a full reload clears it. This could not happen with one bundle. Fix: listen for Vite's `vite:preloadError` in `main.tsx` (it is in the built entry) and reload the page once (guarded with a sessionStorage flag so it cannot loop), as Vite's docs advise. Test it by aborting one chunk request once: the page reloads and draws.
4. **Important: no committed browser check proves this row** (bug class: claim the tests do not prove). The common ADOPT line (BACKLOG:1520) asks for "a browser check on main proves it". The PR's runtime evidence for the skeleton (`role=status`), "the portal fetches no staff chunk", the keyboard walk, axe and the 375/1024/1440 widths is a scratch file that is not committed. The chunk check is a build check, and the other named checks prove only that existing pages still work. Fix: commit the walk as `tests/check_adopt04_split_browser.ts` (it already passes 55/55) with the probes for findings 2 and 3, add it to `MODULE.rows/ADOPT-04.md` "Tests:", and run it with `JOURNEY_STRICT=1`.
5. **Nit: words that disagree** (bug class: comment drift). `modules/platform/routes.tsx:1` still calls `/sign-in/callback` "public", while the check (`check_adopt04_chunks.ts:30-31`) rightly counts it as staff: it is the staff sign-in's own door and draws `SignInCard` from the staff frame. I accept the classification. Fix the routes.tsx comment, and keep the `SignInCard` split as the PR's named follow-up.
6. **Pre-existing: PF-30s F12 "placeholder is not cut off"** fails 3 of 98 at 768/850/1024 px on origin/main too (same counts, 30/30/6). The cause is the environment's font metrics, not this PR. Log it for a later row (qa).

## Points I checked and that hold
`lazyPage` regex (`:64`): it catches every current page (the multi-line portal `async` loaders included; the count of 119 matches the source). Its false pass comes from what it cannot see (finding 1), not from a miss in what it reads. The portal pages load their gate and page together (one skeleton). `PlatformFrame` for the not-found branch is lazy and wrapped in `loading()`. `KnownPerson` still guards `/cases` and `/clients` before their chunk loads. No new library (STANDARDS §1 holds; React's own `lazy`). `vite.config.ts` unchanged. US$0, no live AI.

## Screen-review frame (a build row: no `concept.md`, no board; P-26 scope = the row)
D1 Requirement fit: Partly (split, sizes and the named checks hold; the check's guarantee and a browser check on main are missing, findings 1 and 4) · D5 Stability and recovery: Partly (finding 3) · D11 Feedback and state: Partly (a skeleton with `role=status`, but outside the frame, finding 2) · D12 Visual quality and D14 Looks like the team's product: Partly (frame flash) · D13 Accessibility and responsive: Met (axe 0 serious or critical, Tab focus, 375/1024/1440 in the walk; skeleton axe 0) · D15 Speed: Met (portal first load 3,812.6 → 716.1 kB raw) · D16 Testability: Partly (findings 1 and 4) · D2-D4, D6-D10, D18, D19: N/A (no data, rules, AI or words changed beyond "Loading the page") · D17 and D20: simulated only.
BIC-01 to BIC-20: N/A except BIC-18 "states drawn": Partly (skeleton yes, frame lost while it shows). Graph (P-86): not run; the row adds no capability or API route.

## Questions (left out, for the Lead, P-582)
* Splitting `SignInCard` out of `platform/frame.tsx`, so `/sign-in/callback` can be checked as public (the PR's own follow-up).
* Prefetching likely next pages (for example the menu's targets on hover). This is not in the row: name it only if the Lead wants it.

## Could not check
A real screen reader on the skeleton, real CloudFront latency (the probe held the chunk by hand), and the other ~370 chosen suites (`pr-suites` on CI). CI for this head: `ci`, `pr-suites` and `gates` show as skipped, `pr-rules` success.

Journey score (reviewer, the one score for this check): **8.5/10**, pass. Report: `screens/ADOPT-04/journey-test-reviewer-2026-12-13.md`.

**Verdict: Block** (in REVIEW.md §4 terms these are open Important findings with clear fixes, not a wrong approach): fix findings 1, 2, 3 and 4 (each with a failing test first), then ask for round 2 (diff only from `10cd2f40ed`).

Reviewer: Block 10cd2f40edec2a9e98b3b682d64137bfd8da171a

## Round 2 (diff only: `git diff 10cd2f40ed..d373246f53`, 11 files)

PR #6866 · head `d373246f53df371e9b395a6c10664bf40612ab96` · same reviewer context as round 1, 13 Dec. Per REVIEW.md §6 I read only the diff. Every finding below sits in it.

**1 Important, 1 Nit, 0 Pre-existing** (new in this round. Round 1's finding 6, Pre-existing, stands as logged.)

### What I ran (my own isolated copy `rev2_adopt04` on :4482, never :4400; stopped at the end, working tree clean)
| Run | Result |
|---|---|
| `npx tsx tests/check_adopt04_chunks.ts` | exit 0. Rule 3 PASS, 5 self-tests PASS. Portal first load 716.7 kB (gzip 223.2 kB) |
| **My r1 mutation again:** `App.tsx:45` `import { StructurePage } from "@/pages/structure";` | **exit 1**: `FAIL 3 the first load holds no page beyond routes.tsx and ENTRY_ALLOW` (portal first load 796.8 kB). Restored |
| `tests/check_adopt04_split_browser.ts 4482 xr_studio_rev2_adopt04` | **59/59**, exit 0 (skeleton, move, recovery with 2 loads, fail with 2 loads then the error page) |
| `tests/check_pf31_multitab_browser.ts` on a fresh copy (for the `startTransition` in `move()`) | **76/76**, exit 0 |
| My probe: `/front-office/pipeline` (Sales area) → the Sales menu's "Leads" with the leads chunk held 700 ms | before: title "Sales", 7 Sales menu links. **During: title "Sample immigration firm", crumb "Work", tab "Work", the 37-link Work menu with "Leads" lit.** After: Sales again (finding R2-1) |

### Round-1 findings
* **1 (chunk check passes on an eager page): fixed, root cause.** Rule 3 (`check_adopt04_chunks.ts:56-67,158-161`) reads the entry chunk's own module list, so it does not matter how the page was imported. My StructurePage mutation now fails (above). The self-test is at `:135-136`, the import regex accepts any quote (`:79`), and `modules/README.md:7-11` teaches `lazyPage`. What is left: a new public page missing from the hand list `PUBLIC_PAGES` is still counted as staff. That page then only loads staff code into itself, never into the first load, so I accept it.
* **2 (frame disappears while a page loads): partly fixed, root cause for the header.** There is now one `Suspense` per tab around `<Routes>` (`App.tsx:67`), `move()` uses `startTransition` (`workspace.tsx:188`; PF-31 76/76, so tab behaviour holds), and `RouteLoading` (`App.tsx:95-105`) draws the skeleton inside `PlatformFrame`. The header now stays. On a page in an area, though, the fallback draws the wrong frame. See R2-1.
* **3 (stale chunk after deploy): fixed.** `lazyPage` (`modules.tsx:96-108`) reloads once, and a second failure within 60 s reaches `TabBoundary`. It cannot loop: one reload at most per 60 s per tab, and the "fail" probe counts exactly 2 loads. It does not hide a real bug for 60 s. A module that throws when it loads costs one extra reload and then shows the error page. The 60 s window only suppresses a second reload. The loaders only `import()` (portal `routes.tsx:13-28` included) and never fetch data, so an API error cannot trigger a reload. Vite's preload failures also reject the `import()`, so they are covered too. Edge case: see R2-2.
* **4 (no committed browser check): fixed.** `tests/check_adopt04_split_browser.ts` is committed and listed in both `MODULE.rows/ADOPT-04.md`. It holds the skeleton, move, recovery and fail probes. Its move probe covers too little, see R2-1.
* **5 (Nit, comment): fixed** (`modules/platform/routes.tsx:1`).

### New findings (in the diff)
R2-1. **Important: on a page in an area, the loading frame swaps the area's menu for the Work menu and then swaps back** (bug class: wrong fallback frame / layout flash; it follows from round-1 finding 2, so this is the symptom that is left, not a new cause). `App.tsx:99-104`: `RouteLoading` always draws `PlatformFrame` with no `area`. That frame shows `AccountMenu` (the Work menu) and the firm's name. The Sales pages draw `SalesFrame` (`front-office/sales/sales-frame.tsx:71`), and Money and Bookings pass `MONEY_AREA` or `BOOKINGS_AREA`. So a first click on a Sales, Money or Bookings menu link from inside that area goes Sales menu → Work menu with crumb "Work" → Sales menu (probe above). Main never did this. The browser check misses it: `check_adopt04_split_browser.ts:80-89` starts only from `/home`, whose frame is the same as the fallback, so "keeps the staff header and menus" passes without proving anything for the area pages. Fix: choose the fallback's frame from the address, using the same lazy-module-ref pattern (`/front-office/*` except `web-form` → `SalesFrame`; `/money/*` → `PlatformFrame area={MONEY_AREA}`; bookings → `BOOKINGS_AREA`; the rest → `PlatformFrame`). Add a move probe from `/front-office/pipeline` → Leads that compares the menu's link texts and the title before and during. It fails today.
R2-2. **Nit: a reload the person cancels leaves the skeleton up for good** (bug class: never-settling promise). `modules.tsx:103-104` calls `reload()` and returns a promise that never settles. When any tab holds a draft, `workspace.tsx:233` asks "Leave site?". If the person chooses to stay, the tab shows "Loading the page" forever, and because the timestamp is already set, it will not retry within 60 s. Fix: after `reload()`, reject with `e` after a few seconds (`new Promise((_, no) => setTimeout(() => no(e), 5000))`), so the tab's error page shows if the page is still there. I found this by reading the code and did not run it.

What I checked and found to hold: the `RouteLoading` module variable. It is set in an effect and never triggers a re-render, so the first staff wait in a session shows the bare skeleton for that whole wait. That wait is a cold load, where no staff frame is on screen yet (the frame's own chunk is not loaded), so I accept it. A move from a page that already draws the frame but never waited on a staff address (`/sign-in/callback` → `/home`) is a same-tab `move()`, and the transition keeps the old page on screen. No new library, `vite.config.ts` unchanged, US$0, no live AI.

Journey score (reviewer, round 2): **9.5/10**, pass. Recovery goes from ½ to 1 and feedback from ½ to 1. Visual stays at ½ (R2-1). See the round-2 note in `journey-test-reviewer-2026-12-13.md`.

**Verdict: Block** (REVIEW.md §6: an Important still open after round 2 is a Block, and the tech lead decides). To fix: R2-1, with its failing probe first. R2-2 is optional.

Reviewer: Block d373246f53df371e9b395a6c10664bf40612ab96

## Round 3 (confirm-only, tech lead's line on #6866: "Lead allows round 3: confirm-only reviewer read of d373246f53df371e9b395a6c10664bf40612ab96..921227048693ca8713695080b8d93c54cbf63f06")

PR #6866 · head `921227048693ca8713695080b8d93c54cbf63f06` · same reviewer context as rounds 1 and 2, 13 Dec. I read only `git diff d373246f..92122704` for `web/src/modules.tsx` and `tests/check_adopt03_error_boundary_browser.ts`, plus `git show --remerge-diff 92122704`. Commits f5375e47, c5f66741 and 92122704. I skipped 440ec8ce because f5375e47 reverts it.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round. Round 1's finding 6, Pre-existing, stands as logged.)

### What I ran (my own isolated copy `rev3_adopt04` on :4483, never :4400; I ran `lane.sh setup` first because the database was down; stopped at the end, working tree clean)
| Run | Result |
|---|---|
| `npx tsx tests/check_adopt04_chunks.ts` | exit 0. Rules 1, 2 and 3 PASS, 5 self-tests PASS. 95 staff, 6 portal and 19 public lazy pages (94 → 95: ADOPT-13's settings hub). Portal first load 717.0 kB (gzip 223.3 kB) |
| `tests/check_adopt03_error_boundary_browser.ts 4483 xr_studio_rev3_adopt04` ×3 | 88/88, 88/88, 88/88, each exit 0 |
| `JOURNEY_STRICT=1 tests/check_adopt04_split_browser.ts` | 59/59, exit 0 |
| `tests/check_adopt13_settings_hub_browser.ts` | 45/45, exit 0 |

### The three points
1. **R2-2 (Nit, endless skeleton after a reload that does not happen): fixed, root cause.** `modules.tsx:104-106`: after `reload()`, the promise rejects with the original `e` after 5 s. If the page stays (the person kept a draft at the leave prompt), the rejection reaches the tab's error page. React does not cache a pending lazy as a success, so nothing is left hanging. The normal path is unchanged: the document unloads before the timer fires. On a reload slower than 5 s, the error page can show for a moment before the new document replaces it. That is harmless, and the reload still happens. I did not test the leave-prompt path in a browser (it needs a real "Stay" choice). This rests on reading the code.
2. **ADOPT-03 check step (`check_adopt03_error_boundary_browser.ts:103-105`): sound, not a weakened check.** The step now waits up to 5 s for `[data-route-error]` to detach and FAILs on timeout (`.then(() => true, () => false)` feeds `ok`), and it still checks the address. If the element is already gone, `waitFor({state:"detached"})` resolves at once, so the wait adds no slack beyond React's transition commit (`workspace.tsx` `move()`, the round-2 `startTransition`). An error state that never goes still fails. The next step (back at the page, it fails again) still proves the switch. 3 of 3 runs passed on my copy.
3. **Merge resolution (`modules/platform/routes.tsx`): correct.** The ours side keeps every `lazyPage` const. Main's 30 eager imports are dropped, and each one already has its `lazyPage` const on our side. ADOPT-13's `SettingsHubPage` becomes `lazyPage(() => import("./settings/hub-page").then((m) => m.SettingsHubPage))` (`:53`). Its route line (`:82`, `/platform/settings`) is word for word main's (`9675287cec` `:74`). Rule 3 of the chunk check confirms that no page from main's merged files lands in the first load.

### Round-2 findings
* **R2-1 (loading frame shows the Work menu in Sales, Money or Bookings on a first visit): accepted by the tech lead, follow-up ADOPT-04b (PR expat-ready/xpatready#6907).** It is not fixed and it is not open here: the code is as in d373246f (f5375e47 went back to that loading design).
* **R2-2: fixed** (point 1).

Journey score (reviewer, round 3): **9.5/10**, pass. Unchanged from round 2: visual stays at ½ for R2-1, which ADOPT-04b carries.

**Verdict: Approve** (no open Important. R2-1 is accepted by the tech lead and moved to ADOPT-04b, #6907).

Reviewer: Approve 921227048693ca8713695080b8d93c54cbf63f06

## Round 4 (delta b21472b4: a push after Approve, diff only: `git diff 6e3a95b1..b21472b4`, 1 file, 1 line)

**0 Important, 0 Nit, 0 Pre-existing** (new in this round. Round 1's finding 6, Pre-existing, stands as logged.)

The whole diff is `studio/tests/check_adopt04_chunks.ts:79`: `readFileSync(…).matchAll(re).flatMap((m) => …)` (an iterator helper, which the api tsconfig's lib does not type: CI TS2339 and TS7006) becomes `[...readFileSync(…).matchAll(re)].flatMap((m: RegExpExecArray) => …)`. Root-cause fix: the array is built from the same iterator in the same order, and `Array.prototype.flatMap` flattens each returned array one level exactly as the iterator's `flatMap` did, so the set of lazy pages is unchanged.

| Check | Result |
|---|---|
| `node product/tools/typecheck.mjs` | PASS no new type errors (api 15 known, 0 fixed; web 0) |
| `npx tsx studio/tests/check_adopt04_chunks.ts` (from `prototype/`, Node 22.23.5, no server, no port) | exit 0. 5 self-tests PASS; rules 1, 2 and 3 PASS. 95 staff, 6 portal and 19 public lazy pages (from 8 files), as round 3. Portal first load 717.0 kB (gzip 223.3 kB), as round 3 |

Journey score: no screen change in this push; round 3's 9.5/10 stands.

**Verdict: Approve** (no open Important).

Reviewer: Approve b21472b4547fde19d146b7555fe45b7fd6793770

## Round 5 (delta 880e16a0 → head 1429f4c6: a push after Approve, diff only: `git diff b21472b4..1429f4c6`)

**0 Important, 0 Nit, 0 Pre-existing** (new in this round).

Scope: the only code change left is `studio/tests/check_adopt04_split_browser.ts` (2 waits). The `product/tools/select-suites.mjs` lazy-page mapping in 880e16a0 was reverted in 1429f4c6. It is now a proposal in `challenge.md`, and I do not judge it here. `check-select-suites.sh` is known to fail on this branch until that proposal lands. Per the coordinator, it is not counted for this verdict. Records-only files (`review.md`, `challenge.md`, `qa/reviews/*.pr-comments.md`) were not reviewed.

1. **"move" (`check_adopt04_split_browser.ts:86-88`): still tests what it claims.** `p.waitForRequest(/leads-page-.*\.js$/)` is armed after `goto('/home')` and before the click, so it catches only the click's chunk request. The route handler (`:83`) holds that response on `gate` until `release()` (`:91`), which comes after the `during` snapshot. So the snapshot is always taken while the chunk is held, and the old fixed 600 ms no longer decides that. Both runs recorded `skeleton: 1` in `during`, so the loading frame had rendered by the time of the snapshot. The skeleton count is logged but not asserted, as before; that is unchanged and not new.
2. **"fail" (`:112`): cannot miss a third load.** The error text can only show in the second document. In the first document, `lazyPage` (`web/src/modules.tsx:101-106`) calls `reload()` and keeps the skeleton. In the second, the session key is less than 60 s old, so it rethrows without reloading. No code path reloads after the error page shows, so a loop could only show up as the error never appearing. The wait would then time out at 20 s (`.catch` falls through), and the `loads === 2` and error-text asserts fail. The change can produce a false fail, never a false pass. The words matched (`went wrong|could not|try again`) are not in the Sample banner or the skeleton, so the wait cannot end early on the first document.

| Check | Result |
|---|---|
| `bash product/tools/flaky-guard.sh origin/main...HEAD` | exit 0, "no wait, retry or skip added to a test" |
| `isolated.sh r5 4472 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local` | started on :4472 (xr_studio_r5); stopped and removed afterwards |
| `npx tsx tests/check_adopt04_split_browser.ts 4472 xr_studio_r5`, run 1 | 59/59 PASS (move: during `{"header":1,"links":20,"skeleton":1}`; fail: 2 loads, "This page could not be shown") |
| same, run 2 | 59/59 PASS, same values |
| `check-select-suites.sh` | not counted (known fail on this branch, proposed fix in `challenge.md`) |

Journey score: no screen change in this push; round 3's 9.5/10 stands.

**Verdict: Approve** (no open Important).

Reviewer: Approve 1429f4c667532bbec841903d22864322db40c2c0

## Round 6 (delta 019652b8: a push after Approve, diff only: `git diff 1429f4c6..019652b8`)

**0 Important, 0 Nit, 0 Pre-existing** (new in this round).

Scope: the only code change is `studio/tests/check_pf5sp3_hold_banner_browser.ts:92-93` (1 wait plus a comment). Records-only files (`review.md`, `qa/reviews/*.pr-comments.md`) were not reviewed.

1. **The new wait cannot turn a broken page into a pass.** `waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined)` only delays the count. It never replaces it. If the billing page kept the link, the wait would time out, `.catch` would fall through, and `count() === 0` at `:94` would still fail. I checked this with a mutation. I removed `here !== "/settings/billing"` from the hold-banner link (`web/src/modules/platform/trial-banner.tsx:68`), restarted the copy to rebuild, and the check went to **12/13 with `FAIL PF-5s-p3 H2: "Go to Plan and billing" opens Plan and billing, where the banner keeps no link to itself`**. I then restored it with `git checkout`, and it passes 13/13 again. The wait also cannot end early on the wrong page. The link detaches only when Tasks unmounts, and `:94` also needs `[data-hold-banner]` count 1, so it counts on the billing page. On a broken page the cost is 30 s. A broken page cannot be hidden.
2. **URL first, page later: no new user-facing issue in this diff.** `move()` (`web/src/components/workspace.tsx:189-190`) updates the tab inside `startTransition` and calls `pushState` straight away. While a chunk is loading, the address already shows the new page and the old page stays on screen. Round 2 accepted this design as the fix for round-1 finding 2 ("frame disappears while a page loads"), and rounds 3-5 approved it. This push does not change it. To the user, the moment lasts as long as one small chunk takes to load (milliseconds on a warm cache). Back, reload and copy-link all go to the new address, which is correct. The only effect is that the click shows nothing until the page arrives, which belongs with the loading-feedback follow-up already accepted under R2-1 (ADOPT-04b). Raising it here would be outside the round-6 diff (P-293, "a push after Approve gets a diff-only review"), so it is not a finding.

| Check | Result |
|---|---|
| `isolated.sh r6 4474 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local` | started on :4474 (xr_studio_r6); stopped and removed after each run |
| `npx tsx studio/tests/check_pf5sp3_hold_banner_browser.ts 4474 xr_studio_r6` (head) | 13/13 PASS |
| same, mutation (`trial-banner.tsx:68` without the billing-page condition, rebuilt) | 12/13, the H2 "no link to itself" row FAILs, as expected |
| same, after `git checkout` restore and rebuild | 13/13 PASS |
| `bash product/tools/flaky-guard.sh origin/main...HEAD` | exit 0, "no wait, retry or skip added to a test" |

Note (not part of this review): during the run, an uncommitted edit to `studio/tests/check_pf6f_callback_browser.ts` appeared in this working copy. It did not come from me and is not in 019652b8, so I did not review or touch it.

Journey score: no screen change in this push; round 3's 9.5/10 stands.

**Verdict: Approve** (no open Important).

Reviewer: Approve 019652b814ddfcb382f43730738ecdd6f218b163

## Round 7 (delta 7067dc67: a push after Approve, diff only: `git diff 019652b8..7067dc67 -- prototype`)

**0 Important, 0 Nit, 0 Pre-existing** (new in this round).

Scope: two code files. Records-only changes were not reviewed.

1. **`move()` same-page test is correct (`web/src/components/workspace.tsx:188-193`).** The tab's path and the new path are both absolute here: React Router's `useNavigate` resolves a relative `to` before it calls the tab navigator (`:322-323`), and `createPath` keeps `pathname+search+hash`. So `split(/[?#]/)[0]` compares pathnames. Every lazy page is chosen by pathname only: `lazyPage` is used only for route elements (`App.tsx:28-56`, the module `routes.tsx` files), and no page picks a lazy component by query or hash. So a query or hash move on the same pathname renders a component that is already loaded and cannot suspend, and does not need the transition. The mismatches that can happen (case, as in `/Tasks` vs `/tasks`, or a trailing slash) count as "another page", so they fall back to the transition, which is the safe side. If a transition is still pending, `now.current` holds the old path, so a follow-up move also takes the transition. Round-1 finding I2 (the frame stays while the next page's chunk loads) still holds for a move to another pathname: in `check_adopt04_split_browser`, the "move: during" row (header, links, skeleton) passes.
2. **The pf6f race still tests the race (`tests/check_pf6f_callback_browser.ts:107-109`).** `waitForRequest` resolves once the L1 post has been sent. The route holds that post for 4 s, so the L2 hash change always posts while L1 is still waiting, and L1 answers after L2. This is stronger than the old 300 ms, which could fire before the lazy page had posted. Mutation: I removed `if (code !== latest) return;` (`web/src/modules/platform/callback-page.tsx:61`). The check went to **10/11, `FAIL PF-6f (breaker M1)`**. I restored it with `git checkout`.

| Check | Result |
|---|---|
| `isolated.sh r7 4478 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local` | started on :4478; stopped and removed afterwards |
| `check_pf117_staff_browser.ts 4478 xr_studio_r7` | 61/61 PASS |
| `check_adopt04_split_browser.ts 4478 xr_studio_r7` | 59/59 PASS |
| `check_pf6f_callback_browser.ts 4478 xr_studio_r7` | 11/11 PASS |
| `check_adopt03_error_boundary_browser.ts 4478 xr_studio_r7` | 88/88 PASS |
| pf6f mutation (M1 guard removed), fresh copy r7m :4479 | 10/11, the M1 row FAILs, as expected; restored, copy removed |
| `check_pf31_multitab_browser.ts`, fresh copy r7f :4480 | 76/76 PASS |
| `bash product/tools/flaky-guard.sh origin/main...HEAD` | exit 0, "no wait, retry or skip added to a test" |

Journey score: no screen change in this push; round 3's 9.5/10 stands.

**Verdict: Approve** (no open Important).

Reviewer: Approve 7067dc670c504bb5a18cc86868dfb4e0f08a7cd5

## Round 8 (delta 2426eba1: a push after Approve, diff only: `git diff 7067dc67..2426eba1 -- prototype`)

**0 Important, 0 Nit, 1 Pre-existing**

Scope: one code file, `web/src/modules/platform/terms/terms-gate.tsx` `focusBack()`. Records-only changes were not reviewed.

1. **The wait for the heading is correct (`terms-gate.tsx:50-62`).** If `main h1` is already there, the old path runs and returns. If it is not there, one `MutationObserver` watches `document.body`. On the first change that brings a `main h1`, it disconnects, clears its timer, and focuses the heading only when focus is still on `body` or null. So a focus the person has moved in the meantime is never taken. The 10 s timer disconnects it if no heading comes. Nothing else holds the observer, so nothing leaks past 10 s. `stop` is read only inside the callback, which runs after the `const` is set (observer callbacks are microtasks), so there is no temporal-dead-zone error. `focusBack` can run twice after Accept: once from the 50 ms timer in `accept` (`:81`) and once from `onCloseAutoFocus` (`:98`). Each run can start its own observer. Both stop at the same heading. The first one focuses it. The second then sees focus off `body` and does nothing. That is harmless.
2. **No wrong `h1` can take the focus.** The loading skeleton `PageLoading` (`web/src/modules.tsx:113-121`) has no heading. `RouteLoading` (`App.tsx:99-105`) only puts that skeleton inside `PlatformFrame`'s `main`. The only `h1` in that frame is the "Sign in to your firm" card (`modules/platform/frame.tsx:57`), and it shows only to a person who is signed out, never right after Accept. The terms page's own `h1` sits in a Radix portal under `body`, outside `main`. Only the shown workspace tab's box is in the document (`components/workspace.tsx:327`), so a hidden tab's `h1` cannot match. The first `main h1` to appear is therefore the returned page's own heading. WCAG 2.4.3 (focus order) is met: focus goes back to the element the person was on, and if that is gone, to the heading of the page they return to. This now holds while the page's code is still loading.
3. **Pre-existing (not in this diff; a test race, symptom). Class: flaky test.** `tests/check_pf5t_terms_browser.ts:167` sometimes fails with `locator.click: Timeout 30000ms exceeded … [data-terms-more] … element is not visible`. That is the crash after DW7, with 27 rows passed. It happened 2 of 6 times at 2426eba1 and 2 of 4 times with `terms-gate.tsx` put back to 7067dc67, so this push did not cause it. Likely cause: after `publish()`, the gate's `/platform/me/terms` query (`terms-gate.tsx:22`, default react-query refetch) reads again, shows the terms page, and hides the page underneath before the click. Fix: in that test, open the terms page by clicking "Show more" in a way that cannot race (for example, stop the gate's refetch with a route hold until the click is sent). Or make the row accept the terms page arriving before the click. It is CI's risk to re-run, not a defect in the app.

| Check | Result |
|---|---|
| `isolated.sh r8 4482 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local` | started on :4482; stopped and removed afterwards |
| `check_pf5t_terms_browser.ts 4482 xr_studio_r8` at 2426eba1, 6 runs | 4 × 35/35 PASS; 2 × crash at `:167` (Show more not visible, finding 3); DW7 passed in all 6 |
| temporary copy, `account-page-*.js` held 1.5 s before the `/account` click (`:149`), at 2426eba1 | 35/35 PASS, twice |
| mutation: `terms-gate.tsx` back to 7067dc67, copy restarted, delayed copy | **26/35, `FAIL PF-5t DW7 (review m2): after I accept, the focus moves to the returned page's heading`**, twice, as expected |
| same mutation, plain check, 4 runs | 2 × 35/35, 2 × crash at `:167` (finding 3 is pre-existing) |
| restore | `git checkout HEAD -- terms-gate.tsx`; temporary test deleted; `git diff HEAD -- prototype` empty |
| `bash product/tools/flaky-guard.sh origin/main...HEAD` | exit 0, "no wait, retry or skip added to a test" |

Journey score: no screen change in this push; round 3's 9.5/10 stands.

**Verdict: Approve** (no open Important).

Reviewer: Approve 2426eba19600c8f11287d9e42222858e137de76f

## Round 9 (delta 50b5285f: a push after Approve, diff only: `git diff 2426eba1..50b5285f -- prototype`)

**0 Important, 0 Nit, 0 Pre-existing**

Scope: one test file, `tests/check_w1_structure_browser.cjs:474-476`. Records-only changes were not reviewed.

1. **The new wait fixes the cause, not just the symptom (fix PR: root cause).** Before, the test waited for any `[aria-busy="true"]`. ADOPT-04's `PageLoading` (`web/src/modules.tsx:113-121`) is `aria-busy="true"` too. So while the structure chunk was still loading, the wait ended on the page skeleton, and the count ran before `structure.tsx:296` showed its status. Now the test waits for the structure page's own `role=status` "Loading the program structure" (15 s, `.catch`). The `.catch` hides nothing: the step that comes next still asserts `count() === 1`. The filter is by text, so the page skeleton's own status ("Loading the page") cannot match.
2. **The mutation is caught.** In `web/src/pages/structure.tsx:296`, I removed `role="status"` from the "Loading the program structure" span and restarted the copy. Result: **148/149, `FAIL loading: skeleton lines with a status for screen readers`**, and only that step failed. Changing the text would fail the same way, because the same filter is used for the wait and the count.
3. **No other check is misled in the same way.** I searched `tests/` for waits on `aria-busy`. Nearly all of them are "settle" waits for `aria-busy` to *go away* (for example `check_c75_*`, `check_w1_programs_s2.cjs:39`, `j_70.ts:137`). The skeleton's `aria-busy` only makes those stricter: they wait until the page's code has loaded. Only three tests wait for `aria-busy` to *appear*: `check_pf13_branding_browser.ts:264` (`[data-branding-save]`), `check_pf18ns_bell_browser.ts:311` (the notifications `ul`) and `check_pf21s_complaints_browser.ts:217` (the record drawer's button; it waits for it to be removed). Each is scoped to its own element, so `PageLoading` cannot match them. The changed line was the only unscoped wait for `[aria-busy="true"]` to appear.

| Check | Result |
|---|---|
| `isolated.sh r9 4484 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local` | started on :4484; stopped and removed afterwards |
| `check_w1_structure_browser.cjs 4484 xr_studio_r9` at 50b5285f, fresh copy | 149/149 PASS, exit 0 |
| mutation: `role="status"` removed at `structure.tsx:296`, copy restarted | 148/149, exit 1, only the loading step failed (finding 2) |
| restore | `git checkout HEAD -- web/src/pages/structure.tsx`; `git status` shows no changes under `prototype/` |
| `bash product/tools/flaky-guard.sh origin/main...HEAD` | exit 0, "no wait, retry or skip added to a test" |

Journey score: this push changes no screen; round 3's 9.5/10 stands.

**Verdict: Approve** (no open Important).

Reviewer: Approve 50b5285f12229fe2929d19ffadcba896d72319c8

## Round 10 (fresh, diff only: 2426eba1..0308ddae)

**3 Important, 1 Nit, 0 Pre-existing**

Scope: the commits after 2426eba1 up to PR head 0308ddae. They are 871e8384 (main merged in), 802bf367 and 50b5285f, a4a5bd47 (its conflict resolution), 4d87a436 (app code), and 0308ddae (its conflict resolution). I did not review the records-only commits (260ac555, f644d32f). Paths below are under `prototype/studio/`.

**Merge 871e8384.** `git show --remerge-diff 871e8384` is empty, so git resolved everything itself and the merge adds nothing of its own. Main's side changes no `App.tsx`, no `routes.tsx`, no `modules.tsx` and no route registry (`git diff 2426eba1 871e8384 -- web/src`: no added `<Route`, `lazy` or page import). `npx tsx tests/check_adopt04_chunks.ts` printed `PASS: ADOPT-04 chunk check`: every named public page and the portal home load lazily, and no staff page is in the first load.

1. **Important: the a4a5bd47 conflict resolution reverts main's QA-815 fix (QA-815 is the flaky Undo check). Bug class: merge drops a fix (test weakened).** At `tests/check_w1_structure_browser.cjs:213`, `git show --remerge-diff a4a5bd47` shows that the resolution deleted main's 4 lines from TEST-FLAKES-17 (6e6cb6ae). Those lines are the QA-815 wait: `const undoGone = await …first().waitFor({ state: "detached", timeout: 5000 })…` and the step `undoGone && count() === 0`. The resolution put back the old read-at-once `count() === 0`. Only the 802bf367 side carried those lines, through the main merge. They were outside the conflict hunk at `:474`, so the most likely cause is that the 50b5285f side of the whole file was taken. `git diff 48747152 HEAD` on this file shows the loss. If this PR merges, main loses the fix, and QA-815 (closed by evidence on main in TEST-WAITS) can fail again as a pass-on-retry flake. This is in the sub-range 2426eba1..a4a5bd47. Fix: restore main's lines 213-216 (`git show 48747152:<file>` has them) and keep 50b5285f's `:474-476`. The flaky guard does not catch this, because it looks only for added waits, not removed ones.
2. **Important: in 4d87a436, the area test is case-sensitive, but the router is not. Bug class: case-sensitive path match.** At `web/src/components/frame.tsx:210`, `/^\/(cases|clients)(\/|$)/` has no `i` flag. React Router matches `/cases/*` without regard to case, so `/CASES` and `/Cases` draw the case area while `studioNow` is `true`. Probe on rev10 at 0308ddae: user-O on `/CASES` (and on `/Cases`) picks the Content reviewer. The page stays on `/CASES` and shows the BR-8 notice "Cases are worked by the firm" (`[data-not-case-person]` = 1), not the Studio. The same pick on `/cases` goes to `/content`. With `frame.tsx` at 4d87a436^ (the `area` prop), all three addresses go to `/content`, so this is a regression that the change adds. A firm person picked on a Studio address cannot hit it, because Studio addresses never match. Fix: `/^\/(cases|clients)(\/|$)/i`, with a check row for an upper-case case address.
3. **Important: no test fails without the 4d87a436 app fix. Bug class: the test proves nothing (claim not proved).** The commit says a pick in the old frame, while the next area's code is loading, now moves to the right area. I reverted `frame.tsx` to 4d87a436^ and restarted the copy. `check_bk4a_browser.cjs` still passed **48/48, twice**. The new test wait at `tests/check_bk4a_browser.cjs:69` waits until the case area has drawn before the pick at `:75`, so the test never picks in the old frame. My scratchpad probe shows that the fix itself works. It holds every `assets/*.js` request for 4 s, picks the Case officer in the Studio, and then, while the Studio frame is still drawn at `/cases`, picks the Content reviewer. At HEAD it lands on `/content`. With the old line it stays on `/cases`. Fix: add that held-chunk pick as a row in `tests/check_adopt04_split_browser.ts`, next to the "move: … with its chunk held" row (`:90`), so the row fails with the old line. Together with finding 2, this is a root-cause fix that has no test.
4. **Nit: a wait whose result no step checks. Bug class: weak assertion.** At `tests/check_bk4a_browser.cjs:69`, the "Open a case" wait swallows its timeout, and the step at `:71` checks only the address and the stored person. If the case area never drew, that step would still pass. The other new waits do fail loudly when the behaviour is wrong: `:85` is followed by `:86`, which asserts `[data-sign-in-unknown]` is visible; `:134` is followed by `:135`, which asserts "Open a case" is visible; and `check_w1_structure_browser.cjs:475` is followed by `:476`, which counts the status (round 9, finding 2). Fix: add `&& await p.getByRole("button", { name: "Open a case" }).isVisible()` to `:71`.

**Callers of `PersonPicker.pick()` (4d87a436), apart from finding 2.** `App.tsx:161` (`area="studio"`) is drawn only under the `*` route (`ContentOrNotFound`), never on `/cases*` or `/clients*`. `runtime/cases.tsx:84` and `:112` (`"cases"`/`"client"`) are under `/cases/*`. `runtime/clients.tsx:81` is under `/clients/*`. So for lower-case addresses, the address gives the same answer as the old prop. `(\/|$)` keeps out `/casesX`. `/sign-in`, `/link`, `/inbox` and the platform module pages draw no `PersonPicker`. "Sign-in page…" returns before the test. Workspace tabs: only the shown tab is in the document, and the address is the shown tab's, so the answer is right there too.

**Merge 0308ddae.** The remerge diff touches only `check_bk4a_browser.cjs:85` (two copies of the same wait, differing only in the comment), and the resolution keeps one. Nothing else.

| Check | Result |
|---|---|
| `git show --remerge-diff 871e8384` | empty (no hand resolution) |
| `npx tsx tests/check_adopt04_chunks.ts` | `PASS: ADOPT-04 chunk check` |
| `git show --remerge-diff a4a5bd47` | `:474` resolved to 50b5285f's wait (as approved in round 9); **`:213-216` QA-815 wait deleted** (finding 1) |
| `git show --remerge-diff 0308ddae` | only the duplicate wait at bk4a `:85` |
| `isolated.sh rev10 4483 start --ttl 90 AI_LIVE=off PLATFORM_IDENTITY=local` | started on :4483 |
| `check_bk4a_browser.cjs 4483` at 0308ddae, 2 runs | 48/48 PASS, exit 0, twice |
| probe (scratchpad): held chunks, pick in the old frame; `/CASES`, `/Cases`, `/cases` | HEAD: `/content`; `/CASES` and `/Cases` stay on BR-8's notice, `/cases` goes to `/content` (finding 2) |
| mutation: `frame.tsx` set to 4d87a436^, copy restarted | probe: stays on `/cases` (the fix is real); `check_bk4a_browser.cjs` **48/48 twice** (finding 3); restored with `git checkout HEAD --` |
| stop, then a fresh start; `check_w1_structure_browser.cjs 4483 xr_studio_rev10` | 149 passed, 0 failed, exit 0 (one run cannot show the reopened race in finding 1) |
| `bash product/tools/flaky-guard.sh origin/main...HEAD` | exit 0, "no wait, retry or skip added to a test" |
| `isolated.sh rev10 4483 stop` | stopped and removed; `git status` clean |

Journey score (scoped to the person picker, the one screen behaviour this range changes): **9.0/10**. Studio → Case officer → Content reviewer works, including while the case area's code is held. A typed upper-case case address leaves the Content reviewer on BR-8's notice instead of the Studio (½ off on task completed, finding 2). Round 3's 9.5/10 stands for everything else. I could not test with a real screen reader.

**Sub-range 2426eba1..a4a5bd471515bc5c62613e3902115de4403b51b6:** not approvable on its own, because of finding 1 (the waits in 802bf367 and 50b5285f are sound; the a4a5bd47 resolution is what is wrong).
**Full range to 0308ddae:** not approvable, because of findings 1, 2 and 3.

**Verdict: Block.** To fix: (1) restore main's QA-815 lines at `check_w1_structure_browser.cjs:213-216`; (2) add the `i` flag at `frame.tsx:210`; (3) add a held-chunk pick row (plus an upper-case address row) that fails without the fix.

Reviewer: Block 0308ddaedd427cdcb71433e9f0a034f7e7071d1b

## Round 11 (fresh, diff only: 0308ddae..583c39cd)

**0 Important, 1 Nit, 0 Pre-existing**

Scope: `git diff 0308ddae 583c39cd`. c8bd5d7c is records only (this file and the pr-comments file). The app and test changes are in 4 files under `prototype/studio/`. I did not re-review earlier rounds.

**Round 10 findings**
- **R10-1 (QA-815 Undo wait, the flaky Undo check): fixed.** `git fetch origin main; git diff origin/main HEAD -- tests/check_w1_structure_browser.cjs` shows one hunk only, at `:474-478`: this PR's ADOPT-04 loading wait (approved in round 9). Main's `undoGone` wait at `:213-216` is back, word for word. On a fresh database, `check_w1_structure_browser.cjs` passed both the QA-58 fail-guard step and the loading step.
- **R10-2 (case-sensitive area test): fixed.** At `web/src/components/frame.tsx:210` the test is now `/^\/(cases|clients)(\/|$)/i`.
- **R10-3 (no test fails without the fix): fixed.** There are two new rows in `tests/check_adopt04_split_browser.ts:118-145`. Both are bounded condition waits (`waitForURL`, `waitFor` detached). Each result feeds `ok(...)`, so a wrong behaviour turns the row into a FAIL instead of a silent pass. I proved this by mutation:
  - `frame.tsx:210` set to `const studioNow = area === "studio";`, copy restarted (bundle rebuilt): the **held-chunk row FAILS** ("frame on screen: studio … (/cases)") and the run is 60/61.
  - The `i` flag removed, copy restarted: the **/CASES row FAILS** ("(/CASES)") and the run is 60/61.
  - After each mutation I restored the file with `git checkout HEAD -- web/src/components/frame.tsx`.
- **R10-4 (Nit, a wait whose result no step checks): fixed.** `tests/check_bk4a_browser.cjs:70` now also asserts that "Open a case" is visible.

**Findings (this diff)**
1. **Nit: the held-chunk row reports which frame is on screen but does not assert it. Bug class: weak assertion (a precondition is not checked).** At `tests/check_adopt04_split_browser.ts:131`/`:135`, `frameHeld` only goes into the row's label. The row proves the fix only while the pick happens in the Studio frame (`frameHeld === "studio"`, which is true today). If the case area's chunk were ever preloaded or cached, the row would pick in the case frame. It would still pass at HEAD, but it would no longer fail for the old `area` line. Fix: add `frameHeld === "studio" &&` to the condition at `:135`.

| Check | Result |
|---|---|
| `git diff origin/main HEAD -- tests/check_w1_structure_browser.cjs` | only the `:474-478` ADOPT-04 loading wait |
| `zsh tools/isolated.sh rev11 4483 start AI_LIVE=off PLATFORM_IDENTITY=local` | started on :4483 |
| `npx tsx tests/check_adopt04_split_browser.ts 4483 xr_studio_rev11` at HEAD | 61/61 PASS (run twice, before and after the mutations) |
| mutation `studioNow = area === "studio"` + restart | held-chunk row FAIL, 60/61 |
| mutation: `i` flag removed + restart | /CASES row FAIL, 60/61 |
| `node tests/check_bk4a_browser.cjs 4483` at HEAD | 48/48 PASS, exit 0 |
| stop, fresh start; `node tests/check_w1_structure_browser.cjs 4483 xr_studio_rev11` | 149 passed, 0 failed |
| `npx tsx tests/check_adopt04_chunks.ts` | `PASS: ADOPT-04 chunk check` |
| `bash product/tools/flaky-guard.sh origin/main...HEAD` | exit 0, "no wait, retry or skip added to a test" |
| `zsh tools/isolated.sh rev11 4483 stop` | stopped and removed; `git status` clean apart from this file |

Journey score (scoped to the person picker, the one screen behaviour this range changes): **9.5/10**.
- Studio → Case officer → Content reviewer lands in the Studio, including while the case area's code is held and on a typed `/CASES`.
- Round 10's half point off (task completed) is recovered.
- I could not test with a real screen reader.

**Verdict: Approve.** No Important finding is open. Nit 1 is optional.

Reviewer: Approve 583c39cd479a1e1cafc9ee71baa58960f5745dac

## Round 12 (fresh, diff only: 583c39cd..78157cf0)

**0 Important, 0 Nit, 1 Pre-existing**

Scope: `git log 583c39cd..78157cf0`. f7906069 is records only. ff4cae9d is a clean merge of origin/main: `git show --remerge-diff ff4cae9d` is empty (0 lines). Main's web changes in that merge are 5 page files (`help-tip.tsx`, `runtime/checklist.tsx`, `employer.tsx`, `filing-changes.tsx`, `release-update.tsx`). Main changed nothing in `App.tsx`, `modules.tsx` or any `routes.tsx`, so it added no eager page import. `check_adopt04_chunks.ts` passes. 78157cf0 is the real change. I did not re-review earlier rounds.

**The change**
- **CI `gates` eslint (`'area'` unused in PersonPicker): fixed at the root cause.** `web/src/components/frame.tsx:192` `PersonPicker()` takes no props now. I checked the four callers: `App.tsx:161`, `runtime/cases.tsx:84`, `:112` and `runtime/clients.tsx:81`, and `grep PersonPicker` finds no other user. Nothing read the prop: since 4d87a436 the body chooses the area from the address (`frame.tsx:210`). Typecheck web has 0 errors, so no reference is left. Behaviour is the same: bk4a 48/48 and adopt04 split 61/61, including round 11's held-chunk and `/CASES` picker rows.
- **CI parts (18), `tests/check_pf18ns_bell_browser.ts:243`: fixed at the test's root cause.** The test opened the bell while the licence page's chunk loaded, so the panel was in `RouteLoading`'s staff frame (`App.tsx:99-104`). That frame unmounts when the page arrives, and the panel goes with it. The new line `:242` is a condition wait: `[data-page-loading]` detached, bounded at 20 s. If the skeleton is already gone it returns at once. If the skeleton never goes, it throws, the run stops and the step count falls short, so it still fails loudly. It is not a sleep, a retry or a skip, and flaky-guard agrees. Proved by probe (rows below): with the licence chunk held 6 s and only the first `/notifications/items` held 10 s, the run passes 29/29 with the wait. With the wait line removed it stops after 18 steps in `openPanel` (`:95`, called from the line after the wait), which is CI's failure.

**Findings**
1. **Pre-existing: a panel opened in the top bar while a page's code loads closes when the page arrives.** Bug class: state lost on remount (the loading frame is a second frame). Affected code: `App.tsx:99-104`, where `RouteLoading` draws its own `PlatformFrame`. On a first visit to a page, the bell panel (and likewise the account menu or the person picker's open state) belongs to that frame. When the page draws its own frame, the panel disappears without a word. The person can open it again, and no data is lost. The window is the chunk's load time, short on a warm cache. 78157cf0 did not cause this; it was introduced earlier in this PR with the loading design the tech lead accepted under R2-1. It is the same family as R2-1 (the frame drawn while a chunk loads), so per P-293 it is logged here, not blocking. Fix, for a later row: widen ADOPT-04b (#6907). Either its idle prefetch removes the fallback for staff pages, or the fallback renders inside the same frame instance (Suspense below the frame, not around it). Add a browser row: open the bell with a page chunk held, then check the panel is still open after the page arrives. That row fails today.

| Check | Result |
|---|---|
| `git show --remerge-diff ff4cae9d` | empty |
| `git diff f7906069 ff4cae9d -- web/src/{App,modules}.tsx **/routes.tsx` | no change; `npx tsx tests/check_adopt04_chunks.ts`: PASS |
| `zsh tools/isolated.sh rev12 4483 start AI_LIVE=off PLATFORM_IDENTITY=local` | started on :4483 |
| `npx tsx tests/check_pf18ns_bell_browser.ts 4483 xr_studio_rev12` | 29/29 PASS |
| probe (licence chunk held 6 s, first notifications list held 10 s), with the wait | 29/29 PASS, exit 0 |
| same probe, wait line removed | exit 1 after 18/18, stops in `openPanel` waiting for panel rows (CI's failure) |
| `git checkout HEAD -- tests/check_pf18ns_bell_browser.ts` | restored |
| `npx tsx tests/check_adopt04_split_browser.ts 4483 xr_studio_rev12` | 61/61 PASS |
| `node tests/check_bk4a_browser.cjs 4483` | 48/48 PASS |
| `npx eslint` on frame.tsx, App.tsx, runtime/cases.tsx, runtime/clients.tsx, the bell test | exit 0, no output |
| `node product/tools/typecheck.mjs` | web 0 errors; api 15 known, 0 new: PASS |
| `bash product/tools/flaky-guard.sh origin/main...HEAD` | exit 0, "no wait, retry or skip added to a test" |
| `zsh tools/isolated.sh rev12 4483 stop` | stopped and removed; `git status` clean apart from this file |

Journey score (reviewer, scoped to the person picker and the top-bar bell, the behaviours this range touches): **9.5/10**.
- The person picker behaves as in round 11.
- The bell's count and panel work once the page has drawn.
- Visual and feedback stay at ½ off, for R2-1's family (Pre-existing 1, carried by ADOPT-04b).
- I could not test with a real screen reader.

**Verdict: Approve.** No Important finding is open. Pre-existing 1 goes to ADOPT-04b's scope (#6907).

Reviewer: Approve 78157cf019960202a51432c98f6b2f6386462235

## Round 13 (fresh, diff only: 78157cf0..a06d552a)

**0 Important, 2 Nit, 0 Pre-existing**

Scope: `git diff 78157cf019960202a51432c98f6b2f6386462235..a06d552a161db835423bb0daf6075e64adf95c0f`, which has two test files (`tests/check_bk4a.ts`, `tests/check_pf5t_terms_browser.ts`) and two records (this file and `qa/reviews/claude-youthful-faraday-ramgvn.pr-comments.md`). No app code changed. I checked the builder's claims. 78157cf0 removed `PersonPicker`'s `area` prop: `frame.tsx:192` is `PersonPicker()`, and its callers are `App.tsx:161`, `runtime/cases.tsx:84`, `:112` and `runtime/clients.tsx:81`. The old BK-4a (2) regex looked for `area="studio"`, so it could no longer match. For pf5t, the frame's terms read (`terms-gate.tsx:22`) and banner read (`platform-banner.tsx:57`, `refetchOnMount: "always"`) both fire on a move, which fits the 428 race the builder describes.

**The changes**
- **`check_bk4a.ts:51`: fixed at the root cause.** The check now looks for `<PersonPicker />` in `App.tsx` and `runtime/cases.tsx`. That is the only way to render the propless picker. It still fails if a caller drops the picker from `App.tsx`, or from both case frames, or passes a prop again. It adds no wait, retry or skip.
- **`check_pf5t_terms_browser.ts:165-170`: fixed at the root cause.** During the move to Settings > Terms, the test records every `/api/` request. After `[data-terms-more]` is drawn, it waits for each recorded request to answer (`Request.response()` resolves with null on a failure, so an aborted read cannot reject). Only then does it publish. After the publish, the next server call is Show more's, so the 428 the assertion relies on now comes from the click under test. Before this change, a background read could bring up the terms page and cover the button. That made the test time out, and the same race could also have passed the row without Show more's own 428 path running. The assertion is unchanged (`p.url() === at` and the terms page lists exactly `PRIVACY_NOTICE`). If the app's in-page 428 handling breaks, `termsPage` still times out at 20 s. The new wait is a condition on real requests, not a timer, retry or skip, and flaky-guard agrees. The 2.1 s `waitForTimeout` above it was already there before this diff.

**Findings**
1. **Nit: BK-4a (2) no longer pins the main case frame's picker.** `tests/check_bk4a.ts:51`, bug class: a check weakened by a looser pattern. `runtime/cases.tsx` has two `<PersonPicker />`: `:84` in `RuntimeApp` and `:112` in `NotACasePerson`. The old regex matched only `:84`. A mutant of `cases.tsx` with the picker removed from `:84` still passes the new regex (probe below). The browser check `check_bk4a_browser.cjs` still covers the picker in the case area, so this is a Nit. Fix: anchor the pattern to `<CaseAreaNav \/>\}<PersonPicker \/>`, or require two matches in `cases.tsx`.
2. **Nit: the in-flight drain makes one pass and has no time limit.** `tests/check_pf5t_terms_browser.ts:170`, bug class: a residual test race. The listener stops before the drain, so a read that starts after a tracked one answers (a dependent query) is not waited for, and could still meet the 428 before the click. If a request never answers, `Promise.all` waits with no bound, while every other wait in the file is bounded at 20 s. The risk is low: there is no streaming endpoint (`lib/maintenance.ts:5`: no EventSource), the banner's next interval read comes after 5 min (`BANNER_READ_MS`), and the builder reports 35/35 twice. Fix: keep the listener on, repeat the drain until no new request was recorded, and wrap it in a 20 s `Promise.race` that throws.

| Check | Result |
|---|---|
| `git diff 78157cf0..a06d552a --stat` | 2 tests and 2 records; no app code |
| `npx tsx tests/check_bk4a.ts` (studio) | 22/22 PASS |
| mutant probe: the `cases.tsx:84` picker removed in memory, new BK-4a (2) regex applied | still matches (Nit 1) |
| `bash product/tools/flaky-guard.sh 78157cf0...a06d552a` | exit 0, "no wait, retry or skip added to a test" |
| `npx eslint tests/check_bk4a.ts tests/check_pf5t_terms_browser.ts` | exit 0 |
| `node product/tools/typecheck.mjs` | web 0 errors; api 15 known, 0 new: PASS |
| browser run of `check_pf5t_terms_browser.ts` on an isolated copy | not run: this environment has no PostgreSQL on 127.0.0.1:54329 and no Playwright Chromium. The builder reports that it failed every time before the fix and passed 35/35 twice after; CI `parts (2)` confirms it on this head. |

Journey score (reviewer): **9.5/10, carried from round 12**. This diff changes no app code or screen behaviour, so I did not run a new journey, and the round-12 score of 78157cf0's screens stands.

**Verdict: Approve.** No Important finding is open. Nits 1 and 2 are optional hardening of the two tests.

Reviewer: Approve a06d552a161db835423bb0daf6075e64adf95c0f

## Round 14 (fresh, diff only: merge commit 73e2d1a0, origin/main into the branch)

**0 Important, 0 Nit, 0 Pre-existing**

Scope: merge commit `73e2d1a0ea3445131c7a5bdb3989f29595d1b55a` (parents `15fcf3f6` branch, `fbca9672` main). I looked only at what the merge did: the one conflict and the files that both sides changed.

**The conflict: `web/src/modules/portal/routes.tsx`**
- `git diff origin/main 73e2d1a0 -- routes.tsx` shows only the ADOPT-04 change. All eager page imports were replaced by `lazyPage` loaders, and each route's element is now a lazy wrapper. Nothing from #6805 is lost. The combined diff (`git show 73e2d1a0`) has exactly two resolution lines, `PortalQuestions` (`routes.tsx:26-29`) and its route (`routes.tsx:42`).
- The route is present: `/portal/:firmKey/cases/:id/questions` → `<PortalQuestions />`. The loader renders `<PortalGate title={QUESTIONS.title}>{(s) => <QuestionsPage {...s} />}</PortalGate>`. That is the same gate title, page and props as #6805's eager element on main. `PortalGate`, `QUESTIONS` and `QuestionsPage` come from `./states` and `./questions-page`, the same modules main imported them from. #6805's route comment is kept.
- Imports and exports: main's eager imports (`AccountPage`, `ActivatePage`, `CasePage`, `NotFound`, `HOME`, `HomePage`, `QUESTIONS`, `QuestionsPage`, the three sign-in pages and `PortalGate`) are all still reached through a dynamic `import()`. `COPY` stays static. The only export, `routes`, is unchanged. Nothing else in `web/src` imports `questions-page` (grep).
- Route order matches main's: activate, sign-in, forgot-password, reset, account, cases/:id/questions, cases/:id, `/portal/:firmKey`, `/portal/:firmKey/*`.

**Other files changed on both sides** (`git diff --name-only` from the merge base to each parent, intersected). These merged automatically, and I read each pair of hunks:
- `web/src/App.tsx`. The branch made the static page imports lazy and wrapped Routes in Suspense. Main's hunks (`text-[11px]`/`text-[13px]` → `text-xs`/`text-sm`, QA-286 `load.reset()` and `data-load-refused` in DemoControls) touch other lines. Main added no new page import or route to App.tsx, so there is no eager page to make lazy. The merged imports (`App.tsx:1-23`) include no page.
- `web/src/components/frame.tsx`. The branch removed `PersonPicker`'s `area` prop. Main changed only class names inside `PersonPicker`. No caller in the merged tree still passes `area` (`grep "PersonPicker area"`: 0).
- `web/src/components/workspace.tsx`. The branch added a transition in `navigate` (around `:187`). Main's ROUTE-ERROR-RESIDUALS rewrote `guess` (`:55`). The two do not interact.
- `web/src/runtime/cases.tsx` and `runtime/clients.tsx`. The branch changed the picker call. Main changed only class names on other lines.
- `tests/check_w1_structure_browser.cjs`. The branch changed the wait at around `:476`. Main's QA-1126 block is at `:186-211`. They are separate.
- #6805's new `questions-page.tsx` imports `@/runtime/questionnaire` and `@/modules/front-office/sales/loading`. Neither is a lazy page. The chunk check (rules 2 and 3) passes with it in the portal plane.

**Findings**
None.

| Check | Result |
|---|---|
| `git diff origin/main 73e2d1a0 -- routes.tsx`, `git show 73e2d1a0 -- routes.tsx` | the route is present, with the same gate title, page and props as main; no import or export lost; same order |
| files changed on both sides (merge base to each parent) | 7: routes.tsx and the 6 above; all hunks are separate |
| `npx tsx tests/check_adopt04_chunks.ts` (studio) | PASS: 203 chunks, lazy pages 95 staff, 7 portal, 19 public; portal first load 719.0 kB (gzip 223.7 kB), the same as the builder's figures |
| `node ../../product/tools/typecheck.mjs` (studio) | web 0 errors; api 15 known, 0 new: PASS |
| `npx eslint src/modules/portal/routes.tsx` (web) | no problems |
| browser checks (`check_cp1_portal_q_browser`, `check_cp1_portal_q`, `check_adopt04_split_browser`) | not re-run here. Weighed as the builder reports them (18/18, 39/39, 61/61). They agree with the static reading above. |

Journey score (reviewer): **9.5/10, carried from round 12**. The merge changes no screen behaviour beyond loading #6805's questionnaire page lazily, with the same gate and skeleton as the other portal pages. So I did not run a new journey.

**Verdict: Approve.** No Important finding is open.

Reviewer: Approve 73e2d1a0ea3445131c7a5bdb3989f29595d1b55a
