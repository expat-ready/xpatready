**Migration:** `prisma/migrations/20261201163500_library-score-grids__as1g_score_grids` (re-stamped 1 Dec from 20261124060000, after main's newest 20261201102100 and the in-flight 20261201155900; SPD-2 area `library-score-grids`, slot `mig-library-score-grids` added to `.mergify.yml` by `migration-slots.py mergify --write`). Adds two enums, four new platform-wide tables and one check function; no existing table or row changes. Rollback is in the file's header. **Ready for the Lead's migration read** before the label (P-423, P-600 (5)).

**Brief:** `build-lead-c-briefs/AS-1g.md` over BACKLOG row AS-1g with Amendment 6. R1.106 (pathway assessment: Express Entry and FSW scores), wave 1 (`waves.py allow R1.106` exit 0, 21:52 IST 1 Dec). Continued 1 Dec by a runtime lane started by Lead 14.

Duplicate check: searched BACKLOG*.md (score grid, score_ruleset, language_conversion), open PRs (none names AS-1g, AS-1s, AS-1c, FO-15a/b/s, CS-106c or j_106), `git grep "score_ruleset|scoreRuleset|language_conversion"` on main 1bf66ab66 (only `tests/journeys/j_106.ts`, which waits for this) and qa/BUGS.md; none.

**Explainer**
What changed: points-based programs (Express Entry's FSW grid, CRS) score a person by tables: a factor such as age, its bands ("18 to 35 gives N points") and a language conversion (test score to CLB). This PR stores those tables as data in four new tables, each row citing its official page (URL, section, quote, date) or labelled Sample, never as numbers in code. An author imports a grid file; a second person approves it; only then is it written, and the app itself can only read the tables. Each combination the grid names carries a frozen copy in its next release.
Why: R1.106 (pathway assessment) needs scores from cited data, and a case opened on release 1 must keep release 1's points after release 2 changes them (P-496 (1), P-577). No real immigration value is added here (the fixtures are Sample); AS-1c brings the cited Express Entry grids, AS-1s computes the scores.
What could break: the migration (new tables only, no existing row touched; rollback in its header); a release of a combination a grid names now carries `score_grids`, so its fingerprint changes once (other combinations' fingerprints do not); an approved grid holds its key until its combinations release it.

Rules settled: cited or Sample per row (AGENTS rule 4, P-170); app role reads only (P-588 (1)); second-person approval (P-253); frozen copy per release and pinned cases (P-496 (1), P-577); no score number in code (P-319); no authoring screen (AG-03, Phase 2).

**What and why.**
* **Tables.** `prisma/schema/library-score-grids.prisma`: `score_ruleset`, `score_factor`, `score_band`, `language_conversion` (AG-3-18). Every row carries `source_ref` {https url, section, quote, real date not after today} or Sample, exactly one, enforced by an SQL check (AGENTS rule 4).
* **Write wall (P-588 (1)).** INSERT, UPDATE, DELETE, TRUNCATE revoked from xr_data; an approved import writes on the named bypass use `configurator.score-grids.apply`.
* **Import through the guarded change (P-253).** `POST /api/library/score-grids` `{ grid, reason }` (format: `samples/score-grids/README.md`). The whole file is checked first: uncited rows, hidden-only quotes, future dates, overlapping bands, mixed value kinds, a band on a fact its factor does not read, unknown or retired combinations, oversized numbers and lists are refused. A second person approves (never the proposer). A returned import is replaced by the next one. An approved one is released by the first release that carries it (the other combinations carry it in their next release, signed off on Review); until then its proposer can withdraw it (the grid it replaced comes back), a next import gets 409 `GRID_AWAITS_RELEASE` naming the releases, and it is set aside when none of its combinations is left.
* **Snapshot.** `score_grids` appears only when a grid names the combination (other configurations keep their fingerprint); the published view and a pinned case read the release's frozen copy.
* **Review.** To review and the release line show every band's points and source, and the grid's own source; a changed grid shows "now … / was …" for the expert's sign-off.
* No authoring screen (AG-03: Phase 2). Live AI off, US$0, no priced button.

**Decisions inside the brief (P-628):** (1) combinations link by `combination_keys text[]` (a grid is platform-wide and can serve several); (2) language rows belong to their grid; (3) "two factors with overlapping bands for one fact" is read as bands within one factor: CRS's core and transferability factors read one CLB fact on purpose, so a cross-factor refusal would make a real CRS grid impossible (the fresh reviewer agrees); (4) an approved import cannot be withdrawn: its values are applied; the next import replaces it.

**Checks and results** (fresh isolated copy, live AI off):
* `tsx tests/check_as1g_score_grids.ts 4436 xr_studio_runtime_as1g`: **62/62, exit 0** at cae3eba4a.
* `run-suites.sh --only` at e2b46196b (after the merge of main), all PASS: as1g 44/44 · as1m_eligibility_move 52/52 · b104_checkpoint all · b164_no_engine_keys 67/0 · b1_release_unmapped 14/14 · b83_undo_withdraw 173/173 · bypass_uses 52/0 · c119_library_items 70/0 · c45_supplies_release 10/10 · c95_release_update 34/34 · csd5c_type_defaults 24/24 · gcore_b2_door 52 · pf12_walls 110/0 · pf12b_bypass_audit 70/0. `--changed` selects every suite (`engine/snapshot.ts` is shared); the PR's `ci` runs them when marked ready.
* `migration-slots.py check origin/main..HEAD`: PASS. `check-mergify-scopes.sh`: PASS. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 415 = base, no rise. `module-cards.py tree`: PASS.

**Review.**
* Rounds 1 and 2 (Nov, records on `claude/records-as1g`): Block → fixes in aa29a40, 865e7ad.
* Fresh round 1 (REVIEW.md §6) at e2b46196b: reviewer Changes (I-1: the pinned-case line had no fail test), breaker Block (B1 key locked by an approved import whose combinations are gone; M1 grid source unseen; M2 future dates and hidden-only quotes). All fixed in f47fb4d9a with pass and fail tests; comment on this PR lists each and the Minors left with reasons.
* Fresh round 2 (diff only) at f47fb4d9a: reviewer Block (I-1: an approved wrong grid could not be corrected before a release; no withdraw), breaker Changes (r2 M1: a named combination that cannot release held the key; r2 m1-m3 Minors). Fixed in a8362c74d: the proposer's withdraw of an approved import (as `withdrawApprovedDefaults`), release by the first carrying release, a wider hidden-character set; pass and fail tests and mutations below.
* Round 3 (Lead allowed, diff only f47fb4d9a..a8362c74d, a fresh reviewer and breaker): both Changes, one finding between them: a release built its snapshot before its transaction, so a withdraw in that window shipped a withdrawn grid (reproduced). Fixed in d1496efd8 and cae3eba4a: both release paths lock and re-check every grid they carry inside the transaction (409 `GRID_CHANGED`), and only a change still approved is released; plus a refused withdraw when the replaced grid was not recorded, an invisible-only reason refused, clearer words. ci `fast`: "score grid" added to the configuration audit entities (`case-feed.ts`, check_case_feed 42/42); module row fragments for api-ai-runs, api-features, api-cases.
* **Round 4 (diff only a8362c74d..cae3eba4a) needs the tech lead's line**: asked in a PR comment. Records: branch `review/3478`, `product/screens/AS-1g/`.

**On the demo:** nothing new on screen. To try: `POST /api/library/score-grids` with the README's Sample grid as an author, approve it on To review as a second person, then submit and release the combination it names; its Review lists "Score grid".

**Cost:** US$0. **Context share:** one runtime lane session.

Size exception: 970 changed lines, 170 over: the review and break fixes over three rounds each came with their pass and fail tests (+170 lines); splitting the tests from their rules would merge rules without a fail test.

**Questions for the tech lead** (each with my recommendation): (1) the overlap reading (within one factor): amend the row's words to match (recommended); (2) m2, impossible grids (pass mark above the best reachable total): a check in AS-1s, which computes totals (recommended); (3) m3, grids are platform-wide rows a demo reset does not remove: leave as is (recommended); (4) breaker r2 m2: a set-aside import's values stay in the tables until the next import is applied, so an un-retired combination's draft carries them again, named on its Review for sign-off: leave as is (recommended); (5) the database's hidden-character list is narrower than the API's and has no date ceiling (an IMMUTABLE check cannot read today): the API is the only writer path (the app role cannot write), so leave as is (recommended).

**Done when:**
- [x] the row's test list, each with a pass and a fail: `check_as1g_score_grids` 54/54 exit 0
- [x] typecheck, graph, `any` count, module card row (`MODULE.library.rows/AS-1g.md`), migration slot
- [ ] round 4's `Reviewer: Approve` on the head; the Lead's P-423 migration read; marked ready; full `ci` green; label
- Mutation: the import's citation check removed (`cited` never refuses) -> check_as1g_score_grids fails (exit 1)
- Mutation: the REVOKE of writes from xr_data removed from the migration -> check_as1g_score_grids fails (exit 1)
- Mutation: the snapshot's fingerprint not recomputed after adding score_grids -> check_as1g_score_grids fails (exit 1)
- Mutation: the within-factor overlap check removed -> check_as1g_score_grids fails (exit 1)
- Mutation: the published view reading the draft instead of the release row -> check_as1g_score_grids fails (exit 1)
- Mutation: the pinned case's fingerprint check removed (case-prepare) -> check_as1g_score_grids fails (exit 1)
- Mutation: the set-aside of an approved import with no live combination removed -> check_as1g_score_grids fails (exit 1)
- Mutation: the visible-words rule on a quote removed (API) -> check_as1g_score_grids fails (exit 1); the same list removed from score_source_ref_ok -> fails (exit 1)
- Mutation: the not-after-today date rule removed -> check_as1g_score_grids fails (exit 1)
- Mutation: the grid's own source removed from the words -> check_as1g_score_grids fails (exit 1)
- Mutation: the proposer's withdraw of an approved grid import removed (library-changes.ts) -> check_as1g_score_grids fails (exit 1)
- Mutation: release only once every combination carries the grid (the old rule) -> check_as1g_score_grids fails (exit 1)
- Mutation: the release's grid lock and re-check removed (studio.ts approve) -> check_as1g_score_grids fails (exit 1)
- Mutation: none: the no-number-in-code guard is a test, not app code; its fail case plants stand-in scores and finds each

Docs read: none (no new library API).

Card unchanged: each touched module's items are in its row fragment: `MODULE.library.rows/AS-1g.md`, `MODULE.ai-runs.rows/AS-1g.md`, `MODULE.cases.rows/AS-1g.md`, `features/MODULE.rows/AS-1g.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda7ciL3UxqdEDUPmfJH
