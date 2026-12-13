# ADOPT-05 — Navigation shell: fresh challenge (skill screen-concept, part B)

Challenger: a fresh agent that did not draft `concept.md`. Read: the concept, the ADOPT-05 row and the common ADOPT conditions (`BACKLOG.md` ~1496, 1503), `EXPERIENCE.md` §1/§3 and UXL-09/BIC-20, and the code and checks named below. Paths are relative to `prototype/studio/`.

## Verdict
**Build after these changes.** The groups are sensible and every entry is placed once: I counted 27 + 8 = 35 entries, each in one group. Option A is the right answer to Q1. But the concept misses two existing checks it would break, one rule cannot be tested with real roles, the scaffold test never touches the scaffold, and the crumb trail would contradict the new groups.

## Objections
**Blocker** — none.

**M1 — The Firm settings order breaks a check the concept does not list (Needed for the proof).** §4 orders Firm settings as "… Templates, Automatic messages, Connections, Web form, Import …". `tests/check_pf10s_import_browser.ts:143` checks that the menu's DOM order contains `/platform/templates /platform/import` side by side, and `account-sections.ts:28` says why Automatic messages sits after Import. The concept's order would fail that check silently. The reordering also goes beyond the row (gold-plating). *Fix:* inside each group, keep the order of today's lists (ACCOUNT_SECTIONS first, then WORK_MENU). Then the group field alone fixes the order, and nav-config needs no order table.

**M2 — BR-3's test cannot be run with any real role (Needed for the proof).** §6 says "a role with no Firm-settings key sees no Firm settings heading". But Advanced and Trust have `key: null` (`account-sections.ts:24,32`), so every role sees the Firm settings group. *Fix:* prove BR-3 against a planted list, in Node, on the nav-config function: a group whose entries all need an unheld key returns no group. Also state that every starter role sees all four staff groups.

**M3 — BR-5 is tested on pages that do not use the scaffold, so `PageScaffold` ships with no page using it (Needed for the proof; P-33).** Team, Firm profile and Offices already pass today: one h1 each, equal to the last crumb (`staff/team-page.tsx:43,75`, `settings/firm-profile-page.tsx:76,172`, `settings/offices-page.tsx:65,103`). The concept also sweeps no page (§2), so the test proves nothing about the scaffold. *Fix:* move those three pages onto `PageScaffold` in this PR (the row says new pages use it; three pages is not a sweep). The scaffold must also take the heading ref and `tabIndex={-1}` that Offices and Firm profile already use for focus.

**M4 — The crumb trail contradicts the new groups (Needed for the proof).** `PlatformFrame`'s `Place` starts every staff trail with "My account" (`modules/platform/frame.tsx:106`). After the regroup, Team sits under the Firm settings heading but its trail reads "My account › Team". The concept's job is "every page names where it is", and BR-5 checks only the trail's last item. *Fix:* the Lead decides (Q1 below) and the decision is written in concept §2. Do not leave the mismatch unstated.

**M5 — Option A puts a mechanical sweep of 26 test files in the same PR as the behaviour change.** I confirmed the 26 files with `grep -rl`. A PR that changes the menu and its tests together cannot show that the sweep only changed selectors. It also breaks "one small item = one PR". *Fix:* use two PRs in order. PR 1 adds `data-staff-menu` to today's side column and changes the selector prefix; nothing on screen changes, and every check passes before and after. PR 2 does the regroup, the four rewritten assertions and the new check.

**M6 — The rewritten assertions would read the nav config, so they cannot catch a wrong placement.** §7 A says they would check that "the entry is in its configured group". A check that reads the same file as the menu passes whatever the file says. *Fix:* `check_adopt05_nav_shell_browser.ts` holds the §4 table (path → group) as literal values. The four rewritten checks may then read the config.

**Minor**
* m1 — Some claims are inexact. `check_demo_link.ts:41` reads `path: "…"` in `account-sections.ts` and keeps passing; only its `frame.tsx` source regexes (line 46) break. The concept also omits order-based checks that must keep passing: `check_pf4br_web_refresh.ts:193` clicks `[data-account-section]` `.nth(1)` (Tasks), so Home and Tasks must stay first in Work. List them in the PR.
* m2 — Narrow menu height: three rows today become five (four plus Demo), against the PF-19ms comment "stays three lines" (`frame.tsx:91-93`). Add one assertion to the new check: at 375 px the page's h1 is inside the first screen, and focusing it does not hide the menu under the sticky header.
* m3 — Group headings must stay the existing `<p>`, not `<h2>`. The side column comes before the page's h1 in the DOM, and an `<h2>` there would put the headings out of order (BIC-20).
* m4 — BR-4 and BR-6 have no named test. Name the existing checks that cover them: `check_demo_menu_browser.ts` and `check_ir1_recording_browser.ts` find the "Work" and "Demo" navs by name, and they must stay unchanged; `check_pf31_multitab_browser.ts` covers the workspace tabs.
* m5 — The BR-1 fail case ("a planted duplicate is caught") belongs in a Node unit on nav-config, not the browser check. Make `group` a required field, so an entry without a group fails type-check.

## What is sound
* Every one of the 35 entries is placed exactly once.
* The placements are sensible for firm staff: own settings (Licence, Notifications, Help & support) are under My account, and firm settings (Licences, Team, Web form) are under Firm settings. Licence and Licences now sit in different groups, which ends today's confusion between them.
* Landmark names "Work" and "Demo" are kept, so the IR-1 and DEMO-MENU checks still pass. `visibleSections`, the entry keys, the Tasks count and `tokens.css` are untouched.
* No new package, no API, no tokens.
* Q1 is framed fairly. B leaves firm settings inside a "My account" landmark, and C fails the row's Done when. A is right, with M5 and M6.

## Back-end plan
None. This is UI only: no record, no endpoint, no migration.

## Questions for the founder
Through the tech lead, who approves this row under P-223 (4).
1. **Q1, crumb root (M4).** Recommended: leave the trail's root as "My account" in this row, because Back on every staff page depends on it (`where.ts` back rule), and record the gap for PL-22c. The alternative is a root taken from the entry's group, which changes Back on every staff page.

## Lead response

## Agreement

## Build discoveries
