# PR #5690 lines for the Lead to post (a lane's `gh api` may post only plain comments; gate lines, ready and labels are the Lead's, P-911)

## Line 1 (post as is): round 1
Reviewer: Changes 96ee562955346f49e73000e59be5880e954fa652

## Line 2 (post as is): round 2, the worse of the reviewer's and the breaker's verdicts
Reviewer: Approve c1996fc4af285c177a737dd11ead5b766a0e1c44

Round 2 on c1996fc4af. The reviewer approves: 0 Important, 3 Nits, every round 1 finding fixed. The breaker reports no open Major: M1 confirmed fixed by running, m2, m3, m4 and m7 fixed, 5 new Minors. Both ran the suites themselves: check_pf19mc_graph 62/62, check_pf19mc_connect 85/85, check_pf19mi_inbound 94/94. The only commit after c1996fc4af adds this file (records only, no code).

## Line 3 (post as is): round 3, diff-only c1996fc4af..0d56bc070f, asked for by Lead 51 and again by Lead 53 (via Founder desk 4)
Reviewer: Approve 0d56bc070fb7a1cc17e4550687c794ab7106ecf3

A fresh reviewer (Opus, its own context) found that the range is one commit changing one records file (this file): no app code, test, migration, CI, policy or agent-settings file. The shas and migration facts it states were checked. It holds no names, secrets or model identifiers. The commit that stages this line also changes only this file.

## Then (the Lead): mark #5690 ready, then add the label `review: approved`
The tech lead reads the migration first: `20261207141800_platform-messages__l52m_graph_cursor` (re-dated from 20261207070000, see Line 4) drops and re-adds a CHECK, so it is not additive. It ships a rollback.sql.

## Line 4 (post as is): round 4, after CI fast refused the migration slot on 2ebf4cf0aa
Reviewer: Approve 0855da485408ae7fd9371dca451254560ce475b5

CI `fast` failed on migration slots at 2ebf4cf0aa: main gained 20261207100000 (CS-W4 part 2). a79ce3a643 merges origin/main (no conflict). 0855da4854 renames the folder to 20261207141800_platform-messages__l52m_graph_cursor. The SQL is unchanged apart from the migration name in rollback.sql; the Graph suite's path and the PR body follow. A fresh reviewer (Opus, its own context) checked the diff 2ebf4cf0aa..0855da4854: the merge brings only main's changes, none of main's new migrations touch msg_mailbox, and the slot check passes. Suites at 0855da4854: check_pf19mc_graph 62/62 (applies, rolls back, re-applies), check_pf19mc_connect 85/85, check_pf19mi_inbound 94/94, check_pf19m_mailbox_schema 52/52. The commit that stages this line changes only this file. The P-600 migration read needs the new folder name; the SQL is the same.

## Line 5 (post as is): round 5, after CI types and fast failed on 2ebf4cf0aa and 2f35efaaaf; this supersedes Line 4
Reviewer: Approve c8e237c0e10eb70eccb1b33a0930eb6cca434116

Two CI failures arrived after the merge from main, and each was fixed and reviewed by its own fresh reviewer (Opus, its own context), diff-only:
* `types`: 3 type errors in tests/check_pf19mc_graph.ts. 127623b142 calls revoke through MailboxPort and reads the stand-in in `finally` through a typed local. Test only; no check weakened. Reviewer: Approve 127623b1424de3ef67de6806ed47e24eb2874113 (records the round; the line to post is the one above).
* `fast`: main's new sweep check_pf19r_every_sender read graph.ts's `json.mail` (Graph's /me field) as a mail-port holder. c8e237c0e1 destructures the field, with the same behaviour; graph.ts holds no MailPort or MessagePort, and its one send is Graph's sendMail through MailboxPort.
Runs at c8e237c0e1: typecheck "no new type errors (15 known)", static sweeps 19 pass, check_pf19r_every_sender 23/23, check_pf19mc_graph 62/62. The commit that stages this line changes only this file.

## Line 6 (post as is): Lead 54's ruling, one Approve on the final code head, diff-only from the Lead's posted 2ebf4cf0aa; this supersedes Lines 4 and 5
Reviewer: Approve c8e237c0e10eb70eccb1b33a0930eb6cca434116

A fresh reviewer (Opus, its own context) checked 2ebf4cf0aa..c8e237c0e1 and had no findings:
* The merge a79ce3a643 equals `git merge-tree` of its parents: no conflicts and no hand edits. None of the PR's 16 files are among main's changes, and main's new migrations do not mention msg_mailbox.
* The PR's own changes are exactly these: the migration rename (migration.sql unchanged; rollback.sql changes only the migration name), the test's 3 type fixes (no check weakened), graph.ts destructuring Graph's /me fields (same behaviour), and records files.
* Its own runs: migration-slots PASS, check_pf19mc_graph 62/62, check_pf19r_every_sender 23/23, typecheck "no new type errors".
Code head: c8e237c0e1. Every later commit (809041dfe8 and the one that stages this line) changes only this file under product/qa/reviews/. The lane stops pushing here.

## Follow-ups not done here: a third round needs the Lead's line. Recommendation: one runtime row, "mailbox sync restart, done right"
* r2 Nit 1: no test drives placeOf's encoded-length cap through a stand-in link. Today's test calls graphCursor directly.
* r2 Nit 3 = breaker N1: a mailbox whose first probe answers 404 shows sync_restarted on every run. Reset only when a cursor was stored, and show provider_error otherwise, as a check does.
* r2 Nit 2 = breaker N3: sync_restarted and message_unreadable share one code column, so one can overwrite the other. Write an audit line `mailbox.sync_restarted` as well.
* Breaker N2: the reset's filter does not name the cursor that failed. An overlapping manual run could wipe a good cursor. Add `syncCursor: <cursor used>` to the filter.
* Breaker N4: a token holding a literal `+` or invalid UTF-8 changes when read with URLSearchParams. Real tokens are base64url, so this is Minor. Read the raw query instead.
* Breaker N5: the database still takes `digits:digits` cursors, which the code now refuses. Nothing writes them, and the reset heals one. Narrow the check in the next migration on msg_mailbox.
* Breaker m5 and m6 (429/Retry-After, reply size): shared with Gmail. m8 (resource-id scope spelling): waits for a real tenant (P-621).
* Reviewer r2 question 1: the restart skips mail in the gap. Gmail's documented answer to a 404 is a full sync, and Graph could filter from last_checked_at. Recommendation: catch up rather than skip, in the same row.

## Questions for the tech lead (also in the PR body)
1. Ruling (1)'s "provider id column": no column was added, because those columns already allow null; the cursor check was widened instead. Keep it so?
2. Wiring Graph into the app (a Microsoft choice in Settings → Connections) is left to PF-19mm, with the disconnect wording, once there is a Microsoft app registration (P-621).
3. Folders other than Inbox and Sent Items: recommendation, a later row.
