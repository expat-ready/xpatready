<!-- PL16C1-FIELD-ERROR (branch claude/screens-pl16c1-field-error, PR #6835): steps for the Lead or the Founder desk. A lane's gh api PATCH, ready and label are refused by hook P-911, so they are staged here. -->

0. Set PR #6835's body to `qa/reviews/claude-screens-pl16c1-field-error.pr-body.md` (adds the review rounds and the after-merge run to "Checks and results").

1. Round 1 on 2536f067a8: Changes (Important 1, a no-toast assertion that could not fail; fixed in b64470105a, proven by mutation 8/10 → clean 10/10). Round 2 on b64470105a: Approve, 0 findings. After b64470105a: only the reviewer's round-2 text (`screens/pl16c1-field-error/review.md`) and a merge of main (255938bdf4); `check_pl16c1_field_error.ts` on the merged head, fresh copy :4467: 10/10. Check `git diff b64470105afc25bf97ebd08b4271d244a3849dc9..<PR head> --stat` shows only those (and these two records files), then post this line with the PR's full head SHA, mark ready, label `review: approved`:

Reviewer: Approve <the PR's full head SHA>

2. Questions for the tech lead are in the body (QA-1122/QA-1123 on the same screen go with the PL-22 tokens ruling; a qa sweep row for the 31 `useAction` screens whose errors are toast only).
