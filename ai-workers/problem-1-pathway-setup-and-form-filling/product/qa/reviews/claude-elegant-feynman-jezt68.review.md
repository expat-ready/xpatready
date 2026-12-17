# Review: UI-BAR-ENFORCE (R1.80), PR expat-ready/xpatready#7534, REVIEW-7534-R2 (fresh reviewer)

* Head reviewed: `b379ace246ad2144432bf75c388db99bd5081ce4` (branch `claude/elegant-feynman-jezt68`), the whole head against
  origin/main, as REVIEW.md §6 asks for a fresh reviewer. I did not build this PR and had no earlier round on it.
* Main at review time: `aa45ebad` (two merges after the PR's merge base `c69e7067c0`: #7536, #7547).
* Merge result: the head merged with `aa45ebad`, with no conflict (local commit `a8145f81`, not pushed). Every run below is on that
  tree unless it says otherwise. Tools used: typescript 6.0.3 (the version `package.json` pins), react 19.2.7, react-email 6.11.6 and zod 4.6.7, installed outside the repo.
* Change: 12 files, +1019/−1. `tools/copy-lint.mjs` (new), `tools/type-scale.mjs --space` (spacing ratchet), the
  suites `tests/check_copy_lint.ts` (new) and `tests/check_pl10_tokens.ts` (+5 cases), four `MODULE.rows/UI-BAR-ENFORCE.md`
  cards, and records: the screen review, the PR body, the copy-lint findings list, and the brief-check patch for the tech lead.

## What I checked

| Check | Result |
|---|---|
| `node tools/type-scale.mjs --space` on the merge result (current main `aa45ebad`) | `PASS  spacing off the 4 px grid in web/src: 613 (at most 613)`, exit 0 |
| The same tool on main's own tree `aa45ebad` and on the head alone | 613 and 613: the two new main merges add no off-grid step |
| `SPACE_BASELINE` has a date and a reason | Yes: "counted 17 Dec 2026 on origin/main c69e7067c0 (613; 612 at 79ec80a4a0, before SIGNUP-SOON's third mt-0.5, fresh reviewer I1 on #7534). Set before the ratchet reached main; from its merge on: lower it, never raise it." |
| `node tools/type-scale.mjs` (type sizes) | PASS |
| `node tools/copy-lint.mjs` on the merge result | `PASS  copy lint: no finding in web/src off the 2026-12-17 allow-list (235 listed for the UI lanes)`. No stale lines either: a stale line would fail. |
| `tests/check_copy_lint.ts` | 21 passed, 0 failed |
| `tests/check_pl10_tokens.ts` | 81 passed, 0 failed (all 5 UI-BAR-ENFORCE cases included; "the head's spacing … at most SPACE_BASELINE" reads 613/613) |
| pr-suites picks the new suites | `select-suites.mjs` on this PR's files picks both (`check_copy_lint.ts changed`, `check_pl10_tokens.ts changed`) and `change-kind.sh` says `code`. For a later change, `module-suites.py` picks both suites ("on its card") for files in `web/src/pages`, `web/src/modules/platform/saas`, `web/src/styles`, `web/src/lib`, `web/src/runtime` and `web/src/components/ui`. |
| CI on the head | `pr-rules`, `guard`, `noted` and CodeQL are green. `ci`, `pr-suites` and `gates` are skipped because the PR is a draft, so the local runs above stand in for them. `reviewer-gate` is red only for "Not reviewed" (observe only). |

## Round-1 fixes (I1–I5, `0c55f8b8bf`) still hold

Since `0c55f8b8bf`, the PR's own files changed in only two places: `type-scale.mjs`, 5 lines (the baseline number and its comment), and the wording of the four `MODULE.rows` cards. None of the I2–I4 fix code was touched.

* **I1** (the new suites were not picked): holds. See the pr-suites row above. The card text "this Tests: line is how pr-suites' module-suites.py runs both" is true.
* **I2** (a comment or string "recording" switched the Sample rule off): holds. The case "the word recording only in a comment or a string does not switch the rule off" passes.
* **I3** (unlisted props and `toast.*` calls were skipped): holds. Both cases pass (`body=`/`value=`/`content=`/`sub=`, and `toast.error` on billing).
* **I4** (the space token was counted off-grid): holds. "the space token passes in every form" passes.
* **I5** (the brief check refused UI-FAST-LANE on the real BACKLOG): holds. The patch
  `qa/reviews/claude-elegant-feynman-jezt68.ui-brief-check.patch` still applies cleanly to the merge result (`git apply --check`).
  Applied in a scratch tree, `bash product/tools/check-ui-brief.sh` gives 20 passed, 0 failed, including
  "/next runtime UI-FAST-LANE passes against the real BACKLOG". The patch stays a hand-over for the tech lead, as the PR body says.

The last verdict's I1 ("Reviewer: Changes 30dfea4405…", 613 > 612 on the merge result) is fixed. `bb1a9ad6` merges main, and
`b379ace2` sets 613, which is main's count before the ratchet lands, with its date and reason. Raising the number before merge is
correct here: "never raise" can only apply once the ratchet is on main.

## Findings

* **Important:** none.
* **Nit 1 (no change asked):** the ratchet sits at exactly main's count (613/613). If another PR adds one off-grid step to main
  before this one queues, this PR's queue batch goes red. The fix would be the same as I1: merge main, then re-count or move that
  step onto the grid. This is how a ratchet is meant to work, so it is not a defect.
* **Process note, for the tech lead:** `review-rounds.py --pr 7534` already prints `REFUSED: 4 reviewer rounds, limit 3`, because the
  earlier fresh verdict was posted as `Reviewer: Changes …` rather than `Fresh reviewer: …`. The brief for this review asks for
  one line that starts `Reviewer: …`, and that line counts as round 5. `reviewer-gate` and the ready opener will read it, but
  `review-rounds` stays refused until the tech lead posts `Lead allows round 5: …` or decides otherwise. I followed the brief
  and did not post a second line.

## Verdict

The head passes every check above on the merge result with current main. The spacing baseline is dated and has a reason, the copy
lint passes, pr-suites picks both new suites, and the round-1 fixes I1–I5 still hold. No Important finding.

Reviewer: Approve b379ace246ad2144432bf75c388db99bd5081ce4
