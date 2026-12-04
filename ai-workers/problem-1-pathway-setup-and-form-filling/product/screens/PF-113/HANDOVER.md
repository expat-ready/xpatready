# PF-113 part 1: hand-over (runtime lane, 3 Dec 2026)

**Where it is.** PR expat-ready/xpatready#4657 (branch `claude/runtime-pf113-maint`). Head after this file: see `git log -1 origin/claude/runtime-pf113-maint`; the code head is 945a42206 (records only after it).

**Done this session.** Option C (Lead 5, 3 Dec): the first read has the 1 s limit again; until a process has read the maintenance state once the guard answers 503 `MAINTENANCE_MODE`, `Retry-After: 5` (`UNKNOWN` in `state.ts`, `UNKNOWN_RETRY_S` in `guard.ts`), and the next request asks again; once read, a failed read keeps the last value. Fail tests: MM6 `hang0`, `late`, `fresh0`/`retry`, the guard alone on an unknown state. Suite 26/26. Mutations re-run at 9f5c1048e (results in `pr-body.md`, runner in `mutations.md`, indexes 0-33): every MM6 mutation exits 1 except 12 ("no time limit on any read"), which hangs the suite (killed at 300 s; the `order` and `steady` cases are not capped at 1 s; a later tidy-up could cap them).

**Reviews.** Reviewer agent: Approve 4e19fefa3 (2 Nits, both answered by option C and the records); Approve 945a42206 (1 Nit, records: fixed in this commit). Claude Code Review did NOT run on 9f5c1048e or 945a42206: "your organization's extra usage balance is too low". So Claude Approvals rules 3 and 4 block until someone adds credits and a person with write access comments `@claude review`; rule 6 (`.mergify.yml`) needs a person to merge by hand anyway.

**Not done / blocked.** PR comments from this session are refused, so the new head was reported to the Lead in chat, not on #4657. The live PR body is the Lead's paste; the records copy is `qa/reviews/claude-runtime-pf113-maint.pr-body.md` (pr-body-check PASS with label `size: exception`, 1050 lines).

**Next step.** Founder/Lead: credits + `@claude review`, then merge by hand. Part 2 (console page, indicator, firm maintenance page): concept only after #4657 merges; the Lead reads it.

Local note: Postgres 127.0.0.1:54329 often stops after a container restart: `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lane.sh setup`.

## Update, Lead 6 (3 Dec, 10:2x IST)

* `.mergify.yml` edit reverted (#4709: a shared migration needs no slot); main merged clean; `migration-slots.py check` PASS; suite 26/26 at 6361d0191; pr-body-check PASS. After this: Claude Code Review (org budget; the Lead comments `@claude review`), then the queue; no founder merge.
* The hand-over comment on #4657 was refused for this session (permission denied on the comment call); this section stands in for it. Next: part 2 (banner/indicator) concept after merge.

## Part 2 build: hand-over (screens lane, 4 Dec, before the 11:30 IST account switch)

**Where it is.** PR expat-ready/xpatready#4873 (branch `claude/sharp-wright-8a7h6f`, draft). The app code head is c53b0d7b77; everything after it is records only.

**Reviews.** Reviewer (Opus, fresh context): Changes on 17badbb600 → Approve 0d608f2563 (posted by Lead 15) → round 3 allowed by Lead 15 (diff since b52ea6506f) → **Approve f276a810cf27a5472b719e33a8add47e112402f2** (`review.md`, round 3). Breaker: 2 Important in round 1, 1 in round 2 (R2-I1, the hung check), all fixed; round 3: 0 Important, R3-m1 Minor (`break-report.md`).

**Checks.** `tests/check_pf113_maintenance_browser.ts` 26/26, `check_pf113_maintenance_web.ts` 13/13, `check_pf113_maintenance.ts` 40/40 (isolated copies, live AI off). ci and studio-lint green on every head. `run-suites.sh --changed` did not complete (it selected every browser suite; 50-minute limit).

**Lead 15's answers (#4873).** j_113: qa writes it; no "Completes:" line here, R1.113 completes with qa's j_113 PR after #4886 and this merge. contract.ts outside the Touch list: accepted. Docs sources: noted, no change. Minors m3, m5, R3-m1: follow-ups.

**Next step.** Someone with write access posts `Reviewer: Approve f276a810cf27a5472b719e33a8add47e112402f2` on #4873 (comments are refused for this session), marks it ready and lets the queue take it. Then qa writes j_113.

## Merge of main: hand-over (screens lane, 4 Dec, new account canary)

origin/main merged (e8c42476c6328200abbde7ea8c7430286f3d8db5); the console-routes conflicts resolved and the one test the merge broke fixed; all four suites pass on isolated copies (13/13, 40/40, 26/26, 11/11); reviewer round 4 Approve on e8c42476c6 (2 Nits, follow-ups). PR comments are refused for this session: the lines to post (the Lead's round 4 line, then the Reviewer line, then the hand-over) are in `qa/reviews/claude-sharp-wright-8a7h6f.pr-comments.md`. Not marked ready: that waits for the founder's ruling.
