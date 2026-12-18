# PR comment lines for the Lead to post (P-911: a lane does not post gate lines)
Reviewer: Block 86cfe3d68b66995db188b49ac58b5758988f4977

Fresh reviewer, round 1, whole head 86cfe3d68b: 1 Important, 2 Nit, 0 Pre-existing. Journey score 8/10. The four rows (QA-1313, QA-1344, QA-1346, QA-1431) are fixed as their Expected asks.

What I ran:
* The new checks: 29/29 pure and 29/29 in the browser on an isolated copy. With main's code put back, the pure check falls to 12/29, so it is real.
* `check_fo13s_conflict_browser.ts`: 41/41. The checker's flow is unchanged.

What I found safe:
* The conflict page tells nothing new about whether a check exists: the server already sent its two sentences.
* The signing door's new `title` is read by the token's own firm and request id only.
* Every new not-found branch runs after all hooks and takes only a 404.

The one Important finding: `web/src/pages/combination.tsx:87` now turns `/c/<id>/<unknown tab>` into Page not found. But `tests/check_s5_slice1_browser.cjs:58-59` still waits for the move to Overview. It timed out on the head (exit 1), and `select-suites.mjs --direct` picks it for this PR. The old rule is also still written in `contracts/workspace.ts:21` and the W1 concept's BR-1.

Fix: update that check to expect the not-found body, update the BR-1 comment, and name the rule change in the PR body.

This brief allows only Approve or Block; under REVIEW.md this verdict is "Changes", with a clear fix.
