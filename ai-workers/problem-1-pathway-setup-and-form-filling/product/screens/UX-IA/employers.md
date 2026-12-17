# Employers (corporate module) · UX-IA-PER-SCREEN

Shared rules G1-G15 and the demo firm: `README.md`. Frame: UI-SHELL-POLISH (unchanged). Menu group: **Corporate** (shown only when the firm's plan includes corporate cases, P-1040).

**Before** (`design/before/employers-1440.png`): an empty page, "No employers yet. A company becomes an employer here when it is added as a client." in bare text; no action on the page (the only way in is elsewhere: a locator sentence, G5). No employer page could be shot.

## Screen 1 · Employers (`/corporate/employers`)
1. **Persona/jobs:** licensed consultant handling business immigration, Owner. Jobs: (1) see each company client and how its workers' cases stand; (2) spot expiring permits and LMIA deadlines across a company; (3) open a new worker case for a company. **Primary:** **Add an employer** (opens the same right panel as Add a client with Type = Company preselected).
2. **Organisation:** header › toolbar (G10: views All 4 · With deadlines this month 2; search; filters Consultant, Industry) › **cards view by default, table toggle**. No tabs.
3. **View:** **Cards (default)**, 3 per row: company name and logo initials, industry, workers on cases ("6 workers · 5 open cases"), next deadline ("LMIA ad ends 22 Dec"), permits expiring in 90 days ("2"), consultant. Cards because there are few employers (under 20 for most firms) and each is a relationship, not a row (Clio Grow / HubSpot company cards). **Table** toggle for firms with many: Company · Workers · Open cases · Next deadline · Expiring in 90 days · Consultant; default sort Next deadline. Whole card or row → Employer page, same tab. Bulk (table only): Message contacts, Export.
4. **States:** empty "No employers yet" · "Companies you file work permits for show here, with their workers' cases." · **Add an employer**. Loading: card skeletons. Error: shared.
5. **Words:** Employers · Companies you work for, and their workers' cases. · Add an employer · Cards | Table · "6 workers · 5 open cases" · "2 permits expire within 90 days".
6. **Demo:** 4 employers: a Toronto software company (5 workers, intra-company and LMIA), a construction contractor in Mississauga (3, LMIA), a restaurant group (2, LMIA), a long-term care home (1, LMIA). 11 worker cases, 6 of them LMIA work permits open. **Path:** E1. Employers › Add an employer ×4 (company details, HR contact). E2. On each Employer page › Add a worker (person) ×11. E3. From each worker row › Open a case › Work permit with an LMIA (6) and the others as their application needs. E4. Set permit expiry dates on 3 workers so "expiring in 90 days" reads 2-3.
7. **Benchmark:** **Docketwise / Envoy Global employer dashboards** (company → its employees' immigration status and expiries). Copied: per-company roll-up with expiries. Why: corporate clients buy on "nothing expires by surprise". Product knowledge, **Unverified**.
8. **Mockup:** `design/mockups/employers-1440.png`; before `design/before/employers-1440.png`.

## Screen 2 · Employer page (`/corporate/employers/:id`)
1. **Persona/jobs:** consultant: see the company's workers, cases, filings and deadlines; add a worker; open a case. **Primary:** **Add a worker**.
2. **Organisation:** record page (G11). Facts line "Client since 2024 · 5 workers · consultant Hannah Clarke". **Tabs:** Workers · Cases · Filings · Contacts · Money · Activity. Workers (default): table Name · Role · Permit type · Permit valid until (G6, orange within 90 days) · Case · Status. Cases: the Cases table filtered to this employer. Filings: company-level filings (LMIA applications, job offers) with status. Contacts: HR and signing people. Money: invoices to the company. Activity: timeline. Right rail (Workers tab): Next deadlines (3), Expiring permits.
3. **View:** tables per tab; rail cards.
4. **States:** no workers: "No workers yet" · "Add the people this company is sponsoring or hiring." · Add a worker.
5. **Words:** tabs as above; "Permit valid until"; "Expires in 45 days" chip.
6. **Demo:** the software company: 5 workers (3 open cases, 2 approved this year), 1 LMIA filing in progress, 2 HR contacts, 4 invoices. **Path:** E1-E4 plus E5. Filings › Add a filing (LMIA application, job ad dates).
7. **Benchmark:** Envoy Global company view; Clio contact (company) with related matters.
8. **Mockup:** `design/mockups/employer-1440.png`.
