# UI-SHELL-POLISH · item 5 · Word-by-word copy audit

Design stage only: no app code is changed by this file. Every row is a proposal for the build PRs in "Copy PR batches" below.

## 1. What was audited

* **Build:** `79ec80a4` (`git -C /home/user/xpatready rev-parse --short HEAD`, 17 Dec 2026, branch `claude/hopeful-hawking-fgin9b`, cut from main). Paths in the tables are relative to `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`.
* **Read word by word:** the shell (`web/src/components/frame.tsx`, `web/src/modules/platform/frame.tsx`, `nav-config.ts`, `account-sections.ts`, `home/release-one-menu.ts`, `settings/hub-sections.ts`, `settings/hub-page.tsx`, `settings/help-button.tsx`, `settings/support-page.tsx`, `trial-banner.tsx`, `platform-banner.tsx`, `find/find-words.ts`, `components/workspace.tsx`, `not-found-page.tsx`, `error-page.tsx`, `ui/route-boundary.tsx`) and the four named pages: Home (`modules/platform/home/*`, `tasks/home-section.tsx`), Plan and billing (`modules/platform/saas/*`), Leads (`modules/front-office/sales/leads-page.tsx`) and the case page header (`runtime/cases.tsx` CasePage, `runtime/case-overview.tsx` CaseDetails).
* **Swept by pattern:** every string literal and JSX text in `web/src` (`*.ts`, `*.tsx`; skipping `*.test.*`, `tests/`, `__tests__`), and every `problem(`, `fail(` and `refuse(` message in `api/src` (skipping `*.test.ts`). The sweep script keeps strings with a space in them, drops comment lines and class lists. Its counts are given per pattern so the remainder can be re-run.
* **Test check:** for each string changed, `grep -rlF "<string>" tests/` (and `*.test.*` under `api/`, `web/`). A hit marks the row "copy only + test update". A hit count can include unrelated uses of a common word (for example "Trust", "Nobody"); the builder checks each hit.
* **Recording mode:** checked against `web/src/lib/demo-chrome.ts` (`useRecording`, `useDemoChrome`, `unSimulated`, `unPriced`), `components/sample-ribbon.tsx`, `components/stand-in.tsx` and `runtime/privacy.tsx` `ProposedStandIn`. A string inside one of these, or behind `recording ? … : …`, is hidden in films (P-1019 met).
* **Every line number was read back** with `grep -nF` before it went in a table.

**Counts.** Main table: 112 rows, each counted once by its first rule. Section 3h adds a recording-mode table (20 lines: 8 keep, 12 change) and 3i an ALL CAPS table (6 lines).

| Category | Main-table rows (first rule) | Pattern hits still to batch (grep in last section) |
|---|---|---|
| A. Jargon, internal codes, internal names on screen (C1, C2) | 34 | 135 API strings with "(P-…)" style IDs; 19 "studio" strings; 83 API strings naming `PLATFORM_*` settings |
| B. Untrue or unhelpful messages (C3, C4, C10) | 24 | 294 "Could not …" strings; 25 "Something went wrong" |
| C. "Sample" or example.com (C9) | 8 (+ 20 lines in 3h) | 165 "Sample" strings in 81 files; 7 example.com hints (kept) |
| D. One thing, several names (C7) | 23 | see §4 |
| E. Case and form: case, buttons, length, dates, tooltips (C5, C6, C8, C11, C12) | 23 (+ 6 lines in 3i) | 19 ALL CAPS headings by `uppercase` class; 227 "Please" |

No real person's name was found in a user-facing string outside the Sample data files; no "Product Studio", "Pathway Configurator" or "Lab" is on screen (0 hits). "Sign in"/"Sign out" are already used everywhere (0 "Log in", 0 "Log out"); "email", "cancelled" and "licence" are already consistent.

## 2. Rules used

| Id | Rule, in one line | Source |
|---|---|---|
| C1 | Plain words, the product's own names; no technical words (payload, stub, token, seed, null, endpoint, IANA) | EXPERIENCE §5, PRODUCT §4, GOV.UK plain English |
| C2 | No IDs, decision or row numbers, codes, settings names, web addresses or internal names ("studio", "stand-in", "AG-…") on the main path | EXPERIENCE §5, EXPERIENCE §1 (P-926) |
| C3 | An error says what happened and what to do next; never "Something went wrong" or "invalid"/"required" alone | EXPERIENCE §6 BIC-13, GOV.UK error messages, TEAM-PATTERNS Words |
| C4 | True: the words describe what really happens and the fix really works | GOV.UK, Mailchimp ("be specific, be honest") |
| C5 | Sentence case everywhere; no ALL CAPS headers | TEAM-PATTERNS Words, GOV.UK |
| C6 | Buttons and links are verb + object | TEAM-PATTERNS Words, Stripe |
| C7 | One name for one thing, the same in menu, heading, crumb, button and message | PRODUCT §4, Stripe (consistent names) |
| C8 | Front-load the point; one idea per sentence; 25 words or fewer on screen | GOV.UK, EXPERIENCE §5 |
| C9 | No "Sample", demo or example.com words visible while recording; the data stays flagged | P-1019, AGENTS rule 4 |
| C10 | Calm, active, no blame, no "Please" padding | TEAM-PATTERNS Words, Mailchimp (active voice, positive) |
| C11 | "and", not "&"; dates as "28 Nov 2026", never ISO | GOV.UK style A to Z |
| C12 | Tooltips and accessible names are plain words, never an address or path | EXPERIENCE §5, WCAG 2.2 (2.4.6 labels) |

Fast lane: **copy only** = words, a tooltip, a heading or a CSS class; no logic, no data, no gate file. **copy only + test update** = the same, and a test under `tests/` names the old words (count in brackets). **logic** = a code path, a state check, a route or a formatter must change.

## 3. Findings

### 3a. Shell: header, side menu, crumbs, tabs, help, banners

| # | file:line | current words | proposed words | rule | fast lane |
|---|---|---|---|---|---|
| 1 | web/src/modules/platform/account-sections.ts:36 | "Help & support" (menu entry) | "Help and support" | C11, C7 | copy only + test update (4) |
| 2 | web/src/modules/platform/settings/support-page.tsx:49 | h1 "Help & support" | "Help and support" | C11 | copy only + test update (with 1) |
| 3 | web/src/modules/platform/settings/support-page.tsx:50 | "In Settings: Help & support. Ask us anything; we reply here." | "Ask us anything. We reply on this page." (the entry is in My account, not Settings, since QA-1315) | C4 | copy only |
| 4 | web/src/modules/platform/settings/support-page.tsx:40 | "Help & support needs the permission to read support tickets." | "You cannot see support tickets yet. Ask your firm's Owner or an Admin to give you access." | C3, C1 | copy only |
| 5 | web/src/modules/platform/settings/help-button.tsx:46 | "Tell us what you need. We answer in Help & support." | "Tell us what you need. We answer in Help and support." | C11 | copy only |
| 6 | web/src/modules/platform/settings/help-button.tsx:62 | "We'll note the page you're on:" + the page's raw address in code type | "We'll tell the team which page you were on." (keep the address in the ticket, not on screen) | C2, C12 | copy only |
| 7 | web/src/modules/platform/settings/help-button.tsx:59 | "…10 MB each (Sample limit)." | "…10 MB each." | C9 | copy only + test update (1) |
| 8 | web/src/modules/platform/account-sections.ts:17 | "Unmatched" | "Unmatched emails" | C1, C8 | copy only + test update (8, check each) |
| 9 | web/src/modules/platform/account-sections.ts:12 | "Licence" (own, My account) beside "Licences" (firm, line 22) | "My licence" | C7 | copy only |
| 10 | web/src/modules/platform/account-sections.ts:35 | "Trust" (how data is protected) | "Data protection" ("Trust" also means the trust account in Money: `client-money/trust/requests/detail.tsx:34` "Back to Trust") | C7 | copy only + test update (61 files contain "Trust"; most are the money module, check each) |
| 11 | web/src/modules/platform/settings/hub-sections.ts:22 | hub group "Help" holding only Trust | move Trust into the "Data" group (line 20) and drop the "Help" group | C7, C1 | logic (hub structure; ADOPT-13 check reads it) |
| 12 | web/src/modules/platform/home/release-one-menu.ts:15 | menu "Prospects" opens a page titled "Pipeline" | keep "Prospects" in the menu; see #46 for the page | C7 | copy only |
| 13 | web/src/modules/platform/frame.tsx:116 | small menu `aria-label` "Work sections", "Firm sections" … | the group name alone ("Work"), as the wide menu (line 119) | C7, C12 | copy only |
| 14 | web/src/modules/platform/frame.tsx:52 | "Could not sign in. Please try again." | "We could not sign you in. Check the firm key and email, then try again." | C3, C10 | copy only |
| 15 | web/src/modules/platform/frame.tsx:196 | "Could not check who is signed in." | "We could not check your sign-in. Reload the page. If it happens again, sign in again." | C3 | copy only |
| 16 | web/src/modules/platform/frame.tsx:208 | "Go to your home" (page error) | "Go to Home" | C7 | copy only + test update (4) |
| 17 | web/src/components/frame.tsx:156 | "Go to your home" / "Go to the home page" | "Go to Home" (staff) / "Go to the ExpatReady home page" (public) | C7 | copy only + test update (with 16) |
| 18 | web/src/App.tsx:86 | "Back to Home" (staff page not found) | "Go to Home" | C7, C5 | copy only |
| 19 | web/src/App.tsx:176 | "Staff home" (Content side menu) | "Home" | C7 | copy only |
| 20 | web/src/components/frame.tsx:139 | logo link name "`<firm name>` home" | "Go to Home" | C12 | copy only |
| 21 | web/src/components/frame.tsx:75 | Back link: name "Back: Leads", tooltip "Back to Leads" | both "Back to Leads" | C7, C12 | copy only |
| 22 | web/src/components/frame.tsx:69 | tooltip "The firm's cases: open one on a released combination" | "Your firm's cases" | C1 | copy only |
| 23 | web/src/components/workspace.tsx:396 | open-item tab tooltip = the page's web address (`title={t.path}`) | the tab's own title (`t.title`) | C12, C2 | copy only |
| 24 | web/src/components/workspace.tsx:404 | "Close (Delete)" | "Close tab (Delete key)" | C6 | copy only |
| 25 | web/src/components/not-found-page.tsx:32 | crumb "No such page" (h1 on line 19 says "Page not found") | "Page not found" | C7 | copy only + test update (4) |
| 26 | web/src/components/ui/route-boundary.tsx:74 | "Something went wrong on this page only. The menus still work: try again, or go to another page." | "This page did not load. Try again, or choose another page from the menu." | C3, C8 | copy only |
| 27 | web/src/components/error-page.tsx:16 | "Something went wrong on this page only; your other open items are as you left them." | "This page did not load. Reload it. Your other open items are as you left them." | C3 | copy only |
| 28 | web/src/modules/platform/trial-banner.tsx:54 | "…can sort it out in Plan and billing." | "…can fix this in Plan and billing." | C10 | copy only |
| 29 | web/src/modules/platform/find/find-words.ts:31 | "Find a person, company or file" | "Find a person, company or case" | C7 | copy only + test update (1) |
| 30 | web/src/modules/platform/find/find-words.ts:33 | placeholder "Find a person or file" | "Find a person or case" | C7 | copy only |
| 31 | web/src/modules/platform/find/find-words.ts:35 | "No matches. Try an email, phone or file number" | "No matches. Try an email, phone or case number." | C7 | copy only |
| 32 | web/src/modules/platform/find/find-words.ts:16 | match label "File number" | "Case number" | C7 | copy only + test update (3) |

Shell strings read and kept as they are (no finding): the group names "Work", "Clients and cases", "Corporate", "Firm", "My account" (`nav-config.ts:16-24`); every other menu entry in `account-sections.ts:9-36` and `release-one-menu.ts:14-28`; the hub groups "Firm details", "People", "Messages", "Data", "Billing" (`hub-sections.ts:15-21`); the hub intro "Your firm's settings in one place. You see the ones your role can open." (`settings/hub-page.tsx:14`); "Sign out" (`platform/frame.tsx:199`); "Sign in to your firm", "These pages are for your firm's staff." (lines 56-58); "Please sign in again" notice (line 59); "Checking who is signed in…" (line 203); the trial banner's "Add a card" and its line from `trialLine`; the hold banner's lead and payer lines (`trial-banner.tsx:50-55`); "Could not dismiss just now. Try again." and "Dismiss" (`platform-banner.tsx:23, 40`); the bell's and help button's names "Get help with this page" (`help-button.tsx:74`).

### 3b. Home

| # | file:line | current words | proposed words | rule | fast lane |
|---|---|---|---|---|---|
| 33 | web/src/modules/platform/home/home-page.tsx:122 | h1 "Home" with no line under it | keep "Home"; add the page pattern's one line: "What needs you today, your bookings and your tasks." | C8 (page pattern) | copy only |
| 34 | web/src/modules/platform/tasks/contract.ts:95 | Home section heading "My Tasks" | "My tasks" | C5 | copy only + test update (8) |
| 35 | web/src/modules/platform/tasks/contract.ts:97 | "Open My Tasks" | "Open my tasks" | C5 | copy only |
| 36 | web/src/modules/platform/tasks/contract.ts:88 | Tasks page view "My Tasks" | "My tasks" | C5 | copy only + test update (with 34) |
| 37 | web/src/modules/platform/home/firm-ready.tsx:26 | "Turn on your web enquiry form" (the menu says "Web form") | "Turn on your web form" | C7 | copy only |
| 38 | web/src/modules/platform/home/firm-ready.tsx:29 | "Bring your clients and open matters from a spreadsheet (CSV)." | "Bring in your clients and open cases from a spreadsheet (CSV)." | C7 | copy only |
| 39 | web/src/modules/platform/home/firm-ready.tsx:30 | "Pay for your plan and finish what Plan and billing asks for, such as your business address." | "Add a card and your business address so your firm keeps access after the trial." | C8, C1 | copy only |
| 40 | web/src/modules/platform/tasks/home-section.tsx:20 | "Could not load your tasks." (with Try again) | "We could not load your tasks." | C10 | copy only |

Kept: "Get your firm ready", "N of M done" (`firm-ready.tsx:34`); the six other checklist steps (lines 23-27); "Needs you", its empty line and hint, "Hide until next reminder", "Open the case anyway" (`home/contract.ts:39-48`); "Bookings today" and its lines (`home/today-bookings.ts:44-52`).

### 3c. Plan and billing (`/settings/billing`)

| # | file:line | current words | proposed words | rule | fast lane |
|---|---|---|---|---|---|
| 41 | web/src/modules/platform/saas/billing-page.tsx:235 | "Your firm's plan, trial and invoices. Prices are in CAD, plus applicable taxes." | "Your firm's plan, payment card and invoices. Prices are in Canadian dollars, plus tax." | C1, C8 | copy only |
| 42 | web/src/modules/platform/saas/billing-page.tsx:153 | button "Manage plan and billing" (same words as the page; it opens Stripe's portal) | "Open billing portal" (hint under it stays: "Opens Stripe's secure billing page. You'll come back here.") | C7, C6 | copy only + test update (7) |
| 43 | web/src/modules/platform/saas/plan-change-contract.ts:81 | "…Undo the cancel in Manage plan and billing to change plan." | "…Undo the cancellation in the billing portal, then change your plan." | C7 | copy only + test update (1) |
| 44 | web/src/modules/platform/saas/billing-page.tsx:104 | title "Not available", body "Could not load your plan. Please try again." | title "Plan not loaded", body "We could not load your plan. Reload the page in a minute." | C3, C10 | copy only |
| 45 | web/src/modules/platform/saas/billing-page.tsx:33 | "Invoices not available" / "Could not load your invoices. Please try again." | "Invoices not loaded" / "We could not load your invoices. Reload the page in a minute." | C3, C10 | copy only |
| 46 | web/src/modules/platform/saas/billing-page.tsx:42 | invoice status = the payment provider's raw word, capitalised ("Open", "Void", "Uncollectible") | words of our own: Paid, Due, Draft, Cancelled, Not paid | C1, C2 | logic (status map) |
| 47 | web/src/modules/platform/saas/billing-page.tsx:43 | screen-reader text "…invoice N (stand-in)" | "…invoice N" | C2 | copy only + test update (16 contain "(stand-in)"; check each) |
| 48 | web/src/modules/platform/saas/billing-page.tsx:203 | button "Edit" | "Edit address" | C6 | copy only |
| 49 | web/src/modules/platform/saas/tax-numbers-section.tsx:57 | button "Edit" | "Edit tax numbers" | C6 | copy only |
| 50 | web/src/modules/platform/saas/billing-page.tsx:174 | title "Stripe didn't answer", body "Card and cancel details may be out of date. Try again in a few minutes." | title "Card details may be out of date", body "We could not reach our payment provider. Reload the page in a few minutes." | C8 | copy only + test update (1) |
| 51 | web/src/modules/platform/saas/plan-change-panel.tsx:67 | "Something went wrong. Nothing was changed. Try again." | "We could not change your plan. Nothing was changed. Try again in a few minutes." | C3 | copy only |
| 52 | web/src/modules/platform/saas/plan-change-panel.tsx:124 | link "Open Team" to `/settings/team` (no such page: Team is `/platform/team`; a full page load) | "Open Team settings", an in-app link to `/platform/team` | C6, C4 | logic (wrong address) |
| 53 | web/src/modules/platform/saas/billing-contract.ts:111 | "Plan changes are not available yet: our billing provider is not connected. Nothing was changed." | "Plan changes are not available yet. Nothing was changed. To change your plan, ask us through Help (the ? at the top of the page)." | C3 | copy only + test update (1); same words in api/src/features/platform-billing-rules.ts:17 |
| 54 | web/src/modules/platform/saas/billing-contract.ts:128 | "…(the CRA's format)." | "…(Canada Revenue Agency format)." | C1 | copy only |
| 55 | web/src/modules/platform/saas/billing-contract.ts:129 | "…TQ 0001 (Sample format). We check the format only." | "…TQ 0001. We check the format only." | C9 | copy only |
| 56 | web/src/modules/platform/saas/address-panel.tsx:44 | "Could not save the address. Please try again." | "The address was not saved. Try again in a minute." | C3, C10 | copy only |
| 57 | web/src/modules/platform/saas/address-panel.tsx:41 | "Please check: Street name, City." | "Check these: Street name, City." | C10 | copy only |
| 58 | web/src/modules/platform/saas/tax-numbers-section.tsx:45 | "Could not save your tax numbers. Please try again." | "Your tax numbers were not saved. Try again in a minute." | C3, C10 | copy only |
| 59 | web/src/modules/platform/saas/plan-change-panel.tsx:101 | "Seats not limited" | "Unlimited seats" | C8 | copy only |
| 60 | web/src/modules/platform/saas/billing-contract.ts:100 | tax cell "Not worked out yet" | "Not calculated yet" | C1 | copy only |

Kept: the status words and tips (`billing-contract.ts:39-43`); the trial lines (`billing-contract.ts:57-63`); "Add a card", "Update card or pay" (line 85); WORDS lines 112-120 but 111; the invoice table heads; "No invoices yet."; "Business address", "Add address", "Sales tax numbers", "Add numbers", "Save numbers", "Save address", "Save and continue to Stripe"; "Change plan", the plan panel's legends and preview lines (`plan-change-contract.ts:38-95`); "Withdraw the booked change?", "Keep it booked", "Withdraw".

### 3d. Leads (`/front-office/leads`)

| # | file:line | current words | proposed words | rule | fast lane |
|---|---|---|---|---|---|
| 61 | web/src/modules/front-office/sales/leads-page.tsx:98 | "People who showed interest. Take one to work it, or Engage it when it is a real opportunity." | "People who asked about your services. Take a lead to work on it; choose Engage when they want to go ahead." | C1, C8 | copy only |
| 62 | web/src/modules/front-office/sales/leads-page.tsx:151 | button "Take it" | "Take lead" (the name for screen readers already adds the lead) | C6 | copy only + test update (14, check each) |
| 63 | web/src/modules/front-office/sales/leads-page.tsx:148 | owner cell "Nobody" | "Unassigned" (the view chip's word) | C7 | copy only + test update (17, check each) |
| 64 | web/src/modules/front-office/sales/leads-page.tsx:25 | view chips "Unassigned leads", "Mine", "All open" | "Unassigned", "Mine", "All open" (the page already says Leads) | C7, C8 | copy only + test update (12) |
| 65 | web/src/modules/front-office/sales/leads-page.tsx:94 | button "Message many" | "Message these leads" (the feature keeps its name in the dialog title) | C6 | copy only + test update (10) |
| 66 | web/src/modules/front-office/sales/leads-page.tsx:129 | "Could not load the leads." + Try again | "We could not load the leads." + Try again | C10 | copy only |

Kept: "Leads" (h1), "Add a lead", the three empty lines (lines 29-31), "Search by name or number", "Owner", "Everyone", "Arrived from", "Arrived to", "Clear owner and dates", the date-range line (127), table heads (134), "Possible match", "Fix number" and their tips (142-143), "Not given".

### 3e. Case page header and the case list

| # | file:line | current words | proposed words | rule | fast lane |
|---|---|---|---|---|---|
| 67 | web/src/runtime/cases.tsx:243 | Cases intro "Each case works from one released configuration, frozen when the case opens." | "Every case your firm is working on. Open one to see its next step." | C1, C2 | copy only |
| 68 | web/src/runtime/cases.tsx:248 | search placeholder "C-2026-00042" | "Case number, reference or name" (the hint, line 160, already says all four) | C1, C8 | copy only |
| 69 | web/src/runtime/case-overview.tsx:113 | Details summary "· IDs, client, team, questions, portal" | "· Case number, client, team, questions, portal" | C2 | copy only |
| 70 | web/src/runtime/cases.tsx:524 | "N questions for this household · N answered · N to confirm · N required not answered · N questions of the release not asked here (no form of this case reads them)" (about 30 words) | "N questions · N answered · N to confirm · N still needed · N not used on this case's forms" | C8, C1, C3 | copy only + test update (2) |
| 71 | web/src/runtime/cases.tsx:607 | release tooltip "Frozen when the case opened (…); a later release never changes this case until someone moves it. Opens its set-up in Content." | "This case uses the set-up released on <date>. Later changes reach it only if someone moves it. Opens the set-up in Content." | C8, C1 | copy only |
| 72 | web/src/runtime/cases.tsx:545 | "Where the case stands for X could not be read." | "We could not load X's progress." (Try again stays) | C3, C1 | copy only |
| 73 | web/src/runtime/cases.tsx:360 | hint "Shown to the client as written; Sample names only in the prototype" | hide the second half while recording, as `runtime/privacy.tsx:71` does | C9 | logic (recording check) |
| 74 | web/src/runtime/cases.tsx:628 | hint "Sample names only in the prototype" | hide while recording (as #73) | C9 | logic |
| 75 | web/src/runtime/case-overview.tsx:82 | due-date tooltip "The current stage's deadline (Sample)" | "(Sample)" hidden while recording | C9 | logic |
| 76 | web/src/runtime/cases.tsx:614 | pill "Demo release", tip "Sample content: a demo release, never counted as a real publish." | hidden while recording (the data keeps its flag) | C9 | logic |

Kept: the case title, the status pill words, "Case number", "Reference", "Client:", "(employer)", "Notes:", "Client questionnaire", the hand-off lines (lines 541-549), "This page is for the case officer" (line 475), "This case could not be opened" (line 477).

### 3f. API problem messages people see

The staff pages show the `detail` of a refusal (`modules/platform/session.ts:243`). Paths below are under `api/src/`.

| # | file:line | current words | proposed words | rule | fast lane |
|---|---|---|---|---|---|
| 77 | api/src/platform/billing/account.ts:110 | title "Start your trial first", detail "Your free trial has not started yet. Sign in again to finish starting it." (signing in does not start it: only sign-up's verify step calls `startTrial`, `platform/firms/signup.ts:370`; the page already shows the firm in Trial) | title "Billing is not ready yet", detail "We have not finished setting up billing for your firm, so you cannot add a card yet. Nothing was charged. Ask us through Help (the ? at the top of the page) and we will finish it." | C4, C3 | copy only (a self-serve "Finish setting up billing" button would be logic) |
| 78 | api/src/platform/billing/account.ts:117 | same words (billing portal) | same as #77 | C4 | copy only |
| 79 | api/src/platform/billing/plan-change/service.ts:59 | same words (change plan) | same as #77, "…so you cannot change your plan yet…" | C4 | copy only |
| 80 | api/src/platform/firms/signup.ts:371 | after sign-up: "Sign in to finish starting your free trial." (sign-in does not finish it) | either make sign-in (or Plan and billing) retry `startTrial`, or say "Your firm is ready. Sign in to start. If Plan and billing says billing is not ready, ask us through Help." | C4 | logic |
| 81 | api/src/platform/billing/account.ts:46 | "This firm has no subscription." | "We could not find your firm's plan. Ask us through Help (the ? at the top of the page)." | C3 | copy only |
| 82 | api/src/platform/entitlements/plan-booking.ts:71 | "A plan change is already booked for 2027-01-28. Withdraw it first." (ISO date) | "A plan change is already booked for 28 Jan 2027. Withdraw it first." | C11 | logic (date formatter) |
| 83 | api/src/platform/entitlements/plan-booking.ts:84 | "No live subscription" / "Your firm has no live subscription, so its plan cannot change." | "No active plan" / "Your firm has no active plan to change. Ask us through Help." | C1, C3 | copy only |
| 84 | api/src/readiness.ts:69 | "Only the representative of record reviews this filing (P-155). …" | drop "(P-155)" | C2 | copy only + test update (2) |
| 85 | api/src/person-link.ts:184 | "Sending email is not built in this workspace: the demo workspace's inbox stands in for it (stand-in SI-20). Nothing was sent." | "Email sending is not switched on yet, so nothing was sent." | C2, C1 | copy only + test update (1) |
| 86 | api/src/person-link.ts:338 | same words | same as #85 | C2 | copy only |
| 87 | api/src/front-office/sales/prospects.ts:304 | title "Not a person's move", detail "Use Mark lost: it asks for the reason (AG-2-44)." | title "Use Mark lost", detail "Use Mark lost: it asks for the reason." | C2, C1 | copy only + test update (1) |
| 88 | api/src/front-office/sales/prospects.ts:305 | "A prospect is parked through Park, which asks for a date (AG-2-45)." | title "Use Park", detail "Use Park: it asks for a date to come back to this prospect." | C2 | copy only |
| 89 | api/src/platform/audit/firm-read/service.ts:185 | "…the limit is N (Sample). Narrow the dates or the filter." | "…the limit is N. Narrow the dates or the filter." | C9 | copy only + test update (1) |
| 90 | api/src/platform/audit/access/report.ts:155 | "…the limit is N (Sample). Narrow the dates." | "…the limit is N. Narrow the dates." | C9 | copy only |
| 91 | api/src/studio.ts:186 | "… is retired: restore it first, or choose another (P-116)." | drop "(P-116)" | C2 | copy only + test update (12) |
| 92 | api/src/studio.ts:284 | "… is retired: restore it on the Structure first (P-116)." | drop "(P-116)" | C2 | copy only + test update (with 91) |
| 93 | api/src/forms.ts:434 | "A different person approves a merge (P-15, P-65)." | "Someone else must approve this merge." | C2, C10 | copy only |
| 94 | api/src/sources.ts:841 | "Only High exact reuse matches are accepted together (P-121): a new definition makes a shared field, …" | "Only exact matches can be accepted together. A new field is added to the shared library, so decide each one on its own. Nothing was accepted." | C2, C8 | copy only + test update (8) |
| 95 | api/src/proposals.ts:915 | "…an identity document with a reader that is AI (P-134), so nothing may reuse it…" | drop "(P-134)" | C2 | copy only + test update (3) |
| 96 | api/src/proposals.ts:581 | "Wrong payload." (also lines 585, 664) | "This item cannot be decided here. Reload the page." | C1, C3 | copy only |
| 97 | api/src/ai.ts:92 | "Choose live, replay or stub." | "Choose Live, Saved or No AI." | C1 | copy only |
| 98 | api/src/checklist.ts:45 | "A live draft from a checklist waits for the founder's OK on its cost (Sample estimate …). Replay a saved reading, or run the stub pass to see the path." | "Live AI is off. Use a saved reading, or run without AI to see the steps." | C2, C1, C9 | copy only |
| 99 | api/src/checklist.ts:76 | "…A live reading waits for the founder's OK on its cost (Sample estimate …); the stub pass shows the path." | "No saved AI reading of this form yet. Live AI is off; run without AI to see the steps." | C2, C1 | copy only |
| 100 | api/src/front-office/booking/settings/types.ts:242 | "Give from and to as times with their offset, and tz as an IANA time zone." | "Choose a start and an end time, and a time zone." | C1 | copy only + test update (5) |
| 101 | api/src/platform/messages/platform-templates/service.ts:116 | "…it is catalogued with its own seed, not here. Nothing was saved." | "ExpatReady already sends wording under this name. Nothing was saved." | C1, C2 | copy only |

Remainder, same rules (one row each in batch C-3): the sign-in "token" messages, for example "This sign-in token names nobody. Sign in again." (`api/src/platform/identity/local.ts:40`, `cognito.ts:56-70`, `system-identity/local.ts:18-50`; about 22 strings). A 401 usually clears the session before they show, so they are low risk: propose "Your session has ended. Sign in again." for all. The local stand-in refusals that name `PLATFORM_IDENTITY` (`api/src/platform/identity/service.ts:234, 263`, `client-identity/service.ts:83`) are reached only on a local copy; propose "Local sign-in is off on this server."

### 3g. Rest of `web/src` (by file)

| # | file:line | current words | proposed words | rule | fast lane |
|---|---|---|---|---|---|
| 102 | web/src/modules/platform/trust/claims.ts:23 | "Evidence: each query inside its firm (R1.4, Proven); walls between firms (R1.3, In progress)." (same form on lines 32, 42, 51, 60) | "Proven: each request stays inside your firm. Being finished: walls between firms for case files." (no row numbers) | C2 | copy only |
| 103 | web/src/modules/platform/trust/claims.ts:13 | "Items marked In progress are being finished before our first customer." (the reader is a customer) | "Items marked In progress are being finished before launch." | C4 | copy only |
| 104 | web/src/modules/platform/trust/parts.tsx:10 | "In progress: being finished before our first customer" | "In progress: being finished before launch" | C4 | copy only |
| 105 | web/src/modules/platform/trust/claims.ts:7 | "Unconfirmed: no counsel." under every Trust card | keep the label (AGENTS rule 4); Question for the tech lead: may firm-facing pages say "Not yet reviewed by a lawyer."? | C1 | copy only + test update (36); needs the Lead's OK |
| 106 | web/src/modules/platform/staff/contract.ts:33 | role "Case Manager" | "Case manager" | C5, C7 | copy only + test update (check each; role keys are not changed) |
| 107 | web/src/modules/platform/staff/contract.ts:34 | role "Case Officer" (PRODUCT §4: "Case officer") | "Case officer" | C5, C7 | copy only + test update (202 files contain "Case Officer"; most are keys or fixtures, check each) |
| 108 | web/src/modules/platform/reports/contract.ts:8 | roles "Billing / Finance", "Case Manager", "Case Officer" (Team says "Billing and finance") | "Billing and finance", "Case manager", "Case officer" | C7, C5 | copy only + test update (12) |
| 109 | web/src/modules/front-office/sales/pipeline-page.tsx:204 | h1 "Pipeline" (menu says "Prospects"; also crumb line 194, "Back to Pipeline" in `prospect-page.tsx:103`, `retainers/retainer-page.tsx:98`) | "Prospects" (the board stays a view of it) | C7 | copy only |
| 110 | web/src/App.tsx:186 | "Something between this page and the studio changed its answer. Reload this page; if it stays, restart the studio." (also "No answer from the studio." in `ChangePreview.tsx:57`, `pages/combination.tsx:86`, `pages/workspace/find-key.ts:35` …) | "ExpatReady did not answer as expected. Reload this page." / "No answer from ExpatReady. Try again in a minute." | C2 (internal name) | copy only (19 strings, grep below) |
| 111 | web/src/App.tsx:313 | "Structure: 5 Retail combinations + 1 Corporate [Sample] (P-112)" | drop "(P-112)" | C2 | copy only |
| 112 | web/src/pages/library-forms.tsx:46 | tag "Founder P-171 · Sample", tip "The founder's answer where IRCC's pages say nothing (P-171)…" | tag "Set by ExpatReady · Sample", tip without "(P-171)" | C2 | copy only |

Further rows of the same kind (batch them by grep, not one by one): decision numbers in Content-area help text, e.g. `components/answer-key-editors.tsx:42` "(P-240)", `components/answer-keys.tsx:92` "(P-240)", `pages/workspace/questionnaires.tsx:43` "(Sample age, P-78)"; "Something went wrong" with no fix, e.g. `modules/platform/mailbox/mailboxes-page.tsx:88`, `modules/platform/branding/branding-page.tsx:32`, `modules/front-office/sales/contract.ts:15`, `modules/platform/signup/api.ts:27` (25 in all).

### 3h. "Sample" and example.com (category C, P-1019)

| file:line | words | hidden while recording? | verdict |
|---|---|---|---|
| web/src/components/sample-ribbon.tsx:26 | "Sample data · The people, firms, cases and prices here are made up…" | yes (`SampleRibbon` returns null) | keep, P-1019 met |
| web/src/modules/platform/frame.tsx:64 | "Local stand-in (Sample data only)" | yes (`useDemoChrome`: local copy only, never while recording) | keep, P-1019 met |
| web/src/modules/platform/frame.tsx:120 | "Demo · public pages" | yes (`demoOn`) | keep, P-1019 met |
| web/src/modules/platform/home/release-one-menu.ts:36 | "What a visitor sees, for the Sample firm" | yes (Demo group only) | keep, P-1019 met |
| web/src/runtime/privacy.tsx:71 | "Sample addresses only in the prototype (name@example.com)." | yes (`recording ? undefined : …`) | keep, P-1019 met |
| web/src/runtime/team.tsx:26, employer.tsx:20, eligibility.tsx:38, findings.tsx:67, review.tsx:147 | StandIn tips with "Sample" and team codes "AG-01", "AG-17", "AG-03", "AG-11" | yes (`StandIn` returns null while recording, `components/stand-in.tsx:8`) | keep, P-1019 met; on staging they are demo chrome (EXPERIENCE §1) |
| web/src/runtime/link-page.tsx:290, privacy.tsx:178 | `ProposedStandIn` "…(AG-10)" | yes (`runtime/privacy.tsx:224`) | keep |
| web/src/modules/platform/settings/help-button.tsx:59 | "(Sample limit)" | no | change: row 7 |
| web/src/modules/platform/saas/billing-contract.ts:129 | "(Sample format)" | no | change: row 55 |
| web/src/modules/platform/signup/signup-page.tsx:121 | "N days free (Sample)." | no | change: "N days free." The ribbon on the public page already says prices are made up; copy only |
| web/src/modules/platform/signup/invited-page.tsx:170 | "N days free (Sample)." | no | change, as above; copy only |
| web/src/modules/platform/complaints/record-page.tsx:79, 92 | "Outcomes are a Sample list.", "Sample period: 2 business days" | no | hide while recording (logic, one helper, see C-4) |
| web/src/modules/platform/messages/templates/templates-page.tsx:52, 181 | "Starter wording from ExpatReady is Sample…", "(Sample)" | no | hide while recording (logic) |
| web/src/modules/platform/legal/legal-page.tsx:37, web/src/components/public-footer.tsx:22 | "Sample wording", "Legal wording is Sample. Unconfirmed: no counsel." | no | Question for the tech lead: legal honesty vs P-1019; propose hide in recording, keep on staging (logic) |
| web/src/modules/platform/account/licence-form.tsx:20 | "<law society> (Sample)" | no | hide while recording (logic) |
| web/src/modules/front-office/sign/contract.ts:33 | "Not signed in time (14 days, Sample)." | no | hide "Sample" while recording (logic) |
| web/src/runtime/cases.tsx:360, 628; case-overview.tsx:82; cases.tsx:614 | see rows 73-76 | no | logic |
| web/src/runtime/employer.tsx:99 | "Today the demo has one Sample employer case per firm." | no | "Your firm has no employer case yet." heading stays; body hidden while recording (logic) |
| web/src/runtime/stages.tsx:62, 224; milestones.tsx:250; case-decision.tsx:30 | "Sample route", "Sample list of steps", "Sample words." | no | hide while recording (logic) |
| example.com: web/src/modules/platform/signup/signup-page.tsx:63, custom-fields/contract.ts:47, front-office/sales/person-email.tsx:77, web-form-settings-page.tsx:81, web-form-page.tsx:41, booking-public/type-page.tsx:23 | "name@example.com", "example.com" as a format hint | no | keep: a format example in a hint is standard (GOV.UK uses "name@example.com"); not a Sample value |

Remainder: `python3 sweep.py web/src '\bSample\b'` lists 165 strings in 81 files; most are in the Content area (configuration people), where "Sample until the immigration expert confirms" is the required label (AGENTS rule 4). Batch C-4 adds one helper that drops "(Sample)" and "Sample …" tags while recording, as `unPriced` does for "US$0".

### 3i. Case and form (category E)

| file:line | current | proposed | rule | fast lane |
|---|---|---|---|---|
| web/src/components/before-forms.tsx:31 | h2 "Before forms" drawn in ALL CAPS (`uppercase` class) | sentence case, no `uppercase` | C5 | copy only (style) |
| web/src/modules/platform/client-access/panel.tsx:84 | h3 in ALL CAPS | as above | C5 | copy only (style) |
| web/src/modules/platform/custom-fields/field-panel.tsx:117 | "Preview: as staff will see it" in ALL CAPS | as above | C5 | copy only (style) |
| web/src/modules/platform/custom-fields/record-panel.tsx:54 | h3 in ALL CAPS | as above | C5 | copy only (style) |
| web/src/components/form-field-conditions.tsx:37 | "Form fields that read this answer" in ALL CAPS | as above | C5 | copy only (style) |
| web/src/ChangePreview.tsx:26, pages/review-items.tsx:302, pages/job.tsx:185/190/196, pages/proposals.tsx:208-261, components/ai-launch.tsx:90 | small headings and a table head in ALL CAPS | as above | C5 | copy only (style), grep below |

Title Case and button form are covered in rows 18, 24, 34-36, 42, 48, 49, 52, 62, 65, 106-108. Long sentences over 25 words are rows 61, 70, 71, 94.

## 4. One name per thing

Counts are strings in `web/src` from the sweep (`python3 sweep.py web/src '<pattern>' | wc -l`).

| Thing | Variants (count) | Chosen | Why |
|---|---|---|---|
| A client's matter | "case" (dominant), "file" in Find (4: `find-words.ts:16, 31, 33, 35`), "matters" (2: `firm-ready.tsx:29`, `signup/pricing-claims.ts:26`) | case | PRODUCT §4 and the menu say Cases; Clio says "matter", but our users read "case" everywhere else |
| Case number | "Case number" (9), "File number" (2) | Case number | same thing, same name (Stripe: one name per object) |
| Prospect list | menu "Prospects" (2), page and crumbs "Pipeline" (4, incl. "Back to Pipeline" ×2) | Prospects | the menu is the way in; the board is a view (Linear keeps the entity name and calls layouts views) |
| Tasks | "Tasks" (menu, page), "My Tasks" (3) | Tasks; "My tasks" for the own view | sentence case (C5); one noun |
| Web form | "Web form" / "web form" (12), "web enquiry form" (2) | web form | the menu's name |
| Home | "Home" (menu, h1), "Go to your home" (7), "Go to the home page" (4), "Back to Home" (3), "Staff home" (1) | Home; links "Go to Home" | one place, one name |
| Page not found | "Page not found" (4), "No such page" (crumb, `not-found-page.tsx:32`) | Page not found | the heading's words |
| Help | "Help & support" (10), hub group "Help" (1), panel "Ask for help", button "Get help with this page" | "Help and support" for the place; "Get help with this page" for the ? button | GOV.UK: "and", not "&"; the button names its action |
| Data protection page | "Trust" (platform page and its back link), "Trust" (client money: trust account, "Back to Trust") | "Data protection" for the platform page; "Trust" stays the money module's trust account | two things must not share a name (Clio and other legal software use "Trust" for client money) |
| Plan and billing | page and entry "Plan and billing" (10), Stripe button "Manage plan and billing", hub group "Billing" | page "Plan and billing"; button "Open billing portal"; hub group "Billing" stays | the button opened something else under the page's own name |
| Lead owner | "Nobody" (owner cell), "Unassigned" (chips, empty lines; 27) | Unassigned | the word the filter uses |
| Firm roles | "Case Manager" (4), "case manager" (4); "Case Officer" (2 labels), "case officer" (65); "Billing / Finance" (1), "Billing and finance" (1) | Case manager · Case officer · Billing and finance | PRODUCT §4 "Case officer"; sentence case; "and", not "/" |
| Own licence vs firm licences | "Licence" (My account), "Licences" (Firm) | "My licence", "Licences" | the menu shows both; front-load whose |
| The app on screen | "ExpatReady", "the studio" (19: App.tsx, ChangePreview.tsx, pages/*) | ExpatReady | EXPERIENCE §1 P-926: internal names never on screen |
| Sign in / out | "Sign in" (46), "Sign out" (14); "Log in/out" 0 | already one name | keep |
| Settings | side-menu group "Firm", entry and crumb "Settings", hub group "Firm details" | keep (QA-1315 chose it) | no change; noted so the menu PR does not reopen it |

## 5. Copy PR batches

Each batch is one small PR for the Lead's fast lane, words only, unless marked. Film 1 screens (shell, Home, Plan and billing, Leads, case page) go first.

| PR | Rows | Files | Done when |
|---|---|---|---|
| C-1 Shell and menu words | 1-6, 8-10, 12-32 | `web/src/modules/platform/account-sections.ts`, `platform/frame.tsx`, `components/frame.tsx`, `components/workspace.tsx`, `components/not-found-page.tsx`, `components/error-page.tsx`, `components/ui/route-boundary.tsx`, `settings/support-page.tsx`, `settings/help-button.tsx`, `trial-banner.tsx`, `find/find-words.ts`, `App.tsx` (lines 86, 176), tests that name the old words | `grep -rnE '"Help & support"\|No such page\|Go to your home\|Back to Home\|file number\|Find a person or file\|In Settings: Help' web/src --include=*.ts* \| grep -v test` returns 0, and `title={t.path}` is gone from `workspace.tsx` |
| C-2 Billing and trial messages | 41-45, 47-51, 53-60, 77-79, 81, 83 | `web/src/modules/platform/saas/*.ts*`, `api/src/platform/billing/account.ts`, `api/src/platform/billing/plan-change/service.ts`, `api/src/platform/entitlements/plan-booking.ts`, `api/src/features/platform-billing-rules.ts` | `grep -rn "Sign in again to finish starting\|Manage plan and billing\|Sample format\|applicable taxes" api/src web/src` returns 0 |
| C-3 Errors and internal codes | 14, 15, 40, 66, 72, 84-101, 102-104, 110-112, remainder token messages | `api/src/*.ts` named in 3f, `web/src/modules/platform/trust/*`, `web/src/App.tsx`, `web/src/ChangePreview.tsx`, `web/src/pages/*` | `python3 sweep.py api/src '\((P\|SI\|PF\|QA\|AG)-[0-9]+'` and `python3 sweep.py web/src '\bthe studio\b\|\bR1\.[0-9]+, (Proven\|In progress)'` return 0 outside StandIn tips; "Something went wrong" count in `web/src` falls from 25 to 0 |
| C-4 Sample words while recording (logic, small) | 73-76, 3h "hide while recording" rows (rows 7, 55, 89, 90 ship in C-1, C-2, C-3 as plain word changes) | one helper in `web/src/lib/demo-chrome.ts` (like `unPriced`), the files in 3h | with `?recording=on`, a Playwright pass over Home, Plan and billing, Leads, a case, Complaints, Templates, Sign-up finds no "Sample" word on screen (extend `tests/check_ir2a_sample_ribbon_browser.ts`) |
| C-5 One name per thing and case | 33-39, 61-65, 67-71, 106-109, 3i | `home/*`, `tasks/contract.ts`, `leads-page.tsx`, `pipeline-page.tsx`, `prospect-page.tsx`, `retainer-page.tsx`, `runtime/cases.tsx`, `runtime/case-overview.tsx`, `staff/contract.ts`, `reports/contract.ts`, files with `uppercase` headings | `grep -rnE '"My Tasks"\|"Case Officer"\|"Case Manager"\|Billing / Finance\|web enquiry form\|Back to Pipeline\|"Nobody"' web/src` returns 0; `grep -rnE 'font-(semibold\|medium)[^"]*uppercase' web/src` returns 0 |
| L-1 Logic rows (not fast lane) | 11, 46, 52, 80, 82 | `settings/hub-sections.ts`, `saas/billing-page.tsx`, `saas/plan-change-panel.tsx`, `api/src/platform/firms/signup.ts`, `api/src/platform/entitlements/plan-booking.ts` | each row has its own check: Open Team reaches `/platform/team`; invoice statuses read Paid/Due/Draft/Cancelled/Not paid; a booked-change refusal shows "28 Jan 2027" form; a firm whose trial set-up failed can finish it or is told the true next step |

Questions for the tech lead (as PR comments when the batches open): (1) row 105 and the legal rows in 3h: may firm-facing and public pages say "Not yet reviewed by a lawyer" in place of the "Unconfirmed: no counsel" label, and may recording mode hide "Legal wording is Sample"? (2) Row 10: rename the platform "Trust" page to "Data protection" so it no longer shares a name with the trust account?

## Commands for the remainder

The sweep script used (`sweep.py`, kept outside the repository) lists string literals and JSX text that hold a space, skipping comments, tests and class lists. Equivalent plain greps:

* Decision and row IDs in API messages: `grep -rEn --include=*.ts --exclude=*.test.ts '"[^"]*\((P|SI|PF|QA|AG)-[0-9]+' api/src | grep -E 'problem\(|fail\(|refuse\('` (8 single-line hits; 135 strings in all when multi-line calls and constants are counted).
* "Could not …" with no next step: `grep -rnE '"(Could not|We could not|We couldn.t)[^"]*\."' web/src --include=*.ts* | grep -v test` (294 strings; keep those followed by a Try again action).
* "Something went wrong": `grep -rn "Something went wrong" web/src --include=*.ts* | grep -v test` (25).
* "Please": `grep -rnw "Please" web/src --include=*.ts* | grep -v test` (227).
* ALL CAPS headings: `grep -rnE 'className="[^"]*\buppercase\b[^"]*tracking' web/src --include=*.tsx` (19).
* "studio" on screen: `grep -rnE '"[^"]*\bthe studio\b' web/src --include=*.ts*` (19 strings by the sweep).
* Settings names in API messages: `grep -rn 'PLATFORM_[A-Z_]\{3,\}' api/src --include=*.ts | grep -v test | grep -E 'problem\(|fail\(|refuse\(|"'` (83 strings; most only on a local copy or the system console).
