# Staged review lines for claude/runtime-minor-batch-r3 (P-1018: nothing posted; the qa PR opener or the Lead posts them)

Reviewer: Approve e5cd3c5d7226066001b2dc399d28996565a47787

Round 2 (2 of 3 tries used): every round-1 Important answered, each with a line that fails without its fix. Three Nits, left for a follow-up row so the approved head stays as reviewed:
* R2-1: QA-894's closed row and the PR body say "more than 731 open days"; the screen shows the open days counted inside the cap (for example "more than 523" for a Monday-to-Friday firm). The screen is right, the words in the record are not.
* R2-2: on exactly the 731st day the count is exact but reads "more than" (`going-cold.ts:46-51`, off by one).
* R2-3: Fix number tries only the newest person with that number; if that pair was kept separate, an older undecided one is not flagged (`people/edit.ts:49-50`; a missed flag, never a wrong one).
Not blocking: the AI finding's reason on Ready to file is not shortened (up to 600 characters).
