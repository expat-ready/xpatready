# PR comment lines for expat-ready/xpatready#4895 (branch claude/laughing-newton-e7iho8), for Lead 17 to post

This cloud lane cannot comment on the PR (GraphQL 403; gh api not used). Post each line as its own comment, in this order, if not already posted:

1. `Reviewer: Changes 0e293dc9a3f2b635aded69a214dd8839c83f1d3b`
2. `Reviewer: Approve bebc457b5e8c58a8355f83b5d84532aed1c6f94c`
3. `Reviewer: Changes 6fc33e1b6dd2c4abe6a63b1c26b945801b87370e`
4. `Reviewer: Approve cbab64b42d3f3e72b28938915764884aee574094`
5. (Lead's own line first, if the Lead allows it: `Lead allows round 3: merge of main plus records, diff-only`)
6. `Reviewer: Approve c2fbb675ddbfd11a3698293a95d0314bc9a78ad2` (round 3: the merge of origin/main and the records; 0 Important; screens/PF-4bs-4/review.md)
7. Checks on c2fbb675ddbfd11a3698293a95d0314bc9a78ad2: the 9 touched suites PASS on isolated copies, typecheck PASS, graph exit 0, count-any 413 = base (PR body file, "Checks on the merge head").
8. Question for the tech lead (the walk on 7 Dec 12:00-14:00 IST): two things not in this PR must be on staging before the founder's phone walk, or the walk stops: (a) `STUDIO_PUBLIC_URL` set to staging's https address in `deploy/cdk/lib/service.ts` (question 3; without it every staff email link is 503 `LINK_HOST_NOT_SET`); no BACKLOG row exists for it, deploy files are the founder's merge. (b) The web page that sets the first password on `/sign-in/callback` (`password-sign-in.tsx` line 11: "part 3b, after part 4's API"; the callback page has no password field on main). Recommendation: shape both rows today (a: deploy, 1 line plus a service-checks pin; b: screens, against this PR's `POST /api/platform/session/callback {code, password}` contract, P-900), so they merge by 6 Dec.
9. Hand-over line (the last line of the PR body file).

The branch head after these records is one records-only commit past c2fbb675ddbfd11a3698293a95d0314bc9a78ad2: the Lead decides whether the label guard needs a records-only round on it (as for 2a/2b).

## 5 Dec, for Lead 23 (round 4, diff-only; the P-911 hook refuses a lane posting gate lines)

10. (Lead's own line first, if the Lead allows it: `Lead allows round 4: merge of main (24-part pr-suites, #5005) plus records, diff-only`)
11. `Reviewer: Approve afb923c3187f594178dec693cbbfb3135d14d7d3`. The reviewer approved 77be1a5330f16a88e5a2facfad53002c5481d0ab, which is the merge of origin/main b325bc9a2b (no conflicts) plus records, with 0 Important and 0 Nit (screens/PF-4bs-4/review.md, round 4). afb923c3 adds only that review section. The commit that adds this list is records-only too (REVIEW.md §6): post the line on the branch's head after checking that with the compare API.
