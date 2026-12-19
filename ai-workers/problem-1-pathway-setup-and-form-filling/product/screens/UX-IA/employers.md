# Employers (corporate module) · UX-IA-PER-SCREEN

Shared rules G1-G15 and the demo firm: `README.md`. Frame: UI-SHELL-POLISH (unchanged). Menu group: **Corporate** (shown only when the firm's plan includes corporate cases, P-1040).

**Before** (`design/before/employers-1440.png`): an empty page, "No employers yet. A company becomes an employer here when it is added as a client." in bare text; no action on the page (the only way in is elsewhere: a locator sentence, G5). No employer page could be shot.

## Screen 1 · Employers (`/corporate/employers`)
1. **Persona/jobs:** licensed consultant handling business immigration, Owner. Jobs: (1) see each company client and how its workers' cases stand; (2) spot expiring permits and LMIA deadlines across a company; (3) open a new worker case for a company. **Primary:** **Add an employer** (opens the same right panel as Add a client with Type = Company preselected).
2. **Organisation:** header › toolbar (G10: views All 4 · With deadlines this month 2; search; filters Consultant, Industry) › **cards view by default, table toggle**. No tabs.
3. **View:** **Cards (default)**, 3 per row: company name and logo initials, industry, workers on cases ("6 workers · 5 open cases"), next deadline ("LMIA ad ends 22 Dec"), permits expiring in 90 days ("2"), consultant. Cards because there are few employers (under 20 for most firms) and each is a relationship, not a row (Clio Grow / HubSpot company cards). **Table** toggle for firms with many: Company · Workers · Open cases · Next deadline · Expiring in 90 days · Consultant; default sort Next deadline. Whole card or row → Employer page, same tab. Bulk (table only): Message contacts, Export.
4. **States:** empty "No employers yet" · "Companies you file work permits for show here, with their workers' cases." · **Add an employer**. Loading: card skeletons. Error: shared.
5. **Words:** Employers · Companies you work for, and their workers' cases. · Add an employer · Cards | Table · "6 workers · 5 open cases" · "2 permits expire within 90 days".
6. **Demo (README §2):** 4 employers, 11 worker cases, all **Work permit with an LMIA, inside Canada** (the released combination; no intra-company: it is not released, README Q4): Northline Software, Toronto (3 open: J. Park at Gathering, job offer letter missing, deadline 22 Dec), Harbourview Construction, Mississauga (3, one at Decision: M. Ortiz), Lakeshore Foods (3), Bayview Clinics (2). Harbourview and Lakeshore came by Import with their 6 worker cases; Northline and Bayview are added in the walk. The plan allows corporate cases (the "up to 10 users" plan, P-1040's condition: its corporate-case limit is not 0). **Path:** E1. Employers › Add an employer ×2 (Northline, Bayview: company details, HR contact). E2. On each new Employer page › Add a worker (person) ×5. E3. From each new worker row › Open a case › Work permit with an LMIA (5). E4. Set permit expiry dates on 3 workers so "expiring in 90 days" reads 2-3. About 1 h.
7. **Benchmark:** **Docketwise / Envoy Global employer dashboards** (company → its employees' immigration status and expiries). Copied: per-company roll-up with expiries. Why: corporate clients buy on "nothing expires by surprise". Product knowledge, **Unverified**.
8. **Mockup:** `design/mockups/employers-1440.png`; before `design/before/employers-1440.png`.

## Screen 2 · Employer page (`/corporate/employers/:id`)
1. **Persona/jobs:** consultant: see the company's workers, cases, filings and deadlines; add a worker; open a case. **Primary:** **Add a worker**.
2. **Organisation:** record page (G11). Facts line "Client since 2024 · 5 workers · consultant Hannah Clarke". **Tabs:** Workers · Cases · Filings · Contacts · Money · Activity. Workers (default): table Name · Role · Permit type · Permit valid until (G6, orange within 90 days) · Case · Status. Cases: the Cases table filtered to this employer. Filings: company-level filings (LMIA applications, job offers) with status. Contacts: HR and signing people. Money: invoices to the company. Activity: timeline. Right rail (Workers tab): Next deadlines (3), Expiring permits.
3. **View:** tables per tab; rail cards.
4. **States:** no workers: "No workers yet" · "Add the people this company is sponsoring or hiring." · Add a worker. Loading: card skeletons; error: shared per card; a lot: Workers is a G10 table with a pager.
5. **Words:** tabs as above; "Permit valid until"; "Expires in 45 days" chip.
6. **Demo:** Northline Software: 3 workers, 3 open cases (opened 8-10 Dec), 1 LMIA filing in progress, 2 HR contacts, 1 invoice. **Path:** E1-E4 plus E5. Filings › Add a filing (LMIA application, job ad dates).
7. **Benchmark:** Envoy Global company view; Clio contact (company) with related matters.
8. **Mockup:** `design/mockups/employer-1440.png`.
