Title: NAV-HOME-FIX (R1.80): the ExpatReady logo opens Home from Sales and Studio; Sales reaches Home, Clients and Cases

Item R1.80 (staff navigation). Founder report via desk 3, 17 Dec 07:4x IST: "Work" and the ExpatReady logo do not go to the ExpatReady home. DEMO-READY found 2 Critical + 1 Major (https://github.com/expat-ready/xpatready/pull/7520#issuecomment-7793060294). P-1045: staging must look like the real product.

## Explainer
A signed-in staff person who clicks the ExpatReady logo now lands on Home (/home, the firm's day) from every area. Before this PR, Leads and Pipeline (the Sales area) opened Leads, and the Studio (/content) opened /content.
* C1, `modules/front-office/sales/sales-frame.tsx`: signed in, the Sales frame's logo opens /home. Signed out it keeps /front-office/leads, the page that shows the sign-in card. Both Sales menus (the side column, and the row of links below 768 px) get "Elsewhere: Home, Clients, Cases", so Leads and Pipeline reach the rest of the firm. "Sales" stays the first crumb.
* C2, `App.tsx`: the Studio's logo opens /home. It stays /content only for a case person, who is shown the "not your page" notice. "Content" stays the area name.
* Clients and Cases: a signed-in firm already uses the firm frame (PlatformFrame, logo → /home). Their DEMO-READY misses are the "Work" heading only, so `runtime/clients.tsx` and `runtime/cases.tsx` are not changed.
* Adds `studio/tests/check_demo_ready_nav.ts`, unchanged from 436b0797f8, as the tech lead ruled (Lead 8, https://github.com/expat-ready/xpatready/pull/7520#issuecomment-7793645655).
* M, `modules/platform/frame.tsx` (the tech lead on this PR, 09:2x and 10:3x IST; the founder: "Work should be header and then it should be highlighted"): the Work group's own Home entry (/home) is drawn as the group's heading. The word "Work" is the link to /home, highlighted on /home, in the side column and in the 390 px rows. It keeps `data-account-section="/home"` and is not listed again, so /home appears once in the menu. `account-sections.ts` is not changed: removing its Home row fails ADOPT-05 N0 and 5 suites, and drawing the entry as the heading gives the same menu.
* Tests (allowed by the tech lead, 10:3x IST): 7 locators that clicked a link named exactly "Home" now click `a[data-account-section="/home"]:visible`, the same link. Files: `journeys/j_39.ts`, `j_102.ts`, `j_104.ts`, `check_qa860_find_slash_tabs.ts`, `qa/check_qa860_find_slash_after_nav.ts`, `qa/check_qa876_find_late_frame_focus.ts`, `qa/check_qa1302_retest_1216.cjs`.
* Named knock-on: `check_adopt03_error_boundary_browser.ts:69`. The Studio error page's "Go to your home" follows the frame's home, which is now /home (C2), so the expected value changes from /content to /home. It was the only failure (87/88) on the earlier head.

## Plan
1. Sales frame: the logo opens /home when signed in, and the menus get the Elsewhere links. 2. Studio: the logo opens /home. 3. The "Work" heading is the Home link (the tech lead's answer). 4. Run DEMO-READY's check on main and on the head, then ADOPT-05, axe at 390 and 1440 px, and the frame suites.

## Done when
* `tsx studio/tests/check_demo_ready_nav.ts <port>` exits 1 with its 9 misses on main 43eeac77e8 (run: exit 1, "9 miss(es)") and exits 0 on the head. Head: exit 0, "0 miss(es)".
* Logo → /home from Leads, Pipeline, Studio, Clients and Cases (the same check).
* axe-core: 0 serious or critical on /front-office/leads, /front-office/pipeline, /content, /clients, /cases, /home and /platform/settings at 390 and 1440 px (run: exit 0, 14/14 PASS).
* `check_adopt05_nav_shell_browser.ts` still passes (head: 43/43, exit 0). The other frame suites on the same head: CORP-NAV 44/44, FO-9s 38/38, BK-3 frame 431/431, all exit 0.
* Changed suites on this head, each on its own isolated copy: ADOPT-03 88/88, `check_qa860_find_slash_tabs.ts`, J-39 20/20, J-102 20/20, J-104 20/20, qa QA-860, QA-876 and QA-1302 retest all exit 0. The suites that click the Home entry: PF-18h 25/25, PF-18ns 29/29, PF-5sp3 13/13, PF-20s 52/52. DEMO-READY 0 misses, ADOPT-05 43/43, axe 14/14 PASS.
* Stop after 3 tries a step; a refused step is quoted to the Lead word for word (P-892).

Mutation: revert the sales-frame `home` back to "/front-office/leads", and DEMO-READY's Leads and Pipeline logo rows FAIL (seen on main). Revert App.tsx, and its Studio row FAILs.
Size: 3 app files (about 25 lines), 8 one-line test changes, plus the check file the tech lead moved here.
Docs read: none (no new library API).

Duplicate check: searched BACKLOG*.md, open PRs and main for NAV-HOME-FIX at 08:21 IST (brief) and again here; none. Bulk K #7494 does not touch these files.

## Questions for the tech lead
Both answered on this PR (09:2x and 10:3x IST). ADOPT-05's one-line change, option (a), was not needed: with the heading drawn from the Home entry, BR-1 sees /home once (43/43, `dupes:[]`). No DEMO-READY row is dropped.

## Hand-over
In flight: this PR on branch claude/nifty-hamilton-d2jhlk. Next step: a fresh review of this head, then the Approve line, ready, label.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo76WgHTUMdYm4gh6N
