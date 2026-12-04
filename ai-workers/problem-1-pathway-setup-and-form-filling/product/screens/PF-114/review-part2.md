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
