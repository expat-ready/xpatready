**What and why.** R1.34 (one person's data as an export, logged), PF-26 part 3a of the shape the tech lead approved on #3637 (`product/screens/PF-26/shape.md`). Part 2 (#3733, merged) built the request, the job and the download, and it answers 503 until every named module has registered. This part registers the front office's sales sections, module `front-office.sales`. It also fixes break round 6's F3, which the tech lead sent to 3a on #3733.

**What is built**
* `api/src/front-office/person-export/sales.ts`, `salesExporter`. It covers the person's records (the person and every record merged into it), complete and unmasked (AG-2-93 rules 3, 4, 5):
  * leads, closed and lost ones too, with their attribution, close reason and service by label;
  * prospects where the person is the subject or only a company's primary contact, each with its stage (key, label, kind) and lost reason by label, and their stage moves;
  * calls;
  * notes, internal ones too;
  * the companies they are a contact of;
  * the merges that folded an earlier record into this one, with that record's snapshot. A merge that was later undone shows only this person's own side, never the other person's snapshot or id.
  * Left out, each with its reason (for 3b's completeness list): duplicate review pairs (`fo_dup_review`) and a lead's possible match (`possible_match_person_id`), which name another person's record (SA-11-40); arrival receipts (`fo_arrival_receipt`), which hold only a payload hash. As only a company's primary contact, the prospect's lead id stays out (it may be a colleague's lead). No front-office row is soft-deleted today, so nothing is marked "deleted" here.
* Registered beside the person record in `features/front-office-person-export.ts`.
* **F3** (#3733 break round 6): the front-office eraser counted only READY exports as holding the erasure. A build that read the person before the erasure and wrote READY after it left a copy of erased data. Two changes close it:
  * a QUEUED export now holds the answer too: `awaiting_other_eraser` counts `state IN ('QUEUED', 'READY')`, in `front-office/erase/eraser.ts`;
  * an export request reads the person row `FOR SHARE` first (`platform/person-export/service.ts`), so a request made while an erasure holds the row `FOR UPDATE` waits for it, then is either counted by it or built from erased data.

**Review round 1** (on `bcedb896f`): reviewer Changes (I1-I4, N1-N2), breaker Block (F1 Blocker, F2-F3 Major, F4-F6 Minor). Fixed: I1 and F1 (an undone merge leaked the other person), F5 (that person's own old snapshot), I2 and F2 (a request during the erasure), I3 (status, reasons and service by label; stage history), I4 (the registration on a real registry; a lost prospect), F3 and N1 (possible match out), F4 (a colleague's lead id out). **Review round 2** (on `46ffd34b`): reviewer Block (I5) and breaker Block (G1), the same leak: the merged-away person's side of an undone merge returned the whole merge snapshot, whose `survivorAfter`, `changes` and `present` name the survivor. Fixed: only the snapshot's `loser` comes; the test seeds the real `MergeSnapshot` shape. Left as listed Minors: N2 and F6 (a QUEUED export whose build job was lost holds the erasure until its requester asks again; this fails safe, never a false ERASED).

**Checks and results** at the head (each exit 0):
* `check_pf26_sales_export.ts` 9/0:
  * exporterCases on front-office.sales;
  * closed and lost rows, primary-contact prospects, internal notes and the merge snapshot are in the package;
  * a lost prospect reads as lost, with its stage move;
  * an undone merge holds no trace of the other person, and that person gets their own old snapshot;
  * a lead's possible match is not in it, nor another person's rows;
  * the feature registers front-office.sales on a real registry.
* `check_pf21d_fo_eraser.ts` 51/0, with the new F3 line. `check_pf26_person_export.ts` 34/0, with the request waiting on an erasure's lock.
* `typecheck.mjs`: PASS, no new type errors. `utc-day-check.py`: ok. `count-any.mjs`: 415 at the base, 415 now.
* `run-suites.sh --changed` stops in this cloud copy at the web build (`pdfjs-data`), so I ran the touched suites. The PR's own check runs the rest.

**Before and after:** nothing visible (API only; the screen is part 6).

**On the demo:** nothing yet. The export still answers 503 until `front-office.services`, `platform.messages`, `case-side` and `client-money` register (parts 3b and 4).

**Cost:** US$0. No model call; live AI off.

**Questions:** none.

**Done when:** `check_pf26_sales_export.ts`, `check_pf21d_fo_eraser.ts` and `check_pf26_person_export.ts` exit 0 on main.
Mutation: the merged records dropped from the sales exporter (`people = { in: [s.personId] }`) -> check_pf26_sales_export.ts fails (exit 1)
Mutation: the eraser counting READY exports only (`state = 'READY'`) -> check_pf21d_fo_eraser.ts fails (exit 1)
Mutation: every merge row exported whole (`const both = true`) -> check_pf26_sales_export.ts fails (exit 1)
Mutation: the lead's possible match kept (the `OTHER_PERSON_FIELDS` delete removed) -> check_pf26_sales_export.ts fails (exit 1)
Mutation: the request's `FOR SHARE` on the person removed -> check_pf26_person_export.ts fails (exit 1)
Mutation: the merged-away side's whole merge snapshot returned (not only its `loser`) -> check_pf26_sales_export.ts fails (exit 1)

Card unchanged: the front-office card's frozen lines are untouched; this part's items are in `front-office/MODULE.rows/PF-26-3a.md` (P-712). The eraser change is one condition inside an existing entry.

Duplicate check: searched open PRs (API: PF-26, R1.34, "person export"), `main`'s code (`front-office/person-export/`: only `person.ts`) and `BACKLOG.md` PF-26; none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoSNNLnrzuixRSrM9X
