# Review: PF-19mi-2b (R1.52 connected mailbox; runtime, no screen), round 1

1 Important, 2 Nit, 0 Pre-existing

Head reviewed: `5f35f3dc0dec44156cb5d433c4573aa612173850` (branch `claude/optimistic-cerf-5gw2oq`, local commits), diff `origin/main` (`da282c49d3`)..head.
Risky PR (REVIEW.md §5): yes. It changes a permission: who may answer a filed email. Every Important must be fixed, or resolved with a one-line reason, before Approve.
Journey test: not applicable. The change has no screen, and the reply route is not reachable from the demo yet (PR body: "On the demo: nothing visible"). No journey score is given.

## What was checked
* **`visible` against the reads.** `matcher.ts:56-69` matches the record-level rule of `Leads.visible` (`leads.ts:111-121`: `visibilityOf` + `sees`, with an owner who is not ACTIVE treated as unassigned) and of `Prospects.seer` (`prospects.ts:146-149`: `seesAll || owner === staffId`, no active check). The staff lookup is firm-scoped. The `common.ts` change only narrows the parameter types, so behaviour is unchanged. See Nit 1 for the route key the reads also require.
* **Fail-closed.** A `filedKind` that no module answers for, or that is null → `ownerOf` null → 404 (`reply.ts:97-100`). A kind other than lead or prospect, a missing lead or a missing prospect → false. An error inside `visible` → 500, so nothing is sent.
* **Order of 404 vs 403/409.** Unfiled-and-not-yours → 404, then not-visible → 404, then the live-row lookup and `mayUse` (403 colleague / 403 no key / 409). So someone who cannot see the record always gets the plain 404. A 403 for a colleague's mailbox is only reachable by someone who can see the record (same as before). A wrong firm → 404 at the first read.
* **The `+tag` rule.** `untaggedAddress` (`ports/messages.ts:97-100`) only strips when `0 < plus < lastIndexOf("@")`. A leading `+` and a `+` in the domain add nothing, and `a+b+c@x` becomes `a@x`. `mailboxGateAddresses` (`:101-105`) normalises each address, removes duplicates and leaves out the To itself, which the main decision covers. Both gate calls use it: at write (`send/messages.ts:138`) and in the worker (`:298`, with `rendered.to`, already checked equal to `row.address` at `:297`). `ccGate` no longer normalises, but its only two callers pass lists that are already normalised. `fakeMessages` follows the same rule.
* **`storedRecipients`** (`send/messages.ts:218-232`). It is firm-scoped and checks the UUID, the file hash against `rendered_hash`, `outboxId`, `firmId`, the type of `to` and that `mailbox.cc` is an array. A JSON parse error → null → falls back to the old answer. The stored Cc is already normalised and deduplicated (`render`, `ports/messages.ts:189`).
* **`liveMailbox` in the worker** (`adapter.ts:30-35`, used at `:49`). Both reads are inside `firmScope(firmId, …)`. The fallback row must have the same address and the same owner (`ownerStaffId: null` matches firm mailboxes only). Tokens are opened and re-sealed under the live row's id. A row that is not CONNECTED or has no credential → NOT_CONNECTED, as before.
* **Leftovers.** To and Cc are folded with `",\r\n "`. `MessageIdHeader` is capped at 985: 13 + 985 = 998. It is used only on the send side (`reply.ts:115-117` filters with `safeParse`), so a longer id on an incoming parent is dropped from the headers rather than failing the reply. `removeCc` max is 1000. The 409 MAILBOX_ADDRESS_ELSEWHERE only follows a failed same-owner lookup, so the CONNECTED row it counts belongs to someone else. The message names no one.
* **Run.** `npx tsx --tsconfig api/tsconfig.json tests/check_pf19mi_inbound.ts` on the head: **102 passed, 0 failed**, with all 10 PF-19mi-2b lines PASS.
* **Mutation (scratch worktree, removed afterwards).** I replaced the lead branch of `visible` (`matcher.ts:68`) with `return true;`. Result: **102 passed, 0 failed**. See Important 1.

## Findings
1. **Important: test proves nothing for the lead branch (`matcher.ts:65-68`); bug class "permission rule untested".**
   * The PR claims "a lead by `sees` (an owner no longer active counted as none)" in its Scope and in `front-office/MODULE.rows/PF-19mi-2b.md`.
   * No test replies to an email filed to a lead. The new contract case runs only against `fakeMailMatcher`: both `runContract` calls at `tests/check_pf19mi_inbound.ts:252-253` pass the fake. So "run twice" never touches `FrontOfficeMailMatcher`.
   * With the lead branch made to return `true`, the whole suite still passes.
   * On a permission change, this half of the access rule is unproved.
   * Fix: in `check_pf19mi_inbound.ts`, file an email to a lead in a firm mailbox and add a fail/pass pair:
     * a sender with the send key who neither owns the lead nor has view.all → 404, nothing written;
     * the same lead after its owner is deactivated, with `agent/prospect:assign` → answered;
     * if cheap, `FrontOfficeMailMatcher.visible` called directly for a lead and a prospect that do not exist → false.
2. **Nit: `visible` leaves out the route key the reads also require (`matcher.ts:56`); bug class "auth rule drift".**
   * `GET leads/:id` and `GET prospects/:id` need `agent/prospect:show` (`sales/routes.ts:91,115`) before `sees`/`seer` run, so "the same as its read" is not exact.
   * This cannot happen today: the role-key table is global, and every role with `agent/communication:send-email` (OWNER, ADMIN, CASE_MANAGER, CASE_OFFICER) also has `agent/prospect:show` (`prisma/migrations/20261114015002_pf3_platform_tables/migration.sql:661-664,970-975`).
   * Fix: `if (!v.keys.includes("agent/prospect:show")) return false;` at the top of `visible`, so the rule stays right if role keys become editable.
3. **Nit: unfilled placeholders in the PR body; bug class "unfinished record".** `qa/reviews/claude-optimistic-cerf-5gw2oq.pr-body.md` still has `TYPECHECK_RESULT` (Checks) and `REVIEW_RESULT` (Review). Fill both before the PR opens.

## Deviations checked
* **The person's own mailbox is not checked for visibility.** I accept this as stated: the email is already in their own mailbox, and the 403/404 order for everyone else is unchanged. It is said in the PR, not silent.
* **The `+tag` rule applies to mailbox sends only.** I accept this: it is what the Lead's answer names. The every-sender question is correctly raised under Questions.

## Questions (left-out work, P-582)
* The PR's own Question 1 (the `+tag` rule for every sender through `ConsentStore.allows`) stands for the Lead.
* The case side's `MailMatcher` (with `visible`) must be registered in `features/platform-messages.ts` when cases file email. Until then, a reply to a case-filed email is a 404 for everyone (V2). This is fail-closed and correct, but it needs a row or note on the case-matcher work so it is not forgotten.

Verdict: Changes 5f35f3dc0dec44156cb5d433c4573aa612173850

## Round 2

0 Important, 1 Nit, 0 Pre-existing

Head reviewed: `59e0e3519a21d5567279e5bc8f2d29bcf7ed4fef` (code), diff only: `git diff 5f35f3dc0d..59e0e3519a` (`matcher.ts`, `reply.ts`, `tests/check_pf19mi_inbound.ts`, plus the round-1 review and break files), and the PR body's "Review" section at `21620f7eb1`.
Journey test: not applicable, as in round 1 (no screen).

### Round-1 findings
* **Important 1 (the lead half of `visible` untested): fixed, root cause.** The test now files a real email to a lead through the sync and the real `FrontOfficeMailMatcher`. V3 covers four cases: someone else's lead → 404 even with assign; no show → 404 even to the owner, nothing written; the owner → QUEUED; owner deactivated → assign answers and a plain sender gets 404. V4 calls `FrontOfficeMailMatcher.visible` directly: an existing lead and prospect are seen, while a missing lead, a missing prospect and another firm's prospect are not. Mutations in a scratch worktree, removed afterwards:
  * the lead branch returns `true`: V3 ×2 and V4 fail (102/105);
  * the show-key check removed: V3 fails (104/105);
  * a deactivated owner no longer counted as none: the check stops (an unexpected 200/throw at `assignAfter`), so it is caught;
  * compose without the address: M12 fails (104/105).
* **Nit 2 (show key, also break m1): fixed.** `matcher.ts:60` returns false without `agent/prospect:show`. The doc comment now says so. The tests' contexts add `SHOW` where they expect sight, so V1 and V2 still test what they did.
* **Nit 3 (PR body placeholders): fixed.** `TYPECHECK_RESULT` and `REVIEW_RESULT` are gone. "Round 2: ROUND2" waits for this verdict.
* **Break m2 (compose's 409): fixed.** `reply.ts:132,135` select the address and pass it to `mayUse`. The M12 line asserts `takenCompose` is `409 MAILBOX_ADDRESS_ELSEWHERE`.
* **Run:** `check_pf19mi_inbound.ts` on the head gives **105 passed, 0 failed**. The only callers of `FrontOfficeMailMatcher` are the feature wiring and this suite, and every starter role that holds the send key also holds show, so no other suite or role is affected.

### New in the diff
1. **Nit: compose now shows the reply wording (`reply.ts:43`, used from compose at `:135`); bug class "wrong words".** `ADDRESS_ELSEWHERE` says "The address this email came to … so the reply cannot go out from here". From compose there is no email it came to and no reply. Fix: word it for both routes, for example "This mailbox's address is now connected as a different mailbox, so this cannot go out from here." The M12 assertion compares the constant, so it follows. Not blocking: the reply route is not on the demo yet, and the code and status are right.

Note: five `xr_studio_pf19mi_*` databases (pids 4900, 5442, 6000, 16373, 23360) are on 127.0.0.1:54329 and I cannot tie them to this round's runs (each run drops its own database in its `finally` block). I left them for `prune-test-dbs.sh`.

Verdict: Approve 59e0e3519a21d5567279e5bc8f2d29bcf7ed4fef

## Round 3

0 Important, 2 Nit, 0 Pre-existing

Allowed by the tech lead. Diff only: `git diff 59e0e3519a..53e939fd4e`. Head reviewed: `53e939fd4e4da08975631b24240e4335aa96e62b`.
Journey test: not applicable, as in rounds 1 and 2 (no screen).

### What was checked
* **Scope of the push.** Two files changed, both records: `product/qa/reviews/claude-optimistic-cerf-5gw2oq.pr-body.md` (the PR body) and this file (the round-2 section). No app, test, schema, migration, money or pipeline file changed. So the code approved at 59e0e3519a is the code at the head, and the body's line "Every commit after 59e0e3519a is records only" is true.
* **The body against the reviews.** Round 1 is given as reviewer Changes (1 Important, 2 Nit) and breaker pass (no Blocker or Major, 3 Minors). Round 2 is given as Approve 59e0e3519a (0 Important, 1 Nit). Both match this file and `break-report-pf19mi-2b.md`. Each finding has one answer, and they match what round 2 saw: Important 1, Nit (show key, also break m1), Nit (placeholders) and break m2 are fixed. Break m3 is left unchanged with a reason and moved into Question 1. The round-2 Nit (the compose wording) is left unchanged with a reason. The V3 and V4 lines, the new mutation line, 105 passed, and the reviewer's case-matcher question (now Question 2) all match the review. `TYPECHECK_RESULT` and `REVIEW_RESULT` are gone. The typecheck line is dated to 5f35f3dc0d, and CI runs typecheck on the head.
* **Personal names.** None in the diff. Only roles are used: reviewer, breaker, the Lead, the tech lead, owner.

### Findings
1. **Nit: Question 1 is out of order (`qa/reviews/claude-optimistic-cerf-5gw2oq.pr-body.md:63`); bug class "wrong words".** The m3 clause was put in before the parenthesis that explains "every sender", so the parenthesis now follows "(break m3 …)," and seems to explain the wrong thing. Fix: "apply the +tag-free check to every sender (the consent store's `allows`, so the platform address, bulk and every module get it), not only mailbox sends, and also strip the tag from the suppression list's own entries (break m3: …)?"
2. **Nit: the finding labels do not match the review (same file, `:51-52` and `:36`); bug class "record mismatch".** The body says "Review Nit 1" and "Review Nit 2", but this file numbers them findings 2 and 3, and round 2 calls them Nit 2 and Nit 3. The mutation line says "both V3 lines fail". Round 2 saw V3 ×2 **and V4** fail. Fix: use "finding 2" and "finding 3", and write "both V3 lines and V4 fail".

Neither Nit blocks. They are wording in the PR body, and no rule, code or claimed check depends on them.

Verdict: Approve 53e939fd4e4da08975631b24240e4335aa96e62b
