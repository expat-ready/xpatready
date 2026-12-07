# Round 2: review of PR #5692, "runtime: PF-19mi part 3 (R1.52)" (final review of the merged code head)

Head reviewed: `ca15ab7cd0c933a91d6455b227abe66df2106baa` (branch claude/gracious-hamilton-atjh1d). It is the merge of origin/main
`1001bdda54` (which holds #5621, PF-19ms) into the branch tip `50f16521b6`. Round 1 reviewed `bc9dc0f609`.
Scope (REVIEW.md §6.2, diff only): e92c07ca3f (round-1 fixes), 50f16521b6 (record access) and the merge ca15ab7cd0
(conflict resolution, the two routes, the NotificationPort line). The PR's whole change is `git diff ca15ab7cd0^2 ca15ab7cd0`.
This is an API and service change with no screen, so there was no screen walk and no journey test. Journey score: n/a (no
screen; Move and Un-file have no buttons yet, which is a screens follow-up).
Risky (REVIEW.md §5)? Partly: it changes who may move or un-file an email (permissions) across personal and firm mailboxes.
It has no schema, migration, CI or money change.

**1 Important, 1 Nit, 0 Pre-existing**

## What I ran
* `tsx --tsconfig api/tsconfig.json tests/check_pf19mi_inbound.ts` on the head: **125 passed, 0 failed** (exit 0), as the PR says.
  I ran it again after the mutations below: 125/125, and `git status` was clean.
* `tests/check_pf28_inputs.ts` against an isolated copy on the runtime port :4436 (`tools/isolated.sh rev5692 4436 start`,
  stopped afterwards, database dropped): **51/51**, exit 0. The PR body left this check at 18/19 because no copy was running.
  The copy also started cleanly, so Nest resolves the new providers (NOTIFICATION_PORT in MailboxSync, the
  `ProspectNotificationLabels` feature with `Prospects` and `NotificationLabels`).
* Neighbouring suites: check_pf18np_port 11/11, check_features_registry 27/27, check_bypass_uses 52/52.
* `tsc --noEmit` ran out of memory in this sandbox (8 GB heap), so I could not run it. CI enforces types (§2).
* Mutations. Each was applied with sed, the suite was run, and the file was restored from a copy:

| # | Mutation | Result |
|---|---|---|
| 1 | `unmatched.ts:151` `mayOpen` always `true` (no record access) | 112/116, A1 fails red |
| 2 | `unmatched.ts` `filedEmail` without `mailbox: this.seen(ctx)` (the key and personal-mailbox wall) | M1, P1, P2 red |
| 3 | `unmatched.ts:182` Un-file's filing guard dropped | R2 fail (N2) red |
| 4 | `unmatched.ts:166` Move's filing guard dropped (round-1 mutation 2) | R2 race red |
| 5 | `unmatched.ts` Move without the target `mayOpen` | A1 move-onto-P2 red |
| 6 | `matcher.ts:67` owner lookup without `status: "ACTIVE"` | N1 fail red |
| 7 | `matcher.ts:68` every owner item answered as `prospect` (round-1 mutation 1) | N1 lead pass red |
| 8 | `sync.ts:240` without the "owner's own mailbox" test | N1 fail red |
| 9 | `sync.ts` one-user-firm test `<= 1` changed to `< 1` | N1 one-user fail red |
| 10 | **`features/platform-mailbox.ts:92` `notifications` dropped from `new MailboxSync({...})`** | **still 125/125** (I1 below) |

## Round-1 findings: each checked
* **I1 (AG-10-69 rule 7, one-user firm): fixed.** `sync.ts:241` counts the firm's ACTIVE staff for a firm mailbox. N1 has a
  fail line (one-user firm: nobody told) and a pass line (a second person: told). Mutation 9 shows the test works.
* **I2 (rule 9, `lead-replied`): fixed.** `NOTIFICATION_KIND.LEAD_REPLIED`, group CLIENT_MESSAGED_ME. The matcher names the
  notice (`MailOwner.notice`) and `ownerToTell` checks it against `NotificationKindSchema`. The web words are in `contract.ts`.
* **I3 (owner notice not proved): fixed.** There is an N1 pass for a lead, with item `lead` (mutation 7 red), and a closed-lead
  fail (`owner()` → null). The transaction proof checks `inside === outside + 1` inside notify, so the notice must use the
  transaction it was given; a notify that throws stores no email. Mutation 6 is red.
* **I4 (race guard untested): fixed.** R2 runs two Moves at once: exactly one moved, one 409 CHANGED, one audit line.
  Mutation 4 is red.
* **N1 (stale entry id): fixed.** `unmatched.ts:185` deletes by email id and `state != OPEN`.
* **N2 (misleading NOT_FILED): fixed.** `unmatched.ts:183` answers CHANGED when the email is still filed elsewhere. Mutation 3 is red.
* **N3 (L1 stubs `Prospects.read`): kept, with a reason.** The breaker ran the real `Prospects.read`. I accept this; it is a Nit and does not block.
* **P1 (an audit failure blocks the action): Pre-existing**, logged for a later row. I do not raise it again.
* **Breaker M1 (record access): fixed** through #5621's `MailMatchRegistry.visible` (`unmatched.ts:148-152`). Move and Un-file
  ask it for the record the email is filed to (`:144`, the email's own 404) and, for Move, the target (`:162`,
  RECORD_NOT_FOUND). A kind that no module owns is left out of `visible`, so nobody may act on it (fail closed; A1 line).
  Mutations 1 and 5 are red.
* **Breaker m1, m2, m5: fixed**, each with an N1 or M1 fail line. m3 (a learned address is kept) has no source line asking for a change. I accept that.

## The merge (focus 1): nothing dropped
* `ports/mail-match.ts`: main's `MailViewer`, `MailRecordLabel`, `MailMatcher.visible`, `MailMatchRegistry.visible` and
  `fakeMailMatcher.visible` are all kept. The branch's `owner?` and `MailOwner` are added. The branch's `opens?` and its duplicate
  `MailViewer` are removed. Against main there are only added lines (`git diff ca15ab7cd0^2 ca15ab7cd0`).
* `matcher.ts`: main's `visible` (with `inactiveStaff` and the labels) is kept unchanged. The branch's `opens` is gone. Its rule (a lead: `sees` with an
  owner who is no longer active counted as none; a prospect: all or own) is the same as main's `visible`. The branch's `owner` is kept unchanged.
* `unmatched.ts`: main's paging list, masked `via`, labelled suggestions, the key requirement for every Link and `visible` on
  Link are kept. The branch's `filedEmail`, `move` and `unfile` are kept unchanged apart from `mayOpen`, which now asks `visible`. Move gained the
  PF-28 "malformed id before the body" check (`:157`). `sync.ts`, `ports/notifications.ts` and `prospect-labels.ts` are byte-identical to the branch.
* `check_pf19mi_inbound.ts`: main's I1–I9 and S1–S4 lines are all present. The only lines replaced are `adminCtx`/`agent2Ctx` (now with the read keys,
  so that P1 fails on the mailbox wall and not on record access) and `.list()` → `.list().items`. The A1 lines now test
  `visible()`. Every file from the branch's 16-file change is in the merged diff.

## Routes and wiring (focus 2)
* `inbox-routes.ts:30-34`: `POST emails/:id/move` and `emails/:id/unfile` use `@AnyStaff`, `@HttpCode(200)`, `staffOf(r)`, and
  pass the id and body to the service, which decides. This matches #5621's `link`. H1 checks the metadata and the
  hand-off. The live PF-28 sweep covers the malformed id, wrong body and 1 MB inputs on the running copy (51/51).
* `platform-mailbox.ts:91-92`: the factory's parameter order matches `inject` (Db, binding, registry, NOTIFICATION_PORT,
  optional LocalFiles). The copy boots, so the token resolves. Nothing tests that the notice is actually wired (I1 below).

## Who may (focus 3)
* Firm mailbox: the resolve-unmatched key (P1). Personal mailbox: its owner only, an Admin with the key included (P2). Another firm: the one 404 (P3).
  Both records must also be openable (A1). Each case has its own fail line, and mutation 2 is red.
* **Question 8 is flagged correctly, not changed silently.** #5621 made Link need the key even for one's own personal entries
  (`unmatched.ts:108`, comment `:8-12`). Move and Un-file keep Lead 48's ruling: the owner needs no key, but still needs the record's read key
  (A1 rule-7 line). The body names the conflict, the source (AG-10-68 rule 7), a one-line fix and the test line that would
  turn, and waits for the Lead. A visible effect of leaving it open: a personal owner without the key can un-file an email
  into Unmatched but cannot link it from there (`canLink: false`); they can still Move it. The Lead should know this when ruling. I do not count it as a finding.

## Walls, race, privacy, audit (focus 4)
* **Firm walls.** Every new query is `firmScope` inside `withFirm`: `filedEmail`, both `updateMany`s, `deleteMany`, `create`,
  the count in the Un-file conflict branch, `matcher.owner`'s three reads, and `ownerToTell`'s staff count (inside the run's
  `withFirm`). P3 and the M1 cross-firm lines prove it.
* **Race.** Move and Un-file each update only "where the filing is still what I read" (`:166`, `:182`). The loser gets CHANGED or NOT_FILED and
  writes nothing. Mutations 3 and 4 are red.
* **Personal mail.** After an un-file the entry is OPEN behind `seen()`, so only the owner lists it (U1 fail line). The
  notice carries the record, never the email. A notice for a personal mailbox goes only to the record's owner when that is
  someone else, which is AG-10-11's intent.
* **Audit.** `mail.refiled` details hold action, kinds, ids and the rule name only. I7 searches every byte written and every
  audit line for subjects, bodies and `@sample.example`.

## Findings

**I1 (Important; claim the tests do not prove; bug class "wiring untested").** `api/src/features/platform-mailbox.ts:91-92`.
* The PR says this line makes "the owner notice run in the app" (body, "What it does"; "On the demo: the bell's 'A lead
  or prospect you own emailed' appears…").
* Mutation 10 removes `notifications` from `new MailboxSync({...})`, and every suite I ran still passes (pf19mi 125/125). The copy also
  boots. So if this line were lost in a later merge, the app would silently tell nobody: `SyncDeps.notifications` is optional, and
  "none → nobody is told" is the designed fallback. The only test that loads `mailboxFeatureFor` is the browser suite
  `check_pf19ms_browser.ts`, which does not assert notices.
* Fix (small; a failing test first): add an H1-style line to `tests/check_pf19mi_inbound.ts`. Take
  `mailboxFeatureFor("test").providers`, find the `MailboxSync` provider, assert `NOTIFICATION_PORT` is in its `inject`, call its
  `useFactory` with a fake `NotificationPort`, and assert that the built sync tells the owner. For example, run the
  N1 firm-mailbox case through it, or assert `(sync as any).d.notifications === fakePort`. Mutation 10 must then turn it red.

**N1 (Nit; wording).** `api/src/front-office/mail-match/matcher.ts:70-72`: the merge left two blank lines where `opens` was
removed, before `exists`. Remove one when you next touch the file.

## Questions (left-out work, REVIEW.md §1)
* Question 8 (Link versus Move and Un-file key rule) waits for the Lead's word. The `canLink: false` effect noted above is one more input for that ruling.
* G6 (attachments, part 4 after #5690), G7 (front office timeline row) and question 7 ("Needs an owner", AG-10-69 rule 10) are
  named in the body. I found no other gap in this diff.

Verdict note: this is round 2, so by REVIEW.md §6.3 the only verdicts are Approve or Block, and an Important still open is a Block for the tech lead to decide. The code itself is sound. Fixing I1 needs one test line, and that fix then gets a diff-only review of that push (the Lead's `Lead allows round 3:` line, or a fresh reviewer).

Reviewer: Block ca15ab7cd0c933a91d6455b227abe66df2106baa
