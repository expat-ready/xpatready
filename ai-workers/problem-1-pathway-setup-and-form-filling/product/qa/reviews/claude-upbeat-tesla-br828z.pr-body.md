Title: screens: R1.80 ELIG-OFF-CASE — the eligibility check is switched off on the case (CR-283, P-1095 (3)); the engine stays for the lead's assessment

**What and why.**
Founder's decision P-1095 (3), 18 Dec, word for word: "CR-283 the eligibility check is switched off on the case; the engine stays for the AG-03 qualifier (Unconfirmed: no counsel)." The team's rule (15 Dec set): "No eligibility or score on a case (AG07-D49)." Brief: Lead 21, `night/briefs/2026-12-18-16.md` on `lead/2026-12-18-l21b`. Film 1 needs it.
Start condition: #7634 merged; #7679 (also edits the case page) in the merge queue. Until #7679 merges this branch holds the test only; the case page is not edited.

**Plan.**
1. The Done-when test `tests/check_elig_off_case_browser.ts`, failing on main first (done: 10/18, exit 1, below).
2. After #7679 merges, from the new main: `cases.tsx` drops the card and the page; `/cases/:id/eligibility` redirects to `/cases/:id`. The web page files (`eligibility.tsx`, `eligibility-scores.tsx`) go out with it; engine, data, API routes, migrations and stored runs stay.
3. The other places on a case that show an eligibility answer (list below): the case timeline stops listing case check runs and overrides (the audit lines stay stored).
4. Tests that walk the case's eligibility page: each moved to the lead's assessment or turned into "it is gone", listed with why.
5. Reviewer, pack on a fresh isolated copy, label.

**Places on a case that show an eligibility answer (brief step 3):**
* The case page card "Case check from confirmed facts (staff only)" with "Open case check", in Documents (`cases.tsx`): removed.
* The page `/cases/:id/eligibility` (`eligibility.tsx`, `eligibility-scores.tsx`: outcomes, score table, "From the lead"): removed; the address lands on the case.
* The case timeline under Notes (`api/src/case-notes/timeline.ts`): the audit lines "ran the case check on case …: Qualifies" and "overrode the case check result …": hidden from the case's timeline; kept in the audit log.
* The case export (`api/src/case-export/firm-sections.ts`, sections "Eligibility assessments", "Assessment overrides", "Assessment reviews"): **not changed** (the brief: ask before changing an export). See Question 1.
* The client view: the client never saw the card or page (staff only); nothing to change.
* The release-update notice on a case (`release-update.tsx`, the "Eligibility" rule-changes group of a newer release): a configuration change summary, not a result; see Question 2.

**Checks and results.**
* `tsx tests/check_elig_off_case_browser.ts` on an isolated copy of origin/main 05a5c7bc (screens_eligoff :4587, `PLATFORM_IDENTITY=local`): **exit 1, 10/18** — the card, its link to `/eligibility`, the words "Case check from confirmed facts … Can't tell yet", and the old address opening the case check page all fail as intended.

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

**Questions** (each with my recommendation):
1. The firm's case export still holds the "Eligibility assessments" sections. Recommendation: keep them for now (an export is a record of what is stored, and the brief says ask first); the tech lead or founder decides whether a case export drops them.
2. The release-update notice on a case lists "Eligibility" rule changes of a newer release. Recommendation: leave it (it describes the release's configuration, not a result about this person), unless the tech lead reads AG07-D49 as covering it.
3. C6.9 (Case check from confirmed facts) is scored Works. **qa: C6.9 needs a re-score** once this merges (its screen is gone by decision; the engine and API stay).
