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

## Fresh reviewer: the branch's own difference (c067be02fc → 1e412702d6)
Head reviewed: `1e412702d63f28de2417e3b64b875c5e022ab3ea`. This reviewer had no earlier round on this PR (REVIEW.md §6, fresh reviewer). Scope: only this branch's own difference, `git diff c067be02fc79fb663ada8a96af9aa428c3242b84 HEAD`. c067be02fc is origin/main merged with UI-10 (the tab row, #7779) at 9520afcb27, so UI-4b's (#7786) and UI-10's own code is left out; they are reviewed elsewhere. Earlier rounds were read for context only, and the whole own difference was judged afresh. This is not a risky PR under REVIEW §5: no money, permissions, schema, CI or merge rules. It changes 5 web files in `modules/platform/`, plus tests and records.

**Summary: 0 Important, 3 Nit, 0 Pre-existing.**

### What was checked, and what held
* **`menu-drawer.tsx:49-70`: the drawer is drawn only while its tab is shown.** `drawn = open && shown` is what the hook returns as `open`, so the button (`aria-expanded`, its words), the panel and both effects all read the same value. When a tab hides, the effect cleanup (`:107`) gives back `overflow` and `inert`. UI-4b's rules are kept:
  * A same-page replace is not a move (`:37-42`).
  * A link click in the drawer closes it (`:115`).
  * A plain click on a header link closes it (`:100-101`, removed in cleanup). This also covers the page already shown, which the router makes a replace.
  * Radix's menu handles Escape in the capture phase and calls `preventDefault` first, so an Escape that closes the user menu over the open drawer leaves the drawer open (`:96` checks `defaultPrevented`).
* **`frame.tsx`: one user menu, Sign out at every width, no My account entries in the side menu or drawer.**
  * `<UserMenu …/>` appears once, in `controls` (`:330`), and `Frame` draws `controls` once (`components/frame.tsx:226`).
  * The account group is filtered out of `navSections` (`:171`). No Work entry carries the `account` group (`release-one-menu.ts`), so nothing is dropped from both menus.
  * The button is at least 44 × 44 px at every width (`user-menu.tsx:476`).
* **`tests/lib/shell.cjs:91-104`: the `openAccountSection` retry.** It is bounded: at most 3 clicks, the first two with 10 s each and the last with the caller's timeout. Each reopen goes through `openUserMenu`, which is idempotent.
  * It cannot hide a lasting defect. If the entry never takes a click, the third try throws the real error. `inUserMenu` has already proved the entry is in the menu, so the retry never covers a missing entry.
  * What it does absorb is a menu closed by the page that is mounting from the last click. Under UI-10 a menu click mounts a fresh view tab with its own header. That is a real but brief glitch, and a person would simply open the menu again. Nit 3 asks for it to be visible when it happens.
* **`check_tab_row.ts` (UI-10's tab row) adaptations: they still test what they claim.**
  * R1: the side menu's and the user menu's entries are merged and each user-menu entry is opened from Home as a person would (`:169-176`). They count toward `all`, and the same `bad.length === 0` and `>= 12` guards apply.
  * R2: the Ctrl-click on Calendar goes through `openAccountSection` with the modifier, so the click still carries Ctrl.
  * P1 at 390: each user-menu entry is opened with the drawer closed. `entries` still has to include Calendar and Email.
* **`check_ui1b_crumbs_browser.ts:231-236`: the check got stricter, not weaker.** The page's top is now measured from the lower of the header and a shown tab row, and it must be no more than 24 px below it (that limit is new). An empty strip (`height 0`) is ignored.
* **Other checks.** The other checks that now go through the user menu (PF-6a DW8, CL-A, QA-1302, PF-4br W7 and W10, FO-3s5, FO-3v, PF-19ms, PF-18s, BK-384, QA-1315, CORP-NAV and QA-1331) keep their intent. None can pass with an empty list. CORP-NAV now *requires* that Tab lands on the Corporate group's toggle first (`toggleFirst &&`).
* **Static runs on this head.** eslint on the 5 web files and `shell.cjs`: clean. `typecheck.mjs`: web 0 errors, api 15 known, PASS. `check_ui3a_user_menu_rules.ts`: 19/19.

### Findings
1. **Nit: a comment broken in the middle of a word (garbled comment).** At `tests/check_adopt05_nav_shell_browser.ts:110` the UI-3a note was pasted inside "BASICS-SWEEP-ROLES". The comment now reads "// BASIC; UI-3a: … M2)S-SWEEP-ROLES R-1 …". Fix: `// BASICS-SWEEP-ROLES R-1: a keyed entry only for its key's holders; UI-3a: My account's entries are in the user menu, not the side menu (check_ui3a_user_menu_browser M2)`.
2. **Nit: comments describe the header as it was before UI-3a (stale comment).** `web/src/modules/platform/frame.tsx:326` says "the bell, the name and Sign out stay". `:328-329` describes QA-1331's wrapper ("the name sits above Sign out … the wrapper is display: contents"), but that wrapper was removed. Fix: one line, for example "the bell and the user menu (the avatar; name and role beside it from 1024 px; Sign out inside) stay", and drop the QA-1331 wrapper text.
3. **Nit: the retry is silent (flake hidden from the log).** If the user menu closes under the click at `tests/lib/shell.cjs:100-103`, the helper reopens it and the run looks clean. If that started to happen on every page change, which a person would feel, no check would show it. Fix: print one line per retry, for example `console.log(\`note  openAccountSection: reopened the user menu for ${path} (try ${i + 2})\`)`. Then a rising count shows up in CI logs. The retry and its limit stay as they are.

### Journey test (reviewer role)
I ran an isolated copy on :4448 (screens' ports; `AI_LIVE=off PLATFORM_IDENTITY=local`, the web build matching this head's `web/src`), at US$0, and stopped it afterwards. :4400 was never used. Persona: the Sample firm's Owner. Script: `/tmp/claude-0/s/055750421295/scratchpad/journey-ui3a.cjs`. There were no page or console errors. Nothing was written, so there was no data underneath to read.
* **J1 (1440, mouse): avatar, then Calendar.** The menu shows the four groups in the concept's order, and the side menu has 0 My account links. Calendar opens with no new tab, and the menu is closed afterwards. It took 432 ms. Passed.
* **J2 (1440, keyboard): Sign out.** 7 Tabs reach the user-menu button. Enter opens the menu, End moves to "Sign out", and Enter goes to the front door `/`. Passed.
* **J3 (390): the drawer.** A tap on "Open menu" straight after Home loads opens it. It has no My account entry, and Corporate starts closed. The header's home link, pressed on Home, closes it. Passed.
* **J4 (390): drawer open, then Availability from the user menu.** Sign out is inside the screen (127 to 373 of 390). The new page scrolls (scrollY 500), with no lock left and no drawer drawn. Passed.
* **J5 (390): Back.** It returns to Home with the drawer closed and the button reading closed. Passed.
* **J6 (1024 and 320): the user-menu button.** It is whole and at least 44 px. There is no sideways scroll, and Sign out is visible once the menu opens. Passed.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2, J4 |
| Next step obvious | 1 | the name and role on the button from 1024 px; the avatar below |
| Plain words | 1 | group names; "Sign out", "Signing out…" |
| Feedback and state | 1 | `aria-expanded` on both buttons agrees with what is drawn (J3, J5) |
| Correct data | 1 | entries = `userMenuGroups(keys)` (UI-3a M2), and the rules check 19/19 |
| Error recovery | 1 | Back and the hidden tab leave no lock (J4, J5) |
| Accessibility and sizes | 1 | keyboard path (J2); 44 px at 320 to 1440; axe is covered by the UI-3a suite (M5) |
| Speed | 1 | 432 ms for an entry; Sign out under 100 ms to the door |
| Visual quality | 1 | no sideways scroll at 320, 390, 1024 and 1440 |
| Trust and sources | 1 | no AI on these screens; Sample data |

**Journey score: 10/10, pass.** Not tested: a real screen reader, a real phone, and an intended user walking it unaided (D17 and D20 stay with the founder). I did not run axe myself; the suite's M5 covers it.

### Questions (left out, for the Lead's rows)
* `DEFAULT_OPEN.reports` (`user-menu-groups.ts:424`): there is no Reports group in `NAV_GROUPS`, because Reports sits in Work. So "Reports starts closed" (concept §2.1) has no effect today. Whether Reports should become its own group is a concept question, not a bug in this PR.
* The earlier rounds' open items stay where they were put: break m1, m2 and m4, and one fold state shared by the drawer and the side column.

Fresh reviewer: Approve 1e412702d63f28de2417e3b64b875c5e022ab3ea

## Fresh reviewer: the branch's own difference (a745b5397e → fefd382200)
Head reviewed: `fefd3822007ee9de620f2c2da141cfce32e7f634`. This reviewer had no earlier round on this PR (REVIEW.md §6, fresh reviewer). Scope: `git diff a745b5397ed4b3d826c2deed225c6605060475ca HEAD`. a745b5397e is #7779's head (UI-10, the tab row), and it already includes main; UI-10 is reviewed elsewhere. I judged the whole own difference afresh. Since 1e412702d6, the only code changes are the three nit fixes (13fc45dc3d). The merge of a745b5397e brought only a qa stress check and its README line, and neither is in this difference. This is not a risky PR under REVIEW §5: no money, permissions, schema, CI or merge rules.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

### What was checked, and what held
* **All three nits from the last round are fixed (13fc45dc3d).**
  * `check_adopt05_nav_shell_browser.ts:110`: the comment reads whole: "BASICS-SWEEP-ROLES R-1 …; UI-3a: …".
  * `frame.tsx:326`: the comment now says "the bell and the user menu stay", and the QA-1331 wrapper text is gone (`:329`).
  * `shell.cjs:98`: each reopen prints one `shell: the user menu closed before <path> was chosen; opened again (n)` line. The retry is still capped at 3 clicks, and the third throws the real error.
* **frame.tsx and menu-drawer.tsx after the #7779 merge.**
  * There is exactly one `<UserMenu>`, at `frame.tsx:329`, inside `controls`.
  * The account group is filtered out of `sections` (`:171`), so neither the side column nor the drawer (`small`) lists My account.
  * In `menu-drawer.tsx:49-51`, `drawn = open && shown`, and the hook returns that as `open` (`:70`). So the button, the panel and both effects read the same value.
  * UI-4b's drawer rules are kept:
    * A same-page replace is not a move (`:37-42`).
    * A link click in the drawer closes it (`:115`).
    * A plain click on a header link closes it, and cleanup removes that listener (`:100-101`, `:107`).
    * Escape that a menu has already handled (`defaultPrevented`) leaves the drawer open (`:96`).
    * The wide-width close with focus going to the home link is kept (`:57-63`).
  * The user menu is drawn into `[data-workspace]`, not into `header`, so a click on a user-menu entry does not trip the header-link listener. The move then closes the drawer, or hides its tab.
* **check_tab_row.ts still reaches My account through the user menu.**
  * R1 (`:141-147`) reads the entries from the open user menu and merges them with the side menu's. It opens each one from Home through `shell.openAccountSection` (`:158-164`), adds them to `all` (`:165`), and keeps the same guards: `bad.length === 0` and `>= 12`.
  * R1's Email after a reload and R2's Ctrl-click on Calendar (`:168`, `:187`) go through the user menu. The modifier reaches the click.
  * P1 at 390 (`:479-490`) closes the drawer and opens each user-menu entry from the user menu. Settings entries still go through the drawer.
* **Static runs on this head.**
  * eslint on the 5 web files, `shell.cjs` and `check_tab_row.ts`: clean.
  * `typecheck.mjs`: web has 0 errors and api has 15 known errors; result PASS.
  * `check_ui3a_user_menu_rules.ts`: 19/19.

### Findings
1. **Nit: one selector written in two places (duplicated constant).** At `tests/lib/shell.cjs:23`, `SEL.menuButton` went from `MENU_BUTTON` (declared at `:20`) back to a literal. `SEL.userMenuButton` and `SEL.userMenu` repeat `USER_MENU_BUTTON` and `USER_MENU` (`:29-30`). If someone renames the attribute and edits only one copy, a check reading `shell.SEL.userMenu` (for example `check_tab_row.ts:144`) would look for a menu the helpers no longer open. Fix: move `USER_MENU_BUTTON` and `USER_MENU` above `SEL`, and use the three constants inside it.

### Journey test (reviewer role)
I ran an isolated copy on :4448 (the screens lane's ports; `AI_LIVE=off PLATFORM_IDENTITY=local`) at US$0, and stopped it afterwards. The web build was newer than every `web/src` file, and those match this head (since 1e412702d6 only a comment changed). :4400 was never used. Persona: the Sample firm's Owner. The script is `/tmp/claude-0/s/055750421295/scratchpad/journey-ui3a.cjs`, rerun on this head. There were no page or console errors. Nothing was written, so there was no data underneath to read.
* **J1 (1440):** avatar, then Calendar. The menu shows the four groups in the concept's order, and the side menu has 0 My account links. Calendar opens with no new tab, and the menu is closed afterwards. It took 447 ms. Passed.
* **J2 (1440, keyboard):** 7 Tabs reach the user-menu button. Enter opens the menu, End moves to Sign out, and Enter goes to `/` in 41 ms. Passed.
* **J3 (390):** a tap on "Open menu" straight after Home loads opens the drawer. It has no My account entry, and Corporate starts closed. The home link closes it. Passed.
* **J4 (390):** with the drawer open, choose Availability from the user menu. Sign out is inside the screen (127 to 373 of 390). The new page scrolls (scrollY 500), with no lock left and no drawer drawn. Passed.
* **J5 (390):** Back returns to Home with the drawer closed and the button reading `aria-expanded=false`. Passed.
* **J6 (1024 and 320):** the button is whole and 44 px high (44 × 44 at 320). There is no sideways scroll, and Sign out is visible once the menu opens. Passed.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2, J4 |
| Next step obvious | 1 | the name and role on the button from 1024 px |
| Plain words | 1 | group names; "Sign out" |
| Feedback and state | 1 | `aria-expanded` agrees with what is drawn (J3, J5) |
| Correct data | 1 | entries = `userMenuGroups(keys)`; rules check 19/19 |
| Error recovery | 1 | Back and the hidden tab leave no lock (J4, J5) |
| Accessibility and sizes | 1 | keyboard path (J2); 44 px from 320 to 1440; axe is in the UI-3a suite (M5) |
| Speed | 1 | 447 ms for an entry; 41 ms for Sign out |
| Visual quality | 1 | no sideways scroll at 320, 390, 1024 and 1440 |
| Trust and sources | 1 | no AI here; Sample data |

**Journey score: 10/10, pass.** Not tested: a real screen reader, a real phone, and an intended user walking it unaided (D17 and D20 stay with the founder). I did not run axe myself; the suite's M5 covers it.

### Questions (left out, for the Lead's rows)
* These stand as raised before: `DEFAULT_OPEN.reports` has no group to act on (`user-menu-groups.ts:41`); break m1, m2 and m4; and one fold state shared by the drawer and the side column.

Fresh reviewer: Approve fefd3822007ee9de620f2c2da141cfce32e7f634

## Fresh reviewer: diff only, a push after Approve (fefd382200 → 2439725eaa)
Scope: `git diff fefd3822007ee9de620f2c2da141cfce32e7f634..2439725eaa778fda91081dceaa3563a4ac83bb99` only (P-277, P-293). It changes three test files plus records. No `web/src` or `api` file changed, so the journey score above (10/10, on fefd382200) still covers the screen.

### Summary
0 Important, 0 Nit, 0 Pre-existing. The earlier Nit 1 (SEL repeated its constants) is fixed.

### What I checked
* **`tests/check_fo6ds_r154_browser.ts:239-242`: scroll to the top before each axe run (375, 1024, 1440). This fixes the root cause, so it is fair.**
  * The keyboard step at `:231-233` focuses "Signed copy", which scrolls the page. After the resize, "Log a call" sat partly under the sticky header, and the user-menu button now draws there. axe's target-size "obscured" counts any focusable element on top of a target, so a sticky header with a button in it will always overlap scrolled content.
  * The rule calls a fully hidden focused control an app fault. That does not apply here, for three reasons:
    * the overlapped control was not focused;
    * it was only partly covered;
    * `web/src/styles/index.css:24` (`scroll-padding-top` on html and main) keeps a control scrolled to by focus below the header. So "Evidence", which Tab reaches, is not under it, as the builder measured.
  * The scroll gives axe the same starting point on each loop. That matches the AG9-REQUEST precedent at `check_c617_stages_browser.ts:90-93`, which also fixed an axe "obscured" result that came from scroll state. The checks of sideways scroll and the 44 px height before it are unchanged.
* **`tests/check_fo4c_corporate_browser.ts:155,159`: C5 still tests the same thing.**
  * `[data-pipeline-switch]` is the Pipeline switch's own `role="group"` (`pipeline-page.tsx:214`), so the click and the `aria-pressed` read land on the same button as before.
  * `frame.tsx:180-197`: only Work's header is a link with a chevron button ("Work entries"). Corporate's header is a full button named "Corporate", which explains the strict-mode failure.
* **`tests/lib/shell.cjs:19-26`:** `SEL` now uses `MENU_BUTTON`, `USER_MENU_BUTTON` and `USER_MENU`, declared above it. The values are the same, and the old declarations at the former `:31-32` are gone with no duplicates left.

### Other checks that could hit the same clash (searched, none found)
The new side-menu buttons are named "Work entries", "Clients and cases", "Corporate" and "Firm". My account is no longer in the side menu (`frame.tsx:170`), and the user-menu group names are `DropdownMenu.Label`s, not buttons (`user-menu.tsx:44`). I searched `studio/tests` (including `tests/journeys`, `tests/qa` and `tests/runtime`) for unscoped `getByRole("button", { name: … })` and `getByText` that use these names, as strings or regexes, exact or not:
* `check_corp_filters_browser.ts:272`: an unscoped `getByRole("button", { name: "Corporate" }).count() === 0`. It runs on the plan without corporate, where the Corporate group has no entries and is left out (`nav-config.ts:61`). The count stays 0, so it is safe. If that plan ever gains a corporate entry, scope it to `[data-kind-filter]`. Not a finding.
* The kind filter's "Corporate" reads in the same file are already scoped (`:155-156`, `:165`, `:211`).
* `j_26.ts:94` and `check_fo4w_web_form_settings_browser.ts:178` scope by `navigation "Firm"` and then a link, so the new button does not match.
* `qa/walk_after_merge_1218.ts:59,73` (`/menu|account/i`, `.first()`) and `qa/check_qa383_screen.cjs:54` (button texts that contain a line break) are QA walks with no strict-mode exposure. The group buttons hold one line of text.

### Runs on this head (2439725eaa)
* eslint on the three test files: clean.
* `typecheck.mjs`: web has 0 errors and api has 15 known errors; result PASS.
* `run-suites.sh --only`:
  * `check_fo4c_corporate_browser.ts`: 24/24 PASS.
  * `check_fo6ds_r154_browser.ts`: 43/43 PASS.
  * Logs are in `/tmp/claude-0/s/055750421295/scratchpad/suites-r3`. :4400 was never used.

### Journey test
Not rerun: no screen code changed since fefd382200. **Journey score: 10/10, pass** (carried over from the round above).

**Verdict: Approve**

Fresh reviewer: Approve 2439725eaa778fda91081dceaa3563a4ac83bb99

## Round: fresh reviewer, diff only, 2439725eaa..5ae8768a29 (HEAD 2de20a7743 merges main 45416b3440)

**1 Important, 0 Nit, 0 Pre-existing**

Scope: `git diff 2439725eaa 5ae8768a29 -- …/studio/web/src/modules/platform/frame.tsx`, the only app change. The rest of the merge is main and is reviewed elsewhere.

### Findings
1. **Important: layout regression (symptom fix).** At `studio/web/src/modules/platform/frame.tsx:200`, the nav grid is `grid-cols-[max-content_max-content_1fr]`. That puts the chevron (`NavGroupToggle chevronOnly`) in a column only as wide as the button, so its `ml-auto` (`nav-group-toggle.tsx:35`) has no free space to absorb. The chevron moves from the right edge of the side menu to just beside "Work", out of line with the chevrons of the other groups (Clients and cases, Corporate, Firm), which stay on the right. Measured on an isolated copy (:4791, `/cases`), comparing the new layout with the old `flex items-center gap-1` wrapper rebuilt in the DOM. Boxes are x,y,w,h:
   * At 1440 and 1024: the chevron moves from 203,97,32,32 to 68,97,32,32.
   * At 375 (drawer): the chevron moves from 255,242 to 68,242.
   * The Work link (12,97,52,32) and the first list entry (12,133,223,36; at 375, 12,278,275,36) do not move.
   * **Failure scenario:** a user at any width sees Work's chevron in the middle of the row, not in the right-hand column where every other group's chevron sits. This breaks the ruling that "nothing shifts".
   * **Fix:** use `grid-cols-[max-content_1fr]` on the nav, and `col-span-full` (or `col-span-2`) on the list in place of `col-span-3`. I checked this in the DOM: with only the template changed to `max-content 1fr`, the chevron goes back to the right edge (x 199). The 4 px left over comes from the third column that `col-span-3` creates, which `col-span-full` removes.

### The tech lead's ruling, checked
* Link name: the first element is `A` with the name "Work". That matches what `check_demo_ready_nav.ts` reads via `firstElementChild`. Pass.
* Chevron: `aria-label="Work entries"`, `aria-expanded` changes true to false when pressed, and `aria-controls` points to the list's id. Pass.
* Target size: the link is 52x32 and the chevron is 32x32, both at least 24 px. Pass.
* Keyboard: the link is a native link. With the chevron focused, Enter collapses the list (aria-expanded goes true to false). Pass.
* No shift at 1440, 1024 and 375: **fail for the chevron** (finding 1). The link and the first entry do not move.
* `hidden` list inside the grid: when collapsed, the computed display is `none` and the box is 0x0, and the nav shrinks to 32 px high. Tailwind 4's preflight `[hidden]` rule is `!important`, so it beats `.flex`. Pass.
* eslint `frame.tsx`: clean. The isolated copy ui3arev was stopped afterwards. :4400 was never used.

### Journey test
Not rerun as a full journey, because this diff touches only the side-menu header row. I reran the parts of the Work group a journey depends on: the link, the chevron by keyboard, collapse and expand, at 3 widths. All work, and only the chevron's position is wrong. **Journey score: 8/10.** The 2 points are lost to the misplaced chevron, which is visible on every staff page.

**Verdict: Block.** To fix: finding 1.

## Round: fresh reviewer, diff only, 2de20a7743..f4cbe5d3a9

**0 Important, 0 Nit, 0 Pre-existing**

Scope: `git show --stat f4cbe5d3a9` lists 2 files, `frame.tsx` (2 lines changed) and this record. No other app code changed since the blocked round.

### Earlier Important, checked
1. **Fixed, and the fix addresses the root cause.** `studio/web/src/modules/platform/frame.tsx:200` now sets the nav to `grid grid-cols-[max-content_1fr] items-center gap-x-1`.
   * The head has 2 grid items: `headLink` (a single `NavLink`, `frame.tsx:181`) in the `max-content` column, and `NavGroupToggle chevronOnly` in the `1fr` column.
   * In a grid, `ml-auto` (`nav-group-toggle.tsx:35`) absorbs the free space in the item's cell. That sets the chevron at the right edge of the 1fr cell, which is the row's right edge. This matches the old flex layout.
   * At `frame.tsx:201`, the list is `col-span-full`, which is `grid-column: 1 / -1`. It spans every explicit column and creates no implicit third track. That removes the 4 px the predecessor traced to `col-span-3`.
   * The builder's measurements match the pre-change values: chevron at 203,97 (1440 and 1024) and 255,242 (375, drawer); link at 12,97, 52x32; first entry at 12,133 and 12,278.
   * I judged this from the code only. No copy was started and no suites were run, because the builder is using Postgres 54329. :4400 was never used.
2. **Unchanged behaviour.** The `hidden` list still collapses to `display: none` under Tailwind 4's `!important` `[hidden]` rule. The chevron's names, ARIA attributes and keyboard behaviour are untouched.

### Journey test
Not rerun, because only the grid template and the list's column span changed. The 2 points the last round deducted were for the misplaced chevron, and the code plus the builder's measurements show it is back in place. **Journey score: 10/10, pass.**

**Verdict: Approve**

Fresh reviewer: Approve f4cbe5d3a9ab4395a19013df881a71c21519cf5b
