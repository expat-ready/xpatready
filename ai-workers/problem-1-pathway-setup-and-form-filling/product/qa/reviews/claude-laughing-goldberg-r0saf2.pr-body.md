Title: screens: R1.52-F3 (QA-927) — Move and Un-file a filed email from the record's Emails section

No migration. No changed shared contract (one new web file, one edited web file, one new check; no API change).

## Explainer
What changed: on a lead's or a prospect's page, each message in an open email thread now has two buttons, **Move…** and **Un-file**. Move opens a side panel where the person searches the prospects and open leads they may see, picks one and moves the email there. Un-file asks first, then sends the email back to the Unmatched inbox. The server already did both and writes one `mail.refiled` audit line per action (PF-19mi part 3, #5692); this PR adds the controls that call it.
Why: QA-927 (qa capability R1.52, 8 Dec): the API could move and un-file, but a person had no way to do it on the screen (walk step P13b failed).
What could break: (1) Only people with the "resolve unmatched" permission see the buttons, and never on a colleague's own mailbox's mail (the server refuses both); a Read-only person sees the thread without them. (2) Just before either action, the screen re-reads the record's emails. If a colleague moved or un-filed the email in the meantime, nothing is sent and the panel says so; without this, the route would move the email again from the colleague's record.

## What and why
Row R1.52-F3 (QA-927, Minor), item R1.52 (Connected mailbox). The founder's "Yes, start it" (9 Dec, via Founder desk 16); row drafted by Lead 77.
* `web/src/modules/platform/mailbox/refile.tsx` (new): `useRefile(record, heading)` gives each message an actions group (Move…, Un-file) and one Move panel and one Un-file confirmation for the section. `mayRefile` shows the actions only with `agent/communication:resolve-unmatched` and not on a COLLEAGUE thread. Move searches FO-2's own lists (`/front-office/prospects`, `/front-office/leads?view=all`), leaves out the record the email is on, and needs a choice ("Choose a record first."). Un-file opens a Dialog with Cancel focused. After either: the toast says what happened ("Moved to Client F Sample." / "Un-filed. It is back in Unmatched."), the record's emails and Unmatched refresh, and the focus goes to the Emails heading (the message has left). Cancel or Escape gives the focus back to the button that opened it.
* `thread-panel.tsx`: the heading takes focus (`tabIndex=-1`); each open message shows the actions; the section renders the panel and dialog.
* The routes, the audit line and the permission rules are unchanged (runtime's, #5692).

## Plan
One S PR: the control (screens only), its browser check, then reviewer and breaker.

## Done when
- Move and Un-file work from the screen and are audited: `tsx studio/tests/check_r152f3_refile_browser.ts <port> <db>` exits 0 on a fresh isolated copy (M1 move by screen → `fo-prospect:<id>:STAFF` and one `mail.refiled` move line; U2 un-file by screen → OPEN in Unmatched and one `mail.refiled` unfile line; plus the fails: nothing chosen, the own record not offered, a stale screen after a colleague's move, Cancel, a Read-only person with no controls and a 403).
- a browser check passes (the same check, with axe-core WCAG 2.2 A/AA on the section, the panel and the confirmation, and 400 px with no sideways scroll).
- ci, pr-rules and pr-suites green.
- a fresh reviewer's `Reviewer: Approve <full sha>` names the head.
- stop after 3 tries on any failing step.

## Checks and results (this copy, exit codes)
- `check_r152f3_refile_browser.ts 4441 xr_studio_r152f3` on a fresh isolated copy (live AI off, PLATFORM_IDENTITY=local): exit 0, 16/16 twice at b7dda58893; 19/19 with checks M4-M6 at the head.
- run-suites.sh --changed origin/main..HEAD selects ALL ("every browser suite: src/modules/platform/mailbox/refile.tsx: no route found"), so per /next §4 only the touched files' suites ran here and CI runs the rest: `check_r152f3_refile_browser.ts` (above) and `check_pf19ms_browser.ts` (thread-panel's suite), exit 0, 45/45 at b7dda58893.
- graph.mjs --check: exit 0
- count-any.mjs --against origin/main: exit 0 (413 = base)
- tsc (web): exit 0; eslint (mailbox folder and the check): exit 0.

## Mutation
- Without the re-read before Move (the first build of this PR), the check fails: exit 1, 12/14. The stale screen moved the email a second time, from the colleague's record (`mail.refiled` 2 lines, `move,move`), with no words shown.
- Without the company-prospect search (break r1 M1), M3 fails: exit 1 (the option never appears, `mail.refiled` 0 lines). The code was restored after.

## Duplicate check
Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md ("un-file", "unfile", "Move"), open PRs (R1.52, mail, 19m, move, unfile, reply: only #5694, PF-19mx records), main's `web/src` (no Move or Un-file control) and qa/BUGS.md (QA-927 itself); none.

## On the demo
:4400 → sign in as the Owner → a lead with a filed email (connect the firm mailbox first: Settings → Connections) → Emails → open a thread → Move… or Un-file.

## Cost and context
US$0: no model call, live AI off. Context: about 30% of this lane's window.

## Review
- Round 1 (fresh screen-reviewer and screen-breaker on 5a9a1c7488): **Changes**. The reviewer approved with 2 Nits (`screens/R1.52/review-f3.md`); the breaker found 1 Major and 7 Minors (`screens/R1.52/break-report-f3.md`).
  - Nit 1 (words for an unknown failure) and Nit 2 (the stale guard on Un-file is not tested): fixed in 9c552368e5, with check U3.
  - M1 (company prospects never offered): fixed in b7dda58893, with check M3 (fails without the fix).
  - m1 (a 409 leaves the list stale), m3 ("a colleague" when it was you), m4 (Esc closes a busy Move), m5 (another thread opens by itself), m6 (accents and spaces) and m7 (results cut at 20 with no word): fixed in b7dda58893.
  - m2 (the re-read is skipped above 500 emails) and m8 (the lists are capped at 500 and searched in the browser): left as follow-ups; see Questions.
- Round 2 (b7dda58893, diff since 5a9a1c7488): **Changes**. The reviewer approved with 1 Nit; the breaker found 1 Major and 6 Minors (`screens/R1.52/break-report-f3.md`, Round 2).
  - Review Nit 5 (three fixes had no test): checks M4 (the 20-match line) and M5 (a server 409 reads the list again; fails without the refresh), in 6dab33de77.
  - Break N1, Major (a colleague's move that lands between the screen's re-read and its POST is moved again): **resolved as Pre-existing, not fixed here** (LR-133 reason): the routes take no "expected from" record and move the email from wherever it is (`api/src/platform/messages/mailbox/sync/unmatched.ts:159-186`, PF-19mi part 3, #5692, runtime's). The screen cannot close a race the API leaves open; review round 1 filed the same gap as Pre-existing 3. A runtime follow-up is asked for below.
  - N2 (a 409 shows the server's "Reload and try again" though the list is fresh), N3 (ł, ø, ß, full-width letters, curly apostrophes in search), N5 (a vanished chosen record taken for the email having left; now the server's words, the lists read again, check M6) and N6 (the 20-match line is announced): fixed at the head.
  - N4 (moving a thread's first message collapses the rest of that thread) and N7 (a record made after the lists loaded shows after up to 60 s, the cache Unmatched's Link already uses): left, Minor.
- Round 3, a fresh reviewer on the whole head d3786350ba (REVIEW.md §6): **Approve**, 0 Important, 1 Nit, 3 Pre-existing; check 19/19, exit 0; journey 9.5/10. It agrees N1 is Pre-existing (the API's contract), on condition that the Lead logs the runtime row asked for below.
  - Nit 6 (a 409 SAME_RECORD, possible only after the email left this record, does not refresh the list): left. It is a Nit, and a code change would reopen review.
  - Pre-existing 7 to 9 are the same as N1, m8 and m2 (see Questions).
  - This commit adds only records (this body and the review file); the reviewer's Approve names the head that holds them.

## Questions
- Question for qa (and the tech lead): the walk's P13b (`tests/qa/check_qa_r152_walk.ts:149`) looks for a Move/Un-file button on the lead page without opening a thread. The controls are on each message, inside an opened thread (a thread can hold emails a person moves one by one). Recommendation: P13b opens the lead's thread first (`[data-email-thread-toggle]`), then looks for `[data-email-move]`/`[data-email-unfile]`.
- Question for the tech lead (break r2 N1, Major, resolved here as Pre-existing): the move route moves an email from wherever it is now; it takes no "expected from" record. This screen re-reads before sending, which leaves a gap of one request and does not help on a record with more than 500 emails (break m2). Recommendation: a runtime follow-up adds an optional `from` record to `MoveBody` and the unfile body (409 CHANGED when it differs), and this screen sends it then; not needed for QA-927.
- Question for the tech lead: the record picker (this panel and Unmatched's Link) searches the browser's copy of the leads and prospects lists, and each list stops at 500 rows (`leads.ts:61`, `prospects.ts:226`), so an older record cannot be found (break m8, review Pre-existing 4). Unmatched's Link also misses company prospects and accents (break M1 and m6 apply there too). Recommendation: one follow-up row adds a server-side record search (leads, individual and company prospects) and both pickers use it.

Docs read: none (no new library API; the app's own Panel, Dialog and react-query as used in unmatched-page.tsx)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrtScgrzBXm79L6zK3
