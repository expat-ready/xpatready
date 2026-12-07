# Review: PR #5692 "runtime: PF-19mi part 3 (R1.52)", round 1 (fresh reviewer)

Head reviewed: `bc9dc0f6094f2a1b0e7b8bf6cea8408cf12be4ab` (branch claude/gracious-hamilton-atjh1d), base origin/main `7f07ae66f6`.
Scope: API and service change with no screen and no route, so there was no screen walk and no journey test. Journey score: n/a (nothing a person can open yet; the routes come with #5621).
Risky (REVIEW.md §5)? Partly. It changes no schema, migration, CI or money code. It does change who may move or un-file an email (permissions) and touches personal data across firms (the row's breaker flag), so every Important below must be fixed, or resolved with a one-line reason, before Approve.

**4 Important, 3 Nit, 1 Pre-existing**

## What I ran
* `tsx --tsconfig api/tsconfig.json tests/check_pf19mi_inbound.ts` on the head: **101 passed, 0 failed**, matching the PR.
* Mutations (each restored with `git checkout --`, and `git status` was clean afterwards):
  1. `matcher.ts:58,62`: dropped the OPEN-lead filter and answered `itemKind: "prospect"` for leads. **Still 101/101**, so the tests miss it (I3).
  2. `unmatched.ts:112`: dropped the `filedKind/filedId` guard from Move's update. **Still 101/101**, so the tests miss it (I4).
  3. `unmatched.ts:94`: dropped `mailbox: this.seen(ctx)` (the personal-mailbox and key wall). **93 passed, 2 failed** (M1 fail and the suite stop). The wall is proved.
* Read: SA-11-39, AG-10-11, AG-10-69 and SA-11-37 (`task-spec.py PF-19mi`), the msg_email and msg_unmatched triggers (migration 20261125060000), `PrismaNotificationPort.notify` (store.ts) and `Prospects.read`.

## Checked and sound
* **Firm walls.** Every new query uses `firmScope` inside `withFirm`: `filedEmail`, both `updateMany`s, `deleteMany`, `create`, and `matcher.owner`'s lead, prospect and staff reads. Another firm's email or record gets 404 (tested).
* **Personal mail (AG-10-69 rule 4).** Move and Un-file read the email through the same `seen()` rule as the Unmatched list. A colleague, the Admin included, gets the one 404. After an un-file only the owner sees the entry (U1 fail; mutation 3 shows the test is real). A notice names the record, never the email, so a personal email reaches the record owner only as "a record you own got email" while it is filed. Once it is un-filed, nothing about it reaches anyone but its owner.
* **Audit content.** The `mail.refiled` detail holds action, kinds, ids and the rule name only. There is no subject, body or address, and I7 searches every byte written.
* **Two moves, or move and un-file at once.** Both updates are guarded by the filing they read (`unmatched.ts:112,128`). Under READ COMMITTED the second waits for the row lock, re-checks its WHERE against the new row, finds 0 rows and gets 409. Correct, but untested (I4).
* **Un-file and link at once.** These cannot overlap. Link needs an OPEN entry, and the triggers do not allow an OPEN entry on a filed email. Un-file's OPEN entry is created after the email is cleared in the same transaction, so the trigger at migration.sql:261 passes.
* **A failed notice cannot stall a mailbox.** The owner lookup runs before the transaction and any error means nobody is told (`sync.ts:203,234`). `notify` fails only on a database error: the run is in its firm scope, the owner is firm-checked, the group is in the check list, and a person who has since been deactivated writes nothing (store.ts prefs check). In that case the filing rolls back, the cursor stays and the next run tries again. None of these is a lasting cause, so a mailbox cannot be stalled for good.

## Findings

**I1 (Important; spec rule not built and not named).** `api/src/platform/messages/mailbox/sync/sync.ts:235`.
* AG-10-69 rule 5, its test (rule 11) and its edge case (rule 12) all say: "One-user firm, client emails info@ → no alert" ("in a one-user firm every mailbox is that user's").
* `ownerToTell` compares only with `m.ownerStaffId`, which is null for a firm mailbox. A one-user firm's owner is therefore told about every email to info@.
* The PR's gap table (G1–G7) does not mention it.
* Fix: treat the mailbox as the owner's own when the firm has exactly one ACTIVE staff member (a firm-scoped count). Add a pass and a fail line to N1. Alternatively, name it under Questions as a gap with its X-row.

**I2 (Important; notification name differs from the spec without saying so).** `ports/notifications.ts:31`, `sync.ts:213`.
* AG-10-69 rule 9 (also AG-10-11): "`lead-replied` when the lead or prospect rung is used, `new-inbound-message` otherwise".
* The only rungs built are the lead and prospect rungs, so per the source every notice this PR sends should be `lead-replied`. It sends `new-inbound-message` for both.
* The source leaves "whether to keep two names" open (§13 AG02-P93). Picking one name is fine, but doing it silently is not (AGENTS.md: never deviate silently).
* Fix: either use `lead-replied` for these rungs, or keep the code and add a Question to the PR naming the choice and AG02-P93, so the Lead records it.

**I3 (Important; tests do not prove the claim).** `api/src/front-office/mail-match/matcher.ts:58,62` and `sync.ts:213`.
* The PR claims the notice goes to "the owner of an OPEN lead or an ACTIVE-stage prospect", "in the same transaction".
* N1 uses prospects only. Mutation 1 (lead filter removed, lead answered as a prospect item) still passes, so a closed lead's owner being told, or a lead notice that opens nothing, would ship unnoticed.
* N1 uses `fakeNotifications`, which ignores `tx`. Moving the notify outside the transaction, or after a later failure, would also pass.
* Fix: add an N1 pass for an email filed to an OPEN lead (owner told, item kind `lead`) and an N1 fail for a closed lead (nobody told). Add one case with `PrismaNotificationPort` where the transaction fails after notify (for example a failing audit stub) and assert that no `msg_notification` row remains.

**I4 (Important; race guard untested).** `api/src/platform/messages/mailbox/sync/unmatched.ts:112-113` and `128-129`.
* The PR lists "a filing changed meanwhile (409 CHANGED)" as one of Move's refusals, and the guards are the only protection against two people refiling the same email.
* Mutation 2 removed Move's guard and the suite stayed at 101/101.
* Fix: a test that reads the email, refiles it underneath (a direct `msgEmail.update` between the read and the transaction, for example through a `match.ownerOf().exists` stub that does the update), then expects Move to give `CHANGED` and Un-file to give a 409 with no second audit line. Alternatively, two parallel `move` calls on separate connections, expecting exactly one success and one audit line.

**N1 (Nit; stale id causes a 500 in a narrow race).** `unmatched.ts:130`.
* The delete uses `e.unmatched.id`, read before the transaction. Sequence: Un-file B reads; Un-file A wins and makes entry u2; someone links u2 back to the same record; then B's guarded update matches again (same kind and id). B deletes the old id (0 rows), and its `create` hits the unique `(firm_id, email_id)` index on u2: an unhandled P2002, a 500 and a rollback. No data is harmed.
* Fix: `deleteMany({ where: firmScope(firmId, { emailId: e.id, state: { not: "OPEN" } }) })`.

**N2 (Nit; misleading conflict message).** `unmatched.ts:129`. When a concurrent Move wins, Un-file answers 409 NOT_FILED, "This email is not filed to a record. Link it from Unmatched instead.", but the email is filed, to a different record. Fix: answer `CHANGED` as Move does at :113, and keep NOT_FILED for the pre-check at :97.

**N3 (Nit; test only partly proves the claim, plus a slow read loop).** `tests/check_pf19mi_inbound.ts:612` and `api/src/front-office/mail-match/prospect-labels.ts:24`.
* L1 stubs `Prospects.read`. It proves the key gate and that the labeller hands the visibility decision to `read`, but not the owner rule it cites.
* The labeller calls `Prospects.read` (about 4 queries each) up to 100 times, one after another, for a single bell page.
* Fix: one L1 line with the real `Prospects` (an own-only role reading a colleague's prospect gets no label). Optionally, one firm-scoped `findMany` with the seer, as `LeadNotificationLabels` does.

**P1 (Pre-existing; audit failure blocks the action).** `unmatched.ts:79-85` (link, on main), now copied by Move and Un-file (:114, :132).
* SA-11-39 rule 11, Failure: "given the audit write fails, then the action still completes and the write retries with an alarm (BR-5)".
* All three write the audit line inside the action's transaction, so a failing audit write refuses the action.
* This is the house pattern for audited writes and it predates this PR. Log it for a later row, not here.

## Questions (left-out work to log, REVIEW.md §1)
1. AG-10-69 rule 10 and edge case 12: an email filed to a record whose owner is deactivated should show in "Needs an owner". Here it only tells nobody. Is there an X-row?
2. AG-10-69 rule 8 ("`agent/communication:view` plus record access"): Move checks only that the target record exists in the firm (`unmatched.ts:108`), the same as link. Should Move need the actor to be able to open the target record? This goes with the PR's own question 4 on who may move or un-file.
3. The PR's G5–G7 (wiring and routes in #5621, attachments, timeline) and questions 1–5 are named. No further gaps found.

Reviewer: Changes bc9dc0f6094f2a1b0e7b8bf6cea8408cf12be4ab
