# Brief UI-1b: test helpers first, then crumbs into the page header (cloud builder lane D; Opus 5.5 medium; US$0; Lead 17 speed plan, 18 Dec 12:1x IST)

Area: tests, then screens (logic). Film path: P-1107, P-1078 (lane A order; this lane takes UI-1b so it can start before lane A's chain reaches it), P-1079, P-1052; concept §9 Q3 (crumbs 12 px above the title; amend `design/TEAM-PATTERNS.md` B1 in the same PR).

**Source:** `product/screens/UI-SHELL-POLISH/concept.md` §8 rows UI-1b and UI-3 (one shared helper `signOutViaUserMenu`), §13 G8 (crumbs list parents only; none on top-level pages; Carbon breadcrumb [C3]).

**PR 1, UI-SHELL-TESTS (tests only; start now from origin/main; branch `claude/ui-shell-tests-helpers`).** Add helpers in `tests/lib/`: `signOutViaUserMenu`, `openAccountSection`, `readStaffMenu` and `readCrumbs`/`goBack`. Each is implemented against **today's** UI, so the suite stays green on main. Convert every test that reads `Sign out`, `data-account-section`, `data-staff-menu` or `data-where`/`data-where-back` to call them: `git grep -lE 'Sign out|data-account-section|data-staff-menu|data-where' -- tests` found 78 files on main at 11:55 IST. **Leave out** the files open PRs edit, and list them in the PR body: `check_bk3_client_browser.cjs`, `check_bk3_links_browser.cjs` and `check_stray_signin_gate_browser.ts` (edited by #7679), plus any file your duplicate check finds. No app file changes. No breaker.

**PR 2, UI-1b (branch `claude/ui-shell-d-ui1b-crumbs`).** Start only after #7631 (UI-1a), #7572 (SETTINGS-NO-TAB) and #7630 (STRAY-PICKER-SESSION) have merged: all three edit `components/frame.tsx`. Check every 10 min, at most 3 h, then report. Move the where-line into `PageScaffold`: crumbs (parents only) and Back go above the title, and the where-line is gone. Change only the bodies of `readCrumbs` and `goBack` in `tests/lib/`, plus the tests the helpers could not cover. Amend TEAM-PATTERNS B1.

**Files (this lane only):** `tests/lib/` (new helper files) and the converted test files (PR 1); `web/src/components/frame.tsx` (`WhereLine`, `useWhere`, `PageScaffold` crumbs only) and `design/TEAM-PATTERNS.md` (PR 2). **Never** touch `modules/platform/frame.tsx` or `nav-config.ts` (lanes A, E, F), the header part of `components/frame.tsx` (UI-4b, which comes after you), `workspace.tsx` (UI-10), or the page files (UI-5, UI-7).

**Duplicate check first:** search open PRs and branches for `signOutViaUserMenu`, "UI-1b", "WhereLine" and `tests/lib`. Report an overlap as a "Question for the tech lead" PR comment.

**Rules (every PR):** one row = one PR. Never `gh pr create`: push the branch with `qa/reviews/<branch>.pr-body.md` and the qa PR opener App opens the draft. A fresh reviewer gives `Reviewer: Approve <full head sha>`, then ready-opener. Merge main only on conflict (P-270). Live AI off. US$0. Push after every step (P-557), so the lane can resume on another account after the ~17:30 IST switch. GitHub API budget is shared and was rate-limited at 12:0x IST: read PR state at most every 10 min, prefer `git fetch`, never poll in a loop. Questions go as "Question for the tech lead" PR comments. Paths are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/` unless named. No personal names in files.

**Done when:** PR 1: CI green on its head with **no test weakened** (each converted test asserts what it asserted before; the reviewer checks this), and a reviewer Approve on the head. PR 2: CI green, a reviewer Approve on the head, shots of Home, a client page and a case page at 1440 and 390 showing the crumbs, the axe journey, and the Film 1 walk passing. Target: PR 1 merged Sat 19 06:00 IST, PR 2 Sat 19 12:00 IST. Stop after 3 tries on any step and report to the Lead (current_lead in CURRENT-LEAD.md) with the refused text word for word.

## Added by Lead 20, 18 Dec 16:5x IST (new account)
Item: R1.80

Model: Opus 5.5, effort: medium (P-608, P-788).

**Do it yourself:** use your own tools: git (fetch, commit, push to this lane's branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`. Before any write, `git fetch` and check that no commit on the branch is under 30 minutes old; if one is, another session may own it: stop and report. If a permission is refused, report the text word for word and stop that step.
