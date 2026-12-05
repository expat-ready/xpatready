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

Mutation: follow-ups.tsx stepWords SKIPPED without its reason -> j_36 C1 fail "Ben (no consent) reads Skipped: no consent" fails (exit 1)
Mutation: message-many-dialog.tsx stale ignores changed words -> j_36 C2 fail "changing the words after the preview asks for a new preview" fails (exit 1)
Mutation: follow-ups.tsx CANCELLED shown without its reason -> j_36 C3 "messages 2 and 3 Cancelled: recipe switched off" fails (exit 1)
Mutation: leads-page.tsx Message many not blocked by the search box -> check_fo12s BR-5 fail fails (exit 1)
Mutation: assignment-page.tsx no local check for nobody ticked -> check_fo12s BR-9 fail fails (exit 1)

## Checks and results
* `tests/journeys/j_36.ts`: 27/27 on fresh isolated copy `screens_j36b` (exit 0); second run below.
* `tests/check_fo12s_automation_browser.ts`: 45/45 on fresh isolated copy `screens_fo12s` (exit 0).
* `tsc --noEmit -p web/tsconfig.json` exit 0; eslint on every new and changed file: clean; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413 = base.
* `run-suites.sh --changed` selects ALL (shared web files), so the touched files' suites were run by their usage lines (results below); the PR's GitHub check runs the rest.

## On the demo
At :4400 after merge: sign in as a Case Manager, open a lead → Follow-ups → Add to follow-up; Leads → Message many → Preview → Send; as the Owner, Sales › Settings › Lead assignment. Turn a follow-up on first in My account › Automatic messages.

## Cost and context
US$0 (live AI off, live sending off: the local email adapter). Context share: about 45% of this session.

## Questions
None for the tech lead. Recommendation for later rows: a staff route listing the firm's services (so a rule can name one), and the AG-12 "Message many" template use.

Docs read: none (no new library API)
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-12s row only), open PRs (FO-12s, j_36, message many, R1.36: none), main's `web/src` (no `front-office/automation/`, no call to `automation/leads`, `message-many` or `assignment-rules`), `qa/BUGS.md` (none); none
Card unchanged: api-front-office (no api file changed); web-shell card's row items in `web/src/MODULE.rows/FO-12s.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQKs6732296civRwiW
