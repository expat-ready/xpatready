# PF-114 part 2: fresh challenge (4 Dec 2026)

Fresh challenger (skill screen-concept, part B). I did not draft the concept. Read: `concept-part2.md`, the PF-114 row (`BACKLOG.md:253`, via `tools/task-spec.py PF-114`), `review-round3.md`, `EXPERIENCE.md` §1-§7, `STANDARDS.md` §2-§7, the PF-113 part 2 concept and challenge (the model), part 1's `banner/contract.ts`, `service.ts` and `routes.ts` (this branch), and, on origin/main, `web/src/modules/system/{routes,frame,banner-page,contract}.tsx|ts`, `system/placeholders/sections.tsx`, `system/privacy/contract.ts`, `platform/frame.tsx`, `platform/trial-banner.tsx`, `front-office/sales/sales-frame.tsx`, `runtime/cases.tsx`, `runtime/clients.tsx`, `components/frame.tsx` and `components/ui/controls.tsx`. Paths shorten `prototype/studio/` to `studio/`.
**Sources:** `ai-workers/tools/freshness.sh` stops with an error (`code/README-copies.md` not found): the team's code capture is not in this cloud copy, so the team's banner screen is **Unverified** here. No `domain/` case touches this row: the banner is platform-wide and has no program or category, so sides (1) and (5) find nothing.
**Checked true:** the console route `/system/banner`, the menu entry "Banner" on `system/platform-config:manage` (`sections.tsx:17`) and the placeholder `banner-page.tsx` are on main, so `system/routes.tsx` and `system/frame.tsx` do not change. #4873 (PF-113 part 2) does not touch `platform/frame.tsx`, so the two parts do not collide.

## Verdict
**Build after these changes.** 1 Blocker, 3 Major, 7 Minor, 1 Nit answered. The console page is sound and follows part 1's contract closely. The firm bar does not reach every signed-in firm page, the dialog offers Retry for answers that can never succeed, the Edit dialog hides two consequences of part 1's dismissal rule from the Owner, and the open page's timer can drop a banner whose end was just extended.

## Objections

**B1. "At the top of every page" is false: the bar is mounted only in PF-6's frame, and firm staff work in two other signed-in frames.** *Needed for the proof.* Fact, high confidence.
* What breaks: the concept mounts the bar in `web/src/modules/platform/frame.tsx` only (§2). That frame wraps My account, Settings and Bookings. The Sales area has its own frame, `SalesFrame` (`web/src/modules/front-office/sales/sales-frame.tsx:68-90`, signed in through the same `useStaffToken`/`useMe`). The Cases and Clients area draws `Frame area="cases"` itself (`web/src/runtime/cases.tsx:65`, `:91`; `web/src/runtime/clients.tsx:66`; clients goes through `staffApi`). None of them mounts anything from `PlatformFrame`.
* Example: the Owner publishes "Planned outage Saturday 02:00-04:00 UTC". An immigration consultant spends the day in Leads, Pipeline and a case. They never see it.
* The row says "Every signed-in firm page shows the banner in the frame" and the concept's job says "at the top of every page". The browser test opens a PF-6 page, so it passes while the row is not met.
* PF-16's trial banner has the same reach, but that is a billing nudge for Owners and Admins. An outage notice is for everyone.
* Fix: make `platform-banner.tsx` one self-contained component (reads its own token; draws nothing without one) and mount it in the three signed-in firm frames: `PlatformFrame`, `SalesFrame` and the cases area's frame (`cases.tsx` and `clients.tsx`, where a staff token exists). That is one line each. Not the shared `components/frame.tsx`: it also draws the Studio. The files are outside the row's Touch list, so this is question 1. Add a step to the browser test: the bar shows on `/front-office/leads`.

**M1. The dialog's "anything else: Retry" covers answers that never succeed on a retry.** *Needed for the proof.* Fact on the code, high confidence.
* What breaks: BR-6 names 422, `BANNER_OVERLAP`, `STALE_VERSION` and `SAME_VALUE`. Part 1 also answers:
  * 409 `BANNER_ENDED`: the banner ran to its end or another Owner pressed End now while the dialog was open (`service.ts:146`);
  * 404 `BANNER_NOT_FOUND` (`:163`, `:171`);
  * 403 `MISSING_PERMISSION`: the Owner role was taken away (`:169`);
  * 401 `SESSION_REVOKED` (`:166`).
  Each of these falls into "one line with Retry", and Retry gets the same answer again.
* Example: an outage runs late. At 03:59 the Owner opens Edit on the current banner to move its end to 05:00 and saves at 04:01. The banner ended at 04:00, so the answer is `BANNER_ENDED`. The Owner presses Retry three times, and firms see nothing.
* Fix:
  * `BANNER_ENDED`: say "This banner has ended, so it cannot change. Publish a new one." The button reads "Publish a new one" and opens Publish with the typed messages kept.
  * 404: say "This banner is gone." Close the dialog and reload the list.
  * 403: the console's not-allowed words, with no Retry.
  * 401: the console's own sign-in path (as other console pages do).
  Also use `BannerList.canChange` (`contract.ts:96`) to hide Publish, Edit and End now when it is false. One browser fail case: an edit made after the end gives the ended words, not Retry.

**M2. The Edit dialog hides from the Owner what happens to people who already dismissed the banner.** *Needed for the proof.* Fact on the code, high confidence. The risk is judgment.
* The fact: part 1 hides a banner only while it is dismissible and dismissed by that person (`service.ts:205`, `b.dismissible && dismissal`). The dismissal is per banner id, not per version.
* What breaks:
  * (a) The Owner edits the message of a current, dismissible banner: "Outage moved to Sunday". Everyone who dismissed the Saturday text never sees the change.
  * (b) The Owner turns "Firm users can dismiss it" off on a current banner. It comes back for everyone who dismissed it.
* Neither is wrong in part 1, but the Owner cannot guess either. EXPERIENCE §1 asks for "a helpful explanation where it is used". Today the Owner would act wrongly in case (a) and be surprised in case (b).
* Fix: copy only, in Edit of a current banner. Under the messages: "People who dismissed it will not see this change. To tell everyone again, use End now and publish a new banner." Under the dismissible switch, when it goes from on to off: "It comes back for everyone who dismissed it." Add one step to the browser test (case a).

**M3. The firm bar's own clock hides a banner whose end was just moved later, then shows it again up to 5 minutes later.** *Needed for the proof.* Fact on the design, high confidence.
* What breaks: BR-8 hides the bar "at `endAt` (a timer from the answer)", and `inWindow(b, now)` judges the window by the browser's clock. Two cases go wrong:
  * The Owner extends an outage banner's end (the common edit). Every open page drops the bar at the old end, so firm staff read the outage as over. The bar comes back at the next 5-minute read.
  * A browser whose clock runs fast hides the bar early. One that runs slow keeps it after its end. The server has already decided the window (`service.ts:195-198`).
* Fix: when the timer fires, read `GET /api/platform/banner` again and show what it answers (one read per user at that moment). Drop `inWindow` from the client: the answer is already windowed, and `FirmBannerView` carries no `startAt` for it to judge anyway. Change the Node test to "at the timer the bar re-reads; an extended end keeps it".

**m1. The copy "at their next page" does not match BR-8.** *Needed for the proof.* Fact.
* BR-8 reads on load, every 5 minutes and when the tab becomes visible. Moving between pages in the app does not reload the frame, and the trial banner's query keeps its answer for 60 s (`trial-banner.tsx:37`).
* Fix, either:
  * re-read on each navigation, as `PlatformFrame` already does for `me` (`frame.tsx:94`); or
  * say "within 5 minutes" only.
  Prefer the first: it costs one indexed read per page, and End now then works at the firm user's next click.

**m2. End now on a scheduled banner says "Firms stop seeing it".** *Needed for the proof.* Fact.
* For a scheduled banner, End now sets its end to its start (`service.ts:138`), and firms never saw it.
* Fix: on a scheduled banner, the dialog says "Cancel this scheduled banner? Firms will not see it." and the button reads "Cancel it". On a current banner, keep the concept's words.

**m3. "Show it" has nothing to show when the database catches the overlap.** *Needed for the proof.* Fact.
* Only the check's 409 carries `other` (`service.ts:186`). The exclusion-constraint path answers the same 409 without it (`:188`).
* Fix: show "Show it" only when `other.id` is on the page. Otherwise show the words alone.

**m4. The "n / 300" counter must count what the server counts.** *Needed for the proof.* Fact.
* The server trims the message, then counts code points (`contract.ts:50-51`, `[...s].length`). `"⚠️ Maintenance"` is 14 by the server's count but 15 by `.length` (two UTF-16 units). A message with trailing spaces would show 301/300 in the dialog yet be accepted.
* Fix: the counter uses `[...value.trim()].length`. Test one emoji case in the Node check.

**m5. New time helpers duplicate ones the console already has.** *Not built* (STANDARDS §7 "no duplicated logic"). Fact.
* `web/src/modules/system/privacy/contract.ts:77-88` already has `localBox(d)` and `fromLocalBox(v)`: a datetime-local value in the browser's zone, to and from ISO. `system/contract.ts:66` has `momentWords` ("… UTC"), the console's time style (PF-113 challenge m3).
* `banner-time.ts` would add a third copy of each, and inWindow goes under M3.
* Fix: move `localBox`/`fromLocalBox` to one shared place, or import them where they are. Keep the Kolkata and Toronto DST round-trip test against them. Concept question 3 then disappears. If a file is still needed, name it in `modules/system/`, not `lib/`.

**m6. The console's preview must not pull in the firm session.** *Needed for the proof.* Judgment.
* No file under `modules/system/` imports from `modules/platform/` today. A preview "exactly as firms see it" will import the bar.
* Fix: split `platform-banner.tsx` into two parts:
  * a props-only `BannerBar({ messageEn, messageFr, severity, dismissible, onDismiss? })`, which the console's preview imports;
  * the connected part, which reads `staffApi`, `useStaffToken` and the timers.
  Key the read by token, as `TrialBanner` does (`trial-banner.tsx:37`), so a second person signing in on the same browser never sees the first person's dismissed state.

**m7. Focus after Dismiss needs a named target.** *Needed for the proof.* Judgment.
* "The page's main heading" is not one element in every firm frame. Most pages' `h1` has no `tabIndex`.
* Fix: focus the frame's `<main>` (`components/frame.tsx:117`, given `tabIndex={-1}` once), or the first `main h1` with `tabIndex={-1}` set before the focus. The keyboard pass checks that focus is not on `<body>`.

**n1 (part 1's reviewer's Nit: Hangul filler and blank braille pass `VISIBLE`). It does not belong in this part as written.** Fact on the files, judgment on the place.
* The fix changes the server's rule (`contract.ts:49`) and part 1's test (`tests/check_pf114_banner.ts`). The concept says "Nothing new on the server" (§2). Neither file is in part 2's Touch list. The screen needs no client change: the dialog shows the API's field words (`review-round3.md`, Questions).
* Putting it in part 2 would mix a server rule into a screens PR, against "one small item = one PR". A screens reviewer would also be judging a contract change without part 1's breaker context.
* Fix, in order of preference:
  * (a) fold it into #4929 before it merges: one line and one test step, if the Lead allows a round 4;
  * (b) a separate one-commit runtime PR after #4929.
* If the Lead still wants it in part 2: the concept must say so in §2, add `contract.ts` and the test file to Touch, and the PR body must flag the server change for the reviewer.

## What is sound
* The contract is used as written. The six routes, `fields` on 422, `BANNER_OVERLAP` words, `STALE_VERSION` with `current`, `SAME_VALUE` and `BANNER_NOT_DISMISSIBLE` all match `service.ts`. No server change is needed for the screens; the Hangul fix is n1.
* Start shown read-only once started, matching the 422 on `startAt` (`service.ts:118`). No Edit on an ended banner (`:146`). "A start in the past means now" (`:99`, `:119`).
* The plain-text rule (React text, never HTML, a URL stays text) is right for SA-12-23 "No link". So are severity by icon and word, `lang="fr"` on the French, and Dismiss only when dismissible.
* A failed read draws nothing, and a 404 on dismiss keeps the bar hidden. Both are right: the bar never invents a banner.
* Owner-only page (concept question 2): agree. The menu key is already `:manage`, and the row names no viewer.
* A 5-minute poll with no push (concept question 1): agree, with M3's re-read at the timer and m1's re-read on navigation.
* The layout fits EXPERIENCE §3 Workspace and §2 (long text one line with full text on hover in History). Advanced is closed by default (SA-12 §3.11). There is one primary button per view.
* The scope stays inside the row. The best-in-class section is honestly marked Unverified.

## Back-end plan
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| Showing now / Scheduled / History | `plat_banner` | `GET /api/system/banners` (part 1, unchanged; `canChange` used, M1) | BR-1, BR-2 | browser: one current, one scheduled, history; no id or `staff:` text |
| Publish dialog | `plat_banner` + audit line | `POST /api/system/banners` | BR-3, BR-6, m3, m4 | browser: Warning publish; overlap words (with and without `other`); counter by code points (Node) |
| Edit dialog | same | `PATCH /api/system/banners/:id` + `expectedVersion` | BR-4, BR-6, M1, M2 | browser: stale reload; edit after the end gives the ended words; the dismissed-users hint on a current banner |
| End now / Cancel it | same | `POST /api/system/banners/:id/end` | BR-5, m2 | browser: End now, then the second publishes; scheduled → "Cancel it" |
| Firm bar (3 frames, B1) | `plat_banner`, `plat_banner_dismissal` | `GET /api/platform/banner` on load, navigation, 5 min, visibility, and at `endAt` (M3) | BR-7, BR-8 | browser: shows on a PF-6 page and on `/front-office/leads`; extended end keeps it at the old end |
| Dismiss | `plat_banner_dismissal` | `POST /api/platform/banner/:id/dismiss` | BR-9, m7 | browser: gone, focus on main, gone after reload and in a second context; another user still sees it |

## Questions for the founder
1. **Should the platform banner show in Sales and in Cases and Clients too, not only in My account, Settings and Bookings?** *Recommend: yes, one line in each of the three signed-in firm frames (B1).* This adds `front-office/sales/sales-frame.tsx`, `runtime/cases.tsx` and `runtime/clients.tsx` to Touch. Otherwise the concept and the row must say "on My account, Settings and Bookings pages", and an outage notice can be missed by staff who are working cases.

## Lead response

(Lane's answers for the Lead, 4 Dec: every objection accepted and written into concept-part2.md: B1 → mounted in the three firm frames, question 0; M1 → each code its own words and action, actions only with canChange; M2 → two hint lines; M3 → the timer only re-reads the server, no client inWindow; m1-m4, m6, m7 as fixed; m5 → the console's localBox/fromLocalBox/momentWords imported, no lib/ file; n1 → kept in this part's first commit c8bedc5, named in Touch and flagged in the PR body, question 3. The Lead's own response goes below.)


## Agreement

## Build discoveries

(Lane, 4 Dec, build round 1:) (1) Loading on the Banner page is the console's text line ("Loading the banners…"), as every other console page, not a skeleton (review N3). (2) A stale answer reloads the dialog's fields from the banner as it stands (BR-6's "what was typed is kept" holds for every other refusal; breaker N4). (3) A 404 or an ended banner while editing turns the dialog into Publish with the words kept (BR-6 said "closes"; keeping the words open is one step fewer; breaker N1). (4) The firm bar reads on every page the person opens (staleTime 0, and on a route change in the Cases and Clients frames), so End now's "at once on a page they open next" holds (review I1).

