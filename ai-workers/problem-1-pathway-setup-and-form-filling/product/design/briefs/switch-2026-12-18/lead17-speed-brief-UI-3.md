# Brief UI-3: Leads in the one shell (3b), then the user menu and collapsible groups (3a) (cloud builder lane F; Opus 5.5 medium; US$0; Lead 17 speed plan, 18 Dec 12:1x IST)

Area: screens (logic). Film path: P-1107, P-1078 (lane A's UI-3, split as concept §8 allows: "can split UI-3a user menu, UI-3b Leads in the shell"), P-1079, P-1052, §11.5 F1 (Leads, Prospects and Bookings open a different shell).

**Source:** `product/screens/UI-SHELL-POLISH/concept.md` §8 row UI-3. Groups collapse by mouse and keyboard (`aria-expanded`) and are remembered. My account entries and Sign out appear only in the user menu (Enter opens it, the arrow keys move, Escape closes it and returns focus). Leads keeps the staff menu. The Owner's menu fits 1440 × 900 with no scroll. Also §12 Q2 (settings: the hub's menu beside the page, the main menu collapsed). Mockups: `design/mockups/home-*`, `leads-*`, `menu-open-*`.

**PR 1, UI-3b (branch `claude/ui-shell-f-ui3b-leads-shell`).** Start after **UI-2 (#7677)** has merged: it edits `nav-config.ts`. Check every 10 min, at most 3 h, then report. Leads, Prospects and Bookings render in the staff shell, not the Sales frame: they keep Cases, Home and the firm's name. Files: `web/src/modules/front-office/sales/sales-frame.tsx`, `web/src/modules/front-office/routes.tsx` and `web/src/modules/platform/nav-config.ts`.

**PR 2, UI-3a (branch `claude/ui-shell-f-ui3a-user-menu`).** Start after **UI-4b (lane E)** has merged: both edit the header in `modules/platform/frame.tsx`. Use the test helpers from UI-SHELL-TESTS (lane D, `tests/lib/`): change only the body of `signOutViaUserMenu`, `openAccountSection` and `readStaffMenu`, plus the tests the helpers did not cover. Files: `modules/platform/frame.tsx`, `modules/platform/account-sections.ts`, `modules/platform/home/release-one-menu.ts`, a new user-menu file, and the helper bodies in `tests/lib/`. Breaker: yes (keyboard, focus, permissions of menu entries).

**Never** touch `components/frame.tsx` (lanes D and E), `leads-page.tsx` or `home-page.tsx` (UI-5), `add-lead-panel.tsx` (UI-8b), `lead-page.tsx` (bug batch BB-I), or `workspace.tsx` (UI-10).

**Duplicate check first:** search open PRs and branches for `sales-frame.tsx`, `account-sections.ts`, "user menu", "UI-3a" and "UI-3b". Report an overlap as a "Question for the tech lead" PR comment.

**Rules (every PR):** one row = one PR. Never `gh pr create`: push the branch with `qa/reviews/<branch>.pr-body.md` and the qa PR opener App opens the draft. A fresh reviewer gives `Reviewer: Approve <full head sha>`, then ready-opener. Merge main only on conflict (P-270). Live AI off. US$0. Push after every step (P-557), so the lane can resume on another account after the ~17:30 IST switch. GitHub API budget is shared and was rate-limited at 12:0x IST: read PR state at most every 10 min, prefer `git fetch`, never poll in a loop. Questions go as "Question for the tech lead" PR comments. Paths are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/` unless named. No personal names in files.

**Done when:** each PR has CI green on its head and a reviewer Approve on its head. PR 1: a browser check shows Leads, Prospects and Bookings with the staff menu and the firm's name (fails on main). PR 2: the keyboard rules pass in a browser check, every listed test is updated through the helpers, and the Owner's menu shows no scroll at 1440 × 900. Both: shots at 1440 and 390 beside the mockups, and the Film 1 walk passing. Target: PR 1 Sat 19 18:00 IST; PR 2 **Sun 20 08:00 IST** (cut-off Sun 14:00). Stop after 3 tries on any step and report to the Lead (current_lead in CURRENT-LEAD.md) with the refused text word for word.

## Added by Lead 20, 18 Dec 16:5x IST (new account)
Item: R1.80

Model: Opus 5.5, effort: medium (P-608, P-788).

**Do it yourself:** use your own tools: git (fetch, commit, push to this lane's branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`. Before any write, `git fetch` and check that no commit on the branch is under 30 minutes old; if one is, another session may own it: stop and report. If a permission is refused, report the text word for word and stop that step.

Duplicate check: the lane runs the search in "Duplicate check first" above before building, and writes its result here in the PR body.
