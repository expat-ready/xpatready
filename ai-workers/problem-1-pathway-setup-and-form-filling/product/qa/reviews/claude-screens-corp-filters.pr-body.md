Title: screens: R1.80 CORP-FILTERS — All / Individuals / Corporate filters on Clients and Cases (shared contract contracts/runtime.ts: the two list queries gain `kind`)

**CORP-FILTERS (screens lane; Item: R1.80; founder decision P-1040).** Changes the shared contract `contracts/runtime.ts` (additive: `ClientListQuery` and `CaseListQuery` gain an optional `kind`). No schema, no migration, no new table or column.

## Explainer
What changed: the Clients list and the Cases list have a filter with three choices, All, Individuals and Corporate. Choosing one shows only those rows; the search and the count line follow it ("2 of 2 corporate clients shown", "4 corporate cases shown"). The choice is kept in the address (`?kind=individual` or `?kind=corporate`), so a filtered list can be linked, and Back and a reload keep it. A firm whose plan has no corporate cases sees no filter at all; if it opens an address that asks for one, it sees every row and the address loses the choice.
Why: P-1040 (founder, 16 Dec): corporate (employer clients) is an optional module in the same workspace as individual clients; a firm with both needs to tell them apart on its two main lists.
What could break: the Clients list and the Cases list (their search, "Show more" / "Load more", the At-risk filter on Cases, which now sits beside the new filter in one wrapping line). Other callers of the two list reads are untouched: `kind` is optional, and the answers only gain one field (`corporate_offered`).

## What and why
* `api/src/case-kind.ts` (new): the one place the rule lives. A client is Corporate when it is a Company (`case_client.display_kind`), else Individual. A case is Corporate when it is an employer's file or linked to one: its client is a Company (display_kind is COMPANY whenever the case's Pathway is Corporate, `cases.prisma`), or it holds an LMIA file's job (`corp_job`), or an LMIA position names it as the worker's permit case (`corp_position.linked_case_id`), or an LMIA file links to it as a worker's permit case (`corp_case_link`, WORKER_PERMIT). Every other case is Individual. `corporateOffered`: the plan's ACTIVE_CORPORATE_CASES limit is not 0 (`PgEntitlements.limitOf`, the existing reader; no live plan reads 0).
* `contracts/runtime.ts`: `ListKind` (individual, corporate); `ClientListQuery` and `CaseListQuery` gain `kind`. An unknown kind is refused 400 in words.
* `api/src/clients.ts`, `api/src/runtime.ts`: the two list reads apply the filter inside their firm filter and search, and say `corporate_offered` (the case list on its first page).
* `web/src/runtime/kind-filter.tsx` (new): the filter control (a named group of three buttons with aria-pressed) and the address handling, shared by both lists.
* `web/src/runtime/clients.tsx`, `web/src/runtime/cases.tsx`: the filter beside the search; the count line, the empty states and the At-risk list follow it.
* `tests/check_corp_filters_browser.ts` (new): the filter test. `web/src/runtime/MODULE.rows/CORP-FILTERS.md`: the card's Tests line. `qa/built/CORP-FILTERS.md`: one line.
* Not touched (CORP-NAV's files): `release-one-menu.ts`, `employer-page.tsx`, `case-overview.tsx`.

## Plan
1. Duplicate check. 2. The rule and the two list reads. 3. The filter control on both lists, kept in the address. 4. The filter test with a pass and a fail per rule, on two plans. 5. Mutation, neighbour suites, walk, reviewer and breaker.

## Done when; stop after 3 tries
Row: "Done when: a test proves each filter's counts on the Sample firm and that the Corporate choice is absent on a plan without corporate. Stop after 3 tries."
* `tests/check_corp_filters_browser.ts` on a fresh isolated copy (screens_corpf, :4446, PLATFORM_IDENTITY=local): 37/37, exit 0. It covers each filter value on both lists against the database's own counts, the address round trip (click writes it, a linked address opens filtered, reload keeps it, All drops it, search and filter together), and the plan without corporate cases showing no filter on either list. Keyboard (Enter, Space), axe (WCAG 2.2 A/AA) clean on both lists, no sideways scroll at 375 px.
* Tries: run 1 stopped in setup (the seeded case number broke the database's number check); run 2 36/37 (the check signed the same person in twice, ending its own API session); run 3 37/37. All three were faults of the check's setup, none of the filter.

Mutation: the same check with `case-kind.ts` neutralised (both filters return everything, the plan always offers): 5 FAIL on the API steps, then the browser step stops on the count line; exit 1. Restored: 37/37.

## Checks and results
See "Hand-over" below; filled at each step.

Duplicate check: read origin/main 0d4567bdfb82d2d562669053c9366fe51e8a64cf at 13:40 IST 16 Dec (the desk's check): no open PR or lane takes CORP-FILTERS. Searched again here: BACKLOG.md (row CORP-FILTERS only; siblings CORP-NAV, CORP-GOLDEN touch other files), main's code (no `kind` filter on either list; `case-reports.ts` has a client-type filter for reports only), remote branches (no corp branch); none.
Docs read: none (no new library API)
Card: `web/src/runtime/MODULE.rows/CORP-FILTERS.md` (one Tests line); no frozen card line touched.

On the demo: http://localhost:4400/clients and http://localhost:4400/cases: choose Individuals or Corporate beside the search; copy the address and open it in a new tab.
Cost: US$0 (no model call, no vendor call). Context share: about 40%.

## Questions for the tech lead
1. Which cases count as Corporate. The row says "an employer's file or linked to one". Built as: the case's client is a Company, or it holds an LMIA job, or an LMIA position or a WORKER_PERMIT case link names it. The older Sample "relied on employer case" link (an audit event, C1.3) is not read: it is not a table and the row names `case-corporate.prisma`'s links (as CORP-NAV does). Recommendation: keep as built.
2. A plan without corporate cases that still holds Company clients (a Company can be a client of an individual-only firm): they stay in the one unfiltered list, with their "Company" column. Recommendation: keep; the filter is the paid module's.

---
_Generated by [Claude Code](https://claude.ai/code)_
