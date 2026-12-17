Title: qa: capability retest QA-1363 — re-opened: the conflict panel still shows "our rule on Code SOR/2022-128 … Unconfirmed: no counsel" before the first check

**Run:** /qa capability retest QA-1363 (R1.108, Film 1 scene 3), for the tech lead (Lead 3). Main **236fd5dd13** (origin/main at 22:58 IST), after https://github.com/expat-ready/xpatready/pull/7412 (CONFLICT-PLAIN-WORDS). Records and one replayable check; no app code.

**Verdict: FAIL — QA-1363 re-opened (Major, film path).** Film 1 ready list line 1 stays red on scene 3.
* **Fixed by #7412:** "not connected" is gone from the panel, the dialog and the result. They now read "Other parties on cases are not searched." The dialog says what was searched in plain words: "Searched for Daniel Haddad · daniel.haddad@example.com · +14165550168".
* **Still on screen:** before the first check, the panel's status box reads "Record a conflict-of-interest check for this client first: no retainer is sent and no client is made without one (our rule on Code SOR/2022-128 s. 5, 15; Unconfirmed: no counsel)." This happens for the Owner and for Staff, on both runs.
  * Shots: `run1-owner-1440-b-panel-before.png`, `run2-staff-1024-b-panel-before.png`.
  * Source: `api/src/front-office/compliance/conflict/gate.ts:18` (`REQUIRED`). The panel draws it word for word (`conflict-panel.tsx:30`). #7412 changed only `service.ts` `NOT_SEARCHED`.
  * Proposed fix (screens, front office): plain words in `REQUIRED`, and keep the citation in the code comment.

**How:**
* An isolated copy `qa_r1363` :4474, reset with `tools/demo-golden.sh` (PASS), with recording mode on. Two runs, each on a fresh golden copy:
  * Run 1: Owner at 1440 and 390 px, then Staff.
  * Run 2: Staff (Case officer) at 1024 px first, then the Owner.
* Each walk: Pipeline › Daniel Haddad › read the Conflict check panel › Run a check › read the dialog › save "No conflict" › read the result.
* Results: run 2 passed 11/12, with the one FAIL above. Run 1 passed 7/9: the same FAIL, plus a wrong Staff actor id in the check, since fixed.
* Headless only (this cloud machine has no display). Screenshots are local only (png is git-ignored) and named in the report. The copy was stopped and its database dropped.

**Files:**
* `product/qa/reports/2026-12-16-capability-qa1363.md`, with the page text of each walk in `2026-12-16-capability-qa1363/run1-texts.txt` and `run2-texts.txt`.
* `product/qa/BUGS.md`: the QA-1363 row is marked Re-opened with the retest evidence, plus a summary line. `BUGS-CLOSED.md` is not touched, because nothing closed.
* New check `prototype/studio/tests/qa/check_qa1363_conflict_words.cjs` (fails while open), indexed in `tests/qa/README.md`.

**Question for the Lead:** "Other parties on cases are not searched." passes this retest as a plain fact. If the film should show no limit at all, that is a new row.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJojNpbyYJBzEGqnQSu
