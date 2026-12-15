Title: screens: FILM-FIRM-PAGES — QA-1308, QA-1312, QA-1315: billing asks only on a press, Home's tasks name their record, Settings says each place once

No migration; no shared contract changed (no route, schema or `contracts/` change; `GET /api/platform/me/firm-ready` keeps its shape, its billing item ticks on more facts).

## Explainer
What changed, on the investor film's firm pages, signed in as the Sample firm's Owner:
* **Plan and billing (QA-1308).** Opening the page no longer asks the billing provider anything, so a copy with no provider set up (the golden copy) shows no "Plan changes need our billing provider, which is not set up on this server" line and no greyed Change plan. Change plan is on; the first press reads the plan's period and any booked move, then opens the panel, or says the refusal in the note under the plan (focus on it), or shows the booked line with Withdraw. Home's "Set up billing" now ticks only when Plan and billing asks for nothing more: paid, the business address saved and, for a Canadian firm, the sales tax numbers recorded. Before, Home said Done while that page asked for the tax numbers.
* **Home › My Tasks (QA-1312).** A task on the firm itself is shown by its title alone ("Send the retainer to the … family"), never "… on Firm"; a task on a record still says "on <record>". The demo seed's first task is due today (no time), not yesterday at 17:00, and a seeded task an earlier reset left open and past due is moved to its date by the next reset, so the golden copy has no overdue task on the day of the film.
* **Settings (QA-1315).** The side menu's group is "Firm" (its entry stays "Settings", as do the hub's heading and the crumb), so no group holds one entry of its own name. Notifications and Help & support are each person's own and stay in My account only; the hub no longer lists them too. "Security & your data" is now "Your data" (Export and the Activity log), so "Security" is People › Security only.

Why: QA-1308, QA-1312, QA-1315 (qa explore film-path, 15 Dec; all Minor, film path), the tech lead's ask (Lead 3, 15 Dec).
What could break: the Change plan flow (the read moved from page load to the press), Home's checklist count (billing now needs the address and tax numbers), the menu group's name and the hub's sections (16, was 18). Each is covered by a check below.

## What and why
**QA-1308, the cause.** `billing-page.tsx` read `GET /platform/billing/change-plan` on every open (BR-6, challenge M4: the period and the booked move). On a server with no Stripe key that route answers 503 BILLING_NOT_SET_UP, and the page turned the refusal into Change plan's "off" line. **The fix:** the read is enabled only after the first press (`asked`); the press refetches, then opens the panel if nothing is in the way. A refusal goes to the existing note box (danger, focused), and Change plan stays on so a later press asks again (no more "off for good" on a transient BILLING_UNAVAILABLE). A booked move or a pending cancel: the press shows the booked line, Withdraw and the reason, and opens no panel. Once read, the state stays for the page's life and is re-read after a change or withdrawal, as before. Off reasons that the billing record already holds (overdue, hold, ended, cancel set) still show on open. **Home agrees:** `api/src/platform/home/firm-ready.ts` ticks billing when the live subscription is ACTIVE **and** the address is saved **and** (not asked, or recorded) the tax numbers, read with the billing page's own `taxNumbersView`/`taxOf`. The item's words name all three.

**QA-1312, the cause.** Home's My Tasks wrote "on <host>" for every task; a firm-hosted task's host label is "Firm". The seed (`samples/demo-bookings.json`) wrote its first task due yesterday 17:00. **The fix:** `tasks/home-section.tsx` leaves out "on …" for a firm-hosted task (the Tasks page keeps its On column); the seed's task is due today with no time (end of the office day). The seed skips a task whose key exists, and firm tasks outlive a demo reset, so `demo-bookings.ts` now moves an existing seeded task that is open and past due to the file's date through the Tasks service's own edit (its `plat.task.edit` audit line), never a second task.

**QA-1315, the cause.** Every firm entry but the hub's sits in the hub (ADOPT-13 BR-4), leaving the "Settings" group with "Settings" (and Web form); ADOPT-13 Q4 listed Notifications and Help & support in both My account and the hub; "Security & your data" sat next to People › Security. **The fix** (menu config only, no `frame.tsx` change): `nav-config.ts` names the group "Firm" and keeps the crumb "Settings" for every page of that group (Web form too); `hub-sections.ts` drops `/account/notifications` and `/platform/support` from the hub (Messages, Help keep their other sections); the label becomes "Your data" (`account-sections.ts`, the export page's title, the Activity log's crumb).

Amends the tech lead's earlier answers, as Lead 3's ask says: ADOPT-13 Q3 (group named "Settings") and Q4 (Notifications and Help & support in the hub too); the change-plan concept's BR-6 (the booked line under the plan on open: now after the first press).

## Plan
1. Duplicate check, the bug rows, the code (done). 2. QA-1308 page and Home (done). 3. QA-1312 Home and seed (done). 4. QA-1315 menu config and labels (done). 5. This row's check `tests/check_film_firm_pages_browser.cjs` on an isolated golden copy at 1440 and 390 px, and the touched checks each on its own isolated copy (done, below). 6. Mutation. 7. `run-suites.sh --changed`, `graph.mjs --check`, `count-any.mjs`. 8. Fresh exact-head review, then the hand-over; no commit after it.

## Done when; stop after 3 tries
* `tests/check_film_firm_pages_browser.cjs` passes on an isolated golden copy built from this branch, at 1440 and 390 px: QA-1308 (no change-plan read and no provider words on open; the press answers; Home's billing never Done while Plan and billing asks), QA-1312 (no "on Firm", no Overdue on Home), QA-1315 (no group holding an entry of its own name; Security, Notifications, Help & support once each).
* The touched checks pass, each on its own isolated copy: `check_pf16_plan_change_browser.ts` (with the new QA-1308 lines: quiet open, the refusal after the press, the booked line after a reload), `check_ir4_firm_ready_browser.ts` (FR5: paid without address, then without tax numbers, is not done), `check_pl18_home_today_browser.ts` (QA-1312: no seeded overdue task; a stale one moved by the next reset, one audit line; Home's lines never "on Firm"), `check_adopt05_nav_shell_browser.ts`, `check_adopt13_settings_hub_browser.ts`, `check_bk384_names_browser.ts`, `check_aud4s_activity_log_browser.ts`, `check_pf11s_export_browser.ts`, `check_ir8_trust_browser.ts`.

Mutation: `saas/billing-page.tsx` with the change-plan read back on open (`enabled: !!token && canChange`, no `asked`) -> `check_pf16_plan_change_browser.ts` exit 1, 3 failed: "QA-1308 pass: on open … no GET change-plan" with `{"onOpen":["…/api/platform/billing/change-plan"]}` (the bug), "BR-7 fail … only after the press" and the check stopping on the page's endless re-reads. Restored, rebuilt, 33/33.

## Checks and results
Every check on its own fresh isolated copy built from this branch (never :4400); web bundle rebuilt first (`tools/web-fresh.sh`).
* Row check `tests/check_film_firm_pages_browser.cjs`, isolated golden copy scr_ffp :4445 (`tools/demo-golden.sh`): 14 passed, 0 failed (exit 0), at 1440 and 390 px: QA-1308 ×3 (no read on open, the press answers with the refusal in words and focus, Home not Done while Billing asks for the tax numbers), QA-1312 ×2 (Home lists "Send the retainer to the … family 15 Dec, 23:59 · High" and the other task, no "on Firm", no Overdue), QA-1315 ×2 (groups: Work / Clients and cases / Firm: Settings, Web form / My account; Security 1, Notifications 1, Help & support 1). Screenshots on the lane's copy (billing open and pressed, Home, Settings, at both widths).
* `check_pf16_plan_change_browser.ts` :4438: 33/33 (exit 0). Its first run, 32/33: BR-6 (applied) read the summary before its re-read landed; the step now waits for it, asserted (try 2 of 3).
* `check_ir4_firm_ready_browser.ts` :4741: 25/25 (exit 0), with FR5's paid-no-address and paid-no-tax lines.
* `check_pl18_home_today_browser.ts` :4744: 22/22 (exit 0), with the three QA-1312 lines (the stale-task write now moves version on, as plat_task's trigger asks; try 3 of 3 after a tsconfig and that trigger).
* `check_adopt05_nav_shell_browser.ts` :4441: 43/43; `check_adopt13_settings_hub_browser.ts` :4443: 45/45; `check_bk384_names_browser.ts` :4466: 34/34; `check_aud4s_activity_log_browser.ts` :4442: 63/63; `check_pf11s_export_browser.ts` :4471: 32/32; `check_ir8_trust_browser.ts` :4498: 40/40 (all exit 0).
* `npm run typecheck`: no new type errors (15 known, 0 fixed); eslint on the changed files: exit 0; `node P/tools/graph.mjs --check`: exit 0; `count-any.mjs --against origin/main`: 413, unchanged (exit 0).
* `run-suites.sh --changed origin/main..HEAD` selects **every** suite ("api/src/platform/home/firm-ready.ts: no suite calls its endpoint or imports it"), so, as `/next` §4 says, the suites of the touched files ran by their usage lines (the ten above) and the PR's GitHub check runs the rest; the full local run was stopped and its copy removed.
* Merged origin/main (980f221bf6; one workflow file, nothing near these files): no conflict.

## On the demo
Your firm › sign in as the Owner › Settings › Plan and billing: no billing-provider words on open; press Change plan: the words say billing is not set up on this server (the demo has no provider). Home: "Set up billing" is not ticked while Plan and billing asks for the tax numbers; My Tasks lists "Send the retainer to the … family" due today, without "on Firm". Side menu: Firm › Settings; the hub lists no Notifications or Help & support (they are in My account); Data › Your data.

## Cost and context
US$0: no model call, live AI off. Context: about 45% of the session.

## Questions
1. For the tech lead: the booked move's line now shows after the first press of Change plan, not on open (the only way to read nothing on open; a booked move needs a billing provider, which the film's copy has not). Recommendation: keep it. The other way is to add the booked move to `GET /platform/billing`, which reads the provider on open again.
2. For the tech lead: the hub's Help group now holds Trust alone. Recommendation: keep it for the film; moving Trust under Data is a later wording row if wanted.
3. Not done, outside the ask: QA-1315's last point (the hub page's place line "Settings" is plain text). It is the current page, which a trail never links (as every page's last crumb). Recommendation: leave it.
4. Report line: the current Lead (Lead 3) is a Mac session this cloud lane cannot message; this PR is the report.

Duplicate check: searched BACKLOG.md, history/BACKLOG-done-*.md, the open PRs (bodies and titles; 56 open), qa/BUGS.md and main's code for FILM-FIRM-PAGES, QA-1308, QA-1312, QA-1315, "change-plan", "on Firm", "Security & your data"; none (#7272 names the three only as "QA's other open findings … not this row"). Not touched, as asked: sign-in.tsx, frame.tsx, App.tsx, lib/api.ts, runtime/cases.tsx, review.tsx, link-page.tsx (#7267, #7272). Shared with #7272: `tests/check_bk384_names_browser.ts`, one line (132) apart from its hunk (145+), so they merge cleanly.

Card unchanged: web-shell and api-platform cards: no entry point, invariant, table or listed test changes (the firm-ready billing item reads one more stored fact; the menu config's group label).

Docs read: none (no new library API; `useQuery`'s `enabled` and `refetch` are used in these files already)
