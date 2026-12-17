# Basics sweep — forms and lists a firm uses daily (lane: forms)

**What ran (17 Dec 2026).** An isolated copy of the reference app (`studio/tools/isolated.sh sweep 4450 start`, its own
database `xr_studio_sweep`, `PLATFORM_SAMPLE_SEED=off`, local sign-in stand-in), on `main` at b2b78f4d. The firm was set
up only through the product's screens: Sign up → the confirm link from the demo inbox → local sign-in → Team › Invite
people (Case Manager, Case Officer, Billing and finance, Read only) → each invitation accepted. Then, as the Owner, by
screens: Add a lead → Edit phone → Engage → Set value → Licence → Retainer template upload → Prepare retainer → fee rows →
Conflict check → Convert to client → client note; Booking type → New booking. Browser in Toronto time, en-CA. Every list
below was opened in all five roles (Owner, Case Manager, Case Officer, Billing and finance, Read only) at 1280 px, and
in the Owner role at 390 px; forms were tried empty, with wrong values, then right values with a double click on Save.
No paid or live outside call (live AI off; no card, no e-mail leaves the copy). Sign-in and sign-out are another lane:
not judged here.

**Pages walked.** Home · Leads (list, Add a lead, lead page, Edit phone) · Pipeline · Prospect (Engage, Set value,
Conflict check, Convert to client) · Retainer (Prepare retainer, fee rows, versions) · Retainer templates (upload) ·
Bookings (calendar, New booking) · Booking types (New booking type) · Clients (list, client page, notes) · Cases (list,
Open a case) · Invoices (list) · Payments (list) · Settings › Team (Invite people) · Firm profile · Offices (Add an
office) · My account › Licence · Tasks.

**Not walked end to end, and why.** An invoice: the app starts one only from a signed retainer, and signing goes through
the e-signature flow, which did not fit the 4-hour stop rule; the Invoices and Payments lists were walked (empty state,
roles, 390 px). A case: a new firm has no released combination, so Open a case says "Nothing is released yet" (clear);
releasing a pathway is the Configurator, outside this sweep.

## Findings

| # | Page | Role | What is wrong | Severity | PR or not fixed |
|---|---|---|---|---|---|
| F1 | Client page › Notes (also the case Notes, the same box), and every inline form whose busy button stays on the page | all who may add notes | Keyboard focus is lost after saving: the shared Button is disabled while busy, the browser drops its focus to the page body, and nothing gives it back. After Add note by keyboard the next Tab starts at the top of the page. | Major | PR `claude/basics-sweep-forms-busy-focus` (this PR): the Button gives the focus back when it is ready again |
| F2 | Settings › Team at 390 px | Owner | The people table squeezes into the phone width: names and emails break letter by letter and Last sign-in is cut off at the right edge (`screens/BASICS-SWEEP-FORMS/design/f2-team-table-390.png`). | Minor | not fixed: Minor; the table needs a narrow layout (cards or a scroll box), a screens-lane change |
| F3 | Lead page, Prospect page | all | Two date styles on one page: "Dec 17, 2026, 5:46 a.m." (Arrived, Engaged, Going cold) beside "17 Dec 2026, 05:46" (timeline, Team, Tasks); the Retainer check shows "2026-12-17". The lead times also use the computer's time zone while the page's only zone line ("Times in Toronto time.", under Tasks) names the office's; a person whose computer is set to another zone sees another hour under that line. | Minor | not fixed: Minor; one date helper for sales (`sales/time.ts`) should take the office zone, as Tasks does |
| F4 | Booking types › New booking type | Owner | Empty Save says "Name must be 1 to 80 characters." (a limit, not what to do), and the keyboard focus stays on the panel instead of moving to the field in error; the same for Length 0. | Minor | not fixed: Minor |
| F5 | Retainer templates › Upload template | Owner | Empty Upload shows only "Name the template."; the missing file is said only on the next try ("Choose a .docx file."). | Minor | not fixed: Minor |
| F6 | Settings › Team › Invite people | Owner | Send with an empty email says "Not everyone was invited … free a seat, then send again" above the field's own "Give the person's email address."; nothing was refused for seats. | Minor | not fixed: Minor |
| F7 | Firm profile | Owner | Field errors are lower-case fragments: "a phone number of 7 to 15 digits", "an email address like office@firm.ca" (no "Enter …"). | Minor | not fixed: Minor |
| F8 | Prospect › Set value vs Retainer fee rows | Owner | The same money typed two ways: Set value refuses "12,500.50" (its hint says digits only), the retainer's fee amount takes "1,500" and stores 1,500.00. | Minor | not fixed: Minor; both are stated, neither is wrong |
| F9 | Offices › Add an office; Bookings › New booking | Owner | The submit button is greyed until the form is complete, with no words saying what is missing. | Minor | not fixed: Minor |
| F10 | My account › Licence | Owner | An empty Save shows the browser's own bubble ("Please select an item in the list."), not the app's field message. | Minor | not fixed: Minor |
| F11 | Lead page, Prospect page | Owner | The phone shows as stored, "+16475550199", not grouped as typed ("+1 647 555 0199"). | Minor | not fixed: Minor |
| F12 | Invoices (empty) | Owner, Billing | The empty state says "An invoice starts from a signed retainer or a typed line.", but no page offers a typed line. | Minor | not fixed: Minor; the words or a "New invoice" need the money lane's call |
| F13 | Client page › Open a case? | Owner | Shows "Client questionnaire login: Client A Simulated" and "the retainer names none" although the retainer names the Owner as representative. | Minor | not fixed: Minor; demo stand-in words on a real firm's page |

**What held up (no finding).** Add a lead (field messages, server's "Not an email address." on the field, one lead on
a double click, success line "Lead L-00001 added. You own it.", a discard question before losing typed text); New
booking and New booking type (one record on a double click, success line); Prepare retainer and fee rows (one version per
save, Save greyed when unchanged, totals as "CAD 1,500.50"); Conflict check (a result is required, said in words);
Convert to client; Set value ("CAD 12,500.50" on the prospect and the board); every list's empty state in every role
(Leads, Pipeline, Bookings, Clients, Cases, Invoices, Payments, Tasks); role gates said in words ("You can read leads…",
"You can view booking types but not change them.", "It needs the "Invoice: list" permission…"); no page scrolled
sideways at 390 px.
