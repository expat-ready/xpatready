# Review: QA-1077, round 1 (runtime fix, not a screen)

Branch `claude/sweet-noether-bgfz88`, head `47f65bbafe86591ee4565ddb8ade7df425b3f7ee`, diff against origin/main `145bf8b43a`.
Reviewer: a fresh context that did not build it. Rules followed: root `REVIEW.md` (severity, rounds, stopping).

**1 Important, 1 Nit, 1 Pre-existing**

Risky PR? Partly. It adds a read across firm walls (PF-12b, the logged firm-wall bypass) and changes which audit lines are deleted (AUD-1a, the insert-only audit trail). No schema, no migration, no money.
Fix PR: the 409 change fixes the root cause of QA-1077. The audit-delete change is needed (without it the trigger refuses the sign-up firm's lines and the reset gives a 500), but as written it adds the regression in Important 1.

## What I ran (isolated copies on runtime ports 4436-4439; each stopped after use)
* `check_qa1077_demo_reset_signup.ts … demo`: **16/16, exit 0** (matches the PR).
* `check_qa1077_demo_reset_signup.ts … real`: **6/6, exit 0** (matches the PR).
* `check_aud1a_insert_only.ts`: **42/42, exit 0** (matches the PR).
* After the demo test, SQL on the same copy (run twice, same result):
  * the sign-up firms' cases left: 0; their clients left: 0;
  * the sign-up firms' hash chains (AUD-1c): 33 lines, 0 gaps or broken links; 8 of their lines now point at a deleted workspace (expected, and harmless: see below);
  * **633 lines of the Sample firm (`firm_id` = sample-firm, chain `sample:<old workspace>`, sealed) left behind with their workspace deleted.** That workspace is the one the finished story filled. Reset to the six deleted the workspace but none of the Sample firm's lines in it. See Important 1.

## Findings

### 1. Important: the reset and the orphan sweep stop deleting the Sample firms' audit lines (row-level security on `platform_firm`)
* **Where:** `prototype/studio/api/src/demo.ts:60` (`SAMPLE_AUDIT_LINE`), used at `demo.ts:608` (the workspace audit delete) and `demo.ts:699` (`sweepOrphans`).
* **Bug class:** row-level security hides rows from the app's own check (a copied condition runs with different rights than the original).
* **Why:** the trigger `aud_event_no_change` (`prisma/migrations/20261202103000_audit__aud1c_hash_chain/migration.sql:192-216`) is `SECURITY DEFINER`, owned by `xr_wall_reader`, so its `EXISTS (SELECT 1 FROM platform_firm …)` can see the Sample firm rows. The copy in `SAMPLE_AUDIT_LINE` runs in the API's own transaction as `xr_app`, with no firm scope. `platform_firm` has `FORCE ROW LEVEL SECURITY` with policy `id = platform_session_firm()` (`prisma/migrations/20261116013000_pf12_firm_walls/migration.sql:226-228`), so inside the reset that `EXISTS` is always false. The result: every line tagged with a Sample firm (`firm_id` or `detail.firmId`) is filtered out of the delete. Only lines with no firm are removed. The text matches the trigger word for word, but the result does not.
* **Evidence:** the copy above. After Reset to the six, 633 sealed `sample-firm` lines of the deleted story workspace remain. On main, `tx.auditEvent.deleteMany({ where: ws })` deletes them, because audit_event has no row-level security and the trigger allows them. The sweep cannot clear them later because it uses the same filter.
* **Effect:**
  * this is a regression on every demo reset, not only when a sign-up firm exists;
  * the Sample firm's audit trail (read by firm) builds up lines from earlier demo runs that point at deleted cases, and the investor demo shows that trail;
  * each Sample chain is now deleted only in part (its firm-less lines go, its firm lines stay), which breaks the rule that a reset removes whole Sample chains (`MODULE.demo.md` line 19; migration comment lines 9-14);
  * the trail grows with each reset (about 630 lines for each finished story).
* **Proof gap:** none of the three suites checks for this. The new test never looks at audit lines other than the one `platform.bypass` count, and DW3 in AUD-1a evidently has no Sample-firm-tagged line in the workspace it resets.
* **Fix (one line in each of the two places), recommended form:** do not decide in the app which lines are Sample. Leave out only lines that are sealed on a chain other than a Sample chain, and let the definer trigger decide the rest: `const KEEP_FIRM_CHAIN = "NOT (x.seq IS NOT NULL AND x.chain_key NOT LIKE 'sample:%')"`. This keeps the sign-up firms' sealed firm-chain lines. It deletes the Sample firms' lines again. It also keeps the trigger as the tripwire: a Sample-chain line the trigger refuses still aborts the reset, as the AUD-1c migration intends (lines 186-190). Another option: pass `sampleFirmIds` and the two Sample keys as parameters instead of the `platform_firm` subquery. That fixes the effect but not the tripwire.
* **Test to add (it must fail at this head):** in `check_qa1077_demo_reset_signup.ts`, after each reset:
  * `select count(*) from audit_event a where a.chain_key like 'sample:%' and not exists (select 1 from workspace w where w.id = a.workspace_id)` is 0 (it is 633 at this head after Reset to the six);
  * the sign-up firm's chain still has no gap (the SQL check above, or `verifyChain` on its chain key).

### 2. Nit: the bypass use's stated purpose no longer covers what it is used for
* `prototype/studio/api/src/platform/firm-scope.ts:157`: the `platform.demo.reset` entry's `why` still says "puts every Sample firm's settings back". It is now also used to read every firm's cases in the demo workspace (`demo.ts:677-689`), and since CS-W4 to delete people with no firm.
* **Bug class:** stale permission description.
* **Fix:** add to `why`: "and lists the sign-up firms holding cases in the demo workspace (QA-1077)". If the frozen list may not be edited, put the reason in the Questions. The logging itself is correct under PF-12b: one firm-less step line `demo.reset.signup-firms`, then one `touchFirm` line per firm found, both in the read's transaction, so if the line cannot be written the read rolls back.

### 3. Pre-existing: a case opened between the count and the delete still causes a 500 partway through the reset
* `demo.ts:577-585` (count, then delete; nothing is locked).
* **Bug class:** time-of-check to time-of-use race.
* If any firm not in the list (including a sign-up firm opening its first case after `signUpFirmsWithCases` has run) opens a case in that window, `workspace.delete` fails on the case's foreign key after the Sample cases are already gone.
* This was the same in CS-W3 before this PR. It is logged here for a later row, not to be fixed in this PR.

## Checked and fine
* **Off the demo, nothing is deleted.** `wipe()` refuses at once off the demo (`demo.ts:568`), as well as each caller's own check. The `real` mode proves the 409 and that the case stays. Every delete is limited to the demo workspace id, or to a workspace that no longer exists (the sweep).
* **Who counts as a sign-up firm.** A firm counts only if it has a `firm.created` line by `system:sign-up`, and only `platform/firms/signup.ts:353` writes that line. A firm without it (a restore, a copy, a firm our staff made) still makes the reset refuse with 409 before anything is deleted (test step 1).
* **Per-firm deletes.** Each firm's case-side delete runs in that firm's own `withFirm` scope, never as a bypass, and covers the same tables the Sample firms get.
* **Leaving the sign-up firm's audit lines with no workspace.** No harm: audit_event has no foreign key to workspace; with the fix in Important 1 their firm chains stay whole (checked: 0 gaps); the sweep's delete simply matches 0 of them, so the loop does not keep retrying them; the AUD-1c checker reads chains by key and skips Sample chains whose workspace is gone (`platform/audit/chain/checker.ts:9-10, 69`).
* **The test's use of `session_replication_role = replica`.** It runs only on the throwaway copy (the test refuses :4400). It hides and puts back the whole `firm.created` row, chain columns included, so that firm's chain is unchanged afterwards. In `real` mode it renames the workspace key. Acceptable for a test copy. If the test stops partway, a `qa1077_hidden` table is left on that copy, which is then dropped.
* **The AUD-1a DW3 update.** It now expects the one extra firm-less step line, correctly.

## Questions for the tech lead
1. **Keeping the platform firm (the builder's challenge to "removes firms").** I agree, with evidence: the firm's terms acceptances, subscription and audit lines are insert-only, and the firm-closure purger keeps `platform_firm` on purpose. Removing the firm would be a separate row. qa's p5 check ("the firm left: 1") needs the changed wording the PR suggests.
2. **Firms made from a private sign-up link** (`signupLinkId`) are treated as sign-up firms too, so a firm invited from a private link has its demo-workspace cases cleared by a reset. This is right on the demo, per Lead 3, but please confirm that this covers invited firms as well.
3. **Left out (P-582):** no test proves that the reset removes the Sample firms' audit lines, or that a sign-up firm's chain stays whole after a reset. The test asked for in Important 1 covers both.

## Journey test
Not run: the PR changes no screen (the three resets are API routes, driven by the test). Score: N/A for this check.

**Verdict: Block**: fix Important 1 (the audit filter runs under row-level security on `platform_firm`), with a test that fails at this head.

Reviewer: Changes 47f65bbafe86591ee4565ddb8ade7df425b3f7ee
