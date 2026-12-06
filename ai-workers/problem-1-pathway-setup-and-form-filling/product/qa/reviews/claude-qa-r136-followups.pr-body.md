qa: capability R1.36 — Partial, 2 of 3 clauses; c2 held by QA-895 (FO-12s-f1); new QA-894, QA-895

**qa capability R1.36** (Lead 38's ask, local_1109056b). Main `ba0cc0e363`, after #5278 (FO-12s screens). Cloud qa lane, Opus 5.5 medium. Fresh isolated copies only, each check twice. Live AI off, fake mail port (local email adapter), US$0. Records and qa checks only; no app code.

## Explainer
What changed: R1.36's row in `qa/CAPABILITIES.md` now holds today's walk. The row stays **Partial, with 2 of 3 clauses confirmed**. c1 (sends only with consent, at its time) and c3 (switch off cancels queued messages) are confirmed by screens and underneath. c2 (Message many skips and counts) is `not` because of **QA-895**: a Send to a list that changed after the preview goes to people the preview never named. Two new qa checks.
Why: #5278 merged the last screens part. Lead 38 asked for Works or Partial with each failing clause as a QA row.
What could break: nothing in the app. Records (`CAPABILITIES.md`, `clauses.tsv`, `BUGS.md`, the report) and two files under `tests/qa/`.

## Evidence
* `tests/check_pf20_engine.ts` 62/62 twice (FakeClock: DW1 "at its time", DW4 switch off).
* `tests/journeys/j_36.ts` 27/27 twice, on fresh copies qa_j36_1 and qa_j36_2.
* `tests/check_fo12s_automation_browser.ts` 55/55 twice, on fresh copies qa_fo12s_1 and qa_fo12s_2.
* GitHub: walks [47633043281](https://github.com/expat-ready/xpatready/actions/runs/47633043281), job 146029816571, `walk j_36` success on main ba0cc0e36. qa dispatched it through the REST API.
* qa's own walk, `tests/qa/check_qa_r1_36_walk.ts` (new): 24/24 headed in a virtual display, then 24/24 twice headless. It covers:
  * the going-cold mark on a lead (aged) and on a prospect
  * Add to follow-up on a lead and on a prospect, with reload, double click and duplicate
  * roles: the Case Officer adds (BR-3) but has no Message many; the Case Officer and the Case Manager get 403 on recipe off
  * Message many preview names and reasons (a non-Latin name among them); a double-clicked Send makes one send; results show sent 2, skipped 1
  * switch off: "4 queued messages cancelled"; the lead and the prospect read "Cancelled: recipe switched off"
  * 400 and 1024 px, axe clean
* `tests/qa/probe_r1_36_preview_people.ts` (new): red twice, as it should be (QA-895, QA-894).

## Findings
0 Blocker · 0 Critical · 1 Major · 1 Minor. QA-888 is on main (#5288) and QA-889..893 are on open #5272, #5416, #5421, so these use the next free numbers (first QA-891/892, renumbered at the merge of main).
* **QA-895** (Gap · Major), clause 2: preview "Will send to 2", a lead joins the list, Send goes to 3 (202, recipientCount 3). Consent is still checked, and the dialog says the list is read again at Send. Owner: runtime row FO-12s-f1. That row's Done when is this check passing.
* **QA-894** (UX · Minor): a lead idle for 40 days reads "No activity for 7 open days". 7 is the firm's setting, not the real count (`going-cold.ts:36`).

## Not tested
* an Admin (the Sample firm has none)
* the :4400 read-only walk (no shared demo in this cloud copy)
* c8 coverage, 200% zoom, real mail and real Cognito

## Questions
1. **Question for the tech lead:** once FO-12s-f1 merges, may qa move R1.36 to Works when `probe_r1_36_preview_people.ts` (QA-895 line) passes and walks j_36 is green on that main head? **Recommend** yes.
2. **Question for the tech lead:** for QA-894, should the words show the real count or "7 or more open days"? **Recommend** "7 or more open days", one string in `follow-ups.tsx`.

Report: `product/qa/reports/2026-12-06-capability-R1.36.md`. Not labelled, not marked ready (Lead 38's brief).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiT981JUdrZWkoqr5bt
