# qa hand-over, 1 Dec ~17:28 IST (cloud qa session, Opus 5.5 medium; stopped at ~56% context, P-565)

The tech lead (Lead 12) gave the R1.48 and R1.29 re-walk to the R1.87 qa lane. This lane stops after this note.

## In flight
1. **#4531**, branch `claude/qa-a544-r129`, head `8b66a0448`: QA-812, plus A543 cited on R1.29. Opened by the qa PR opener.
   - QA-812 (Gap, Minor) against R1.37: under the founder's A544, a booking by a person with an open lead and no prospect should attach to that lead. On main it makes a new person and lead instead. The check `tests/qa/check_qa_a544_booking_attach.ts` gives 5/7 (qa twice on 0a846a57c, the reviewer once on eeafd4b96).
   - Fresh reviewer: Approve on `8b66a0448`, after two rounds (Minors fixed).
   - **Owed by the Lead:** post `Reviewer: Approve 8b66a0448e4da18d4581c05fc033bbf34769908d`, then label `review: approved`. Comment posts are refused from qa cloud sessions.
   - **Open question:** QA-812 is Minor by qa's judgement. Should it be Major, which makes R1.37 Partial?
2. **Block 1, the j_61 W8 token fix**, branch `claude/wonderful-cray-jxui4l`, head `fd89722a9`. No PR yet.
   - The branch predates #4510, so the qa PR opener never ran on it. The tech lead opens it by hand; the body is `qa/pr-body/wonderful-cray-jxui4l.md` on that branch.
   - Reviewer line: `Reviewer: Approve fd89722a9c59c8227afbd38b8fc05d6a2e1dee72`. The j_61.ts change is byte-identical to the one approved on f21b60854; the head adds only the body file.
   - Its j_61 walk stays red on W4-W7 until FO-6j merges (R1.61 Partial, parts missing FO-6j, FO-7c's payment record, the pay page).

## For the lane taking the R1.48 and R1.29 re-walk (after #4529, the QA-808 fix)
- **The check's "B1 data" step needs one edit first.** On main, `tests/qa/check_qa_r148_bounce_seen.ts` lines 84-85 require the stopped message to sit on a person who has a lead. #4529 is right to leave the row on the merged-away person: `merge/columns.ts` says msg_outbox.subject_id STAYS, and "a reader follows merged_into_id to the survivor". Replace the two lines with:

  ```ts
  const survivor = second.subject ? sql(`select coalesce(merged_into_id::text, id::text) from fo_person where id = '${second.subject}'`) : "";
  const subjectHasLead = !!survivor && leads.some(([, pid]) => pid === survivor);
  ok("B1 data: the stopped message is filed under a person who has a lead, or one merged into them (the record staff open)", subjectHasLead, { second, survivor, people, leads });
  ```

- **What Works needs:**
  - R1.48 clause 1 confirmed: B1 by screens passes. #4529's notes say it now passes.
  - R1.29 clause 2 confirmed: the founder's A543, "a merge keeps the whole communication history incl. delivery and bounce state".
  - j_48 and j_29 green on main's merge commit on GitHub's runners. A cloud qa lane cannot dispatch walks.yml; the Lead dispatches it.
  - Open Minors do not hold Works: QA-809 ("We have sent the details") and QA-811 (no alert on Failed) on R1.48, and QA-810 and QA-812.
- **Running checks in a cloud copy:**
  - Run `product/tools/cloud-setup.sh` once; it installs Postgres 18 and builds the web app.
  - If Postgres stops: `pg_ctl -D <repo>/.tools/solution-1-prototype/pg18-data -l <that dir>/server.log -w start`. The log must live inside the data dir, which the postgres user owns.

## Open questions (answered ones are in the records)
- QA-812's severity (above).

## Numbering
QA numbers in use: main has QA-800 to 804 and 808 to 811; #4483 holds QA-802 to 805 (main has QA-802 twice); #4530 holds QA-801 and 802; #4531 holds QA-812. The next free number is QA-813.
