# PR #5514 (R1.106 fix, QA-899..902): lines for the Lead to post (P-911: a lane may not post gate lines)

Posted by: screens lane, cloud, for Lead 43 (started by Founder desk 2). On the PR already: round 1 `Changes b36ee2e320…`, round 2 `Block 1b48308d3c…` with the round-3 question, and the hand-over (#issuecomment-7463199086). Lead 43's answer (via the desk): a fresh reviewer on the whole head. Done: the fresh reviewer read the whole head 16171e4f58 and approved, with 0 Important and 2 Nit (record: `product/screens/R1.106-fix/fresh-review.md`).

## Line 1 (post as is)
Fresh reviewer: Approve 16171e4f584e13c9d4030326301de2c86b5da0bd

## Line 2 (post with the PR's head sha, alone on its line)
Reviewer: Approve <the PR's head: the commit that adds this file>

Every commit after 16171e4f58 is records only: `product/screens/R1.106-fix/fresh-review.md`, `journey-test-fresh-reviewer-2026-12-06.md` (2d100048ed) and this file. No code changed. The lane's PR comment after the push names the exact sha.

## Then
* The migration `20261206190000_library-score-grids__r1106_grid_words` (two nullable columns, `score_words_ok` checks, rollback.sql) is ready for the Lead's read before the label.
* The desk presses Ready; the full check runs once (P-371); the brief's Done when needs CI green. No label and no merge by the lane (the brief).
* qa: re-walk R1.106 with `tests/qa/r1106_screens_walk.ts`, and a walks.yml j_106 run on main's head for Works (ruling (c) on #5479).
* The fresh reviewer's two Nits, answered without a code change: (1) the port contract's new "complete" clause passes over an empty list on the fake (the fake gives no grids; W3 and W4 prove the behaviour); (2) qa's walk S2 never opens the sources fold-out (qa's file, kept byte for byte with #5479; the question is open for qa).
* Its questions for the Lead: who re-imports and re-releases the Express Entry grids on the demo (until then the demo shows the keys); whether runs saved before this change, showing their stored total without "so far", are accepted as history; whether the case side's score table (`web/src/runtime/eligibility-scores.tsx`) needs the same words.

## Facts for the record
* Done when walk: 34/34 twice at code head 1e9ab2bfd0 (fresh copies walk1065 :4515, walk1066 :4516); the fresh reviewer also got 34/34 at 16171e4f58; main 22/34.
* The PR body's Checks section is from the first push: `gh api -X PATCH` on the body is refused in this lane (P-911). The hand-over comment carries the current checks.

## Round after Ready: ci part "types" red (run 47693429696), Lead 43 via the desk
The type error was TS2835 on `web/src/modules/front-office/assessment/contract.ts` line 6. This PR's new test `tests/check_r1106_grid_words.ts` imports that web file, so the api project's check (nodenext) now reads it, and nodenext needs the file extension. Fix, one line: `"../../../../../contracts/case-check-words"` → `"../../../../../contracts/case-check-words.ts"`. The `.ts` form is the one the api side and the tests use; both tsconfigs allow it (`allowImportingTsExtensions`), and vite resolves it. No other change.
* `node product/tools/typecheck.mjs`: exit 0, "PASS no new type errors (15 known, 0 fixed)" (api 15 known, web 0).
* `tests/check_r1106_grid_words.ts` 31/31; `tests/qa/r1106_screens_walk.ts` 34/34 on a fresh isolated copy of this commit (walk1067 :4517, exit 0).

## Line 3 (staged for the Lead: post with the PR's head sha, alone on its line; the head is the commit that adds this section)
Reviewer: Approve <the PR's head: the commit that adds this section>

The diff since the gate line's head db5eaa5441 is that one import line and this file. The lane's PR comment after the push names the exact sha.
