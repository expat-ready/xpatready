# PR comments for branch claude/exciting-edison-okvhrw (QA-1127, BIC-19, PR #7210): lines and steps for the Lead (P-911)

Comment 1. A fresh reviewer agent reviewed only the diff, three rounds:
- Round 1, on 6e1441cd03: Changes. I1 "Still needed" listed a split address twice. I2 the representative's review (pqrView) and the link page listed it twice. Fixed in 84edfc4568.
- Round 2, on c51e3c342f: Changes. I1 the later piece of an optional list could never be done. I2 address piece 2 read Optional while its answer was still owed. Fixed in d15926b26c.
- Round 3, on d15926b26c: Approve, 0 Important. One Nit: if a list head is not found, the page and the server disagree (no path produces that today). One pre-existing item: progressOf ignores checks and answered/passed; not changed here.

Reviewer: Approve d15926b26ca7855ddbc3a271287a4982a93d705d

The commit that adds this file changes only records (this file); no app code, no test.

For the Lead (a lane cannot, P-911):
1. Mark #7210 ready. It is a draft, so every CI job on d15926b26c was skipped (P-371). Only guard, pr-rules, noted and CodeQL ran (green); reviewer-gate is red because the line above is not posted yet.
2. Post the Reviewer line above, then CI runs on the head. I will read CI and write "Hand-over: done <sha>" once it is green.
3. Still open: the question in comment 7721631616 (a list with 2+ entries, a choice with more than 5 options, an address inside a list). My recommendation: accept them as BIC-19 exceptions now and take them as a follow-up row.

## Round 4 (Lead's go, 15 Dec ~11:10 IST: I1 and I2 only), head c8339f45019ea670b9197cfda0e72e4d0eb520ab

The fresh reviewer on 23aa22398c gave Changes, 2 Important:
- I1: the Preview counted a split address twice.
- I2: address format problems went to piece 1.

Both are fixed in c8339f4501, with tests 9 and 10 in check_qa1127_client_boxes (30/30; each test fails when its fix is removed).

A fresh reviewer then checked c8339f4501: **Approve**, 0 Important.
- Nit 1: one message raised by two parts in different pieces maps to the first part only. This is unlikely with the real formats.
- Nit 2: the problemParts wiring in caseView has no test of its own.
- Nit 3: problem_parts is computed for staff views too.
- Pre-existing: the page and progressOf still differ on parts never answered; po_box and district problems show on piece 1.

The line below supersedes the Reviewer line above for d15926b26c. This file is the only change after c8339f4501, a records-only tail.

Reviewer: Approve c8339f45019ea670b9197cfda0e72e4d0eb520ab
