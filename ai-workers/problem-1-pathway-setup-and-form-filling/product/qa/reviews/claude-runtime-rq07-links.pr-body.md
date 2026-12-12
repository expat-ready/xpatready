Title: runtime: R1.3 RQ-07 part 1 — linked cases: a case_link table and API, link and end both ways (migration 20261212160000_shared__rq07_case_links)

Migration (case side, additive: one new table, `prisma/migrations/20261212160000_shared__rq07_case_links/`, after main's newest 20261212150000; the tech lead reads it before it queues, P-601). Changed shared contract: `contracts/runtime.ts` gains `CaseLinkBody`, `CaseLinksView` and `CASE_LINK_KINDS` (new names only; nothing existing changes). New schema file `prisma/schema/case-links.prisma`; `prisma/schema/cases.prisma` gains two back-relation lines on `Case`.

## Explainer
What changed: two cases of the same firm can now be joined by a link. A staff member links this case to another case of the firm with a kind: worker permit, re-application of, stream changed, or related. Both cases list the link. A link is never deleted: it is ended, and it stays on record with when it ended and who ended it. API only, no screen yet: `POST /api/runtime/cases/:id/links` with `{ toCaseId, kind }` makes a link, `POST /api/runtime/cases/:id/links/:link/end` ends one, and `GET /api/runtime/cases/:id/links` lists a case's links both ways. Making and ending a link need `agent/case:edit`; reading needs `agent/case:show`. If the reader may not open the other case, the list shows that case's number only, never its id.
Why: RQ-07 part 1 (R1.3, the case lifecycle): GJ14's re-application link and GJ7's worker hand-off (QA-1072) need one shared link. Part 2 (the badge and "New case from this case") is its own row after RQ-03. CS-98a will reuse this table instead of building `corp_case_link` (Lead 6 on #6546).
What could break: (1) nothing existing: a new table, three new routes and new contract names; (2) the database now refuses a direct DELETE or TRUNCATE on `case_link`. Only a case's own removal (fixtures and restores) takes its links, through the key's cascade; (3) the CS-W3 census counts 70 files (case-links.ts is PROVEN).

## What and why
Row RQ-07 part 1, built to `design/rq-rows-shape-2026-11-24.md` §3 "RQ-07", part 1. Requirements: AG-7-53 rules 1-6, AG-7-1 r9(b), P-492 (2), A24 M4-D1.
* Rule 1: a link joins two cases of one firm. Kinds: `WORKER_PERMIT`, `REAPPLICATION_OF`, `STREAM_CHANGED`, plus `RELATED` for a new engagement for the same household (P-492 (2); the note's Question 4, answered yes by Lead 6 on #6546). `from → to` reads "from is a <kind> of to": for a re-application, the new case is `from`.
* Rule 2: the link is listed from both ends, with `direction` (`from` or `to`).
* Rule 3: never across firms. Through the API, another firm's case is 404 and nothing is written. In the database, both cases are keyed `(case id, firm_id)` into `runtime_case` (P-600's composite firm keys), so even a direct insert is refused.
* Rule 4: never deleted. The only move is ACTIVE → ENDED, once, with `ended_at` and `ended_by` (trigger `case_link_guard`); a direct DELETE or TRUNCATE is refused (trigger `case_link_kept`). There is one ACTIVE link per pair of cases and kind, whichever way round (a partial unique index), and once a link ends the same pair may be linked again.
* Rule 5: links are made by hand with `agent/case:edit` (PF-4's declared keys, as `features/case-close.ts`). The links that "Create work permit case" and "Change stream" make come with those rows.
* Rule 6: the reader's case visibility applies (`caseScope`, case-access.ts, AG-7-88). If the case in the path is outside the reader's scope, the answer is 404. A linked case they cannot open is listed by its number only (`other.id: null`, `canOpen: false`).
* §9: one audit line when a link is made (`case.link.created`) and one when it ends (`case.link.ended`), on the case the action was taken from. No domain event, no notification.

Choices made where the requirement is open (named, not silent):
* **Who ends a link:** AG-7-53 §8 leaves it open (AG-07 D9 Q133). Ending uses the same key as linking, `agent/case:edit`, until Q133 is answered (see Questions).
* **Linking needs both cases in the linker's scope.** A person links only cases they can open: the other case outside their scope is 404, in the same words as another firm's case. This way an id can never be probed by guessing. Rule 6's "number only" applies to the readers of a link someone else made.
* **`sourceRef`** (AG-7-53 §7, optional, e.g. the AG-17 position) is not in this table. The row does not list it; it comes with AG-7-55's "Create work permit case" if needed.

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` for `RQ-07`, `case_link`, `CaseLink`, `corp_case_link`, `AG7-LINK` (the RQ-07 rows only; AG7-LINK is Dropped as "in RQ-07"; CS-98a names `corp_case_link`, not built); open PRs (titles and branches, 12 Dec 18:0x IST: none name RQ-07 or case links); `git ls-remote` branches (none); `main`'s code (`grep -rn "case_link\|CaseLink" prisma api/src`: none); `qa/BUGS.md` (QA-1072 names AG7-LINK for GJ7's hand-off: this row); none.

Plan: (1) `case-links.prisma` and the migration, with its `rollback.sql`; (2) `api/src/case-links.ts` (service) and `api/src/features/case-links.ts` (routes, PF-4's keys); (3) the contract names; (4) the CS-W3 census line, the firm export's table list (`case-export/firm-sections.ts`) and the card row; (5) `tests/check_case_rq07_case_links.ts`.

Touch list: new `prisma/schema/case-links.prisma`, new migration folder, `prisma/schema/cases.prisma` (two back-relation lines), new `api/src/case-links.ts`, new `api/src/features/case-links.ts`, `contracts/runtime.ts`, `api/src/case-export/firm-sections.ts` (one table line: every firm table is placed in the firm's download, `check_pf11x_p2_export_schema`), `tests/check_csw3_firm_scope.ts` (census line), new `api/src/MODULE.cases.rows/RQ-07.md`, new `tests/check_case_rq07_case_links.ts`. Not touched: `.mergify.yml` (see Questions).

Docs read: none (no new library API; Prisma relations, zod `strictObject`/`enum` and Nest decorators as already used in `case-close.ts` and `contracts/runtime.ts`).

## Checks and results
Isolated copy `rq07` on :4737, a fresh database with every migration applied from empty (this one included):
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_case_rq07_case_links.ts 4737 xr_studio_rq07`: **20/20 PASS, exit 0** on the first try (DW1-DW6 each a pass and a fail, M1-M3, the mutation); 23/23 after review round 1 (below).
* `check_features_registry.ts`: 27 passed, exit 0. `check_pf12_walls.ts`: 111 passed, exit 0 (the new table is walled; its trigger functions run as xr_wall_reader). `check_pf11x_p2_export_schema.ts`: 16 passed, exit 0 (case_link placed in the firm download). `check_pf11x_case_firm_export.ts`: 18 passed, exit 0.
* `check_csw3_firm_scope.ts` (isolated copy `rt_csw3` on :4496, PLATFORM_IDENTITY=local): **165/165 passed, exit 0** (census 70 files, 58 PROVEN with case-links).
* `migration-slots.py check origin/main..HEAD`: PASS (1 new migration after main's newest 20261212150000). `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base, exit 0. eslint on the new files: clean.
* `run-suites.sh --changed origin/main..HEAD` selects every suite, because `contracts/runtime.ts` and `cases.prisma` are shared. As `/next` §4 says, I ran the suites of the files I touched (above); the PR's GitHub check runs the rest.

Done when: `tests/check_case_rq07_case_links.ts` exits 0, with a pass and a fail for each line:
* link and end a link between two cases of the firm, listed from both ends;
* a link to another firm's case → 404 and no row (and refused by the database's composite key on a direct insert);
* an ended link stays readable and cannot be re-ended;
* a user without access to the other case sees its number only;
* one audit line per link and end.

Also: the migration applies from empty and on top of existing cases (the check's M1-M3; the isolated copy's start from empty); it is additive, in its own folder with a later stamp (P-600); the tech lead reads it before it queues (P-601). Stop after 3 tries, then "Question for the tech lead" on the PR.

Mutation: the row's named mutation is in the check (MUT): on a scratch copy, the composite keys are replaced by keys on the case id alone ("drop the firm part of the key"); the cross-firm insert then goes through, so DW2's fail line would fail. Also, each fail line was written against a wrong build: no `case_link_kept` lets DW3's delete line through; no `caseScopeWhere` on the other case puts its id in DW4's list; no partial unique index lets DW1's second link through.

Card: `api/src/MODULE.cases.rows/RQ-07.md` (entry points, table, test). `api/src/features/MODULE.md`: card unchanged, reason: a new feature file only, as every feature row adds.

On the demo: nothing visible yet (API only; the badge on the case page is part 2). Cost: US$0, live AI off. Size: about 450 lines including the test. Context share: about 40%.

## Review round 1 (reviewer Changes, 2 Important, 3 Nit; breaker Changes, 1 Major, 2 Minor; both on 885d972ecc), answered in the next commit
* Breaker M1, Major (the app role could delete a link from inside a trigger of its own, past the guard's depth test): fixed. `REVOKE DELETE, TRUNCATE ON case_link FROM xr_data`, as PF-15b, PF-21b and PF-10a do for their kept tables; the cascade of a case's removal runs with the owner's rights and still passes. Test: DW3 fail (break r1), run as xr_app with the walls on: the breaker's own temp-trigger delete → `permission denied`.
* Breaker m1, Minor (a link inserted as ENDED, or with back-dated times): fixed. `case_link_guard` now runs on INSERT too: a link is made ACTIVE, `created_at` is the database's clock, and an end sets `ended_at` to the database's clock. Test: the same DW3 line.
* Breaker m2, Minor (a tab or no-break space as "by"): fixed. `created_by` and `ended_by` must be a plain actor id (`^[A-Za-z0-9:._@-]{1,200}$`). Test: the same DW3 line.
* Reviewer I1, Important (number only on the end route not proved): fixed with a test. A new DW4 pass line: a view.own user ends, from A1, a link to A3 they cannot open; the answer has no id, `canOpen: false` and A3's number. The DW5 audit counts follow.
* Reviewer I2, Important (the cascade through the guard not proved): fixed with a test. New line M4 on the scratch copy: deleting a case takes its link, and a direct delete of the same link is refused.
* Reviewer N1: `case-links` added to `CASE_AREA_FILES` (`firm-sections.ts`), so the export check reads the new schema file.
* Reviewer N2: the cases are held `FOR NO KEY UPDATE` (as `submission.ts`), and the comment says why.
* Reviewer N3: the "link ended" audit line stores the other case's number, not its id.
* After the fixes, on a fresh isolated copy: `check_case_rq07_case_links.ts` **23/23, exit 0**; `check_pf12_walls.ts` 111, `check_pf11x_p2_export_schema.ts` 16, `check_pf11x_case_firm_export.ts` 18, all exit 0.

## Review round 2 (diff 885d972ecc..711847f269): reviewer Approve, breaker Approve, on 711847f269
* Reviewer: 0 Important, 2 Nit. N4: DW3's line matches any "permission denied"; N5: M4 deletes the case as the table owner, not the app role (the reviewer's probe as xr_app cascades). Not changed, so the approved head stays: both are test tightenings, left for part 2's PR.
* Breaker: nothing new. Every route to a DELETE as xr_app or xr_staff_bypass is refused (a temporary trigger, a pg_temp SECURITY DEFINER function, a CTE, a temporary view, TRUNCATE; a rule or disabling the trigger is "must be owner"). The demo reset's own call (demo.ts:672, `tx.case.deleteMany`) still takes a removed case's links.
* The breaker also observed a risk, not a finding: pf12_firm_walls's default privileges give xr_data DELETE on new tables, so a later blanket `GRANT … ON ALL TABLES … TO xr_data` would bring DELETE back. PF-15b, PF-21b and PF-10a's kept tables share this risk. Recommendation: a guard row (a check that the kept tables hold no DELETE for xr_data), for the tech lead's register.
* This commit adds only the two reports and this note (records only).

## Questions
1. **`.mergify.yml` (the founder's gate file, one line):** `prisma/schema/case-links.prisma` is not on the `case-side` list; `api/src/case-links.ts` already matches `case-*.ts`. Recommendation: the tech lead adds the schema file to `case-side` and runs `migration-slots.py mergify --write` in a records batch so `case-links` gets its own `mig-` slot. Until then this migration is named `shared` (the strictest slot), as `migration-slots.py` prescribes for a new schema file.
2. **Who ends a link (AG-07 D9 Q133):** built with `agent/case:edit`, the same key as linking. Recommendation: keep it; a manager-only key can come with Q133's answer.
3. **Migration order:** RQ-04 (#6563, `20261212060000_cases__rq04_client_kind_match`) is in the merge queue now. This one is `shared`, so it waits for every area and queues after RQ-04. RQ-05 (the backlog's "after RQ-04 and RQ-05") has no PR yet; this migration touches no table RQ-05 names (one new table), so per P-228 the two may be in flight together. Recommendation: let it queue after RQ-04.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPtyrzr62S6PowEKF3
