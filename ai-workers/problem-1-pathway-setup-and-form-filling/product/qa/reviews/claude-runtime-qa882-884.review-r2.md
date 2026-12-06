# Review r2: claude/runtime-qa882-884 (QA-882, QA-883, QA-884)

Reviewer: screen-reviewer (independent). Round 2 checks only the diff since round 1 (P-277):
`git diff 6e418ddc0ff22a21cd724df89a26899abc076ca7 5dae1b774f3955b8f784cf78834f65a931dfa35c`. The diff touches
`studio/api/src/platform/tasks/bulk.ts`, `studio/tests/check_qa882_884_fields.ts` and the round-1 review file. Nothing
outside that diff is raised.

Journey score: not applicable. This is an API input-validation fix with no screen.

## Summary

0 Important, 0 Nit, 0 Pre-existing (new in this round)

Both round-1 findings that called for a change are fixed. Round-1 findings 3 to 6 were Pre-existing; the builder left them
for later rows, as REVIEW.md §3 says, and they are not raised again here.

## Round-1 findings

### r1 #1 (Important): bulk pre-check hid the action's own fields. **Fixed** (root cause)
`bulk.ts:57-59`: `BulkKeys` and `BulkBody` are now both run with `safeParse`. Their fields are merged, with BulkKeys' words
winning, and refused once through `refuse()`. `refuse()` gives the same Problem Details shape as `tasks/service.ts`'s
`refused()` (`task-refused`, "Task not saved", 422, `INVALID`, `fields`), so the answer's contract does not change.
`ids: IDS` is now required in `BulkKeys` (`bulk.ts:28`). What each body now gets:
* `{action:"bogus"}`: BulkKeys names `action` and `ids`.
* `{action:"reprioritise", ids:["x"]}`: BulkKeys names `ids.0`; BulkBody names `ids.0` and `priority`; the merge names both.
* A valid body passes both schemas. `u.data!` is used only after the refusal, so it is never undefined.
* A field that belongs to another action (for example `complete` with `priority`) passes BulkKeys and is still refused by
  BulkBody's strict object, as on main.

The two new fail lines in `check_qa882_884_fields.ts:76-79` assert exactly these two cases. Both would fail on the
round-1 head, where my own probe got `ids.0` alone for the second body. The builder reports 20/20 on a fresh copy, and that
`check_tk3_task_queues` and `check_tk3c_task_part2c` exit 0. I did not re-run them; the change is small enough to check by
reading.

### r1 #2 (Nit): `IDS` used once. **Fixed**
All six `BulkBody` options now use `IDS` (`bulk.ts:31-38`).

### r1 #3 to #6 (Pre-existing): left for later rows, named to the tech lead in the PR. No action in this PR.

## Checked in the diff

* The removed `parse` import is no longer used anywhere in `bulk.ts`. `FIELD_ERROR_STATUS` and `fieldsOf` come from
  `../http/input.ts`, as in the other platform services.
* The BULK_MAX (more than 200 ids) 400 still runs before the field check, as before.
* The j_10.ts and allow-list edits I saw in the working tree in round 1 are in no commit (the coordinator's note; the diff
  confirms it).

Verdict: Approve
Reviewer: Approve 5dae1b774f3955b8f784cf78834f65a931dfa35c
