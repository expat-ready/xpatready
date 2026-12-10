# Review: nightly plan step names an R1 row's journey (P-303, Opus, independent context)

Branch `claude/pipeline-nightly-fix`, head `16420e315bf1b32c264d94a54ff78e24d8cfe6bc` (base origin/main `8f299b922`, merged into the branch). Round 2, diff-only: `git diff origin/main...HEAD` (three files: `.github/workflows/nightly.yml`, `qa/reviews/claude-pipeline-nightly-fix.pr-body.md`, this file).

**0 Important, 2 Nit, 2 Pre-existing**

## What I checked
* **nightly.yml plan step.** Extracted the `run:` script of the step holding the capability check (python3 + yaml, chosen by its content) from origin/main and from HEAD. Ran each under `bash -e` with temporary `GITHUB_OUTPUT` / `GITHUB_STEP_SUMMARY`:
  * `""`, `" "`, `C11.10 C5.4`, `C5.4,C11.10;C5.4`: exit 0. The `caps=` line and the summary are identical in both versions (`[]` with "Full nightly set …"; `["C11.10","C5.4"]` with "Re-test of C11.10 C5.4").
  * `R1.5`: exit 1, `::error title=nightly plan::R1.5 is a Release 1 row … gh workflow run walks.yml -f journeys=j_5 …`, plus the same line in the summary. `C11.10,R1.4`: exit 1, names `j_4`, and `caps` is not written. `r1.12` gives `j_12`.
  * `foo`, `R1.0`: exit 1 with the old wording, now as `::error` plus a summary line.
  * `-e` pitfalls: `[[ … ]] && continue` inside the loop does not trip `-e`. `BASH_REMATCH[1]` is read straight after its own match. `[ "$bad" = 0 ] || exit 1` stops before `caps` is written. Every bad id is reported, not only the first.
  * Injection: `CAPS` reaches the script only through `env:`. `R1.5$(id)` is not expanded and falls to the generic message. `R1.5%0A::warning::x` stays inside the one `::error` line.
  * `tests/journeys/j_4.ts` and `j_5.ts` exist at HEAD.
* **PR body claims, checked against git (no GitHub API calls):**
  * `f4e7d475` is the merge of #5971, "Revert #5900 (PL-16 client words) …". Its second parent `164fec08` is "tests: carry #5989 FO-3st3 Dubai fix into the revert", and that message names parts 12, 14, 18 and C3.16.
  * `engine/runtime/client-words.ts` and `country-lists.ts` are present at the run's head `36e3541e5` (so #5900 was in the run) and absent at `55dcc1af28`.
  * `7e33fd1f` (the "R1.5 J-10 round 1 (breaker) … credential" commit) is not an ancestor of `36e3541e5`. It is an ancestor of `b8e626c9` (#5884, 16:39:29 UTC) and of `55dcc1af28`.
  * `55dcc1af28` is an ancestor of origin/main `8f299b922`.
  * `tests/journeys/j_97.ts` is absent at `55dcc1af28`. At that commit R1.97 is Works in `qa/CAPABILITIES.md` (evidence `check_aud1c_chain`) and is not in `walk-plan.mjs`'s `NO_JOURNEY_YET`.
  * `j_10.ts:281 const RUNTIME_SCHEMAS = 28;` at `55dcc1af28`.
  * No commits in `36e3541e5..55dcc1af28` touch `walk-plan.mjs`, `nightly.yml`, `j_10/j_77/j_98/j_100/j_105.ts`, `thread-panel.tsx` or `acceptance/C7.5.test.ts`.
  * `thread-panel.tsx:52-53` holds the `<section … data-email-section>` with `<h2>{WORDS.emailSection}</h2>`, and `mailbox/contract.ts:74` sets `emailSection: "Emails"`. `j_98.ts:115` is `getByLabel(/Email/i).first().fill(…)`.
  * `C7.5.test.ts:43` says "replay is keyed on the form edition and its field values".
  * In `qa/BUGS.md` at `55dcc1af28` (an open-only file), QA-921 has status **Open**. QA-863 is listed there; its row has no status cell, so it counts as open because it is in the file.
  * Not checked (would need the GitHub API): run, job and log numbers, the timings, and the actionlint and check_pf8r results.

## Findings
* **Nit** nightly.yml:78: the R1.n → j_n hint does not check that the journey exists. `R1.999` suggests `j_999`, which walks.yml refuses. Cosmetic: the step still fails.
* **Nit** nightly.yml:82: `$c` goes unescaped into a `::error` workflow command, so `%0A` shows as a newline inside the annotation. It cannot start a new command (xargs splits on whitespace, and only writers can dispatch). The old `echo` had the same exposure.
* **Pre-existing** nightly.yml:70: `xargs … 2>/dev/null` hides quote errors. An unmatched quote leaves `caps` empty, so a named re-test silently becomes the full set (exit 0).
* **Pre-existing** nightly.yml:74: the unquoted `for c in $caps` expands globs such as `*`. It still fails, with one error line per matched file.

Verdict: Approve
