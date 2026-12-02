Changed shared contract (new port): `ports/saved-views.ts`. FO-2's leads and prospects queries also take `cf.<key>` (challenge B1; additive, every other unknown key is still refused). No migration: `plat_saved_view` is #3639's. **Stacked on #3860** (part 2), which is stacked on #3639. Until both merge, this diff shows them too; this PR's own change is `claude/runtime-pf22a-routes..claude/runtime-pf22v-views`.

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
* **Front office (`front-office/sales/saved-view-lists.ts`).** It registers `fo.sales.leads`, `fo.pipeline.individual`, `fo.pipeline.corporate` and `fo.sales.prospects`.

**Plan.** As in #3639's five-part plan (Lead 4). Touch: `ports/saved-views.ts`, `api/src/platform/saved-views/{registry,routes,service}.ts`, `api/src/platform/custom-fields/filter.ts`, `api/src/features/platform-saved-views.ts`, `api/src/front-office/sales/saved-view-lists.ts`, and in `front-office/sales/` `routes.ts` (two query schemas, two lines), `leads.ts` and `prospects.ts` (one filter line each). Also `tests/check_pf22v_saved_views.ts`, card rows `PF-22v.md`, and the review records in `screens/PF-22v/`.

**Checks and results** (each exit 0, on this branch):
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf22v_saved_views.ts`: **61/61** (re-run 2 Dec on 6bdb367, exit 0; 40/40 at round 1). It covers V1-V9: the port contract, personal and shared views, dropped parts, invalid filters, names and leavers, firm walls, the custom-field filter, and one fail test per review finding.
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
  * rounds 5-8: reviewer round 7 and breaker round 5 **Approve** on e37b4214e (the merge of main); round 8, records only since, **Approve 6bdb367** (`screens/PF-22v/verdict-3861.md` on review/3861).

* **CI fixes on e8ef9a6ae (2 Dec, decided within contracts, A574).** The full run on 6bdb367 was red only with main's newer checks:
  * B164 reads a two-part string such as `fo.leads` as a combination key, and its allow-list can only shrink. So the two list kinds are now `fo.sales.leads` and `fo.sales.prospects`, matching the `fo.pipeline.*` pair. No screen or stored view used them yet.
  * Three type errors from `typecheck.mjs` are fixed with no change in behaviour: the check's return type names `empty`, the stage pipeline is a literal, and `ids` is no longer narrowed inside the loop.
  * Main was merged first (6a149db45, no conflict). P-270 merges main only on a conflict, but these reds could not be reproduced or fixed without main's checks.
  * Results: `typecheck.mjs` exit 0, check_pf22v 61/61, check_b164 67/67. A diff-only review of e8ef9a6ae follows (round 9).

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

Mutation: another person's personal view hidden (`mine()` owner check in saved-views/service.ts) removed -> check_pf22v_saved_views.ts fails (exit 1; 5 FAIL, V2)
Mutation: sharing needs the list's share key on create (`notShared()` in create) removed -> check_pf22v_saved_views.ts fails (exit 1; V3 fail)
Mutation: a filter part the list refuses is 400 INVALID_FILTER at save (`checked()` dropped-part refusal) removed -> check_pf22v_saved_views.ts fails (exit 1; 5 FAIL, V5 and V9)
Mutation: a list returns only the caller's own and the firm's shared views (the owner-or-shared OR in list) removed -> check_pf22v_saved_views.ts fails (exit 1; V2 fail)
Mutation: cf.<key> narrows the pipeline (the `custom` id filter in prospects.ts) removed -> check_pf22v_saved_views.ts fails (exit 1; V8 and V9)

**R1.95's remaining parts** (custom fields and saved views, map row 95):
* part 1, the tables (#3639): merged;
* part 2, PF-22a custom-field routes (#3860): merged;
* part 3, PF-22v saved views and the custom-field filter: this PR;
* parts 4-5, PF-22s screens: Settings › Custom fields and the custom-fields panel, then the Save view / Views menu on the leads list and the pipeline board (must honour `empty`), with `tests/check_pf22s_browser.ts` and the J-row walk; not started, a concept first;
* qa proof of R1.95 after part 5 (no `Completes:` line here: this PR does not complete it).

Card unchanged: api-features gains one feature file through its registration seam (platform-saved-views.ts); none of that card's entry points, invariants, tables or tests change. The platform and front-office cards carry this row in `MODULE.rows/PF-22v.md`.

Size exception: P-844

Duplicate check: searched BACKLOG*.md (PF-22v; FO-4 has filters but no saved views; FO-12c reuses this filter language), every open PR including records PRs (26 Nov: only #3639 and #3860 of R1.95), main's code (`saved-view`, `SavedView`, `plat_saved_view`: none outside #3639) and qa/BUGS.md; none.

