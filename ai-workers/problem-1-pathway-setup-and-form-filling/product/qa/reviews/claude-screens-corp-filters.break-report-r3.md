# CORP-FILTERS break report, round 3 (PR #7383)

Round 2: `claude-screens-corp-filters.break-report.md` (head 9d4d027c). This round covers head b37a246cc1ead057c536812b3c04288b9d9571c5, whose diff since round 2 touches `web/src/runtime/cases.tsx` (loadMore, At-risk count span, `matched = q ? searched : ofKind`), `web/src/runtime/clients.tsx` (showMore) and comment lines in `api/src/clients.ts` and `api/src/runtime.ts`.

## Set-up
I ran my own copy, `screens_corpb`, on :4448 with `PLATFORM_IDENTITY=local`. It is now stopped and its database removed. The row's check ran 46/46. I then added:
- 60 Company clients. The first one holds 160 corporate cases, C-2098-00001…00160.
- 1 Person client with 140 recent individual cases (C-2097-…) and 3,000 older ones (C-2096-…).
- At-risk marks on all 300 recent cases and on the oldest individual case, 303 at risk in all.

Plans: "team" (corporate offered) and one with ACTIVE_CORPORATE_CASES 0 ("plan off"). I used Playwright, sometimes adding an API delay of 0.6–3 s, or a 500 answer on the `ids` reads.

## Round 2 findings
- **m3 fixed on both lists.**
  - **Cases:** on `/cases?kind=corporate` I pressed Load more twice ("150 corporate cases shown"), switched to the plan off, then pressed Load more by keyboard with a 0.8 s delay. Over time:
    - "150 corporate cases shown"
    - then the old page 1, "50 corporate cases shown", all C-2098 rows
    - then "50 cases shown" at `/cases`, with no kind pressed and the filter gone.

    No individual row ever sat under "corporate".
  - **Clients:** on `/clients?kind=corporate` the page read "50 of 60 corporate clients shown". I switched to the plan off and pressed Show more: "50 of 68 clients shown", `/clients`, filter gone, no row under a corporate label.
  - **Back on:** with the plan back on, I reloaded. Corporate Load more gave 100 corporate cases and Show more gave "60 of 60 corporate clients shown". Switching off and straight back on between two pages appended normally (150 corporate, 0 individual).
  - **Not addressed:** round 2's side note still stands. The filter disappears without a word, and focus lands on BODY. Focus also goes to BODY after a normal keyboard Load more, so this is not new to the fix.
- **m4 fixed.**
  - **How I tested:** at 1440 and 1024 px, with At risk on and off and a 1.2 s delay, I clicked Individuals, then Corporate, then All, and sampled positions every 30 ms.
  - **Result:** the At-risk button kept one width (123 px; 125 px when pressed). Its text went "At risk " → "(143)" / "(160)" / "(303)". Corporate's x stayed within 1249–1253 (1440 px) and 709–713 (1024 px), compared with 1206–1241 in round 2.
  - **What is left:** a 2 px move, from the kind buttons' own pressed style.
- **m5 fixed.**
  - `?filter=at-risk&kind=individual` and `&kind=corporate`: 4 `ids` reads each, one filter set.
  - `?kind=corporate` (At risk off, for the count): 4 reads.
  - `&q=C-2098-00`: 4 reads.
  - `&kind=corporate&q=C-2098-00`: 8 reads in two distinct sets, the kind (for the count) and kind plus search (for the list). The 8 are needed.

## New findings
- **m6 (Minor): after the plan stops offering corporate, the At-risk list can label every kind's cases "corporate".**
  - **Steps:**
    1. Open `/cases?filter=at-risk&kind=corporate`: "At risk (160)", 160 rows.
    2. Wait more than 2 s (the query stale time).
    3. Switch the firm to the plan off.
    4. Open a case and press Back while `/runtime/cases` page 1 is slow (3 s delay on that request only).
  - **Actual:** for about 3 s the page shows "At risk (303)", "303 at-risk corporate cases shown" and 303 rows with Corporate pressed. 143 of those rows are individual. After that comes "303 at-risk cases shown" at `/cases?filter=at-risk`. Without a delay, page 1 usually answers first and the window does not show (3 runs).
  - **Cause:** the `ofKind` read refetches on remount with `kind=corporate&ids=…`. On that plan the server drops the kind (`api/src/runtime.ts:1224`, `offered` false). `keptOf` (`web/src/runtime/cases.tsx:217-224`) ignores the answer's `corporate_offered: false`, and the button and list use that set (`cases.tsx:228,231`). This is the same fault m3 fixed for Load more.
  - **Should:** an `ids` answer with `corporate_offered: false` is never used as a kind's set. Drop it, or let it reset the kind as page 1 does.
- **m7 (Minor): under a kind with no search, a failed At-risk read says "The search could not be run" and offers no way to retry.**
  - **Steps:** open `/cases?filter=at-risk&kind=corporate` (or `kind=individual`) with no `q`, and make the `ids` requests answer 500.
  - **Actual:** the Notice reads "The search could not be run · Something went wrong." There is no action, and the At-risk button silently loses its count. The same title shows with a search, where it fits. Since the m5 change, this error is the button's own count read (`ofKind`, `retry: false`), so nothing ever retries it. See `cases.tsx:226,239`.
  - **Should:** with no search, the title names the list ("At-risk cases could not be loaded"), and the notice offers Try again, as the Clients list's error does.

## What held (round 3)
- **Loading:** under a kind, a search or both, a skeleton shows while the `ids` reads run. The At-risk button's text then reads "At risk " and its accessible name is "At risk". The count arrives without moving anything.
- **Accessible name:** "At risk (N)" in the `group "Show"` ARIA snapshot, both pressed and not pressed.
- **Empty states:**
  - Corporate with nothing at risk: "At risk (0)" and "No corporate case is at risk".
  - `kind=corporate&q=zzz`: "No at-risk corporate case matches "zzz"".
  - `kind=individual&q=C-2098-00`: "No at-risk individual case matches …", with the button at (143).
- **Counts agree:** the button count and the count line matched the rows shown:
  - corporate 160/160, individual 143/143, All 303/303, search plus kind 160 rows;
  - after one corporate case left the list, (159) and "159 at-risk corporate cases shown" over 159 rows, following a visit to a case and Back.
- **Layout:** no sideways scroll at 1440 px, 1024 px or 512 px (200 % zoom). No page errors in any run.

**Verdict on b37a246cc1ead057c536812b3c04288b9d9571c5: m3, m4 and m5 are fixed. No Blocker or Major is open. 2 new Minors (m6, m7) are open.**
