# Home (`/home`) · UX-IA-PER-SCREEN

Shared rules G1-G15 and the demo firm: `README.md`. Frame: UI-SHELL-POLISH (unchanged).

**Before** (`design/before/home-1440.png`, local copy of main `5aebbcb22b`): a 768 px column in a 1232 px space; "Get your firm ready" (1 of 7 done, 7 rows) fills the whole first screen; "Needs you" below the fold says "Nothing needs you right now" while the Owner has 2 open tasks (Tasks shows "My Tasks (2)"); no counts, no shortcut to open a case or add a lead; "Set up billing" shows undone while Plan and billing says Active (staging audit: contradiction).

## 1. Persona, jobs, primary action
* **Persona:** firm Owner (Film 1's viewer), then case officer and front office (same page, their own items).
* **Top 3 jobs:** (1) see what needs me today and act on it in one click; (2) see how the firm is doing at a glance (new leads, cases moving, money due); (3) start the commonest piece of work (open a case, add a lead).
* **Primary action:** **Open a case** (header, primary). Secondary: **Add a lead**.

## 2. Organisation
Sections in this order (no tabs: Home is one scan, EXPERIENCE §2.2):
1. **Page header:** "Good morning" is not used (it ages badly in films); title "Home", purpose line "What needs you today, and how the firm is doing." Actions: Add a lead · **Open a case**.
2. **At a glance** (one row of 4 stat cards, each a link to the filtered list it counts): Leads not yet taken · Bookings this week · Cases at risk · Invoices overdue. Each card: label, number at the shell's stat size (24 px, on its checked list), one muted line of change ("5 arrived since Monday"). Role-aware: a case officer sees My cases · Due this week · Documents to check · Waiting on clients.
3. **Two columns (2/3 + 1/3):**
   * Left, **Needs you** (card): the person's own work, grouped by kind with a count each: Tasks due (Overdue first, then Today), Reviews waiting (filings to review), Documents to check, Retainers to send. Max 8 rows, then "See all 9 in Tasks" (the number is Tasks' "Mine" count, G9). Each row: what, on whom (client name), due in words, one action button ("Review", "Open").
   * Left, **Today** (card): today's consultations and meetings from Bookings (time, person, type, Join or Open).
   * Right, **Get your firm ready** (card): **collapsed to one line only at 7 of 7** ("Your firm is ready · 7 of 7" with a link "Show"); while any item is undone it stays open and shows the undone items only, 3 at most, then "Show 2 more" (it holds the next action, G13; challenge 17).
   * Right, **Recent activity** (card): last 6 events across the firm ("Retainer signed · Zara Ahmed · 15 Dec"), link "See all" (Activity log).
* Collapsible: only "Get your firm ready" (rule above). Nothing else collapses.

## 3. View
Cards (not a list page). Stat cards are links (whole card clickable, focus ring); Needs you rows are list rows (44 px) whose whole row opens the record **in the same tab**; the row's button does the action in a right panel where it has a field (G12). No search, filter, sort or bulk on Home (search is the header's). No toggle.

## 4. States
* **Empty (a new firm, Film 1 scene 2):** At a glance shows "0" with a muted line "Leads appear when your web form is on"; Needs you shows the shared empty state: icon, "Nothing needs you yet", "When work is assigned to you or a deadline comes near, it shows here.", button **Open a case**; Get your firm ready open, first. **Loading:** skeleton cards in the same grid. **Error:** a card's own `ErrorState` with Try again (one failed read never blanks the page). **A lot:** Needs you caps at 8 rows with "See all N in Tasks"; Recent activity at 6.

## 5. Words
| Element | Final words |
|---|---|
| Title / purpose | Home · What needs you today, and how the firm is doing. |
| Actions | Add a lead · Open a case |
| Stat cards | Leads not yet taken · Bookings this week · Cases at risk · Invoices overdue |
| Stat tooltips | "Leads that no one has taken yet." · "Consultations, calls and document reviews booked from Monday to Sunday." · "Open cases with a deadline in the next 14 days that are not ready to file." · "Invoices past their due date and not fully paid." |
| Needs you groups | Overdue · Due today · Reviews waiting · Documents to check · Retainers to send |
| Needs you empty | Nothing needs you yet · When work is assigned to you or a deadline comes near, it shows here. |
| Today | Today · Your consultations and meetings. Empty: "No meetings today." + link "Open your calendar" |
| Firm ready (collapsed) | Your firm is ready · 7 of 7 done · Show |
| Firm ready items | Add your logo and colour · Invite your team · Set your hours · Turn on your web form · Add your retainer template · Bring in your clients · Finish billing details |
| Recent activity | Recent activity · See all |
| Retired | "Nothing needs you right now. Deadline reminders on your cases show here when in-app reminders are on in your notification settings." (a locator sentence, G5) |

## 6. Demo content (Maple & Harbour, Thu 17 Dec, Owner signed in; README §2 cast)
At a glance: **4** leads not yet taken (5 arrived since Monday) · **11** bookings this week (consultations, calls and document reviews) · **3** cases at risk · **5** invoices overdue ($6,450, oldest 9 days). Needs you: 2 overdue (Rohan Patel's police certificate chase; Northline Software's job-offer letter), 3 due today (review IMM 5532 for Wei Ling Tan; remind the Okafor family about their retainer; call back Grace Adeyemi), 2 reviews waiting (Kiran Raman's visitor visa; Nadia Kaur's Express Entry), 1 document to check. Today: 3 (09:30 Amira Haddad paid consultation, video; 11:00 Chen family document review, Toronto office; 15:00 Lucas Moreau free call, phone). Firm ready: 7 of 7 (collapsed). Recent activity, newest first: new lead by web form (Mateo Silva, 08:42), submission recorded (Raman family, 08:10), payment received (Chen family, yesterday), retainer signed (Zara Ahmed, 15 Dec), document uploaded by a client (Wei Ling Tan, 15 Dec), case opened (Zara Ahmed, 15 Dec).

**Path that creates it (the desk; README §2 days 1-10):**
1. Days 1: walk "Get your firm ready" to 7 of 7 from Home (each item opens its own page; finish it; Home ticks it).
2. Days 2-12: front office submits 21 enquiries on the public web form and adds 17 by Add a lead (Sales steps S1-S3).
3. Front office takes 34 leads (all but the 4 left for the showing day) and books consultations (Bookings steps B1-B4) so that 11 fall in the showing's week.
4. Case officers create tasks from records (Tasks steps T1-T4), two with due dates in the past by the showing day (set on day 3 with a due date of day 8).
5. Billing issues invoices from Money (`money.md` M1-M3) with 7-day terms from 1 Dec, records payments, and leaves 5 unpaid so they fall overdue (oldest 9 days on the showing day).
6. On the day: sign in as the Owner; Home shows the above. Check each stat card's number equals the list it opens.

## 7. Benchmark
**Clio Manage "Dashboard"** (firm-level cards: billable, tasks, calendar) and **Stripe Dashboard "Home"** (today's numbers as small stat cards, each a link to its filtered list; recent activity). Copied: stat cards that link to their list (Stripe), task-first "Needs you" (our own decided pattern, TEAM-PATTERNS), today's calendar (Clio). Why: Owners open Home to triage; numbers without a link make them hunt (Stripe's rule: every number is clickable). Not copied: Clio's customisable widget grid (more set-up, no gain for a 6-person firm). Sources: product knowledge as of 2026; Clio's help centre unreachable from a cloud session (production-look S7), **Unverified**.

## 8. Mockup
`design/mockups/home-1440.png` (`design/mockups/screens.html?s=home`); before: `design/before/home-1440.png`.
