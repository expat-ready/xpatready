No migration; no shared contract changed (no file under `api/`, `contracts/` or `ports/`; the screens call FO-12b/c's and FO-10's routes as their heads state). Edits outside `web/src/modules/front-office/automation/`: one mount line each in `front-office/routes.tsx`, `sales/lead-page.tsx`, `sales/prospect-page.tsx`, the Message many button in `sales/leads-page.tsx`, and two Sales menu entries in `sales/sales-frame.tsx` (concept §2).

## Explainer
What changed: staff can now see and use the firm's follow-ups and Message many from the screens. A lead or prospect page has a Follow-ups section: the going-cold mark, what the person is enrolled in (each message's due time and state in words: Sent, Queued, Skipped: no consent, Cancelled: recipe switched off) and an Add to follow-up action. The Leads list has Message many: write one email, preview who gets it and who is skipped and why ("Will send to 1, skipped 2: no consent 1, over the frequency limit 1." with every name), then Send; a results page counts it per person. Owners and Admins get Settings › Lead assignment: who gets each door's new leads (one person, or round robin).
Why: R1.36 "Simple automation, message many with consent" (AG-2-31, AG-2-90, AG-2-91; AG-2-13b for assignment). The engine (PF-20, FO-12b/c) and the Automatic messages page (PF-20s, #5118) were merged; nobody could add a person to a follow-up, see what they are in, or send Message many without the API.
What could break: (1) the three sales pages gain a section or a button: their suites are re-run here; (2) the Sales menu gains two entries (the phone-width links row now wraps); (3) nothing on the server changes, so every send still passes the engine's own checks (consent, quiet, frequency, recipe on) at send time.

## What and why
**FO-12s** (screens) from the approved concept r2 (`product/screens/fo-12s-automation/concept.md`, #5119 after its challenge), on the Lead 32 brief (6 Dec). Built: Add to follow-up, Enrolled in, Message many (consent, quiet and frequency skips counted and named before send), the results page, and the assignment panel. The recipes' on/off and step modes are PF-20s's page (concept Q1 settled by #5118: one switch, `/platform/automatic-messages`), so this PR adds no second switch.
* **Follow-ups section** (`follow-ups.tsx`; BR-3, BR-4): `agent/prospect:show` to see it (a 403 hides it), `agent/prospect:sequence` and an OPEN lead or ACTIVE prospect to add. The three follow-ups the server accepts (going cold, no-show, post-consult) by their library labels, with no On/Off label (challenge M2: the recipes read needs a key Case Managers lack); the server's refusal words shown in the dialog as they come.
* **Message many** (`message-many-dialog.tsx`; BR-5..BR-7): only with `agent/communication:bulk-send`; the list is the page's own server filter (view, source, owner, dates); while the search box or a custom-field filter is in use the button is off and says why (challenge M1). "Write my own" words with three merge-field insert buttons (concept Q2: no template picker in R1). A change to the words after the preview makes it stale and Send asks for a new preview (and so does the server's 409 PREVIEW_AGAIN). WhatsApp is not offered: the firm's provider is never connected in Release 1 (`whatsAppReady: false`), said in the dialog.
* **Results** (`message-many-results-page.tsx`; BR-8): totals sent, opened, replied, skipped, cancelled; each person; re-read every 5 s while SENDING with Cancel (confirm first), which says how many were already sent. Sales › Message many lists the person's sends.
* **Lead assignment** (`assignment-page.tsx`; BR-9): `agent/prospect:configure-source`; door (web form, booking) → one person or round robin among ticked people; Switch off. The firm's catch-all ("How new leads are shared") is a read-only first row and the dialog never offers any-door-any-service (challenge M4). Below 640 px the table becomes stacked cards (BR-10).

Not built here (named, not silently dropped): choosing a service in a rule (no route lists the firm's services to staff: a rule saved with one shows its name); bulk Add to follow-up (AG-2-22); Message many on the clients list (not known yet in the engine); a template picker for Message many (needs AG-12's "Message many" use); approving held steps and editing wording (PF-20s); editing the lead-sharing setting (read-only here). The concept put Add to follow-up in the actions menu; it is the section's own button (one click, beside what it changes, on both pages alike): said here, not silently.

## Plan
1. `tests/journeys/j_36.ts` first, from R1.36's three clauses (done, d9ce52fca). 2. Contract, Follow-ups section, Message many dialog and results, assignment page, mounts (done). 3. `tests/check_fo12s_automation_browser.ts`, one pass and one fail per rule, keyboard only, axe at 375/1024/1440 (done, 45/45). 4. Suites of the touched files. 5. Reviewer and breaker (sends messages) on the exact head. 6. j_36 twice on fresh isolated copies.

## Done when; stop after 3 tries on any one step
`tests/journeys/j_36.ts` passes all three clauses by screens twice on fresh isolated copies; `pr-suites` and `ci` green; gate line staged; pushed. Each clause's test, with a pass and a fail:
* **C1** "a recipe sends at its time only with consent": fail first, the follow-up off → Add to follow-up refused in the server's words, nothing enrolled; on → Ana (consent) message 1 Sent, messages 2-3 Queued; Ben (no consent) "Skipped: no consent"; underneath one message out for Ana, none for Ben (his one row SUPPRESSED by the gate).
* **C2** "message-many skips and counts": the preview reads "Will send to 1, skipped 2: no consent 1, over the frequency limit 1." with each name and reason; changed words → preview again, Send off; Send → results sent 1, skipped 2; only Cleo got it; fail: the Case Officer has no button and the server refuses 403.
* **C3** "switching a recipe off stops queued sends": the dialog names 2 people; "4 queued messages cancelled"; Ana's messages 2-3 "Cancelled: recipe switched off", run "Ended: recipe switched off"; nothing still queued, nothing more written; pass after: switched on again, a new enrolment runs.
* The row's pack `tests/check_fo12s_automation_browser.ts`: BR-3..BR-10 pass and fail each, keyboard-only Add to follow-up, axe-core at 375/1024/1440 on every new screen, no sideways scroll.

Mutation: automation/contract.ts stepWords SKIPPED without its reason -> j_36 C1 fail "Ben (no consent) reads Skipped: no consent" fails (exit 1)
Mutation: message-many-dialog.tsx stale ignores changed words -> j_36 C2 fail "changing the words after the preview asks for a new preview" fails (exit 1)
Mutation: automation/contract.ts stepWords CANCELLED without its reason -> j_36 C3 "messages 2 and 3 Cancelled: recipe switched off" fails (exit 1)
Mutation: leads-page.tsx Message many not blocked by the search box -> check_fo12s BR-5 fail "with the search box in use, Message many is off and says why" fails (exit 1, 49/50)
Mutation: leads-page.tsx saved view showing no leads not blocking (review I1) -> check_fo12s BR-5 fail "a saved view that shows no leads" fails (exit 1)
Mutation: leads-page.tsx Message many dialog not remounted per open (review I2) -> check_fo12s BR-6 fail "after Cancel and reopen there is no preview" fails (exit 1, 48/50)
Mutation: message-many-dialog.tsx request id kept after a new preview (break M2) -> check_fo12s BR-6 fail "a lost answer ... a second send with a new request id" fails (exit 1, 49/50)
Mutation: message-many-dialog.tsx Preview not locked after an unconfirmed Send (break r2 M1) -> check_fo12s BR-6 fail "after a lost answer the words and Preview are locked" fails (exit 1, 52/53)
Mutation: leads-page.tsx a failed leads list not blocking Message many (break r2 m2) -> check_fo12s BR-5 fail "with the leads list failed, Message many is off" fails (exit 1, 52/53)
Mutation: message-many-dialog.tsx closing allowed while a Send is in flight (break r3 M1) -> check_fo12s BR-6 fail "a Send in flight keeps the dialog open through Escape and Cancel" fails (exit 1, 55/56)
Mutation: message-many-dialog.tsx the kept request id not reused on reopen (review r3 R3-1) -> check_fo12s BR-6 pass "reopened with the same words, Send repeats the unconfirmed click's request id" fails (exit 1, 54/56)
Mutation: message-many-dialog.tsx a 5xx counted as a confirmed answer (review r3 N1) -> check_fo12s BR-6 fail "a 503 with a body and then a 429 keep the words and Preview locked" fails (exit 1, 55/56)
Mutation survived (equivalent, recorded): assignment-page.tsx local "Tick at least one person." check removed -> BR-9 fail still passes, because the server refuses round robin with nobody ticked in the same words and saves nothing; the local check only saves a round trip.

## Checks and results
* `tests/journeys/j_36.ts`: 27/27 on fresh isolated copy `screens_j36b` (exit 0, at 23491a95b); 27/27 on fresh isolated copy `screens_j36c` started and stopped in the same command (exit 0, at 7ecab87c79); 27/27 on fresh copy `screens_j36d` (exit 0, at a654e2763); 27/27 on fresh copy `screens_j36e` (exit 0, at 165d949c2).
* `tests/check_fo12s_automation_browser.ts`: 45/45 on fresh isolated copy `screens_fo12s` (exit 0).
* `tsc --noEmit -p web/tsconfig.json` exit 0; eslint on every new and changed file: clean; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413 = base.
* `run-suites.sh --changed` selects ALL (shared web files), so the touched files' suites were run by their usage lines (results below); the PR's GitHub check runs the rest.

## On the demo
At :4400 after merge: sign in as a Case Manager, open a lead → Follow-ups → Add to follow-up; Leads → Message many → Preview → Send; as the Owner, Sales › Settings › Lead assignment. Turn a follow-up on first in My account › Automatic messages.

## Cost and context
US$0 (live AI off, live sending off: the local email adapter). Context share: about 45% of this session.

## Review and break rounds
* **Reviewer round 1** on 23491a95b: Changes (I1, I2 Important; N1-N3 Nit; P1 Pre-existing). I1 (Message many on while the page shows no list) and I2 (a preview surviving Cancel and reopen) fixed in 242c8f561 with fail lines in the browser suite; N1 (no-key words) and N3 (the zone said: the automation read carries no firm zone) fixed in 242c8f561; N2 (prospect page untested) tested in 242c8f561. P1 = break M1 below.
* **Breaker round 1** on 23491a95b: Changes, 0 Blocker, 2 Major, 10 Minor (`product/screens/fo-12s-automation/break-report.md`).
  * M2 (a later Send reusing an earlier send's request id; "Not sent" after a lost answer) fixed in d58d68512: a new request id with each fresh preview, and a lost answer reads "We could not confirm the send…"; fail line in the browser suite (a dropped answer, then a second send with a new id).
  * M1 (Send reaches someone the preview never listed) is the server's: FO-12c's preview key covers the words and the filter, not the people (`api/src/front-office/automation/bulk/service.ts`), outside this screens row. Screen part fixed in d58d68512: the results page says its counts are the server's when Send was pressed, and the preview says the list is read again at Send (everyone still checked for consent and the frequency limit). Server part: Question 1.
  * Minors fixed: m1 and m7 (242c8f561), m2 (the dialog names its list), m3 (one Add per click), m4 (a 5xx detail never shown), m5 (zone said, 242c8f561), m6 (field errors follow the words; trailing spaces do not stale the preview), m8 (focus to the heading after Cancel the send), all in d58d68512. Not fixed, listed: m9 (Switch off on a stale page turns off a replaced rule: FO-10's server has no version check), m10 (at 375 px Send is enabled with names below the fold: the counts line sits above them and says the number).

* **Reviewer round 2** on 7ecab87c79 (diff since 23491a95b): Approve, 0 Important, 2 Nit; checks 50/50 and j_36 27/27 on its own fresh copies. N4 (focus after Cancel the send falls to the page body) fixed in a654e2763: a confirmed cancel sends focus to the heading, decided at the answer. N5 ("(before the search box)" in the To line can never apply) fixed in a654e2763: the line says each chip's list ("your open leads", "unassigned leads", "all open leads").
* **Breaker round 2** on 7ecab87c79: Changes, 0 Blocker, 1 Major, 2 Minor.
  * R2-M1 (an unanswered or lost Send forgotten by a new preview, so Send again made a second send) fixed in a654e2763: until a Send is confirmed the words, merge buttons and Preview are locked, Send again repeats the same request id, and Cancel becomes "Close and check", which opens Sales › Message many. Fail line: a dropped answer leaves Preview off and the words read-only; pass lines: Send again makes one send with the same id, and a later send with new words in a fresh dialog is a second send with a new id.
  * R2-m1 (round-1 m8 focus) is review N4, fixed as above; no test, because the local adapter never stays Sending (the reviewer and the breaker both note it).
  * R2-m2 (Message many on while the leads list loads or has failed) fixed in a654e2763: off with "no list is shown" when the list failed, "once the list has loaded" while it loads; fail line with the list answering 500.
  * Carried: round-1 M1 server part (Question 1), m9 and m10 (listed, unchanged).
* After a654e2763: `check_fo12s_automation_browser.ts` 53/53 on fresh copy `fo12s_r4` (exit 0); `j_36.ts` 27/27 on fresh copy `screens_j36d` (exit 0). Round 3 is a fresh reviewer's whole-head review (REVIEW.md §6).

* **Round 3** on b35250bd15 (a fresh reviewer's whole-head review, REVIEW.md §6, and the breaker): Changes.
  * Fresh reviewer R3-1 (Important) and breaker R3-M1 (Major), one cause: closing the dialog while a Send is in flight (or after a lost answer) forgot the click, and the list could not yet show the send, so the same words could go twice. Fixed in 165d949c2: the dialog does not close while a Send is in flight (Cancel, Escape and the X keep it open and focus its "Sending" line); an unconfirmed click's request id is kept above the dialog (this tab's session storage) and reused when the same words and list are sent again, so the server answers with the send it already made; "Close and check" opens Sales › Message many, focus on its heading, saying the last send was not confirmed. Fail lines: a slow Send held open through Escape and Cancel, then one send; reopened with the same words after a lost answer, the same request id and one send.
  * Breaker R3-m2 (a gateway's 4xx after a lost answer unlocked the words) fixed in 165d949c2: the doubt stays for that opening until a send is confirmed. Fail line: a 503 with a body, then a 429, keep everything locked and show no detail; then one send.
  * Breaker R3-m1 (focus to the page body while Send is busy, after Escape while pending, after Close and check) fixed in 165d949c2 as above.
  * Fresh reviewer R3-N1 (tests prove less than the fix) fixed in 165d949c2: the 503 line and the Escape-to-list line.
* After 165d949c2: `check_fo12s_automation_browser.ts` 56/56 on fresh copy `fo12s_r5` (exit 0); `j_36.ts` 27/27 on fresh copy `screens_j36e` (exit 0).

## Questions
1. **Question for the tech lead (break r1 M1, server, FO-12c):** the preview key should cover who is on the list, so a Send to a list that changed since the preview answers 409 PREVIEW_AGAIN instead of reaching people never named. **Recommend** a small FO-12c fix row (runtime): add the sorted recipient party ids to the hash in `#previewKey`, with a pass and a fail test in `check_fo12c_bulk.ts`; the screens already handle PREVIEW_AGAIN. Until then the screens say the list is read again at Send. Is that acceptable for this PR's label, or must the row land first?
2. Later rows (recommendation): a staff route listing the firm's services (so a rule can name one); the AG-12 "Message many" template use; FO-10's rule save and off with a version (break m9).

Docs read: none (no new library API)
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-12s row only), open PRs (FO-12s, j_36, message many, R1.36: none), main's `web/src` (no `front-office/automation/`, no call to `automation/leads`, `message-many` or `assignment-rules`), `qa/BUGS.md` (none); none
Card unchanged: api-front-office (no api file changed); web-shell card's row items in `web/src/MODULE.rows/FO-12s.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQKs6732296civRwiW
