Title: lab: QUEUE-ONLY-MERGE, flag any merge on main that Mergify did not make, except the records and pipeline merges P-214 allows

## What and why
Pipeline row **QUEUE-ONLY-MERGE**, the third of three rows from the founder's top fix 3 (typed to Desk 27 at 23:55 IST on 12 Dec: "manual overtake and exceptions ... go ahead and fix all of those on my behalf"). Rows 1 and 2: #6690 and #6691. This PR changes `.github/` and `.claude/`, so **the founder merges it**.

Product code merges only through the queue (P-371); P-214 lets check and merge-flow fixes land ahead. Nothing checked that rule after the fact: a product PR merged by hand on GitHub left no trace in any report.
* **New tool, `product/tools/queue-only-merge.py`.** It reads every merge commit on main's first-parent line. Each merge falls into one of three classes:
  * `OK mergify`: the author is `mergify[bot]`. Mergify merges through the API as that bot, which `git log` shows on every queue merge.
  * `OK records` or `OK pipeline`: a merge P-214 allows by hand, named by Mergify's own queues. **records** means every file is a record; **pipeline** means every file is a pipeline path or a record. The tool reads the two queues' `-files ~= <regex>` conditions from `.mergify.yml` itself, so there is no second copy of the definition to drift.
  * **FLAG**: anything else, a manual merge with at least one product file. The line names the first one.
  * Exit codes: 0 when nothing is flagged, 1 when something is, 2 when it cannot read its input (said, never "ok"). `--since-hours N` is for the Enforcer, `--range A..B` for CI, `--self-test` for the made-up history.
* **CI on main pushes**, `.github/workflows/queue-only-merge.yml`: each push to main runs the tool on `before..after`. A flag puts an `::error` line per merge and the list in the job summary, and **the job stays green**: a failed check run on main's head would turn the cockpit's "main CI" red and say "fix main before anything else merges" (`cockpit-data.py`), and this is a finding for the Lead, not a broken main (review round 1). The job fails only when the tool cannot read its input (exit 2). The Enforcer's C09 is the alarm. It reads only, needs contents read, and costs US$0. `ci.yml` (job fast) runs the tool's `--self-test`.
* **No login in any output** (AGENTS rule 5): lines say `mergify` or `by hand`.
* **Enforcer line**, folded into C09 (merge queue) to stay at 21 checks (A529, A553, "never more than 21"): C09 runs the tool over the last 24 h.
  * A merge around the queue is named on C09's line, in every branch.
  * A C09 that would otherwise pass becomes a FAIL for the Lead: "ask the founder why each was merged by hand, outside P-214, and record it".
  * The suffix comes from a function, `c09qs`. The Enforcer self-test feeds it nothing flagged, two flags and unreadable, and also runs the tool's self-test.
  * SKILL.md's C09 row is updated.

## Done when (from the row), with evidence
Cloud scratch folder only, never the Mac's main copy. Live AI off, US$0.
* **A sample history flags only the manual product merge:** `queue-only-merge.py --self-test` builds a temporary repository with four merges: one by Mergify (app code), one manual product merge (app code plus STATE.md), one manual records merge (P-214) and one manual pipeline merge (`.github/` plus `product/tools/`, P-214). Output: `OK #1: mergify`, `FLAG #2: by hand, 1 product file, e.g. …/api/src/b.ts`, `OK #3: by hand, records`, `OK #4: by hand, pipeline`, `1 flagged of 4`. The test also checks five file-list classes: an empty list is never "records", and `.github/workflows/xfa-engine.yml` is "pipeline". That second case is round 1's nit: the condition nested under `or:` is no longer read as a queue condition.
* **The line appears in the Enforcer report:** a `--no-stamp` run on origin/main 9355b9143c, with a temporary copy whose tools path points at this branch (main's clone does not have the tool until this merges; script and tool land together), printed:
  `FAIL C09 queue-held: unreadable (queue-blocked.py exit 0): … GraphQL is not available from Claud; around the queue in 24 h: #6636 by hand (12 product files), #6589 by hand (1 product files) -> Lead: run queue-blocked.py`
  (C09 is "unreadable" here only because this cloud copy cannot use GitHub GraphQL; on the Mac the same text rides on C09's pass-or-red line.)
* **Real main, last 24 h:** 76 merges, 2 flagged.
  * #6636 is app code (R1.3 RQ-07) merged by hand.
  * #6589 changed root `REVIEW.md`, which `.mergify.yml` does not list as a pipeline path.
  * The other hand merges (#6664, #6659, #6612, #6533, #6528, #6468, #6460) are `pipeline`.
  * On the range `88cabf525^1..88cabf525` (#6636 alone): FLAG, exit 1. On `6ef3b8153^1..9355b9143`: 2 Mergify merges, exit 0.
* After round 1: the tool's self-test passes (10 lines), the Enforcer self-test exits 0 (4 C09 lines), and `--since-hours 24` still flags #6636 and #6589 of 76.
* `bash enforcer.sh --self-test` exit 0; `check-workflow-security.sh` 24 passed (the action is SHA-pinned).

## Review
* Round 1 (`3fa9aff`): **Changes**, with 1 Important and 3 Nits. All fixed in the next commit:
  * Important, a flag failed the job, so the cockpit showed a red main: the job now stays green on a flag.
  * Nit 1, the `or:`-nested condition: only `queue_conditions` items are read.
  * Nit 2, the login in the CI summary: removed.
  * Nit 3, no test of the Enforcer side: `c09qs` self-test lines, and "1 product file" is now singular.
  * Its question: the tool sees merge commits only. A hand squash or rebase merge, or a direct push to main, makes none, and the ruleset on main asks for a PR. This is left for the Lead.

## Question for the tech lead
#6589 (root `REVIEW.md`) is flagged because `.mergify.yml`'s pipeline paths do not name it, so Mergify would also have put it in the `product` queue. Should `REVIEW.md` be added to the pipeline paths in `.mergify.yml` (a founder merge)? I left the definition as Mergify has it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSZskpEyP2tjJa5nLV
