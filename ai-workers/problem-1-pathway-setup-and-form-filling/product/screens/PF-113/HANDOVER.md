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
