# Review: CONFLICT-PLAIN-WORDS (QA-1363, Major; R1.80), round 1

Commit 10fcfefd5b4c03239c33a97d87a295cd41b8ae6d on `claude/festive-carson-2n8y7m` (base origin/main 9ffecf842b). Diff read with `git diff origin/main...HEAD`.
Reviewer did not build this. Root `REVIEW.md` governs. This is a **fix PR**, and it fixes the **root cause** for the scope line: the build talk came from the API constant `NOT_SEARCHED`, and that constant is what changed. The panel shows it unchanged.

**Summary: 0 Important, 1 Nit, 1 Pre-existing**

Verdict: **Ship** (Approve). Not a risky PR: no money, permissions, schema, migration or CI change.

## What was checked
* `api/src/front-office/compliance/conflict/service.ts:40`: `NOT_SEARCHED = "Other parties on cases are not searched."`. It is read at :117 (preview), :169 (reuse) and :272 (save/list), and in each place it is `null` once a case-side party search is wired. So the sentence holds for every firm whenever it is shown. The header comment (:7-8) says the same thing.
* `tests/check_conflict_plain_words.ts`: run here on 127.0.0.1:54329, 5 passed, 0 failed, exit 0. It reads both the preview and the list scope.
* `tests/check_fo13c_conflict.ts`: 46 passed, 0 failed. Line 343 pins the new sentence.
* **Mutation (done by the reviewer):** I put the old sentence back in `service.ts:40` and the new check failed (2 passed, 3 failed, exit 1). The file was then restored; `git status` is clean.
* **Panel in context** (`conflict-panel.tsx:151`, `:187`, not touched). I ran the browser suite `check_fo13s_conflict_browser.ts` on an isolated copy at :4446 (screens ports): 41/41 passed. In the dialog, the line sits under "Searches past and current clients, prospects, leads and company contacts for this client." and the matches, and it reads as the natural complement. On the page it sits under "Cleared: no conflict found · <name>, <date>". It reads well in both places (shots `screens/FO-13s2-conflict/screenshots/run-check-1440.png`, `cleared-1440.png`, git-ignored).
* **Old words elsewhere on main:** no code or test asserts the old sentence (`git grep "searched yet"` over *.ts/tsx/js/py/json: only `service.ts` on main). The old sentence is still quoted in records only: `design/lead-b-briefs/FO-13c.md:16`, `screens/FO-13s2-conflict/concept.md:23` (BR-9) and `challenge.md:92`, and qa reports. The PR body names these under Questions.
* Judgement rules (`rules/review-judgement-rules.md`): none breached by a 2-line string change plus tests.

## Findings
1. **Nit: wording (vague term).** `service.ts:40`: "Other parties on cases" leaves a firm user to guess who that means. The FO-13c brief means sponsors, employers and family members. A possible fix: "Sponsors, employers and family members on cases are not searched." This is optional, and the check's regex `/other parties on cases/` would have to follow.
2. **Pre-existing: internal legal tag on a filmed screen (QA-1363's second half).** `api/src/front-office/compliance/conflict/gate.ts:18` (`REQUIRED`) still shows "(our rule on Code SOR/2022-128 s. 5, 15; Unconfirmed: no counsel)" in the panel before the first check, at 1440 px (seen in `run-check-1440.png`). QA-1363 names it, but Lead 3's brief kept this PR to `NOT_SEARCHED`. It needs its own row; this PR should not fix it.

## Questions (left-out work, P-582)
* QA-1363 is not fully closed by this PR (finding 2). Recommendation: the Lead adds a row for `gate.ts:18` (it is drawn by the panel, so it must be sequenced after PRs 7005 and 7369), or keeps QA-1363 open with this half marked done.
* BACKLOG's Done-when says "a test reads the panel's words". The new check reads the API's scope, which is what the panel draws word for word (BR-9). The brief's re-cut accepts this. The browser suite shows the panel prints it.
* The concept copy line (`FO-13s2-conflict/concept.md:23`) should move to the new sentence at the Lead's next records pass, as the PR body says.

## D1-D20 / BIC (one-string change; only the touched dimensions)
D3 plain words: Met for the scope line (it is a fact, with no build talk). D6 trust and sources: Partly (finding 2, pre-existing). D9 accessibility: Met (axe WCAG 2.2 AA clean in the suite). D12 sizes: Met (375/1024/1440 px, no sideways scroll). D17/D20: simulated only. BIC-01 to BIC-20: N/A (front-office screen, outside §6's case-side scope); the line is unchanged in placement.

## Could not check
A headed walk by a person (I used scripted browser checks only). 200 % zoom. A screen reader. The film copy at :4476 (qa's own copy).

Journey test: `journey-test-reviewer-2026-12-16.md`, **8.5/10, pass**.

Reviewer: Approve 10fcfefd5b4c03239c33a97d87a295cd41b8ae6d

## Round 2 (diff only: 10fcfefd5b..b714bb1aef)

**Summary: 0 Important, 0 Nit, 0 Pre-existing** (nothing new).

What is in the range:
* `70fc31e3cf` changes records only: this review, the journey-test report and the PR body. It adds two things to the PR body: a "Review answers (round 1)" section, and a Questions line for `gate.ts:18`.
* `b714bb1aef` merges origin/main (#7370, QA-1241-FIX, runtime release update). `git diff --stat 10fcfefd5b b714bb1aef` on `service.ts`, `check_fo13c_conflict.ts` and `check_conflict_plain_words.ts` shows no change, so the round-1 test runs and the mutation still hold. The merge touches nothing under `front-office/compliance/conflict`.

How the round-1 findings were answered:
* Finding 1 (Nit, wording): not taken. The reason is that the brief's own example is this sentence, and naming the kinds of party would add domain words no requirement gives (AGENTS rule 4). I accept it; a Nit does not block.
* Finding 2 (Pre-existing, `gate.ts:18`): logged as a Questions line for the Lead (a separate row after PRs 7005 and 7369, and QA-1363 stays open for that half). That is what REVIEW.md §3 asks for.
* The new PR-body lines match what round 1 recorded (41/41 browser suite, 8.5/10, Approve).

Reviewer: Approve b714bb1aefedf205f466fd6137babb5a14073c15
