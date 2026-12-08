<!-- CP9-1 (branch claude/youthful-brown-ok51dm, PR #6013): lines for the Lead or the Founder desk to post, each as its own PR comment. Hook P-911 refuses a lane's gate line, so it is staged here. Items 1 and 2 of the earlier version are in git history; they are replaced by this one. -->

1. Review round 4 (ruled by Lead 70 on #6013, comment 7518130368): a fresh Opus reviewer's diff-only review of a3dbd8db3a43f1a9a780b1830bc5cd59c0f3a402..e99b1bf4bbf890f98651ddf4ef2d51b87d750e46 (`api/src/platform/firm-export/platform-sections.ts` +3 lines exporting the seat, roster-file and case-visibility tables, plus the PR body and this file): **Approve**, 0 Important, 1 Nit, 0 Pre-existing.
   * The reviewer checked: all three models exist, each has an `id` (no order spec needed), each has a `firmId` and forced RLS, no column matches `SECRET_FIELD` or is secret-like, the keys are unique, and exporting them is right for A601 because they are firm content, not plumbing.
   * The reviewer ran `run-suites.sh --only "check_pf11x_p2_export_schema.ts check_pf11_firm_export.ts"` at e99b1bf4: 16/16 and 82/82, exit 0.
   * The Nit (fixed by this version of the file): the old line 1 said the diff after a3dbd8db3a holds only this file, which is no longer true.

   Every commit after e99b1bf4bbf890f98651ddf4ef2d51b87d750e46 is records only (this file). Check that `git diff e99b1bf4bbf890f98651ddf4ef2d51b87d750e46..<PR head> --stat` shows only `product/qa/reviews/claude-youthful-brown-ok51dm.pr-comments.md`, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. CI: per Lead 70, no re-run of run 48054499260 (it ran on the old main). The fresh run on e99b1bf4 (after #5971) decides.
