Hand-over: runtime lane, R1.5 (PF-4bs), 2 Dec, before the account switch at about 13:30 IST.

**State**
* **Part 3a (the sign-in card: password, then the authenticator code or the set-up step):**
  * On `claude/dazzling-davinci-m5j9me` at 2165219ba44e8d5abb373e67a52ec7f0087be12e.
  * `tests/check_pf4bs_signin_page_browser.ts`: 29/29 on a fresh isolated copy, and twice in a row on the same copy.
  * 7 Mutation lines, each red.
  * Round 2 (diff only, ccf700562..2165219ba): reviewer Approve, breaker Approve. Records are on this branch: review-3a*.md, break-3a*.md.
  * No PR yet. Opening it was refused by the session's permission check; that is a permission escalation, for the founder (`pr-refused-3a.md`).
  * The PR body is ready and pr-body-check passes: `pr-body-3a.md`. It holds Lead 18's rulings, the 3a/3b split and the row drafts PF-4br (28 days unused on Cognito) and PF-4bs (its parts and the order of the remaining ones).
* **Part 2b (the Cognito adapter):**
  * On `claude/runtime-pf4bs-cognito` at 0fffc373b, built, no PR.
  * Its last commit, the round 2 fix R2-1, has no review record on the branch.

**Next step**
1. Open the PR from `claude/dazzling-davinci-m5j9me`, with the title and body in `pr-body-3a.md`, once the permission is granted.
2. Post `Reviewer: Approve 2165219ba44e8d5abb373e67a52ec7f0087be12e` on the PR.
3. Mark it ready. Wait for `ci` and `pr-suites` green, then add the label `review: approved`.
4. Then give 2b its PR (one review pass on 0fffc373b first). Part 4a follows 2b, then 4b, then 3b, as recorded in the PF-4bs row draft.
5. A small follow-up PR after 3a merges: break round 2's n1 (an `otpauth` that is not a string throws), n2 (an empty key) and two nits.

Isolated copies are stopped. Nothing is left only in the session.
