# qa capability R1.36 — re-score after FO-12s-f1 (7 Dec 2026)

Run: cloud qa lane, Lead 43's ask delivered by Founder desk 2, after #5517 (R1.36 FO-12s-f1, QA-895) merged on main at 02:04 IST 7 Dec as 4dc0fde29. Main **2647957175** = origin/main's head at scoring time; it adds only product records to 4dc0fde29 (no file outside `product/`). Fresh isolated copies (:4471-:4473), each check twice, live AI off, fake mail port, US$0. Records only: no app code.

## Verdict
**R1.36 Works** (was Partial, 2 of 3). Clauses 3 of 3:
* c1 "A recipe sends at its time only to people with the purpose's consent": confirmed (j_36 C1 by screens).
* c2 "message-many skips and counts those without": confirmed. The preview counts and names each person with a reason ("Will send to 1, skipped 2: no consent 1, over the frequency limit 1."). A lead who joins after the preview makes Send refuse "The list changed since your preview. Preview again to see who gets it now." and nothing is sent. Preview again names them. Send reaches only the consenting people named (sent 2, skipped 2; underneath one message each, the others none).
* c3 "switching a recipe off stops queued sends": confirmed (j_36 C3: 0 queued, nothing more written).

**P-339:** on GitHub's runners on main 4dc0fde29 (#5517's merge): walks run [47698515691](https://github.com/expat-ready/xpatready/actions/runs/47698515691) job 146237074268, `walk j_36` 31 PASS 0 FAIL; item-proof run [47698515775](https://github.com/expat-ready/xpatready/actions/runs/47698515775) job 146237024667, prove (R1.36), "verdict PASS: 1 of 1 planned run(s) ran and passed". Main's head 2647957175's own runs walked j_43 and skipped prove, because nothing outside the records changed. No dispatch was needed.

## Run here (on 2647957175, each on a fresh isolated copy)
| Check | Run 1 | Run 2 | Log |
|---|---|---|---|
| `tests/journeys/j_36.ts` (C1, C2 with the QA-895 step, C3, roles, axe) | 31/31 | 31/31 | `2026-12-07-capability-R1.36/j36_run{1,2}.txt` |
| `tests/qa/check_qa_r1_36_walk.ts` (qa walk: going-cold mark, Add to follow-up, Message many, double-click Send = one send, switch off) | 24/24 | 24/24 | `walk_run{1,2}.txt` |
| `tests/qa/probe_r1_36_preview_people.ts`: QA-895 line | PASS (409 PREVIEW_AGAIN, Mo gets 0 mail) | PASS | `probe_run{1,2}.txt` |
| same probe: QA-894 line | FAIL (still "No activity for 7 open days" on a lead idle 40 days) | FAIL | same |

## Bugs
* **QA-895 closed** (Gap · Major): it moved to `history/qa-bugs-closed-2026-12-07-r136.md`.
* **QA-894** (UX · Minor) is still open: it fails no clause. Its question to the tech lead from the 6 Dec report is still unanswered: "7 or more open days", or the real count?
* No new bugs.

## Could not test
* A walk in a visible browser (no display in the cloud copy).
* The read-only walk on the shared demo at :4400 (no demo in a cloud copy).
* Coverage and graph: not rerun for one capability.

## Questions for the Lead
None new. QA-894's wording question still stands from 6 Dec.

## Suggestions
* QA-894: "No activity for 7 or more open days". This is one string in `follow-ups.tsx` (*Later*, *Capability*).
