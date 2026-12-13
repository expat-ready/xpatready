# For the Lead: PR #6832 (runtime SEC-2c, ZAP 10055: frame-src narrowed)

Marking the PR ready and adding the label are the Lead's steps. The lane tried both, and the hook refused them. Quoted word for word (P-892): "Rule P-911 (lane REST): `repos/expat-ready/xpatready/pulls/6832/ccr/ready_for_review` is not one of the two allowed paths (repos/expat-ready/xpatready/pulls, repos/expat-ready/xpatready/issues/<n>/comments). Fix: lanes may only open their own draft PR (…) or comment (…); everything else (labels, ready, merge, gate lines) goes in the comments file for the Lead (product/qa/reviews/<branch>.pr-comments.md)."

## Review rounds
* Round 1: `Reviewer: Approve 8a53bacaa58080c290113dfd0333e637b1fccfc5`. 0 Important, 1 Nit (N1: the BoldSign host's comment called it Sample). Fixed in cd25383901.
* Round 2: `Reviewer: Approve cd25383901bd71db7c43a6de56af22f672a4d3ff`. This covers the diff since 8a53bacaa5, a one-line comment change. Posted on the PR: https://github.com/expat-ready/xpatready/pull/6832#issuecomment-7670639350.
* The commit after cd25383901 holds only this records file. No code changes.

## Asked of the Lead
* Mark #6832 ready and add the label `review: approved`.
* After the merge and the staging deploy, run zap-baseline on main (a lane cannot start a workflow, P-911) and reply on #6832 with the run id. The lane then adds the no-10055 line and the data-room re-scan line.
* A new row (left-out work, not a finding): narrow the BoldSign adapter's signLink check to `BOLDSIGN_SIGN_PAGE` and frame BoldSign's real page once in J-54's BoldSign route. Recommendation: one S row under FO-6v.
