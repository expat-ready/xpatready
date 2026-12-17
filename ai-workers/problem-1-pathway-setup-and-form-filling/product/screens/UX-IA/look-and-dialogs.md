# Look, dialogs and pop-ups per screen (the founder's addenda 3-6) · UX-IA-PER-SCREEN

The founder's addenda (Desk 4 on #7546, 17 Dec): best-in-class colour, shade, elevation, type and headers (P-1059); dialogs and pop-ups designed for every screen; tabs only for distinct jobs, and scroll-spy for one-story pages (P-1060); workspace tabs for records only (P-1063). The rules are G11, G12, G16 and G17 in `README.md` §7, built on UI-SHELL-POLISH concept §11. This file applies them to the **Film 1 and tour screens first** (README §4). The after-the-film screens follow the same rules; their own dialogs are listed at the end.

**How to read the tables.**
* **Kinds of overlay:**
  * **Panel:** a right panel, 560 px (shell §11.1).
  * **Confirm:** a centred yes/no dialog.
  * **Menu:** a raised list of choices.
  * **Pop-over:** a raised card that opens on click.
  * **Message:** a toast at the bottom left, about 6 s, with Undo where the act can be undone.
* **Every panel** has a pinned header, field sections, a "There is a problem" summary, and a pinned footer (Cancel on the left, the primary on the right).
* **Every confirm** names the thing and what happens.
* **Every message** says what happened in the past tense.
* **"Selected"** is level 4: primary-50 with a 3 px bar. **"Needs you"** is a 3 px orange bar plus the words.

---
## Home
* **Shade and highlight:**
  * The page is level 1, the stat cards and section cards level 2.
  * Each Needs-you row carries the needs-you bar only when it is overdue; due-today rows carry the orange "Today" chip only.
  * Stat numbers are 24/600 tabular.
  * Nothing else is tinted. "Your firm is ready" uses the done tint.
* **Tabs and scroll-spy:** none (one short scan).

| Trigger | Kind | Title / words | Inside | Primary | Notes |
|---|---|---|---|---|---|
| Open a case (header) | Panel | Open a case · Start an application for a client. | Program · Client (search or new) · Case team (shell §11.1) | Open the case | shell's UI-8 mockup is the reference |
| Add a lead | Panel | Add a lead · Someone who asked about working with you. | Person (name, email, phone) · What they asked (service, message) · Source · Owner (optional) | Add the lead | duplicate check before save: "Mateo Silva may already be a lead · Open it" |
| Review (row) | Panel | Review IMM 5532 · Wei Ling Tan | the filing's checks (§ Review tab) | Approve / Return with notes | opens beside Home, Home stays |
| Mark done (row's circle) | Message | "Task marked done · Undo" | — | — | — |
| Stat card "?" | Pop-over | the tooltip words (home.md item 5) | — | — | keyboard: focus shows it |
| Join (Today row) | outside | opens the video link in a new tab, labelled | — | — | N3 |
| "Show" on Your firm is ready | in place | expands the 7 done items | — | — | — |

## Leads (list) and Lead page
* **Shade and highlight:**
  * The toolbar and table share one level-2 surface; the selected view segment is level 4.
  * "Not taken" rows carry the needs-you bar; "Going cold" rows carry the warn tint chip plus words.
  * Hover is neutral-50, and there are no zebra rows.
  * Lead page: cards are level 2, and the Owner card shows "Not taken" with the needs-you bar.
* **Workspace tab:** the Lead page opens as "Lead · Mateo Silva".

| Trigger | Kind | Title / words | Inside | Primary | Notes |
|---|---|---|---|---|---|
| Views ▾ | Menu | Save current filters as a view… · Your views · Shared with the firm | rename, share, delete per view | — | built (AG-2-23) |
| Save current filters as a view… | Panel | Save this view | Name · Share with the firm (switch) | Save view | message "View saved" |
| More filters | Panel | More filters | Service · Owner · Office | Show 10 leads | the count updates live |
| View (toolbar) | Menu | Columns (checkboxes) · Density: Comfortable / Compact | — | — | remembered |
| Row kebab | Menu | Take · Start a prospect · Close as not a fit | — | — | — |
| Take | Message | "You took Mateo Silva" · Undo | — | — | — |
| Close as not a fit | Panel | Close as not a fit | Reason (list) · Note (optional) | Close lead | small panel (one field group) |
| Bulk "Assign to…" | Menu | the staff list with their open counts | — | — | message "4 leads assigned to Wei Chen · Undo" |
| Duplicates banner "Review" | Panel | 2 leads may be the same person | side by side, the fields that differ | Merge | then confirm "Merge into Mateo Silva? The other lead closes." |
| Book a consultation (Lead page) | Panel | Book a consultation | Type · Host · Time (slots, "Times in Toronto time.") · Where | Book | message "Booked for Fri 18 Dec, 15:00 · Send invite email" |
| Start a prospect | Panel | Start a prospect from this lead | Service · Value (CAD) · Owner · People on the matter | Start the prospect | the lead shows "Now a prospect" |
| Log a call / Send email | Panel | Log a call · Send an email | Call: when, outcome, note / Email: template, words, preview | Save / Send | — |
| More › Delete | Confirm | "Delete the lead Mateo Silva? This cannot be undone." | — | Delete | danger button |

## Prospects (board and list), Prospect page, Retainer page
* **Shade and highlight:**
  * Columns are level 1 with a header line; cards are level 2.
  * A dragged card is level 3.
  * The Won column header uses the done tint.
  * A "Stuck" card has the needs-you bar plus "Stuck · 16 days".
* **Prospect page:**
  * The stage strip marks the current stage at level 4.
  * The checks use the done or warn tints with words.
* **Tabs:** Overview · Checks · Retainer · Activity are distinct jobs, each with its own address `/front-office/prospects/:id/checks`. The Checks tab has the badge "Checks · 1 to do" when a check is missing, and ends with "Next: Retainer".
* **Retainer page:** a one-story page. The agreement's 17 sections get a scroll-spy list on the left ("On this page": Services · Fees · Government fees · …); the right rail is level 2.
* **Workspace tab:** a prospect as "Prospect · Okafor family" if Q11 is yes.

| Trigger | Kind | Title / words | Inside | Primary | Notes |
|---|---|---|---|---|---|
| Start a prospect (header) | Panel | Start a prospect | Lead (search) or new person · Service · Value · Owner | Start the prospect | — |
| Drag to a stage | Message | "Okafor family moved to Retainer sent · Undo" | — | — | a drag to Won is refused: "A prospect is won when the client signs." |
| Card kebab | Menu | Open · Move to… · Mark lost | — | — | — |
| Mark lost | Panel | Mark as lost | Reason · Note | Mark lost | appears in List › Lost |
| Run conflict check | Panel | Conflict check | names searched (the people on the matter) · results with the matching record | Record result | "Possible conflict" needs a note (warn, don't block) |
| Record identity check | Panel | Record an identity check | Method · Document · Expiry · Checked by | Record check | — |
| Prepare retainer | Panel | Prepare the retainer | Template · Fees and instalments · People | Create draft | opens the Retainer page |
| Send to sign | Confirm | "Send the retainer to the Okafor family at …@example.com?" | — | Send | message "Sent · they get an email with the signing link" |
| Send a reminder | Panel | Send a reminder | the email, editable · preview | Send reminder | — |
| Regulator's items | in place | "26 of 26 included" expands the list | — | — | tooltip "Unconfirmed: no counsel" |
| New version | Confirm | "Make version 3? Version 2's link stops working." | — | Make version 3 | — |
| Download signed copy | download | the PDF | — | — | N4 |

## The signing page (client)
* **Look:** the firm's brand header; the summary card is level 2; the Sign card is level 2 and pinned at the bottom on a phone. No staff tints. On desktop, the agreement's sections get a scroll-spy list on the left; on a phone, a "Jump to section" select instead.

| Trigger | Kind | Title / words | Primary | Notes |
|---|---|---|---|---|
| Sign the retainer | Confirm | "Sign as Adaeze Okafor? Your typed name is your signature." | Sign | then the page reads "Signed on …" |
| Show all 17 sections | in place | — | — | — |

## Bookings and Booking panel
* **Shade and highlight:**
  * The calendar grid is level 2. Today's column has a primary-50 header (level 4) and a "Now" line.
  * Event blocks are tinted by type, with the type's name inside.
* **Booking panel:** this is the overlay (level 3).

| Trigger | Kind | Title / words | Inside | Primary |
|---|---|---|---|---|
| New booking | Panel | New booking | Person (lead, prospect or client) · Type · Host · Time · Where | Book |
| Click an event | Panel | the booking (sales.md Screen 7) | Details · Notes · History | Join / Mark held |
| Mark no-show | Message | "Marked no-show · Undo" | — | — |
| Move | Panel | Move the booking | new time · notify the person (switch, on) | Move booking |
| Cancel booking | Confirm | "Cancel Amira Haddad's consultation on Thu 17 Dec, 09:30? She gets an email." | — | Cancel booking |
| Copy booking page link | Message | "Link copied" | — | — |

## Clients (list) and Client page
* **Shade and highlight:** the list follows G10. Client page:
  * The header facts line is muted 14.
  * Cards are level 2.
  * Identity check: the done tint "Checked 1 Dec", or the needs-you bar plus "Not checked yet".
  * Balance due is in plain text; overdue would carry the error tint plus "9 days late".
* **Tabs:** Overview · Cases 1 · Money · $1,250 due · Messages · Documents · Activity. Each has its own address and scroll; no Next links, because the tabs have no order.
* **Workspace tab:** "Client · Priya Raman".

| Trigger | Kind | Title / words | Inside | Primary |
|---|---|---|---|---|
| Add a client (list) | Panel | Add a client | Person or Company · Name · Contact · File owner | Add client (duplicate check first) |
| Open a case | Panel | Open a case (shell §11.1, client filled in) | Program · Case team | Open the case |
| More | Menu | New invoice · Invite to the client portal · Add a task · Merge with… · Archive | — | — |
| Invite to the client portal | Confirm | "Invite Priya Raman? She gets an email to set a password." | — | Send invite |
| Add a note | Panel | Add a note | Note · Share with the client (switch) | Save note |
| Record identity check | Panel | as on the Prospect page | — | Record check |
| Assign file owner | Menu | staff list | — | message "File owner: Hannah Clarke" |

## Cases (list) and Case page
* **Shade and highlight:**
  * At-risk rows carry the needs-you bar plus "Soon · Fri 18 Dec".
  * The readiness bar is primary, with the percentage in words beside it.
  * Stage chips use tint plus word.
* **Case page:** 7 tabs (`clients-and-cases.md`). The selected tab is level 4. Badges say what needs you.
* **Documents and Forms:** person sections, with a scroll-spy list on the left ("On this tab").
* **Workspace tab:** "Case · C-2026-00041".

| Trigger | Kind | Title / words | Inside | Primary |
|---|---|---|---|---|
| Table / Board (View menu) | Menu | View: Table · Board · Columns · Density | — | — |
| Request missing (2) | Panel | Ask the client for 2 documents | the list (tick to include) · message to the client · due date | Send request |
| Document row › Preview | Panel | the file (desktop preview, N4) · Mark checked · Ask again with a reason | — | Mark checked |
| Ask again | Panel | Ask again | reason (list + words) | Send |
| Form row › Details | Panel | IMM 5257 · Priya Raman | fields to write by hand · evidence · empty mandatory fields | Generate new copy |
| Generate new copies | Message | "4 copies made · Download all" | — | — |
| Send for review | Confirm | "Send Kiran Raman's filing to Hannah Clarke for review?" | — | Send |
| Review filing | Panel | Review · Kiran Raman | checks list, notes per item | Approve / Return with notes |
| Record a submission | Panel | Record the submission | channel · date · application number · receipt (upload) | Record submission |
| Record a decision | Panel | Record the decision | Approved / Refused / Withdrawn · date · letter (upload) | Record decision |
| Add a person (People) | Panel | Add a person to this case | person (search or new) · role · filings | Add person |
| Remove from case | Panel | Remove Dev Raman from this case? | a preview of what changes (filings, documents kept) | Remove (BIC-09) |
| More › Close case | Confirm | "Close C-2026-00041? It moves to Closed; you can reopen it." | — | Close case |
| Next: Forms → | link | goes to the next tab's address | — | — |

## The client link (client)
* **Look:** the firm's brand header after the code. Cards are level 2. Saving state appears beside the part title, and the offline bar is a warn tint. The tap targets are 44 px.

| Trigger | Kind | Words | Primary |
|---|---|---|---|
| Send a new code | Message | "We sent a new code to p•••@example.com" | — |
| Upload (Your documents) | the phone's picker | then "Uploaded · passport.pdf · Remove" | — |
| Remove an upload | Confirm | "Remove passport.pdf?" | Remove |
| Why we ask | Pop-over | one sentence per question | — |
| Finish this part | Confirm only when a required answer is empty: "2 answers are still empty. Finish later?" | Finish later / Go to the first |

## Money: Invoices, Invoice page, Payments, Trust account
* **Shade and highlight:**
  * The totals strip is three level-2 cards; Overdue carries the error tint plus words.
  * Overdue rows carry the needs-you bar plus "9 days late".
  * The tab row is level 4 for the selected tab.
  * Money stays in one frame (Q7).
* **Tabs:** Invoices · Payments · Trust account are distinct jobs with their own addresses, and the badges say what needs you ("Invoices · 5 overdue", "Trust account · $3,200 to move").
* **Invoice page:** one story, short, so no scroll-spy.

| Trigger | Kind | Title / words | Inside | Primary |
|---|---|---|---|---|
| New invoice | Panel | New invoice | Client · Case · Lines · Sales tax (the firm's rate) · Due · Send now or save draft | Send invoice |
| Record a payment | Panel | Record a payment | Amount · Date · Method · Into (Operating / Trust account) · Invoice(s) | Record payment |
| Send a reminder (bulk or page) | Panel | Send a reminder | the email, preview | Send reminder |
| Void | Confirm | "Void INV-0021? It stays in your records as void." | — | Void invoice |
| Move earned fees | Panel | Move earned fees to operating | the list with the reason each is earned (tick) | Move $3,200 |
| Start the check (monthly) | Panel | December check | the three totals to compare, a note | Record the check |

## Settings hub, Plan and billing, Team, Security, Data protection
* **Shade and highlight:**
  * The hub's cards are level 2. A status line in the warn tint means something needs doing.
  * Settings pages that tell one story (Firm profile, Security, Data protection) get a scroll-spy list of their sections on the left of the body (the hub menu stays the left menu).
  * Plan and billing follows the shell's UI-7.

| Trigger | Kind | Title / words | Inside | Primary |
|---|---|---|---|---|
| Invite people (Team) | Panel | Invite people | emails (several) · role · office | Send invites |
| Row kebab (Team) | Menu | Change role · Resend invite · Deactivate | — | — |
| Deactivate | Confirm | "Deactivate Grace Mensah? She can no longer sign in; her work stays." | — | Deactivate |
| Two-step for everyone (Security) | Confirm | "Require two-step sign-in for all 6 people? Those without it set it up at their next sign-in." | — | Require it |
| Change plan (Billing) | Panel | Change plan | the four bands (P-1044 prices) · what changes | Change plan (shell UI-7) |
| Verify now (Data protection) | in place | the check runs; each card shows its result | — | — |

---
## After the film: the remaining screens (same rules; mockups redrawn after the film, P-1052 look then)
Each row gives the screen's look, its tabs or scroll-spy, and every dialog, panel, menu and message on it. Words are as in each area file.

| Screen | Shade and highlight (G16) | Tabs or scroll-spy (G11) | Dialogs, panels, menus, messages (G12) |
|---|---|---|---|
| **Tasks** (list) | overdue rows: needs-you bar + "Overdue · 14 Dec"; the Done group collapsed, muted | views are filters, not tabs | Add a task: panel (Title · Due · Priority · Assigned to · Description (optional) · On (record picker)), primary "Add task"; Mark done: message "Task done · Undo"; Delete: confirm "Delete this task? This cannot be undone."; row kebab: menu (Edit · Reassign · Delete) |
| **Task panel** | level 3 panel; the status chip with tint and word | none | Add a comment: in place; Reassign: menu of staff with open counts |
| **Employers** (cards and table) | cards level 2; "Permit expires in 45 days" with the needs-you bar on its card | views are filters | Add an employer: panel (Company · Address · HR contact · Consultant), duplicate check first; card kebab: menu (Open · Add a worker · Archive) |
| **Employer page** | workers whose permit expires within 90 days carry the needs-you bar + days | tabs Workers · Cases 3 · Filings · 1 in progress · Contacts · Money · Activity, each with its own address (`/corporate/employers/:id/cases`); no Next links (no order); **workspace tab** "Employer · Northline Software" if Q11 extends to employers | Add a worker: panel (Person · Job title · Permit valid until · Work location); Open a case: panel (shell §11.1, the worker filled in); Add a filing: panel (LMIA application · job ad dates · positions); Remove a worker: panel with a preview of the cases kept |
| **Reports** | KPI cards level 2; trend words ("No November records to compare") in muted 12; chart bars primary, wins primary-700 | tabs Overview · Sales · Cases · Money · Team, each with its own address (`/platform/reports/sales`) and its own scroll; badges none (nothing needs you here) | Custom period: pop-over with two date fields (G6) and Apply; Export: download (CSV, N4), message "Export ready · Download"; a tile's "?": pop-over with how it is counted |
| **Complaints** (list) | overdue: needs-you bar + "Overdue"; open ones before closed ones | views are filters | Record a complaint: panel (From (client) · About (case) · Received · How (email, phone, letter) · What they said); Acknowledge: confirm "Acknowledge the complaint from Rohan Patel? An email goes to him." |
| **Complaint panel** | level 3; status chip | none (sections) | Record the answer: in the panel, a section opens (Outcome · Letter (upload)); Close complaint: confirm "Close this complaint? It stays in the record." |
| **Unmatched emails** | waiting rows plain; a suggested match shows "Sender matches Priya Raman" in the info tint | views are filters | File to…: panel (the email · record picker with suggestions first) primary "File here"; Ignore: message "Ignored · Undo" |
| **Settings: Firm profile, Security, Data protection** | as in the tour list above | scroll-spy (drawn in the tour mockups) | as in the tour list above |
| **Settings: Offices** | the head office card marked "Head office" in the info tint | none (one list) | Add an office: panel (Name · Address · Time zone, country first · Phone); Remove: confirm "Remove the Mississauga office? Its 12 clients move to Toronto." |
| **Settings: Branding** | the live preview is level 2 beside the fields | scroll-spy (Logo · Colour · Sender · Client pages) | Upload logo: the file picker, then a crop panel; Reset colour: confirm |
| **Settings: Advanced** | switches in rows, each with its effect in one line | scroll-spy (its groups) | Turn off a switch that affects clients: confirm naming the effect |
| **Settings: Licences** | a licence expiring within 60 days: needs-you bar + days | none | Add a licence: panel (Person · Body · Number (masked after save) · Valid until); Change: same panel |
| **Settings: Templates** | the selected template level 4 in its list | two-pane (list and editor), not tabs | New template: panel (Name · Kind); Delete: confirm "Delete 'Thanks for your enquiry'? Automatic messages using it switch to the default." |
| **Settings: Automatic messages** | section headings 18/600 (G4); a message that is off shows "Off" in muted | scroll-spy (Cases · Leads and prospects · Bookings · Billing) | Change timings: panel per message (When · Template · Who gets it); a switch saves with message "Saved" |
| **Settings: Connections** | connected: done tint + "Connected"; failing: error tint + "Reconnect" | none | Connect: the provider's sign-in in the same tab and back (P-993 N-rules); Disconnect: confirm naming what stops |
| **Settings: Web form, Booking types, Retainer templates, Lead assignment** | as the Settings common rules | Web form: none (status, questions, preview); the others: none | Add a question / Add a booking type / New template / Add a rule: panels; Turn off the form: confirm "Turn off your web form? Visitors see 'This form is not taking enquiries'." |
| **Settings: Import** | the running import's progress bar in primary; errors in the error tint per row | steps as sections with a stepper (Upload · Columns · Preview · Run), not tabs | Start an import: page flow (built); Undo import: confirm "Undo this import? Records worked on since stay." |
| **Settings: Custom fields, Your data, Terms, Getting paid** | as the Settings common rules | none | Add a field: panel; Request an export: message "We'll email you when it is ready"; Connect (Getting paid): the provider's page in the same tab and back |
| **My account: Profile, Licence, Availability, Video, Calendar, Email, Notifications, Help and support** | cards level 2; a missing setting (no calendar connected) shows the needs-you bar + "Connect your calendar" | none: each is its own page (they replace the view and make **no workspace tab**: shell F11) | Change password: panel; Add a passkey: the browser's own dialog; Copy Monday to all weekdays: message "Copied · Undo"; Connect calendar or email: the provider's sign-in, same tab and back; Raise a ticket: panel (Subject · What happened · Attach) |
| **Public enquiry form, public booking page, pay page** | the firm's brand; level 2 card on white | none | Send / Book / Pay: in-page states, no overlays (a phone reads overlays badly); card refused: the provider's message in place |

## Mockups for this file
The Film 1 and tour dialogs are drawn in `design/mockups/screens.html` and shot as `design/mockups/dialog-<name>-1440.png` (README Files). The record pages show the workspace tab row (G17), and the case and money pages show the badges and Next links (G11).
