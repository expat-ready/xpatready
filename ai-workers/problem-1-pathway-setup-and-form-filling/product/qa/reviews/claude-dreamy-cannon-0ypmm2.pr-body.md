Title: runtime: AG1-LEAVER-LOCK — the later hand-over re-checks its sender under the firm's lock

## Explainer
What changed: `POST /api/platform/staff/:id/hand-over` (a deactivated person's open work, handed over later) now checks, inside its transaction and under the firm's row lock, that the person sending it is still active, still signed in and still holds the same roles, exactly as every other staff change does. A sender deactivated after the guard read them is refused 401 and nothing moves.
Why: BACKLOG row AG1-LEAVER-LOCK (runtime), from #6764 break m2: `WorkHandover.handOver` opened its own `$transaction` and so skipped `inFirm`'s under-lock actor re-check. The row is only in records PR #6784; the spec in the founder desk's start message stands in for it.
What could break: every staff change's lock (PF-6 `inFirm`) now runs through one shared helper, `identity/actor-lock.ts`, moved word for word; the hand-over now also answers 409 ROLES_CHANGED when the sender's roles changed mid-request.

## Stacked on #6764
WorkHandover exists only on #6764 (`claude/runtime-ag1-leaver`, approved, not yet merged), so this branch starts from it. Until #6764 merges, this PR's diff against main shows #6764's files too; this row's own change is the last commit (3 files plus the new helper). I label this PR only after #6764 has merged.

## Plan
1. Move `inFirm`'s lock and actor re-check (status ACTIVE, no session revoked since sign-in, roles unchanged) to `identity/actor-lock.ts` `lockFirmAsActor(tx, actor)`; `inFirm` calls it (no behaviour change).
2. `WorkHandover.handOver` calls it first in its transaction, in place of its bare firm lock.
3. Test L11 in `tests/check_ag1_leaver_handover.ts`.

## Done when (this row); stop after 3 tries on any one failing check
Done when: `tests/check_ag1_leaver_handover.ts` L11 — an Admin deactivated between the guard's read and the hand-over (a module's `prepare`, which runs after the guard and before the lock) is refused 401 SESSION_REVOKED, the leaver's lead stays theirs and no module applied (and the same for a sender demoted, 409 ROLES_CHANGED, or signed out everywhere, 401) — passes, and the whole AG1-LEAVER suite still passes.

Mutation: platform/identity/work-handover.ts handOver without lockFirmAsActor -> the three L11 fail checks (deactivated, demoted, signed out) fail (status 200; 96 PASS, 3 FAIL)

## Checks
* `tests/check_ag1_leaver_handover.ts`: 99 PASS, 0 FAIL (exit 0); with the mutation above 96 PASS, 3 FAIL.
* Suites of the shared lock (`inFirm`, scratch databases): PF-117 deactivate hand-over 34/0, PF-27 lock 28/0, AG11-DEACT 13/0, TK5 task hand-over 12/0 (exit 0 each); PF-4 identity on an isolated copy (:4541) 121/121 (exit 0).
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.
* `run-suites.sh --changed origin/main..HEAD` selected every suite (#6764's shared files are in that range), so the suites of the touched files were run by their usage lines above; the PR's check runs the rest.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, main's code (`lockFirmAsActor`, `AG1-LEAVER-LOCK`) and open PRs; only records PR #6784 (the row itself); none.
Docs read: none (no new library API)

On the demo: nothing visible; the staff panel's "Hand over their work" behaves as before for an active sender.
Cost: US$0 (live AI off). Context share: about 15%.

## Review round 1 (271a47a420da05abe3e5a5723b12e580d647f8bf): reviewer Approve (1 Nit), breaker Approve (2 Minor, 17 attacks held)
Reports: `product/screens/AG1-LEAVER/review-lock.md`, `break-report-lock.md`.
* Reviewer N1 / breaker m2 (only the deactivated case tested; L11 accepted 403 too): fixed in the next commit. L11 now also covers a sender demoted mid-request (409 ROLES_CHANGED) and one signed out everywhere (401 SESSION_REVOKED), pins 401, and fails loudly if the mid-request change itself did not happen (prepareWork swallows errors).
* Breaker m1 (`prepareWork`'s calendar read runs before the re-check, so a refused sender still causes one receiver calendar read): kept. It predates this PR (fresh-review I1 put the outside reads before the transaction on purpose, so no outside call is made under the firm lock), PF-6 deactivate has the same order, nothing reaches the sender and the read is discarded. Moving the re-check before it would need a second transaction; not in this row's scope.
* Reviewer questions (other firm-lock takers without the actor re-check: billing plan change, terms): outside this row; a possible row for the tech lead.

## Questions
None.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouvYPxzGDvXsjBmLAd
