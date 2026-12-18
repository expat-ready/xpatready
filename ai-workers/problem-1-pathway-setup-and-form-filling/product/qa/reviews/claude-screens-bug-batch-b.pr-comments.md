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

## Round 2
Fresh reviewer, round 2, diff 86cfe3d68b..c8ca19ab7d only: 0 Important, 1 Nit, 0 Pre-existing.

* Round 1's Important is fixed. `check_s5_slice1_browser.cjs` now passes only if `/c/<id>/pqr` shows the `data-not-found` body (`NotFoundBody`, rendered at `combination.tsx:87` before any redirect) and the address stays on `/pqr`; a move to Overview would fail it. The `tabOf` comment, W1 BR-1 and the PR body's "Rule change" section now name the new rule.
* Round 1's Nit 1 is fixed: the three self-testing "main" lines are gone; `check_bug_batch_b.ts` reruns 26/26 here.
* New Nit: W1 BR-1 still opens with "unknown tab → Overview" before its amendment; striking the old clause would read more cleanly. Not blocking.

Reviewer: Approve c8ca19ab7d9a08090cb1aa8a83e2c986732c4ae1
