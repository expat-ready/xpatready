# FO-12s concept: follow-ups, Message many and lead assignment screens (R1.36 "Simple automation, message many with consent")

Row: FO-12s (screens), brief from Lead 26, 5 Dec, less its settings part (moved to PF-20s). No board (P-223 (4)): the tech lead approves after the fresh challenge (`challenge.md`). Board source: `design/board.html` (self-contained). Requirement text: `task-spec.py FO-12s` only (AG-2-31, AG-2-90, AG-2-91; AG-2-13 for assignment). Every wording and timing in the recipes is Sample (FO-12b's `library.ts`).
Duplicate check (5 Dec): BACKLOG*.md and done history, open PRs (titles: automat, FO-12, PF-20, message many, R1.36, follow-up, assignment), main's `web/src` (no call to `automation/`, `message-many`, `assignment-rules` or `lead-sharing`), `qa/BUGS.md`: none. FO-10 (parts 1-2, `api/src/front-office/assignment/`) and FO-4 (sales screens) are on main, so the assignment panel is in scope.

## 1. Job and journey
**Job:** let a firm's staff (a) see and control which follow-up recipes run and how each step sends, (b) put one lead or prospect into a follow-up and see what it is enrolled in, (c) send one message to a filtered lead list after seeing who is skipped and why, and (d) say who gets each door's new leads.
Personas: Owner/Admin (recipes, assignment), Case Manager (Message many, Add to follow-up), Case Officer (Add to follow-up). R1.36's three clauses are the journeys J1-J3 (§6).

## 2. Ten layers
* **Data, rules, engine, API:** none new. Built on FO-12b/c (#4964) and FO-10 exactly as their route heads state: `GET/POST /api/front-office/automation/recipes[/:key/on|off]`, `PATCH …/recipes/:key/steps/:position`, `GET …/automation/leads|prospects/:id`, `POST …/leads|prospects/:id/follow-up`; `POST /api/front-office/message-many/preview`, `POST /message-many`, `GET /message-many[/:id]`, `POST …/:id/cancel`; `GET/POST /api/front-office/assignment-rules`, `POST …/:id/off`. Templates for the picker: `GET /api/platform/templates` (PF-19c).
* **UI (new, all under `web/src/modules/front-office/automation/`):** `follow-ups-page.tsx` (recipes), `step-mode.tsx`, `add-to-follow-up.tsx`, `enrolled-in.tsx`, `message-many-dialog.tsx`, `message-many-results-page.tsx`, `assignment-page.tsx`, `contract.ts`. Mounted by one line each in `front-office/routes.tsx`, `sales/leads-page.tsx` (button), `sales/lead-page.tsx` and `sales/prospect-page.tsx` (panel + action), and the Settings menu entry: named in the PR as the only edits outside the folder.
* **Team's code:** `ERv2-frontend/.../pipeline/crm/sequences-panel.tsx` (mock bulk enrolment) is NOT copied: AG02-D9(6) asks one click to a library follow-up; bulk enrolment is AG-2-22 (Not built). **AI:** none (AI OFF identical). **Governance:** every change is the engine's audited call.

## 3. Business rules (source; test)
* **BR-1** A recipe is switched on/off only by `agent/template:configure` (AG-2-31 §8). Off says, before it applies, how many people are in it and that their queued messages will not send; the answer's `endedRuns`/`cancelledSteps` is said after ("Switched off. 3 people taken out; 4 queued messages will not send."). (AG-2-31 rule 1, R1.36 clause 3.)
* **BR-2** Each step row has Send automatically / Ask me first / Off (`mode` AUTO/ASK/OFF), its wait in words ("3 days after the step before") read-only with a link to Timings (rule 2, Part D3); wording opens read-only in R1 here (editing wording is the Automatic messages page's, PF-20s). A step marked Marketing says "Sent only to people who agreed to marketing email" (rule 5, §10).
* **BR-3** Add to follow-up: one action on an OPEN lead or ACTIVE prospect, `agent/prospect:sequence`; a picker of the four recipes, each said On or Off; the server's refusal words are shown as they come (off, already in it, quiet, no email). Not offered on a closed lead or a lost/won/Nurture prospect (rule 4, rule 9).
* **BR-4** Enrolled in (AG-2-94) on lead and prospect pages, `agent/prospect:show`: each run with its state, each step's due time in the firm's time zone and state in words (Queued, Sent, Skipped: no consent, Waiting for approval, Cancelled: recipe switched off), and the exit reason when ended (rule 8). The going-cold mark shows here too ("Going cold: no activity for 8 open days").
* **BR-5** Message many only on the Leads list, only with `agent/communication:bulk-send`, using the list's current filter (AG-2-90 rule 1; the engine knows `fo.sales.leads` only; clients list is "not known yet" there, said in §7).
* **BR-6** Nothing sends before the preview: counts "Will send to 2, skipped 1: no consent 1" plus every name with its reason, in the order of AG-2-91 rule 5 (rules 4, 7). Changing channel, template, subject, body or filter clears the preview; Send needs a fresh one (409 PREVIEW_AGAIN is shown in words).
* **BR-7** WhatsApp is offered only when connected; otherwise disabled with the reason (409 WHATSAPP_NOT_CONNECTED; rule 3, never a silent fall back to email).
* **BR-8** Results page: totals sent/opened/replied/skipped/cancelled and each person; Cancel while SENDING stops the queued ones and says how many were already sent (rules 6, 7).
* **BR-9** Assignment: Owner/Admin (`agent/prospect:configure-source`) set per door (web form, booking, any) and optional service: one person, or round robin among chosen active staff; a rule can be switched off; a lead added by hand is said to belong to its adder (AG-2-13b; server words).
* **BR-10** Every refusal is shown in the server's words next to the control; a 403 hides the entry (the menu and buttons follow the person's keys). 375 px: tables become stacked rows; every control reachable by keyboard; status never by colour alone.

## 4. Layout (EXPERIENCE §3)
* **Settings › Follow-ups** (`/front-office/settings/follow-ups`): Library list pattern without facets: four recipe cards, each with On/Off switch, people-in-it count, description, and its steps as rows (position · wait in words · Service/Marketing · subject · the three-way mode). See Question 1.
* **Message many:** Dialog (≤3 steps) from the Leads list: 1 Channel and template (subject, body prefilled from the template, editable) → 2 Preview (counts, names by reason) → Send. Then **Sales › Message many** results (`/front-office/message-many/:id`, list at `/front-office/message-many`).
* **Lead / prospect page:** a "Follow-ups" side section (Enrolled in + going-cold mark) and the action "Add to follow-up" in the actions menu.
* **Settings › Lead assignment** (`/front-office/settings/assignment`): a rules table (door · service · who · on) and an Add rule dialog. The firm's catch-all ("How new leads are shared", `lead-sharing`) is shown read-only with a link if a screen holds it; none does on main, so it is listed as a follow-up, not built here.
* States drawn: loading, empty (no rules; nobody enrolled; no sends yet), error with retry, refusal, partial (a send still going: progress line, refreshes every 5 s while SENDING), read-only (no configure key).

## 4b. Best in class
HubSpot sequences (enrol from the record in one click, per-step task vs automatic email), Mailchimp/Klaviyo (recipient count with suppressed contacts named before send), Intercom series (pause = queued messages withdrawn, stated). Beaten here: the skipped people are named with a reason, not just a number; switching off says what will not send before it happens.

## 5. Copy (examples)
"Will send to 2, skipped 1: no consent 1." · "Ask me first: the message waits on the Automatic messages page until someone approves it." · "Switch off Going-cold follow-up? 3 people are in it. Their queued messages will not send. Messages already sent stay sent." · Empty: "Nobody from this list will get it: every person is skipped. See why below." · "WhatsApp is not connected for your firm, so only email is offered."

## 6. Contract and tests
`contract.ts` types each answer above (no new endpoint). `tests/check_fo12s_automation_browser.ts`, one pass + one fail per BR, on scoring data, live AI off:
* **J1 (clause 1):** Owner turns on Going-cold follow-up; a cold lead with email marketing consent and one without; the clock passes step 1's time; Enrolled in shows Sent for the first, "Skipped: no consent" for the second. Fail line: recipe off → nothing enrolled.
* **J2 (clause 2):** Case Manager filters Leads, Message many, email, template; preview says 2 will get it, 1 skipped (no consent), with names; Send; results show 2 sent, 1 skipped. Fail lines: no bulk-send key → no button and API 403; change body after preview → Send asks to preview again.
* **J3 (clause 3):** with queued steps, Owner switches the recipe off; the dialog says the count; Enrolled in shows Cancelled: recipe switched off; the clock passes; nothing sent.
* Add to follow-up pass and refusal (quiet person); step mode Off → step skipped, next still runs; assignment rule round robin saved and a new web-form lead goes to the next person; Case Officer sees no Settings entries. keyboard-only, axe-core at 375/1024/1440; suite twice.
* `tests/journeys/j_36.ts`: written from J1-J3 (`Completes: R1.36` on the last PR).

## 6b. Capability or scaffolding
All capability; no scaffolding. Needed for the proof: J1-J3, Add to follow-up, Enrolled in. Also built (row text): step mode, assignment. Not built: bulk Add to follow-up (AG-2-22), clients-list Message many, approvals waiting and wording edits (PF-20s), lead-sharing screen.

## 7. Questions for the tech lead (recommendation first)
1. **Where the on/off lives (conflict):** AG-2-31 rule 1 and AG16-11 say the firm switches recipes "from its row on the Automatic messages page. The library has no on/off of its own"; PF-20s owns that page (`web/src/modules/platform/automation/`). The brief puts on/off and step modes in FO-12s. **Recommend:** FO-12s builds the recipe rows as a component in `front-office/automation/` (`recipe-rows.tsx`), shown now at Settings › Follow-ups; PF-20s mounts the same component on the Automatic messages page and the Follow-ups page then redirects there, so there is never a second switch. Alternative: FO-12s waits for PF-20s for clause 3 (delays R1.36).
2. **Message many template:** AG-12 has no "Message many" template use yet (AG-2-90 rule 2, Part D3). **Recommend:** the picker lists the firm's published email templates of any use plus "Write my own" (`templateKey` `fo.message_many.own`), subject and body editable; labelled Sample until AG-12 adds the use.
3. **Split:** **Recommend** two PRs: (A) Message many + Add to follow-up + Enrolled in (J2, clause 2); (B) Follow-ups page + assignment + j_36 (`Completes: R1.36`, J1, J3).

**Definition of ready:** acceptance test `tests/check_fo12s_automation_browser.ts` (J1-J3 above); row text from BACKLOG FO-12s; decisions needed: Questions 1-3.
