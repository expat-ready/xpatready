Title: screens: IR-14 (R1.80) — coverage page from the published releases, compared with the configuration API row by row

**IR-14 (screens; second track, CR-828; demo-critical, P-936; Item R1.80).** New public read `GET /api/public/coverage` (open read, no person, no firm or case data) and a new page `/coverage`. No migration, no shared contract changed. Live AI is off. Cost: US$0. Public route: the Lead reads the diff after merge (P-823). PL-14 ("by the numbers") waits on this row.

## Explainer
What changed: a public page, `/coverage`, lists which programs, categories and forms the product covers today. It is built from each live combination's published release, never typed by hand; an unpublished or retired combination is not shown.
Why: IR-14's brief (design/second-track-IR-rows-2026-12-07.md): "Generated from the configuration's published release, never hand-typed … Public and firm-side."
What could break: nothing existing; the page and the read are new and registered through the two module seams (`App.tsx` and `main.ts` untouched).

## Carried from draft #5635
This PR restarts #5635 (branch `claude/screens-ir14-coverage`, 1,811 commits behind main) on origin/main 145bf8b43a. **Kept, unchanged:** all of its code at its approved head (two web files moved, see Changed) cd5c696caf (`api/src/coverage.ts`, `coverage-rows.ts`, `features/coverage.ts`, `web/src/modules/front-door/` (`coverage-page.tsx`, `routes.tsx`; the public front door's folder, IR-12, in the platform's merge scope), the browser check, the module card rows) and its review records (`screens/IR-14/`). The diff applied to today's main with no conflict. **Changed:** the two web files moved from `web/src/modules/coverage/` to `web/src/modules/front-door/` (job `fast` on the first head: a new module folder named no merge scope, and adding one means editing gate files; contents unchanged but the routes file's comment), and this body (new title, explainer, checks on the new base, mutation from the brief). **Dropped:** #5635's staged Approve line, because this head is new and is reviewed again. #5635 can be closed when this one merges.

**What and why.** Second-track row IR-14 (design/second-track-IR-rows-2026-12-07.md, Lead 44; brief from Lead 45): a coverage page that says which programs, categories and forms the product covers today. It is generated from the published configuration releases and never typed by hand. Public, and firm staff read the same address.

* **API (`api/src/coverage.ts`, registered through the features seam `api/src/features/coverage.ts`; `main.ts` untouched):** `GET /api/public/coverage`, an open read (`OpenRead`, like Pricing's `/api/public/plans`). It reads each combination's one live release (`config_release.status = RELEASED`; a newer release marks the older `SUPERSEDED`, `studio.ts:1221`) of combinations that are not retired. A combination with no release is never read. It returns, per combination: client type, pathway, program, category path, name, "Release N" in the app's one wording (`releaseLabel`, the pack release, G13) and date, and its forms in filing order (number, title, kind, Always / When it applies, editions from the release's `field_maps`). It returns no ids, authors, fingerprints, quotes, firm or case data. Only those parts leave the database (one SQL read with `jsonb_build_object`), never whole snapshots: 7.5 kB in about 50 ms on the 5 sample releases. With 400 releases the breaker measured 602 kB in 2.2 s, because Postgres still reads each whole snapshot (follow-up F3 below). The pure row builder is `api/src/coverage-rows.ts`.
* **P-170:** a form is shown as Cited only when its release carries the official address, quote and date. Today a form line's release keeps a quote but no page or date, so every form carries **Sample**. A release the configuration API calls demo (`isDemoSnapshot`: illustrative combination, check or source) is marked Sample as a whole. The page explains Sample once, at the top. Nothing is guessed: question 1.
* **Web (`web/src/modules/front-door/` (`coverage-page.tsx`, `routes.tsx`; the public front door's folder, IR-12, in the platform's merge scope), through the module seam; `App.tsx` untouched):** `/coverage`, `Frame area="outside"`, grouped by client type › pathway (P-104). One card per combination: "Program › Category › Sub-category", "Release N · published <date>", and a forms table (Form, Title, Edition, Needed, Source). States: loading, error in words, "Nothing is published yet". At 375 px the table scrolls inside its card, and that scroll region is reached by Tab (named "Forms in …", focus ring).

**Concept (small, P-352).**
* *Job:* a prospective firm, or a firm's staff, sees in one page what the product can file today, and trusts it because it comes from the same releases the case work uses.
* *Masters:* `config_release.snapshot` only (combination path, forms, field_maps). It does not read the draft or the library.
* *Rules:* (1) only the live release of a combination that is not retired; (2) an unpublished combination is not listed; (3) every value is the release's own, Cited or Sample (P-170); (4) open read, no person, no firm or case data.
* *Walk by screens (1440 px):* Pricing (public) → type `/coverage` → read the totals line ("5 programs · 5 published applications · 20 different forms"; since Copilot's finding below the total counts filed forms (`data_form`) only, so the number is lower) → Sample notice → Permanent residence cards → Temporary residence cards → "See plans and pricing" → Pricing. Signed in as firm staff, the same address shows the same page. A firm-side menu link is not added: question 2.
* *Best-in-class (to confirm from primary sources, question 3):* coverage pages that are generated from the live catalogue, not from marketing copy. Examples: payment platforms' "supported countries and methods" pages and open-banking providers' institution-coverage lists. Taken from them: grouping by region or type, the count first, the date each entry was last checked, and a clear "beta / sample" mark.

**Plan:** (1) API read and page; (2) browser check compared with the configuration API; (3) mutation; (4) suites; (5) reviewer (Opus) and breaker (new screen); (6) the Lead posts the Approve line.

Duplicate check: searched git log origin/main (145bf8b43a) for "IR-14" and "coverage" (none: no coverage page merged), open PRs for "IR-14" and "coverage" (found #5635, this row's own earlier draft, carried here; the others, #6368, #6508, #6469, #6434, #4693, are qa records, the help centre, Still needed and an actions bump, none a coverage page), origin/main `api/src` and `web/src` for `public/coverage` and a `/coverage` route (none); found #5635 (carried, see above).

Done when: `tests/check_ir14_coverage_browser.ts` passes on a fresh isolated copy. It compares the page with the configuration API row by row: `GET /api/releases`, then `GET /api/combinations/:id/config?mode=published`. For each combination it checks the same path, release number, and forms in order with the same number, title and edition, and one row per combination. It also checks that an unpublished combination is not on the page, a retired one leaves and returns when restored, Sample exactly when the API says demo, Sample on every uncited form, the open read with no person and no firm, case or person field, axe at 1440, no sideways scroll at 375, and no page error. Stop after 3 tries on any failing step and ask the tech lead.
Mutation: dropped one release row in `api/src/coverage.ts` (`rows.slice(1)` before `coverageOf`) -> `tests/check_ir14_coverage_browser.ts` fails "IR-14 CV1 1440: one row per published combination (5)", "wp.lmia_inside is on the page" and CV2 (44/47, exit 1); restored, 53/53. (#5635's mutation, the retired filter removed, failed CV2 52/53.)

**Checks on this head (fresh isolated copy built from this branch, started and stopped in the same command, live AI off)**
* `zsh tools/isolated.sh screens_ir14 4614 start --ttl 60 && tsx tests/check_ir14_coverage_browser.ts 4614 xr_studio_screens_ir14`: **53/53, exit 0** (every combination's card compared with `GET /api/combinations/:id` and `/config?mode=published`: 0 differences; axe at 1440 and 375 clean).
* Mutation (above): **44/47, exit 1**; restored, 53/53. `run-suites.sh --only "check_pf1_module_routes.ts check_features_registry.ts"` (the touched seams; `--changed` selects all): PASS 28/28, PASS 27/27, exit 0.
* `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0, exit 0. `count-any.mjs --against origin/main`: 413 = 413. `tsc -p web/tsconfig.json --noEmit`: exit 0.

**Checks after the move into `front-door/` (head 7c570db71b; CI job `fast` had failed on 97522d3384: "path owners: web/src/modules/coverage/ names no area")**
* `check-mergify-scopes.sh`: PASS (347 checks). `migration-slots.py check`: PASS. `route-has-screen.mjs`: exit 0. `tsc -p web/tsconfig.json --noEmit`: exit 0.
* `tests/check_ir14_coverage_browser.ts` on a fresh isolated copy (`screens_ir14b` :4614): **53/53, exit 0**.
* `run-suites.sh --only "check_pf1_module_routes.ts check_features_registry.ts"`: PASS 28/28, PASS 27/27.

**Copilot review on #6511 (on 97522d3384), answered in a86cb54c5b:**
* *Wrong category path when a program is named like its pathway* (Important): real. `coverageOf` now looks for the program after the pathway. New no-server check "a program named like its pathway is not repeated as a category": FAIL on the old code (`["Study","Outside Canada"]`), PASS now.
* *Inflated forms total* (Important): real. The total counted document and static lines. It now counts filed forms (`data_form`) only; the cards still list every line. New no-server check "the forms total counts filed forms only": FAIL on the old code (3), PASS now (1).
* *Skeleton while loading* (Nit, EXPERIENCE §4): done with the shared `Skeleton`, with a `role="status"` label.
* *Expected path from the structure, not the published snapshot* (Important): kept, with a reason. The expectation must not come from the same snapshot the page reads, or the check would only compare the snapshot with itself (round 1, reviewer N5 and breaker F9). The check renames nothing, so structure and release agree. The page's SQL reads only `config_release` (`coverage.ts`), never the draft. A draft-rename case would be a good addition for the IR-14b follow-up.
* Browser check on a fresh isolated copy (`screens_ir14c` :4614): **55/55, exit 0**. Web tsc: exit 0.

**CI `fast` on 2e35c5682d (answered in c23aa321dc):** "check_pl20_new_tab_guard.ts … every _blank and window.open( in web/src names its reason" (PL-20, a rule new on main since #5635). The cited official-page link now uses the shared `NewTabLink` with reason "outside site: the form's official canada.ca page". `static-sweeps.mjs --base origin/main`: exit 0 (every sweep PASS). eslint on the five IR-14 files: exit 0. Browser check on a fresh isolated copy (`screens_ir14d`): **55/55, exit 0**. The link shows only for a cited form, and no seeded release has one yet (question 1), so the guard and tsc cover it, not the walk.

**pr-suites part 5 on a78346fbeb (answered in 24a5bf62a9):** `check_forms_qa53.ts` failed twice, so not a flake: "QA-53: the reads that are not configuration reads are exactly the reviewed list … a new exception fails here until reviewed". The new open read `GET /api/public/coverage` is now on that list, with what it returns, as PL-8 and PL-5 added theirs. `run-suites.sh --only check_forms_qa53.ts`: PASS 53/53.

**Checks on #5635 (its base, for the record)**
* Round 1 head 88f561f582: `check_ir14_coverage_browser.ts` **42/42**. (First run 41/42: sideways scroll at 375, fixed with `min-w-0`.)
* Round 2 head (below): **53/53, exit 0**. Mutation re-run on the SQL read: with ` AND c.retired_at IS NULL` removed, **52/53, exit 1** (CV2 retired line); restored, 53/53.
* `count-any.mjs --against origin/main`: 413 = 413. `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0, exit 0.
* `tsc -p web/tsconfig.json --noEmit`: 0 errors. eslint on the 5 new files: clean.
* `run-suites.sh --changed origin/main..HEAD` selects every suite (`api/src/features/coverage.ts` has no suite of its own), so per /next §4 only the touched seams' suites ran here: `run-suites.sh --only "check_pf1_module_routes.ts check_features_registry.ts"` on 229c15acbd: **PASS 28/28, PASS 27/27, exit 0**. The PR's own check runs the rest.
* `module-cards.py pr`: `coverage.ts` added to the configuration card's `paths:`; rows in `api/src/MODULE.configuration.rows/IR-14.md`, `api/src/features/MODULE.rows/IR-14.md`, `web/src/MODULE.rows/IR-14.md`. The one remaining FAIL, `MODULE.cases.md: 41 lines, over 40`, is Pre-existing on main (not touched).

Card unchanged: api/src/features/MODULE.md, web/src/MODULE.md (their invariants still hold; the new entry points and test are in the IR-14 row files). MODULE.configuration.md: only its `paths:` gains `coverage`.
Explainer: N/A (one read-only page; its intro line says where the data comes from).
Docs read: none (no new library API: NestJS `@Controller`/`@Get`, React Query `useQuery` and zod as the Pricing page already uses them).
On the demo: after this merges, open `http://localhost:4400/coverage` with the demo's configured sample loaded. Each published combination shows with its forms, every value marked Sample. A combination that is set up but not released does not show.
Cost: US$0 (no model call, live AI off, no priced button). Context: about 15% at this push.

**Questions for the tech lead**
1. **P-170, official source of a form in the release.** A release freezes each form line's quote, but not the form's canada.ca page, page number or date read. The library has them (`FormEdition.formPageUrl`, `sourceUrl`, `canadaUpdated`), but they are not in the snapshot. So every form shows Sample, even on a real (non-demo) release. Recommendation: a follow-up row adds the edition's page, address and date read to `snapshot.field_maps`. That is an engine change that moves every release's fingerprint, so it is the Lead's call. The page's `cited` slot already shows "Official page, p. N · read <date>" when present. Reading the library live instead would show values that are not the release's, so not done.
2. **Firm-side entry.** The page is open to everyone, and firm staff open the same address. No menu link is added, because the candidate places (Pricing, the staff Home and Help & support, App.tsx's footer) are on open PRs IR-8, IR-9, IR-12 and IR-13. Recommendation: IR-13's footer and IR-12's landing page link to `/coverage` when they land, as one-line follow-ups.
3. **Best-in-class.** The section above is from memory, not from primary sources. If the Lead's check needs cited pages for a new screen, recommendation: the reviewer round adds two cited examples. No code changes.

**Review round 1 (88f561f582): Reviewer Changes (2 Important), Breaker 3 Major.** Answered in the next commits (round 2 head):
* Reviewer I1 / Breaker F2, wrong release number: the read now joins the pack and uses `releaseLabel` ("Release 7" for Visitor visa, as the studio says). The check compares with `GET /api/combinations/:id`'s own `releases[].label`, so it would fail on the old code.
* Reviewer I2, keyboard: each scrolling table is a focusable, named region with a focus ring; the check runs axe at 375 too and Tabs to a table.
* Breaker F1, client type dropped (P-104): rows carry `client_type`; groups are "Retail › Temporary residence"; the program count keys on type + pathway + program. The check compares each card's group with the API's `pathway.client_type`, plus a no-server case with two same-named pathways.
* Breaker F3, whole snapshots on an open read: one SQL read returns only the shown parts. On the sample: 7.5 kB, ~50 ms. At 400 releases: 602 kB and 2.2 s (was 818 kB); ten requests at once take 6.1 s (was 18 s). Breaker round 2 rated it Minor. No cache is added, because the retire check must see a change at once. Rate limiting the open doors belongs to the platform.
* Reviewer N3 / Breaker F4, edition into Needed: wider column, wraps. N4: `APP_NAME` ("ExpatReady"). Breaker F5: long words wrap in path, titles and groups. F6: ids are by position. F7: the sort compares level by level; a category named like its sub-category stays (no-server check).
* Reviewer N5 / Breaker F9, test independence: path and group now come from `GET /api/combinations/:id` (the structure), the release label from its `releases`, Needed is compared. Editions still come from the published config's `field_maps`, which is the only place a release keeps them. Retiring by SQL is setup on an isolated copy (the reviewer's reading too).
* Reviewer N5 / Breaker F8, Sample outside the demo workspace: kept on the safe side. The page marks a release Sample when its content is illustrative (`isDemoSnapshot`), even where the studio's demo flag (workspace AND content) does not. P-170 asks for the Sample label wherever a value is not sourced, and the check asserts "demo ⇒ Sample", never the reverse.
* Reviewer: `GET /api/public/coverage` is not in `tools/safety/route-walk-reviewed.txt` (that list changes only through the Lead's read): Question for the tech lead 4.
* Pre-existing (reviewer 6): "Expat Ready" in other public tab titles; not touched.

**Review round 2 (cd5c696caf): Reviewer Approve (0 Important, 1 Nit), Breaker no Blocker and no Major (3 Minor).** Left for a follow-up so the approved code does not change; recommend one small screens row, "IR-14b coverage polish":
* Reviewer R2-1 (Nit): at 375 px titles break mid-word, because the Title column is 64 px inside a `min-w-[40rem]` table. Fix: table `min-w` about 48rem.
* Breaker R2-1 (Minor): a long form number plus its kind word runs over Title. Fix: let the Form column wrap.
* Breaker R2-2 (Minor): a release with no client type gets a bare group, sorted first. No sample release has this today.
* Breaker F3 (Minor): 2.2 s at 400 releases. Fix: freeze a small coverage summary on the release row at release time, or cache the answer keyed by the newest release time. Either is the Lead's call.

4. **Route walk list.** Please add `GET /api/public/coverage` to `tools/safety/route-walk-reviewed.txt` when you read this PR. It is an open read with no person and no firm or case data, 404 for every other method.

Not the item's last PR for R1.80 (PL-14 follows), so no Completes line.


https://claude.ai/code/session_01Ln6TiU8DxSzhPzMCxneRsu

🤖 Generated with [Claude Code](https://claude.com/claude-code)
