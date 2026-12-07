**What and why.** Second-track row IR-14 (design/second-track-IR-rows-2026-12-07.md, Lead 44; brief from Lead 45): a coverage page that says which programs, categories and forms the product covers today. It is generated from the published configuration releases and never typed by hand. Public, and firm staff read the same address.

* **API (`api/src/coverage.ts`, registered through the features seam `api/src/features/coverage.ts`; `main.ts` untouched):** `GET /api/public/coverage`, an open read (`OpenRead`, like Pricing's `/api/public/plans`). It reads each combination's one live release (`config_release.status = RELEASED`; a newer release marks the older `SUPERSEDED`, `studio.ts:1221`) of combinations that are not retired. A combination with no release is never read. It returns, per combination: pathway, program, category path, name, release number and date, and its forms in filing order (number, title, kind, Always / When it applies, editions from the release's `field_maps`, the line's quote). It returns no ids, authors, fingerprints, firm or case data.
* **P-170:** a form is shown as Cited only when its release carries the official address, quote and date. Today a form line's release keeps a quote but no page or date, so every form carries **Sample**. A release the configuration API calls demo (`isDemoSnapshot`: illustrative combination, check or source) is marked Sample as a whole. The page explains Sample once, at the top. Nothing is guessed: question 1.
* **Web (`web/src/modules/coverage/`, through the module seam; `App.tsx` untouched):** `/coverage`, `Frame area="outside"`, grouped by pathway. One card per combination: "Program › Category › Sub-category", "Release N · published <date>", and a forms table (Form, Title, Edition, Needed, Source). States: loading, error in words, "Nothing is published yet". At 375 px the table scrolls inside its card.

**Concept (small, P-352).**
* *Job:* a prospective firm, or a firm's staff, sees in one page what the product can file today, and trusts it because it comes from the same releases the case work uses.
* *Masters:* `config_release.snapshot` only (combination path, forms, field_maps). It does not read the draft or the library.
* *Rules:* (1) only the live release of a combination that is not retired; (2) an unpublished combination is not listed; (3) every value is the release's own, Cited or Sample (P-170); (4) open read, no person, no firm or case data.
* *Walk by screens (1440 px):* Pricing (public) → type `/coverage` → read the totals line ("5 programs · 5 published applications · 20 different forms") → Sample notice → Permanent residence cards → Temporary residence cards → "See plans and pricing" → Pricing. Signed in as firm staff, the same address shows the same page. A firm-side menu link is not added: question 2.
* *Best-in-class (to confirm from primary sources, question 3):* coverage pages that are generated from the live catalogue, not from marketing copy. Examples: payment platforms' "supported countries and methods" pages and open-banking providers' institution-coverage lists. Taken from them: grouping by region or type, the count first, the date each entry was last checked, and a clear "beta / sample" mark.

**Plan:** (1) API read and page; (2) browser check compared with the configuration API; (3) mutation; (4) suites; (5) reviewer (Opus) and breaker (new screen); (6) the Lead posts the Approve line.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md for "coverage page" and "IR-14" (none; `engine/coverage.ts` is the needed-fact gap gate, unrelated), open PRs for "coverage" and "IR-14" (none; IR-8 #5631, IR-9 #5590, IR-13 #5628 touch `pricing-page.tsx`, so this PR does not touch it), origin/main `api/src` and `web/src` for `public/coverage` and `/coverage` routes (none), qa/BUGS.md (none); none.

Done when: `tests/check_ir14_coverage_browser.ts` passes on a fresh isolated copy. It compares the page with the configuration API row by row: `GET /api/releases`, then `GET /api/combinations/:id/config?mode=published`. For each combination it checks the same path, release number, and forms in order with the same number, title and edition, and one row per combination. It also checks that an unpublished combination is not on the page, a retired one leaves and returns when restored, Sample exactly when the API says demo, Sample on every uncited form, the open read with no person and no firm, case or person field, axe at 1440, no sideways scroll at 375, and no page error. Stop after 3 tries on any failing step and ask the tech lead.
Mutation: removed the `combination: { retiredAt: null }` filter in `api/src/coverage.ts` -> `tests/check_ir14_coverage_browser.ts` fails "IR-14 CV2: retired vv.single leaves the page" (41/42, exit 1); restored, 42/42.

**Checks (local, isolated copy `screens_ir14` :4614, configured sample loaded, live AI off)**
* `tsx studio/tests/check_ir14_coverage_browser.ts 4614 xr_studio_screens_ir14`: **42/42, exit 0**. The first run was 41/42: sideways scroll at 375 (315 px), fixed with `min-w-0` on the grid and the cards.
* Mutation above: 41/42 with the mutation, 42/42 restored.
* `count-any.mjs --against origin/main`: 413 = 413. `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0, exit 0.
* `tsc -p web/tsconfig.json --noEmit`: 0 errors. eslint on the 5 new files: clean.
* `run-suites.sh --changed origin/main..HEAD` selects every suite (`api/src/features/coverage.ts` has no suite of its own), so per /next §4 only the touched seams' suites ran here: `run-suites.sh --only "check_pf1_module_routes.ts check_features_registry.ts"` on 229c15acbd: **PASS 28/28, PASS 27/27, exit 0**. The PR's own check runs the rest.
* `module-cards.py pr`: `coverage.ts` added to the configuration card's `paths:`; rows in `api/src/MODULE.configuration.rows/IR-14.md`, `api/src/features/MODULE.rows/IR-14.md`, `web/src/MODULE.rows/IR-14.md`. The one remaining FAIL, `MODULE.cases.md: 41 lines, over 40`, is Pre-existing on main (not touched).

Card unchanged: api/src/features/MODULE.md, web/src/MODULE.md (their invariants still hold; the new entry points and test are in the IR-14 row files). MODULE.configuration.md: only its `paths:` gains `coverage`.
Explainer: N/A (one read-only page; its intro line says where the data comes from).
Docs read: none (no new library API: NestJS `@Controller`/`@Get`, React Query `useQuery` and zod as the Pricing page already uses them).
On the demo: after this merges, open `http://localhost:4400/coverage` with the demo's configured sample loaded. Each published combination shows with its forms, every value marked Sample. A combination that is set up but not released does not show.
Cost: US$0 (no model call, live AI off, no priced button). Context: about 35% of 400k at this push.

**Questions for the tech lead**
1. **P-170, official source of a form in the release.** A release freezes each form line's quote, but not the form's canada.ca page, page number or date read. The library has them (`FormEdition.formPageUrl`, `sourceUrl`, `canadaUpdated`), but they are not in the snapshot. So every form shows Sample, even on a real (non-demo) release. Recommendation: a follow-up row adds the edition's page, address and date read to `snapshot.field_maps`. That is an engine change that moves every release's fingerprint, so it is the Lead's call. The page's `cited` slot already shows "Official page, p. N · read <date>" when present. Reading the library live instead would show values that are not the release's, so not done.
2. **Firm-side entry.** The page is open to everyone, and firm staff open the same address. No menu link is added, because the candidate places (Pricing, the staff Home and Help & support, App.tsx's footer) are on open PRs IR-8, IR-9, IR-12 and IR-13. Recommendation: IR-13's footer and IR-12's landing page link to `/coverage` when they land, as one-line follow-ups.
3. **Best-in-class.** The section above is from memory, not from primary sources. If the Lead's check needs cited pages for a new screen, recommendation: the reviewer round adds two cited examples. No code changes.

Not the item's last PR for any R1 item (second track), so no Completes line.

Reviewer: Approve <exact head sha> (staged for the Lead to post after the reviewer's and breaker's verdicts; P-911)

https://claude.ai/code/session_0193mKouKFco4ToARRqeGnLn

🤖 Generated with [Claude Code](https://claude.com/claude-code)
