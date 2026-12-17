# BASICS-SWEEP-ROLES — basic errors by role (qa, 17 Dec)

**Lane:** BASICS-SWEEP-ROLES (item: none, qa). **Base:** `main` b2b78f4d. **Copy:** isolated copy `roles` on :4470, its own database `xr_studio_roles` (`studio/tools/isolated.sh roles 4470 start`, `PLATFORM_IDENTITY=local`, `PLATFORM_SYSTEM_IDENTITY=local`), Sample seed only; never :4400. **Cost:** US$0: no model call, no paid or live outside call (live AI off; mail, calendar and payments on their local stand-ins). **Out of scope:** where sign-in and sign-out land (lane SIGNIN-LANDING-FIX).

## Who was walked
Every person the seed offers, signed in through the product's own screens (the local stand-in on `/home` and `/system`):

| Area | Role (Sample person) | Pages walked |
|---|---|---|
| Firm | Owner + Case manager (user-R) | every side-menu entry (21), every Settings hub page (16), a lead page |
| Firm | Case manager (user-T) | every side-menu entry (21), every Settings hub page it shows (5), the four Reports dashboards, a lead page |
| Firm | Case officer (user-O) | every side-menu entry (21), every Settings hub page it shows (5), the four Reports dashboards, a lead page |
| Firm | Admin + Billing / Finance (user-F; the seed's front office and finance person) | every side-menu entry (21), every Settings hub page (16) |
| Console `/system` | Platform Owner, Support | every console menu entry (13 and 5), each page's buttons (Support) |
| Console `/system` + Studio `/content` | Content author, Content reviewer, Content approver | the console's landing page and menu; the Studio's `/content`, `/start`, `/review`, `/structure` |

Not walked: **Sales / Intake**: the seed on `main` has no such role yet (it is added by the open PR expat-ready/xpatready#7540, SALES-ROLE); walk it once that merges. Data made through the screens for the walk: three leads (one each by the Owner, the Case manager and the Case officer, "Add a lead"); lists with no records (Clients, Cases, Bookings, Tasks, Complaints) were walked empty.

## Findings

| # | Page | Role | What is wrong | Severity | PR or "not fixed: why" |
|---|---|---|---|---|---|
| R-1 | Side menu › Firm › **Web form** (`/front-office/settings/web-form`) | Case manager, Case officer | The menu offers "Web form" to every signed-in person; the page then answers "Owners and Admins only — Only an Owner or an Admin of your firm can change the web form's settings." The entry should be hidden for a person without `agent/prospect:configure-form`. | Major | expat-ready/xpatready#7593 (branch `claude/basics-sweep-roles-menu`, this file's PR): the Work list entry names its page's key and the menu leaves it out for a person without it |
| R-2 | Console `/system` (landing page and menu) | Content author, Content reviewer, Content approver | Signed in to our console, a content person sees the Firms page refused ("Not available — Your roles do not include the permission this needs (system/firm:read).") and **no menu at all**: nothing leads to their work (the Studio at `/content`). An empty Home for three roles. | Major | not fixed: the landing is lane SIGNIN-LANDING-FIX's, and the console's "Content" entry is backlog row IJ-6 ("Studio pages inside our console, Console › Content … `modules/system/` (Content entry)", due by 24 Dec); fixing it here would duplicate IJ-6 (P-526) |
| R-3 | Studio `/content` (header and page link) | Content author, reviewer, approver (and Support, Platform Owner) | The Studio does not use the console sign-in: every person who opens it is "Acting as Configuration author (Simulated)", with a page link "Cases (as Case officer)"; the role signed in at `/system` is not the person the Studio names. | Minor (known, planned) | not fixed: IJ-4/IJ-6 retire the "Acting as" picker and put the Studio on our staff sign-in (backlog rows IJ-4, IJ-6) |
| R-4 | Settings › **Advanced** (`/platform/advanced`) | every firm role | Wrong words for where the page is: "In My account: Advanced." The page sits in Settings (the hub's Firm details group, crumb "Settings › Advanced"), not My account. | Minor | expat-ready/xpatready#7595 (branch `claude/basics-sweep-roles-words`) |
| R-5 | My account › **Help & support** (`/platform/support`) | every firm role | Wrong words: "In Settings: Help & support." The entry is in My account since QA-1315 (already listed, unfixed, in `screens/UI-SHELL-POLISH/copy-audit.md` row 3). | Minor | expat-ready/xpatready#7595 (branch `claude/basics-sweep-roles-words`) |
| R-6 | Settings › **Offices** (`/platform/offices`) | Owner, Admin + Billing | Wrong words: "In Settings: Advanced → Offices." Offices is in the hub's Firm details group, not under Advanced. | Minor | expat-ready/xpatready#7595 (branch `claude/basics-sweep-roles-words`) |
| R-7 | Work › **Reports** (`/platform/reports`), Dashboard list | Case manager, Case officer | The Dashboard list offers "Billing / Finance" to a person with no money report key: every one of its five cards then says "Not in your access". The server withholds correctly (no money figure shown); the choice itself leads nowhere. | Minor | not fixed: the approved concept (PF-R3, `screens/pf-r3-reports`, BR-2) lets anyone pick any dashboard and shows withheld cards; changing that is a product call. Question for the tech lead: list only the dashboards with at least one card in the person's access? |
| R-8 | Lead page (`/front-office/leads/:id`) | Case officer | The page asks `GET /api/front-office/people/:id/exports/allowed` and gets 403 on every open (seen in the network log). Nothing wrong is shown: the "More" menu is hidden, as designed ("The server decides who is offered it", `person-export/export-menu.tsx`). | — (no defect) | not fixed: by design; listed so the next sweep does not re-raise it |

### Checked and right (no finding)
* **Another role's data:** Leads › Mine shows each person only their own lead (Owner L-00001, Case officer L-00002, Case manager L-00003); All open shows all three to each role holding `agent/prospect:view.all` (all four). Reports: Case officer's cards say "Your work", Case manager's "Whole firm" (`report:view.own` against `view.all`); money cards are withheld from both. Availability: only Owner and Admin get the colleague picker.
* **Buttons the server refuses:** none found. Case officer: no "Message many" on Leads, no "Record a complaint", no "More" or "Reassign" on a lead; Advanced's two switches are `aria-disabled` with "Only an Owner or Admin can change this"; Firm profile shows no edit control. Console Support: Security settings "Only a Platform Owner changes this", no edit control; Country settings read-only.
* **Menus:** My account and Settings hub entries follow `visibleSections` (each key checked): Case manager and Case officer see Firm profile, Terms, Advanced, Templates, Trust only; the console menu follows its keys (Support: 5 entries; Platform Owner: 13). No API call answered 403 or 5xx on any page walked, apart from R-2 and R-8.
* **Home:** every firm role's Home has content ("Get your firm ready" with only the items the role may do, Needs you, Bookings today, My Tasks). The Owner sees "Set up billing" not done while the Admin sees it done: by design (QA-1308, breaker I-3: the tax numbers count only for the Owner, who may record them).

## Hand-over
State: walk done for 9 roles (4 firm, 5 console/Studio); 2 Majors (R-1 fixed on its branch, R-2 owned by IJ-6 and SIGNIN-LANDING-FIX), 5 Minors (3 fixed on one branch), 1 non-finding. What ran: `tools/isolated.sh roles 4470`, Playwright walks of every menu and hub entry per role, `tests/check_basics_roles_menu.ts`. Next step: a fresh reviewer for each PR; walk Sales / Intake after #7540 merges.
