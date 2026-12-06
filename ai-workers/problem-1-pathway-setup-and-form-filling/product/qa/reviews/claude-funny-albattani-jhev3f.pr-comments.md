<!-- PF-4ps (b3) (branch claude/funny-albattani-jhev3f, PR #5491; R1.62): lines for the current Lead (Lead 43 at 23:42 IST; `tools/current-lead.sh`) to post, each as its own PR comment, in this order. Gate lines, ready and the label are the Lead's (hook P-911 lets a lane only open its draft and comment). -->

1. Review round 1 on 5744c49055b98688b210e566c7b1a3d56e421395: reviewer Changes (I1 Important: a client paused mid-session who moved inside the portal saw "We couldn't load this"; N1-N3; P1), breaker Fail (Major 1 = I1; Minors 1-4; Nits 1-3). The findings and answers are posted on the PR (comment of 6 Dec, "Review round 1 on 5744c490…"). Post the round's line:

Reviewer: Changes 5744c49055b98688b210e566c7b1a3d56e421395

2. Review round 2 on b9782dfd12030804e016b20cbd12061d6aaed7b4 (diff-only since 5744c490, P-277): reviewer **Approve** (0 Important, 1 Nit N4, P1 unchanged; journey score 10/10), breaker **Pass** (no Blocker or Major; 1 Minor, 1 Nit). b9782dfd is the last code commit; every commit after it is records only (this file and the four review and break reports, `product/qa/reviews/claude-funny-albattani-jhev3f.{review,break-report}-b3-round{1,2}.md`). Check that `git diff b9782dfd12030804e016b20cbd12061d6aaed7b4..<PR head> --stat` shows only `product/qa/reviews/claude-funny-albattani-jhev3f.*` files, then post with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

3. Then: ready (the full check runs now: the suites were skipped on the draft, so "suites green in CI on the head" is proved only then), and the label `review: approved`.

4. Question for the tech lead: add `Completes: R1.62` to the PR body (the brief asks the PR to ask, given R1.62-later, PF-4pm)? Recommendation: **yes**. P-916 keeps PF-4pm a later row ("rare on launch day; no clause dropped"); R1.62's Done when is walked whole by J-62 (21/21); reviewer and breaker agree. A lane cannot edit the body (P-911), so the Lead adds the line.

5. Follow-up rows for the Lead (left out of (b3): outside its touch list, or beyond a Nit), recommendation first:
   * **Workspace on portal paths** (breaker r1 Minor 2, Nit 1; r2 Nit 1): `web/src/components/workspace.tsx` decodes every path. A malformed `%`-escape under `/portal/<firm>/cases/` gives a blank page (`URIError`), and the staff workspace keeps the portal path (with a case UUID) in sessionStorage across a portal sign-out. Also `/portal` and `/portal/` (no firm key) open the Studio shell. Recommendation: one runtime/shell row that skips `/portal/*` in the workspace tabs and routes bare `/portal` to a neutral page.
   * **Opened and closed day in the firm's zone** (breaker r1 Minor 4): `/api/portal/cases` sends instants, so the Case page shows the device's day. Recommendation: the server adds `openedOn`/`closedOn` (`YYYY-MM-DD` in `platform.time_zone`, as the stream's `date`), and the page shows it.
   * **A kept-session refusal with a good `/me`** (reviewer r2 N4, breaker r2 Minor 1): `ReadFailed` waits on the gate's `/me` and does not retry the page's read if `/me` answers 200. Today it is reachable only by a race (a suspend ends every session); once PF-27's firm hold is real, lifting a hold between the two reads could leave a section loading. Recommendation: a small screens row: retry the read once `/me` settles OK, else the Try again box.
   * **`graph.mjs` and `portalApi`** (reviewer P1): G3 lists the portal's POST routes as untested; the tool cannot see calls made through `portalApi`. A tools row.
   * **A 20,000-character id → 431** (breaker r1 Nit 2): the server's header limit; nothing to do unless the Lead wants a friendlier page.
   * **`states.tsx` `SignedInLanding`** is no longer routed: a tidy line for (b2)'s file.

Results on b9782dfd: `check_pf4ps_portal_home_browser.ts` 52/52; (b2)'s `check_pf4ps_portal_browser.ts` 54/54; `journeys/j_62.ts` 21/21 (and 21/21 through `walk.mjs` at 5744c490); the reviewer's own runs 52/52 and 21/21; mutations caught (4: the three in the body, and the I1 fix removed → 2 fails); `tsc`, `eslint` clean; `graph.mjs --check` exit 0; `count-any` 413 at base 413; `check_pf1_module_routes.ts` 28/28. b9782dfd merges cleanly with origin/main 21529443459248d6beec12732b4bcfee2b9ca841 (6 Dec 23:58 IST); no main merge done (P-270).

6. **Red ci answered (Lead 43, via Founder desk 2; run 47686421622, part `fast`):** `check_bk2_fold_outs.ts` flagged the update's "Show all" (`home-page.tsx:105`, aria-expanded without FoldArrow). Fixed in 71da51ff854945055c00ee0c0bacc40a5467cbf0 (it now wears the shared FoldArrow). On 71da51ff: `check_bk2_fold_outs.ts` 16/16, `check_pf4ps_portal_home_browser.ts` 52/52, `journeys/j_62.ts` 21/21, tsc and eslint clean. A diff-only reviewer on b9782dfd..71da51ff: **Approve**, 0 Important, 0 Nit (the reviewer re-ran check_bk2_fold_outs 16/16). This supersedes item 2's line: 71da51ff is now the last code commit; every commit after it is records only (this file). Check that `git diff 71da51ff854945055c00ee0c0bacc40a5467cbf0..<PR head> --stat` shows only `product/qa/reviews/claude-funny-albattani-jhev3f.pr-comments.md`, then post with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>
