Changed shared contract (new port): `ports/saved-views.ts`. FO-2's leads and prospects queries also take `cf.<key>` (challenge B1; additive, every other unknown key is still refused). No migration: `plat_saved_view` is #3639's. #3639 (part 1) merged on 30 Nov. #3860 (part 2) merged on 1 Dec 23:49 IST and main is merged in (e37b4214e), so this diff now shows PF-22v's files only (18).

**What and why.** R1.95, part 3 of 5, BACKLOG row PF-22v (AG-2-23 rules 5-7 and failure states, AG-2-64, AG-2-90). Staff save the filters they use often as a named view, personal or shared with the firm, and the leads and pipeline lists can filter by a custom field. Row text: "a saved view keeps its filters per person". The Views menu is part 5.

* **The port (`ports/saved-views.ts`).** A module registers a list with `SavedViewPort.registerList(kind, { filterSchema, shareKey, check })`. The real adapter and the fake share one rule, and one contract test covers both.
* **Routes.** `GET /api/platform/saved-views?list=` returns the caller's own views, the firm's shared views and `canShare`. Each view carries `applies`, `dropped`, `droppedLine` and `empty`. The others:
  * `POST {requestId, list, name, filter, columns?, sort?, shared?}`: a repeat of the same request answers the same view;
  * `PATCH /:id`: `version` optional, If-Match accepted;
  * `DELETE /:id?version=`.

  The rules:
  * Anyone keeps personal views. Another person's personal view is the same 404 as another firm's.
  * Sharing, and changing, deleting or taking back a shared view, needs the list's share key (front office: `agent/prospect:configure-pipeline`; 403 `SHARE_NOT_ALLOWED` otherwise).
  * A leaver's shared view stays with the firm.
  * Two views with one name are both kept, each labelled with its maker.
  * Every change is audited (ids and the filter's keys, never its words).
* **The filter is the list's own query words**, so a saved view is exactly what the list reads. `cf.<key>` filters by a custom field: any of the choices; text containing (any case, wildcards matched literally); `a..b` for numbers and dates; `true`/`false` for yes/no (`platform/custom-fields/filter.ts`). It narrows inside the list's own visibility, so a filter never widens what a person sees.
* **Checked at save, dropped at read.** At save, a part the list would refuse is 400 `INVALID_FILTER`, naming the part: a stage, owner, view, type, date, source or custom-field value. At read, a part that no longer applies (a removed stage, an archived field, an owner who left) is dropped and named, e.g. "1 filter part no longer applies". The stored filter is kept until Replace (challenge M2).
* **Front office (`front-office/sales/saved-view-lists.ts`).** It registers `fo.leads`, `fo.pipeline.individual`, `fo.pipeline.corporate` and `fo.prospects`.

**Plan.** As in #3639's five-part plan (Lead 4). Touch: `ports/saved-views.ts`, `api/src/platform/saved-views/{registry,routes,service}.ts`, `api/src/platform/custom-fields/filter.ts`, `api/src/features/platform-saved-views.ts`, `api/src/front-office/sales/saved-view-lists.ts`, and in `front-office/sales/` `routes.ts` (two query schemas, two lines), `leads.ts` and `prospects.ts` (one filter line each). Also `tests/check_pf22v_saved_views.ts`, card rows `PF-22v.md`, and the review records in `screens/PF-22v/`.

**Checks and results** (each exit 0, on this branch):
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf22v_saved_views.ts`: **40/40**. It covers V1-V9: the port contract, personal and shared views, dropped parts, invalid filters, names and leavers, firm walls, the custom-field filter, and one fail test per review finding.
* Neighbour suites: check_pf22a_custom_fields 50/50; check_pf28_inputs 51/51, check_fo4sf_source_filter 34/34 and check_r130_prospect_source 32/32 (isolated copies); check_fo2_leads_prospects 119/119, check_fo2p3_prospects 44/44, check_fo2v_lead_visibility 14/14, check_fo2b_corporate 61/61, check_pf6b_permission_rules 42/42, check_aud_values 14/14.
* **Review** (records in `screens/PF-22v/review.md`, `break-report.md` and `journey-test-reviewer-2026-11-26.md`):
  * **round 1:** reviewer Changes (6 Majors) and breaker Changes (3 Majors). Fixed with fail tests:
    * filter values are now checked at save;
    * a source part is handled per viewer;
    * PATCH and DELETE take versions;
    * creates are idempotent;
    * decimal ranges work;
    * an oversized filter is a 422, not a 500.
  * **round 2:** both Changes. Fixed: only the unseen sources are left out, retries compare without regard to key order, and size is measured as the database measures it.
  * **round 3:** reviewer Approve, breaker Changes. A personal save could confirm another person's free-text source (QA-533). Fixed: firm-wide judging only for a share-key holder saving a shared view.
  * **round 4:** reviewer **Approve** (journey 9.4/10) and breaker **Approve** on 277dbeda6.
  * Since then only merges of the parts below have landed; a diff-only check of those is running now.

**Before and after:** nothing visible (API only).

**On the demo:** nothing yet; part 5 adds the Views menu.

**Cost:** US$0.

**Questions** (each with my recommendation):
1. **Question for the tech lead: review rounds.** Rounds 3 and 4 need `Lead allows round 3:` (and round 4). They ran before this PR existed and are recorded above. Recommendation: allow them as run; round 4 was diff-only with both Approve.
2. **Question for the tech lead: size.** About 823 changed lines of code and tests, plus 376 lines of review records. Recommendation: the same size exception as #3860.
3. **Behaviour choices for the row** (please record them in PF-22v's row; recommendation: accept each as built):
   * **400 or 422.** Saving a view with an invalid filter answers **400** `INVALID_FILTER`, as the row says. The list routes answer **422** for a bad `cf.<key>`, which is PF-28's field-error rule and challenge m1.
   * **Versions are optional** on PATCH and DELETE, as on PF-22a's field PATCH and the house pattern. A stale version is 409 `STALE_VERSION` with `current`. DELETE takes it as `?version=`: a DELETE has no body, so it takes no If-Match either, and PF-31 answers 422.
   * **A source the viewer cannot see** (challenge M3). Only the sources no lead the viewer can see are left out, named. The others still narrow. When none is left, the view answers `empty: true` ("…so the view shows nothing for you"), never all the viewer's leads. **Parts 4-5 (the List and the Board) must honour `empty`.**
   * **Judging at save.** A shared view saved by a share-key holder is judged by the firm's leads, so an Admin may share a source their own leads lack. Every personal save is judged by what the saver sees, so a save never confirms another person's free-text source (QA-533).
   * **A source no lead in the whole firm has any more** also opens empty, rather than dropped with the rest applied (reviewer R3-2; the BR-14 wording would drop it). Nothing is widened.
   * **A pipeline view's filter has no `type`**: the list name carries it.
   * **Yes/no `false`** matches only an explicit "no". An empty answer is neither, so the screen should word it as "answered no".
   * **A custom-field filter matching more than 30,000 records** is refused with 422 "narrow it" on the list. A saved view opens empty in that case. This keeps the id list under PostgreSQL's parameter limit. It counts matches across the firm before visibility, so it can say "more than 30,000 match"; that is a stop-gap.
4. **Known gaps for follow-up rows:**
   * `GET /saved-views` runs a check per view (44 ms for 22 views; slower at 200);
   * the 30,000 stop-gap above (a SQL sub-query would remove both the limit and its count);
   * a view whose filter has one archived cf part and one cf part past 30,000 can still open to the list's 422 (breaker R4-m1, rare, never wider);
   * DELETE ignores a body sent by hand (the app does not parse DELETE bodies).

**Done when:** `check_pf22v_saved_views.ts` exits 0 with the row's cases, each with a pass and a fail:
* an Agent saves a personal view and another Agent cannot see it;
* sharing without `agent/prospect:configure-pipeline` gets 403, and with it every staff member sees the view;
* a shared "All open" view opened by a `view.own` Agent shows only their prospects;
* a view naming a deleted stage opens with "1 filter part no longer applies" and the rest applied;
* a filter with an unknown field gets 400;
* two views with the same name are both kept and labelled with their owners;
* a leaver's shared view stays;
* firm A's views never list for firm B.

Baseline 1 Dec on f9adaeeb3a236248375fd0d5f355b9330ab9ffd1, on a fresh isolated copy (`isolated.sh runtime_pf22v 4462 start --ttl 60`, stopped in the same command): 60 passed, 0 failed before f9adaeeb3's added case, 61 after; exit 0. Each mutation is a real run, one rule removed at a time, the file restored after each (tree clean):
* Mutation: the unknown-list refusal (400 `UNKNOWN_LIST`) removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 59 passed, 1 failed)
* Mutation: the refusal of a filter part that no longer applies on save (400 `INVALID_FILTER`) removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 55 passed, 5 failed)
* Mutation: the share key needed to save a shared view (403 `SHARE_NOT_ALLOWED`) removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 59 passed, 1 failed)
* Mutation: another person's personal view answered 404 removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 56 passed, 4 failed)
* Mutation: the share key needed to change or delete a shared view removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 59 passed, 1 failed)
* Mutation: the list showing only the person's own and shared views removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 32 passed, 3 failed)
* Mutation: the share key needed to share or unshare by a change (no test before; fail case added in f9adaeeb3) removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 58 passed, 3 failed)
* Mutation: a view change's stale-version check (409 `STALE_VERSION`) removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 59 passed, 1 failed)
* Mutation: the refusal of a cf SELECT value not among the field's choices removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 58 passed, 2 failed)
* Mutation: the active-fields-only rule (an archived field is no filter) removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 59 passed, 1 failed)
* Mutation: the split on the first `..` in `rangeOf` (split on the last instead) removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 59 passed, 1 failed)
* Mutation: `rangeOf`'s plain search, the old pattern `^(.*?)\.\.(.*)$` put back (CodeQL js/polynomial-redos) removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 41 passed, 1 failed: 2.5 s against the 50 ms bound)
* Mutation: ListRegistry's second-registration refusal (SavedViewPort's contract) removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 54 passed, 6 failed)
* Mutation: ListRegistry's filter-schema, check and share-key check removed -> `tsx studio/tests/check_pf22v_saved_views.ts` fails (exit 1; 54 passed, 6 failed)

**Since the last Approve (4fc29f8fb), 30 Nov-1 Dec:**
* 6249e85f2: CodeQL's high alert (js/polynomial-redos, `custom-fields/filter.ts`) fixed at the root: the range is split with `indexOf("..")`, not a regular expression. One behaviour change, noted by the reviewer (Nit): a value with a line break (`1..5\n`) used to fall through unsplit and be refused as not a number; it now splits (1 to 5). That is narrower than refusing, never wider. Also `ports/contracts/saved-view-port.contract.ts` (PF-0c; main's `check-port-contracts.mjs` needs one), run on fakeSavedViews, ListRegistry and SavedViewRegistry, plus a DW3 case.
* b6c4ce678: merged #3860's approved head (63f37280e), the part this PR is stacked on. **Deviation, stated:** the Lead said merge main only on a conflict, and GitHub showed none; but without part 2's two fixes (CustomFieldPort's contract and the utc-day reason) this PR fails the same two CI rules #3860 failed. It is an automatic merge (merge-tree equals the commit's tree) and moves none of PF-22v's own lines.
* f9adaeeb3: the share-key check on a change had no test (a mutation left the suite green); V3 now has its fail case.
* Checks on f9adaeeb3, each exit 0: check_pf22v_saved_views 61/0; `check-port-contracts.mjs` (this tree's and main's) 0 problems; `utc-day-check.py`, `migration-slots.py check` (0 new), `module-cards.py pr` PASS; graph G1 0, G2 0; count-any 415 = base.
* Review round 2 (diff-only, 4fc29f8fb..f9adaeeb3, a fresh Opus reviewer): **Approve**, 0 Important, 1 Nit (the line-break note above).

**Since the last Approve (f9adaeeb3), 2 Dec (taken over by a new R1.95 runtime lane):**
* e37b4214e: merged origin/main (it now holds #3860). Automatic, no conflict. None of PF-22v's 13 code, port, contract or test files changed (byte-identical to f9adaeeb3), and nothing main brought touches `front-office/sales/`, `platform/custom-fields/`, `platform/saved-views/`, `platform-custom.prisma` or PF-4's guard.
* Checks on e37b4214e, each exit 0: check_pf22v_saved_views 61/61; check_pf22a_custom_fields 68/68; check_fo2_leads_prospects 119/119; check_fo2p3_prospects 44/44; check_fo2v_lead_visibility 14/14; check_fo2b_corporate 61/61; check_pf6b_permission_rules 42/42; check_aud_values 14/14. On fresh isolated copies, each started and stopped in one command: check_fo4sf_source_filter 34/34, check_r130_prospect_source 32/32, check_pf28_inputs 51/51 (its usage line omits `--tsconfig studio/api/tsconfig.json`; without it, tsx fails on parameter decorators; no code cause in this PR). `check-port-contracts.mjs` 0 problems; graph G1 0, G2 0; count-any 415 = base; module-cards PASS; pr-body-check PASS. `run-suites.sh --changed` selects ALL (`ports/` is a shared contract), so only the touched suites ran here; CI runs the rest.
* **R1.95 journey walk** (`journeys/j_95.ts`, isolated copy j95 :4495, exit 1 as expected): **13/23**. Every step of parts 1-3 passes: W3 the `cf.` filter, W4 a personal view hidden from a colleague, W5 the Agent's share refused (403) and the Owner's shared view listed, W7 "1 filter part no longer applies", plus part 2's W1, W2 and W6 (FIELD_IN_USE 409 without a confirm; that rule is #3860's, not this PR's). The 10 failing steps are all PF-22s screen steps (parts 4-5, not built), each named so by the journey.
* Review round 7 (diff-only, f9adaeeb3..e37b4214e, a fresh Opus reviewer): **Approve**, 0 Important, 0 Nit; `tsc` ran out of memory in the sandbox, so CI's typecheck is the gate. Breaker round 5 (the merge's new code: portal tokens, support sessions, firm walls, row-level security after every migration): **Approve**, nothing new.

Stop after 3 tries on the same test, then a "Question for the tech lead" comment (LR-121).

Size exception: P-844

Duplicate check: searched BACKLOG*.md (PF-22v; FO-4 has filters but no saved views; FO-12c reuses this filter language), every open PR including records PRs (26 Nov: only #3639 and #3860 of R1.95), main's code (`saved-view`, `SavedView`, `plat_saved_view`: none outside #3639) and qa/BUGS.md; none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda8B9DgVwB6A27ieVVV
https://claude.ai/code/session_01MXNda6BBPdmPiZNvZYEt4Z
