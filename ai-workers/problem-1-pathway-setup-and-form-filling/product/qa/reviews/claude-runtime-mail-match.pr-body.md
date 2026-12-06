Title: runtime: R1.52 PF-19mi part 1 — connected mailbox: inbound sync and matching (thread, front office addresses, Unmatched, learned addresses)

**PF-19mi part 1 (R1.52 connected mailbox, map row 52), runtime lane, from brief (a) of `product/design/ready-ahead-briefs-2026-12-06.md` (part 1 only).** Email in a connected mailbox is read on a per-firm job and filed to the right lead or prospect, or put in the Unmatched inbox; a person links an Unmatched email in one action and, if they say so, its address files by itself from then on. No migration (the PF-19m tables are on main), no new package, no route, no screen. Live AI off, fake provider only, US$0.

## Explainer
What changed: four new files. `ports/mail-match.ts` is the door through which each module tells the mailbox sync which of its records an email belongs to (`MailMatchPort.register(module, matcher)`), plus the one pure decision: one record → filed, several → Unmatched with each suggested. `messages/mailbox/sync/sync.ts` reads each connected mailbox of one firm from its provider cursor and files each new message: thread first (In-Reply-To of a filed email, or the same provider thread), then every module's candidates and the firm's learned addresses. `messages/mailbox/sync/unmatched.ts` lists the Unmatched inbox and links an entry to a record. `front-office/mail-match/matcher.ts` is the front office's matcher (an open lead's or an active prospect's person's email).
Why: R1.52's launch-day line (P-916) "replies filed"; the row's part 1 (AG-10-10's filing order with AI off, AG-10-12 Unmatched, AG-10-69 rule 4 personal mailboxes, SA-11-37 no content in logs, SA-11-39 one audit event type).
What could break: nothing that runs today: the sync is not wired into a feature yet (Question 1), so the running app does not call it. Once wired, a firm mailbox brings everything in; a personal mailbox stores only mail that fits a record.

## What and why
Part 1 of 2 of row PF-19mi (part 2: sending as the mailbox). Touch list as the brief names it: `ports/mail-match.ts`, `api/src/platform/messages/mailbox/sync/*.ts`, `api/src/front-office/mail-match/*.ts`, `tests/check_pf19mi_inbound.ts`, and the module-card fragments `PF-19mi-1` (platform and front office). Nothing else.

## Plan (as built)
1. `ports/mail-match.ts`: `MailRecord`, `MailCandidate`, `MailMatcher { kinds, match(q), exists(firmId, record) }`, `MailMatchRegistry` (one matcher per module; a record kind belongs to one module), `decide` (dedupe by record; 1 → filed with its rule; else Unmatched, at most 20 suggestions), `mailAddress` (whole address, lower case, display name dropped).
2. `sync.ts` `MailboxSync`: `syncFirm(firmId)` runs every CONNECTED mailbox of the firm in `withFirm`; `syncMailbox` opens the sealed tokens (re-sealed on refresh), reads `listChanges` from `sync_cursor` (at most 5 pages a run, Sample), skips a provider message id already stored, fetches, decides, stores the body through FilesPort (`mail/<mailbox>/<email>/body.txt`), then one transaction: the `msg_email` row (filed by RULE with its rule name, or not), the `msg_unmatched` entry with its suggestions, one audit line (`mail.filed` / `mail.unmatched`, ids and rule name only). A unique-index race (two runs at once) counts as a duplicate. A personal mailbox's email that fits no record is not stored (AG-10-69 rule 4). The firm's own connected addresses are never matched. Job `messages.mailbox.sync`: one per firm per 5-minute slot (key `messages.mailbox.sync:<firm>:<slot>`), the next queued at the end of each run.
3. `unmatched.ts` `UnmatchedInbox`: `list(ctx)` (firm mailboxes need `agent/communication:resolve-unmatched`; a personal mailbox's entries only its owner, whatever their keys); `link(ctx, id, { record, learnAddress })`: the record must exist in the firm (asked of the module that owns its kind), the entry goes LINKED, the email filed by STAFF, and with `learnAddress` the sender's address goes to `msg_address_link` (never one of the firm's own mailbox addresses); one `mail.refiled` audit line (`action: link`; SA-11-39's one event type, name proposed there).
4. `matcher.ts` `FrontOfficeMailMatcher`: `fo-lead` for an OPEN lead whose person has the address; `fo-prospect` for a prospect in an ACTIVE stage whose primary contact or subject person has it; merged-away people never; whole addresses only.

## Done when (this part); stop after 3 tries on the same test
Done when: `tests/check_pf19mi_inbound.ts` passes a pass and a fail for each of the row's part-1 cases (fake provider), and ci is green.
* A reply to a filed email files to the same record: **I1 pass** (In-Reply-To, new address → rule thread; same provider thread → same record) / **I1 fail** (a new email from that address outside the thread → Unmatched).
* An email from a prospect's address files to that prospect: **I2 pass** / **I2 fail** (a closed lead's address, and an address sharing only the domain → Unmatched, no suggestion).
* An address on two open records → Unmatched with both suggested: **I3 pass** / **I3 fail** (`decide`: one record found by two rules files; two records never).
* Linking from Unmatched learns the address and the next email files itself: **I4 pass** (rule learned-address; one `mail.refiled` line each) / **I4 fail** (linking without Add this address learns nothing; a second link → 409 RESOLVED; another firm's record → RECORD_NOT_FOUND).
* A personal mailbox's unmatched email is visible only to its owner: **I5 pass** / **I5 fail** (an Admin with the Unmatched key and another agent do not list it and cannot link it; an unknown sender is never stored).
* The same message fetched twice → one row: **I6 pass** (second run, cursor moved back, two runs at once) / **I6 fail** (the database refuses a second row of one provider id).
* No subject or body in any log line: **I7 pass** (every byte the process writes, and every audit line, searched for every subject and body sent) / **I7 fail** (a planted subject written to the log is found).
* Firm A's sync never files into firm B: **I8 pass** (an address on a prospect in both firms files to A's own) / **I8 fail** (B's prospect's address in A's mail → Unmatched with no suggestion, B holds no email; B's run on A's mailbox id → not connected; B's Admin lists none of A's and cannot link one).
* The job and the registry: **I9 pass/fail** (one run per firm per slot, the next 5 minutes on; a second owner of a kind refused).

Mutation: sync.ts the personal-mailbox skip removed -> I5 fail "an unknown sender in a personal mailbox is never stored" fails (to run before review)
Mutation: mail-match.ts decide files the first of several candidates -> I3 pass "Unmatched with both suggested" fails (to run before review)
Mutation: unmatched.ts seen() lets the resolve key see personal mailboxes -> I5 fail "an Admin ... does not see it" fails (to run before review)

## Checks
* `tsx studio/tests/check_pf19mi_inbound.ts`: 28 passed, 0 failed (exit 0) on c1b3f6e80d.
* `typecheck.mjs` (CI's own step, 12 GB heap): PASS, no new type errors (api 15 known, web 0).
* `run-suites.sh --changed origin/main..HEAD`: 93 suites chosen, running (result added before review).

## Review findings, each answered once
Round 1 (Opus reviewer and Opus breaker on c1b3f6e80d): running.

## Deviations (said, not silent)
* Learned addresses are read by the sync itself (rule `learned-address`), not by the front office's matcher as the brief's row text puts it ("the front office registers … learned links"): `msg_address_link` is a messages table (P-584: nothing outside `api/src/platform/messages/` writes the `msg_` tables) and a learned link can name any module's record (a case later), so one reader for every kind keeps it in one place.
* AG-10-69 rule 4 ("unknown senders in a personal mailbox are never brought in or stored") and the Done when's "a personal mailbox's unmatched email is visible only to its owner" both hold: an email that fits no record is not stored; one that fits several records is stored as Unmatched and listed to the owner only.
* An ENGAGED lead is not matched: the database makes every prospect's lead ENGAGED (`fo_prospect_lead_engaged`, AG-2-75), so the prospect is the record; matching both would send every prospect's email to Unmatched.
* Clients: the front office has no client record ("not known"); people on cases are the case side's matcher.

## Questions
1. **Question for the tech lead: wiring.** The touch list names no feature file, so `MailboxSync` and `UnmatchedInbox` are not yet bound in the app: no feature registers `MailboxSync.start(jobs, sync)`, the front office matcher, or a first `queue(jobs, firmId)` per firm (the job is per firm; a firm's first run needs either a call at connect in `connections.ts` or one sweep over firms, which is a bypass use in `firm-scope.ts`). Recommendation: part 2 (or PF-19ms, which adds the Unmatched routes) adds `api/src/features/platform-mailbox-sync.ts` and one `queue` call at the end of `connectIn`, so no bypass use is needed.
2. **Question for the tech lead: left-out work (P-582).** Not in this part, by the brief's Done when: the PF-18n notification to the record's owner (AG-10-11, needs a new `NOTIFICATION_KIND` in `ports/notifications.ts`, outside the touch list) and the timeline entry (the row says "each module's timeline reads it": a read in each record screen, PF-19ms). Attachments: `MailboxMessage` carries none yet (PF-19mc's port), so nothing to store. Recommendation: the notification goes with the wiring row of Question 1; the timeline read with PF-19ms.
3. The case side's matcher (subject reference, linked case people) is not built: "replies filed" needs only the thread rule (brief (a), open item 4).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only rows PF-19mi, PF-19mc, PF-19ms, PF-19m), open PRs (39 open at 15:20 IST: none on mailbox, mail-match, PF-19mi or R1.52), origin/main's code at de676f742 (no `ports/mail-match.ts`, no `api/src/platform/messages/mailbox/sync/`, no `api/src/front-office/mail-match/`; `msgUnmatched`/`msgAddressLink` written nowhere but the PF-19mc disconnect purge) and qa/BUGS.md (none); none. Checked again before push (15:45 IST): open PRs and origin/main as above; none.
Docs read: none (no new library API: Prisma `findMany`/`createMany({ skipDuplicates })`/`$transaction` and zod as across `api/src`; MailboxPort, FilesPort, JobPort as their ports say).
Breaker: yes (personal data, cross-firm).
Cost: US$0 (no model call; live AI off). Context share: about 40% of this session.
On the demo: nothing to see yet (no route or screen; not wired, Question 1); :4400 behaves as before.
Card unchanged: the row's items are in `api/src/platform/MODULE.rows/PF-19mi-1.md` and `api/src/front-office/MODULE.rows/PF-19mi-1.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTvifaZCwcF5TfZPBA
