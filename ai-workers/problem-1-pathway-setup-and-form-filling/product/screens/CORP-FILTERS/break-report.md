# CORP-FILTERS (R1.80, P-1040): break report

PR #7383, branch `claude/screens-corp-filters`, commit 01babc33550ed29bc660abc26519a84d4500159b. Isolated copy `screens_corpb` on :4448
(`PLATFORM_IDENTITY=local`), stopped afterwards. Seeded the way the row's test does (`tests/check_corp_filters_browser.ts`):
2 Company clients, an LMIA file, a Company case, 2 linked worker cases, then 90 more clients, 120 mixed cases and 20,000
individual cases, plus 3 at-risk marks. Scope: the "What was built" list in the PR (the filter on both lists, `corporate_offered`,
address, search, paging, count line, At-risk filter beside it). Paths below are under `prototype/studio/`.

**Verdict on 01babc33550ed29bc660abc26519a84d4500159b: not ready to merge. No Blocker, 2 Major, 2 Minor.** The data rule, firm
isolation, validation and paging all held. The problems are in the browser: keyboard focus is lost, and the At-risk filter
combined with a kind loses cases at scale.

## Findings

### M1 (Major): Choosing a filter removes the filter itself, so keyboard focus is lost and the layout jumps
- Steps: on `/clients` or `/cases`, Tab to "Corporate" and press Enter (any choice not already cached). Checked with Playwright,
  with a 1.2 s API delay so the loading state can be seen.
- Actual: while the new list loads, `[data-kind-filter]` is gone (count 0). `document.activeElement` becomes `BODY` and stays
  there after the list returns, on both lists. A screen reader never hears the new pressed state. On Cases with the At-risk filter
  not offered, the whole filter row unmounts, so the list jumps up and back down (layout shift). Choosing a cached kind keeps focus.
- Cause: `shown: offered === true` (`web/src/runtime/kind-filter.tsx:24`) reads `first.data?.corporate_offered` /
  `cases.data?.corporate_offered` (`clients.tsx:140`, `cases.tsx:185`). Both are `undefined` while a new query key loads, so
  `clients.tsx:165` and `cases.tsx:236-240` drop the group.
- Expected: the filter stays in place with the choice pressed, and focus stays on the button just chosen (EXPERIENCE.md BIC-20:
  every task by keyboard; CLS ≤ 0.1, STANDARDS.md). For example, keep the last known `corporate_offered` while a new key loads.
  The row's test misses this: it presses Enter and checks only the address and the count line.

### M2 (Major): At-risk + Individuals or Corporate silently drops at-risk cases past 5,000 cases of that kind, and sends up to 50 requests
- Steps: firm with 20,083 individual cases. Mark C-2026-00002 (newest individual) and C-2097-20000 (oldest individual) at risk.
  Open `/cases?filter=at-risk&kind=individual`.
- Actual: "1 at-risk individual case shown". Only C-2026-00002 is listed; C-2097-20000 is missing with no warning. Opening
  the page sent 51 `/api/runtime/cases` requests and took 2.6 s.
- Cause: `cases.tsx:210-212`. Before this row, the search loop over every page (`take=100`, at most 50 pages) ran only when a
  search was typed. Now it is `enabled: onlyAtRisk && !!(q || kindAsked)`, so a kind alone pages through the whole kind and
  stops silently at 5,000.
- Expected: an at-risk case of the chosen kind is never missing (the server can apply `kind` to the at-risk list), or at the
  least the list says when it stopped short. The filter budget is "< 200 ms, no request per row" (STANDARDS.md); one request per
  100 cases breaks it as the firm grows.

### m1 (Minor): The "At risk (N)" button counts every kind while the list below shows one kind
- Steps: `/cases?filter=at-risk&kind=corporate`, with 3 at-risk cases, 1 of them corporate.
- Actual: the button reads "At risk (3)" and the count line below reads "1 at-risk corporate case shown". Same with Individuals:
  "At risk (3)" over 1 row (2 with M2 fixed).
- Cause: `cases.tsx:238` counts `risk.data.cases.length` regardless of `kind`.
- Expected: the button and the count line agree under a kind, or the button says it counts all kinds.

### m2 (Minor): The API filters by kind even when the plan does not offer it, so the browser fetches twice
- Request: on a plan whose ACTIVE_CORPORATE_CASES limit is 0 (also no limit row, or an ENDED subscription), send
  `GET /api/runtime/clients?kind=corporate` (staff bearer session) and `GET /api/runtime/cases?kind=corporate` (`x-actor: user-O`).
- Actual: 200 with only the 24 Company clients / 44 corporate cases and `corporate_offered: false`. In the browser, a
  `?kind=` address on such a plan first loads the filtered list, then drops `?kind=` and loads again (`runtime.ts:1223`,
  `clients.ts:114` apply the kind without checking the plan). Under `?filter=at-risk&kind=corporate` the at-risk search loop
  also starts with the kind before it is dropped. The end state is correct.
- Expected (per the PR text, "when false … an address asking for a kind shows all rows"): the server returns all rows when the
  plan does not offer the filter, so one answer is enough and a direct call cannot read a filter the plan does not have.

## What held
- **Firm isolation:** sample-solo's session and person see 0 rows under every kind. A sample-solo session acting as sample-firm's
  person gets its own firm's (empty) list. `corporate_offered` follows each firm's own plan (solo set to 0 → false, firm still
  true). The database refuses a cross-firm `corp_position` / `corp_case_link` (foreign keys on `(case_id, firm_id)`).
- **Narrowed scope:** with `agent/case:view.all` removed from CASE_OFFICER, the officer's staff session saw only the cases on
  their team, under All, Individuals and Corporate (E1 and E2, which have no team, never appear).
- **Odd values:** `Corporate`, empty, ` corporate`, NUL, repeated (same or different value), `kind[]`, `kind[a]`, `kind[0]`,
  `KIND`, `__proto__` all return 400 in words on both lists. No 500 anywhere.
- **Complementary sets:** Individuals ∪ Corporate = All and Individuals ∩ Corporate = ∅. Cases walked by cursor with take
  7/13/50/100 over 127 cases (later 20,127). Clients walked by page with no search, "Sample", "co" and "CL-00104". No duplicates
  or lost rows. A cursor taken under one kind and used under the other gives correct rows. An unknown cursor gives an empty
  page, not an error.
- **Load more / Show more:** Individuals, 3× Load more = 200 rows, 0 duplicates, 0 corporate. Switching kind while a Load more
  is in flight never mixes kinds. Clients Individuals, Show more = "74 of 74", Persons only.
- **Rapid switching:** 6 clicks in a row end on the last choice. Rows, count line and pressed state agree.
- **Search inside a kind:** a case number, a name and a client code each stay inside the kind; the empty states name the kind.
- **Back:** from a case opened under Corporate, Back returns to `/cases?kind=corporate` with Corporate pressed. Choices replace
  the address entry (like the search), so Back leaves the list; this matches the At-risk filter and the search.
- **Plan off:** no filter; a `?kind=` address shows every row and loses `?kind=`, also together with `filter=at-risk` and with
  `q`. Unlimited (null) limit → offered; a limit row missing or no live subscription → not offered (fails closed).
- **Speed:** with 20k cases, one list page under a kind answers in 10–25 ms. People and filings are read once per page, not once
  per row.
- **Roles:** no session → 401; Client A → 403; the front-office Admin's session gets 403 on the case list.
- **Keyboard order and layout:** search → All → Individuals → Corporate → table; `aria-pressed` set. At 1024 px and 200 % zoom
  (512 CSS px) neither list scrolls sideways and the filter stays visible.
