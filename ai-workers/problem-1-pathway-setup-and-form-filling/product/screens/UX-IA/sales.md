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
* **Views (counts, as the Owner sees them):** Not taken 4 · Mine 1 · Going cold 2 · All open 10 · Closed 28 (Now a prospect 20 · Not a fit 8). Then the **Views ▾** menu (built, AG-2-23): Save current filters as a view… · Your views · Shared with the firm; rename, share, delete (challenge 8).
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
README §2 funnel and cast: 38 this month (web form 21, referral 9, phone or walk-in 5, partner 3); open 10 (4 not taken: Mateo Silva, Yusuf Demir, Hana Sato, Kwame Boateng; 6 worked, 2 of them going cold); 20 now prospects; 8 not a fit. Front office owns 5 of the worked leads, the Owner 1 (Elena Petrova). One duplicate pair (same email, two enquiries).
**Path:** S1. Settings › Sales › Web form: turn on, copy the public link. S2. Days 2-12: open the public web form (logged out, Screen 9) 21 times with different enquirers, about 2 a day. S3. Front office › Leads › Add a lead 17 times (referrals, phone, partners: pick Source). S4. Take 34 of them across the days (all but the 4 left not taken on the last day). S5. Close 8 as "Not a fit" with a reason. S6. Leave 2 untouched for 5+ days (they show Going cold). About 2 h in all.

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
6. **Demo:** each taken lead has 1-3 conversation entries (an emailed reply from the firm's template, a logged call). **Path:** S4, then on the 26 leads that are worked or became prospects: Log a call or Send email (template "Thanks for your enquiry"). Mateo Silva (today, not taken) is the mockup's lead.
4b. **All states:** empty parts (no notes: "No notes yet" + Add a note); loading: card skeletons; error: shared ErrorState per card; a lot: Conversation pages by 20 with "Earlier" collapsed.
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
* **Board (default):** the firm's open stages as set in Settings › Sales (the demo firm's: Consultation booked · Consultation held · Retainer sent), then **Won (this month)** as the last column, as the built board draws it (`pipeline-page.tsx`). **Signed = won:** the client's signature on the retainer is the one event that wins the prospect, makes the client and opens the case (challenge 7). Each column header: name, **count and total value** ("5 · $15,100"). A column shows its first 20 cards, then "Show 12 more". Cards (compact, 88 px): name, service, value, owner avatar, days in stage ("6 days", orange after 14: "Stuck"), next step in 12 px ("Consultation Thu 10:00"). Drag to move where the rule allows (a card cannot reach Won by drag: only the client's signature moves it). Won cards read "Client · case opened" and link to the client. Click a card → Prospect page, same tab. Board footer: "13 open · $40,700 · Won this month: 6 ($20,200) · Lost: 1". Currencies: one per firm in the demo; a second currency gets its own total line, as built.
* **List:** G10 table: Name · Service · Stage · Value · Owner · Days in stage · Source · Next step; default sort Stage then Days in stage descending; bulk: Assign to… · Message · Mark lost.
* **Views (list):** Open 13 · Mine 6 · Stuck 2 · Won 6 · Lost 1, then the Views ▾ menu (G10).
* **When to toggle:** board for the Owner's money view and for the film; list for bulk work and for more than 40 open prospects.

### 4. States
Empty: "No prospects yet" · "A prospect is a lead you are working towards a signed retainer." · **Start a prospect**. A stage with no cards shows "None" in muted text (no empty-state box inside a column). Error/loading: shared; the board's skeleton draws 4 columns.

### 5. Words
| Element | Words |
|---|---|
| Title / purpose | Prospects · People you are working towards a signed retainer, by stage. |
| Columns | the firm's stage names (demo: Consultation booked · Consultation held · Retainer sent) · Won |
| Card | "Stuck" chip after 14 days in a stage (tooltip: "No change in 14 days.") |
| Footer | 13 open · $40,700 · Won this month: 6 ($20,200) · Lost: 1 |
| Retired | "Retainer signed" as an open stage (it is Won); Pipeline (one name, README Q2); "Lost prospects are in the List, under Stage: Lost."; Individual / Corporate → Individuals / Companies |

### 6. Demo content
README §2: 20 prospects = 13 open (booked 5 $15,100 · held 4 $11,600 · retainer sent 4 $14,000; $40,700) + 6 won ($20,200) + 1 lost ("Chose another firm"). Values by service: Express Entry $3,500, spouse or partner $4,200, study permit $2,400, visitor visa $1,500 (the firm's own fees); families priced per family (Raman $4,400, Okafor $4,800). 2 stuck (Tobias Lang, Carmen Ruiz). Individuals only: the two new employers came as company clients through Employers (E1), not through the board.
**Path:** S7. From 20 Lead pages (S4) › Start a prospect (set service and value) when the person books a paid consultation. S8. Book the consultation (Bookings B2). S9. After the booking time, mark Consultation held (Booking panel › Mark held). S10. On 10: Prospect page › Prepare retainer › Send (Screen 5). S11. 6 clients sign through the emailed link (the desk opens it as the client: the signing page, Screen 10; Film 1 scene 5's real path) on 1, 3, 7, 9, 11 and 15 Dec. S12. Mark 1 lost with a reason. Spread over the 12 days so "days in stage" varies. About 4 h.

### 7. Benchmark
**HubSpot Deals board** (stage columns with count and amount, drag, list toggle) and **Pipedrive**. Copied: count + total per column, board/list toggle, "rotting" (our "Stuck") after N days. Why: the investor reads "money in flight" in one glance. Product knowledge, **Unverified**.

### 8. Mockup
`design/mockups/prospects-1440.png`; before `design/before/pipeline-1440.png`.

---
## Screen 4 · Prospect page (`/front-office/prospects/:id`)
1. **Persona/jobs:** licensed consultant or front office: run the checks, send the retainer, win. **Primary = next step by stage:** Consultation booked → **Open booking**; held → **Prepare retainer**; sent → **Send a reminder**; won (signed) → **Open the client** (the client and case exist). Conflict check and identity check have their own buttons in their cards.
2. **Organisation:** record page (G11) with **tabs: Overview · Checks · Retainer · Activity**. Overview: stage stepper (4 stages, current marked, non-clickable), At a glance rail (service, value, owner, source, office), People on the matter (principal + family, used by the conflict check), Next step card. Checks: **Conflict check** card (result chip "No conflict", who, when, what was searched) and **Identity check** card (method, document, who, when). Retainer: versions list. Activity: timeline.
3. **View:** cards; Activity a timeline (G13 collapse older than 7 days).
4. **States:** checks not done show "Not done yet" with the action; a failed conflict check shows the matches and "Decide" (never auto-blocks: §2.9 warn, don't block); Lost prospect read-only with reason and Reopen.
5. **Words:** tabs as above; "Run conflict check" · "Record identity check" · "Prepare retainer" · "Send a reminder" · "Mark lost"; chip words: No conflict · Possible conflict · Identity checked.
6. **Demo:** every prospect past "booked" has both checks done; 2 show "Possible conflict" resolved with a note. **Path:** S7-S12 plus: on each held prospect › Checks › Run conflict check; Record identity check (passport, in person). The mockup is the Okafor family (retainer sent 12 Dec, viewed 16 Dec).
4b. **All states:** empty (no checks yet: "Not done yet" + its action); loading: card skeletons; error: shared ErrorState per card; a lot: Activity pages by 20.
7. **Benchmark:** **Clio Grow matter intake** (conflict check before retainer) and HubSpot deal record (stage bar + tabs). Copied: stage bar, checks as first-class cards. Why: Film 1 scene 3 shows the checks.
8. **Mockup:** `design/mockups/prospect-1440.png`.

---
## Screen 5 · Retainer page (`/front-office/retainers/:id`)
1. **Persona/jobs:** licensed consultant: check the retainer, send it, see it signed. **Primary:** **Send to sign** (draft) → **Send a reminder** (sent) → **Download signed copy** (signed).
2. **Organisation:** no tabs; two columns: left the document preview (the retainer as the client will read it, 640 px), right rail: Status (Draft · Sent · Viewed · Signed, with who/when), **Regulator's items** card ("26 of 26 included", collapsed list, open on click: Film 1 scene 4 opens it), Fees, Versions.
3. **View:** document + rail; versions as a short list.
4. **States:** missing items "24 of 26 included · 2 missing" with links to the clauses; signed = read-only, green chip, file link (download, N4).
5. **Words:** "Regulator's items · 26 of 26 included" (tooltip: "Items the College's Code of Professional Conduct asks a retainer to include. Unconfirmed: no counsel."); Send to sign · Send a reminder · Download signed copy · New version.
6. **Demo:** 10 sent: 6 signed (the 6 won), 4 waiting (Okafor family, Ivan Kovac, Carmen Ruiz, Hugo Martin). **Path:** S10-S11.
4b. **All states:** empty (no versions yet: "Not sent yet" + Send to sign); loading: document skeleton; error: shared; a lot: Versions shows the latest 3, then "All versions".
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
26 this month (19 held, 2 no-show, 5 still to come: 3 today, 2 Friday; 11 consultations this week); 3 types: Free 15-minute call, Paid consultation 60 min ($200), Document review 30 min. **Path:** B1. Settings › Sales › Booking types: create 3. B2. From Lead pages › Book a consultation (14), and 12 made by the leads themselves on the public booking page (Screen 11) from the link in the firm's first reply: the booking attaches to their lead, no new lead. B3. After each time passes: Mark held (19) or No-show (2). B4. Keep 5 for the showing's Thursday and Friday. About 1.5 h.
### 7. Benchmark
**Calendly / Clio Grow scheduling** week view and Google Calendar's week grid. Copied: week grid with typed blocks, list toggle for admin work.
### 8. Mockup
`design/mockups/bookings-1440.png`; before `design/before/bookings-1440.png`.

## Screen 7 · Booking panel (and page `/front-office/bookings/:id`)
1. Jobs: see who, when, where; join; mark held or no-show; move. **Primary by status:** Booked → **Join** (video) or **Mark held**; Held → **Start a prospect** (if from a lead).
2. Pinned header (person, time, status chip) › sections: Details, Notes from the booking form, Lead or client link, History › footer.
3. Panel, no tabs. 4. States: cancelled: read-only with reason; loading: panel skeleton; error: shared, panel stays open; a lot: History shows the latest 5. 5. Words: Join video call (opens new tab, labelled, N3) · Mark held · Mark no-show · Move · Cancel booking. 6. Demo: from B2; the mockup is Amira Haddad's paid consultation today 09:30 (booked by her on the booking page on 14 Dec). 7. Benchmark: Calendly event detail. 8. Mockup: `design/mockups/booking-panel-1440.png`.

---
## Screen 8 · Web form (`/front-office/settings/web-form`, shown in Settings › Sales)
1. **Persona/jobs:** Owner: turn the enquiry form on, choose its questions, copy the link or embed code. **Primary:** **Turn on** (off) / **Copy link** (on).
2. **Organisation:** Settings page (hub menu left) › cards: Status (On/Off, link, embed code with Copy), Questions (the fields the form asks, reorder, required or optional), After sending (thank-you words, auto-reply email template link), Spam protection. Preview on the right of Questions (EXPERIENCE §2.4: preview beside the editor).
3. **View:** cards + live preview (400 px).
4. **States:** off: Status card explains "Your form is off. Visitors see 'This form is not taking enquiries'." + Turn on.
5. **Words:** Web form · Your public enquiry form. New enquiries arrive in Leads. · Turn on · Copy link · Copy embed code · Questions · After sending · "21 enquiries this month" (link to Leads filtered by source).
6. **Demo:** on, 6 questions (name, email, phone, service, country of residence, message), auto-reply on. **Path:** S1.
7. **Benchmark:** HubSpot forms / Typeform share panel (status, link, embed). 8. **Mockup:** `design/mockups/web-form-1440.png`; before `design/before/web-form-1440.png`.

---
## Public pages the walk and Film 1 go through (challenge 5)
Client-facing, the client width (640 px, G2), the firm's brand in the header, no staff menu; same rules as the client link (`client-link.md`). No before shot: nothing reaches them on the golden copy without a token.

## Screen 9 · Public enquiry form (`/front-office/web-form/:token`)
1. **Persona/jobs:** a visitor to the firm's website: (1) ask a question without an account; (2) know when they will hear back. **Primary:** **Send**.
2. **Organisation:** brand header › one card: title "Ask Maple & Harbour Immigration", the questions set in Screen 8 in order, Send › foot line "We reply within one working day." No tabs, nothing collapsible.
3. **View:** one-column form; fields 44 px at 390 (the visitor is on a phone).
4. **States:** sent: "Thanks, we have your message" + what happens next; form off: "This form is not taking enquiries just now" + the firm's email; field errors under each field (STANDARDS: say what to do); loading: button shows "Sending…"; error: "We could not send this. Try again." with the words kept.
5. **Words:** Your name · Email · Phone (optional) · What can we help with? · Where do you live now? (optional) · Your message (optional) · Send.
6. **Demo/path:** S2 (21 enquiries, logged out).
7. **Benchmark:** Typeform / HubSpot hosted form: one column, big targets, one button. Why: most enquiries come from phones.
8. **Mockup:** `design/mockups/public-web-form-1440.png`.

## Screen 10 · Retainer signing page (`/sign/:token`; Film 1 scene 5)
1. **Persona/jobs:** the client: (1) read what they agree to and what it costs; (2) sign without printing; (3) get a copy. **Primary:** **Sign the retainer**.
2. **Organisation:** brand header › Summary card (who, what service, professional fees and instalments, government fees paid separately) › the agreement (sections, the first 3 open, the rest under "Show all 17 sections": reading is optional but one click away) › Sign card (type your full name, "I have read and agree", Sign) › foot. No tabs.
3. **View:** document column; Sign card sticky at the bottom on a phone.
4. **States:** signed: "Signed on 15 Dec, 14:05 · Download your copy" (download, N4); link expired: "This link has expired. Ask the firm for a new one." + the firm's email; already signed by another device: same as signed; loading: document skeleton; error: "We could not save your signature. Try again."
5. **Words:** Retainer agreement · Your fees · Government fees are paid separately · Type your full name · I have read and agree · Sign the retainer · Download your copy.
6. **Demo/path:** S11 (6 signatures, the desk as the client).
7. **Benchmark:** DocuSign / Clio Grow e-sign: summary first, type-to-sign, copy after. Why: Film 1 shows it on a phone.
8. **Mockup:** `design/mockups/sign-1440.png` (the Okafor family's retainer, still to sign).

## Screen 11 · Public booking page (`/book/:firmKey`)
1. **Persona/jobs:** a lead or visitor: (1) pick the kind of meeting; (2) pick a time that suits; (3) know the price before booking. **Primary:** **Book**.
2. **Organisation:** brand header › step 1 type (3 cards with length and price) › step 2 a week of times (Today ‹ › ) › step 3 name, email, a note › Book. Steps are sections on one page, not a wizard.
3. **View:** cards for types, a day-by-day list of times (not a grid: a phone reads a list).
4. **States:** no times this week: "No times left this week · Next week" ; booked: "You're booked: Thu 17 Dec, 09:30 · Add to calendar (download)"; loading: time list skeleton; error: "That time was just taken. Pick another."
5. **Words:** Book a time with Maple & Harbour Immigration · Free 15-minute call · Paid consultation · 60 min · $200 · Document review · 30 min · Times in Toronto time. · Book.
6. **Demo/path:** B2 (12 bookings made by leads from the firm's reply).
7. **Benchmark:** Calendly booking page. Why: the pattern every client already knows.
8. **Mockup:** `design/mockups/public-booking-1440.png`.

**Not designed in this set (named, so nothing is silently missing):** the client portal (`/portal/:firmKey`; the client-link lane's next row), the Activity log (`/platform/activity-log`; a G10 list with no new rules, IA-9 draws it from Home's "See all"), sign-up (`/sign-up`; the shell lane's UI-7 page family). Each is a question for the tech lead in README §5 (Q8).
