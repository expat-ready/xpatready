<!-- IJ-3 (branch claude/runtime-ij3-no-actor-header, PR #6564): lines for the qa PR opener, Lead 6 or the Founder desk to post, each as its own PR comment, in this order. A lane may post only plain comments (hook P-911), so the gate line, ready and the label are staged here. -->

1. Review round 1 (on 98e8ad34cc03a9153dfe8448e82b5730a799375e; a risky PR: permissions). The reviewer said Changes: 1 Important, 2 Nits. The breaker said Approve: 1 Minor, 2 notes. Round 1's line is on the PR (comment 7645618845). The Important (I1) and the breaker's Minor (m1) are the same browser gap. Both Nits are fixed. The fix is b30d79d552: the web ends a session the case door refuses (401 SESSION_ENDED), with a browser check; mutation 3 (that line off) exits 1.

2. Review round 2 (on 568cf4cca7b5ea9106fa4597becdb487329000ca, the last code commit; diff since round 1 only, P-277): the reviewer said Approve, with 0 Important and 1 Nit. It re-ran the suite on its own copy (rv2_ij3, :4481): exit 0, 39/0, 428 routes swept. The breaker's round-1 verdict was Approve, so the worse verdict of the two is Approve. Reports: qa/reviews/claude-runtime-ij3-no-actor-header.review.md (rounds 1 and 2) and .break-report.md.
   Nit 4 is left for IJ-4. The door reports every `authenticate` refusal as SESSION_ENDED, so a case page can show the generic sign-in card instead of "signed in elsewhere", and a remembered token that expires mid-request is dropped rather than refreshed. Recommendation: in IJ-4, pass PF-4's own code through as `reason`, and let `api()` refresh once on TOKEN_EXPIRED.
   Every commit after 568cf4cca7 is records only (product/qa/reviews/claude-runtime-ij3-no-actor-header.*). Check that `git diff 568cf4cca7b5ea9106fa4597becdb487329000ca..<PR head> --stat` shows only those files, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

3. Question for the tech lead: off a local copy, the Studio on staging answers 401 until IJ-4 gives it our staff sign-in. The row says "every case and Studio route". Recommendation: keep it. The 13 Dec demo is on :4400, a local copy, where only a signed-in tab left open across a demo update notices anything (it is signed out at its next case call). The PR body's Question 1 has the details.

4. Question for the tech lead (the reviewer's, work this PR leaves out): case pages show the server's "Sign in again" text as a plain error, with no sign-in button. And `tools/deploy-smoke.sh` check 7's "x-actor alone" probe now prints 401 instead of 403 (report only); its wording could say that is expected. Recommendation: one small follow-up row for both, after FD-6.

Results (all on fresh isolated copies, never :4400, US$0):
* `check_ij3_no_actor_header.ts` try 3: exit 0, 39/0. Try 1 found `GET /api/session` (fixed); mutations 1, 2 and 3 each exit 1.
* `check_ij1_session_actor.ts` 45/0, `check_qa896_staff_session_door.ts` 31/0, `check_qa621_persona_door_production.ts` 20/0, `check_csw3_firm_scope.ts` 165/165; the reviewer's `check_demo_menu_browser.ts` 9/9.
* `graph.mjs --check` exit 0; count-any 413, the same as the base.
* pr-suites runs the rest on GitHub (`--changed` selects ALL: `core.ts` is a shared contract).

Then: mark ready (the full check runs once), and add the label `review: approved`.
