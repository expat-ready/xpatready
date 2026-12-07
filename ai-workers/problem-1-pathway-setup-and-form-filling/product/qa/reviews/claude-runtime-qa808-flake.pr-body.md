Title: runtime: QA-808-flake — check_qa808_merged_messages.ts no longer depends on which of two jobs runs first after a booking

**QA-808-flake (runtime lane; Lead 43, the founder's full-power order, 7 Dec).** `check_qa808_merged_messages.ts` (QA-808, a merge keeps message and bounce history; R1.48 and R1.29) passed only on retry: 16 retries, and it failed batch 47701290130 at "QA-808 setup: the second confirmation is stopped (SUPPRESSED) and is filed …". The race is between two of the app's own jobs; the suite assumed one order. Suite only: no app code, no route, no screen, no schema.

## Explainer
What changed: one test file, `studio/tests/check_qa808_merged_messages.ts`. The suite now checks either order of the two jobs that run after the second booking, each exactly, and prints which order ran.
Why: after the second booking commits, two jobs start. `fo.duplicates.auto_merge` (FO-9b part 2b) is queued inside the booking's transaction and runs the moment the transaction commits. `booking.mail` is queued right after the commit and files the confirmation on the booking's person as it reads it then (`booking/service.ts`, `person: { kind: "FO_PERSON", id: b.personId }`). If the mail runs first, the row stays on the new person, who is merged away a moment later: the bug's shape, read through the merge lineage. If the merge runs first, the booking has already moved to the survivor, so the row is filed on the survivor. Batch 47701290130's detail shows the second case: `"state":"SUPPRESSED","subject":<the survivor>`. Both orders are the app's own behaviour, and in both the survivor's lead page and API read both messages, which is QA-808's promise. That is why the suite changes and the code does not.
What could break: nothing in the app. In a run where the merge runs first, S1 and S2 see the stopped message directly on the survivor, not through the lineage. So S3 now proves on every run that the messages route itself reads through the lineage: a Sample stopped message filed on a merge of a merge is read on the survivor's person and lead, and never by an unrelated person (review round 1, Important 1).

## Done when; stop after 3 tries
Done when: `check_qa808_merged_messages.ts` passes 10 of 10 on a fresh copy each time, with no retry (`run-suites.sh --only check_qa808_merged_messages.ts`, no `--retry`, ten times; run-suites has no `--repeat`, so it is a loop), and CI is green.
* Setup: the second row is SUPPRESSED and filed on the merged-away person (mail first) or on the survivor (merge first); never anywhere else, and never 3 rows.
* S2 fail (nothing moved): the row stays on the person it was filed on in that order, and there are still exactly 2 rows.
* S2 fail: the merged-away person read directly sees its own stopped message (mail first), or none (merge first); never the survivor's.
* S3 route, every run: the survivor of c → b → a reads, on its person and its lead, a message filed on c; an unrelated person does not.

Mutation: staff-routes.ts:91 reads only the subject itself (`const subjects = [s.id]`, no mergedLineage) -> exit 1: "QA-808 S3 pass (route)" fails, with S1 and S2 (a mail-first run); restored
Mutation: the suite before this PR (one order assumed) -> fails whenever the merge runs first: batch 47701290130, and 4 of the 10 runs below ran in that order

## Checks
* `run-suites.sh --only check_qa808_merged_messages.ts`, no `--retry`, 10 times, each on its own fresh copy, on head 95984dde6d21ca9cb0561b51e3c20cd95cc6d50e: **10 of 10 PASS (exit 0), 15/15 each**. Orders seen: confirmation first in runs 1-3 and 8-10, merge first in runs 4-7.
* Before the round-1 fix, on 0e65fbae56: runs 1-4 PASS, 13/13 each (stopped to take the fix).
* `run-suites.sh --changed`, `graph.mjs` and count-any: not run here (one test file changed, its own suite is the one above); the PR's GitHub check runs them.

## Review
* **Fresh reviewer round 1 on 0e65fbae56: Changes, 1 Important, 1 Nit, 1 Pre-existing.** It confirmed the diagnosis in the code: `fo_booking.person_id` is MOVE and `msg_outbox.subject_id` is STAYS (`duplicates/merge/columns.ts`), and the mail job reads `b.personId` when it runs. Important 1 (in a merge-first run nothing checked that the route follows the lineage): fixed in 95984dde6d with the S3 route checks and the mutation above. Nit 2 (comment on when the merge job starts): fixed in 95984dde6d. Pre-existing 3: Question 1.
* **Round 2 on the diff 0e65fbae56..95984dde6d: Approve, 0 Important, 0 Nit.**

## Questions
1. **Question for the tech lead (reviewer's Pre-existing 3, not this PR's):** which person shows the booking confirmation after an Undo of the merge depends on the job order. Undo moves the booking back to the restored person, but `msg_outbox` STAYS and `reaching` (`duplicates/merge/service.ts`) does not count it. So a merge-first confirmation stays on the survivor, and a mail-first one on the restored person. Recommendation: a BUGS.md row. The fix is to carry the booking's `personId` at commit in the `booking.mail` payload, so the email is always filed on the person who booked.

Duplicate check: searched open PRs ("qa808", "QA-808": only #5530, staff sign-in, unrelated), BACKLOG*.md and qa/BUGS.md for QA-808-flake (the Lead's order is the row), main's code at 1c84dd007d (the suite as quoted above); none.
Docs read: none (no new library API).
Breaker: no (a test file only; no screen, money, permission or schema change).
Cost: US$0 (no model call; live AI off).
On the demo: nothing changes.
Card unchanged: a test's assertions only; no entry point, table or test file added.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowswBYLaq3xKhypfhq
