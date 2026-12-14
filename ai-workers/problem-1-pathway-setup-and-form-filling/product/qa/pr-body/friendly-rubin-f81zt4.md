This is a records PR (qa, capability SEC-3). It adds `product/qa/reports/2026-12-14-capability-SEC-3.md` and this body file. It touches no app code.

Duplicate check: read origin/main at 3bc0a01d7 (14 Dec ~00:25Z); no other report for SEC-3 on 14 Dec.

**Verdict: NOT RUN, blocked before the seed.** No load-sec3 dispatch (0 of 3 tries used); no p95 is reported (P-1009).

**Why:**
- Staging has no released combination: deploy run 49183901277, check 6b: "WARN seed: staging holds no released combination".
- `tools/staging-reset.ts` (#6763) runs only as a hand `aws ecs run-task` with the staging account and task role given by hand; no workflow runs it, and this cloud lane has no staging access. It goes to the desk / founder.
- Without the seed, load-sec3 ends `k6 exit 108` again (as runs 49073606147 and 48917925791 did), and two deploys were queued at the time, which its first guard refuses.

**Checked and proven:** the script's profile matches the SEC-3 row (10 firms, 40 virtual staff, 5m ramp, 20m steady; read p95 < 300 ms, write p95 < 600 ms): `sec3-lib.mjs:50-55`, `sec3.k6.js:24,36-43`.

**Questions for the Lead:** who runs the reset (dry run, then real), and should a `staging-reset.yml` dispatch workflow become a row?

**Round 2 (Lead 7):** SE-5b has no PR (search "SE-5": only #6806 records and SE-4's #6901 / #6955); staging's deploy 49183901277 still WARNs "no released combination", so no load run. Local dry run with k6 v1.7.1 (SHA-256 checked): `tests/check_sec3_load.ts` 42 passed, 0 failed; the script refuses any non-staging host (exit 107), so it cannot run in full locally. Waiting on: SE-5b's PR merged → the desk's staging-reset (dry, then real) → check 6b PASS → one load-sec3 dispatch.

Bugs: 0 · 0 · 0 · 0. CAPABILITIES.md unchanged.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKot2H7gzkEeBh7VsCvk
