Title: NAV-HOME-FIX (R1.80): the ExpatReady logo opens Home from Sales and Studio; Sales reaches Home, Clients and Cases

Item R1.80 (staff navigation). Founder report via desk 3, 17 Dec 07:4x IST: "Work" and the ExpatReady logo do not go to the ExpatReady home. DEMO-READY found 2 Critical + 1 Major (https://github.com/expat-ready/xpatready/pull/7520#issuecomment-7793060294). P-1045: staging must look like the real product.

## Explainer
A signed-in staff person who clicks the ExpatReady logo now lands on Home (/home, the firm's day) from every area. Before this PR, Leads and Pipeline (the Sales area) opened Leads, and the Studio (/content) opened /content.
* C1, `modules/front-office/sales/sales-frame.tsx`: signed in (a session being checked counts, a refused one does not), the Sales frame's logo opens /home. Signed out it keeps /front-office/leads, the page that shows the sign-in card. Both Sales menus get "Elsewhere: Home, Clients, Cases", so Leads and Pipeline reach the rest of the firm: in the side column, and below 768 px in its own row named "Elsewhere" (break m3). "Sales" stays the first crumb.
* C2, `App.tsx`: the Studio's logo follows the firm sign-in, not the simulated Studio person (break M1, M2). Signed in to the firm (a staff token that the picker did not make, as `useFirmFrame`) → /home. No firm sign-in → /content, the Studio's own first page, never a sign-in card with no way back. "Content" stays the area name.
* Clients and Cases: a signed-in firm already uses the firm frame (PlatformFrame, logo → /home). Their DEMO-READY misses are the "Work" heading only, so `runtime/clients.tsx` and `runtime/cases.tsx` are not changed.
* Adds `studio/tests/check_demo_ready_nav.ts`, unchanged from 436b0797f8, as the tech lead ruled (Lead 8, https://github.com/expat-ready/xpatready/pull/7520#issuecomment-7793645655).
* M, `modules/platform/frame.tsx` (the tech lead on this PR, 09:2x and 10:3x IST; the founder: "Work should be header and then it should be highlighted"): the Work group's own Home entry (/home) is drawn as the group's heading. The word "Work" is the link to /home, highlighted on /home, in the side column and in the 390 px rows. It keeps `data-account-section="/home"` and is not listed again, so /home appears once in the menu. `account-sections.ts` is not changed: removing its Home row fails ADOPT-05 N0 and 5 suites, and drawing the entry as the heading gives the same menu.
* Tests (allowed by the tech lead, 10:3x IST): 7 locators that clicked a link named exactly "Home" now click `a[data-account-section="/home"]:visible`, the same link. Files: `journeys/j_39.ts`, `j_102.ts`, `j_104.ts`, `check_qa860_find_slash_tabs.ts`, `qa/check_qa860_find_slash_after_nav.ts`, `qa/check_qa876_find_late_frame_focus.ts`, `qa/check_qa1302_retest_1216.cjs`.
* Review I1 (allowed by the tech lead, 10:27 IST): `web/src/components/frame.tsx:138`. The logo's accessible name is "ExpatReady home" when it opens /home, else "<area> home" as before (WCAG 2.4.4). The 3 locators the tech lead allowed (`check_ir1_recording_browser.ts:77,225`, `check_demo_menu_browser.ts:47`) are not changed: those suites open the Studio with no firm sign-in, so its logo still goes to /content and is still named "Content home". IR-1 34/34 and DEMO-MENU 9/9 pass unchanged.
* Review round 2 Important: `tests/check_pf30s_find_box_browser.ts:89` waited for the Sales logo's old name ("Sales home"). It now waits for the Sales frame's own header, `header[data-app-name$=" · Sales"]` (the same kind of locator change as I1). PF-30s now runs through at 95/98. The 3 rows that fail (F12, the find box placeholder cut off at 768, 850 and 1024 px) fail the same way on main's web code (95/98), so they were already failing; they are not this PR's.
* CI pr-suites part 5 on 70e4b5aaac (run 49996660515): `check_pf6a_frame_browser.ts` DW6 read the menu's entries by their words and wanted "Home". The Home entry now reads "Work", so DW6 compares the entries by their address (`data-account-section`), with the same set and order. It is the same kind of locator change as the 7 Home links. Locally 52/52 after the change. It was the only failing part of the full run.
* Merge queue on 4d19f20f88 (run 50010121207, shard 18): `check_film_firm_pages_browser.cjs` QA-1315, "no side-menu group holds an entry of its own name", counted the Work heading link as an entry named "Work". The heading is the group's name, not an entry, so the check now skips `a[data-nav-group-home]`. QA-1315's rule (never "Settings › Settings") is unchanged. Locally 24 passed, 0 failed. It was the only failing suite of that run.
* New check for this row (review I2, break M1, M2, m3): `studio/tests/check_nav_home_fix_browser.ts`.
  * Sales: the Elsewhere links at 1440 and 390 px, a click on Cases, and no Elsewhere when signed out.
  * Studio: the logo with and without a firm sign-in, for 3 and 2 simulated people.
  * The "Work" heading is the menu's one /home link, current on /home only.
  * The logo's name says where it goes (I1): 10 rows.
  * `check_adopt03_error_boundary_browser.ts` is no longer changed: it opens the Studio with no firm sign-in, so its way home stays /content (88/88).

## Plan
1. Sales frame: the logo opens /home when signed in, and the menus get the Elsewhere links. 2. Studio: the logo opens /home. 3. The "Work" heading is the Home link (the tech lead's answer). 4. Run DEMO-READY's check on main and on the head, then ADOPT-05, axe at 390 and 1440 px, and the frame suites.

## Done when
* `tsx studio/tests/check_demo_ready_nav.ts <port>` exits 1 with its 9 misses on main 43eeac77e8 (run: exit 1, "9 miss(es)") and exits 0 on the head. Head: exit 0, "0 miss(es)".
* Logo → /home from Leads, Pipeline, Studio, Clients and Cases (the same check).
* axe-core: 0 serious or critical on /front-office/leads, /front-office/pipeline, /content, /clients, /cases, /home and /platform/settings at 390 and 1440 px (run: exit 0, 14/14 PASS).
* `check_adopt05_nav_shell_browser.ts` still passes (head: 43/43, exit 0). The other frame suites on the same head: CORP-NAV 44/44, FO-9s 38/38, BK-3 frame 431/431, all exit 0.
* Round 1 fixes: the new check exits 0 (0 misses, 10 name rows included). DEMO-READY 0 misses, ADOPT-05 43/43, ADOPT-03 88/88, axe 14/14.
* Changed suites on the earlier head e079a7adc4, each on its own isolated copy: ADOPT-03 88/88, `check_qa860_find_slash_tabs.ts`, J-39 20/20, J-102 20/20, J-104 20/20, qa QA-860, QA-876 and QA-1302 retest all exit 0. The suites that click the Home entry: PF-18h 25/25, PF-18ns 29/29, PF-5sp3 13/13, PF-20s 52/52. DEMO-READY 0 misses, ADOPT-05 43/43, axe 14/14 PASS.
* Stop after 3 tries a step; a refused step is quoted to the Lead word for word (P-892).

Mutation: the new check, with the side-menu Elsewhere links removed, exits 1 ("Elsewhere shows Home, Clients and Cases in the side menu — []"). Revert the sales-frame `home` back to "/front-office/leads", and DEMO-READY's Leads and Pipeline logo rows FAIL (seen on main). Revert App.tsx, and its Studio row FAILs.
Size: 4 app files (about 30 lines), 7 one-line test changes, 1 new check for this row, plus the check file the tech lead moved here.
Docs read: none (no new library API).

Duplicate check: searched BACKLOG*.md, open PRs and main for NAV-HOME-FIX at 08:21 IST (brief) and again here; none. Bulk K #7494 does not touch these files.

## Questions for the tech lead
Both answered on this PR (09:2x and 10:3x IST). ADOPT-05's one-line change, option (a), was not needed: with the heading drawn from the Home entry, BR-1 sees /home once (43/43, `dupes:[]`). No DEMO-READY row is dropped.

## Hand-over
In flight: this PR on branch claude/nifty-hamilton-d2jhlk. Next step: the tech lead's "Lead allows round 3:" line, then review round 3 (the diff since 7e90bf2f94), the Approve line, ready, label.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo76WgHTUMdYm4gh6N
