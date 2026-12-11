runtime: L-PIPE8 — merge-queue failure fixes (P1-P6; pipeline: pr-rules, .mergify.yml, ci fast, pr-suites, a quarantine, lead-watch)

**Changed shared contract:** `.mergify.yml` gains a queue (`product-alone`, batch_size 1, listed after `product`) and `product` refuses its paths; `pr-rules.yml`, `ci.yml` (job fast) and `pr-suites.yml` each gain a step. **The founder merges** (pipeline, policy and agent-settings files). `max_parallel_checks` stays 6 (not touched).

## What and why
Lead 56's brief L-PIPE8 (8 Dec): 9 merge batches failed on 7 Dec 15:36Z-19:11Z: 3 migration stamps, 3 K13 plain-words clashes that only the batch held (the K13 string is not on main), 2 C6.4 auth/permission clashes, 1 flaky CS-D6 W3. Each part below is its own commit, with its test.

| Part | Commit | What changes | Expected effect on the 9 |
|---|---|---|---|
| P1 | 85277da | pr-rules runs `pr-migration-stamp.sh` on every push and body edit: it fetches today's main and refuses a new migration whose stamp is not after main's newest, naming the stamp and main's newest, with the exact `git mv` (migration-slots.py check; fails closed). ci's own check used the main its job pinned, and a green ci can be reused for the same tree. | the 3 migration-stamp batches: refused on the PR at its next push or edit, not first in a batch |
| P2 | 56cebe3 | `.mergify.yml`: queue `product-alone` (batch_size 1) after `product` (review N1: lower priority, so it never interrupts a product batch), for a PR with a path under prototype/ matching lead-read-paths.txt's permission machinery, permission, money or migration lines; `product` refuses those paths. A record or tool named for money never routes there. | the 2 C6.4 auth/permission clashes and the 3 migration batches: such a PR is never batched with another, so a failure bounces no other PR and two risky PRs never meet untested |
| P3 | 48cd26c | ci job fast runs `plain-words-merged.mjs` on the test merge (PR + today's main), every PR and batch, in seconds: K13's code scan (its list read from the K13 suite itself, which until now ran it only inside its browser walk) and the IR-9 suite. | the 3 K13 clashes: the PR that meets the other's scan on main fails fast on itself |
| P4 | 2d8674c | pr-suites runs the WHOLE set on head+main only for P2's risky class, or when main gained a migration since the PR's base (`full-suites-when.py`); every other PR keeps its affected suites (not for every PR). | the risky PRs of P1/P2 are proven against today's main with every suite before they queue |
| P5 | 14efcc6 (+ a tidy commit) | CS-D6 W3's three keyboard lines print `QUARANTINED (L-PIPE8 P5; fix row BACKLOG CS-D6-W3K; known-failures csd6-w3-keyboard; fix by 2026-12-14) PASS/FAIL`: they run, but do not fail the suite; the 390 px and axe lines stay counted. New BACKLOG row CS-D6-W3K (the fix); known-failures.tsv line `csd6-w3-keyboard` (test `quarantine:`): ok and named each check, ACT after the fix-by date. | the 1 flaky CS-D6 W3 batch |
| P6 | 73773fe | lead-watch step 13a2 (`lead-blockers.py`): RED lines for (a) a lane in need_input idle over 30 min, (b) a staged `Reviewer: Approve <sha>` in `qa/reviews/<branch>.pr-comments.md` that is not the PR head, (c) ENF-943 (P-943): CURRENT-LEAD.md's id is not the one "▶ CURRENT Lead" session, or two sessions carry CURRENT for one role (app view titles and the Lead's saved list_sessions TSV; unreadable: warn). | the waits around the failures are seen by the Lead within one check |

9 of 9 failures covered: 3 (P1 + P2 + P4), 3 (P3), 2 (P2 + P4), 1 (P5).

## Plan
One PR, workflows small enough to stay in it (pr-rules +8 lines, ci +6, pr-suites +12). Branched from origin/main; main merged in before the checks.

## Done when
- P1: a PR with an older stamp fails pr-rules with the stamp named: `bash product/tools/check-pr-migration-stamp.sh` (10 cases, the 7 Dec scenario included).
- P2: the check-mergify guard extended with one auth path and one migration path: `bash product/tools/check-mergify-scopes.sh` (its lead-read sample list, and `screens/B119/check-queue-rules.py` with 13 new routing cases and 4 new mutations).
- P3: a fixture adding a forbidden word fails fast: `bash product/tools/check-plain-words-merged.sh`.
- P4: a change-kind fixture for each case: `bash product/tools/check-full-suites-when.sh`.
- P5: the quarantine names its row, no silent skip: `bash product/tools/check-known-failures-quarantine.sh`, and the suite on an isolated copy.
- P6: `bash product/tools/check-lead-blockers.sh` (a pass and a fail per part).
- stop after 3 tries on any one failure.

## Checks and results (this copy, exit codes)
- check-pr-migration-stamp.sh exit 0 (11 passed, the real depth-2 fetch included)
- check-mergify-scopes.sh exit 0 (341 checks; queue rules 136 passed, 0 failed)
- check-plain-words-merged.sh exit 0 (11 passed)
- check-full-suites-when.sh exit 0 (18 passed)
- check-known-failures-quarantine.sh exit 0 (8 passed)
- check-lead-blockers.sh exit 0 (16 passed)
- touched tools' own guards: check-pr-rules-closed.sh 0, check-workflow-security.sh 0, check-write-token.sh 0, check-approvals-policy.sh 0, test-spd-2.sh 0 (103), check-skeleton-scope.sh 0, migration-slots.py mergify --check 0, check-lead-sync.sh 0 (74), test-enf-803.sh 0 (29), ci-and-lists.mjs 0, actionlint 1.7.9 on pr-rules, ci, pr-suites 0
- named in tonight's failed batches and touching my files: `check_csd6_reads_browser.ts` on an isolated copy (isolated.sh runtime_pipe8 4492, PLATFORM_IDENTITY=local): exit 0, 16/16 counted, the 3 quarantined lines ran and printed PASS
- run-suites.sh --changed selects ALL (a shared contract); the PR's affected set (`--modules`, 8 units, what pr-suites runs): see the result line below
- graph.mjs --check exit 0; count-any.mjs --against origin/main exit 0 (413 = base)

## Review round 1 (fresh reviewer on dfebc48893082da2ab2f13957a845e6fc2221eec: Changes; each answered in the next commit)
- I1 (new checks block with no report-only period, P-717 (b)): P3 fixed: a scan that fails on main too (HEAD^1, a git worktree) is a warning and exit 0, so a red main never turns every PR red (as static-sweeps.mjs). Resolved with a reason for P1 and P4: Lead 56's brief orders them blocking ("a PR with an older stamp fails pr-rules"); P1 fails only a PR that adds a migration whose stamp main has already passed, which the batch would fail anyway; P4 only adds suites for the risky class, with --retry. **Question for the tech lead:** confirm this as the written P-717 (b) exception, or say "report-only 24 h" and I make P1 and P4 continue-on-error first.
- N1 (queue order is priority; interruption): product-alone now listed after product (routing unchanged, product refuses its paths); check-queue-rules.py has the order and a mutation for each way round.
- N2 (fee in a hash): digits no longer count as a word boundary; a routing case for `p2/runs/…37fee456.json`.
- N3 (the real fetch untested): check-pr-migration-stamp.sh now runs the depth-2 clone, unshallow and fetch-by-sha path against a file:// origin.
- Questions: the queue-order comment and the B170a comment placement in .mergify.yml fixed.

## Review round 2 (same reviewer, diff since dfebc48, on f26c1a3821cbe9e92f5d763f1c14a34690581105: Changes)
- R2-1 (fail-open when main is red: the base comparison was all-or-nothing): fixed: the base run prints every K13 hit and IR-9 FAIL line (--print-hits); only a failure main has too is a warning, and any new one fails the PR, named (as static-sweeps.mjs compares FAIL lines). Test: main red on K13 and a change adding another K13 word and an IR-9 word exits 1. N1, N2, N3 and I1's P1/P4 reason accepted in round 2. The round after this is a fresh reviewer's whole-head review (REVIEW.md §6).

## Fresh whole-head review (new reviewer on c752b259a3: Changes; answered in the next commit)
- I1 (a W3 keyboard failure could still stop the suite through an unbounded wait): fixed. The menu wait is bounded to 5 s, arrow keys are pressed only when the menu opened, and the mouse fallback closes a half-open menu with Escape. Proof: `CSD6_FORCE_W3_FAIL=1` (blurs focus before Enter) on an isolated copy gives 2 QUARANTINED FAIL lines and still 16/16, exit 0; the normal run is 16/16, exit 0.
- N1 (two copies of the risky-path pattern could drift): fixed. check-queue-rules.py now requires product's `-files~=` to equal product-alone's `files~=` (137 passed; a `[Rr]efund` mutation in one copy only is caught).
- N2 (lead-blockers missed `Fresh reviewer: Approve …`): fixed; the prefix is accepted and a case added (check-lead-blockers 16 passed).
- N3 (IR-9 lines compared after truncation): not fixed. Two different failures that share the first 200 characters would count as one; IR-9 lines name a file and line first, so this is unlikely. A follow-up row can lift the cut.
- Reviewer questions: P3 catches the K13 clash when one PR lands on a main that already has the other; two PRs entering the same batch together are still caught only by the batch (P2 does not cover plain words). Risky PRs batch alone and wait behind the product queue; the order keeps product first, as round 1 N1 asked.

## Duplicate check
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md ("PIPE8", "migration stamp", "batch alone", "W3 keyboard", "ENF-943"), open PRs (GitHub search: PIPE8, migration stamp, batch alone, plain-words, csd6 W3, ENF-943), and main's tools and workflows (migration-slots.py, static-sweeps.mjs, pr-suites-plan.sh, known-failures.tsv, lead-watch.sh); none. Found and built on: ci fast already ran migration-slots.py (pinned main) and IR-9 in static sweeps; K13's code scan ran only inside its browser suite.

## Mutation
Each new guard is shown to fail: P1 the stale stamp, a missing step in pr-rules.yml; P2 product-alone without /prisma/migrations/, a new lead-read line with no sample, product listed before product-alone, batch_size 2, the files condition gone, xfa-engine dropped; P3 a planted K13 word and IR-9 word, a K13 suite with no list (exit 2); P4 each kind, no pattern (exit 2); P5 an overdue date and a bad date; P6 a fail case per part.

## Explainer
A merge batch tests 1-4 PRs together; when two PRs are each fine alone but break together, the whole batch fails and every PR in it waits again. These six changes move each of tonight's causes onto the PR itself (stamps, plain words), keep risky PRs out of shared batches, and tell the Lead when a lane or an Approve is stuck.

## On the demo
Nothing changes on :4400 (tooling and workflow files, one test file, records).

## Cost and context
US$0: no model call, no paid run; GitHub's machines only. P4 spends the whole set (24 parts) only on risky PRs. Context: about 45% of this lane's window.

## Questions
- Question for the tech lead: the qa PR opener opens only qa-record/test branches; this branch is pipeline work (founder merges), so it may need the Lead to open the PR from this body. Recommendation: open it as a draft, the founder merges after the Approve.
- P1 still cannot re-run when main moves without a PR event; P4 adds the full run at the PR's next push, and P2 keeps a stale one alone in its batch. Recommendation: accept; a scheduled re-check of queued PRs would cost GitHub calls (LR-174).

Docs read: none (no new library API; Mergify queue_rules keys batch_size and queue_conditions already used in this file)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKov7N2EPgBASmJTXrn2
