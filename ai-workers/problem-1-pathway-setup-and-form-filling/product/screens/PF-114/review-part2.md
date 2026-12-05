# PF-114 part 2 (R1.114, platform banner): screen review, round 1

Reviewer (fresh context, did not build it), 4 Dec 2026. Head **117583ecaaf0e6c16ff59af37e98bb524e43f3c3**, the part's own commits `git log --no-merges eb58a2b..117583e`
(c8bedc5, bfad8fae1, 2341f5a77, aaf2baf88, 117583eca); the merge of main not reviewed. Copy :4471 (db xr_studio_pf114b), never :4400.

**3 Important, 3 Nit, 0 Pre-existing**

Verdict: **Ship after fixes** (Changes). Not a risky PR under REVIEW.md §5: no money, permissions, schema or CI change. c8bedc5 tightens a server validation rule only.

## Evidence run
* `check_pf114_banner_web.ts`: 13/13.
* `check_pf114_banner_browser.ts 4471 xr_studio_pf114b`: 20/20 on two clean runs (10:50-10:54Z). Three earlier runs failed (19, crash, 17) while another agent's scripts (`t8`-`t10.cjs`, a break pass) were ending banners on the same copy. Those failures came from that interference: they are not findings.
* My own probe (scratchpad `rev/probe.cjs`): a firm user on `/home`, then End now, then an in-app link to `/tasks`: **the ended banner still shows**. The same from `/cases` to `/clients`. Only one `GET /api/platform/banner` fired, at the first page.
* c8bedc5 (part 1's round 3 Nit, flagged on purpose): `VISIBLE` in `api/src/platform/banner/contract.ts:50` now refuses U+115F, U+1160, U+3164, U+FFA0 and U+2800. The new step in `tests/check_pf114_banner.ts:260-262` would fail on the old regex (U+3164 is `\p{L}`). The rule is correct and the test proves it. No finding.

## Important
1. **The End now promise "at once on a page they open next" is false** (`web/src/modules/platform/platform-banner.tsx:55`; copy at `web/src/modules/system/banner-contract.ts:123`). Bug class: stale cache vs stated behaviour (concept BR-5, §5; challenge m1).
   * Why it happens: the query has `staleTime: 60_000` and nothing re-reads on navigation.
   * PF-6 and Sales pages remount their frame on each page, so the next page shows the cached banner for up to 60 s.
   * Cases and Clients keep one frame across their pages (`runtime/cases.tsx:68`, `runtime/clients.tsx:69`), so the banner stays up to the 5-minute poll.
   * Proved by the probe above.
   * Fix, either of:
     * (a) keep the promise: use `refetchOnMount: "always"` (or `staleTime: 0`), plus a re-read on `useLocation().pathname` change inside `PlatformBanner`. Add a browser fail step: End now, then an in-app link, then no bar.
     * (b) drop the parenthesis from `endLead` and the concept copy, and say "within about 5 minutes" only.
2. **The M3 browser step proves nothing** (`tests/check_pf114_banner_browser.ts:184-187`). Bug class: test proves nothing.
   * The step's name says "the page asked the server at the end". With the timer deleted (`platform-banner.tsx:61-66`), the bar would still be there 6 s past the old end, because nothing hides it before the 5-minute poll. So the step passes with or without the re-read.
   * Nothing tests the other half of BR-8: a banner that simply ends leaves an open page at its end.
   * Fix: add a pass leg. Publish a banner ending in about 60 s, do not extend it, keep the page open with no reload, and expect the bar gone within its end + 6 s. Or count the `GET /api/platform/banner` requests around the end.
3. **The banner lists show UTC only. Concept BR-2 asks for "the window in UTC with the reader's local time beside it"** (`web/src/modules/system/banner-page.tsx:27-29` for current and scheduled, `:63` for History). Bug class: concept element missing, silent deviation.
   * The file header (`:6`, "the page shows UTC like the console") records the change in code only. `challenge.md` "Build discoveries" is empty, against CLAUDE.md "never deviate silently".
   * An Owner in Kolkata reading "4 Dec, 10:37 UTC" has to convert it in their head. Only the dialog shows both times.
   * Fix: add the local time beside each window, `localBox`-style words in the browser's zone (one span in `Window` and in the History cell). Or write the deviation under "Build discoveries" for the Lead to accept.

## Nit (at most 3)
1. `banner-page.tsx:65`: the History messages show their full text only through `title`, which a keyboard user's focus never shows (concept §4: "full text on hover and focus"). Each `<p tabIndex=0>` is a tab stop that shows nothing new. Bug class: hover-only content. Fix: show the full text on focus (a `focus:whitespace-normal` unclamp), or drop the tab stops.
2. `front-office/sales/sales-frame.tsx:83`: on Sales the bar sits outside the page's content padding (`shots/firm-leads-1440.png`: the bar spans x 232-1415, the Leads heading x 248-1400). Concept §4: "full width of the content column". Bug class: layout alignment. Fix: mount the bar inside the same padded wrapper as `{children}`.
3. `banner-page.tsx:207`: loading is the text "Loading the banners…", where concept §4 and EXPERIENCE §4 say skeleton. The console's other pages use the same text, so this matches the house style. Bug class: state drawn differently from the concept. Fix: a Skeleton row, or say "text, as the console" in the concept.

## D1-D20 (evidence)
| D | Score | Evidence |
|---|---|---|
| D1 Requirement fit | 4/5 | BR-1, BR-3 to BR-9 met in the walk. BR-2's local time is missing (I3). BR-5's "at once" is not kept (I1). |
| D2 Data integrity | 5 | The overlap is refused and nothing is saved (B3). The edit sends only what changed, plus `expectedVersion` (W3). |
| D3 Reuse | 5 | Uses `localBox`/`fromLocalBox`/`momentWords`. `BannerBar` is shared by the preview and the firm bar. |
| D4 Rule integrity | N/A | No question rules. |
| D5 Stability and recovery | 4 | Stale reload, ended, gone and 403 each act in their own way (W2, B3). Weak point: a banner lingers after End now on the next page (I1). |
| D6 Freshness and governance | 4 | "Published by" and "ended by" are shown, with an audit reason. |
| D7 AI trust | N/A | No AI. |
| D8 Orientation | 5 | The path reads "ExpatReady console › Banner". The menu entry is highlighted. |
| D9 Flow | 5 | One primary action, Publish. Edit, End now and Cancel it are on each card. |
| D10 Language | 5 | Plain words. Each refusal has its own sentence. No ids. |
| D11 Feedback and state | 4 | The status line, preview and counters work. Loading is text, not a skeleton (N3). |
| D12 Visual quality | 4 | Team tokens, clean cards (`shots/console-1440.png`). The bar is misaligned on Sales (N2). |
| D13 Accessibility | 4 | axe is clean at 1024 and 1440 (page, dialog, bar). 44 px at 375. 200 % zoom works. Focus goes to `<main>` after Dismiss. History focus shows nothing (N1). |
| D14 Team look | 5 | Notice, Pill and Button from the team set. |
| D15 Speed | 4 | One indexed read per mount. LCP and CLS were not measured under JOURNEY_STRICT. |
| D16 Testability | 3 | 33 checks, but M3 proves nothing (I2) and End now on the next page is untested (I1). |
| D17 First use | simulated only | |
| D18 Provenance | 4 | Who published and ended each banner is shown. |
| D19 Closure | 5 | Owner publishes → every firm frame (PF-6, Sales, Cases, Clients) → dismiss holds across devices → End now. |
| D20 Pain and wow | simulated only | |

**BIC-01 to BIC-20:** N/A. This is not a case-side screen, and the concept §4c chose not to use the scorecard.
**Retrofit:** none. The page replaces Lead 14's placeholder at the same route and menu key (`check_console_routes_browser.ts` BUILT map, 11/11 per the builder; not re-run here).
**Graph (P-86):** `graph.mjs` ran, but `qa/GRAPH.md` has no PF-114 or banner entry, so I could not map elements to capabilities from it.

## Questions (left-out work, for the Lead)
* End now and Cancel it are walked by mouse only. The keyboard path for them is untested (concept §6 lists it).
* On a 404 `BANNER_NOT_FOUND` the Edit dialog stays open on a banner that is gone (`banner-page.tsx:115`). The concept says it "reloads the list". The list does reload, but Save gets the same 404 again.
* GRAPH.md has no rows for R1.114. That is a row for the graph tool's owner.

## Could not check
I could not watch a visible browser (headless only), use a real screen reader, or have an intended user walk it unaided (D17 and D20 stay with the founder). I did not check the team's banner screen, because `code/` is not in this copy (concept §2).

Reviewer: Changes 117583ecaaf0e6c16ff59af37e98bb524e43f3c3

## Round 2 (diff only, P-277)

Same reviewer, 4 Dec 2026. Head **da5f5b3ad6da6d5cf9fdadcb311c17342075d8ca**. I read only `git diff 117583e..da5f5b3`: the round 1 fixes, the breaker's round 1 fixes and the "Build discoveries" paragraph in `challenge.md`. Copy :4474 (db xr_studio_pf114d), never :4400.

**0 Important, 2 Nit, 0 Pre-existing**

Not a risky PR under REVIEW.md §5: no money, permissions, schema or CI change.

### Evidence run
* `check_pf114_banner_web.ts`: 13/13.
* `check_pf114_banner_browser.ts 4474 xr_studio_pf114d`: 24/24.
* My round 1 probe, re-run on :4474 (scratchpad `rev2/probe2.cjs`). Both paths are now clean: `/home` → End now → link to `/tasks` shows no bar, and `/cases` → End now → link to `/clients` shows no bar. Each page fires its own `GET /api/platform/banner`.
* Local time probe in America/Toronto (scratchpad `rev2/lt.cjs`). A card reads "4 Dec, 12:21 UTC → 4 Dec, 13:21 UTC (4 Dec, 07:21 GMT-5 → 4 Dec, 08:21 GMT-5)". The History window has the local line under the UTC one. History has 0 `[tabindex]` elements.

### Round 1 findings
| # | Status | Evidence |
|---|---|---|
| I1 End now on the next page | **Fixed (root cause)** | `platform-banner.tsx:57` now has `staleTime: 0` and `refetchOnMount: "always"`. `:62` reads again when the route changes, which covers the Cases and Clients frames that are kept across pages. A new browser step covers End now followed by an in-app link (passes). My probe passes on both frame kinds. Build discovery (4) records it. See Nit 1 for the brief flash that is left. |
| I2 the M3 step proved nothing | **Fixed** | `check_pf114_banner_browser.ts:215-221` now counts the GET requests after the old end (`atEnd >= 1`). That fails if the end timer is removed. A new pass leg (`:222-228`) checks that a 45 s banner leaves an open page by its end + 6 s with no reload. The builder's mutant (end read and per-page read removed) fails 3 steps. |
| I3 UTC only on the lists | **Fixed** | `banner-contract.ts:171-173` adds `yourTime`. It is used in `Window` (`banner-page.tsx:30`) and the History cell (`:65`). The concept's BR-2 element is now there. |
| N1 History full text | Fixed | Full text with `overflow-wrap:anywhere` and no tab stops. |
| N2 Sales bar alignment | Fixed | `sales-frame.tsx:83` mounts the bar inside `mx-auto max-w-6xl`. |
| N3 loading as text | Recorded | Build discovery (1), for the Lead. |
| Q End now by keyboard | Answered | The B4 steps now use focus and Enter, for both the card button and the dialog button. |
| Q 404 while editing | Answered | `banner-page.tsx` `gone` turns the dialog into Publish and keeps the words. Build discovery (3) records the departure from the concept's "closes". |

The breaker's fixes in the diff hold up. End now on a stale version re-reads the banner and asks for a second press (`EndDialog` `seen`, step "B4 fail (breaker M1)"). Overlap with a banner published elsewhere re-reads the list. An empty time box is named in the page's words. Dialog buttons are 44 px at 375 px. I found nothing wrong in them beyond Nit 2.

### Nit (at most 3)
1. **The ended bar flashes on the next page** (`web/src/modules/platform/platform-banner.tsx:57`). Bug class: stale cache drawn while it refetches (layout shift).
   * `refetchOnMount: "always"` re-reads, but React Query keeps drawing the cached banner until the answer arrives.
   * After End now, the next page shows the ended bar for about 50 ms, then removes it. I sampled every 25 ms: 2 of 108 samples on `/tasks` and 1 of 107 on `/clients` had a bar.
   * The new browser step waits 2.5 s, so it cannot see this.
   * Fix: on a route change or mount, draw the bar only once this mount's read is back (`q.isFetchedAfterMount`). Or accept the flash and say so under Build discoveries (the opposite choice makes a live banner appear late).
2. **Words from "Show it" come back after a discard** (`web/src/modules/system/banner-page.tsx:227, 241-242`). Bug class: state not cleared.
   * `kept` is cleared only when a publish succeeds.
   * Cancel, or Escape answered "Discard your unsaved changes?", and then Publish a banner: the dialog opens with the words from the earlier "Show it". Anything typed after that point is silently dropped.
   * Fix: `setKept(null)` in the Composer's `onClose`. "Show it" closes through `setEditing`, not `onClose`, so the BR-6 step still holds.
   * Also: `tests/check_pf114_banner_browser.ts:179` registers `po.once("dialog")` after an unguarded Cancel. It never fires, and it could swallow a later confirm. Remove it.

### D-score changes from round 1
D1 5 (BR-2 and BR-5 are now met), D5 5, D11 4 (unchanged, N3 recorded), D12 5, D13 5, D16 4 (the I1 and I2 steps are real fail steps; the flash is not tested). All others are unchanged.

### Journey test (reviewer role, round 2 addendum in `journey-test-reviewer-part2-2026-12-04.md`)
**9.5 / 10, no criterion at 0: pass.** Accessibility and Trust go from ½ to 1. Speed stays at ½: there was no JOURNEY_STRICT run.

**Verdict: Approve.** There is no open Important. The two Nits are optional.

Reviewer: Approve da5f5b3ad6da6d5cf9fdadcb311c17342075d8ca

## Merge review (5 Dec)

Diff-only review of merge commit c5dec6a56e95c57857fefda206054a5a8b7975da (parents: the branch head cab9502e69, approved at da5f5b3 for code; origin/main e0b7453aa1). Static reading and `git` only; no browser suite was run (Postgres is being reinstalled).

**0 Important, 0 Nit, 0 Pre-existing.**

- **Main's side** (`git diff cab9502e69 c5dec6a56e`): only main's own work (PF-113 part 2 maintenance band and page, PF-29f tasks panels, client-money changes and others). No PF-114 file changes on this side except the conflicted test, covered below.
- **The branch's side** (`git diff origin/main c5dec6a56e`, 21 files): PF-114 part 2's own files (platform-banner.tsx, banner-page.tsx, banner-contract.ts, the PlatformBanner mounts in platform/frame.tsx, sales-frame.tsx, runtime/cases.tsx and runtime/clients.tsx, its two new checks, its records) plus the intended part-1 change: `api/src/platform/banner/contract.ts:50` VISIBLE now leaves out the Hangul fillers and the blank braille pattern, and its step in `tests/check_pf114_banner.ts:260-262`. Nothing else.
- **Part 1 migration:** `prisma/migrations/20261204090000_shared__pf114_banner` is the same as on main (no `prisma/` diff against origin/main).
- **Conflict resolution** (`tests/check_console_routes_browser.ts:36`): BUILT is now `{ mark, h1? }`. Maintenance keeps `[data-mm-main]` and the "heading starts with the label" rule (no `h1`), as on main. Banner uses `[data-banner-none], [data-banner]` with `h1: "Platform banner"`, which matches `banner-contract.ts:31` and `banner-page.tsx:220/234/36`.
  - C1 holder branch (`:84-86`): uses `built.mark`. The heading must equal `built.h1` when one is set, otherwise start with the label. Correct for both pages.
  - Non-holder line (`:92`): `h1 === (built?.h1 ?? s.label)`. The banner page's no-key view shows `data-not-yours="/system/banner"` with COPY.notYours, which is the same text as NOT_YOURS, under the "Platform banner" heading (`banner-page.tsx:221`). Maintenance still expects its label, as on main. Correct.
  - C3 loop (`:108`): `BUILT[path]?.mark ?? [data-coming-soon=…]`. Correct for both pages and for the unbuilt ones.
- **Semantic clashes:** none found. In `cases.tsx` and `clients.tsx`, main's additions (the TasksPanel import and its `<TasksPanel>` on the case and client pages) and the branch's additions (the PlatformBanner import and its mount at the top of the frame) touch separate lines and separate places; neither side uses the other's code. Main's MaintenanceBand goes in the system console frame through Frame's `band` prop (`system/frame.tsx`). PlatformBanner sits in the staff frames (platform, sales, cases), not in the console, so the two never stack. Routes: `/system/banner` → BannerPage and its sections.tsx entry come from part 1 on main. The maintenance route is main's. There is no duplicate.

Reviewer: Approve c5dec6a56e95c57857fefda206054a5a8b7975da

## Fresh reviewer (5 Dec, whole head f33ab61)

A fresh reviewer, with no earlier round on this PR (REVIEW.md §6). I reviewed the whole head **f33ab6115d5f74717305b8a26d54d55a18f20342** against origin/main (`git diff origin/main...f33ab6115d`, 21 files). I formed my own view first and read the earlier rounds only after that. I used an isolated copy on :4479 (db `xr_studio_rev114`, stopped after each run), never :4400. Live AI was off. US$0.

**0 Important, 2 Nit, 0 Pre-existing**

This is not a risky PR under REVIEW.md §5: no money, permissions, sign-in, schema, migration or CI change. `api/src/platform/banner/contract.ts:50` only tightens one validation rule.

### Evidence run
* `check_pf114_banner_web.ts`: 13/13 (exit 0). `graph.mjs --check`: G1, G2, G4 and G5 are 0.
* My own walk (scratchpad `rev114/probe.cjs`):
  * The Owner publishes by keyboard only: Enter on Publish puts the focus on "English message", then Tab, Advanced by Enter, Warning by Space, Publish by Enter. The publish takes 100 ms. The page says "Banner published." and the focus goes back to Publish.
  * A firm user sees **exactly one** bar on `/home`, `/front-office/leads`, `/cases` and `/clients`. The frames are not nested, so no page shows two bars.
  * The bar has no axe violations at 400 and 1024 px, and there is no sideways scroll. LCP is 176 to 420 ms.
* The 32-check server suite and the browser suite were not re-run here. The builder runs them twice on fresh copies, and I was asked not to repeat them.
* Code read: all of `platform-banner.tsx`, `banner-page.tsx` and `banner-contract.ts`, the four mounts, the VISIBLE rule and the test diffs. Everything else in the frames I left alone.
  * The firm bar draws React text only. It is `role="status"`, with the ▲ icon plus a hidden "Warning:" word, and `lang="fr"` on the French.
  * The page's actions show only when the list says `canChange`. The server refuses anyway (part 1).
  * An edit sends only what changed, plus `expectedVersion`.
  * Each refusal gets its own words, and only a network error or a 5xx gets Retry.
  * The tests fail when their rules are removed: the B4 count of reads at the end, the B4 next-page step, W2 and the server step for the Hangul and braille characters.

### Nit (at most 3)
1. **A firm browser whose clock runs fast keeps an ended bar for up to 5 minutes** (`web/src/modules/platform/platform-banner.tsx:66-71`). Bug class: timer not re-armed (clock skew, the case challenge M3 named).
   * The end timer fires by the browser's clock. If the server still returns the banner at that moment, `b.id` and `b.endAt` have not changed, so the effect never sets a new timer.
   * The bar then waits for the 5-minute poll or the next page.
   * Probe: a browser 10 s fast and a banner ending in 40 s. Two reads, none after the server's end, and the bar was **still there at end + 8 s**.
   * The impact is bounded by BR-8's 5-minute read, so this does not block.
   * Fix: add `q.dataUpdatedAt` to the effect's dependencies, so a read that still returns a passed `endAt` re-arms a short retry (a few seconds).
2. **The bar pushes the page down when it arrives** (`web/src/modules/platform/frame.tsx:115`, `front-office/sales/sales-frame.tsx:83`). Bug class: async content inserted above (layout shift).
   * Scratchpad `rev114/cls.cjs` measures CLS (how much the page moves while it loads) on the same pages, at 1440 px:
     * `/home` goes from 0.092 to 0.125 with a banner, and was 0.151 for another user in the first probe.
     * `/front-office/leads` goes from 0.046 to 0.072.
   * The shift source is the content under the bar, about 0.03 each time. That takes `/home` over STANDARDS §9's CLS 0.1 line. §9 is still a *warning budget*: the Lead decides whether it blocks, so this is not Important.
   * Fix, either of:
     * hold the frame's first draw of the bar's slot until the banner read is back (it is one indexed read);
     * record it under Build discoveries for the Lead.

The breaker's round 2 Minors 1-3 and the round 2 review's Nits (the flash of an ended bar on the next page, the words kept after a discard) are open follow-ups listed in the PR. They are not raised again. None of them is Important in my judgement.

### D1-D20 (one line each)
D1 5: BR-1 to BR-9 present. D2 5: one record per publish, and an edit sends only what changed. D3 5: the console's `localBox`/`momentWords` and one shared `BannerBar`. D4 N/A. D5 5. D6 4: who published and who ended, with a reason on the audit line. D7 N/A. D8 5. D9 5. D10 5. D11 4: loading is text (build discovery 1). D12 4: the content jump (Nit 2). D13 5: keyboard publish, axe clean on the bar at 400 and 1024, focus goes to `<main>` after Dismiss. D14 5. D15 4: CLS over 0.1 on `/home` with a banner. D16 4: no step for clock skew. D17 and D20: simulated only. D18 4. D19 5.
**BIC-01 to BIC-20:** N/A (not a case-side screen; concept §4c). **Retrofit:** the page replaces the placeholder at the same route and menu key (`check_console_routes_browser.ts` BUILT map, checked by reading).

### Journey test (reviewer role): 9.5 / 10, no criterion at 0, pass
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Publish by keyboard, then the bar on four firm frames; the dismiss path is in the builder's B2 steps |
| Next step obvious | 1 | One primary button; Advanced closed by default |
| Plain words | 1 | The COPY table; no ids |
| Feedback and state | 1 | "Banner published." and focus back on Publish |
| Correct data | 1 | One current banner in `GET /system/banners` |
| Error recovery | 1 | `refusalOf` and the B3 and B4 steps |
| Accessibility and screen sizes | 1 | axe clean at 400 and 1024; no sideways scroll |
| Speed | ½ | LCP ≤ 420 ms, but CLS is 0.125 to 0.151 on `/home` (Nit 2) |
| Visual quality | 1 | Team tokens (round 1 shots) |
| Trust and sources | 1 | Who published and who ended are shown; no AI |

The most valuable fix is Nit 2 (CLS).

### Questions (left-out work, for the Lead)
* STANDARDS §9: the bar's layout shift takes `/home` over 0.1. Should it be fixed in this row or in a follow-up row?
* There is no browser step for a fast or slow client clock (Nit 1).

### Could not check
* A visible browser (headless only), a real screen reader, or an intended user's unaided walk (D17 and D20 stay with the founder).
* The team's banner screen: `code/` is not in this copy.
* The source of some 403 console lines from my first probe. They are not from the banner route: the second probe of `/home` and Leads had none.

**Verdict: Approve.** There is no open Important.

Fresh reviewer: Approve f33ab6115d5f74717305b8a26d54d55a18f20342

## Diff review of 0a27cfd883 (5 Dec, BK-2 fix)

0 Important, 0 Nit, 0 Pre-existing.

Scope: `git show 0a27cfd883` only (diff-only review after Approve at c5dec6a56e; the other commits since then are merges of origin/main and are not reviewed here, P-293). One file: `web/src/modules/system/banner-page.tsx`, 4 lines in and 3 out. Root cause fixed, not the symptom: the raw `<details>`/`<summary>` that the BK-2 (one shared fold-out with an arrow) sweep `tests/check_bk2_fold_outs.ts` flagged at `banner-page.tsx:155-156` is now the shared `FoldOut` from `web/src/components/fold-out.tsx`.

Checked by reading:
* **Controlled open:** `open={advanced}` and the same `onToggle` handler are passed through `...rest` to the `<details>` (`fold-out.tsx`, `FoldOut`). This is the same behaviour as before.
* **Hooks:** `data-banner-advanced` and `className="rounded-lg border border-border p-3"` still land on the `<details>`. The browser test selector `[data-banner-advanced] summary` (`tests/check_pf114_banner_browser.ts:103`) still matches.
* **Summary:** `cursor-pointer` now comes from `FoldOut`. The `outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50` focus ring stays on the `<summary>` through `summaryClassName`. Keyboard focus is still visible.
* **Arrow:** `FoldArrow` is placed before "Advanced" and is `aria-hidden`, so the summary's accessible name is still "Advanced". `details[data-fold]` now takes the shared CSS: the marker is hidden and the arrow turns 90 degrees while open (`web/src/styles/index.css:31-33`). The native triangle is replaced by the app's one arrow, as BK-2 asks.
* **Nothing else changed:** the fieldset, checkbox and comes-back note inside are untouched, and the import is the only other line.

Builder runs on fresh isolated copies (all exit 0), not re-run here: check_bk2_fold_outs 16/16, check_pf114_banner 32/0, check_pf114_banner_browser 24/24, check_pf114_banner_web 13/13, check_console_routes_browser 11/11, static-sweeps.mjs 18/18 PASS. The app was not run on :4400.

Journey score: unchanged from round 2 (9.5 / 10). This diff does not touch the journey path apart from the arrow on Advanced.

**Verdict: Approve** for 0a27cfd883. There is no open Important.

## Diff review of d2635b6059 (5 Dec, batch shard 2 fix)

0 Important, 0 Nit, 0 Pre-existing.

SHA note: the brief named a wrong SHA (58d8472221, a builder slip); the commit reviewed is the branch head `d2635b6059` (parent `49fd01f2c1`, the described message).

Scope: diff only, after Approve at 0a27cfd883 (P-293, P-916); 49fd01f2c1 is records only. One file changed: `prototype/studio/tests/check_pf21s_complaints_browser.ts:469-470`, with 2 lines in and 2 out. This fixes the root cause, not the symptom. The failing calls came from the frame's own read, PlatformBanner's `staffApi("/platform/banner")` (`web/src/modules/platform/platform-banner.tsx:58`), which is mounted in the four signed-in firm frames (`web/src/MODULE.rows/PF-114.md`). The check now lists that one read the same way it lists PF-16's billing banner read and PF-29f's Tasks badge read.

Checked by reading:
* **Exact match:** the new term is `x !== "GET /api/platform/banner"`, a strict string comparison, not a prefix or regex. `calls` records `METHOD pathname` with no query (`:75`). So `POST /api/platform/banner/<id>/dismiss` (`platform-banner.tsx:76`), any other method on `/api/platform/banner`, and any sub-path all still count as foreign. The earlier terms are unchanged.
* **Comment and title true:** the comment adds "PF-114 p2: the frame's platform banner read". The `ok(...)` title adds "and its platform banner read, PF-114". Both describe exactly the read that is now allowed. The guard `calls.length > 10` is kept.
* **No other copy of this allow-list:** `grep -rln` in `tests/` finds `tasks/badge` in check_pf21s and check_tk3_task_queues (an API call, not an allow-list). It finds `billing/banner` in check_pf21s, check_pf16_banner_browser and journeys/j_90 (direct reads and route counts, not allow-lists). No other check filters `calls` against `session/local`. So only check_pf21s needed this change.

The builder ran this on a fresh isolated copy (120/120, exit 0). I did not re-run it here, and I did not run the app on :4400.

Journey score: unchanged from round 2 (9.5 / 10). This diff is test-only.

**Verdict: Approve** for d2635b6059. There is no open Important.

## Diff review of merge 7c538bf76b (5 Dec, frame.tsx conflict)

0 Important, 0 Nit, 0 Pre-existing.

Scope: this reviews only the merge resolution (P-916, P-293). Head `7c538bf76b` merges origin/main (`cfe07e9a34`) into the branch (`1e1534bdbd`; last code Approve was at d2635b6059, and 1e1534bdbd is records only). There was one conflict, in `prototype/studio/web/src/modules/platform/frame.tsx`.

Checked by reading:
* **Only the conflict hunk was resolved by hand:** `git show --cc 7c538bf76b` shows one combined hunk, in `frame.tsx` at `:128-129`. Every other file in the merge matches one parent exactly, so nothing else was changed by hand.
* **Against the branch parent (`^1`):** the diff is exactly main's BK-384 change. That is the `DEMO_MENU`/`WORK_MENU` import, the Work/My account/Demo `AccountMenu`, `intro` removed from `PlatformFrame`'s props, and `{intro}` removed after `<Place>`. Main's intent is kept.
* **Against the main parent (`^2`):** the diff is exactly this PR's change. That is the `PlatformBanner` import (`frame.tsx:24`) and `<><PlatformBanner /><TrialBanner me={who} /></>` under the same `who && pending.checked && !pending.terms` guard (`frame.tsx:128`). This PR's intent is kept: the banner shows before the trial banner, only once the user is signed in and has accepted the terms.
* **No caller still passes `intro`:** `git grep` in `web/src` at 7c538bf76b finds no `intro=`. The only `DEMO-LINK` hits are App.tsx's "Staff home" link, `MODULE.rows/DEMO-LINK.md` and `release-one-menu.ts`, which are all main's. Removing the prop leaves no broken caller. The builder reports web typecheck exit 0.
* **No conflict markers** are left in `prototype/`. The one `<<<<<<<` match is MRZ filler text in `tests/check_c65_mrz_reader.ts:93`, not a conflict marker.

The builder is running the suites on fresh copies separately. I did not run them here, and I did not run the app on :4400.

Journey score: unchanged from round 2 (9.5 / 10). The resolution does not change the banner path.

**Verdict: Approve** for 7c538bf76b. There is no open Important.
