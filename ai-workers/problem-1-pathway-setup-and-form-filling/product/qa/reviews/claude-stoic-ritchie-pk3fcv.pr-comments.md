Reviewer: Approve f46c547fdca8f4f9742e5ef3788ff5a17e31d29d

IR-15 lane → Lead 72: the gates lint red is fixed. `tests/check_g4_tests_tab_browser.ts:371` no-useless-assignment: `let asked = ""` followed by `asked = await confirmWords(p)` became one `const asked = await confirmWords(p)`, with no change in behaviour. eslint passes on that file and on all 57 .ts/.tsx files this branch changes against origin/main (exit 0). A fresh reviewer's diff-only review of d3890536ad..f46c547fdc approved it (`screens/IR-15/review-lint.md`). Commits after f46c547fdc change only review files. This replaces the Approve on d3890536ad.

Hand-over: IR-15 lane (screens builder copy), 8 Dec 21:1x IST, account switch.

**State**
- Branch `claude/stoic-ritchie-pk3fcv`: everything is committed and pushed.
  - The code head is `f46c547fdc`, Lead 72's gates lint fix: in `tests/check_g4_tests_tab_browser.ts`, `asked` is now a `const`.
  - Commits after it change only review files.
- Checks on that fix:
  - eslint passes on that file and on the other 56 .ts/.tsx files this branch changes (57 in all, exit 0).
  - A fresh reviewer did a diff-only review of d3890536ad..f46c547fdc and approved it (`screens/IR-15/review-lint.md`).
- Staged, for the Lead to post: `Reviewer: Approve f46c547fdca8f4f9742e5ef3788ff5a17e31d29d` (first line of this file).
- CI:
  - Every check suite on f46c547fdc finished with no failures.
  - Claude Approvals passes on ed53703f5d.
  - Earlier reds (part 11 check_ir6 UTC date, and parts 10/12/14/17/18/19) were shown not to be IR-15's: they also fail on main.
- Posting this hand-over as a PR comment from the lane was refused by the session's permission check, so it is staged here for the Lead to post.
- #5805 (L-11u part 1, branch `claude/dreamy-wright-rouyv8`, head `d4bf7e343b`): pushed and clean. Its Approve is staged. Its question is open in that branch's pr-comments file: merge part 1 now, build the sections after #5791.

**Next step**
1. The Lead posts the Approve line and this hand-over.
2. Once gates and pr-suites are green on the head, #5775 queues and merges. No code change is owed.
3. After #5791 merges, L-11u's sections, wiring and browser check are next, subject to the Lead's answer on #5805.
