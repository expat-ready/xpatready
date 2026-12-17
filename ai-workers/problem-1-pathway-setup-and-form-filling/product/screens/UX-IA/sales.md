# Sales: Leads, Prospects, Bookings, Web form · UX-IA-PER-SCREEN

Shared rules G1-G15 and the demo firm: `README.md`. Frame: UI-SHELL-POLISH (unchanged). Menu group: **Work** (Leads, Prospects, Bookings); Web form and the sales settings live in **Settings › Sales** (G1).

**Before** (`design/before/leads-1440.png`, `design/before/pipeline-1440.png`, `design/before/bookings-1440.png`, `design/before/web-form-1440.png`): all four switch to a separate "Sales" frame (its own menu: Leads, Pipeline, People to merge, Message many, Web form, Retainer templates, Lead assignment; the firm's name replaced by "Sales"); Bookings to a third frame ("Bookings › Calendar"). On the golden copy all three lists are **empty for every role** (Owner and front office: "No open leads.", "No prospects yet. Engage a lead to start one.", "No bookings this week"): `demo-golden.sh` fails "pipeline: values in 0 stages". Leads shows filters as two rows (pills, "Source: all", "▾ Views", two `mm/dd/yyyy` date fields); the empty state is a dashed box; "Engage" is jargon; the menu says Prospects, the page says Pipeline. No lead, prospect or booking page could be shot (no record exists).

---
## Screen 1 · Leads (`/front-office/leads`)
### 1. Persona, jobs, primary action
* **Persona:** front office (intake), Owner (oversight).
* **Jobs:** (1) take new enquiries fast, before they go cold; (2) see which leads are mine and what to do next; (3) turn a real opportunity into a prospect (or close it as not a fit).
* **Primary:** **Add a lead**. Secondary: Message several (bulk only, see below).

### 2. Organisation
Header › list toolbar (G10) › table. No tabs (views are filters). "People to merge" becomes a banner above the table only when duplicates exist ("2 possible duplicates · Review", opens a right panel); "Message many" becomes the bulk action "Message". A lead opens its **page** (Screen 2), same tab.

### 3. View
* **Table**; no board (leads have no stages; prospects do).
* **Views (counts):** Not taken 4 · Mine 6 · Going cold 3 · All open 24 · Closed.
* **Search:** "Search leads by name, email or phone". **Filters:** Source · Arrived (This week, This month, Custom range). **More filters:** Service asked about, Owner, Office.
* **Columns:** checkbox · Name (+ email beneath) · Service asked about · Source (chip) · Arrived (words, G6) · Owner (avatar or "Not taken") · Last contact · Status (New · Contacted · Going cold, by shape) · kebab (Take · Start a prospect · Close).
* **Default sort:** Not taken first, then Arrived newest first. All columns sort.
* **Bulk:** Take · Assign to… · Message · Close · Export (CSV).
* **Row click:** Lead page, same tab. **Density:** Comfortable default. **A lot:** 25 per page.

### 4. States
Empty (new firm): "No leads yet" · "Enquiries from your web form and the leads you add show here." · **Add a lead** + secondary "Turn on your web form". Not taken empty: "Every lead has an owner." (no action). Nothing matches: shared variant. Loading/error: shared.

### 5. Words
| Element | Words |
|---|---|
| Title / purpose | Leads · People who asked about working with you. Take a lead to work it. |
| Views | Not taken · Mine · Going cold · All open · Closed |
| Row actions | Take · Start a prospect · Close as not a fit |
| Duplicates banner | 2 leads may be the same person · Review |
| Retired | Unassigned leads → Not taken; Engage → Start a prospect; People to merge; Message many; "Arrived from / Arrived to" date boxes |

### 6. Demo content
24 open (4 not taken, 6 mine for front office, 3 going cold), 38 this month: web form 21, referral 9, phone or walk-in 5, partner 3. Services: Express Entry 9, spouse or partner 8, study permit 7, work permit 6, visitor visa 5, citizenship 3. One duplicate pair (same email, two enquiries).
**Path:** S1. Settings › Sales › Web form: turn on, copy the public link. S2. Days 2-10: open the public web form (logged out) 21 times with different enquirers; 3 a day. S3. Front office › Leads › Add a lead 17 times (referrals, phone, partners: pick Source). S4. Take 20 of them across days; leave 4 not taken on day 10. S5. Close 14 as "Not a fit" with a reason. S6. Leave 3 untouched for 5+ days (they show Going cold).

### 7. Benchmark
**HubSpot "Leads"/contacts views** (saved views as tabs with counts, owner column, bulk assign) and **Clio Grow intake inbox** (new enquiries first). Copied: views with counts, "Not taken" first (HubSpot's "Unassigned" view), bulk assign. Why: intake speed is the money story. Product knowledge, **Unverified**.

### 8. Mockup
`design/mockups/leads-1440.png`; before `design/before/leads-1440.png`.

---
## Screen 2 · Lead page (`/front-office/leads/:id`)
1. **Persona/jobs:** front office: read the enquiry, contact the person, book a consultation, decide. **Primary:** **Book a consultation** (when no booking); then **Start a prospect** (after a consultation). Close as not a fit in More.
2. **Organisation:** record page (G11) with **no tabs** (a lead is small): left column (2/3) cards: Enquiry (what they asked, in their words), Conversation (emails and calls, newest first), Notes; right rail (1/3): Contact (email, phone, preferred language, office), Source and arrival, Owner, Tasks (count + add), Possible duplicates (only when any).
3. **View:** cards; Conversation as a timeline list (older than 7 days collapsed under "Earlier").
4. **States:** a closed lead is read-only with "Closed as not a fit on 12 Dec · Reopen"; a lead that became a prospect shows a banner "Now a prospect · Open prospect".
5. **Words:** title = the person's name; facts line "Web form · arrived 15 Dec · Not taken"; buttons: Take · Book a consultation · Start a prospect · More (Close as not a fit, Merge with…, Delete); card titles: What they asked · Conversation · Notes · Contact · Owner · Tasks.
6. **Demo:** each taken lead has 1-3 conversation entries (an emailed reply from the firm's template, a logged call). **Path:** S4, then on 10 leads: Log a call; Send email (template "Thanks for your enquiry").
7. **Benchmark:** HubSpot contact record (timeline centre, properties rail). Copied: timeline + facts rail. Why: one look tells the story of the enquiry.
8. **Mockup:** `design/mockups/lead-1440.png`.

---
## Screen 3 · Prospects (`/front-office/pipeline` → renamed address `/front-office/prospects`, the old one redirects)
### 1. Persona, jobs, primary action
* **Persona:** Owner (Film 1 scene 3), licensed consultant, front office.
* **Jobs:** (1) see the money in flight by stage; (2) move a prospect to its next stage; (3) spot the stuck ones.
* **Primary:** **Start a prospect** (from a lead picker panel).

### 2. Organisation
Header › toolbar: **view switch Board | List** (segmented, remembered) · client type Individuals | Companies (segmented; replaces the "Individual/Corporate" pills) · search · filters Owner, Source · More filters › the board or the table. Lost prospects are the List's "Lost" view, never a board column.

### 3. View
* **Board (default):** 4 columns: Consultation booked · Consultation held · Retainer sent · Retainer signed. Each column header: name, **count and total value** ("5 · $14,500"). Cards (compact, 88 px): name, service, value, owner avatar, days in stage ("6 days", orange after 14: "Stuck"), next step in 12 px ("Consultation Thu 10:00"). Drag to move where the rule allows (a card cannot reach Retainer signed by drag: only the client's signature moves it). Click a card → Prospect page, same tab. Board footer: "17 open · $58,400 · won this month 6 ($24,900)".
* **List:** G10 table: Name · Service · Stage · Value · Owner · Days in stage · Source · Next step; default sort Stage then Days in stage descending; bulk: Assign to… · Message · Mark lost.
* **Views (list):** Open 17 · Mine · Stuck 3 · Won · Lost.
* **When to toggle:** board for the Owner's money view and for the film; list for bulk work and for more than 40 open prospects.

### 4. States
Empty: "No prospects yet" · "A prospect is a lead you are working towards a signed retainer." · **Start a prospect**. A stage with no cards shows "None" in muted text (no empty-state box inside a column). Error/loading: shared; the board's skeleton draws 4 columns.

### 5. Words
| Element | Words |
|---|---|
| Title / purpose | Prospects · People you are working towards a signed retainer, by stage. |
| Columns | Consultation booked · Consultation held · Retainer sent · Retainer signed |
| Card | "Stuck" chip after 14 days in a stage (tooltip: "No change in 14 days.") |
| Footer | 17 open · $58,400 · Won this month: 6 ($24,900) |
| Retired | Pipeline (one name, README Q2); "Lost prospects are in the List, under Stage: Lost."; Individual / Corporate → Individuals / Companies |

### 6. Demo content
17 open: Consultation booked 5 ($14,500), Consultation held 4 ($11,200), Retainer sent 4 ($16,900), Retainer signed 4 ($15,800). Values by service: Express Entry $3,500, spouse or partner $4,200, study permit $2,400, LMIA work permit $6,500, visitor visa $1,500 (the firm's own fees). 3 stuck. Won this month 6, lost 3 (reasons: "Chose another firm", "Not eligible", "No reply").
**Path:** S7. From 14 Lead pages (S4) › Start a prospect (set service and value). S8. Book a consultation from each (Bookings B2). S9. After the booking time, mark Consultation held (Booking page › Mark held). S10. On 8: Prospect page › Prepare retainer › Send (Screen 5). S11. Client signs 4 + 6 through the emailed link (the desk opens the link as the client, Film 1 scene 5's real path). S12. Mark 3 lost with a reason. Spread over days 2-9 so "days in stage" varies.

### 7. Benchmark
**HubSpot Deals board** (stage columns with count and amount, drag, list toggle) and **Pipedrive**. Copied: count + total per column, board/list toggle, "rotting" (our "Stuck") after N days. Why: the investor reads "money in flight" in one glance. Product knowledge, **Unverified**.

### 8. Mockup
`design/mockups/prospects-1440.png`; before `design/before/pipeline-1440.png`.

---
## Screen 4 · Prospect page (`/front-office/prospects/:id`)
1. **Persona/jobs:** licensed consultant or front office: run the checks, send the retainer, win. **Primary = next step by stage:** Consultation booked → **Open booking**; held → **Prepare retainer**; sent → **Send a reminder**; signed → **Open the client** (the client and case exist). Conflict check and identity check have their own buttons in their cards.
2. **Organisation:** record page (G11) with **tabs: Overview · Checks · Retainer · Activity**. Overview: stage stepper (4 stages, current marked, non-clickable), At a glance rail (service, value, owner, source, office), People on the matter (principal + family, used by the conflict check), Next step card. Checks: **Conflict check** card (result chip "No conflict", who, when, what was searched) and **Identity check** card (method, document, who, when). Retainer: versions list. Activity: timeline.
3. **View:** cards; Activity a timeline (G13 collapse older than 7 days).
4. **States:** checks not done show "Not done yet" with the action; a failed conflict check shows the matches and "Decide" (never auto-blocks: §2.9 warn, don't block); Lost prospect read-only with reason and Reopen.
5. **Words:** tabs as above; "Run conflict check" · "Record identity check" · "Prepare retainer" · "Send a reminder" · "Mark lost"; chip words: No conflict · Possible conflict · Identity checked.
6. **Demo:** every prospect past "booked" has both checks done; 2 show "Possible conflict" resolved with a note. **Path:** S7-S12 plus: on each held prospect › Checks › Run conflict check; Record identity check (passport, in person).
7. **Benchmark:** **Clio Grow matter intake** (conflict check before retainer) and HubSpot deal record (stage bar + tabs). Copied: stage bar, checks as first-class cards. Why: Film 1 scene 3 shows the checks.
8. **Mockup:** `design/mockups/prospect-1440.png`.

---
## Screen 5 · Retainer page (`/front-office/retainers/:id`)
1. **Persona/jobs:** licensed consultant: check the retainer, send it, see it signed. **Primary:** **Send to sign** (draft) → **Send a reminder** (sent) → **Download signed copy** (signed).
2. **Organisation:** no tabs; two columns: left the document preview (the retainer as the client will read it, 640 px), right rail: Status (Draft · Sent · Viewed · Signed, with who/when), **Regulator's items** card ("26 of 26 included", collapsed list, open on click: Film 1 scene 4 opens it), Fees, Versions.
3. **View:** document + rail; versions as a short list.
4. **States:** missing items "24 of 26 included · 2 missing" with links to the clauses; signed = read-only, green chip, file link (download, N4).
5. **Words:** "Regulator's items · 26 of 26 included" (tooltip: "Items the College's Code of Professional Conduct asks a retainer to include. Unconfirmed: no counsel."); Send to sign · Send a reminder · Download signed copy · New version.
6. **Demo:** 8 sent, 10 signed (4 + 6 won). **Path:** S10-S11.
7. **Benchmark:** DocuSign / Clio Grow retainer status rail. Copied: status timeline next to the document.
8. **Mockup:** `design/mockups/retainer-1440.png`.

---
## Screen 6 · Bookings (`/front-office/bookings`)
### 1. Persona, jobs, primary action
* **Persona:** front office, licensed consultants. **Jobs:** (1) see today's and this week's consultations; (2) book, move or cancel one; (3) mark held or no-show. **Primary:** **New booking**.
### 2. Organisation
Header › toolbar: view switch **Week | Day | List** · Mine | Team · host filter · type filter · Today ‹ › › calendar or table. The booking opens in a **right panel** (Screen 7) from the calendar; its own page exists for links in emails.
### 3. View
* **Week (default):** 7 columns, 08:00-19:00, events as blocks coloured by **type** with the type's name inside (never colour alone); host initials. **Day:** one column per host. **List:** G10 table: When · Person · Type · Host · Where (Video, Toronto office, Phone) · Status (Booked · Held · No-show · Cancelled); default sort When ascending; views Upcoming 4 · Today 3 · Past · Cancelled; bulk: Message, Cancel.
### 4. States
Empty week: "No consultations this week" · "Bookings made on your booking page or by your team show here." · **New booking** + "Copy booking page link". Loading: grid skeleton.
### 5. Words
Title / purpose: Bookings · Consultations and meetings, yours and the team's. Retired: "Times in America/Toronto (office)." → foot line "Times in Toronto time."; "Share your booking page or click New booking." (instruction-style empty).
### 6. Demo content
26 this month (19 held, 3 no-show, 4 upcoming this week); 3 types: Free 15-minute call, Paid consultation 60 min ($200), Document review 30 min. **Path:** B1. Settings › Sales › Booking types: create 3. B2. From Lead pages › Book a consultation (14) and the public booking page as visitors (12). B3. After each time passes: Mark held (19) or No-show (3). B4. Keep 4 in the showing's week.
### 7. Benchmark
**Calendly / Clio Grow scheduling** week view and Google Calendar's week grid. Copied: week grid with typed blocks, list toggle for admin work.
### 8. Mockup
`design/mockups/bookings-1440.png`; before `design/before/bookings-1440.png`.

## Screen 7 · Booking panel (and page `/front-office/bookings/:id`)
1. Jobs: see who, when, where; join; mark held or no-show; move. **Primary by status:** Booked → **Join** (video) or **Mark held**; Held → **Start a prospect** (if from a lead).
2. Pinned header (person, time, status chip) › sections: Details, Notes from the booking form, Lead or client link, History › footer.
3. Panel, no tabs. 4. Cancelled: read-only with reason. 5. Words: Join video call (opens new tab, labelled, N3) · Mark held · Mark no-show · Move · Cancel booking. 6. Demo: from B2. 7. Benchmark: Calendly event detail. 8. Mockup: `design/mockups/booking-panel-1440.png`.

---
## Screen 8 · Web form (`/front-office/settings/web-form`, shown in Settings › Sales)
1. **Persona/jobs:** Owner: turn the enquiry form on, choose its questions, copy the link or embed code. **Primary:** **Turn on** (off) / **Copy link** (on).
2. **Organisation:** Settings page (hub menu left) › cards: Status (On/Off, link, embed code with Copy), Questions (the fields the form asks, reorder, required or optional), After sending (thank-you words, auto-reply email template link), Spam protection. Preview on the right of Questions (EXPERIENCE §2.4: preview beside the editor).
3. **View:** cards + live preview (400 px).
4. **States:** off: Status card explains "Your form is off. Visitors see 'This form is not taking enquiries'." + Turn on.
5. **Words:** Web form · Your public enquiry form. New enquiries arrive in Leads. · Turn on · Copy link · Copy embed code · Questions · After sending · "21 enquiries this month" (link to Leads filtered by source).
6. **Demo:** on, 6 questions (name, email, phone, service, country of residence, message), auto-reply on. **Path:** S1.
7. **Benchmark:** HubSpot forms / Typeform share panel (status, link, embed). 8. **Mockup:** `design/mockups/web-form-1440.png`; before `design/before/web-form-1440.png`.
