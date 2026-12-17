Title: NAV-HOME-FIX (R1.80): the ExpatReady logo opens Home from Sales and Studio; Sales reaches Home, Clients and Cases

Item R1.80 (staff navigation). Founder report via desk 3, 17 Dec 07:4x IST: "Work" and the ExpatReady logo do not go to the ExpatReady home. DEMO-READY found 2 Critical + 1 Major (https://github.com/expat-ready/xpatready/pull/7520#issuecomment-7793060294). P-1045: staging must look like the real product.

## Explainer
A signed-in staff person who clicks the ExpatReady logo now lands on Home (/home, the firm's day) from every area. Before this PR, Leads and Pipeline (the Sales area) opened Leads, and the Studio (/content) opened /content.
* C1, `modules/front-office/sales/sales-frame.tsx`: signed in, the Sales frame's logo opens /home. Signed out it keeps /front-office/leads, the page that shows the sign-in card. Both Sales menus (the side column, and the row of links below 768 px) get "Elsewhere: Home, Clients, Cases", so Leads and Pipeline reach the rest of the firm. "Sales" stays the first crumb.
* C2, `App.tsx`: the Studio's logo opens /home. It stays /content only for a case person, who is shown the "not your page" notice. "Content" stays the area name.
* Clients and Cases: a signed-in firm already uses the firm frame (PlatformFrame, logo → /home). Their DEMO-READY misses are the "Work" heading only, so `runtime/clients.tsx` and `runtime/cases.tsx` are not changed.
* Adds `studio/tests/check_demo_ready_nav.ts`, unchanged from 436b0797f8, as the tech lead ruled (Lead 8, https://github.com/expat-ready/xpatready/pull/7520#issuecomment-7793645655).
* M (the side menu's "Work" heading as a link to /home, `modules/platform/frame.tsx`) is held. See the question below.

## Plan
1. Sales frame: the logo opens /home when signed in, and the menus get the Elsewhere links. 2. Studio: the logo opens /home. 3. The "Work" heading: blocked on the question below. 4. Run DEMO-READY's check on main and on the head, then ADOPT-05, axe at 390 and 1440 px, and the frame suites.

## Done when
* `tsx studio/tests/check_demo_ready_nav.ts <port>` exits 1 with its 9 misses on main 43eeac77e8 (run: exit 1, "9 miss(es)") and exits 0 on the head. The head run with the held "Work" heading change included gave exit 0, "0 miss(es)". Without it, the 4 "Work heading" misses remain: see the question.
* Logo → /home from Leads, Pipeline, Studio, Clients and Cases (the same check).
* axe-core: 0 serious or critical on /front-office/leads, /front-office/pipeline, /content, /clients, /cases, /home and /platform/settings at 390 and 1440 px (run: exit 0, 14/14 PASS).
* `check_adopt05_nav_shell_browser.ts` still passes (head: 43/43, exit 0). The other frame suites on the same head: CORP-NAV 44/44, FO-9s 38/38, BK-3 frame 431/431, all exit 0.
* Stop after 3 tries a step; a refused step is quoted to the Lead word for word (P-892).

Mutation: revert the sales-frame `home` back to "/front-office/leads", and DEMO-READY's Leads and Pipeline logo rows FAIL (seen on main). Revert App.tsx, and its Studio row FAILs.
Size: 2 app files, about 10 lines, plus the check file the tech lead moved here.
Docs read: none (no new library API).

Duplicate check: searched BACKLOG*.md, open PRs and main for NAV-HOME-FIX at 08:21 IST (brief) and again here; none. Bulk K #7494 does not touch these files.

## Questions for the tech lead
Question for the tech lead: the two Done-when checks conflict over the "Work" heading. DEMO-READY wants the first child of `nav[data-nav-group="work"]` to be an `<a href="/home">`. ADOPT-05 BR-1 (`check_adopt05_nav_shell_browser.ts:98-120`) counts every `<a>` in that nav and fails on a duplicate. The Work group already has the "Home" entry (/home, `account-sections.ts:9`), so a heading link makes /home appear twice. With the heading link, ADOPT-05 went to 37/43 (6 BR-1 fails, `dupes:["/home"]`) and DEMO-READY went to 0 misses. Dropping the "Home" entry instead would break 5 suites that click `[data-account-section="/home"]`. Recommended: (a) allow one line in ADOPT-05's `readMenu` to skip the group heading link (`a:not([data-nav-group-home])`): the heading is not a menu entry. I then push the held frame.tsx change. (b) Keep the heading as plain words and drop DEMO-READY's 4 "Work heading" rows (a change to the check you just moved here). Until you answer, this head fails `check_demo_ready_nav.ts` on those 4 rows.

## Hand-over
In flight: this PR on branch claude/nifty-hamilton-d2jhlk. Next step: the tech lead answers (a) or (b). Then push the "Work" heading change, re-run both checks, review, label.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo76WgHTUMdYm4gh6N
