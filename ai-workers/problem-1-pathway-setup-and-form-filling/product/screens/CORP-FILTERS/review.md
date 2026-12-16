# Review round 1: CORP-FILTERS (Item R1.80, founder decision P-1040), PR #7383

Commit reviewed: `01babc33550ed29bc660abc26519a84d4500159b` (branch claude/screens-corp-filters). Fresh reviewer context; I did not build it.
Contract: the BACKLOG row CORP-FILTERS and P-1040 (no concept board: a filter over two existing lists). Judged against the row, PRODUCT.md, EXPERIENCE.md, STANDARDS.md, QUALITY.md.

**0 Important, 3 Nit, 1 Pre-existing.** Verdict: **Ship** (Approve). Not a risky PR (REVIEW.md §5): no money, permissions, schema, migration or CI change; the contract change is additive (`kind` optional; answers gain `corporate_offered`).

## The row's test, on my own copy (screens_corpr, :4447, PLATFORM_IDENTITY=local)
`tsx studio/tests/check_corp_filters_browser.ts 4447 xr_studio_screens_corpr`: **37/37 passed, exit 0**. Copy stopped afterwards.
Done when, line by line: "each filter's counts on the Sample firm": DW1 and DW2 compare the API totals and the browser count lines with the database's own counts, written from the rule's words in SQL (not the API's Prisma filter), for All, Individuals and Corporate on both lists: proved. "Corporate choice absent on a plan without corporate": DW4 moves the firm to a plan whose ACTIVE_CORPORATE_CASES limit is 0 and checks no filter on either list, and a `?kind=` address showing every row and losing its kind: proved. The builder's mutation (case-kind.ts neutralised: 5 FAIL, exit 1) is consistent with what I read: every DW line asserts both a pass and a must-fail side.

## Code (check 5)
* `api/src/case-kind.ts:20-31`: one place for the rule. Relations checked against `prisma/schema/cases.prisma:99-104`: `corpLinksTo` is "links from LMIA files to this case", so the WORKER_PERMIT branch reads the right direction; `client` is required and `display_kind` is NOT NULL (cases.prisma:48,169), so `NOT: CORPORATE_CASE` and `NOT displayKind = COMPANY` cannot drop rows through SQL NULL logic.
* Authorisation: the case filter is ANDed with the staff scope and the firm filter (`runtime.ts:1223`); the client filter sits inside `workspaceId + firmKey` (`clients.ts:105`). No cross-firm read; `corporateOffered` reads through the existing definer `limitOf` (one query per list call, no per-row request).
* Input: unknown or doubled `kind` refused 400 in words on both lists (DW5). Paging: `owner` keys include the kind, so "Show more"/"Load more" pages of another kind are dropped (`clients.tsx:139`, `cases.tsx:179`).
* Plan without corporate: `useListKind` drops `?kind=` and shows a skeleton while it does (`kind-filter.tsx:18-24`), so no filtered rows flash under no filter.

## Findings
1. **Nit** (bug class: unclear control words / count not following filter), `web/src/runtime/cases.tsx:236-240`. On Cases the At-risk group and the new group sit side by side with no visible names: "All cases · At risk (0) · All · Individuals · Corporate" (screenshot `rv-cases-individual-1024.png`): two "All" buttons, and "At risk (N)" counts every kind while the list it opens is kept to the chosen kind (BIC-19 "counts say what they count"). Fix: a short visible label per group (for example "Show" / "Kind") or "All kinds" for the new All; optionally count At risk within the kind.
2. **Nit** (misplaced doc comment), `contracts/runtime.ts:46-49`. `ListKind` was inserted between ClientListQuery's CS-K1 doc comment and its declaration, so that comment now documents `ListKind`. Fix: move the ListKind lines above line 46.
3. **Nit** (claim the tests do not prove), `web/src/runtime/kind-filter.tsx:21` with the PR body ("Back and a reload keep it"). The choice is written with `replace: true` (as the search and At-risk filter already are), so Back after a choice leaves the list (my walk: Back went to /home); only reload and a linked address are tested. Fix: say "a reload and a linked address keep it", or add a Back-from-a-case step to the check.
4. **Pre-existing** (console error on every staff page), `GET /api/demo/status` answers 403 on /clients and /cases under PLATFORM_IDENTITY=local (seen on both lists, not from this diff); a `JOURNEY_STRICT=1` run would fail on it. Log for a later row.

## Questions (PR body) and left-out work (P-582)
* Q1 (which cases are Corporate): agree, keep as built; it matches the row's "an employer's file or linked to one" and the case-corporate.prisma links CORP-NAV reads.
* Q2 (Company clients on an individual-only plan stay in the one list): agree, keep.
* Interpretation for the Lead to note: the row says the Corporate *choice* hides without corporate; the build hides the whole filter (an All/Individuals pair would be meaningless). Reasonable; recorded, not a finding.
* Left out: the `corp_job` branch has no case of its own in the check (the seeded LMIA file is also a Company's case), so removing that branch alone would not fail it; harmless while an LMIA file's client is always a Company.

## Scores D1-D20 (one line each)
D1 Requirement fit 9: row and P-1040 met, DW1-DW5 · D2 Data integrity 9: read-only filter, firm and staff scope kept · D3 Reuse 9: one rule file, one shared control · D4 Rule integrity 9: every case is exactly one kind (all = individual + corporate, setup check) · D5 Stability 9: reload, linked address, plan switch all hold · D6 Freshness N/A · D7 AI trust N/A (no AI) · D8 Orientation 9: count line names the kind ("2 of 2 corporate clients shown") · D9 Flow 9: one click, empty state offers "Show all" · D10 Language 8: Nit 1 · D11 Feedback 9: skeleton while loading or dropping · D12 Visual 8: Nit 1, team Button and tokens · D13 Accessibility 9: axe clean, keyboard Enter/Space, 375/1024 px and 200 % (512 px CSS) no sideways scroll · D14 Team look 9: team components · D15 Speed 9: server filter, no per-row request · D16 Testability 9: pass and fail per rule, rerun by me on the exact commit · D17, D20 simulated only · D18 Provenance N/A · D19 Closure 8: hand-off to the employer page is CORP-NAV's.

## BIC scorecard (EXPERIENCE.md §6; screenshots in screens/CORP-FILTERS/screenshots/)
BIC-01 to BIC-10, BIC-12, BIC-13, BIC-15 to BIC-17: N/A (a list filter: asks, edits, signs or files nothing). BIC-11 Met: no new primary button. BIC-14 Met: no icon-only control added. BIC-18 Met: teaching empty states per kind with "Show all clients/cases" (`rv-clients-corporate-empty-1440.png`), skeletons while loading. BIC-19 Partly: Nit 1 (two unnamed groups, At-risk count ignores the kind) (`rv-cases-individual-1024.png`). BIC-20 Met: keyboard Enter and Space, axe clean, no sideways scroll at 375, 1024 px and 200 %.

## Journey score (reviewer role): 8.5/10, pass
Report: `screens/CORP-FILTERS/journey-test-reviewer-2026-12-16.md`.

## Graph (P-86)
`node product/tools/graph.mjs`: G1 0, G2 0, G4 0, G5 0; no CORP-FILTERS element without a capability or test.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); an at-risk case under a kind (the Sample firm had none at risk); LCP/CLS under JOURNEY_STRICT (blocked by finding 4).

Reviewer: Approve 01babc33550ed29bc660abc26519a84d4500159b
