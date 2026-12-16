Title: screens: ADOPT-13 (R1.92) — one settings hub at /platform/settings: six groups, the hub's menu beside each section, one Settings entry

Changed shared file: `prototype/studio/web/src/modules/platform/frame.tsx` (the staff frame; the tech lead's Q2). No migration, no API, no schema, no new package. US$0, live AI off.

## What and why
Row ADOPT-13 (CR-878, R1.92 firm profile and settings, PF-5s S5). The concept is `product/screens/adopt-13-settings-hub/concept.md`. Its fresh challenge (`challenge.md`) merged in #6756. The tech lead approved it in §9 (Lead 7, 13 Dec): Q1 (A), Q2, Q3 = §8 M4, Q4. This PR carries §9 as a cherry-pick of c44c82ef0b from `lead/2026-12-13`.
* **New page `/platform/settings`.** h1 "Settings", on ADOPT-05's `PageScaffold`. It lists the person's sections in the row's six groups: Firm, People, Messages, Data, Billing and Help, 18 sections in all. Each section shows only to a person holding its key (`visibleSections`, unchanged).
* **Each section keeps its own address.** From 1280 px, `PlatformFrame` draws the hub's menu (`nav aria-label="Settings"`) beside the section's own page. The section's item is marked `aria-current="page"`, and a page under a section (Timings, New import, All notifications, the Activity log) marks its section `"true"`. Below 1280 px the page is as today, and the crumb "Settings" leads back to the hub. The 18 section pages are not edited.
* **The side menu shows one "Settings" entry** in place of the 16 firm entries. The group heading and the crumb share that name: "Settings › Team". The side entry is marked on every hub page. Web form stays in that group. Notifications and Help & support stay in My account too (Q4).
* **Workspace tabs (challenge M3).** A hub item moves the current tab. The side menu's "Settings" entry opens or focuses a tab, as every side entry does.

## Plan (as built)
1. `settings/hub-sections.ts`: the six groups as paths into `ACCOUNT_SECTIONS`, never copied. Pure functions `hubGroups`, `hubSectionOf` and `underSettings` that a Node check reads.
2. `settings/hub-page.tsx` (the page), `settings/settings-menu.tsx` (the column), one route in `routes.tsx`.
3. `account-sections.ts`: the "Settings" entry, placed before Connections, so Security & your data still sits right before Trust (challenge m4). `nav-config.ts`: the firm group is named "Settings" with home `/platform/settings`; hub entries leave the side menu; the crumb rule.
4. `frame.tsx`: the side entry marked on hub pages; the hub's menu beside a section's page.
5. The new check, then the existing checks re-pointed (Q1 (A), below).

## Done when (the row, word for word): PASS 4, FAIL 0
"a browser check (new, `tests/check_adopt13_settings_hub_browser.ts`): the Owner sees every group; a Case officer sees only the sections their keys allow (same set as `visibleSections` today); each section's old address opens that section with the hub's menu and its item marked current; the browser Back button returns to the previous section; plus the common ADOPT conditions; stop after 3 tries"
* PASS, DW1: the Owner sees every group, in the row's order with all 18 sections, at 375, 1024 and 1440. Fail case: a planted group whose sections all need an unheld key is not drawn (Node).
* PASS, DW2: the Case officer sees exactly a fixed list of 7 sections, which `visibleSections` also gives. Fail case: Team by its address shows the page's own refusal, beside a hub menu with no Team item.
* PASS, DW3: all 18 old addresses open with the hub's menu and their item alone marked `page`; 4 sub-addresses mark their section `true`; the side "Settings" entry is marked; the trail reads "Settings › Team". Fail cases: `/home` and `/account/licence` show no hub menu; at 1024 and 375 the menu is not shown and the page keeps today's width.
* PASS, DW4: hub → Team → Offices, then Back → Team (still marked), then Back → the hub; no second workspace tab.
* PASS, common ADOPT conditions: keyboard only (Tab walks the hub's menu in the row's order; Enter opens Offices); axe-core 0 serious or critical on the hub and on Team at 375, 1024 and 1440; no page error; US$0.
* `check_adopt13_settings_hub_browser.ts`: 45/45 on a fresh copy (`run-suites.sh --only`), exit 0. `check_adopt05_nav_shell_browser.ts`, re-pointed: 43/43, exit 0.
* Stop after 3 tries.

## Q1 (A): the existing checks, re-pointed
Grep (from `prototype/studio`):
```
H='/platform/(connections|team|licences|security|terms|firm-profile|offices|advanced|branding|templates|import|automatic-messages|custom-fields|your-data|trust)\b|/settings/billing'; N='Connections|Team|Licences|Security|Terms|Firm profile|Offices|Advanced|Branding|Templates|Import|Automatic messages|Custom fields|Plan and billing|Security & your data|Trust'
grep -rnE "(data-account-section|data-staff-menu|data-nav-group)[^;]*($H)|Firm settings|getByRole\(\"link\", \{ name: \"($N)\"" tests | grep -v "check_adopt05\|check_adopt13"
```
Output, as files with their hit counts: check_aud4s_activity_log_browser (3), check_bk384_names_browser (4), check_ir8_trust_browser (1), check_pf10s_import_browser (2), check_pf11s_export_browser (2), check_pf120_templates_browser (1), check_pf13_branding_browser (1), check_pf18s_offices_browser (3), check_pf19s_templates_browser (1), check_pf20s_automatic_messages_browser (2), check_pf31_multitab_browser (2), check_pf5s_firm_profile_browser (1), check_pf5t_terms_browser (5), check_pf6_staff_browser (3), journeys/j_100 (1), j_119 (2), j_120 (1), j_20 (2), j_21 (1), j_35 (2), j_45 (1), j_46 (1), j_52 (1), j_6 (1), j_87 (1), j_88 (1), j_97 (1), qa/check_qa_r152_walk (1), qa/check_qa_r1_121_walk (1).

Edited: every file above except four. Plus `check_adopt05_nav_shell_browser.ts` (its table, crumb and keyboard steps), `check_pf6a_frame_browser.ts` (DW6 reads `ACCOUNT_SECTIONS`), and `journeys/j_92.ts` (finds Firm profile in the menu). Not edited, with reasons:
* `j_119`, `j_120` and `check_pf120_templates_browser`: these are the system console's own "Console" menu, not the staff menu.
* `j_6`: it only names `/platform/team` in a message, and its count of that entry is still 0 (challenge M1).

One helper, `tests/lib/settings-hub.ts`: `openHub`, `openFromHub`, `goSection`, `hubHas` and `sectionMenuHas`. A person-walk now goes Settings → the section, and a key check reads the hub's list. `check_pf10s_import_browser.ts` BR-5 now asserts Import under Data and Templates under Messages. `check_pf31_multitab_browser.ts` Ctrl-clicks Reports, a side entry that stays (challenge M3).

## Checks
Each on a fresh copy (`run-suites.sh --only`), AI off, US$0:
* Checks: adopt13 45/45, adopt05 43/43, pf31 76/76, pf6 93/93, pf10s 21/21, aud4s 63/63, pf20s 52/52, bk384 34/34, ir8 40/40, pf11s 32/32, pf13 40/40, pf18s 28/28, pf19s 30/30, pf5s 25/25, pf5t 35/35, pf6a 52/52.
* Journeys: j_20 66/66, j_21 17/17, j_35 21/21, j_45 17/17, j_46 22/22, j_52 15/15, j_87 13/13, j_88 26/26, j_92 24/24, j_97 12/12, j_100 27/27.
* qa walks: r1_121 44/44; r152 16/17, the re-pointed step passes; P8 ("no WhatsApp page") fails on main too: the not-found page prints the address (`web/src/components/not-found-page.tsx:20`), so the page text holds "whatsapp". Not this diff.
* Typecheck: no new errors (web 0; api's 15 known). `graph.mjs --check` exit 0. `count-any` 413, same as main. `pr-body-check.py` PASS.
* Review: screen-reviewer round 1 Changes (I1–I4, N5–N7), round 2 Approve 972cdb6a; screen-breaker B1–B5 Minor, all fixed but B5 (kept, below); journey score 9/10. Records: `product/screens/adopt-13-settings-hub/`.

## Size
**M** (the tech lead, Q1): 39 files, about 525 lines added and 75 removed, most of them the re-pointed checks.

## On the demo
At :4400 after the merge: sign in as the Sample firm's Owner. The left menu shows "Settings" under the Settings group. Open it: the six groups. Open Team: at 1280 px and wider, the hub's menu is beside it with Team marked. Try Back. Sign in as the Case officer: 7 sections.

Duplicate check: searched BACKLOG.md and `history/BACKLOG-done-*.md` ("settings hub", ADOPT-13, `/platform/settings`), `qa/BUGS.md`, open PRs (GitHub search "ADOPT-13", "settings hub": the concept PR #6756 merged, no other), branches (none but this one), main's code at 1624c66b (no `/platform/settings` route); none.
Docs read: none (no new library API: react-router-dom `Link`, `NavLink` and `useLocation` as the frame already uses them).
Card unchanged: web-shell card's frozen lines untouched; the row's items are in `web/src/MODULE.rows/ADOPT-13.md`.

## Questions
None open. Q1–Q4 are answered in concept §9. For the tech lead's notice, not blocking:
* B5 / review N6: the hub page lists the groups at every width, while §8 m2 drew them only below 1280 px (otherwise the side menu would repeat them). Kept because the page would be empty beside the menu; reason in `challenge.md`, "Build discoveries".
* qa R1.52 P8 checks for the word "whatsapp" in page text, and the not-found page echoes the address: a false hit for the qa lane.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox24La8gLR5T5WkozE
