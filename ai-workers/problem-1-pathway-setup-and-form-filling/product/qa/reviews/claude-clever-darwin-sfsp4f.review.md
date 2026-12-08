# Review: claude/clever-darwin-sfsp4f, R1.52-F1 (QA-925), round 1

0 Important, 1 Nit, 0 Pre-existing

* Head reviewed: `717dfff0fd405ab352ac110fa5cb0033bce2732e`, against origin/main `61972a74c8`. Round 1, full review (REVIEW.md §6.1).
* Diff: 4 files, all part of this row (judgement rule 12, "every file in the diff belongs to the row"): `api/src/features/platform-messages.ts` (+9/-6), `tests/check_r152_send_from_staff.ts` (new), `api/src/features/MODULE.rows/R152-F1.md` (new), the PR body.
* Kind: a runtime fix with no screen. The screen-review skill and the journey-test have nothing to score (no screen and no journey changed). **Journey score: not applicable.** The caller's brief says to review code and tests, not UI.
* Risky (REVIEW.md §5)? No. It touches no money, sign-in, schema, migration, CI or merge rules. It changes which mail port the send uses on a local copy only.
* **Root cause or symptom:** root cause. The send had its own Gmail-only port and its own box. It now takes the server's single `MAILBOX_BINDING`, the one connect and sync already use. So there is no second gate that could disagree with the first.

## Evidence run by the reviewer
* Isolated copy `rvw152` on :4475 (`AI_LIVE=off PLATFORM_IDENTITY=local`), then `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_r152_send_from_staff.ts 4475 xr_studio_rvw152`: **6/6 passed, exit 0**. SF3 reached outbox `SENT` (the reply answered `QUEUED`, as expected). SF4's thread read gave `["INBOUND"], ["INBOUND","OUTBOUND:••••@sample-firm.example.com"]`. The copy was stopped afterwards (database and files removed). :4400 was never used.
* Import graph: an esbuild metafile of `features/platform-mailbox.ts` (51 inputs) contains neither `features/platform-messages.ts` nor `person-link.ts`. So the new eager use of `MAILBOX_BINDING` in the `inject` list cannot hit a temporal-dead-zone cycle.

## The five checks asked for
1. **Off local, the behaviour is the same.** `makeMailboxBinding` (`platform-mailbox.ts:50-60`):
   * With Gmail it returns `{ port: gmail, box: s.box }`, where `s.box = () => cfg.secretBox()` (`:88`). This is the same port choice (`gmailFor(cfg)`) and the same box as the old factory.
   * With no Gmail and not on local, it returns `{ port: null, box: s.box }`. `withMailbox` then refuses `NOT_SET_UP`, as before (`adapter.ts:47`).
   * The only difference: the send and connect/sync now share one `GmailMailbox` instance instead of building two. `gmail.ts:86-102` holds only immutable client, OAuth-state and fetch fields, and the send path uses none of the OAuth state. This is harmless.
2. **The provider injects in the real app.** `main.ts:242` `registerFeatures(AppModule)` merges every `features/*.ts` into the single AppModule, so `MAILBOX_BINDING` (`platform-mailbox.ts:88`) is always next to `MESSAGE_PORT` (`platform-messages.ts:52-54`). I checked every test that imports `features/platform-messages.ts`:
   * None instantiates the real `MESSAGE_PORT` factory in a Nest module. `check_pf113_maintenance`, `check_pf4ps_portal_stream`, `check_pf4pw_portal_access` and `check_pf19r_senders` all bind `MESSAGE_PORT` with `useValue`.
   * `check_pff1b_bind` keeps only the files providers.
   * `check_pf19r_every_sender` reads the provider objects without building them.
   * `j_10`, `check_pf28_inputs` and `qa/check_r16_deny_sweep` register the whole folder, so both tokens are present.
   * The isolated copy started and sent, which proves the real app's wiring.
3. **The test proves Done when.** SF1–SF4 walk the clause end to end on a copy with no Google client: connect, the inbound email filed, the reply `SENT`, and the sent copy OUTBOUND from the staff address, filed on the lead with `In-Reply-To` set, shown in the record's thread. On main, `gmailFor(cfg)` is null on such a copy, so `adapter.ts:47` throws `NOT_SET_UP` and SF3 can never reach `SENT`. That makes SF3 the real failing case for QA-925. SF5 is a real negative case: off local without Google, the port is null and the send is refused `NOT_SET_UP`. Its limit is Nit 1.
4. **Security.** The fake is bound only when `s.environment === "local"` and Gmail is absent (`platform-mailbox.ts:51-52`). The environment comes from the validated loader, and unset means none (`:61-64`). The send now sits behind that same single gate, with no new setting, so the stand-in cannot reach test or production through the send. Production and test get `port: null` or Gmail, as SF5 shows.
5. **Import cycle or start-up order.** There is no new import edge, because main already imported `gmailFor` from `./platform-mailbox.ts`. There is also no cycle (see the evidence above). The provider order inside Nest does not matter: tokens resolve across the merged module.

## Findings
1. **Nit, test proves less than it names ("test proves nothing" class, partial).** `tests/check_r152_send_from_staff.ts:34-45`. SF5 tests the helper (`mailboxSendDeps` over `makeMailboxBinding`). It does not test the provider that uses it. If someone reverted `MESSAGE_PORT`'s factory to `gmailFor(cfg)` but kept the `mailboxSendDeps` export, SF5 would still pass, and only the server walk (SF3) would catch it. On main, SF5 also fails by an uncaught `TypeError` (`mailboxSendDeps` is undefined) rather than a FAIL line. Fix: in SF5, load `(await import(".../platform-messages.ts")).default.providers`, find the `MESSAGE_PORT` provider, and assert that `inject` contains `MAILBOX_BINDING`, as `check_pf19r_every_sender.ts` S2 does for other bindings. Then the no-server case also checks the wiring.

## Questions (left-out work, P-582)
* The row text suggested a setting such as `PLATFORM_MAIL=local`. The builder declined, with a reason in the PR body: a second setting could disagree with the connect and sync gate. I agree. The Lead may want that recorded on row R1.52-F1.
* The rest of R1.52 is with sister lanes: QA-926 (the Reply button on the thread, F2) and QA-927 (Move/Un-file on screen, F3). R1.52 stays not Works until they land.

Verdict: Approve 717dfff0fd405ab352ac110fa5cb0033bce2732e

## Round 2

0 Important, 0 Nit, 0 Pre-existing

* Head reviewed: `2a3243423c30f1f3ac2087ed057602da0afe904d`. Diff only (P-277): `git diff 717dfff0fd..2a3243423c`, 3 files. They are `tests/check_r152_send_from_staff.ts` (+9/-5), the PR body and this review file. Nothing outside that diff is raised.
* Journey score: still not applicable (no screen or journey changed).

### Round-1 findings
* **Nit 1 (SF5 tested the helper, not the provider): fixed (root cause).** `tests/check_r152_send_from_staff.ts:35-40` now imports the feature module and finds the provider whose `provide === MESSAGE_PORT` in `default.providers`. It sets `wired` only when that provider's `inject` contains `MAILBOX_BINDING` and `mailboxSendDeps` is a function. Then it short-circuits:
  * `refused` becomes `"not wired"` without calling the helper;
  * the assertion begins `wired && …`.
  So on main (no `mailboxSendDeps`, inject without the binding), SF5 now prints a FAIL line instead of throwing an uncaught TypeError. The token match is by identity, against the same `MAILBOX_BINDING` export that `platform-messages.ts:33` imports, so it cannot pass on a look-alike symbol.

### Evidence run by the reviewer
* No-server run, from `prototype/` with a dummy port: `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_r152_send_from_staff.ts 4999 nodb`.
  * Result: `PASS R1.52-F1 SF5 … {"wired":true,"refused":"NOT_SET_UP"}`, then it stops at psql (no database), as expected.
  * Node was 22.23.5: `.tools/node-v24.21.0` is not present in this copy.
* Mutation: I removed `MAILBOX_BINDING` from `MESSAGE_PORT`'s `inject` at `features/platform-messages.ts:54` and reran.
  * Result: `FAIL R1.52-F1 SF5 … {"wired":false,"refused":"not wired"}`. That is a real failing case, and `summary()` turns a FAIL into exit 1 (`:100`).
  * Reverted from a backup copy. The working tree is clean (`git status` empty).
* PR body: it adds the second mutation line and answers Nit 1 once. Both match what I observed.
* Residual (not a finding, recorded for completeness): a factory that keeps `MAILBOX_BINDING` in `inject` but ignores its argument would still pass SF5 statically. That case is left to SF3 on the server walk, which is the split the round-1 fix asked for.

Verdict: Approve 2a3243423c30f1f3ac2087ed057602da0afe904d
