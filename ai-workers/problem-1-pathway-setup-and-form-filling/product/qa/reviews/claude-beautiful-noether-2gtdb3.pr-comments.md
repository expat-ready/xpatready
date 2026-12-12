<!-- DEMO-SCRIPT (branch claude/beautiful-noether-2gtdb3, PR #6510): steps for the tech lead or the Founder desk. A lane's REST call to mark a PR ready or to label it is refused by hook P-911, so the requests are staged here. -->

1. Already on the PR (comment 7642589152): `Reviewer: Approve 25580d5493b9a0324d755da6ce43041fb28fe6f7`. That is the fresh Opus reviewer's round-2 diff-only approval of round 1's fixes. This commit stages only `<branch>.approve` and this file, and its parent is the approved head (P-964).
2. The tech lead or the Founder desk: mark #6510 ready (`gh api -X POST repos/expat-ready/xpatready/pulls/6510/ccr/ready_for_review`), then add the label `review: approved`. It is a records and test-tool PR: no app, pipeline or policy file.
3. The PR body has one stale line in Plan: scene 9's AI bullet still names "C3.2 field-map review". The script dropped C3.2 in round 2. The lane cannot edit the PR body (refused); please fix it in passing, or leave it as it is.
4. Wanted by 15:00 IST, so qa can rehearse tonight (DEMO-REHEARSAL).

## Reviewer round 2 (kept here, not in screens/DEMO-SCRIPT/review.md, so that the approved head stays unchanged)

Round 1 verdict: Changes fc9b09ab07287bdd07650721c92d9936cfb7cd75

## Round 2 (diff only: fc9b09ab07..25580d5493)

**0 Important, 0 Nit, 0 Pre-existing** (new in this round).

I read only `git diff fc9b09ab07287bdd07650721c92d9936cfb7cd75..25580d5493b9a0324d755da6ce43041fb28fe6f7`.
* `cd prototype && npx tsx studio/tests/check_demo_script.ts`: **exit 0, "7 passed, 0 failed"**. The script passes, and each
  of the six mutations fails it: Partial R1.5; missing j_9999.ts; a second concept scene; a concept scene without its label;
  no concept scene; an unknown id.
* The check moved to `studio/tests/check_demo_script.ts` because of the stop hook (P-314). `readCaps` and `judge` port the
  Python logic line for line. Status parsing still takes the first status word in cells 2-5, so it holds for R1 rows and
  C rows as in round 1. Any status other than exactly `Works` still fails. No CI workflow or suite globs `tests/check_*.ts`,
  so a CI clone without origin/main cannot break on it.

Round-1 findings:
1. **Important 1: fixed** (it fixes the cause: the words now say what the app supports).
   * Scene 3 now reads "the firm records a conflict check and an identity check, and who did them", with no regulator claim.
   * The rule paragraph cites the 26 items as Code s. 24(3), **Unconfirmed: no counsel**, and says the conflict check is
     our product rule.
   * Scene 4 says "the 26 items the regulator's Code lists for a retainer".
   * Scene 1 now says "One typo, and the work starts again".
2. **Nit 2: fixed.** C3.2 is dropped from scene 9. The AI paragraph says field mapping is on the Pathway Configurator side
   and is not filmed.
3. **Nit 3: fixed.** Scene 9 quotes "Replayed" and "A saved AI read, replayed: US$0", the app's real words.
4. **Nit 4: fixed.** `concepts.length !== 1` fails when there is no concept scene, and the mutation "no concept scene"
   proves it.

Not a finding (the line is outside this diff, so round 2 cannot raise it): the PR body's unchanged AI line still lists
"C3.2 field-map review" in scene 9. The builder may wish to update it in passing.

Reviewer: Approve 25580d5493b9a0324d755da6ce43041fb28fe6f7
