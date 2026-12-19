# CS-98d part 2 (R1.98): fresh review of the whole part

* **Reviewer:** a fresh reviewer (REVIEW.md §6). The two earlier rounds are spent, the second ended Block, and no tech lead could be reached from this cloud session to allow a round 3. This reviewer had no earlier round on this PR.
* **Head:** `14bb170f8ef567c2cb068323ba1b56e404151f5b` on `claude/runtime-cs98d-after`.
* **Scope:** the whole part, `git diff 64319841..14bb170f` (the base is PR 1, approved separately). The earlier verdicts were not used as an anchor.
* **API only:** there is no screen, so the screen-review and journey-test skills have nothing to walk. No journey score is given (not applicable).
* **Risky path (§5)?** No. Nothing touches money (the fee line is not built: questions-pr2.md), the schema, a migration, CI or a merge rule. Every route uses a key that already exists.

**2 Important, 2 Nit, 0 Pre-existing**

## What was run
* **The check:** `tests/check_cs98d_lmia_decision.ts 4431 xr_studio_rt_cs98d` passed **73/73**.
* **The probes:** a scratch copy of the same check with extra steps appended after its last step, kept outside the repository at `/tmp/claude-0/s/629386668569/scratchpad/probe.mts`. Each probe run also passed the 73 original steps. The probes left a few extra rows in the isolated database `xr_studio_rt_cs98d`: an extra link, and one refused file reopened and closed again. The check does not depend on those rows.

## Important

**I1. A reused idempotency key links a file that belongs to a different earlier file**
* **Where:** `api/src/case-delivery/corporate/after.ts:258-269`.
* **Bug class:** idempotency key not scoped to its operation.
* **What happens:** a key the caller supplies goes straight to `openFile`. `openFile` replays any LMIA file of the same client that holds that key (`setup.ts:213`), and createCase's request fingerprint covers only the combination, the client and the principal. The guard against a reused key (`after.ts:263`, `IDEMPOTENCY_KEY_REUSED`) compares only some job fields. It never checks which earlier file the replayed file re-applies.
* **Probe:**
  * File N was opened as the re-application of J with key `reapply-<run>-1`.
  * A Re-apply from a different refused file H, with the same key and N's wage and duties, answered **201 `created:false` with N** and wrote a second link from N to H. N's read now lists `reapplicationOf: [J, H]`, and an audit line says "Re-application of H".
  * A Re-apply from N itself with that key answered **500**: the database refused a link from N to N (check constraint `corp_case_link_facts`). It should have been a plain 409.
* **Fix:**
  * Give each earlier file its own key space: pass `reapply:${old.c.id}:${b.idempotencyKey}` to `openFile`.
  * Or, when the replay did not create a file, refuse with 409 `IDEMPOTENCY_KEY_REUSED` in two cases: the replayed file is the earlier file itself, or it already has a `REAPPLICATION_OF` link to a different file.
  * While there, widen the field list at line 263 to cover `combinationId`, `hoursPerWeek`, `wageCurrency` and `overtimeRule`.
  * Add a failing check: the same key from a second refused file gives 409 and writes no link.

**I2. A refused or withdrawn file that was ever reopened can never be re-applied from, even after it is closed again**
* **Where:** `api/src/case-delivery/corporate/after.ts:222-223`.
* **Bug class:** checks the file's history instead of its current state.
* **What happens:** `reapplyReason` refuses whenever any `case.reopened` event comes after the refusal or withdrawal, whether or not the file is open now. The fix for the earlier break finding S2 meant "while it is live again", but the code reads "if it was ever reopened".
* **Probe:**
  * A refused file was reopened (200) and closed again (200). Its status was `CLOSED`, and its decision panel showed `withdraw:false`, because a decided file cannot be withdrawn.
  * Re-apply answered **409 `NOT_REAPPLICABLE`**: "This file was reopened after its refusal or withdrawal, so it is live again: carry on in it, or withdraw it first."
  * The file is not live, and withdrawing is not possible. AG-17-41 (Re-apply after a refusal) is a dead end for that file.
* **Fix:**
  * Refuse only while the file is open: pass `c.status` into `reapplyReason`. A refusal or withdrawal closes the file, so `OPEN` after one means it was reopened.
  * Or compare the latest `case.reopened` with the latest `case.closed`.
  * Add a pass check: refused, reopened, closed, then Re-apply gives 201.

## Nit
* **N1:** `after.ts:239` (wording). The refusal appends "This file has none." to every reason. After the reopened reason the sentence reads wrong (the check's own output shows "…withdraw it first. This file has none."). Put the suffix only on the "follows a refusal or a withdrawal" reason.
* **N2:** `after.ts:130` (dead condition). `today > want.day` can never be true: `planOf` keeps only reminders with `r.on >= today` (`after.ts:85`). Drop the condition, or say in a comment that it is a second guard.

## Checked and sound
* **Re-apply without a key**
  * A retry, or a second click while the re-application is open, answers that file (check 71).
  * After a crash before the link, the retry replays the same default key and links once (check 70; the opening's key and the link are written in separate transactions).
  * Once every re-application is closed, the count moves the default key on, and a later Re-apply opens a new file (check 72).
  * The count is sound: when no re-application is live, every linked file is closed, so `closed + 1` is always above every default key already used.
  * Two keyless requests at once compute the same key. The firm-unique key on `runtime_case` (`cases.prisma:143`) and createCase's replay keep it to one file, and the link transaction locks the new file's row and checks for the link before writing it.
* **ValidityReminders**
  * **Stale checks:** the key carries the decision id, the end date and the run minute, and the job sends only while today's plan still holds that exact key (open file, same decision, same end date). Covered by checks 61 to 64.
  * **Firm:** `firmScope` plus `withFirm`, the case looked up inside the firm, and staff looked up within the firm (check 62).
  * **Dates:** the clock runs from the decision date, and its length comes from the validity row current on that date (`after-checks.ts:55`). A Sample row arms no reminder (check 60). Two different current rows give "not known".
  * **The arm call** after the decision always finds `out.decision` in both of `decide`'s return paths (`decision.ts:214`, `:258`), and a failure is logged without undoing the decision.
* **The NO_CHANNEL_ACTIVE fingerprint**
  * It is taken from the missing requirements and each one's latest end date, never from the message.
  * An acknowledgement holds while the same lapse lasts. Posting again and then ending again gives a new fingerprint (checks 54 and 55).
  * A channel with no end date is left out of "latest end" (`|| null`), which is right.
* **Firm walls and keys**
  * Every route goes through `locked()`, which checks `caseScopeWhere` plus `firmId` and answers 404 for another firm (checks 50 and 67).
  * The keys are agent/case:show, agent/case:submit and agent/case:create, all existing ones. The census entry is SETS_FIRM, count 15.
* **PR 1 behaviour**
  * `decision.ts` and `setup.ts` are not touched. Neither the decision nor the step logic reads warnings, so the new MAJOR blocks nothing in PR 1.
  * The Set-up warnings item filters out `AFTER_CODES`.
  * The only visible change to an existing item: "Answer the officer" reads Done once the decision is recorded, as the row intends.
  * The PR 1 checks (1 to 44) still pass.

## Questions (questions-pr2.md)
* **Questions 1 to 3 are right to wait.** The brief says "if a migration is needed, stop and ask". The fee table and the refusal's root cause each need a migration, and a ClientMoneyPort interface is in another lane's shared file. Questions 4 to 6 are well bounded and recommend a way forward.
* **Left out and not yet listed (P-582):** if the arm call fails after an approval (`after.ts:279`, logged only), nothing arms the reminders again later. The recruitment reminders have a sweep; these do not. Add a line to questions-pr2.md, or a register row, so the tech lead can decide whether a repair sweep is needed.

Fresh reviewer: Changes 14bb170f8ef567c2cb068323ba1b56e404151f5b

## Confirmation (1cab9258)
Diff only: `git diff 14bb170f..1cab9258` (after.ts, the check, questions-pr2.md). **0 Important open, 0 new findings.**

* **The check** passed **75/75** on :4431 / `xr_studio_rt_cs98d`.
* **I1 is fixed, at the root cause.**
  * **The key:** a caller's key is now scoped to the earlier file, `reapply:<earlier id>:<sha256 first 40 hex>` (`after.ts`, the `key` line). It can no longer replay a file opened from another earlier file.
  * **Live re-application:** while a re-application is open, it is the answer whatever the key. Other job details give 409 `REAPPLICATION_OPEN`. The compared fields now include `wageCurrency`, `hoursPerWeek`, `overtimeRule` and `combinationId`.
  * **New fail check:** J's key sent from H does not answer N, and N gets no link to H.
  * **My earlier probe, re-run:** Re-apply from N with N's own key.
    * Before: 500 (a link from N to itself).
    * Now: 201 with a new file and no self-link (0 rows).
    * Retried with the same key: the same file, `created:false`, one link to N.
* **I2 is fixed, at the root cause.** `reapplyReason` refuses a reopened file only while its status is `OPEN`. The new pass check covers refused, closed, reopened (409), closed again, then Re-apply (201, one link).
* **N1 is fixed.** The reason is now one sentence.
* **N2 is left as a defensive check:** a job queued under an older plan whose day has passed. Accepted.
* **The questions gap is closed.** questions-pr2.md now carries the line about re-arming the reminders after a failed arm.
* **No regression.** Without a key, the crash-before-link replay still uses the default key on an unlinked file (check 70 passes). A later Re-apply after the first is closed still opens a new file (check 72 passes).

Fresh reviewer: Approve 1cab9258d9af04c060d3e2632aa4d3a5d8e9a865

## Round fresh-2 at 447f3a6f (19 Dec 2026)

**1 Important, 1 Nit, 0 Pre-existing**

A fresh whole-head review under REVIEW.md §6, after the round limit. Scope: `git diff 64319841..447f3a6f`. The new parts since the Approve on 1cab9258 are 1fdb3eed32 and 447f3a6f: the refusal's root cause (one migration and a PUT route), the government fee line shown as "not known", and `ClientMoneyFeeOfferPort` with its fake and contract. They were checked against the tech lead's `answers-pr2.md` and brief `2026-12-19-2.md` (both on `origin/lead/2026-12-18-l21b`). This is a risky PR (schema and migration, a money port), so REVIEW.md §5 applies.

**Evidence**
* Isolated copy `rv_cs98d` on :4441 / `xr_studio_rv_cs98d`, stopped afterwards.
  * `check_cs98d_lmia_decision`: 88/88, contract 3 of 3 cases (the committed check at 447f3a6f).
  * `check_cs98b_lmia_setup`: 49/49.
  * `check_cs98c_recruitment`: 55/55.
  * `check_cs98c_reminders`: 19/19.
  * `check_csc1_close`: 55 passed, 0 failed.
  * `check_csw3_firm_scope`: every census line PASS (88 files, 15 SETS_FIRM). Its Sample-firm setup lines failed 409 on this copy after the other suites ran on it. That is not caused by this diff: no file the diff touches opens Sample cases. The builder reports 166/166 on its own copy.
* Note: during this review, the shared working tree picked up uncommitted builder edits (breaker R3: `after.ts`, `client-money.ts`, the contract, the check). Those edits were not reviewed. Every finding below is against the commit 447f3a6f only.

**Checked and sound**
* **Firm scope.** `PUT …/refusal-root-cause` goes through `locked()`, which runs `for update` on `runtime_case` with the firm, then `caseScopeWhere` and `ctx.firmId`. Firm B gets 404 and nothing is stored (check at `tests/check_cs98d_lmia_decision.ts:454`).
* **Permission key.** The key is `agent/case:record-decision`, an existing key. A Case Officer gets 403.
* **Only codes from the file's pinned release.** `refsOf(f.rules, "REFUSAL_ROOT_CAUSE", today)` reads the file's pinned rules and only that list. A code not on it is 422 `UNKNOWN_ROOT_CAUSE`, and nothing is stored.
* **Only on a refused file.** No decision is 409 `NOT_REFUSED`, nothing stored. An approved file is also 409 `NOT_REFUSED`. Part 1 allows one decision per file (`ALREADY_DECIDED`, `decision.ts:219`), so a stored cause can never end up on an approved file. The decision read happens under the same row lock that `decision.ts:131` takes, so there is no stale read.
* **Audit.** One audit line, `lmia_file.refusal_root_cause.recorded`, written in the same transaction, with from and to. The route calls `recomputeStep`.
* **Migration.** One `ADD COLUMN … TEXT`, nullable, no backfill, no constraint, so it is additive. Its stamp, 20261219120000, is later than main's newest (`origin/main`: 20261217130100). The schema line matches the column.
* **The port changes nothing existing.** `ports/client-money.ts` has +40 lines and no other line changed. The new interface sits beside `ClientMoneyPort`. The fake is never bound in the app.
  * The fake's keys are per firm. Replay returns the same `lineId`. The same key with another offer is `KEY_REUSED`. Another firm's company is `NOT_FOUND`. A bad offer is `INVALID`, never thrown.
  * The contract proves `kind === "GOVERNMENT_FEE"`, `ratePpm === 0`, `taxMinor === 0`, and that the amount is quantity × unit. The type pins `ratePpm: 0; taxMinor: 0`.
* **The fee line.** It has no amount (`unitMinor`, `amountMinor` and `currency` are all null). With no adapter bound it reads "Not on an invoice: …". With the fake bound it reads "Not offered: the amount is not known.", and the fake records 0 lines. So no success is shown that did not happen (answer 2).
* **No uncited number in code.** The fee has no amount. The only numbers are validation bounds (quantity ≤ 100 000, description ≤ 500), not immigration values, and the test fixture's 12 345 labelled "Test fixture".
* **Acceptance.** The row's line "the fee line uses the release's value … and bills the employer" is not met. That is the tech lead's option (c), and the PR body names it under "Not met yet", together with answers 5 and 6.

**Important**

1. **The closed-file refusal is claimed but no test proves it.** Bug class: claim not proved by a test (missing fail test).
   * `after.ts:227` refuses a closed file with 409 `CASE_CLOSED`. `after.ts:208` also sets `can.recordRootCause` to false on a closed file.
   * The PR body (`pr2-body-draft.md:34`, "A closed file is 409 `CASE_CLOSED`") and the brief's check list both name this.
   * No check closes a refused file and then sends the PUT. Delete line 227 and all 88 checks still pass. A refused file is closed through the case's own close route, which is the normal path after a refusal, so this is the case most likely to happen.
   * Fix: after the record or clear checks (around `check_cs98d_lmia_decision.ts:467`), close M3 through the close route, then:
     * PUT `{code:"rc.ads"}` and expect 409 `CASE_CLOSED`;
     * expect the stored `refusal_root_cause_ref` unchanged;
     * expect no new `lmia_file.refusal_root_cause.recorded` audit line;
     * expect `GET …/after` to read `can.recordRootCause === false`.

**Nit**

1. **A PUT that changes nothing still writes.** Bug class: audit line for a no-op. At `after.ts:233-235`, sending the code already stored, or null on a file with no cause, still updates the row and writes an audit line, for example "Refusal root cause cleared" when nothing was set. Fix: when `was === b.code`, return the current state with no update and no audit line. An uncommitted edit in the working tree (breaker R3-m2) appears to do this. It is not part of 447f3a6f.

**Questions (P-582, left-out work)**
* None new. The fee amount, "Fee: awaiting request", the officer-contact task and the reminder re-arm sweep are already named in the PR body as follow-up rows.

Verdict: Changes 447f3a6f936ba7073c85db7bcf30805704b62fc7

Fresh reviewer: Changes 447f3a6f936ba7073c85db7bcf30805704b62fc7

**Builder's answers (round fresh-2):** I1 → test added (a closed refused file: 409 CASE_CLOSED, cause unchanged, no audit line, no action offered); mutation red. N1 → fixed (no write and no audit line when nothing changes), with a test. Fixed in 3227a86455.

## Round fresh-2b at 3227a86455 (19 Dec 2026)

**0 Important, 0 Nit, 0 Pre-existing.** Diff only: `git diff 447f3a6f..3227a86455` (REVIEW.md §6, round 2 of the fresh count). It changes `after.ts`, `client-money.ts`, the fee-offer contract and the check.

**Evidence**
* Isolated copy `rv_cs98d` on :4441 / `xr_studio_rv_cs98d`, at a clean tree on 63185ed8 (same code as 3227a86455). The copy was stopped afterwards.
* `check_cs98d_lmia_decision`: **92/92**. The contract passes **4 of 4** cases.
* I did not rerun the typecheck; it needs 12 GB. The builder reports that `npm run -s typecheck` finds no new errors.

**Earlier findings**
* **I1 is fixed.** Bug class: missing fail test. This fixes the root cause, which was a test gap.
  * The new check closes the refused file M3 through the case close route, and asserts the close answered 200.
  * It then sends a PUT with `rc.ads` and proves all of these:
    * the answer is 409 `CASE_CLOSED`;
    * the stored cause is still `rc.wage`;
    * no new audit line was written;
    * `GET …/after` reads `can.recordRootCause === false`.
  * Removing `after.ts:227` now fails this check. The builder's mutation run reports 89/92 for that and the description mutation together.
* **N1 is fixed.** At `after.ts:233`, when `was === b.code` the route returns the current state with `unchanged: true`. It writes no update and no audit line. That return comes after the closed-file, refused-file and code checks, so it skips none of them. The new check proves no second audit line is written (breaker R3-m2).

**The breaker's two other items (R3-m5, R3-m6)**
* **R3-m5:** `can.recordRootCause` is now also false when the release has no root-cause list. A check proves this on file J (open, refused, no list): no choices, no action offered, and a code is answered 422.
* **R3-m6:** the fee-offer description now refuses C1 controls, bidi controls, lone surrogates and text with nothing visible, like `LineIn` does. A fourth contract case proves each of these is refused `INVALID`, never thrown.
* Neither change touches anything outside the new port's own schema and the root-cause route.

**Commit 63185ed8 changes no code.** `git diff --stat 3227a86455..63185ed8` touches only `break-report.md`, `fresh-review-pr2.md` and `pr2-body-draft.md`, all under `product/screens/CS-98d/`.

Verdict: Approve 3227a86455f71c867822f65d9bfe0c033df84cef

Fresh reviewer: Approve 3227a86455f71c867822f65d9bfe0c033df84cef
