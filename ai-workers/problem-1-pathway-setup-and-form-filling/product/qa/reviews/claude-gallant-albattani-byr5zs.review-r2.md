# Review round 2 (diff only): PF-4bp-lim (stopping direct Cognito sign-ins), branch claude/gallant-albattani-byr5zs

Head reviewed: ad66ad1c549471a41ed3613147beb45c50522631. Round 1 approved a2a49380dfeef46b2974a1bca35343beef07e5c7 (`claude-gallant-albattani-byr5zs.review.md`).
Scope: only `git diff a2a49380df ad66ad1c54` (REVIEW.md §6, P-277). The diff touches 4 files: `api/src/platform/identity/service.ts` (the Nit 1 fix),
the PR body, the break report and the round-1 review file. Risky PR: it is on the sign-in path (REVIEW.md §5, LR-133).

**1 Important, 0 Nit, 0 Pre-existing**

## What was checked
* `tests/check_pf4bs_sign_in.ts` at ad66ad1c54: **103 passed, 0 failed**. It has no test that makes parallel calls with one door-less token.
* I ran the breaker's own attack script again (`/tmp/claude-0/s/746090054362/scratchpad/brk.mts`, the same harness, which imports the live
  `api/src`) against ad66ad1c54. Result: **91 passed, 1 failed**. At a2a49380df the same script gave 92/0. The one that now fails is B4:
  "30 parallel calls of one direct token: all 401, exactly 1 line". All 30 calls are still 401, but **6 lines** were written instead of 1.
  I used a scratch database only. :4400 was not touched and nothing was committed.
* The PR body's new text is checked against the round-1 review and the break report (see below).

## Round-1 findings
* Nit 1 (the line is lost when its write fails): fixed as asked. The key is now added only after `$transaction` succeeds, so a failed write
  leaves the next call to write the line. But the fix brings in finding 1 below.
* Nit 2 (no line for a locked or closed firm): left, with a reason in the body. A Nit can be left (REVIEW.md §2).
* Pre-existing 3 (the token's Cognito self-service scope): now stated in the "does not do" text and in the Question for the tech lead. This is accurate.

## Findings

1. **Important (a bug the change adds): parallel calls now write more than one `sign_in_refused` line for one sign-in.**
   `api/src/platform/identity/service.ts:154-157`. Bug class: check-then-act race across an `await`. The code is a symptom fix of round-1 Nit 1.
   The root cause is that the de-dup key had to be claimed synchronously **and** given back if the write fails. Only the second half was done.
   Before, `doorlessLines.add(k)` ran before the first `await`. That is why the breaker's B4 held, and the break report says so: "The Set is changed
   synchronously before the first `await` (`service.ts:154-155`)". Now every concurrent call passes `has(k)` before any of them reaches `add(k)`.
   Measured: 30 parallel calls gave 6 lines. The number has no upper limit other than the number of calls in flight during one write.
   This breaks the claim the code comment makes at `service.ts:149-150` and the PR body makes at line 7: "once per sign-in and task however many
   calls the token makes". It also makes the body's Review section (line 38) stale at the head: "30 parallel calls write 1 line" was true at
   a2a49380df but is false at ad66ad1c54.
   Fix: claim the key synchronously and give it back on failure:
   ```ts
   if (!this.doorlessLines.has(k)) {
     this.doorlessLines.add(k);
     while (this.doorlessLines.size > 10_000) this.doorlessLines.delete(this.doorlessLines.values().next().value!);
     try { await this.db.$transaction((tx) => auditStaff(tx, { ... })); }
     catch (e) { this.doorlessLines.delete(k); throw e; }
   }
   ```
   Add a suite line for each case, each one failing first:
   * N parallel calls with one direct token give exactly 1 line (the breaker's B4).
   * An audit write made to fail once leaves no key behind: the next call writes the line.

   Then correct the Review section of the body so it names the fix commit.

## PR body truthfulness (diff only)
* Round-1 counts and runs are stated correctly: 0 Important, 2 Nit and 1 Pre-existing; 103/103; mutation 100/3; breaker 92 checked, 0 failed, no Blocker or Major, 3 minor.
* The answers to Nit 2, Pre-existing 3 and the breaker's m1 and m2 match what the reviewer and breaker wrote. The same-second wording (the
  direct token is refused, then accepted) matches B3, which I ran again and which passed. The list of self-service operations matches.
* The Question for the tech lead is fair, and it raises no new scope: keep the production hold for #6349 until option (b) is done or the scope
  is stripped, and record `origin_jti` to close the same-second gap.
* Not true at the head: "Nit 1 ... fixed in the next commit, the key is added only after the write". It is fixed, but the body says nothing
  about the duplicate lines it brings in, and "30 parallel calls write 1 line" no longer holds. Both are covered by finding 1.

## Journey test
Not applicable: this is a runtime (API) change with no screen, so **there is no score out of 10**. The sign-in journey (password, then code,
then signed in) is covered by the suite's DW8 path on the recorded fake Cognito, which passed (103/103).

## Stopping
This is round 2, and an Important is still open on a risky PR. Under REVIEW.md §6 that is a Block. The tech lead decides what happens next.
A third round needs the line `Lead allows round 3:`. Otherwise a fresh reviewer's verdict goes on a `Fresh reviewer: <verdict> <sha>` line.

Reviewer: Block ad66ad1c549471a41ed3613147beb45c50522631

Verdict: Block ad66ad1c549471a41ed3613147beb45c50522631. To fix: finding 1. Claim the de-dup key synchronously and give it back on a failed
write. Add a suite line for parallel calls and one for a failed write. Correct the Review section of the body.
