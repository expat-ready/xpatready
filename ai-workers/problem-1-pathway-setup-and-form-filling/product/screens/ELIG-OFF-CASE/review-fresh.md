# Fresh review: ELIG-OFF-CASE (R1.80), PR #7788

Head: 9d32fdbbcda5340469d8a44f6181e737fee49b9e. I reviewed the whole head against origin/main (`git diff origin/main...9d32fdbb`, 24 files).
Reviewer: a fresh Opus context (REVIEW.md §6.3) with no earlier round on this PR. I read `review.md` only after my own pass.
Rule: P-1095 (3), the founder on 18 Dec: "CR-283 the eligibility check is switched off on the case; the engine stays for the AG-03 qualifier (Unconfirmed: no counsel)". The team's rule is AG07-D49, "No eligibility or score on a case". Brief: Lead 21, `night/briefs/2026-12-18-16.md`, Do 1–4 and Done when.
Not a risky PR (REVIEW.md §5): it touches no money, permissions, schema, migration or CI files.
Journey score: **9.5/10, pass**. Details: `journey-test-fresh-reviewer-2026-12-18.md` (this folder).

**0 Important, 3 Nit, 1 Pre-existing**

## Verdict
**Ship (Approve).** A person on a case no longer sees an eligibility answer, link, score or timeline line. The engine, the stored runs, the API, the export and the lead's assessment are kept. Each changed test now asserts that the page is gone, or reads through the kept API. None of them can pass on main's behaviour.

## Findings
1. **Nit. Stale invariants on the module card. Bug class: stale record.**
   * Where: `web/src/runtime/MODULE.md:17-18`.
   * Two invariants still describe only the removed page:
     * the "needs review asks for the representative … unconfirmed answers are named" line (P-230 (1), P-236);
     * "Mark reviewed stamps 'Reviewed by' or 'Seen by'" (P-229 (2)). Its "Seen by" now appears nowhere in `web/src`.
   * The card says to update its invariants in the same PR.
   * Fix: drop both lines, or move them to the api-cases card, where `assessments.ts` still enforces them.
2. **Nit. The comment on the redirect describes the wrong mechanism. Bug class: misleading comment.**
   * Where: `web/src/runtime/cases.tsx:90-92` and the PR body, both of which say "inside KnownCase, so a wrong id still gets Page not found".
   * What happens: `KnownCase` mounts its children while its read is still out (`case-address.tsx:38-41`), so `ToCase` redirects at once.
   * For an unknown id of the right shape, `/cases/<id>/eligibility` becomes `/cases/<id>`, and that route's own `KnownCase` then shows Page not found. A malformed id stays at its address.
   * The result is still right: my walk showed Page not found with the "Page not found" heading both times. Only the stated reason is wrong.
   * Fix: one comment line ("the target route's KnownCase answers an unknown id").
3. **Nit. A stale failure message. Bug class: stale wording.**
   * Where: `tests/journeys/j_106.ts:121`.
   * W5 now passes on `from_lead` in `api/src/assessments.ts`, but its failure text still says "no 'From the lead' on the case's assessment page".
   * Fix: reword it to "the API keeps no from_lead".
4. **Pre-existing. A module card over its size limit. Bug class: card over its limit.**
   * `module-cards.py pr` fails on `api/src/MODULE.cases.md`: "41 lines, over 40".
   * The card has 41 lines on origin/main too, and this PR does not touch it: it adds a row file, `MODULE.cases.rows/ELIG-OFF-CASE.md`.
   * This belongs to a later row.

## What I checked, and what held
* **The places a person could still see an answer.**
  * In `web/src` at head, nothing references `EligibilityCard`, `EligibilityPage`, `./eligibility`, `eligibility-scores`, `CASE_CHECK` or `/assessments` on the case side.
  * The eligibility words left in `web/src` belong to the Studio's rule editors (`eligibility-gates-editor.tsx`, answer keys) and to the front office's lead assessment. Both are outside the case.
  * The person timeline (`person-timeline.ts`) reuses the case timeline, so the filter covers it as well.
  * The firm-wide activity feed (`case-feed.ts`) is not a case screen.
  * The case export and the release-update notice stay, as the Lead answered.
  * The client never had the card.
* **Nothing points at the deleted files.**
  * No code, test or tool imports `eligibility.tsx` or `eligibility-scores.tsx`.
  * The `copy-lint` allow line is removed.
  * The removed tests are named only in records, the quarantine comment and `suite-times.tsv`, so no runner calls them.
  * The leftover mentions are records (`register.csv` SA-1B-197 and SA-1B-204, `evidence.py:87`, `STAND-INS.md` SI-1), which REVIEW.md §2 skips; see Questions.
* **The timeline filter.**
  * Case check lines are written with exactly two audit entities, `assessment` (runs and Mark reviewed) and `assessment_override` (`api/src/assessments.ts:192,259,275`).
  * `audit_event.entity` is NOT NULL (`prisma/schema/audit.prisma:27`), so `not in` never drops a line by NULL.
  * The front office's lead assessment writes `fo_*` tables, not these entities.
  * Both SQL places are filtered alike: the page read at `timeline.ts:112` and the floor read at `:197`.
  * The PR body's mutation shows that the new test catches the filter being removed.
* **Each changed or removed test, and whether it can pass for the wrong reason.**
  * `check_elig_off_case_browser.ts` needs a stored run (`assessments.length > 0`), a timeline that is not empty, and the landed URL with `[data-case-title]`. The PR body shows it failing 10/18 on main. I counted the case-check fields the API returns: `body.assessments` is the right field (`assessments.ts:207`), and the lead's history reads `items`.
  * `cs106c`, `qa140`, `minor_batch_s2` QA-304, `stray_case_notfound` and `stray_signin_gate` G2 each require a landing on `/cases/:id`. On main they stay on `/eligibility`, so none passes on main's behaviour.
  * `b106` J-A4 now fails when a run is refused or has no gates (`gates.length > 0`).
  * `b148` checks that the file is gone and that no import remains.
  * The two removals (`check_c69_page_browser.cjs`, `check_b124_unconfirmed_browser.cjs`) give their reasons, and their API and engine cover stays (`C6.9.test.ts`, `check_c69_runs.ts`, `check_b124_rests_on.ts`).
  * SI-1 moves to `NOT_ON_SCREEN_YET` with a reason, and `check_stand_ins.ts` gives 9 PASS.
* **Suites on my own fresh copies.** `run-suites.sh --only` started and stopped its own copies: `check_elig_off_case_browser.ts` 20/20, `check_cs106c_case_scores.ts` 46/46, `check_stray_case_notfound_browser.ts` 97/97. `check_b148_words.ts` gave 13/13 and `check_stand_ins.ts` 9/0. Live AI was off and the cost was US$0.
* **D1–D20.** These are a removal's scores, so most are N/A:
  * D1 concept fit: met (brief Do 1–4, all four).
  * D2 to D4, words and look: nothing new is drawn; the Documents section keeps its other panels.
  * D5 code: met.
  * D9 accessibility: axe found 0 at 1440, 1024 and 400 px.
  * D10 speed: the case title appeared in about 1 s.
  * D17 and D20: simulated only.
* **BIC (EXPERIENCE §6).**
  * BIC-08 (case structure at a glance): met at 1440 and 1024 px (`case-1440.png`, `case-1024.png` in my scratch).
  * BIC-11 and BIC-19 (one heading and one primary action per panel): met. The card's "Open case check" link is gone, and no panel lost its heading.
  * BIC-18 (states drawn and teaching): met. The old address shows the case, never an empty or error page.
  * BIC-20 (accessible and keyboard-complete): met. 120 Tab presses found 57 stops and none on a case check. There was no sideways scroll at 1024 or 400 px.
  * BIC-01 to 07, 09, 10 and 12 to 17: N/A, because this row changes no question, document, review or filing step.
* **Graph (P-86).** No new page or API route. The route `/cases/:id/eligibility` remains as a redirect, and `tests/sweep/route-access.ts:66` still covers it.

## Questions (left-out work, REVIEW.md §1)
1. Records for the Lead:
   * `design/requirements-register/register.csv` SA-1B-197 and SA-1B-204 ("the case shows the score table"), and `evidence.py:87`, still name `eligibility-scores.tsx`;
   * `STAND-INS.md` SI-1 still names the case check page.
2. qa needs to re-score C6.9 (its screen is gone by decision). The PR already asks for it.
3. `web/src/runtime/eligibility-fails.ts` and `eligibility-unconfirmed.ts` are web files that only tests import now. A later row could move them beside the engine. That is not a finding here; the brief keeps them.

## What I could not check
* The Notes panel in a browser. On a copy with `PLATFORM_IDENTITY=local` it asks for a staff sign-in with an authenticator. The test's API read of `/timeline` covers it.
* The lead's Assessment panel in a browser, for the same reason. The API run, and its history with an outcome, did pass.
* A real screen reader.
* An intended user's own walk (D17 and D20 stay with the founder).

Fresh reviewer: Approve 9d32fdbbcda5340469d8a44f6181e737fee49b9e
