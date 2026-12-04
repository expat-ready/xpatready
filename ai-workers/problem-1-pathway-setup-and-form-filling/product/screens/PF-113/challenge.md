# PF-113 part 2 — fresh challenge (3 Dec 2026)

Fresh challenger (skill screen-concept, part B), did not draft the concept. Read: `concept-part2.md`, `design/part2-board.html`, `HANDOVER.md`, the PF-113 row (`BACKLOG.md:252`), `EXPERIENCE.md` §1–§5 and §7, `STANDARDS.md` §2–§6, and the code named below. Paths shorten `prototype/studio/` to `studio/`.
**Sources:** `ai-workers/tools/freshness.sh` stops with an error (`code/README-copies.md` not found): the team's code capture is not in this cloud copy, so the team's maintenance screen is **Unverified** here. I did not guess at it. No `domain/` case touches this row: maintenance is platform-wide and has no program or category, so sides (1) and (5) find nothing.

## Verdict
**Build after these changes.** 1 Blocker, 3 Major, 6 Minor. The split is sound. The time it takes firms to get back after Turn off, the history's "who", what counts as "back", and the indicator's start-up value need fixing before the build.

## Objections

**B1. "Firms and clients get their pages back within 5 seconds" is false. With an end set, the page can wait up to an hour.** *Needed for the proof.* Fact, high confidence.
* What breaks: the page waits for `Retry-After` (BR-9). The guard sets it to `min(3600, max(30, seconds to the end))` (`studio/api/src/platform/maintenance/guard.ts:28`, `:38`). With no end it sends no header, so the page waits 60 s (concept's Sample).
* Example: the owner turns on at 22:00 with an end at 02:00, then turns off at 22:20. A firm user's page waits until 23:00 before it checks again. The Turn off dialog (BR-5, §5) promised 5 seconds. The 5 s is the guard's cache (`state.ts` REFRESH_MS). The browser's wait is separate.
* The browser test "comes back within Retry-After + 5 s" still passes at 3605 s, so it does not catch this.
* Fix: the page's wait = min(Retry-After or 60, **30 s** Sample), and at least 5 s. The probe costs one cache read in the guard, with no database read. Change the copy to "within about 30 seconds". Test with an end 2 h ahead: back within 35 s.
* The row says "retries after Retry-After", so this cap goes to question 1.

**M1. The history's "who" and the "In force now" card's "by" would show an internal id, not a person.** *Needed for the proof.* Fact, high confidence.
* What breaks: `GET /api/system/maintenance` returns `actor` and `changedBy` as `staff:<id>` (`studio/api/src/platform/maintenance/state.ts:192`, `:168`; check `migration.sql:47`). No name comes with them.
* EXPERIENCE §5 says no ids on the main path. The scorecard's "UXL-07 N/A (no ids shown)" is wrong. The board shows "Platform Owner (sample)", which the API cannot supply.
* A list of staff names needs `system/platform-user:manage` (`studio/api/src/platform/system-identity/routes.ts:11`). The Platform Owner is not shown to hold it.
* Fix: part 1's read returns `actorName` and `changedByName`, joined to staff in the same read: one query, no N+1 (STANDARDS §5). Add it to part 1's test. Add `maintenance/state.ts` to Touch.

**M2. BR-9 reads "anything else" as "the door is open", so a server restart during maintenance lifts the page too early.** *Needed for the proof.* Judgment, medium-high confidence.
* What breaks: maintenance is when deploys and restarts happen. While the API is down, the probe gets a network error, or a 502 from the Vite proxy (`studio/web/vite.config.ts` proxies `/api`). The concept counts 200, 401 and 403 as open, but "anything else" also lets these through.
* Example: the page goes away and shows "ExpatReady is back". Every refetch then fails, and the firm user sees error notices instead of the calm page.
* Fix: the door is open only on a 2xx or 4xx answer to `GET /api/session`. A network error or any other 5xx keeps the page and tries again after the same wait. One fail case in the web test.
* `GET /api/session` itself is a valid probe (verified). It is `@OpenRead` and works without a person (`studio/api/src/main.ts:63`). It is outside `/api/system` and `/api/health`, so the guard closes it during maintenance (`guard.ts:24-26`).

**M3. The indicator's source is not stated. Read from the guard's cache, it shows "Maintenance is ON" at start-up.** *Needed for the proof.* Fact on the code, high confidence. The risk is a judgment.
* What breaks: the cache returns `UNKNOWN = { on: true, unknown: true }` until the process has read the state once (`state.ts:65`, `:81`, `:88`). If `/indicator` returns `cache.get()`, the band shows ON after a slow first read, which breaks BR-1 "never invents ON". If it reads the database, every staff tab adds one read every 30 s.
* Fix: read the cache. Return `{ on, estimatedEnd, known }`, with `known: false` while UNKNOWN. In that case the band keeps its last answer, or shows nothing. Add one fail case to `check_pf113_maintenance.ts`.

**m1. BR-10 contradicts BR-11 on the error toast.** *Needed for the proof.* Fact.
* `useAction`'s `onError` always pushes a danger toast with `e.message` (`studio/web/src/lib/api.ts:68`). For a 503 that message is the guard's `detail` "EN / FR" (`guard.ts:40`). The observer "changes nothing the caller gets", so the toast still appears: under the overlay, and then visible for up to 9 s after the return.
* Fix: `useAction` skips the toast when the error is the maintenance 503 (`ApiError.problem.code`). This is one line, and the test's toast count is 0.

**m2. Focus with `inert` is not specified.** *Needed for the proof.* Judgment.
* When the app goes `inert`, the focused element loses focus, and keyboard and screen-reader users are left on `<body>`.
* Fix: on show, focus the page's heading (with `tabIndex=-1`). On return, put focus back on the element that had it, if it still exists. Announce "ExpatReady is back" from a polite live region that is already mounted outside the inert tree. Test this in the keyboard pass.

**m3. The console's times are in UTC everywhere else, but the band and page show IST.** *Needed for the proof.* Fact.
* `momentWords` prints "… UTC" (`studio/web/src/modules/system/contract.ts:62-65`). BR-1 and §5 show "02:00 IST", which mixes two clocks on one console.
* Fix: the band, the card and the history use `momentWords` (UTC). The dialog's picker shows the browser zone and the UTC equivalent beside it. The firm page stays in the reader's local time, as the concept says.

**m4. The "start-up: its own words" state cannot be told apart.** *Needed for the proof.* Fact.
* The 503 body for UNKNOWN has no marker. It carries only the start-up messages, `estimatedEnd: null` and `Retry-After: 5` (`state.ts:65-66`, `guard.ts:38`). The page would show "No end time was given" under the start-up words.
* Fix: drop the separate state. Show the body's own messages, and hide the "no end" line when `Retry-After` is 10 s or less. Or have part 1 add `startingUp: true` to the body. Prefer the first, which needs no API change.

**m5. A stale page can overwrite another owner's change.** *Needed for the proof.* Judgment, medium confidence.
* POST has no version (STANDARDS §4 optimistic concurrency; EXPERIENCE §4 "conflict" state).
* Example: owner A's open page still shows the old messages and saves "Change message or end" over owner B's newer change.
* Fix, with no API change: refetch GET when the dialog opens, and again just before submit. If `changedAt` has moved, say "Changed by <name> at <time>; review before saving" and reload the fields.

**m6. The observer must be importable without a window.** *Needed for the proof.* Judgment.
* `check_pf113_maintenance_web.ts` runs in Node, and `lib/api.ts` patching `window.fetch` when it loads would throw there. Vite's hot reload would also wrap `fetch` twice.
* Fix: put the pure parts in `web/src/lib/maintenance.ts`: `isMaintenance(url, status, body)` and `retryAfterSeconds(header, now)`. Install the wrap once, behind a flag. Call `clone()` only when the status is 503, so file downloads are never teed. The file count was checked: 34 files under `web/src` call `fetch(` directly. Name the new file in Touch.

## What is sound
* The guard lets every path outside `/api` through (`guard.ts:11-14`), so the web app loads and can draw its own page. The console calls only `/api/system` (`studio/web/src/modules/system/session.ts:5`, `:77`; no other `/api` call under `modules/system`), so it keeps working while maintenance is on.
* Noticing the 503 in one place, instead of changing 34 call sites, is right. Nothing in the web app uses XMLHttpRequest, EventSource or sendBeacon, so wrapping `fetch` covers everything.
* Checking `code: "MAINTENANCE_MODE"` rather than any 503, and never showing the page on `/system/*`, are right.
* The 422 `fields` shape, the 500-character and 30-day limits, `SAME_STATE`, and reason-only Turn off all match part 1 (`state.ts:56-58`, `:133-141`, `:181-194`).
* The new `/indicator` route is needed: part 1's GET needs the key, and SA-12-22 says the whole console shows the indicator. It is small, uses `@AnySystemStaff`, and returns no message, reason or who.
* Frame already has a `band` slot (`studio/web/src/components/frame.tsx:86`, `:114`).
* Keeping the app mounted under `inert` (BR-10) is right. So is not re-sending saves (the concept's Q2): agreed.
* The scope stays inside the row. Nothing is added.

## Back-end plan
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| Band | `plat_maintenance` via MaintenanceCache | new `GET /api/system/maintenance/indicator` → `{on, estimatedEnd, known}` | BR-1, M3 | part 1 suite +1: any staff 200; none → 401; no message, reason or who; UNKNOWN → `known:false` |
| In force card + History | `plat_maintenance`, `plat_maintenance_event` (50) | `GET /api/system/maintenance` + `changedByName`, `actorName` (M1) | BR-7 | part 1 suite: names present, no `staff:` text |
| Turn on / Change / Turn off | same | `POST /api/system/maintenance` (part 1, unchanged) | BR-3 to BR-6, m5 | browser: 422 on fields, 409 words, refetch before submit |
| Firm and client page | 503 body + `Retry-After` | any closed `/api/...`; probe `GET /api/session` | BR-8, BR-9, B1, M2 | web: classify and wait (cap 30 s, floor 5); browser: back within 35 s with an end 2 h ahead; a 502 keeps the page |
| No lost input | none (client only) | none | BR-10, m1, m2 | browser: typed text kept, 0 toasts, focus back |

## Questions for the founder
1. **Should firm and client pages come back within about 30 seconds of Turn off, even when an estimated end is set?** *Recommend: yes, the page checks every 30 s at most (Sample).* If not, pages follow Retry-After, which can be up to an hour, and the Turn off dialog must say "within an hour".
2. **Should the console show who made each maintenance change by name?** *Recommend: yes, add the name to part 1's read (one small API change).* If not, show the role ("Platform Owner") only, never an id.

## Lead response
**The builder's answers (screens lane, 3 Dec), for the Lead to accept or change; every finding accepted and written into `concept-part2.md`:**
* **B1** accepted (checked: `guard.ts` RETRY_FLOOR_S 30, RETRY_CEIL_S 3600): BR-9 caps the wait at 30 s, at least 5 s; Turn off says "within about 30 seconds"; browser test: end 2 h ahead, back within 35 s. The cap is concept question 1.
* **M1** accepted (checked: `actor` is `staff:<id>`, migration line 52): part 1's GET adds `changedByName` and `actorName` in the same read; Touch adds `maintenance/state.ts` and `routes.ts`; UXL-07 note corrected by BR-7. Concept question 2, with the indicator route.
* **M2** accepted: only a 2xx or 4xx on `GET /api/session` opens; a network error or other 5xx keeps the page; one fail case in the web test.
* **M3** accepted (checked: `get()` returns UNKNOWN `on: true` before the first read): `/indicator` reads the cache and answers `known`; `known: false` never shows ON; one fail case in part 1's suite.
* **m1** accepted: `useAction` skips the toast for `MAINTENANCE_MODE`; the browser test counts 0 toasts.
* **m2** accepted: focus to the heading on show, back to the earlier element on return; live region outside the inert tree.
* **m3** accepted (checked: `momentWords` prints UTC): band, card and history in UTC; the picker shows the local zone and the UTC equivalent; the firm page stays in the reader's local time.
* **m4** accepted, first option (no API change): the "no end" line is hidden when `Retry-After` ≤ 10 s.
* **m5** accepted: BR-5b re-reads before opening and before submit; a moved `changedAt` stops the send with "Changed by <name> at <time> UTC; review before saving".
* **m6** accepted: new `web/src/lib/maintenance.ts` (pure parts), one guarded install, clone only a 503.
* Founder questions 1-2 here are the concept's questions 1-2 (same recommendations); the concept keeps at most three.

## Agreement
**Approved by the tech lead (Lead 12, 4 Dec, PR #4845 comment, on head 51ccefc1d; P-223 (4): no board, approval after this independent challenge).** Every finding (B1, M1-M3, m1-m6) answered in `concept-part2.md`. The concept's questions:
1. Firm and client pages check again every 30 s at most, at least every 5 s (Sample); Turn off reaches a firm page within about 30 s and its dialog says so; the browser test proves it with an end 2 h ahead (back within 35 s).
2. Both small API changes ship in this part: part 1's GET adds `changedByName` and `actorName` in the same read (one query); new `GET /api/system/maintenance/indicator` answers `{on, estimatedEnd, known}` from the cache to any signed-in console staff member, no key. The row's Touch list adds `api/src/platform/maintenance/state.ts`, `api/src/platform/maintenance/routes.ts`, `web/src/lib/maintenance.ts` and `web/src/main.tsx`.
3. French ships labelled Sample until someone checks it, in the PR and in `qa/built/PF-113.md`.

Also agreed: a save that hit the 503 is never re-sent by itself. Next: the screens build of PF-113 part 2 from the concept; acceptance test `tests/check_pf113_maintenance_browser.ts`, plus `tests/check_pf113_maintenance_web.ts` and the cases added to `tests/check_pf113_maintenance.ts` (§6).

## Build discoveries
(empty)
