# Part 2c (PF-29c): question for the tech lead, after review round 2

Head reviewed: ccb868726 (branch `claude/tender-cray-4kfmy8`; no PR yet: this lane's PR create was refused, see `pr-p2c-body.md`).
Round 2: reviewer Changes (`review-p2c-r2.md`: I2 open), breaker Changes (`break-report-p2c-r2.md`: M1-r2, the same finding).
Everything else from round 1 is fixed and confirmed (no title gives a 500 in ~1,050 fuzzed titles; keyed repeats; after-filing items).

**The open finding (I2 / M1-r2).** The migration's padding and word checks are NOT VALID, so the migration never fails, but
PostgreSQL checks the whole row on every UPDATE. A task part 1 saved with blank-looking padding (part 1 trimmed with
String.trim, which keeps Hangul fillers and blank braille) or with a title such as "①" could then not be completed,
assigned, taken, rescheduled, archived or cancelled: each change is a 500, and a bulk batch holding one is refused whole.
None is known: the demo database in this container has no task rows; the Mac's copies were not checked.

**Options (recommendation first).**
1. **Recommended: keep the migration additive; drop its word check; the service re-tidies on every change.** Remove
   `plat_task_words_check` (the service's word rule, now the table's strip plus a letter or digit, stays the rule and
   answers 422). Keep the padding checks (NOT VALID), and have every task change (edit, assign, take, complete, reopen,
   cancel, bulk) also write `title` and `category` tidied, so a padded row heals on its next change instead of failing.
   Cost: #4421's "the table requires a letter or digit too" is met by the service only. No data UPDATE in the migration.
2. A data UPDATE in the migration that trims padded titles and categories on rows that are not archived (version + 1),
   before the checks; keep the word check. `check-migration-additive.sh` flags `UPDATE ... SET` (not additive: read
   first). A part-1 title such as "①" could still be stuck.
3. Accept as is, on the reason that no such row exists (a count of 0 on the Mac's demo database, which this lane cannot
   reach).

This is past review round 2: a third round needs "Lead allows round 3:" or a fresh reviewer (REVIEW.md §6). I will build
whichever option is chosen in one commit, with a test that a part-1 padded row can be completed and edited.
