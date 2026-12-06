# Review: AUD-2s (R1.97, the audit archive on staging), round 3: diff only

PR expat-ready/xpatready#5338, branch `claude/youthful-wright-eipm07`, head **d62aae820945745f624d907370d8a6e0136cf3d8**.
The tech lead allowed this round on the PR: "Lead allows round 3: the reviewer's diff-only re-review of the capped-archive expiry fix at d62aae820 (Lead 36)".
I read only `git diff 6aae77b1bc..d62aae8209`. I skipped the qa/reviews files except the PR body. This is a risky path (REVIEW.md §5: audit tamper detection, infrastructure).
I checked the change against Lead 36's ruling: "a head counts as expired only when it is past keepDays + 1, the chain's whole folder lists nothing, and no break is open. Production stays unchanged (no keepDays). The residual (someone with bucket delete rights, never the task role) is fine stated in anchor.ts."

**0 Important, 3 Nit, 0 Pre-existing**

## What I ran (US$0, no AWS, never :4400)
* Postgres on 127.0.0.1:54329 was down at first. I ran `product/tools/cloud-setup.sh` (exit 0) to bring it up.
* `tests/check_qa844_chain_anchor.ts` at the head: **65 passed, 0 failed**.
* I ran three mutations of `anchor.ts` in a throwaway worktree at this head. The worktree is now removed, and no tracked file was edited.

| Mutation | Result | Line(s) that fail |
|---|---|---|
| M-e: the folder-empty test removed from `latest()` | 63/2 | "round 2, breaker M1 … hint raised past the head over a back-dated line" and "round 2, breaker m1" |
| M-f: `!broken` removed from `latest()` | 64/1 | "round 2, breaker m1: an open break is never cleared …". Under this mutation the chain is no longer mismatched and the break is cleared. |
| M-g: `expired()` ignores `keepDays` (fires when uncapped) | 64/1 | "Lead 36: on an uncapped archive (production) … still raises audit_chain_break" |

With the code restored, the baseline is 65/0 again.

## Round-2 finding
* **R2-1 (Important, wrong timestamp source): resolved, by the Lead's design ruling.** This is not the migration I suggested; Lead 36 chose the archive's own listing instead, which REVIEW.md §5 allows.
  * **Head rule** (`api/src/platform/audit/chain/anchor.ts:237`): a head counts as expired only when all four of these hold:
    * `hint > 0n`;
    * `!broken`;
    * `expired(key, hint)`, meaning the anchored line is keepDays + 1 days old or more;
    * `(await this.archive!.list(prefix)).length === 0`, meaning the chain's whole folder lists nothing.

    `broken` is `st?.mismatchSeq != null`, passed in at `:181`. This is exactly the ruling.
  * **Why the time source matters less now:** an old line's `at` no longer excuses a missing head on its own. The bucket denies every delete, so only the lifecycle (or a bucket-delete principal, the stated residual) can empty the folder. The case I probed in round 2, a fresh head removed inside its own window, can no longer pass through this gate.
  * **Root cause or symptom:** root cause for heads, within the Lead's design.
  * **Index rule** (`:50-52`): it is stated honestly. Index entries lapse routinely on staging, so the short-index guard holds only in a chain's first keepDays + 1 days, and the head rule is what stops a chain starting afresh. That is the statement my round-2 fix option asked for. The code at `:140-146` is unchanged in this diff, which matches the statement.
  * **Uncapped path: unchanged.**
    * The new `broken` parameter defaults to `false`.
    * The new conditions sit inside the existing `if (top === undefined)` exit. `expired()` returns false before any extra `list` call when `keepDays` is not a number (`:256-257`), so the code falls through to the old `Mismatch` throw at `:241`.
    * M-g proves the production fail line holds.
* **Breaker M1 (round 2), the hint raised over a back-dated line:** fixed. The fail line at `tests/check_qa844_chain_anchor.ts:400-407` raises `anchored_seq` past the head while the older head stays listed. It asserts all of these:
  * `audit_chain_break`;
  * no expiry line;
  * the folder still holds only the old head.

  M-e makes it fail.
* **Breaker m1 (round 2), an open break plus a lapse:** fixed. The fail line at `:409-414` lets every object of the broken chain lapse at t0 + 5 days. It asserts all of these:
  * still `audit_chain_break`;
  * no head expiry;
  * `mismatchSeq` still set.

  M-f makes it fail.
* **The earlier lines still hold:**
  * The inside-window fail line now uses firm A instead of firm B (`:383-389`). Without that change, the past-window pass line would have to clear an open break, which the ruling now forbids.
  * The cap pass line also requires `FIRM_A` to be anchored (`:378`).
  * The uncapped fail line is unchanged.
  * All of them pass at the head.

## Findings (new, inside this diff)
1. **Nit: "the lifecycle, oldest first" is not an S3 guarantee (bug class: unproven premise).**
   * **Where:** `anchor.ts:45`, `:49`; `tests/check_qa844_chain_anchor.ts:390`, `:401`.
   * **The problem:** according to AWS's lifecycle documentation, an expiry date is rounded to the next midnight UTC, and expired objects are queued and removed asynchronously in no stated order. I have not confirmed this here (no AWS call). If it holds, a chain's heads written on the same UTC day become due together and can go in any order. A run that falls between two of those removals can see an older head listed while the hinted head is gone. That raises `audit_chain_break`, and because of `!broken` the break then stays open after the folder empties, until someone clears it by hand.
   * **Why only a Nit:** it fails closed (a loud false alarm, never a silent pass). It affects staging only, and it follows from the design the Lead ruled.
   * **Fix:** reword to "only the lifecycle removes objects there, never before keepDays + 1 days", and state the possible stuck false break. Or raise it with the Lead (see Questions).
2. **Nit: the stated residual leaves out the database owner's timing window (bug class: incomplete stated limit).**
   * **Where:** `anchor.ts:55-56`.
   * **The problem:** once an idle chain's last head lapses, the next run verifies the database's chain from genesis and anchors it. A rewrite made after the lifecycle removal and before that run (runs are 30 minutes apart) is therefore anchored with no break. A rewrite made earlier is caught and paged, and `!broken` keeps it open. This limit comes with any capped archive and needs no bucket rights.
   * **Fix:** add one clause to the "Not covered" sentence.
3. **Nit: stale test label (bug class: test name overclaims).**
   * **Where:** `tests/check_qa844_chain_anchor.ts:395`.
   * **The problem:** the label still says "the mismatch cleared". Since the move to firm A, firm B is never broken before this line, so `mismatchSeq === null` only shows that no break was raised.
   * **Fix:** say "no mismatch recorded".

## Questions (left-out work, P-582)
* For the Lead, about Nit 1: a capped-archive break that lapses stays open forever, by design. Should a false break caused by out-of-order lifecycle removal get a row (a manual-clear runbook line, or a one-run grace before `mismatch_seq` is set when only older heads are listed)? This needs no change in this PR.
* Still open from rounds 1 and 2: the staging-deploy pass line (one `head-*.json`, no `audit_chain_anchor_off` in the staging log) is the founder's step after deploy, and it cannot be proven here.
* Still open from breaker round 2, already noted in the PR: `PLATFORM_ENVIRONMENT=test` accepts a cap of 2 to 366 days in the app. Only CDK pins the cap.

Verdict: Approve d62aae820945745f624d907370d8a6e0136cf3d8
