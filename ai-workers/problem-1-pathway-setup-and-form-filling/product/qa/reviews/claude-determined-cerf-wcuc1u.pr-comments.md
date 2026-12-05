# PR comments for expat-ready/xpatready#5092 (QA-J1, branch claude/determined-cerf-wcuc1u) — Lead 26 pastes and posts these

State (5 Dec): code head 7b26a0cd13a333b7023168424e418220bc16149d (the tech lead's commit applying the lane's first .patch).
The commits after it add only records. NEW: `fast` red on 48a0fc195 (ci-and-lists.mjs, P-376 (3)): nightly.yml:342
`mkdir -p … && cp …` in the walks loop can hide a red. This lane's own line; the fix (one command per line) is a .github edit,
so it is the new claude-determined-cerf-wcuc1u.patch (replacing the applied one): `git apply` it. ci-and-lists.mjs: 1 hidden
red now, none with the patch; yaml parses. After it is applied, the Approve line below needs one diff-only re-review of
that 3-line change (or the Lead's judgement that a line split needs none). Lead 26: no ready, label or merge by the lane; the founder merges.

Comment 1 (the review line; round 5 asked for by Lead 26 on #5092, 5 Dec 11:0x IST: "re-run your review diff-only on 7b26a0cd13 (one round)"):

Reviewer: Approve 7b26a0cd13a333b7023168424e418220bc16149d

(Rounds: 1 Changes ea731b37d (overwrite on re-run; previous night counted any run) -> fixed 8013f6ba7; 2 Approve 8013f6ba7;
3 Approve 448cd940d (Lead 26's "no journey yet" ruling); 4 Changes df9b6fce4 (W18 vacuous) -> fixed 81e942722 (W18a);
5 Approve 7b26a0cd1, diff 448cd940d..7b26a0cd1 only, 0 Important, 1 Nit. Mutations checked in round 5: yet=[] default,
NO_JOURNEY_YET emptied, a row added to it -> W18a FAIL; HELD ignored in walkVerdict -> T23 FAIL.)

Comment 2 (checks on 7b26a0cd1): `check_walk_plan.ts` 19/0; `walk-plan.mjs selftest` PASS T1-T26; `check-select-suites.sh`
101/0 (nightly.yml selects the smoke set, check_pf8r_nightly_job.ts and check_walk_plan.ts); tsc on check_walk_plan.ts
against walk-plan.d.mts: no errors; earlier on this code: `typecheck.mjs` no new errors, `check-queue-rules.py` 107/0,
`check-gate-b.mjs` 236/0. Claude Approvals red by its rule 2 (a person merges nightly.yml): expected.

Comment 3 (Copilot's review 6200585855, all three answered): d.mts declarations (types red) fixed in 0d8ae5bf3; a HELD step
is FAIL (held), never PASS (P-405), in 0d8ae5bf3; the batch timeout (each walk `timeout 15m`, job 330 min) in 7b26a0cd1.

Comment 4 (open Nits and questions, for a follow-up row; none blocks):
1. A walk cut off by `timeout` gets SIGTERM; walk.mjs has no SIGTERM handler, so its isolated copy (server, browser) is not
   stopped and runs on for the rest of the batch (memory and CPU only; each walk has its own copy and port). Fix: a
   process.on("SIGTERM") in walk.mjs that stops the copy, or timeout on a process group.
2. Question for the tech lead: j_91 (R1.91, Partial today) prints a HELD line outside walks-stripe.yml; if qa marks R1.91
   Works, its nightly walk is FAIL (held) every night (P-405) and turns red-twice. Decide before then (walk it in
   walks-stripe.yml, or a ruling like "no journey yet").
3. previous-night's 12-36 h age is measured at report time (a ~20 h late schedule shows red-twice a night late, never lost).
4. Pre-existing: nightly's `cache: npm` (CodeQL cache-poisoning class, #2133), a row for nightly as a whole.

Hand-over: final PR body for this head: claude-determined-cerf-wcuc1u.pr-body.md (pr-body-check PASS). After the founder's
merge, the Lead or desk dispatches one nightly run (not this lane).
