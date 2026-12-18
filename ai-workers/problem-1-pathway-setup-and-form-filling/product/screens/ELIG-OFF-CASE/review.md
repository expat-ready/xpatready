# Review: ELIG-OFF-CASE (R1.80), PR #7788, round 1

Head: 34961099212823a777270e13d95886717a8a851c, the whole head against origin/main (merge base 62d5e9288f).
Reviewer: fresh Opus context. It did not build this.
Rule: P-1095 (3), the founder on 18 Dec: "CR-283 the eligibility check is switched off on the case; the engine stays for the AG-03 qualifier (Unconfirmed: no counsel)". The team's rule is AG07-D49, "No eligibility or score on a case". Brief: Lead 21, `night/briefs/2026-12-18-16.md`.
Not a risky PR: no money, permissions, schema, migration or CI files.
Journey score: **9/10, pass**. Details: `journey-test-reviewer-2026-12-18.md` (this folder).

**2 Important, 2 Nit, 1 Pre-existing**

## Verdict
**Ship after fixes.** The product change is right and complete for what a person sees on a case. The proof is not yet right: the Done-when test fails at this head, and two suites that still walk the old page now fail.

## Findings
1. **Important. The Done-when test fails at head. Bug class: a test that proves nothing (it sets up nothing).**
   * Where: `tests/check_elig_off_case_browser.ts:99`. The line `const pid = sql("insert into fo_person … returning id")` gets back `<uuid>\nINSERT 0 1`, because psql `-Atc` prints the command tag.
   * What follows: the `fo_lead` insert at :100 fails silently (`sql` returns null), and the requests at :112 to :118 go to a malformed person id. They get 404 "No such person in your firm."
   * Result on my copy (:4592): **15/18**, exit 1. Rerun: 13/16.
   * The product is fine. With a clean id the lead's `assessable` returned 1 release and `run` returned 201 with its result. The Done-when line "the lead's assessment still gives its result" is the one not proved.
   * Fix: take the first line, or use `with x as (insert … returning id) select id from x`. Fail the setup loudly when the lead insert returns null. Put the passing run of the head in the PR body, which today shows only the run on main.
2. **Important. Two tests that walk the case check address were not moved (brief step 4). Bug class: stale test after a removal.** Both are `tests/check_*`, so `run-suites.sh` runs them in the merge queue and nightly.
   * `tests/check_b106_gates_browser.cjs:238-239` (J-A4) opens `/cases/:id/eligibility` and clicks "Run case check". On a fresh copy it times out: 50/51, exit 1.
   * `tests/check_stray_signin_gate_browser.ts:189` (G2) and `:233` (G8) sign in at `/cases/:id/eligibility` and expect the path to stay there. It now becomes `/cases/:id`, so the test gives 97/99.
   * Fix for b106: move J-A4's "a case opened after the release lists the gate" to the API (`POST /runtime/cases/:id/assessments`, its `results[].gates`), or to the lead's assessment. Name the move in the PR body.
   * Fix for the sign-in test: sign in at `/cases/:id` (or `/review`), or assert that it lands on `/cases/:id`.
   * List both in the PR body under "Tests that walked the case's eligibility page".
3. **Nit. Stale module records.**
   * `web/src/runtime/MODULE.md:8` still lists `eligibility.tsx` among the filing steps.
   * `MODULE.md:20` still reads "Drawers, never modals, on the eligibility page."
   * `MODULE.rows/CS-106c.md:1` names `tests/check_c69_page_browser.cjs` in a code path, which no longer exists. `product/tools/module-cards.py pr` reports: "names tests/check_c69_page_browser.cjs, which exists neither …".
   * The same tool reports that the `api-cases` card (`api/src/MODULE.cases.md`) was not changed for `case-notes/timeline.ts`, and the PR body has no `Card unchanged:` line.
   * Fix: drop the code path, update the two card lines, and add the `Card unchanged:` reason.
4. **Nit. The timeline check could pass on an empty list.** `tests/check_elig_off_case_browser.ts:108` asserts that no line names the case check, but not that the timeline has any lines. Add `lines.length > 0`. On my copy it had 3 lines (opened, answered, client added), so the check holds today.
5. **Pre-existing. A console 403 on every case page.** Every case page on an isolated copy logs a console 403 for `/api/demo/status`, so a `JOURNEY_STRICT=1` walk of any case fails. It is not from this diff. It should go to a later row.

## What was checked and held
* **Places a person sees an answer** (case page panels, Overview, sub-navigation, Documents, case list, the client at the old address, the timeline):
  * No hit for `eligib|case check|qualif|can't tell yet|score|pass mark` at 1440, 1024 or 400 px. No `/eligibility` link. 60 Tab stops with no hit.
  * `web/src` has no remaining `EligibilityCard`, `EligibilityPage`, `CASE_CHECK`, `from_lead` or `/assessments` read on the case side.
  * The export and the release-update notice stay, as the Lead answered.
* **References to the deleted files:** none in web, tests, tools or `tests/sweep/route-access.ts`. The route still exists, so the sweep row is valid. `eslint-suppressions.json` keeps entries for the two removed tests, which is harmless (`--pass-on-unpruned-suppressions`). `design/requirements-register/evidence.py:87` is a record; see Questions.
* **Redirect** (`cases.tsx:76-79`, `:92`):
  * `ToCase` sits inside `KnownCase`.
  * An unknown uuid shows Page not found; its address moves to `/cases/<uuid>` first.
  * A malformed id shows Page not found.
  * The query and hash are kept, a trailing slash works, and `replace` means Back does not return to the dead address.
  * `check_stray_case_notfound_browser.ts`: 97/97.
* **Timeline filter** (`timeline.ts:112`, `:197`):
  * `audit_event.entity` is NOT NULL, so `not in` drops no other line.
  * Only `assessments.ts` writes `assessment` and `assessment_override`. The lead's lines use `fo_assessment*`.
  * Both queries, the page and the cursor, are filtered. `person-timeline.ts` reuses `pageAfter`, so the client record gets the same filter.
  * The audit rows stay stored.
* **Engine, API and data kept:** no migration. The stored run is read back through `GET /runtime/cases/:id/assessments`.
* **Changed tests on my copy:**
  * `check_qa140_release_number.ts`: 16/16.
  * `check_bk3_frame_browser.cjs`: 431/431.
  * `graph.mjs --check`: exit 0.

## D1–D20 (1–5)
* **D1** 4: matches P-1095 (3) and AG07-D49; the proof gaps are findings 1 and 2.
* **D2** 5: nothing written or deleted.
* **D3** 5.
* **D4** 5: the engine is untouched.
* **D5** 5: redirect with `replace`, no loop.
* **D6** 4: the module records are stale (finding 3).
* **D7** N/A.
* **D8** 5: the case title shows after the redirect.
* **D9** 5.
* **D10** 5.
* **D11** 5.
* **D12** 5.
* **D13** 5: axe 0 at three widths.
* **D14** 5.
* **D15** 5: 0.9–1.5 s.
* **D16** 2: the Done-when test fails and two suites are red (findings 1 and 2).
* **D17** simulated only.
* **D18** 5: the run stays in audit and export.
* **D19** 4.
* **D20** simulated only.

## BIC (EXPERIENCE §6)
* **Met:** BIC-08 (the case structure is unchanged), BIC-11, BIC-13 (not-found states), BIC-18, BIC-19, BIC-20 (keyboard, axe 0).
* **N/A:** BIC-01 to 07, 09, 10, 12, 14 to 17. This is a removal; it adds no question, document value, task or signing step. Evidence: walk steps J1 to J5.

## Questions for the tech lead (left-out work, P-582)
1. `design/requirements-register/evidence.py:87` and `register.csv` rows SA-1B-197 and SA-1B-204 still claim that "the case shows the score table" (CS-106c). Who adds the register row?
2. C6.9 needs qa's re-score once this merges. The PR body asks for it.
3. The client record's timeline (`/clients/:id`) still shows a won prospect's lead-assessment lines. This is the lead's result, not the case's, so I left it alone. Please confirm that this is intended.

## Could not check
* The PR's CI checks: `gh` was refused.
* A real screen reader, and an intended user's walk (D17 and D20).
* Film 1.
* The claim that the new test fails on origin/main (10/18): not rerun. The browser checks do target the card and page that main has.

Reviewer: Changes 34961099212823a777270e13d95886717a8a851c
Verdict: Changes 34961099212823a777270e13d95886717a8a851c
