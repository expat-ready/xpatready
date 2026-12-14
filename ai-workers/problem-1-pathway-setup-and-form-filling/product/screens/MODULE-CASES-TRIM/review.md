# Review: MODULE-CASES-TRIM (PR #6958)

## Round 1 (whole diff on e96ff5f894)

**0 Important, 1 Nit, 1 Pre-existing**

Head reviewed: `e96ff5f8943024c4a45186a12cbbbf872c3f15cf`. Merge base `0f1ba2da7f`. `origin/main` (`3bc0a01d70`) has not changed `MODULE.cases.md` since the merge base. Not a risky PR under REVIEW.md §5: it touches no money, permissions, schema, migration, CI or merge rules.

### What the diff does
* `prototype/studio/api/src/MODULE.cases.md:21`: joins two invariant lines into one. On main they were "A never-waivable line … history (P-444)." and "A case reads only its current stage's pins and rows (B139)." The card goes from 41 lines to 40.
* Adds the PR body file `product/qa/reviews/claude-runtime-module-cases-trim.pr-body.md`.

### Checks I ran myself
| Check | Result |
|---|---|
| Facts kept (P-188, records keep their facts) | Every fact is kept word for word. The diff is 1 line removed and 1 changed. The new line 21 is the old line 21 with "." changed to ";" and the old line 22 appended unchanged, with all of its references: P-172, P-444, B139. No other line changed. |
| Frozen lines (P-712, frozen card lists) | Not touched. `git diff` shows no added or removed line that starts with `Tests`, `Tables` or `Entry points`. |
| `module-cards.py pr` on main (whole `origin/main` tree extracted to the scratchpad, changed = `README.md`, body "Body.") | `FAIL …/MODULE.cases.md: 41 lines, over 40`, exit 1 (main's own script and the branch's script give the same result) |
| `module-cards.py pr` on the branch, same inputs, `BASE=origin/main` | `PASS module cards: 0 module(s) touched, 15 cards`, exit 0 |
| `module-cards.py pr` on the branch, changed = the card itself, with `BASE=origin/main` and with `BASE=0f1ba2da7f` | PASS, exit 0 in both runs |
| `module-cards.py tree` on the branch | The cases card is no longer listed. It still fails on 4 unclaimed files and 7 row fragments (see P1). |
| `check-module-cards.sh` on the branch | 4 fixtures fail: 3 `tree` fixtures and "module-cards.yml: no BASE: HEAD^1". This matches the body. I did not rerun it on main. |
| `pr-body-check.py --body <file> --title "<Title line>"` | `pr-body-check: PASS`, exit 0. The "Completes:" step was not run locally because it needs GitHub's TITLE value. |
| Files in diff belong to the row (rule 12) | Yes. There are 2 files: the card and this row's PR body. |

The fix removes the cause. The card itself was over the limit, and the check was not loosened or skipped. MAX_LINES is still 40.

### Findings
1. **Nit** (wrong count in the PR body). `product/qa/reviews/claude-runtime-module-cases-trim.pr-body.md:20` says "three unclaimed files" and then names four (`person-link.bypass.ts`, `portal-todos.ts`, `still-needed.ts`, `team-handover.ts`). `module-cards.py tree` also reports four. Fix: change "three" to "four".
2. **Pre-existing** (unclaimed module files and stale fragment paths). The diff did not cause this. `module-cards.py tree` fails on main and on this branch in two ways:
   * 4 `api/src` files are claimed by no card: `person-link.bypass.ts`, `portal-todos.ts`, `still-needed.ts`, `team-handover.ts`.
   * 7 row fragments name missing paths or are misnamed: `web/src/MODULE.rows/FO-15s.md`, `R1.52-F2.md`; `web/src/components/MODULE.rows/ADOPT-03.md`, `ADOPT-05.md`, `ADOPT-28.md`, `PF-113.md`; `web/src/runtime/MODULE.rows/IR-6.md`.
   
   The `check-module-cards.sh` fixture "module-cards.yml: no BASE: HEAD^1" also fails. Fix in a later row: claim the 4 files in a card's `paths:`, correct or fold the 7 fragments, and restore the workflow's `BASE`.

### Questions (left-out work, P-582)
* The tree failures in finding 2 need a backlog row or a register row. Lead: please add one.

### Journey test
Not applicable: this PR changes one module card's text and a PR body. It changes no screen or app code, so no journey can exercise it and no score is given. No app was started, and port 4400 was not used.

**Verdict: Approve**

Reviewer: Approve e96ff5f8943024c4a45186a12cbbbf872c3f15cf
