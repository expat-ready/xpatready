**What and why.** PF-26s part 2 (R1.34, one person's data as an export, logged; AG-2-93, SA-11-36, SA-11-40). qa scored R1.34 Partial on 25531258a (#5203, `qa/reports/2026-12-05-capability-R1.34.md`): all three clauses pass on the lead and prospect headers; the one part missing is "More › Export personal data" on the client and past-client record (`/clients/:id`, CS-K1s), and its builder writes `tests/journeys/j_34.ts` first, from qa's `tests/qa/qa_r134_walk.ts`. Lead 31's brief (5 Dec): build only that, journey first. This PR adds nothing else.

First line: no API, no migration, no permission key, no shared contract. The client page reuses #5039's `PersonExportScope`, `ExportMoreMenu` and `ExportLine` unchanged; the server still decides who is offered the action (`exports/allowed`).

**Plan (as built).**
* `web/src/runtime/clients.tsx`: the client's header (name and number line) is wrapped in `PersonExportScope` for the client's person (`fo_person_id`, which `GET /runtime/clients/:id` already returns), with `ExportMoreMenu` at the end of the header row and `ExportLine` under it. A past client is the same page. A company client has no `fo_person_id`, so no menu (as a prospect with no person, concept addendum §2).
* `web/src/modules/front-office/person-export/export-menu.tsx`: header comment only (the §5 gap is now built).
* `tests/journeys/j_34.ts` (new; journey first, P-606): shape.md's "Journey j_34" steps by screens at 1440 px, starting on the client record: sign-in card, Clients, the client, More › Export personal data, empty Why refused, Persian Why sent, Preparing, Download, the file's six module parts and the person's own rows (the client record included), who and why on the export row, the audit lines and the Activity log screen, the Billing person refused on screen and by the API, a second key holder's download 404, and back on the client record (the next capability's first step, shape.md: "the person's record again").
* `tests/check_pf26s_export_browser.ts`: T8, the client record (a pass and a fail).

The parts this completes (the Completes list, Lead 31's brief):
* R1.34 PF-26s part 2: the client-record export action ("More › Export personal data" on `/clients/:id`, client and past client)
* R1.34 j_34: the row's journey (`tests/journeys/j_34.ts`), from qa's `qa_r134_walk.ts`, the client record first

Completes: R1.34

**Done when** (each a pass and a fail):
* qa's missing clause, the client record: `tests/journeys/j_34.ts` W1-W6 pass on a fresh isolated copy, twice (W1 "More" on the client's header named for the client and its number; W2 fail: empty Why → "This is required." and nothing stored; W3 the file holds the client record in its case-side part; W3 fail: another person's lead not in it; W5 fail: the Billing person sees no "More" on the client record, API 403 on all four routes; a second key holder's download 404).
* `tests/check_pf26s_export_browser.ts` T8 passes twice on fresh isolated copies (pass: the Owner on the client record asks, downloads the real file holding this client; fail: the Case Officer, no key, sees no "More" there); T1-T7 and T5 unchanged and green.
* pr-suites and ci green.
* Stop after 3 tries on any one step.

Mutation: `<ExportMoreMenu />` removed from the client header in `clients.tsx` -> tests/check_pf26s_export_browser.ts fails (T8 pass lines red, exit 1) and tests/journeys/j_34.ts fails (W1 red, exit 1)

**Checks and results** (this copy, fresh isolated copies started and stopped in the same command, live AI off, US$0):
* `check_pf26s_export_browser.ts`: 66/66 exit 0 twice (pf26s2c :4563, pf26s2e :4565).
* `walk.mjs j_34`: 19 PASS 0 FAIL exit 0 twice (j34 :4634, two fresh copies).
* Tries: T8 1 fail then fixed in the test (the client number as the API gives it, the dialog's title read from the dialog); j_34 2 fails then fixed in the script (the Sample firm has no second Case Manager, so the Case Officer is made one through the roles API; the Owner's screen session is not re-signed in W6). No product change from those tries.
* `check_csk1s_clients_browser.ts` (the client page's own suite, its header changed): 33/33 exit 0.
* `run-suites.sh --changed origin/main..HEAD` chose 308 suites (the export menu is in the shell around every page, so every browser suite): per the skill, only the touched files' suites ran here (above); the PR's GitHub check runs the rest.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413 exit 0; `module-cards.py pr`: 0 modules touched; its one FAIL is pre-existing on main (`api/src/MODULE.cases.md` 41 lines, over 40, unchanged here).

**Review round 1 (0b101a941d).** Reviewer: Approve, 0 Important, 2 Nits, 0 Pre-existing (`screens/PF-26s/review-part2.md`; journey score 9.5/10, `journey-test-reviewer-2026-12-05-part2.md`). Both Nits fixed in the tests only, in the next commit:
* N1 (`j_34.ts` W1 passed even if the Clients list stopped linking to the client: `openClient` fell back to the address): fixed: no fallback; W1 asserts the list's own link was clicked (`fromList`).
* N2 (the fail paths could pass with no page: j_34 W5 "or no record at all", T8's Case Officer block): fixed: both wait for `[data-client-page]` and assert it before counting "More" (the Billing person and the Case Officer both see the record, without "More").
Breaker: not run (not required: no permission, key, route or schema change).

**Review round 2 (463892b76d).** Reviewer: Approve, 0 Important, 0 Nit, on the diff since 0b101a941d (`review-part2.md`, "Round 2"). The commits after it are records only.

**Mutation run** (this copy, fresh isolated copy pf26smut :4566 and a j_34 copy): `<ExportMoreMenu />` removed from `clients.tsx` → `check_pf26s_export_browser.ts` exit 1 (T8 pass red) and `walk.mjs j_34` exit 1 (W1 red); restored after.

**After the Nit fixes:** `check_pf26s_export_browser.ts` 66/66 exit 0 twice (pf26s2f :4577, pf26s2g :4578); `walk.mjs j_34` 19 PASS 0 FAIL exit 0 twice.

**Note for qa (not changed here: qa's file).** `tests/qa/qa_r134_walk.ts` on main does not parse: line 192's label "A2: a blank Why → 422 "Check the details" naming…" has unescaped double quotes (esbuild: `Expected ")" but found "Check"`). j_34 is this PR's own walk and does not import it.

**Walk (P-352).** j_34 is the walk: a person's full journey by screens at 1440 px, from the client record through the download, the Activity log and back to the record. Screenshots stay on this copy (git-ignored).

Duplicate check: searched BACKLOG.md (PF-26s row 861), history/BACKLOG-done-*.md, qa/BUGS.md (QA-838 names this part), origin/main's code (`ExportMoreMenu` only in lead-page.tsx and prospect-page.tsx; no `tests/journeys/j_34.ts`) and remote branches (none with pf26s2); Lead 31 checked open PRs at 21:0x IST: none names PF-26s part 2 or R1.34; none.

Docs read: none (no new library API; the menu, dialog and Playwright calls as already used in these files).

Reviewer: required (screen-reviewer). Breaker: not required (no permission change: no key, no route, no API; the server's `exports/allowed` still decides).

Source: AG-2-93, SA-11-36, SA-11-40. Decisions: none new.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSkG6Ec2rjX7JXBfQN
