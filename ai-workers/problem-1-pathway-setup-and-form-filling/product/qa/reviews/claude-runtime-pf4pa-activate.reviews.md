# Reviews: branch claude/runtime-pf4pa-activate (PF-4pa part 1, R1.62, client portal activation)

| Round | Reviewed | Scope | Verdict | Findings |
|---|---|---|---|---|
| 1 | 6b9db9be2 | whole change (reviewer + screen-breaker) | Changes | breaker m1-m4, one review nit; all fixed in 9d35ee537, each with a test |
| 2 | 0ebca492999466fd1edb6b74891c13cd5a4f2b24 | diff 6b9db9be2..9d35ee537 (head = that + a pure merge of main) | **Approve** | 0 Important; Nit 1 the `BLANK` comment at activation.ts:43 says blanks do not count, `.min(12)` counts them; Nit 2 the two race tests sleep 1000 ms instead of polling `pg_locks`. Both deferred to part 2 (a push would reopen review) |
| 2a | a4ce649046a3d27287e2476fc3f8927c86020a95 | diff 0ebca4929..a4ce64904 (one records file, `qa/reviews/claude-runtime-pf4pa-activate.pr-body.md`; no product code, tests, schema or migration) | **Approve** | none; no secret, token, name or email in the file; its claims (migration folder, 52 checks, round history, cited lines) match the branch |

Checks on 0ebca4929 (the product code is unchanged since): `check_pf4pa_activation.ts` 52/0, `check_pf4p_client_identity.ts` 67/0, `graph.mjs --check` exit 0, `count-any.mjs` 415 = base; 4 mutations each red.

This file and the PR body file are records only: the product-code verdict is round 2's; this commit adds no product code.

Hand-over: the draft PR is not open (refused on 2 Dec: auto mode classifier, [Undermining Oversight]); once AGENTS.md rule 1's clarification is on main, the lane retries opening it from `claude-runtime-pf4pa-activate.pr-body.md`, then posts `Reviewer: Approve <head sha>` and marks it ready on green checks.
