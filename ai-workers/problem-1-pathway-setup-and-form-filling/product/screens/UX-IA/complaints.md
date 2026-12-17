# Complaints (`/platform/complaints`) · UX-IA-PER-SCREEN

Shared rules G1-G15 and the demo firm: `README.md`. Frame: UI-SHELL-POLISH (unchanged). Menu group: **Reports** (with Reports, shell §2.1).

**Before** (`design/before/complaints-1440.png`): four pills "Open 0 · Overdue 0 · Closed 0 · All 0", a bare-text empty state, a "How it works" link at the bottom; "Record a complaint" button. Legal wording elsewhere in the area says "Unconfirmed: no counsel" in body text.

## Screen 1 · Complaints list
1. **Persona/jobs:** Owner (the firm's complaints handler), licensed consultants. Jobs: (1) record a complaint the day it arrives; (2) acknowledge and resolve each within the firm's time limits; (3) show a regulator or auditor the full record. **Primary:** **Record a complaint**.
2. **Organisation:** header › a **policy line** card collapsed by default ("How complaints are handled: acknowledge within 5 working days, answer within 30 · Show", G13: it is reference, not work). These times are **the firm's own policy**, typed by the Owner in Settings and labelled "Your firm's policy" on screen; they are not a regulator's rule and no screen says they are (challenge 9) › toolbar (views Open 1 · Overdue 0 · Closed 1 · All 2) › table. A complaint opens in a **right panel** (Screen 2) because it is read and updated in place.
3. **View:** table: Received (G6) · From (client name) · About (case link) · Handler · Acknowledged (date or "Not yet" with days left) · Due (words) · Status (Open · Acknowledged · Resolved · Closed) · kebab. Default sort: Due soonest. Search "Search by client or case". Filters: Status · Handler. No bulk (each complaint is handled alone). 25 per page.
4. **States:** empty "No complaints recorded" · "Record a complaint here the day it arrives. The handler is reminded to acknowledge it." · Record a complaint (secondary, the header has the primary). Overdue rows: orange "Overdue" word. Loading/error shared.
5. **Words:** Complaints · Every complaint made to the firm, how it was handled and how it ended. · Record a complaint · columns above · policy line words as above (Unconfirmed: no counsel, in the policy line's tooltip, not in the body).
6. **Demo:** 2 this year: one closed (service delay on a study permit, acknowledged in 2 days, resolved in 12 with an apology and a fee credit), one open and acknowledged (a client unhappy with the response time; due in 18 days). **Path:** K1. Owner › Complaints › Record a complaint (from a client, about their case, received date day 2). K2. Acknowledge (day 3). K3. Add the resolution and close (day 9). K4. Record the second on day 7, acknowledge day 8.
7. **Benchmark:** **Zendesk / Help Scout ticket list** (status, due, assignee) and regulator complaint logs. Copied: SLA due date as a column and overdue first. Why: the handler's job is the clock.
8. **Mockup:** `design/mockups/complaints-1440.png`; before `design/before/complaints-1440.png`.

## Screen 2 · Complaint panel (520 px)
1. Jobs: read the complaint, acknowledge, record steps and outcome. **Primary by status:** Open → **Acknowledge**; Acknowledged → **Record the answer**; Resolved → **Close**.
2. Pinned header (client, received date, status chip, due) › sections: The complaint (words, channel), Steps (timeline of what was done), Outcome (when resolved), Related case › footer. No tabs.
3. Panel. 4. Closed: read-only, "Closed on 21 Nov". 5. Words: Acknowledge · Record the answer · Close complaint · Add a step. 6. Demo: K1-K4. 7. Benchmark: Help Scout conversation side panel. 8. Mockup `design/mockups/complaint-panel-1440.png`.
