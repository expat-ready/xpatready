# FO-7m (monthly trust check, R1.58): review round 3

Reviewer: Opus 5.5. I did not build this. 4 Dec 2026. Round 3 was allowed by the tech lead (Lead 15). It covers only the diff, as REVIEW.md §6 and P-277 (round 2 is diff only) require: `git diff b06da43408de27b2f96fff42a3e52370151369b4 0cb83db9ef7913e323ed8ed29fa9406cb2dd1bd4 -- …/prototype/studio`. That is one commit, `0cb83db9e`, with five files. The commits between them add only records under `product/screens/FO-7m`. **Risky PR** (money): REVIEW.md §5 (LR-133, risky pull requests) applies.

**0 Important, 2 Nit, 0 Pre-existing**

Journey score: not walked again. This round covers only the diff. The round-2 score (9 / 10, `journey-test-reviewer-FO-7m-2026-12-04.md`) still stands. The two changed paths (a refusal followed by a correction, and the firm's day against the browser's day) were run as browser cases B7 and B8 below.

## The two asked fixes

1. **The firm's "today" comes from the server (LR-138: dates use the firm's zone through localDate(zone, clock)).** Fixed at the root cause.
   * `service.ts:113`: `history` now returns `today = localDate(await firmZone(tx, f), this.clock.now())`. This uses the same function and zone as `cutOff` (`service.ts:134-135`), so the screen's latest date and the server's refusal cannot disagree.
   * `contract.ts`: the History type requires `today`.
   * `page.tsx:202`: `today` reaches CheckForm from the page's probe. The browser's `todayLocal` is removed, and no browser date is left in the form.
   * `dayBefore` and `lastMonthEnd` (`contract.ts:54-63`) do their arithmetic in UTC on the date string. A browser at UTC−12 therefore cannot move them by a day. B8 shows this: `max` was 2026-12-03, the firm's yesterday.
   * The test can fail. The firm is at UTC+14 and the browser at UTC−12, which are 26 h apart, so at any time of day the browser's date is 1 or 2 days behind the firm's. The old code would therefore have set a lower `max` and shown "Choose a day before today".
   * The API case checks both Toronto and Kiritimati against Postgres's own `now() at time zone`.
2. **Break m-a: a corrected zero difference asks for no note and stores none.** Fixed at the root cause.
   * `page.tsx:50`: `needsNote` now depends only on the figures shown. It no longer includes `|| noteError`.
   * The POST sends a note only `needsNote && note.trim()`. `mutationFn` is rebuilt on every render, so it sees the same `needsNote` that `submit` checked.
   * B7 corrects to zero and checks that the note field closes. It then types a note during a difference, corrects to zero and saves. The stored row is `<none>|0`.

## Attempts to break the fixes (all held)

* **A zone where the firm's day differs from UTC:** B8, Kiritimati, as above.
* **A refusal whose reload still shows a difference:** B3. The parts reload to CAD 174.50 and the note field opens with its error.
  * Between the refusal and the reload, the shown difference may still be 0, so the field stays hidden for a moment. The "Not saved" notice explains in words in the meantime, so the refusal is never silent.
* **A refusal followed by a date change:** the new date's parts load first, and `needsNote` stays false until a non-zero difference is shown. Nothing is sent with a hidden note. The earlier refusal's error can still show early; see Nit 1.
* **Page left open past the firm's midnight:** see Nit 2. It only errs on the safe side: the screen never offers a date the server refuses.

## Runs on `0cb83db9e`

* API suite: `npx tsx --tsconfig api/tsconfig.json tests/check_fo7m_monthly_check.ts` gives **35 passed, 0 failed**. The round-3 case passed.
* Browser suite: built with `tools/web-fresh.sh build`, run on an isolated copy `fo7mr3` on :4476 with `PLATFORM_IDENTITY=local`. Result: **16/16 passed**, including B7 (both cases) and B8 (`["2026-12-04","2026-12-03","2026-12-03"]`). The copy was stopped afterwards and its database removed.

## Findings

1. **Nit: `page.tsx:58` with `:50`. Bug class: stale field error.**
   * What happens: `noteError` is no longer used to decide whether the field shows, but it is kept after a refusal. If the user then changes the date, or edits the bank figure to zero and back, the field reappears with "Add a short note about the difference." before any new Save.
   * Fix: clear `noteError` when `needsNote` turns false, for example `React.useEffect(() => { if (!needsNote) setNoteError(null); }, [needsNote])`, or clear it on date and bank changes.
2. **Nit: `page.tsx:174` with `:202`. Bug class: cached clock value.**
   * What happens: the firm's `today` is read once by the probe (`refetchOnWindowFocus: false`, `web/src/lib/api.ts:46`). A page left open across the firm's midnight keeps the old day until it is reloaded, and refuses the newly ended day with "Choose a day before today". This is the safe direction only.
   * Fix: none needed now. Alternatively, give the probe a `refetchInterval` (for example 10 min) or refetch it when the date field is focused.

## Questions (left-out work, P-582)

* Neither cleanup is in a `finally`: the time-zone setting added by the API round-3 case (`tests/check_fo7m_monthly_check.ts:164-166`) and the one added by B8 (`tests/check_fo7m_monthly_check_browser.ts:147-157`).
  * A failure in between leaves the firm in Kiritimati.
  * The API suite then stops itself with a clear STOP on the next run (line 163), so nothing is silently wrong.
  * The browser suite runs on a fresh copy each time.
  * If the Lead wants it, this test-hygiene item can get a row. It is not a finding.

Reviewer: Approve 0cb83db9ef7913e323ed8ed29fa9406cb2dd1bd4
