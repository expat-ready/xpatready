Title: screens: R1.80 BASICS-SWEEP-ROLES R-1 — the staff menu hides Web form from roles its page refuses (+ the lane's findings list)

Changed shared contract: none. No migration.

## What and why
Lane BASICS-SWEEP-ROLES (qa, item: none) walked the merged app as every staff role the seed offers, on an isolated copy with its own database. Finding **R-1 (Major)**: the side menu's Firm group showed **Web form** to the Case manager and the Case officer; the page then answered "Owners and Admins only — Only an Owner or an Admin of your firm can change the web form's settings." A menu entry a role cannot open should be hidden, not refused.

Fix: a Work-list entry may name the key its page asks (`WorkLink.key`, `home/release-one-menu.ts`); `navSections` (`nav-config.ts`) leaves a keyed entry out for a person without the key. Web form names `agent/prospect:configure-form`, the key its page reads (`web-form-settings-page.tsx`, `const KEY`). Entries with no key (Leads, Prospects, Bookings, Reports, Complaints, Clients, Cases) are everyone's, as before; each page still checks its own keys. `frame.tsx` is untouched (open PRs #7525 and #7540 change it).

This PR also adds the lane's full findings list: `product/qa/basics-sweep/BASICS-SWEEP-ROLES.md` (8 rows: page, role, what is wrong, severity, PR or "not fixed: why").

Duplicate check: searched `BACKLOG.md`, `qa/BUGS.md`, open PRs (titles: menu, nav, role, web form, sweep, landing), `main`'s code (`WORK_MENU`, `navSections`); none. Related, not the same: #7540 SALES-ROLE (adds the Sales / Intake role, `useCorporateOn`), #7525 NAV-HOME-FIX (Work heading as a link).

## Checks and results
* New `tests/check_basics_roles_menu.ts` (pure Node): **fails on main** (4/7: the entry names no key; Case manager and Case officer see Web form), **passes here** (7/7). It reads the page's own key from the page file, so the two cannot drift.
* Updated to the rule: `check_adopt05_nav_shell_browser.ts` (BR-1's expected entries filter keyed Work entries by the person's keys), `check_corp_nav_browser.ts` (its Node menu rule passes a person who holds the keyed entries' keys).
* `bash product/tools/run-suites.sh --changed origin/main..HEAD --direct` (selection in `var/suites/selection.tsv`): check_adopt05_nav_shell_browser 43/43, check_adopt13_settings_hub_browser 45/45, check_basics_roles_menu 7/7, check_bk384_names_browser 35/35, check_corp_nav_browser 44/44, check_demo_link 10/10, check_engine 44/44, check_ir12_claims 9/9, check_pf6a_frame_browser 52/52, check_w1_start_setup 26/26, check_w1_structure 81/81, check_dv_backbone_browser 8/8, check_case_engine 86/86; check_screen01_api skipped (quarantined, nightly only, P-205). Exit 0. The full selection (without `--direct`) is every browser suite, since the menu is in every page's shell: left to the PR's own check.
* Walk after the fix (isolated copy, rebuilt): Case officer's Firm group = "Settings"; Owner's = "Settings, Web form".

## Screenshots
Before (main): the Case officer's menu shows Web form, and the page refuses them.
![before: Case officer menu](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-sweep-roles-shots/ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/basics-sweep/shots/R1-before-caseofficer-menu.png)
![before: Web form page refuses the Case officer](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-sweep-roles-shots/ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/basics-sweep/shots/R1-before-caseofficer-webform-page.png)

After (this branch): Case officer — no Web form; Owner — Web form still there.
![after: Case officer menu](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-sweep-roles-shots/ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/basics-sweep/shots/R1-after-caseofficer-menu.png)
![after: Owner menu](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-sweep-roles-shots/ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/basics-sweep/shots/R1-after-owner-menu.png)

(Screenshots sit on the evidence-only branch `claude/basics-sweep-roles-shots`, which has no PR: `.gitignore` keeps images out of `product/qa/` on main.)

On the demo: http://localhost:4400/home, sign in as the Case officer (local stand-in, firm `sample-firm`): the Firm group shows only Settings; as the Owner, Settings and Web form.
Cost: US$0 (no model call, no paid or outside call). Card unchanged: `web/src/MODULE.md` entry points and invariants unchanged (one optional field on a menu entry).
Docs read: none (no library API looked up).

## Questions
* For the tech lead (finding R-7, not fixed): Reports lets every role pick the Billing / Finance dashboard, whose five cards all say "Not in your access" for a Case manager or Case officer. The approved PF-R3 concept allows it. Recommendation: list only dashboards with at least one card in the person's access. Your call.
* Question for the tech lead: fresh reviewer please.

Hand-over: state — draft, fix and test pushed, findings list included; what ran — isolated copy walk of 9 roles, the new check (fails on main, passes here) and the direct suite selection listed above; next step — a fresh reviewer's Approve on the head, then the ready opener.
