Title: screens: R1.80 CORP-FILTERS — All / Individuals / Corporate filters on Clients and Cases (shared contract contracts/runtime.ts: the two list queries gain `kind`)

**CORP-FILTERS (screens lane; Item: R1.80; founder decision P-1040).** Changes the shared contract `contracts/runtime.ts` (additive: `ClientListQuery` and `CaseListQuery` gain an optional `kind`). No schema, no migration, no new table or column.

## Explainer
What changed: the Clients list and the Cases list have a filter with three choices, All, Individuals and Corporate. Choosing one shows only those rows; the search and the count line follow it ("2 of 2 corporate clients shown", "4 corporate cases shown"). The choice is kept in the address (`?kind=individual` or `?kind=corporate`), so a filtered list can be linked and a reload keeps it; a choice replaces the address's entry, as the search does, so Back from a case returns to the filtered list. A firm whose plan has no corporate cases sees no filter at all; if it opens an address that asks for one, it sees every row and the address loses the choice.
Why: P-1040 (founder, 16 Dec): corporate (employer clients) is an optional module in the same workspace as individual clients; a firm with both needs to tell them apart on its two main lists.
What could break: the Clients list and the Cases list (their search, "Show more" / "Load more", the At-risk filter on Cases, which now sits beside the new filter in one wrapping line). Other callers of the two list reads are untouched: `kind` is optional, and the answers only gain one field (`corporate_offered`).

## What and why
* `api/src/case-kind.ts` (new): the one place the rule lives. A client is Corporate when it is a Company (`case_client.display_kind`), else Individual. A case is Corporate when it is an employer's file or linked to one: its client is a Company (display_kind is COMPANY whenever the case's Pathway is Corporate, `cases.prisma`), or it holds an LMIA file's job (`corp_job`), or an LMIA position names it as the worker's permit case (`corp_position.linked_case_id`), or an LMIA file links to it as a worker's permit case (`corp_case_link`, WORKER_PERMIT). Every other case is Individual. `corporateOffered`: the plan's ACTIVE_CORPORATE_CASES limit is not 0 (`PgEntitlements.limitOf`, the existing reader; no live plan reads 0).
* `contracts/runtime.ts`: `ListKind` (individual, corporate); `ClientListQuery` and `CaseListQuery` gain `kind`. An unknown kind is refused 400 in words. Round 2: `CaseListQuery` also gains `ids` (1 to 100 case ids), so the At-risk list asks which of its cases match in one request.
* `api/src/clients.ts`, `api/src/runtime.ts`: the two list reads apply the filter inside their firm filter and search, and say `corporate_offered` (the case list on its first page). On a plan that does not offer the filter a kind filters nothing (round 2).
* `web/src/runtime/kind-filter.tsx` (new): the filter control (a group of three buttons with aria-pressed under a visible name, "Client type" or "Case type"; the At-risk group is named "Show") and the address handling, shared by both lists.
* `web/src/runtime/clients.tsx`, `web/src/runtime/cases.tsx`: the filter beside the search; the count line, the empty states and the At-risk list follow it.
* `tests/check_corp_filters_browser.ts` (new): the filter test. `web/src/runtime/MODULE.rows/CORP-FILTERS.md`: the card's Tests line. `qa/built/CORP-FILTERS.md`: one line.
* Not touched (CORP-NAV's files): `release-one-menu.ts`, `employer-page.tsx`, `case-overview.tsx`.

## Plan
1. Duplicate check. 2. The rule and the two list reads. 3. The filter control on both lists, kept in the address. 4. The filter test with a pass and a fail per rule, on two plans. 5. Mutation, neighbour suites, walk, reviewer and breaker.

## Done when; stop after 3 tries
Row: "Done when: a test proves each filter's counts on the Sample firm and that the Corporate choice is absent on a plan without corporate. Stop after 3 tries."
* `tests/check_corp_filters_browser.ts` on a fresh isolated copy (screens_corpf, :4446, PLATFORM_IDENTITY=local): round 1 head 37/37, exit 0; round 2 46/46, exit 0; round 3 46/46, exit 0, through `run-suites.sh --only` (the way CI runs it). It covers each filter value on both lists against the database's own counts, the address round trip (click writes it, a linked address opens filtered, reload keeps it, All drops it, search and filter together), and the plan without corporate cases showing no filter on either list. Keyboard (Enter, Space), axe (WCAG 2.2 A/AA) clean on both lists, no sideways scroll at 375 px.
* Tries: run 1 stopped in setup (the seeded case number broke the database's number check); run 2 36/37 (the check signed the same person in twice, ending its own API session); run 3 37/37. All three were faults of the check's setup, none of the filter.

Mutation: the same check with `case-kind.ts` neutralised (both filters return everything, the plan always offers): 5 FAIL on the API steps, then the browser step stops on the count line; exit 1. Restored: 37/37.

## Checks and results
* `run-suites.sh --only` on round 1's head 01babc3355, exit 0: check_corp_filters_browser 37/37, check_a24_2_case_list_browser 39/39, check_csk1_client 65/65, check_csk1s_clients_browser 33/33, check_pf121_switches_browser 35/35 (the At-risk filter), check_pf28_a5_case_ids 10/10. `--changed` selects every suite (the shared contract), so per `/next` §4 the touched files' suites ran here and the PR's GitHub check runs the rest. Round 2's head: see the Hand-over comment.
* Typecheck: no new type error (15 known). eslint on the changed files clean. `graph.mjs --check` exit 0. `count-any` 413 = 413. `module-cards.py pr` exit 0.
* Walk at 1440 px and 375 px: Clients and Cases, each choice, search under a choice, a linked address, the plan without corporate; no sideways scroll. Screenshots (git-ignored, on the lane's copy): `product/screens/CORP-FILTERS/screenshots/`.

## Review rounds
Round 1 on 01babc33550ed29bc660abc26519a84d4500159b (`screens/CORP-FILTERS/review.md`, `break-report.md`): reviewer Approve (0 Important, 3 Nit, 1 Pre-existing; 37/37 on its own copy); breaker 2 Major, 2 Minor. Worse verdict: Changes.
* Breaker M1 (Major): choosing a filter lost the keyboard's focus (the filter left the page while the list reloaded). Fixed: the last answer on "offered" stands while the next loads. Test: DW6 on both lists (focus read while the list reloads).
* Breaker M2 (Major): At risk with a kind walked the firm's cases 100 at a time, at most 50 pages, and silently dropped at-risk cases past that. Fixed: the at-risk cases are asked for by id (`ids`), 100 a request, also for the search under At risk. Test: DW7 (API and browser, pass and fail).
* Breaker m1 (Minor), reviewer nit 1: the At-risk button counted every kind; the two groups had no visible names. Fixed: under a kind the button counts that kind's at-risk cases; the groups are named "Show" and "Case type" on the page. Test: DW7, DW2.
* Breaker m2 (Minor): on a plan without corporate the API still filtered. Fixed: a kind filters nothing there, so the answer holds every row (the page then drops `?kind=` and reads once more). Test: DW4 (API).
* Reviewer nit 2: `ListKind` moved above the CS-K1 comment. Nit 3: the words on Back corrected above (the breaker confirmed Back from a case keeps the filter).
* Reviewer's note: the LMIA-job part of the rule had no case of its own. Added: a Person's case holding an LMIA job (Corporate now counts 5 in the test).
* Reviewer Pre-existing: `GET /api/demo/status` answers 403 on these pages under local sign-in; as on main, not this row's.
* Fail-first: the round 2 test against round 1's code stops with FAIL on DW7 (ids) and on the group's visible name (exit 1; the run ends there, so DW6 was not reached in that run); on round 2's code 46/46.

Round 2 on 9d4d027c0c877ed622d10b822a7051942f54b4d7 (diff since round 1; `qa/reviews/claude-screens-corp-filters.review.md`, `.break-report.md`): reviewer Approve (0 Important, 1 Nit; 46/46 on its own copy; journey score 9/10); breaker: all four round 1 findings fixed, no Blocker or Major, 3 new Minor (probed with 20,300 cases and 303 at risk; the new `ids` filter held: no other firm's case, the narrowed staff scope, bad input 400, no 500).
Round 3 (this head) is owed for one reason found after round 2: the suite runner refused the test's usage line (I had written `tsx --tsconfig …` in it), which would have failed `pr-suites`; fixed to the runner's form and proved through the runner. Since a new round was owed anyway, the round 2 Minors went in with it:
* Reviewer R2-1 (Nit): "in one read" was wrong in two comments and here; reworded.
* Breaker m3 (Minor): "Load more" after the plan stopped offering the filter mixed kinds. Fixed on both lists: such a page restarts the list from page 1. No test step of its own (it needs more than 50 corporate cases and a plan change mid-list).
* Breaker m4 (Minor): the Case type group moved sideways while the At-risk count loaded. Fixed: the count keeps its room. Checked by eye and by DW7's button text.
* Breaker m5 (Minor): under At risk with a kind the same read went out twice. Fixed: a kind alone is read once (the round 3 reviewer counted 1 read per kind by hand; DW7 still allows up to 2, so it does not prove this on its own).
A third round needs the tech lead's `Lead allows round 3:` line (question 3 below).
After ready (CI fix): `pr-suites` part 14 was red on 3e00c6fced: `check_csw4_walls.ts`, "no case-side file outside CS-W3's PROVEN and SETS_FIRM lists reads part 3b's four tables through a relation" named `case-kind` (its case filter reads `client`). This PR's fault: I had not run that census. Fixed by moving the case filter (`CORPORATE_CASE`, `caseKindWhere`) from `case-kind.ts` into `runtime.ts`, the proven file whose list uses it; the same lines, no behaviour change, the census list untouched. `check_csw4_walls.ts` 65/65 (was failing on that step), `check_corp_filters_browser.ts` 46/46 and `check_csw3_firm_scope.ts` 166/166 through the runner, exit 0; no new type error. This moves the code head, so a review of this one move is owed (the verdict line will be in the comments file).

Duplicate check: read origin/main 0d4567bdfb82d2d562669053c9366fe51e8a64cf at 13:40 IST 16 Dec (the desk's check): no open PR or lane takes CORP-FILTERS. Searched again here: BACKLOG.md (row CORP-FILTERS only; siblings CORP-NAV, CORP-GOLDEN touch other files), main's code (no `kind` filter on either list; `case-reports.ts` has a client-type filter for reports only), remote branches (no corp branch); none.
Docs read: none (no new library API)
Card: `web/src/runtime/MODULE.rows/CORP-FILTERS.md` (one Tests line); no frozen card line touched.

On the demo: http://localhost:4400/clients and http://localhost:4400/cases: choose Individuals or Corporate beside the search; copy the address and open it in a new tab.
Cost: US$0 (no model call, no vendor call). Context share: about 70%.

## Questions for the tech lead
1. Which cases count as Corporate. The row says "an employer's file or linked to one". Built as: the case's client is a Company, or it holds an LMIA job, or an LMIA position or a WORKER_PERMIT case link names it. The older Sample "relied on employer case" link (an audit event, C1.3) is not read: it is not a table and the row names `case-corporate.prisma`'s links (as CORP-NAV does). Recommendation: keep as built.
2. A plan without corporate cases that still holds Company clients (a Company can be a client of an individual-only firm): they stay in the one unfiltered list, with their "Company" column. Recommendation: keep; the filter is the paid module's.
3. Round 3. Round 2 ended with the reviewer's Approve of 9d4d027c0c and no Blocker or Major from the breaker; the head moved after it for the usage-line fix above (CI would have been red without it) and the three Minors. Recommendation: allow round 3 on the diff `9d4d027c0c..head` (six small hunks; the reviewer and the breaker ran on it, their verdicts are in `claude-screens-corp-filters.pr-comments.md`).
4. The lane's hook (P-911) refuses a lane's `Reviewer:` lines, ready and labels, so they are in `claude-screens-corp-filters.pr-comments.md` for the tech lead, not posted by the lane as the brief asked.

---
_Generated by [Claude Code](https://claude.ai/code)_
