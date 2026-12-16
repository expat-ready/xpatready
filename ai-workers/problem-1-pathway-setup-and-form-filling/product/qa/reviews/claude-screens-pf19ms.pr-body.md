Title: screens: PF-19ms part 1 (R1.52) — Connect your email, the Unmatched inbox and the email on a record (read)

**Shared contract changed: `ports/mail-match.ts` gains `MailMatcher.visible` (with its contract case), so `run-suites --changed` selects all suites.** PF-19ms PR 1 of 2 (R1.52 connected mailbox: email connection), screens lane, from `design/briefs/PF-19ms.md`; concept approved on #5482. Reply is PR 2 and is not built here. Live AI off, US$0, fake mailbox only, no migration.

## Explainer
What changed: three new staff pages and one section on a record.
* **Settings → Connections** (firm mailboxes, key `agent/integration-mail-receive:manage`) and **My account → Email** (the person's own): one "Connect your email" button offering only the providers the server can connect (Gmail, BR-2); masked cards with their state in words (BR-3); Disconnect asks first with Cancel focused (BR-4); the provider's return lands on the page it started from (`LANDING_PATH` by kind) and its message is shown once and dropped from the address (BR-5).
* **Unmatched** (`/platform/unmatched`): pages of 50 with "Show more" and the total, each email's suggested records (only those the person may open, labelled), Link in one action with "Add this address to [record]?"; a role without `agent/communication:resolve-unmatched` sees Link greyed with the reason, and the API answers 403 in the same words (BR-6, BR-7, challenge M4); a colleague who linked first → "Already linked by a colleague." (409).
* **Email section** on a prospect's and a lead's page: the record's threads, newest first, each a disclosure button opening its messages oldest first; masked "via" line and the mailbox's own address masked in From/To/Cc; hidden for a role without `agent/communication:view`; a record the person may not open is the one 404 (BR-8 read, BR-9, M1-M3, M5).
* API: `GET /api/platform/unmatched` (cursor pages), `POST unmatched/:id/link`, `GET /api/platform/emails?kind=&id=`; `MailMatcher.visible` (front office matcher: show key and own-versus-all); the mailbox feature binds #5432's sync with `files` set and queues a sync on connect; on `PLATFORM_ENVIRONMENT=local` only, a fake mailbox with its own consent page and a test door `POST /api/platform/fake-mailbox/deliver` (the caller's own mailbox, or a firm one with the manage key) that queues the real sync job and waits for it (B1; the start fails if it is registered elsewhere).
Why: R1.52 (P-916, P-621): staff connect a mailbox, file what did not match, and read a record's email.
What could break: the Unmatched list's answer changed shape (`{total, items, next, canLink}`; its only caller, #5432's test, updated); `PF-19mc`'s landing is now by kind (its test updated); every port adapter must answer `visible` (contract test).

## Plan
1. API: `visible` on the port and front office matcher; Unmatched page and link rules; record email read; landing by kind; feature binding (sync with files, fake on local).
2. Web: `modules/platform/mailbox/*` (contract, Connections/Email, Unmatched, thread panel), account entries, routes, the two embed lines.
3. Test `tests/check_pf19ms_browser.ts` (42 checks), the related suites, walk, reviewer and breaker.

## Duplicate check
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-19ms only), open PRs' file lists (7 Dec), origin/main's code (no `web/src/modules/platform/mailbox/`, no Unmatched route) and qa/BUGS.md; none.

## Done when
* `tests/check_pf19ms_browser.ts` passes a pass and a fail for concept BR-1 to BR-7, BR-8's read and BR-9, keyboard only, axe-core clean at 1024 and 1440, and walk steps W1-W4 on the fake provider on an isolated copy (never :4400): 45 of 45.
* The suites of the touched files pass by their usage lines (`--changed` selects all: shared contract).
Mutation: the resolve-unmatched key check in `UnmatchedInbox.link` removed -> `tests/check_pf19ms_browser.ts` fails (BR-7 fail case: 41 of 42, run 7 Dec).
Stop after 3 tries on any failing step and report the exact error on the PR.

## Touched beyond the brief's list (each needed by a listed item)
* `api/src/platform/messages/mailbox/connections.ts`: an `onConnected` hook so a new connection queues its first sync.
* `tests/check_pf19mi_inbound.ts` (the list's new shape; its context gains the show keys `visible` reads), `tests/check_pf19mc_connect.ts` (landing by kind; its test app lists its two controllers), `tests/check_forms_qa53.ts` (the fake consent page and its two writes on the reviewed lists, as the fake calendar's).
* Card rows `api/src/platform/MODULE.rows/PF-19ms-1.md`, `api/src/front-office/MODULE.rows/PF-19ms-1.md`.

## Checks
Docs read: none (no new library API)
* `tests/check_pf19ms_browser.ts` on isolated pf19ms (4471, AI_LIVE=off, PLATFORM_IDENTITY=local): exit 0, 45/45 (3 fresh runs).
* check_pf19mi_inbound 66/66, check_pf19mc_connect 83/83, check_features_registry 27/27, check_pf6b_permission_rules 42/42, check_pf12_walls 111/111, check_pf1_module_routes exit 0, check_pf6a_frame_browser exit 0, check_fo4_sales_browser exit 0, check_forms_qa53 53/53 exit 0, check_pf28_inputs 51/51 exit 0 (both after fixes in 3d26bf9bad).
* `graph.mjs --check` exit 0; count-any 413 (same as main); API typecheck: no new error (15 pre-existing, in other tests).
On the demo: Settings → Connections, My account → Email and Unmatched in the account menu; the Email section on a prospect's and a lead's page. The demo has no real provider set up, so Connect says it is not set up there (the fake mailbox is local copies only).
Cost: US$0 (live AI off, no priced button).

## Questions
1. **Question for the tech lead: the seed's Case officer holds `agent/communication:resolve-unmatched`.** The challenge's M4 assumed it did not; the test therefore uses the Read-only role for the "cannot file" person. Recommendation: keep the seed (a Case officer files their own email), no change here.
2. **Question for the tech lead: touches beyond the brief's list** (above): each is a caller or a reviewed list of a listed change. Recommendation: accept.
3. **Question for the tech lead: the follow-up row PF-19mf** (the brief asks this PR to add it to `BACKLOG.md`; the lane's stop check refuses a builder's BACKLOG edit, P-314, so it is proposed here for the Lead to add): "PF-19mf · screens (platform messages: forward and attachments in the email thread) · Forward one message from a record's thread to an outside address, sent as the mailbox the thread arrived at (PF-19ms PR 2's Reply rule); inbound attachments listed on the message and opened through the files store by a short-lived checked link (AG-10-28); needs the sync to keep attachments (#5432 question 2). Touch: thread-panel.tsx, the mailbox port and sync, tests/check_pf19ms_browser.ts. Tests (pass and fail each): a forward from a firm mailbox joins the thread; one from a colleague's own mailbox's thread is refused; an attachment opens by a checked link; another firm's link is the one not-found. Source: AG-10-14, AG-10-28, AG-10-62 rule 3; Lead 42 answer 4 on #5482, P-582. Waits on PF-19ms PR 2 and PF-19mi part 2; reviewer + breaker; 1-2 PRs."
4. **Question for the tech lead: lead search in the Link panel.** It searches prospects only; a lead is offered when it is a suggestion. `GET /front-office/leads` exists (the reviewer's note), but its list carries views and filters for the leads page. Recommendation: a small follow-up (or this PR if you prefer: one more query in the panel).

## Review (Opus, P-303) and breaker
* Round 1 on 90b0a7c3f9df93d691cb0116ffc35e9db4ee241c: reviewer Changes (2 Important, 3 Nit; `screens/R1.52/review.md`, journey score 9.5/10); breaker Pass with fixes (2 Major, 5 Minor; `screens/R1.52/break-report.md`).
  * Review I1 (the "Already linked by a colleague" check raced the list refresh): the test waits for the row to leave; 3 fresh runs 45/45.
  * Review I2 (the lead half of `visible` untested): pass and fail on a lead with "everyone sees all" off, plus the unassigned case, each against the lead's own page. Mutation: the lead rule in `FrontOfficeMailMatcher.visible` removed -> `tests/check_pf19ms_browser.ts` fails (44/45).
  * Review Nit 3 (an address merely containing the mailbox's was masked): exact match only. Nits 1-2 (queries per row; millisecond cursor): left, reasons in review.md (fast today; rows are written in whole milliseconds).
  * Breaker M1 (Escape from the Link panel lost the row): the focus returns to that row's Link; new check failed on the old code, passes now.
  * Breaker M2 (after Disconnect the focus fell to the page): the confirmation closes after the work, the focus lands on "Connect your email"; new check.
  * Breaker Minors m1-m5 left for a follow-up (words and long text; none blocks).
* Round 2 on the diff 90b0a7c3f9..3932dba573: Approve, 0 Important, 2 Nit (the deactivated-owner lead branch untested: it can only hide a lead, never show one, checked by hand in round 1; a forged display name holding the mailbox address is now shown, the real address stays masked). Both left for the follow-up; reasons in review.md. The reviewer re-walked M1 and M2 by hand at 1440, 1024 and 400 px and ran the browser check on 3 fresh copies: 45/45 each.
* Fresh pack on the approved head (P-312, P-317): `tests/check_pf19ms_browser.ts` on fresh isolated copies, 3 runs by the lane and 3 by the reviewer, exit 0, 45/45; it walks W1-W4 like a person at 1440 (keyboard), then 1024.
* The commits after 3932dba57389848e8a708026e336d8cfd0455cf2 up to 561edf8851 are records only (this body file, review.md, the journey record).

* **Lead 46's red on 561edf8851 (fixed in 11b8903cad628366544db8c474b0f292902ac2bf):** (1) BK-2: FoldArrow on the two new disclosure buttons. (2) QA-779 J1-J6: the record's section was named "Email" (aria-labelledby), the same as the person's Email field; it is now "Emails", the test unchanged. (3) axe target-size at 375 px (pf10s, pf20s): this PR's three menu entries grew the small-screen menu to about 356 px, so focusing the page heading scrolled the Work links under the sticky header (probe: scroll 109 px); each small-screen menu row (`frame.tsx`) is now one line that scrolls sideways inside itself, the page itself never does, and the page no longer scrolls. Not run on main (the cause is this PR's entries, shown by the probe). After it, on fresh isolated copies: check_bk2_fold_outs 16/16, check_qa779_person_email_browser 15/15, check_pf10s_import_browser 21/21, check_pf20s_automatic_messages_browser 52/52, check_pf6a_frame_browser 52/52, check_fo4_sales_browser 47/47, check_pf19ms_browser 45/45, check_demo_link 10/10, each exit 0.
* Round 3 (diff only, as Lead 46 asked) on 561edf8851..11b8903cad: Approve, 0 Important, 2 Nit (at phone width the current page's entry can start out of sight in its row; the row's only scroll cue is the cut word), 1 Pre-existing (no scroll padding for the sticky header, WCAG 2.4.11). **Question for the tech lead:** one follow-up row for the two Nits and one for the pre-existing scroll padding; and this round needs your `Lead allows round 3:` line for review-rounds (REVIEW.md §6).
* The commits after 11b8903cad628366544db8c474b0f292902ac2bf up to 51db32d2a7 are records only.
* **CI red on 51db32d2a7, parts (9): check_ir4_firm_ready_browser (on main, not on this branch).** IR-4 FR4 pressed Tab at most 40 times on the Owner's Home; with this PR's three menu entries "Set your hours" needs 43, so Enter went elsewhere and waitForURL timed out. **The test change is by Lead 48's ruling on #5621** (a one-time exception to P-270): origin/main merged into this branch, and the fixed 40-Tab limit replaced with a bound counted from the page (focusable elements + 5); Tab never reaching the item still FAILS by name, and Enter is pressed only once it is reached. One commit, d5bd5622db8ad9f41c1439537960d7408ba0fa64: the merge (frame.tsx conflict: the one-line small-screen rows kept with main's `demoOn` on the Demo row) and the test change. Evidence on fresh isolated copies of the merged tree: main's old test exit 1 (the same TimeoutError); the new one exit 0, 22/22, FR4 {"presses":43,"bound":51}; Mutation: the item never reached -> `check_ir4_firm_ready_browser.ts` fails, "Tab never reached Set your hours in 51 presses (the page's focusable elements + 5)" (21/22); check_pf19ms_browser 45/45, check_qa779_person_email_browser 15/15, check_pf10s_import_browser 21/21, check_bk2_fold_outs 16/16, web tsc clean.
* Round 4 (diff only, Lead 48) on the merge's own side and the IR-4 test: Approve, 0 Important, 0 Nit (the reviewer's own run 22/22, {"presses":43,"bound":51}; the merge carries only this PR's 31 files, nothing of main lost).
* Every commit after d5bd5622db8ad9f41c1439537960d7408ba0fa64 is records only.

Staged for the Lead to post (P-911):
Reviewer: Changes 90b0a7c3f9df93d691cb0116ffc35e9db4ee241c
Reviewer: Approve 3932dba57389848e8a708026e336d8cfd0455cf2
Reviewer: Approve 11b8903cad628366544db8c474b0f292902ac2bf
Reviewer: Approve 51db32d2a718418909e6062a5b439221e5ee414c (posted by Lead 47)
Reviewer: Approve d5bd5622db8ad9f41c1439537960d7408ba0fa64

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKot4wcPWZxf6BSyZDcC
