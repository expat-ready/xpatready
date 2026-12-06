qa: capability R1.117 — Works: 4 of 4 clauses on main 2d653ea7e (after #5379, PF-117 part 3); QA-875 and QA-887 closed

**What and why.** Lead 39 asked for a re-score of R1.117 (our staff administration) now that PF-117 part 3 ([#5379](https://github.com/expat-ready/xpatready/pull/5379): the Staff page, the accept-invite page, the firm's account manager) has merged. Every part is on main, so the row is scored (P-606): **Works**, with clauses 4 of 4 confirmed. Records and one test-only check; no app code.

**Plan.** Walk the capability like a person: j_117 headed under a virtual display, then headless twice on fresh isolated copies. Rerun its suites twice on fresh copies. Probe the API and data underneath, including the QA-887 role path. Retest QA-875 and QA-887, then update CAPABILITIES, clauses, BUGS and BUGS-CLOSED.

**Checks and results** (main `2d653ea7ed33c5c695a48f217dbfd8682ebf86ec`, local PostgreSQL 16, isolated copies only, never :4400):
* `tsx --tsconfig api/tsconfig.json tests/check_pf117_deactivate_handover.ts`: 34 passed, 0 failed (exit 0), twice
* `check_pf117_staff_browser.ts <port> <db>` (#5379, new): 61/61 (exit 0), twice
* `tests/journeys/j_117.ts` (#5379, new): 15/15 (exit 0), twice headless, plus once headed (`HEADED=1 xvfb-run`)
* `check_pf117_invites.ts`: 38/0 (exit 0)
* `tests/qa/qa_r117_api_probe.ts` (new, this PR): 35/35 (exit 0), twice
* `tests/qa/qa_r117_qa875.ts`: 2/2 (exit 0); it was 0/2 on 5 Dec
* `python3 product/tools/clauses.py check`: 303 clauses, 0 problems
* GitHub, main's head: walks [47638906486](https://github.com/expat-ready/xpatready/actions/runs/47638906486) job 146048576090 `walk j_117` success; item-proof [47638906538](https://github.com/expat-ready/xpatready/actions/runs/47638906538) `prove (R1.117)` success

**QA-887 role path** (a role change or deactivation never answers 500): green.
* The suite's skew check passes.
* Probe: a role ended on a grant dated 5 s ahead answers 200 and ends no earlier than it began.
* Probe: two role changes sent at once never answer 500, and no role ends up with two open grants.
* Probe: deactivating someone with a future-dated grant answers 200.
* Probe: bad payloads answer 4xx, and the wrong role answers 403.

**Before and after:** nothing visible changes. The screenshots were looked at (Staff, the handover prompt, Firms); the GitHub walk artifact on run 47638906486 keeps them.

**On the demo:** nothing.

**Cost:** US$0 (live AI off, no model call).

**Risk:** low. Records, plus one qa check that runs only on an isolated copy and refuses :4400.

**How to revert:** revert this PR.

**Questions** (each with my recommendation):
* Question for the tech lead: the API accepts an invite with no roles (201) and a role change to no roles (200), while the Staff page asks for at least one role. PF-4s DW3 designs this ("a staff member with no role holds no key"), so it is not logged as a bug. Recommendation: refuse an invite with no roles in the API too, in the page's words, and keep a role change to no roles.
* Question for the tech lead: the `demo-update` push run on main's head failed ([47638906487](https://github.com/expat-ready/xpatready/actions/runs/47638906487)). It is outside R1.117 and does not hold this verdict. Recommendation: whoever owns the demo has a look.

**Done when:** `qa/CAPABILITIES.md` R1.117 reads Works with the evidence line (main SHA, suite counts, report `product/qa/reports/2026-12-06-capability-R1.117-works.md`), all four clauses are confirmed in `clauses.tsv`, and QA-875 and QA-887 are moved to BUGS-CLOSED.

Duplicate check: no open PR title names R1.117 or PF-117 (all 40 open PRs read, 6 Dec). No new QA number was used; the next free one is QA-899 (open PRs reach QA-898).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiUBn2kSa1z8gJowWo8
