Title: runtime: QA-flaky r1d — check_runtime_r1d holds its session lock, 20/20

## Explainer
What changed: the runtime check `check_runtime_r1d.ts` now holds its "six simultaneous presses" burst still, so it tests the per-case limit on copies being made (at most 5 waiting or running) the same way on every runner.
Why: QA-flaky r1d (Lead 30, 5 Dec). On #4951's pr-suites part 2 (run 47517712118) all six presses were accepted ([202×6]) on code #4951 does not touch.
What could break: only this check. No app code changes.

## Diagnosis (evidence)
* The limit is not a race. `api/src/fill-case.ts` `generate()` counts QUEUED and RUNNING copies inside a transaction after `SELECT … FROM runtime_case … FOR UPDATE`; the transaction is READ COMMITTED (Prisma's default here), so each count runs after the previous press committed and sees its copy.
* The cap counts copies **waiting or running**, not copies made. The failed run's log shows a copy made in 0.29 s (created 12:16:58.922, finished 12:16:59.213). The six presses are handled one after another by one Node process, each doing its case read and coverage before the count. When more than about 0.3 s passes between the first insert and the sixth count, the first copy has already finished, only 4 are active, and the sixth press is rightly accepted. That is the test's timing, not the limit.

* **Reproduced:** main's check with the six presses 0.5 s apart (a slow runner, simulated): FAIL `[202,202,202,202,202,202]`, the CI failure exactly; 4 of the burst's copies were finished before the last one was inserted. The fixed check with the same 0.5 s stagger: PASS `[202,202,202,202,202,429]`, guard line green.
* **Unstaggered, here:** main's check passed 20/20, its burst's first-to-last insert taking 97–269 ms against a copy's ~290 ms; so it fails only when presses are spread wider than one copy takes, as on CI.

## Plan
1. Baseline and diagnosis (done, above).
2. Fix: a second database session holds `audit_event` in SHARE mode during the burst. An accepted press commits its copy, then waits at its "queued" audit line, before its job is put on the queue; so no copy can finish until all six have counted. The test waits for that state (rows made + presses refused = 6, a 30 s limit that fails loudly), checks that no burst copy has started, then releases. No retry, no sleep. A new guard line fails if the burst was not held.
3. 20 runs on a fresh isolated copy of the branch (done: 20/20).

## Done when; stop after 3 tries on any step
* `check_runtime_r1d.ts` passes 20 of 20 runs on a fresh isolated copy (`zsh studio/tools/isolated.sh runtime_r1dfix <port> start` + `setup_visitor_visa.ts`).
* pr-suites and ci green; `Reviewer: Approve <head>` staged.

## Checks and results
* `check_runtime_r1d.ts`, each run on its own fresh isolated copy (`isolated.sh runtime_r1dfix 4432 start` + `setup_visitor_visa.ts` + the check + `stop`): **20/20 passed** (98/98 lines each); every burst `[202×5, 429]`, 0 copies finished before the last insert.
* After review N1 (head a7fa429d0), the same loop again: **20/20 passed**, every burst `[202×5, 429]` in some order, 0 finished early.
* Same loop on main's check, side by side: 20/20 (it fails only when presses spread wider; see Reproduced).
* `run-suites.sh --changed origin/main..HEAD`, twice (exit 1 both times): check_runtime_r1d 98/98, check_runtime_r1a 99/99, check_engine, check_w1_start_setup, check_w1_structure, check_dv_backbone_browser, check_case_engine PASS; **check_runtime_r1c.cjs FAIL on its speed budget only** (first view of the case page 1519 ms, then 1036 ms alone, limit 1 s; the suite's own measure: load 3.3, then 2.0 on 4 cores). This diff cannot affect it: r1c runs before r1d on the shared copy and no app code changed; it passed on GitHub in run 47517712118 (154 s). GitHub's run of this PR decides.
* `node P/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413.

Mutation: fill-case.ts count without the case-row lock (the `SELECT … FOR UPDATE` removed) -> "break m6 / PR #12 review 3" fails `[202,202,202,202,202,202]` while the guard line passes (exit 1); reverted

Duplicate check: searched BACKLOG*.md, qa/BUGS.md, open PRs for "r1d" and "burst"; #5164 fixed c76, c92 and pf19b3 only; none.
Docs read: none (no new library API)
Cost: US$0 (live AI off).
## Review
* Round 1 on fc3b21016: Approve; N1 (Nit) the holding session could leak on an error path: fixed in a7fa429d0 (try/finally, stdin error handler, `lock_timeout` 10 s); P1 (Pre-existing) below. Round 2 on a7fa429d0 (diff since fc3b21016 only): Approve, no findings. Review: `qa/reviews/claude-clever-einstein-yb93wb.review.md`. Breaker: not required (no money, permissions or schema).
* Commits after a7fa429d0 change only `qa/reviews/` (records).

Approve line, staged to post once the PR is open (the full head SHA of this branch, whose code is a7fa429d0's):
`Reviewer: Approve <full head SHA>`

## Questions
Question for the tech lead (P1, pre-existing, the reviewer's): the case-row lock is proven only when the six transactions overlap; if the presses reach the count one after another, a build without `FOR UPDATE` could still pass (here the mutation failed it in the 1 run tried). The reviewer's suggested fix (also hold `form_instance` in SHARE) would not work as written: the first insert would wait on it while holding the case lock, so only one press could ever count. My recommendation: a later row, if wanted, with a server-side pause point for tests; not in this flaky fix.
