Title: screens: PL-14 (R1.80) — "By the numbers" strip on /trust, generated from the published releases

**PL-14 (screens + runtime; production-look track, CR-831, P-944; Item R1.80).** Public route: /trust gains one strip; the open read `GET /api/public/coverage` (IR-14, #6511) gains two number fields. No migration, no shared contract changed. Live AI is off. Cost: US$0. Public route: the Lead reads the diff after merge (P-823).

## Explainer
What changed: the public Trust page now opens with a "By the numbers" strip: how many programs, form editions and officially cited fee lines the product covers. The numbers come from the published configuration releases each time the page opens. Nobody types them. `tools/proof-numbers.ts` prints the same three numbers as one markdown line for the pitch.
Why: PL-14 (BACKLOG, third track; production-look research G14): "On /trust and in a markdown line for the pitch: programs, form editions covered and fee lines with an official citation, read from the published release the same way IR-14's coverage page does."
What could break: /trust now makes one request, the open coverage read. IR-8's BR-8 check now allows that one read and still fails on any other /api request (question 1).

**What and why, by part**
* **Read (reused, no second read):** `api/src/coverage-rows.ts` `coverageOf` adds `editions` (distinct form number and edition pairs of the filed forms, `data_form`, across the live releases) and `cited_fees` (distinct fee lines of the published combinations that carry an official citation). `GET /api/public/coverage` returns both, next to `programs`. P-170: a fee line counts only when its source has an https canada.ca address, a page, a quote in IRCC's own words (`quote_kind: "IRCC's words"`) and a read date (`officialCitation`). On the sample, 7 of the 11 table lines count: `biometrics` (a summary of the Lead-checked record) and `pr_adult` (a summary of the research file) do not.
* **Fees are not in a release (question 2):** `api/src/release-update.ts` says "Fees are not part of a release yet; they come from the fee table." So `cited_fees` counts the fee table's lines (`samples/fee-table.json`, its own list and its per-role lists) for the combinations that have a live release. A combination with no live release adds nothing.
* **Strip (`web/src/modules/platform/trust/proof-numbers.tsx`, one part on `public-trust-page.tsx`):** it uses the Coverage page's own query (`coverageQuery`, exported from `front-door/coverage-page.tsx`: same key, same loader, same zod shape), so the app makes one read, not two. Three figures in a `<dl>`, singular or plural from `Intl.PluralRules`, a loading skeleton, an error line in words with a link to /coverage, and a basis line ("Counted from the published configuration releases each time this page opens, never typed by hand…", which also says form editions marked Sample have no official source yet and fee amounts stay Sample until the immigration expert confirms them). The file holds no digit in its words. The words live in `proof-words.ts`, shared with the tool.
* **Tool (`tools/proof-numbers.ts [port]`):** asks the same read and prints, for example: `**5** programs · **20** form editions covered · **7** fee lines with an official citation (generated from the published configuration releases, <date>; form editions are Sample until each carries an official source)`. Exit 1 when the read fails.

**Plan:** (1) numbers in the coverage read; (2) the strip on /trust; (3) the markdown tool; (4) `tests/check_pl14_proof_numbers_browser.ts`; (5) IR-8's BR-8 line narrowed to this one read; (6) reviewer (Opus) and breaker (public route, new screen part).

Duplicate check: searched open PRs (title, branch, body) for "PL-14" (none), remote branches for "pl-14"/"pl14" (none), `BACKLOG.md` (the row itself, plus the PL-1..PL-14 track table), `git log origin/main --grep PL-14` (none), origin/main web and api for a numbers strip (none). IR-14 (#6511, merged) is the read this row reuses; PL-5 (#6404, merged) went first as the focus list asks. None.

Done when: the strip's three numbers equal what the release API answers on the same copy (check reads both); the markdown tool prints the same three numbers; a planted release with one more program raises the number with no code change; no number is typed in source (a scan of the strip's file finds no digit literal in its text); axe clean at 375 and 1440. Test: `tests/check_pl14_proof_numbers_browser.ts` on a fresh isolated copy (PN1 to PN6). Stop after 3 tries, then "Question for the tech lead".
Mutation: in `citedFeeLines` the official-citation filter was replaced by "has any source" -> `check_pl14_proof_numbers_browser.ts` fails "PN5: cited fee lines of the published combinations only, each once (a, d)" (got a, b, c, d, e) and the PN5 count line (cited_fees 5, want 2); restored, pass.

**Checks on this head (fresh isolated copies built from this branch, started and stopped in the same session, live AI off)**
* `zsh tools/isolated.sh screens_pl14 4616 start --ttl 60 && tsx tests/check_pl14_proof_numbers_browser.ts 4616 xr_studio_screens_pl14`: **18/18, exit 0**. On the configured sample the read and the strip both say 5 programs, 20 form editions, 7 cited fee lines; a planted answer for the read (page.route) shows on the strip; the tool printed the same three numbers (exit 0) and exits 1 on a closed port; a planted release of a sixth program raised the read and the strip to 6 and went back when removed; the source scan finds nothing and finds a planted "12 programs" and a planted literal; axe (WCAG 2.2 A/AA, every impact) shows no violation and no sideways scroll at 1440 and 375; no page error.
* Same copy: `tests/check_ir14_coverage_browser.ts`: **55/55, exit 0** (the Coverage page with the shared query).
* `zsh tools/isolated.sh pl14ir8 4618 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && tsx tests/check_ir8_trust_browser.ts 4618 xr_studio_pl14ir8`: **40/40, exit 0** (BR-8 pass now allows only `/api/public/coverage`; BR-8 fail still catches the planted `/api/platform/trust/live`; the PL-5 overview page is judged on its own requests).
* `run-suites.sh --only "check_forms_qa53.ts check_pf1_module_routes.ts check_pl5_trust_extras.ts check_ir8_trust_claims.ts"`: PASS 53/53, 28/28, 29/29, 10/10, exit 0. `--changed` selects every suite (a shared file changed), so per /next §4 only the touched files' suites ran here; the PR's check runs the rest.
* `static-sweeps.mjs --base origin/main`: every sweep PASS. eslint on the 8 touched files: exit 0. `tsc -p web/tsconfig.json` and `-p api/tsconfig.json --noEmit`: exit 0.
* `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0. `count-any.mjs --against origin/main`: 413 = 413.
* `module-cards.py pr`: rows in `api/src/MODULE.configuration.rows/PL-14.md` and `web/src/MODULE.rows/PL-14.md`. The one FAIL, `MODULE.cases.md: 41 lines, over 40`, is Pre-existing on main (not touched).

Card unchanged: api/src/MODULE.configuration.md, web/src/MODULE.md (their invariants still hold; the new entry points and test are in the PL-14 row files).
Docs read: none (no new library API: React Query `useQuery`, `Intl.PluralRules`, the TypeScript compiler API's `createSourceFile` and node guards as other checks here use them, Playwright `page.route`).
On the demo: nothing here touches the demo copy. After merge, open `http://localhost:4400/trust` signed out with the configured sample loaded: the "By the numbers" strip is under the banner. `tsx studio/tools/proof-numbers.ts 4400` prints the pitch line.
Cost: US$0 (no model call, live AI off, no priced button). Context: about 35% at this push.

**Questions for the tech lead**
1. **IR-8 BR-8 ("Public page is static… calls no route and shows no live number").** PL-14's Done when needs live numbers on /trust that rise when a release is planted, so BR-8 cannot hold word for word. I narrowed it to the least change: /trust makes exactly one request, the open coverage read (no person, no firm or case data, already in QA-53's reviewed list). `check_ir8_trust_browser.ts` B now passes only that path and still fails on any other /api request. Recommendation: accept, and add one line to IR-8's concept BR-8 ("except PL-14's open coverage read") when you next update records. Builders don't edit concepts.
2. **Fee lines are not in a release.** The row says to read fee lines from the published release, but releases hold no fees yet (`release-update.ts`). I count the fee table's officially cited lines of the combinations that have a live release, so the number still follows publishing. Recommendation: accept for now. When fees move into a release (filings.ts "Part 2"), `citedFeeLines` reads the snapshot instead, with no change to the strip.
3. **"Capabilities proven" number.** Left out as the row says (IR-8 pins qa's statuses). No action.

Not the item's last PR for R1.80, so no Completes line.

https://claude.ai/code/session_01Ln6TiT4qnqoPhKKqmwAxbM

🤖 Generated with [Claude Code](https://claude.com/claude-code)
