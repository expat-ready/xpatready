# Review: UI-10, the tab row opens records only (R1.80), fresh reviewer round 5 on e55335e (records-only push)

Fresh reviewer, 18 Dec. Branch `claude/ui-shell-c-ui10-tab-row`, head e55335e5397c11e6abe5b8760c105db49a5ecc4a (draft PR #7779).
I had no earlier round on this PR. Scope: the push after round 4's Approve of 11c2dbca. Per P-293 this is a diff-only review of that push (`git diff 11c2dbca..e55335e`). Nothing outside that diff is raised.

**0 Important, 1 Nit, 0 Pre-existing.** Verdict: **Approve**.
Journey score: not re-walked. No app or test code changed after 11c2dbca, so round 4's 10/10 (`journey-test-reviewer-2026-12-18-ui10-r4.md`) still applies to this head.

## 1. The push changes records only
* `git log 11c2dbca..e55335e`: one commit, e55335e, whose only parent is 11c2dbca9890068987cb405e9768ec58f9e26361 ("UI-10 records: review round 4 …").
* `git diff --stat 11c2dbca e55335e`: 3 files, all under `product/`:
  * `qa/reviews/claude-ui-shell-c-ui10-tab-row.pr-body.md`
  * `screens/UI-SHELL-POLISH/journey-test-reviewer-2026-12-18-ui10-r4.md` (new)
  * `screens/UI-SHELL-POLISH/review-ui10-r4.md` (new)
* No file under `prototype/studio/` (app or tests), and no workflow, policy or settings file, differs. The code at e55335e is the code round 4 approved.

## 2. PR body compared with the round 4 review
* Verdict, head and counts match: "Approve, 0 Important, 2 Nit", head 11c2dbca, journey 10/10, file `review-ui10-r4.md`. The review file has `Reviewer: Approve 11c2dbca…` and the `Fresh reviewer: Approve 11c2dbca…` line (REVIEW.md §6, past the round limit).
* N1 (a stale "Lead · Work" label at machine speed) is described the way round 4 describes it, and it is listed under "For a later row".
* N2 (stale hand-over and an unnamed 62/63 run) is fixed in this push. The hand-over now names round 4, its verdict and head. The 62/63 line now names its copy (r3c, e14184d's `workspace.tsx` put back) and the 63/63 copy (r3b).
* "After three rounds of Changes": rounds 1–3 are `Reviewer: Changes` on c2f59a7, 027cbeb and e14184d. True.
* "Breaker: … S1–S3 are fixed": this matches the body's own break round section and round 2's confirmation. S4 stays a question for the tech lead.
* "`reviewer-gate` is observe-only": `.github/workflows/reviewer-gate.yml:5` says "OBSERVE ONLY". True.
* "The verdict is posted on the PR as a comment": I could not check this. Reading the PR with `gh` was refused in this session, and I post nothing.
* No personal names: personas are `user-R` and `user-T` and roles only. No secrets: the only "token" hits are code references (`ownerToken()`, a test sessionStorage flag name).

## 3. Is round 4's Approve sound?
I spot-checked the lines round 4 cites in `web/src/components/workspace.tsx` at e55335e. All match:
* `setNotice(null)` in `startAlone` (:396), the join branch (:414) and the change-of-person branch (:422).
* The sign-out paths through `onForget` (:433) and NOBODY→local (:405).
* The live-only Undo guard in `undo()` (:284) and when the message is drawn (:637).
* `newId()` on every new tab (:222), so a hidden notice cannot come back.
* The ended-by-itself path (:417) keeps the screen only until a different person signs in, and :422 then clears it.
* Dismiss gives focus back, named "Dismiss message" (:639).

The reasoning holds, and I found nothing that makes the Approve unsound. I did not rerun the app. No code changed, and round 4 ran `check_tab_row.ts` 63/63 on rv13.

## Finding
**N1 (Nit; bug class: unclear attribution of evidence).**
* Where: `qa/reviews/claude-ui-shell-c-ui10-tab-row.pr-body.md`, "### Runs on 11c2dbca", which sits inside the "Review round 4" section.
* What goes wrong: placed there, the six-suite table reads as the reviewer's runs. Round 4 ran only `check_tab_row.ts` (63/63 on rv13). It says pf31, ir12, qa1078, x1 and signin_landing were "Not re-run by me", and that a builder `run-suites.sh` was running at the time. The numbers are plausible, but I cannot confirm them from the records.
* Fix (optional, on any later records push): label the table "builder's `run-suites.sh` on 11c2dbca", or move it under "Done when → Runs".
* This does not block: it changes no claim about the code, and the code is unchanged.

Reviewer: Approve e55335e5397c11e6abe5b8760c105db49a5ecc4a
