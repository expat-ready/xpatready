# Review: UI-3a, the user menu and the side menu's groups that fold (UI-SHELL-POLISH concept §2.1, §2.2)

Head `420f55b5e7837a2f21a6fb8494b450e7cee5b13c`, branch `claude/ui-shell-f-ui3a-user-menu`, PR #7789. Round 1, fresh reviewer (I built nothing here). Scope: the 14 UI-3a commits not on origin/main or UI-4b (`d12d7aa773`); UI-4b's own changes and the origin/main merges are not reviewed again. Risky PR (REVIEW.md §5): it moves Sign out (sign-in), so the Important below must be fixed, or resolved with a reason, before Approve.
Isolated copy `ui3arev` on :4693 (`AI_LIVE=off PLATFORM_IDENTITY=local`, plus PF-4br's secret-box key for that check), Sample firm, US$0, stopped afterwards; never :4400. My shots and probes: `/tmp/claude-0/s/055750421295/scratchpad/u3rev/`.

## Summary
**1 Important, 3 Nit, 1 Pre-existing.** The user menu and the groups that fold match §2.1 and §2.2 and the mockups. The keyboard works, who sees which entry is right, axe finds 0, and the break report's M1 is fixed at its root cause (the hidden tab's drawer now closes, `menu-drawer.tsx:36-37`, the same way `MenuRoot` closes a menu). The brief's forbidden files are untouched (`components/frame.tsx`, `leads-page.tsx`, `home-page.tsx`, `add-lead-panel.tsx`, `lead-page.tsx`, `workspace.tsx` is only imported from, `nav-config.ts`). One test change no longer proves the sign-out safety fix it claims to keep.

## Findings
**1. Important: test proves nothing (weakened check). PF-4br W10 no longer runs A's Sign out on a dormant tab, so the fresh-break M1 fix has no test.** `tests/check_pf4br_web_refresh.ts:372` (`pressed = … .then(() => true, () => false)`).
* Fresh-break M1 (`screens/PF-4br-2/fresh-break-report.md:17`): a Sign out pressed on a dormant tab sent `POST /session/end` with *another person's* cookie and signed C out. The fix is the `cookieIsOf` gate in `signOutStaff` (`session.ts:245-253`), and it only runs when Sign out is pressed.
* What I saw: the PR's W10 ran `pressed: false` in 2 of 2 runs on fresh copies (log: `{"pressed":false,"ends":0,"cookie":true,…}`). Opening the menu counts as use, so A's tab ends itself through the refresh and `signOutStaff` never runs. If the gate were deleted, W10 would still pass. The 40/40 proves the outcome, not the code M1 fixed.
* The builder's reasoning ("A's tab ends itself before Sign out can be pressed") holds for the order W10 uses. It does not hold for every order a person can follow, so the M1 path can still be reached. My probe (a scratch copy of the check, `u3rev/pf4br_probe.mts`):
  1. A opens the user menu.
  2. A's timer refresh runs, as A.
  3. C signs in in another tab.
  4. An hour passes with no use.
  5. A clicks Sign out in the menu, which is still open.

  Result: `{"pressed":true,"ends":0,"cookie":true}`, 40/40. Today's code holds, and that run is the one that tests the gate.
* Fix (symptom-level test fix; the product code is right): in W10's `twoPeople(true)`, open A's user menu and fast-forward past A's timer refresh *before* C signs in. Then, after the 61 minutes, click the menu's Sign out and add `pressed === true` to the W10 fail assertion. Optional: confirm that the gate's mutation (`mineCookie = true`) fails it. I could not run that, because it needs an edit to `session.ts` and a web rebuild.

**2. Nit: comment moved to the wrong line.** `frame.tsx:34,37`: the IR-3 comment "names, never the key or an email prefix" left the `header-identity` import and now trails the `nav-group-toggle` import. Fix: move it back to line 34.

**3. Nit: state drift (break report m1).** `frame.tsx:192` / `nav-group-toggle.tsx:132`: the side column and the drawer each hold their own `useNavOpen` state. A group closed in the drawer at 390 px still shows open in the side column after you widen the window, until a reload. Concept §2.1 says the choice is "kept in this browser". This is rare (only when the window is resized) and fixes itself on reload, so it is a Nit. Fix: after `setItem`, send a same-window event (or keep one shared store), the way the `storage` listener already does for other windows.

**4. Nit: test proves nothing.** `check_ui3a_user_menu_browser.ts:147`: "an entry only the Owner's keys show is not in the Case Officer's menu" compares two equal lists. The Sample Owner and Case Officer both get the same 8 entries, so the set it checks is `[]` and the check is always true. The rules check U1's fail case (`check_ui3a_user_menu_rules.ts:28`) does cover the key filter. Fix: drop the line, or use a person with fewer keys (Sales / Intake, as the breaker did).

**5. Pre-existing: focus lost (WCAG 2.4.3, break report m2).** After Enter on a menu entry that opens a new workspace tab, focus lands on `<body>`. This is not new: Enter on the side menu's Tasks link does the same (`u3rev/walk.mjs`: `side link Enter -> /tasks focus: BODY`). It belongs to the workspace's rule (`components/workspace.tsx`, UI-10's file). Log it for that row.

## Test changes (each check's intent)
* Kept: PF-6a DW6 (both menus read, each in its group's order), DW8 (Tab, Enter, End reach Sign out; waits on focus, no fixed sleeps); QA-1331 (who is signed in, and Sign out within reach at every width, now on the menu button: 44 px target, whole name in its words and tip, no sideways scroll); CORP-NAV (asserts the toggle comes first, then Employers); UI-2 (reads only the groups that are shown); PF-30s F10; PF-18s DW1; PF-31 T7 (Ctrl+click from the user menu); FO-3v; QA-1302; QA-1342; STRAY-SIGNIN-GATE; ADOPT-03/05; UI-1b (the C3 bound got tighter). `signOutCount` counts the menu button as one Sign out, so checks for "none" and "one" keep their meaning.
* PF-4br W9 (Sales, run-out token): checks the end state (cookie, mark, card), so it still holds. W10: see finding 1.

## Done-when check
* `check_ui3a_user_menu_rules.ts`: 19/19, run by me.
* `check_ui3a_user_menu_browser.ts`: 27/27 on my fresh copy (M1 to M5 plus B-M1).
* `check_pf4br_web_refresh.ts`: 40/40, but see finding 1.
* Not rerun by me: the 43-suite pack, the walks and CI. They are in the PR body.
* Mutations are recorded for G1 and U1.

## D1-D20 (simulated only for D17, D20)
| D | Score | Evidence | D | Score | Evidence |
|---|---|---|---|---|---|
| D1 Requirement fit | Met | §2.1 groups fold, defaults, current group open; §2.2 groups, Sign out apart | D11 Feedback | Met | "Signing out…" disabled; chevron state; `aria-expanded` |
| D2 Data integrity | Met | localStorage read safely (`readOpen`), nothing on the server | D12 Visual | Met | `rev-menu-1440.png` against `home-1440.png`: avatar, name, role, chevron; 14/600 heads |
| D3 Reuse | Met | entries from `ACCOUNT_SECTIONS` and `visibleSections` (one source) | D13 A11y/responsive | Partly | axe 0 at 1440/390; 200 % fits; focus to body (5, pre-existing) |
| D4 Rule integrity | Met | key rules kept; current group cannot close | D14 Team look | Met | Radix menu as in More actions; tokens (`rounded-lg`) |
| D5 Stability | Met | B-M1 fixed; drawer and menu together; failed Sign out held (breaker) | D15 Speed | Met | menu instant; Sign out to the front door 565 ms |
| D6 Governance | N/A | no data | D16 Testability | Partly | finding 1, finding 4 |
| D7 AI trust | N/A | no AI | D17 First use | simulated only | |
| D8 Orientation | Met | current group blue with a dot; name and role in the header | D18 Provenance | N/A | |
| D9 Flow | Met | 2 clicks to Profile or Sign out, as concept §5 row 10 says | D19 Closure | Met | every entry opens its page (breaker, 4 roles) |
| D10 Language | Met | "Help and support" per copy row C-1; plain group names | D20 Wow | simulated only | |

## BIC (EXPERIENCE §6; a staff shell element, so most are N/A)
BIC-11 Met (no filled button added). BIC-14 Met (the toggles' titles; the chevron-only toggle is named "Work entries"). BIC-18 N/A. BIC-19 Met (one type size per menu row). BIC-20 Partly (keyboard complete, 1024 and 200 % with no sideways scroll; focus after an entry, 5). BIC-01 to 10, 12, 13, 15 to 17: N/A.

## Journey test (reviewer role; the one score for this check)
Journeys (Owner, 1440/1024/390/200 %; Case Officer at 1440):
1. Open Profile from Home.
2. Sign out.
3. Keyboard only: Tab to the menu, Enter, arrows, Escape.
4. Fold Clients and cases, reload, open it again.
5. Phone: drawer open, then a user-menu entry.
6. Case Officer's entries.

All six completed. No page or console errors, no sideways scroll (`rev-*-{1440,1024,390,zoom200}.png`).
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | all 6 |
| Next step obvious | 1 | name, role and chevron read as a menu |
| Plain words | 1 | group names; C-1 wording |
| Feedback and state | 1 | `aria-expanded`, "Signing out…" |
| Correct data | 1 | entries = `userMenuGroups(keys)`; choice kept after reload |
| Error recovery | 1 | failed or slow Sign out held (breaker); B-M1 fixed |
| Accessibility and sizes | ½ | axe 0; focus lands on body after an entry (5) |
| Speed | 1 | 565 ms Sign out |
| Visual quality | 1 | matches the mockups' header and menu |
| Trust and sources | 1 | no AI; Sample band kept with recording off |
**9½/10, pass.** Not tested: a real screen reader, an intended user's unaided walk (D17/D20 stay with the founder), and the graph (`graph.mjs` writes `GRAPH.md`; I write only this file).

## Questions (left out, for the Lead's rows)
* Break report m1 (Nit 3), m2 (Pre-existing 5) and m4 (a long name or role is cut at 1440; at 390 the open menu does not repeat who is signed in) are left for a later shell row. UI-3b (Leads in the one shell) is another lane's.

Verdict: Changes 420f55b5e7837a2f21a6fb8494b450e7cee5b13c

## Builder's answers (round 1 → next head)
1. Important (PF-4br W10 proves nothing): fixed. `twoPeople(true)` opens A's user menu while A is the browser's only person and runs A's timer refresh (200, as A) before C signs in; W10 then presses Sign out in the menu still open and requires `menuRefreshA === 200 && pressed`. Runs: 40/40 twice (`{"menuRefreshA":200,"pressed":true,"ends":0,"cookie":true}`). Mutation `const mineCookie = true` in `signOutStaff` (`session.ts`): W10 FAIL (`{"pressed":true,"ends":1,"cookie":false,"mark":null}`) and C is signed out; reverted.
2. Nit (IR-3 comment slid): fixed, the comment is back on the `header-identity` import.
3. Nit (one fold state for the drawer and the side column): left for a later shell row with break m1 (PR body).
4. Nit (Owner and Case Officer lists equal): no change here; the rules check U1 covers the key filter, as noted; a role with fewer account keys needs another Sample person (a later row).
5. Pre-existing (focus on `<body>` after an entry opens a new tab): `workspace.tsx`, UI-10's file; in the PR body.

## Round 2 (420f55b5e7 → e4369f628d)
Head `e4369f628d15d2531ee49d9ad0f377f1a09db61e`. I read only `git diff 420f55b5e7..e4369f628d` (4 files: `tests/check_pf4br_web_refresh.ts`, `web/src/modules/platform/frame.tsx`, this file, the PR body). Isolated copy `ui3arev2` on :4695 (`AI_LIVE=off PLATFORM_IDENTITY=local`, plus PF-4br's Sample secret-box key), US$0, stopped afterwards; never :4400.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.** Round 1's Important (finding 1) is fixed. Nit 2 is fixed. Nits 3 and 4 and Pre-existing 5 are answered (left for later rows, as the PR body says).

### Round 1's Important (finding 1): fixed
* **Is it a path a person can take? Yes.** `check_pf4br_web_refresh.ts:346-355`: A signs in and opens the user menu (that counts as use). A's timer refresh runs as A and answers 200. `session.ts:93` only refreshes when `usedAt > issuedAt`. Then C signs in in another tab. After that A does nothing for 61 minutes, so the new token runs out with no refresh, and the menu is still open. A then clicks Sign out (`:379`). This is the order I gave in round 1. Since UI-3a it is the only way to press Sign out on a dormant tab without waking it first: opening the menu later would itself refresh through C's cookie and end A's tab.
* **Does W10 now prove M1 (the fresh-break rule)? Yes.** The fail assertion now requires `menuRefreshA === 200 && pressed` (`:382`). So a run where Sign out was never pressed, or where A's refresh never ran as A, fails instead of passing quietly. The click is a raw locator click, not `signOutViaUserMenu`, and that is right: if the menu had closed, the click fails (`pressed: false`, so W10 fails), and the check never reopens the menu, which would be a use and would wake the tab. My run on a fresh copy: **40/40**, W10 `{"menuRefreshA":200,"pressed":true,"ends":0,"cookie":true,"mark":"17d58se1tzxc9e"}`. I did not repeat the mutation (`mineCookie = true` in `session.ts:247`), because it needs a web rebuild in the shared worktree. The builder records W10 failing under that mutation (`ends: 1, cookie: false`). That fits the code: without the gate, A's dormant sign-out uses C's cookie (`session.ts:248-250`).
* Root cause, not symptom: the test now walks the one order that reaches the code M1 fixed. The product code did not change, and needed no change.

### Findings (new, in this diff)
1. **Nit: repeated selector, against the UI-SHELL-TESTS rule "the shell's moving parts, read in one place".** `tests/check_pf4br_web_refresh.ts:379` writes `'[data-user-menu] [data-sign-out]'` as a literal. The shell helper already exports that selector as `SEL.userMenu` (`tests/lib/shell.cjs:23`). Fix: destructure `SEL` and use `` `${SEL.userMenu} [data-sign-out]` ``. Keep the raw click, for the reason above.

### Rest of the diff
* `frame.tsx:34,37`: the IR-3 comment is back on the `header-identity` import, and the `nav-group-toggle` line has only its own comment (Nit 2 fixed). Comments only; nothing else changed.
* PR body: the round-1 answers match this file and the diff. The `guard` note (a network timeout in CI, the local push guard clean) is not something I can re-check from the diff. CI on this head will show it.
* This file: round 1 is unchanged, and the builder's answers are accurate.

### Journey score
No screen change since round 1 (the diff is a test, two comments and records), so round 1's journey test stands: **9½/10, pass**.

Verdict: Approve e4369f628d15d2531ee49d9ad0f377f1a09db61e

### Builder's answer (round 2)
* Nit (literal selector at W10): fixed, `${shell.SEL.userMenu} [data-sign-out]` with the raw click kept; PF-4br 40/40 (`pressed: true, ends: 0`).

## Round 3: diff only, a push after Approve (1a6f67b33d → a882b9cacf)
Head reviewed: `a882b9cacf52ef6b42413f95e44d1aecd55294d0`. Scope (REVIEW.md §6, P-277, P-293): this lane's own commits since the last Approve, fa7addb6db, 32eed2a670, 2b57368389, 3b7561869f, ae57ad24d3, d07f28acee, 98a0175ec8 and a882b9cacf, plus this lane's own resolutions in the merges d6a2679bd7, 987fd9bff9, 7b93cf97a3 and bd13ad38dc, read with `git show --cc`. What came from main and #7786 (UI-4b, reviewed separately) is left out. Round count: a push after Approve counts as a round (P-293). Whether this one needs a `Lead allows round 3:` line is the tech lead's call, since the tech lead sent it. While I was reviewing, the worktree moved to 987f823b7f, a merge of UI-4b f77a4e04d2. It touches only `review-ui4b.md`, so the app code I ran is a882b9cacf's.

**Summary: 0 Important, 2 Nit, 0 Pre-existing.** This is not a risky PR under REVIEW §5: one web file, tests and records.

### The drawer change (`web/src/modules/platform/menu-drawer.tsx:34-59`): root cause, sound
* **A hidden tab never holds the scroll lock or inert (B-M1).** `open: drawn` (`:59`) goes false when the tab hides. `MenuDrawer` then returns null, and its effect's cleanup (`:92`) puts back `overflow` and `inert`. React runs every cleanup before any new effect in a commit, so a tab handing over to another tab whose drawer is open cannot leave `overflow` wrong. The resize effect is also gated on `drawn` (`:42`, `:58`), so a hidden tab has no listeners. My run, with Availability opened from the user menu while the drawer was open, gave `overflow:""`, `inert:0` and `drawers:0`. B-M1 PASS (`scrollY 600`).
* **Coming back to a tab hidden with its drawer open.** There are two paths, and I walked both at 390 on my copy:
  * Browser Back: the drawer is closed. Back is a pop, so the tab's `nav` goes up, `key` changes, and `:33` closes the drawer.
  * The header's "Open items (1)", then Home: the drawer **comes back** (`overflow hidden`, `inert 1`, `aria-expanded="true"`, focus on its first control, Search). The state hangs together: the button reads "Close menu", Escape closes the drawer and focus returns to "Open menu".
  * This is acceptable. It is PF-31's rule for dialogs and panels: `Dialog` and `Panel` render `open && shown` (`components/ui/controls.tsx:9`, "keeps its dialogs closed (its state stays)"). Only `MenuRoot` drops its state on hide, and that is for a transient menu. The drawer is a `role="dialog"`, so it now follows the dialog rule. That is a change from round 1's "closes, as MenuRoot", and Nit B below asks for the comment to say so.
* **Focus and Escape.** Escape is only listened for while the drawer is drawn (`:85-86`, removed in cleanup). An Escape on the new tab left the hidden tab's state alone. When the drawer is drawn again, focus goes into it. If the window was widened while the tab was hidden, `on()` runs at once when the drawer is drawn again (`:56`) and closes it. Widening with the drawer open gave `drawers:0` with focus on the home link (B4 holds).
* **Loops and stale state.** None. The render-time `setWasShown` is gone, so nothing sets state during render. The only `setOpen(false)` in an effect is the wide-screen branch, and it fires once. `open` can stay true while the tab is hidden, but a move inside that tab, a close or an unmount all end it. eslint on the file: clean.
* **The flip it fixes.** A quick tap on "Open menu" straight after the page loads now opens the drawer (my probe: `quick tap opens true`). My runs (`run-suites.sh --only`, isolated copies, never :4400): CORP-HIDE-RETAIL **39/39**, UI-3a **27/27**, UI-4b header **30/30**.

### Merge resolutions
* `frame.tsx`: `<UserMenu name=… role=… keys=… onSignOut=… leaving=… />` stays in `controls` (`:330`), next to main's `menu={pageWho ? <AccountMenu me={pageWho} /> : null}` (`:331`). Right.
* `tests/check_demo_link.ts`: the BK-384 line keeps both label forms (3b7561869f). The "fail" line is main's, with the UI-5 intro wording. Right. 987fd9bff9, 7b93cf97a3 and bd13ad38dc merged with no conflicts in this lane's files.

### Test commits: intent kept, none can pass vacuously
* PF-19ms (fa7addb6db): `accountSectionCount` returns ≥1 only for a real entry, read from the side menu or the opened user menu, after a wait for the shell. Unmatched is still read from the side menu at 1440.
* FO-3s5 and PF-4bs3b (32eed2a670): Calendar is counted through the user menu. In PF-4bs3b, `signOutControl` now proves that the user-menu button is there, not the Sign out entry inside it. UI-3a M2 proves "one Sign out" in that menu (passed on my run), so (a)'s intent, signed in at /home with the frame, still holds.
* BK-384 N3 (2b57368389): reads `data-account-section` from the open user menu and requires both `/account` and `/account/availability`. An empty list fails.
* TAB-ROW (ae57ad24d3): S1 and the 390 loop add the user-menu entries to the list and open each one as a person would. `entries.length >= 4` and `bad.length === 0 && entries.length > 0` still guard the loop. In S6 the wait changed to Leads' link, which is the next click, so it still waits for the frame. FILM-FIRM-PAGES: QA-1315 now counts the user menu's entries too, still "once each" (a duplicate fails, as does a missing entry).
* CL-A (d07f28acee): `count() === 1` across the user-menu button or a header Sign out button, so two controls fail. Sign out goes through the menu.
* 98a0175ec8 is records only.

### Findings
**A. Nit: a comment slid onto the wrong import. A symptom, the same class as round 1's Nit 2.** `tests/check_pf19ms_browser.ts:30`: "// ADOPT-13: Connections sits in the settings hub (Messages)" now trails the `shell` import. It belongs on `hubHas` (`:29`). Fix: move it back to `:29`.
**B. Nit: the comment does not say what happens when the tab comes back.** `web/src/modules/platform/menu-drawer.tsx:34-37` explains why the drawer is not closed when its tab hides. It does not say the drawer is drawn again when the person comes back to the tab (unless they went Back), or that this is PF-31's rule for dialogs and panels (`open && shown`, state kept) rather than MenuRoot's. Fix: add one clause, for example "as PF-31's Dialog and Panel: the state stays, so coming back to the tab shows it again".

### Journey test (reviewer role; only the drawer change)
Persona: the Sample firm's Owner on a phone, 390×844.
* J1: tap "Open menu" straight after Home loads. Passed.
* J2: with the drawer open, choose Availability in the user menu. The page scrolls. Passed.
* J3: Back to Home. The drawer is closed. Passed.
* J4: come back through "Open items", then Home. The drawer is shown as it was left, and Escape closes it with focus on "Open menu". Passed.
* J5: widen to 1440 with the drawer open. It closes and focus goes to the home link. Passed.

There were no page errors, and nothing was written, so there was no data underneath to read. Round 1's table stands for everything else. Feedback and state stays 1: J4's drawer agrees with its button. **Journey score: 9½/10, pass.** Not tested: a real screen reader, a real phone, and an intended user walking it unaided (D17 and D20 stay with the founder).

Verdict: Approve a882b9cacf52ef6b42413f95e44d1aecd55294d0
