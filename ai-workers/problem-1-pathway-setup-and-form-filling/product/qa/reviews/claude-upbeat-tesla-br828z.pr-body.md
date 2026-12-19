Title: screens: R1.80 ELIG-OFF-CASE — the eligibility check is switched off on the case (CR-283, P-1095 (3)); the engine stays for the lead's assessment

**What and why.**
Founder's decision P-1095 (3), 18 Dec, word for word: "CR-283 the eligibility check is switched off on the case; the engine stays for the AG-03 qualifier (Unconfirmed: no counsel)." The team's rule (15 Dec set): "No eligibility or score on a case (AG07-D49)." Brief: Lead 21, `night/briefs/2026-12-18-16.md` on `lead/2026-12-18-l21b`. Film 1 needs it.
Start condition met: #7634 and #7679 merged (#7679 at 20:38 IST); main merged in (f968cfb8), then the case page change (d97d5383).

**Plan.**
1. The Done-when test `tests/check_elig_off_case_browser.ts`, failing on main first (done: 10/18, exit 1, below).
2. `cases.tsx` drops the card and the page; `/cases/:id/eligibility` lands on `/cases/:id` (`ToCase`, inside `KnownCase`, so a wrong id still gets Page not found). The web page files `eligibility.tsx` and `eligibility-scores.tsx` are removed (nothing else imported them); engine, data, API routes (`/api/runtime/cases/:id/assessments` …), migrations and stored runs stay. `eligibility-fails.ts` and `eligibility-unconfirmed.ts` stay (pure helpers the API-level tests import). (done, d97d5383)
3. The case timeline (Notes) stops listing case check runs and overrides (`timeline.ts`, entities `assessment`, `assessment_override`; the audit lines stay stored). (done)
4. Tests that walked the case's eligibility page: moved to "it is gone", or removed with the reason (list below). (done)
5. Suites, reviewer, pack on a fresh isolated copy, label.

**Places on a case that show an eligibility answer (brief step 3):**
* The case page card "Case check from confirmed facts (staff only)" with "Open case check", in Documents (`cases.tsx`): removed.
* The page `/cases/:id/eligibility` (`eligibility.tsx`, `eligibility-scores.tsx`: outcomes, score table, "From the lead"): removed; the address lands on the case.
* The case timeline under Notes (`api/src/case-notes/timeline.ts`): the audit lines "ran the case check on case …: Qualifies" and "overrode the case check result …": hidden from the case's timeline; kept in the audit log.
* The case export (`api/src/case-export/firm-sections.ts`, sections "Eligibility assessments", "Assessment overrides", "Assessment reviews"): **they stay** (Lead 21, on this PR: the export is the firm's record of what is stored; P-1095 (3) deletes nothing).
* The client view: the client never saw the card or page (staff only); nothing to change.
* The release-update notice on a case (`release-update.tsx`, the "Eligibility" rule-changes group of a newer release): left as it is (Lead 21: a change of rules in a release, not a result for this person). The new test's case has no release update, so it never shows there.

**Tests that walked the case's eligibility page (brief step 4):**
* `check_cs106c_case_scores.ts`: the browser part (the case's points table and "From the lead" on `/cases/:id/eligibility`) now asserts, for a case from a won lead and a case without one, that the old address lands on the case and shows no points table, no "From the lead" and no score. The API part is unchanged (the scores stay in the API; the lead's own score table is walked by `check_fo15s_assessment_browser.ts` J6).
* `check_qa140_release_number.ts`: the case check tab's release lines → the old address lands on the case with no case check release or run line. The API run's release label checks are unchanged.
* `check_minor_batch_s2.ts` QA-304: the "rests on answers not confirmed" link on the page → the old address lands on the case with no such link.
* `check_stray_case_notfound_browser.ts`: the real case's eligibility page "opens as before" → its old address lands on the case, never Page not found (a wrong id under `/eligibility` still shows Page not found).
* `check_b148_words.ts`: the line that read the page's words from `eligibility.tsx` → the page file is gone and `cases.tsx` imports no case check card or page.
* `tests/journeys/j_106.ts` W5: read "From the lead" from `eligibility.tsx` → reads `from_lead` in `api/src/assessments.ts` (the API keeps the lead's frozen result).
* **Removed:** `check_c69_page_browser.cjs` — it walked only the case check page and card (Open, Run, Run again, Override, Mark reviewed, History, axe), which no longer exist by P-1095 (3); the "gone" side is `check_elig_off_case_browser.ts`; the API side of C6.9 (run, rerun, override, review, words) stays in `acceptance/C6.9.test.ts` and `check_c69_runs.ts`.
* **Removed:** `check_b124_unconfirmed_browser.cjs` — it walked the page's line "Qualifies, on N answers not yet confirmed" with links to the Agent view; the page is gone. The rule stays tested without a screen: `check_b124_rests_on.ts` (engine `restsOn`) and `acceptance/C6.9.test.ts` C6.9-17 to C6.9-19 (`restingOn`). On Lead 21's question: that test never walked the "Unconfirmed: no counsel" words (it has none); the lead's assessment has no "answers not yet confirmed" step to move it to, and its disclaimer in each card is walked by `check_fo15s_assessment_browser.ts` J1.
* `check_b106_gates_browser.cjs` (J-A4, found by review r1 I2): the step "a case opened after the release lists the new gate" opened the case check page and pressed Run case check; it now runs and reads the case check through the kept API (`POST /runtime/cases/:id/assessments`), the same four lines (t0 to t3) on the gate's label and state.
* `check_stray_signin_gate_browser.ts` G2/G8 (review r1 I2): signed in on the card at `/cases/:id/eligibility` and expected that address after; it now signs in at the case address `/cases/:id` (the old address lands there anyway).
* `check_qa1302_firm_frame_browser.ts` FF6 (found by CI `parts (9)` on 05b179d7, failed twice): the invited person opened `/cases/:id/eligibility` and expected that address; it now expects the case's own address for it (the review and other addresses unchanged). 32/32 on a fresh copy.
* `check_k13_names_browser.cjs` still visits `/cases/:id/eligibility` in its names walk; it now lands on the case, so the line stays as it is.
* Other references: `tools/copy-lint.mjs` loses the allow line of the removed `eligibility-scores.tsx` (stale otherwise); `MODULE.rows/CS-106c.md` says the page and its test went; new row `MODULE.rows/ELIG-OFF-CASE.md`. `design/requirements-register/evidence.py` still names `eligibility-scores.tsx` for CS-106c (a design record, left for the Lead).

**Checks and results.**
* `tsx tests/check_elig_off_case_browser.ts` on an isolated copy of origin/main 05a5c7bc (screens_eligoff :4587, `PLATFORM_IDENTITY=local`): **exit 1, 10/18** — the card, its link to `/eligibility`, the words "Case check from confirmed facts … Can't tell yet", and the old address opening the case check page all fail as intended.
* On this branch, each on a fresh isolated copy started and stopped by `run-suites.sh --only` (commit c5cd5598 plus the test fix below): **`check_elig_off_case_browser.ts` 20/20, exit 0**; `check_b106_gates_browser.cjs` 69/69; `check_stray_signin_gate_browser.ts` 99/99; `check_b124_rests_on.ts` 12/12; `check_b148_words.ts` 13/13; `check_bk3_frame.ts` 159/159; `check_bk3_frame_browser.cjs` 431/431; `check_c69_runs.ts` 98/98; `check_case_feed.ts` 42/42; `check_cs106c_case_scores.ts` 46/46; `check_csnt1_timeline.ts` 36/36; `check_csnt1d_panel_browser.cjs` 56/56; `check_k13_names_browser.cjs` 125/125; `check_minor_batch_s2.ts` 21/21; `check_qa140_release_number.ts` 18/18; `check_stray_case_notfound_browser.ts` 97/97.
* `node product/tools/static-sweeps.mjs --base origin/main`: exit 0, 25 PASS (after the fix to `check_stand_ins.ts`, below). `npm run typecheck`: no new type errors (15 known). eslint on the changed files: clean. `node tools/copy-lint.mjs`: PASS. `--changed` selected every browser suite (543, `timeline.ts` reaches the shell), so the touched suites ran here and CI runs the rest.

Mutation: the timeline filter (`a.entity not in ('assessment', 'assessment_override')`) removed -> check_elig_off_case_browser.ts "the case timeline names no case check run or override" fails (exit 1, hit "Case officer ran the case check on case 6e359267 …: Can't tell yet"); restored.

**CI fix on c5cd5598 (`fast`, static sweep `check_stand_ins.ts`, P-165: "SI-1 is a Stand-in row with no chip on screen"):** SI-1's chip was on the case check page and card, both removed. `check_stand_ins.ts` now lists SI-1 in `NOT_ON_SCREEN_YET` with that reason (the engine runs through the API only); `STAND-INS.md` is left to the Lead. Test files only, no app code moved. The Done-when test's history line read the wrong field (`assessments`; the route returns `items`): fixed, test file only.

Done when: a browser test on an isolated copy opens a case that has an eligibility result and finds no eligibility word, link or score on it; the old address lands on the case; the lead's assessment still gives its result; the test fails on origin/main first (`tests/check_elig_off_case_browser.ts`). Stop after 3 tries on any step.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (newest 100), branches on origin, main's code and qa/BUGS.md for ELIG-OFF-CASE, CR-283 and "eligibility … case" at 20:1x IST 18 Dec; none.

Docs read: none (no new library API)

**On the demo:** after merge, open any case at :4400: no "Case check" card in Documents; `/cases/<id>/eligibility` opens the case. The lead's Assessment panel (Front office › a lead) is unchanged.

**Cost:** US$0 (no model call, live AI off).

**Risk:** low. Web removal and one read filter; no migration, no data deleted.

**How to revert:** revert this PR (no migration, no data).

**Explainer**
What changed: a case no longer shows an eligibility check, its outcome or a score; the old address opens the case.
Why: the founder switched the eligibility check off on the case (P-1095 (3), CR-283; AG07-D49).
What could break: a bookmark to the old address (now lands on the case); tests that walked the case check page (moved or turned into "it is gone").

**Review round 1** (fresh Opus reviewer on 34961099, `screens/ELIG-OFF-CASE/review.md`: Changes, 2 Important, 2 Nit), answered in the next commit:
* I1 (the Done-when test's lead set-up: psql's `-Atc` printed "INSERT 0 1" after the id, so the lead was never written): fixed — first line only, and a set-up line fails loudly when the person or lead row is missing.
* I2 (b106 and the sign-in gate test still walked the old page): fixed, as listed above.
* Nit (module records): `runtime/MODULE.md` Purpose and the drawers line no longer name the page; `MODULE.rows/CS-106c.md` no longer names the removed test file; new `api/src/MODULE.cases.rows/ELIG-OFF-CASE.md` for `timeline.ts`. `module-cards.py pr` still fails one line not of this PR: `api/src/MODULE.cases.md` is 41 lines on main (over 40).
* Nit (the timeline check could pass on an empty list): a set-up line now requires the timeline to have lines.
* Reviewer's questions: (1) `design/requirements-register/evidence.py:87` (SA-1B-197, SA-1B-204) still says the case shows the score table — for the Lead's records; (2) C6.9 re-score by qa (below); (3) the client record's timeline still shows a won prospect's lead-assessment lines — recommendation: keep (that is the lead's assessment, which P-1095 (3) keeps, not a case result).

**Review round 2** (diff since 34961099): Block 603aeb3f on one new Important, R2-1 (b106's API run could pass a "not listed" line on a refused or gateless run): fixed in 9d32fdbb (the run must be 201 with gates; b106 73/73 on a fresh copy).

**Fresh reviewer** (REVIEW.md §6.3, whole head 9d32fdbb, `screens/ELIG-OFF-CASE/review-fresh.md`): Approve, 0 Important, 3 Nit, journey 9.5/10. Nits fixed in the next commit (no behaviour change): `runtime/MODULE.md` drops the two rules of the removed page (needs review, Mark reviewed); the `cases.tsx` comment gives the right reason an unknown id still gets Page not found (the move to `/cases/:id`, whose KnownCase answers); `j_106.ts` W5's failure words. Records for the Lead: `register.csv` SA-1B-197, SA-1B-204, `evidence.py:87` and `STAND-INS.md` SI-1 still name the removed page; `eligibility-fails.ts` and `eligibility-unconfirmed.ts` are now imported only by tests (kept as pure helpers the API-level tests read).

**Questions** (each with my recommendation):
1. Answered (Lead 21, yes): the case export's three sections stay.
2. Answered (Lead 21, yes): the release-update notice stays.
3. C6.9 (Case check from confirmed facts) is scored Works. **qa: C6.9 needs a re-score** once this merges (its screen is gone by decision; the engine and API stay).
