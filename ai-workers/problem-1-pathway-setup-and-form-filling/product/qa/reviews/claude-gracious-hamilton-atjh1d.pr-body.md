Title: runtime: PF-19mi part 3 (R1.52) — Move and Un-file an email (one audit type, mail.refiled), the record owner's lead-replied notice (shared contract: ports/mail-match.ts, ports/notifications.ts)

Shared contract: `ports/mail-match.ts` gains an optional `MailMatcher.owner` and `MailOwner` (record access uses #5621's `MailMatcher.visible`, nothing new); `ports/notifications.ts` gains one kind (`lead-replied`, group CLIENT_MESSAGED_ME; AG-10-69 rule 9) and one item kind (`prospect`). Both changes only add. No migration.

**Gaps, listed first (L-52i, Lead 47 via Founder desk 3).** I compared row PF-19mi's pass/fail list with `tests/check_pf19mi_inbound.ts` on main (7f07ae66f6). **Every line of the row's pass/fail list already has a passing and a failing test**: I1–I9 (part 1) and S1–S4 (part 2). What was still missing is in the row's text, not its pass/fail list:

| # | Row text | On main | This PR |
|---|---|---|---|
| G1 | "Linking from Unmatched, moving or un-filing is one audit event type (SA-11-39)" | linking only | **Move and Un-file built**, the same `mail.refiled` type with `action` move or unfile |
| G2 | "a PF-18n notification to the record's owner (AG-10-11)" | none | **built**: lead-replied to the owner (AG-10-69's ladder), only when the email came to a mailbox that is not the owner's own |
| G3 | the front office's matcher: leads, prospects, clients, learned links | leads, prospects and learned links built (part 1); **clients: not known** (the front office has no client record; the case side's matcher covers people on cases) | owner lookup added; clients stay "not known" (question 2) |
| G4 | "Add this address to [record]?" learning from Unmatched | built in part 1 (I4) | nothing to do |
| G5 | the sync, Unmatched and the matcher running in the app (JobPort, every 5 minutes) | not wired into any feature | **left to PF-19ms #5621** (approved): it binds the sync, the registry, the Unmatched routes and the on-connect queue. I built this wiring first, found #5621 doing the same, and took mine out (3 files) so the two never clash |
| G6 | attachments through `FilesPort` (AG-10-13, AG-10-28) | `msg_email.attachment_file_keys` exists; `MailboxMessage` has no attachments; the Gmail adapter reads none | **not here**: it changes `ports/mailbox.ts`, which #5690 (Microsoft 365) is changing now. Next PR (question 1) |
| G7 | "an entry on the record's timeline (each module's timeline reads it)" | the front office timeline does not read `msg_email` | not here: front office timeline work (question 3) |

**What it does.**
* `api/src/platform/messages/mailbox/sync/unmatched.ts`: `move(ctx, emailId, { record })` and `unfile(ctx, emailId)`.
  * **Move** files a filed email to another real record of the firm, by STAFF. It writes one `mail.refiled` line with `action: move`, the from and to records, and the rule it was filed by (`by-hand` when a person filed it). Refused: the same record (409 SAME_RECORD), another firm's record (404 RECORD_NOT_FOUND), an email that is not filed (409 NOT_FILED), a filing changed meanwhile (409 CHANGED).
  * **Un-file** clears the filing and puts the email back in Unmatched as an OPEN entry with the suggestions it had (SA-11-39 rule 3). It writes one `mail.refiled` line with `action: unfile`, to none, and the rule. A second un-file → 409 NOT_FILED, still one line.
  * The migration's trigger never re-opens a resolved entry, so un-file deletes the resolved row and creates an OPEN one in the same transaction. Who linked it before stays in its own audit line.
  * **Who may** do either (**Lead ruling, Lead 48, 7 Dec 13:0x IST**): a firm mailbox's email needs agent/communication:resolve-unmatched; a personal mailbox's email is its owner's only (no key needed); anyone else, or another firm, gets the one 404. Each refusal has its own fail line (P1–P3 below).
  * Audit lines hold ids and rule names only, never a subject, body or address (SA-11-37; I7 searches every byte the process writes).
* `api/src/platform/messages/mailbox/sync/sync.ts`: `SyncDeps.notifications`.
  * An **inbound** email filed **by rule** (thread, address or learned address) tells the record's owner, in the same transaction: `notify(tx, owner, lead-replied, { kind: lead|prospect, id })` (the kind comes from the matcher, `MailOwner.notice`, so the case side's rung can send `new-inbound-message`, AG-10-69 rule 9).
  * Nobody is told when: the email came to the owner's own mailbox (AG-10-11 "otherwise filing is silent"), we sent it, it went to Unmatched, the record is Unassigned, the owner is deactivated, or no NotificationPort is bound.
  * A failing owner lookup tells nobody and never stops the filing.
* `ports/mail-match.ts`: optional `owner?(firmId, record) → { staffId, itemKind } | null`. Optional, so the case side's future matcher and the fake need nothing new.
* `api/src/front-office/mail-match/matcher.ts`: `owner()` returns the owner of an OPEN lead or an ACTIVE-stage prospect, if that owner is ACTIVE.
* `api/src/front-office/mail-match/prospect-labels.ts` and `features/front-office-mail-match.ts`: a labeller for `prospect` notification items. It works through `Prospects.read` (the page's own rule and the key agent/prospect:show), so the bell names "Client Sample (P-00007)" and opens `/front-office/prospects/<id>` only for someone who may open it. Without it a prospect row would read "can no longer be opened".
* `web/src/modules/platform/notifications/contract.ts`: one line of words, "A lead or prospect you own emailed".
* `api/src/platform/messages/mailbox/inbox-routes.ts` (after #5621): `POST /api/platform/emails/:id/move` {record} and `POST /api/platform/emails/:id/unfile`, `@AnyStaff`, the service decides (P1–P3, A1). A malformed id is the one 404 before the body (PF-28).
* `api/src/features/platform-mailbox.ts` (after #5621): #5621's `MailboxSync` provider gets `notifications` (NOTIFICATION_PORT), so the owner notice runs in the app.
* Record access (breaker r1 M1, Lead 53): Move and Un-file ask `MailMatchRegistry.visible` (#5621's one read rule for Unmatched, Link and a record's emails) for the record the email is filed to and, for Move, the target; a record the person cannot open → the email's 404 / RECORD_NOT_FOUND; a kind no module owns → nobody may.
* Module card rows: `api/src/platform/MODULE.rows/PF-19mi-3.md`, `api/src/front-office/MODULE.rows/PF-19mi-3.md`, `api/src/features/MODULE.rows/PF-19mi-3.md`.

**Plan (as built; the routes and the notification line came with the merge of main after #5621, 7 Dec 15:0x UTC).** Service methods and the notice first, each with its pass and fail case in the row's own suite. Then the shared-contract additions, then the labeller. The routes for Move and Un-file go into #5621's `inbox-routes.ts` once #5621 merges, together with one line that gives #5621's `MailboxSync` provider the NotificationPort. Until then, Move, Un-file and the notice are service-level only, proved by the suite.

**Done when** (`tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf19mi_inbound.ts`, 125/125 on the branch):
* N1 pass: an email filed by rule in the firm mailbox tells the prospect's owner (lead-replied, item: the prospect). N1 fail: in the owner's own mailbox, for an Unassigned record, for a deactivated owner and for an email we sent, nobody is told. Without NotificationPort the email still files.
* M1 pass: a filed email moves by STAFF; one mail.refiled line (move, from, to, rule). M1 fail: same record, another firm's record, an unfiled email, no key, another firm → refused, nothing written.
* U1 pass: un-filing an email filed by hand returns it to Unmatched (OPEN, the Admin sees it, it links again); one line, rule by-hand. A rule-filed email names its rule. U1 fail: a second un-file → NOT_FILED with one line; a colleague's personal mail → not found for the Admin, while its owner may un-file it and only the owner then sees it; an unknown id, a non-uuid, or another firm → not found.
* A1 (record access): a keyholder who cannot open the filed-to prospect can neither un-file nor move (404); a move onto a prospect the person cannot open → RECORD_NOT_FOUND; a key-less personal owner → 404; pass: moving between one's own records and un-filing; `visible()` unit lines; a module whose read rule opens nothing → nobody may.
* H1: the two routes are POST `emails/:id/move` and `emails/:id/unfile` and hand the person, id and body to the service; a malformed id → 404 before the body.
* L1: the prospect labeller names only a prospect the reader may open, and none without the read key.
* **Lead ruling (who may), one fail line per refusal:**
  * P1 fail: a firm mailbox's email, person without agent/communication:resolve-unmatched → NOT_FOUND for Move and for Un-file; the email stays filed where it was.
  * P2 fail: a colleague's personal mailbox email → NOT_FOUND for Move and Un-file, both for an Admin holding the key and for another agent; still filed. P2 pass: the owner may move it, no key needed (and U1: the owner may un-file it).
  * P3 fail: another firm, even with the key → NOT_FOUND for Move and Un-file, for a firm mailbox's email and for a personal one's.
* I1–I9 and S1–S4 (parts 1 and 2) still pass.
* Stop after 3 tries on the same test.

Mutation: the matcher answering every owner as a prospect item (`itemKind: "prospect"`) -> tests/check_pf19mi_inbound.ts fails (exit 1, 111/112; N1 lead pass red). Move's filing guard dropped (`where: { id }` only) -> the same file fails (R2 race red). `ownerToTell` without the "owner's own mailbox" test (`if (!o) return null;`) -> tests/check_pf19mi_inbound.ts fails (exit 1, 104/105 then; N1 fail red: AGENT2 told for mail to their own mailbox). Un-file's audit line written with `action: "move"` -> the same file fails (U1 pass red). Both restored.

**Checks and results** (scratch databases, never :4400; live AI off; US$0):
* `check_pf19mi_inbound.ts` 125/125 (after merging main with #5621).
* Neighbours, each exit 0: check_bypass_uses 52/52, check_features_registry 27/27, check_pf18np_port 11/11, check_pf18n_notifications 34/34, check_pf18n2_lead_notices 32/32, check_pf19mc_connect 83/83.
* check_pf28_inputs 18/19 here: its only red is "a copy answers on :4487". It needs an isolated copy, which this shell had not started. It will be re-run on one before the label.
* `run-suites.sh --changed` selected every suite (the new feature file has no caller), so per /next §4 I ran the suites of the touched files and the PR check runs the rest.
* `graph.mjs --check` exit 0; `count-any.mjs` 413 = base 413.
* The type check shows no error in a touched file; the only errors are in 5 untouched test files, also on main.
* `module-cards.py tree` is red on main already (MODULE.cases.md 41 lines; stale row paths in web/). Not from this PR.

**On the demo:** the bell's "A lead or prospect you own emailed" appears when a client's email files by rule to a lead or prospect in a mailbox not its owner's. Move and Un-file have their routes; their buttons in PF-19ms's thread panel are a screens follow-up.

**Review and break round 1 (bc9dc0f609):** fresh reviewer **Changes** (4 Important, 3 Nit, 1 Pre-existing; `qa/reviews/claude-gracious-hamilton-atjh1d.review.md`) and breaker **Changes** (1 Major, 5 Minor; `….break.md`). Each answered once:
* Reviewer I1 (AG-10-69 rule 7: a one-user firm gets no alert for mail to info@): **fixed**: in a one-user firm every mailbox counts as the user's own. N1 fail (one-user firm, info@ → filed, nobody told) and N1 pass (a second active person → told).
* Reviewer I2 / breaker m4 (rule 9: `lead-replied` on the lead and prospect rungs): **fixed**: the kind is `lead-replied`; the matcher names it (`MailOwner.notice`), so the case side's rungs can send `new-inbound-message`. Whether to keep two names is the source's open AG02-P93; the code follows rule 9 as written.
* Reviewer I3 (owner notice not proved): **fixed**: N1 lead pass (item `lead`), closed-lead fail (`owner()` → null, nothing told), and a transaction proof (inside notify the new row is visible only through the given transaction; a throwing notify stores no email and the next run files it).
* Reviewer I4 (race guard untested): **fixed**: R2: two Moves at once → one moved, one 409 CHANGED, one audit line.
* Reviewer N1 (delete by a stale entry id): **fixed**: un-file deletes resolved entries by email id. N2 (un-file after a concurrent Move said NOT_FILED): **fixed**: answers CHANGED (R2 fail line). N3 (L1 stubs `Prospects.read`; sequential reads): kept. The breaker ran the labeller through the real `Prospects.read` (colleague's, unassigned, other firm, no key: none named; 100 ids in 609 ms), and the bell asks at most a page of items.
* Reviewer P1 (SA-11-39: the action should complete when the audit write fails, retry and alarm): Pre-existing house pattern (link on main writes in the action's transaction, AUD-1b rolls back on a failed line); for a later row.
* Breaker m1 (a notify failing with P2002 was counted as a duplicate, losing the email): **fixed**: a duplicate only when the row is really there. N1 fail line. A failing notify still stops the run (the next run retries; the real store has no lasting cause, as the breaker found).
* Breaker m2 (an owner lookup throwing at once stopped the run): **fixed**, N1 fail line. m5 (a non-string id → 500): **fixed**, M1 fail line. m3 (un-file keeps a learned address): no source asks to forget it; noted, no change.
* **Breaker M1 (Major): Move and Un-file do not check that the person may open the records.** AG-10-83 §8 (AG-10 v1.26 line 1284): "`agent/communication:resolve-unmatched` plus access to both records"; rule 7 (line 933): in one's own mailbox, Move and Un-file "follow the role's normal permissions". As built (the Lead ruling), a person with the key who cannot open prospect P2 can un-file P2's email and then read its sender and subject in Unmatched, or move an email onto P2. **Fixed (Lead 53, 7 Dec):** Move and Un-file now need the key (firm mailbox) or ownership (personal mailbox) *and* that the person may open the record the email is filed to, and for a Move the target. The record's module answers through the optional `MailMatchPort.opens(viewer, records)`; the front office uses its own read rule (`agent/prospect:show`, plus `visibilityOf`/`sees` for leads, owner-or-sees-all for prospects). A module without `opens` lets nobody move or un-file (fail closed). A failure answers the same 404 (NOT_FOUND for the email, RECORD_NOT_FOUND for the target), so nothing leaks. A1 lines: keyholder who cannot open P2 → un-file and move refused; a move onto P2 refused; a key-less personal owner refused; pass: the same person moves between their own records and un-files; `opens()` unit lines; fail closed. When #5621 merges, `opens` is reconciled with #5621's `MailMatchRegistry.visible` in the merge (one rule, not two).
* Round 2: one final review and break of the merged code head (Lead 53: after main with #5621, so the merged code is reviewed once).

**Questions for the tech lead: answered by Lead 48 (7 Dec 13:0x IST).**
1. Attachments (G6): **decided, the recommended option**: PF-19mi part 4, after #5690 merges. It adds `attachments` to `MailboxMessage`, both adapters read them, and the sync stores each through FilesPort (the gate scans) into `attachment_file_keys`. No migration (the column exists).
2. Clients (G3): **decided, the recommended option**: the front office matcher stays leads and prospects ("not known": no front office client record). The row's client clause closes on the case side's matcher row.
3. Timeline (G7): **decided, the recommended option**: a small front office row after #5621, so the front office timeline reads `msg_email` for a lead or prospect.
4. Who may Move or Un-file: **Lead ruling**, as built (above, P1–P3).
5. Baton: **Lead ruling**: this PR waits for #5621 and stays a DRAFT. Main is merged in only after #5621 merges. Then come the two routes (Move and Un-file in `inbox-routes.ts`) and the NotificationPort line in #5621's `MailboxSync` provider, then a diff-only review round.

6. **Answered by Lead 53 (fix the Major): built, see the M1 line above.** Original question: record access on Move and Un-file. AG-10-83 §8 asks for "access to both records" on top of the key. Recommendation: after #5621 merges, Move and Un-file also require that the person may open the record the email is filed to (Un-file and Move) and the target (Move). Use #5621's `MailMatchRegistry.visible` (the record's own read rule); failing either gives the same 404. Fail lines: un-file and move of P2's email by a keyholder who cannot open P2; a move onto P2 by the same person; a key-less owner's personal email moved onto a colleague's prospect. Please rule. If it changes your ruling, it may need the founder.
7. Reviewer's question: an email filed to a record whose owner is deactivated should show in "Needs an owner" (AG-10-69 rule 10). Is there an X-row? I found none in BACKLOG; recommend a small runtime row after #5621.
8. **Question (permissions, a conflict between two rulings; AGENTS rule 2):** #5621 (PF-19ms challenge M4, merged) makes **Link** need agent/communication:resolve-unmatched for every entry, one's own personal entries too, citing AG-10-68 rule 7 ("filing follows the role's normal permissions"). Lead 48's ruling for **Move and Un-file** lets a personal mailbox's owner act without that key (P2 pass). As built here: Lead 48's ruling, unchanged (no silent change of a permission). Recommendation: align Move and Un-file with Link (the key for every email, personal ones too; still the owner only for a personal one), one line in `filedEmail` plus the P2 pass line turned into a fail line. Please rule; I change it only on your word.

Duplicate check: searched BACKLOG.md (PF-19mi, PF-19ms, PF-19mc rows), open PR titles for PF-19mi, Unmatched, mailbox sync and un-file (found #5621 PF-19ms and #5690 PF-19mc: wiring and the Unmatched routes are #5621's, so this PR dropped its own; #5690 changes ports/mailbox.ts, so attachments wait), main's code (no move or unfile anywhere; `mail.refiled` only for link), qa/BUGS.md (no PF-19mi row). Fresh origin/main 7f07ae66f6.
Docs read: none (no new library API).
Card unchanged: api-platform, api-front-office and api-features cards keep their frozen lines; this row's items are in each card's `MODULE.rows/PF-19mi-3.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotvrU8xYduBAUHssAv
