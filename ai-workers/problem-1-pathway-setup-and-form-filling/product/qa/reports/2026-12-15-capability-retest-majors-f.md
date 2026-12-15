# qa capability RETEST-MAJORS-F — 7 Majors (+ QA-1250) retested on main, 15 Dec

**Run:** qa lane (cloud), records and replayable checks only, asked by the tech lead. Main **72ddc35cc0** (after #6661, #7107, #7086, #6799, #6883, #7001, all merged). Each step ran twice on its own fresh isolated copy (:4471-4475; never :4400), AI_LIVE=off, no model call, US$0. A headed browser is not possible in this cloud container: walks are headless, one step at a time, read by screenshots and page text.

**Verdict: 5 closed, 2 kept open.** QA-1069, QA-1250, QA-1082, QA-1110, QA-1140 closed. QA-1080 narrowed to its part (b) and kept. QA-1127 still fails (no fix has merged). No new bug. Totals open after this run, of these rows: 0 Blocker · 0 Critical · 2 Major · 0 Minor.

| Row | Fix | Check (twice) | Result |
|---|---|---|---|
| QA-1069 GJ3 import open cases | #6661, #7107 | `studio/tests/qa/qa_1069_case_import.ts` | **PASS** 6/6 at 1440 (×2), 1024, 400 px → closed |
| QA-1250 imported person not a client | #7107 | same, step S2 | **PASS** 4 of 4 → closed |
| QA-1080 scene 9 guardrail seed | #7086 (part a) | `tests/check_pl2_golden.ts`; new `tests/qa/check_qa_demo_seed_1080_1082.ts` | (a) **PASS** ×2; (b) **FAIL** ×2 → kept, narrowed |
| QA-1082 scene 5 won prospect | #6799 | `tests/check_pl2_golden.ts`; `check_qa_demo_seed_1080_1082.ts` | **PASS** ×2 → closed |
| QA-1110 off-scale type | #6883 | `tests/check_pl10_tokens.ts`; `tests/qa/ui-proven-1213/audit.cjs` on 5 screens | **PASS** ×2 → closed |
| QA-1127 106-part questionnaire, 10 boxes | none merged | new `tests/qa/check_qa1127_client_parts.cjs` | **FAIL** ×2 → kept |
| QA-1140 adult asked "If under 18" | #7001 | `tests/check_forms_qa1140_minor_questions.ts`; row's `tests/qa/check_qa_client_link_explore_1213.ts` step QA-1140 | **PASS** ×2 each → closed |

## QA-1069 and QA-1250 (GJ3: a firm moving in imports its clients, then their open cases)
As the Sample firm's Owner, Settings › Import, by screens; database read underneath.
* S1 People: file `Given names,Family name,Email,Client` with one row, Client = yes → Columns → the Owner's attestation → Preview → Import 1 person → done; `fo_person` written.
* S2 (GJ3): New import › open cases, that person's email, `OLD-<run>-1`, program "PR" mapped and confirmed → Preview "1 To create · Starts at: Submitted" → Import → done. (14 Dec: "Errors 1 · no client of your firm has this email".)
* S3 control and S4 (find by old number, open the case page) pass; no page error.
* **The check needed two updates for the merged screens** (tries 1 and 2 were these, not product failures): the People file now carries a `Client` column (AG18-PEOPLE (2): a client is marked on the row), and the Owner's attestation box now shows on the Columns step, so it is ticked before Preview (otherwise Run reads "An Owner must confirm first; then Preview again."). Both in `qa_1069_case_import.ts`.
* Note (no row): a person imported **without** Client = yes is still a contact the case import cannot find; the People import's field help says what "yes" does ("They get a client number from your firm's counter"). QA-1250's "or is told how to make them clients" is met by that column.

## QA-1082 (scene 5) and QA-1080 (scene 9) on a golden copy
`demo-golden.sh` PASS on each fresh copy (4 copies).
* `tests/check_pl2_golden.ts`: 41 passed, 0 failed, twice. Its QA1082 steps (Retainer sent ≥ 1; exactly one Won – client by E_SIGNED, its retainer Signed; the request SIGNED on the stand-in rail, client then representative; the won prospect became a client) and its QA-1080 (a) steps (one replayed value waiting; the thin case none; the spend ledger unchanged by both resets) all pass.
* By screens (`check_qa_demo_seed_1080_1082.ts`, twice): as the Owner, the pipeline shows Tomas Novak won; his prospect page reads "Won – client · P-00007 … Won by A signed retainer … This prospect is a client", with Signed. As the Case officer, the case page › Agent view › Details of visit to Canada › **Fill this from documents** shows Proof of financial support read by AI, CAD 14,200, replayed, "Differs from the current answer" and Confirm & use. No page error.
* **QA-1080 (b) FAIL, twice:** `POST /runtime/cases/<family>/review-runs/plan` for each of the 4 family members' IMM 5257 answers `replay_available: false`, "No saved review of this form edition with these values yet." Review cannot show "Replayed" / "replayed: US$0". This is the part #7086 marked blocked (its Question 1). Scene 9 is already re-worded onto "Prepared by · Reviewed by" (12 Dec), so the demo does not need (b).

## QA-1110 (type scale)
* `check_pl10_tokens.ts` 70/0 twice; no `text-[11px]`, `text-[13px]` or `text-[20px]` left in `web/src` (14 Dec: 53 files).
* Computed sizes in `main`, at 1440 px, twice, configured checkpoint: Terms 12/14/24 · Profile 12/14/24 · Programs 12/14/16/24 · case page 12/14/16/18/24 · Trust 12/14/18/24. Headings are 24 px (14 Dec: 20 px on Terms and Profile). Not walked: `/sign/<token>` (needs a sent retainer); the static scan covers its code.

## QA-1127 (shorter family questionnaire) — still failing
`check_qa1127_client_parts.cjs`, as Client A at 375 × 812, configured checkpoint, 6 parts walked by Save and continue (a blank shows "Check these answers … leave them for now and continue", BIC-04; the client presses on): "Part 1 of **105**". Boxes: part 1 Personal details (1 of 8) **9** (5 questions; two dates of 3 boxes), part 3 **7**, part 4 5, part 5 4, part 17 Employment **9**, part 19 1. Screenshot of part 1 read (scratch, not committed). No PR has changed the grouping since 13 Dec. **Fix (one line):** in `engine/runtime/questionnaires.ts` split a client part when it passes 5 boxes counted per box (a date = 3), as PL-17's row says; then fewer, fuller sections read shorter. The check's 40-part ceiling is my reading of "reads shorter" (UX-12): the Lead may set the number.

## QA-1140
`check_forms_qa1140_minor_questions.ts` 4/4 twice (40-year-old and 19-year-old not asked; 10-year-old still asked; the application date still asked). The row's own check: step QA-1140 PASS twice. Its other steps (QA-1142, QA-1143, QA-1144) still FAIL: their own open rows, not retested here. Set-up note: `setup_vv_m3.ts` read 44/46 (S2w, S7a "Cannot PUT /api/library/fees"), the same known gaps the R1.67 walk tolerates; QA-1140's steps do not depend on them.

## Underneath / not tested
* Suites: not rerun as a whole (a row retest); the touched checks ran on fresh copies. Coverage (c8) and graph: not run.
* Not walked: keyboard-only, 200 % zoom and axe on these steps; the shared demo :4400 (the import walk creates; a golden reset is not allowed there).

## Questions for the Lead
1. QA-1080 (b): record one live review of the family story's final values (cost first, the founder's go-ahead) so Review replays it, or cut (b) from the row since scene 9 films "Prepared by · Reviewed by"? With (b) cut, QA-1080 closes on this run's evidence.
2. QA-1127: is 40 parts the right ceiling for "reads shorter", and which lane takes the box-count split (PL-17 follow-up; runtime + screens)?

## Suggestions
* *Needed for the proof · Capability:* a PL-17 follow-up row for QA-1127 (5 boxes per part, counted per box), with `check_qa1127_client_parts.cjs` as its done-when.
* *Later · Scaffolding:* `check_qa_client_link_explore_1213.ts` should start only when its set-up passes (today a failed set-up gives a bare "EXIT 1").
