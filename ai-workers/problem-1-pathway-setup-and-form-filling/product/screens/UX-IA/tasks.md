# Tasks (`/tasks`) · UX-IA-PER-SCREEN

Shared rules G1-G15 and the demo firm: `README.md`. Frame: UI-SHELL-POLISH (unchanged).

**Before** (`design/before/tasks-1440.png`): three views as pills ("My Tasks (2)", "Unassigned tasks (0)", "Unassigned cases (0)"), then a wall of 8 filter controls always open (Assigned to me / by me, Due today or overdue, Priority, On, Status); "My Tasks" in Title Case; both tasks Done yet shown under the default view; dates "16 Dec, 23:59"; "Unassigned cases" is a different kind of thing in a task list.

## Screen 1 · Tasks list
### 1. Persona, jobs, primary action
* **Persona:** case officer (daily), Owner (oversight), front office.
* **Top 3 jobs:** (1) see my open tasks in due order and tick them off; (2) pick up unassigned work; (3) check what I asked others to do.
* **Primary action:** **Add a task**.

### 2. Organisation
Page header › list toolbar (G10) › table. No tabs: saved views are the segmented control (they are filters of one list, not pages). "Unassigned cases" leaves this page: it becomes a saved view "Unassigned" on **Cases** (it lists cases, not tasks). **Done** tasks are a collapsed group at the bottom of "Mine" ("Done this week · 12", collapsed by default, remembered per browser, G13). A task opens in a **right panel** (Screen 2), not a page: the list keeps its place (G12).

### 3. View
* **Table** (a list of work items; cards add nothing). No board toggle: tasks have no stages worth dragging (Linear-style board needs workflow states; ours are Open/Done).
* **Saved views (with counts):** Mine 9 · Overdue 2 · Asked by me 6 · Unassigned 2 · All open 31.
* **Search:** "Search tasks or people". **Primary filters (2):** Due (Overdue, Today, This week, Later, No date) · Priority. **More filters:** On (Leads and prospects, Clients, Cases, Firm), Assigned to, Status.
* **Columns:** checkbox · Task (title, with the record it is on beneath in 12 px: "Priya Raman · C-2026-00041") · Due (words, G6; red text only when overdue, with "Overdue" in words) · Priority (chip, shape + word) · Assigned to (avatar + name) · Asked by · kebab. **Default sort:** Due ascending, then Priority high-first. Every column sorts.
* **Density:** Comfortable 44 px default. **Bulk:** Mark done · Assign to… · Change due date · Change priority. **Row click:** opens the task in the right panel; the "on" line is a link to the record (same tab). A checkbox circle at the row's left ticks the task done in place with Undo in the toast.
* **A lot:** 25 per page, pager "1-25 of 31 open tasks".

### 4. States
Empty (Mine): "No tasks for you" · "Tasks you are given, or add for yourself, show here with their due dates." · **Add a task**. Nothing matches: "No tasks match these filters." · Clear filters. Loading: skeleton rows. Error: `ErrorState` + Try again. Read-only: a task on a case the person cannot open shows its title and "You cannot open this case" in the panel.

### 5. Words
| Element | Final words |
|---|---|
| Title / purpose | Tasks · Work to do, by when, for whom. |
| Views | Mine · Overdue · Asked by me · Unassigned · All open |
| Columns | Task · Due · Priority · Assigned to · Asked by |
| Priority | Urgent · High · Normal · Low (Medium → Normal) |
| Done group | Done this week |
| Bulk | Mark done · Assign to… · Change due date · Change priority |
| Toast | "Task done." Undo |
| Retired | "My Tasks", "Unassigned cases" (moved to Cases), "Times in Toronto time." stays once at the foot |

### 6. Demo content
Mine 9 (2 overdue, 3 today, 4 later this week); Asked by me 6; Unassigned 2 (one "Call back: web enquiry about study permit" on Hana Sato's lead, one "Check a new client's bank letter"); All open 31 across 6 people; Done this week 12. Titles are real work, on the README §2 cast: "Chase police certificate (India)" (Rohan Patel), "Ask for the job offer letter" (Northline Software), "Review IMM 5532 draft" (Wei Ling Tan), "Remind about the retainer" (Okafor family, a prospect), "Call back" (Grace Adeyemi, a lead), "Check bank letter" (Ana Costa), "Update IMM 5476 for the new consultant" (Raman family), "Send the waiting-for-decision update" (Chen family), "Quarterly trust account check" (the firm).
**Path (the desk):**
* T1. Signed in as a case officer, on a case page › Tasks card › Add a task (title, due, priority, assign to self); repeat across 8 cases over days 2-9.
* T2. As the Owner on Client pages › Add a task assigned to a case officer (6 tasks: these fill "Asked by me").
* T3. As front office on two Lead pages › Add a task, leave unassigned (the 2 unassigned).
* T4. Two tasks with due dates of 14 and 15 Dec (they are overdue on the showing day, 17 Dec). Tick 12 tasks done across days 6-9.

### 7. Benchmark
**Linear "My issues"** (views as tabs with counts, a fast list, done collapsed) and **Clio "Tasks"** (task list on matters, due-first, assignee). Copied: saved views with counts and keyboard-fast ticking (Linear); "on which matter" under the title (Clio). Why: officers live in this list; a filter wall slows them. Product knowledge as of 2026, **Unverified** for Clio.

### 8. Mockup
`design/mockups/tasks-1440.png`; before: `design/before/tasks-1440.png`.

## Screen 2 · Task panel (right panel, 520 px, from any task row or Add a task)
1. **Persona/jobs:** anyone with a task: read what to do, change it, mark it done. **Primary:** **Mark done** (Reopen when done).
2. **Organisation:** pinned header (title, status chip, the record it is on as a link) › body sections (no tabs): Details (due, priority, assigned to, asked by), Description, Activity (comments and changes, newest last) › pinned footer (Cancel left, Save / Mark done right).
3. **View:** a form in a panel; fields edit in place; Activity is a short list (last 10, "Show all").
4. **States:** new (empty fields, focus in Title); saving/saved/failed visible; no permission: read-only with the reason; loading: panel skeleton; error: shared ErrorState in the panel; a lot: Activity shows the last 10, "Show all".
5. **Words:** Title · Due · Priority · Assigned to · Asked by · Description (optional) · Add a comment · Mark done · Reopen · Delete task (set apart, confirm "Delete this task? This cannot be undone.").
6. **Demo:** every task from T1-T4 has a 1-2 line description and 0-3 comments.
7. **Benchmark:** Linear's issue peek and Notion's side peek (production-look S4, S5): open beside the list, list stays live.
8. **Mockup:** `design/mockups/task-panel-1440.png`.
