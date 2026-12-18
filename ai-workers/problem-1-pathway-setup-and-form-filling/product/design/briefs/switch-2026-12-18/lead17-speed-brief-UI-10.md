# Brief UI-10: the tab row opens records only (cloud builder lane C2; Opus 5.5 medium; US$0; Lead 17 speed plan, 18 Dec 12:1x IST)

Area: screens (logic). Film path: P-1107, P-1063 (records-only tabs: cap 12 with LRU, Undo, pin, "+N", Close all from 3), P-1078 (UI-10 builds on #7572, SETTINGS-NO-TAB, its part 1), P-1079 (G6: 24 px close; G11: pin icon and label), P-1052. FILM-1-READY line 23 ("The tab row shows ≤3 tabs on filmed screens").

**Source:** `product/screens/UI-SHELL-POLISH/concept.md` §11.4 (every rule there), §11.5 F11, §13 item 6. Mockups: `design/mockups/tabs-*`.

**Start condition:** #7572 (SETTINGS-NO-TAB, branch `claude/settings-no-tab`) must have merged. It adds `workspace-tabs.ts`, `TAB_CAP = 12` and `tests/check_tab_row.ts`, and it edits `components/workspace.tsx` and `components/frame.tsx`. Check every 10 min, at most 3 h, then report. Branch from origin/main after it merges.

**Files (this lane only):** `web/src/components/workspace.tsx`, `web/src/components/workspace-tabs.ts`, `tests/check_tab_row.ts`, and a new context-menu file if needed. **Never** touch `components/frame.tsx` (lanes D and E), `runtime/cases.tsx` or `case-index.tsx` (UI-9), `modules/platform/*`, or `controls.tsx` (UI-8).

**Duplicate check first:** search open PRs and branches for `workspace.tsx`, `workspace-tabs.ts`, `check_tab_row` and "UI-10". Report an overlap as a "Question for the tech lead" PR comment.

**Do:** one PR, branch `claude/ui-shell-c-ui10-tab-row`. Menu clicks replace the page, and only clients, cases and leads open as tabs, labelled "Client · case number" or "Lead · name". Close with a 24 × 24 px ×, a middle-click or Alt+Shift+W. The right-click menu offers Close, Close others, Close to the right, Close all, Pin tab and Copy link. A visible "Close all" button (28 px high) appears from 3 open tabs. At most 12 tabs: opening a 13th closes the least recently used unpinned tab, with "Undo" in a message. Tabs that do not fit fold into "+N". A pinned tab stays first, with a pin icon (never an emoji). A dot marks unsaved changes, and closing such a tab asks first. Extend `tests/check_tab_row.ts` to cover each rule at 1440 and 390, including that every settings and My account page (Calendar and Email among them) makes no tab. Breaker: yes (logic).

**Rules (every PR):** one row = one PR. Never `gh pr create`: push the branch with `qa/reviews/<branch>.pr-body.md` and the qa PR opener App opens the draft. A fresh reviewer gives `Reviewer: Approve <full head sha>`, then ready-opener. Merge main only on conflict (P-270). Live AI off. US$0. Push after every step (P-557), so the lane can resume on another account after the ~17:30 IST switch. GitHub API budget is shared and was rate-limited at 12:0x IST: read PR state at most every 10 min, prefer `git fetch`, never poll in a loop. Questions go as "Question for the tech lead" PR comments. Paths are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/` unless named. No personal names in files.

**Done when:** CI is green on the head; a reviewer Approve is on the head; the breaker has no open Must; `check_tab_row.ts` passes twice on a fresh isolated copy and fails on main for the new rules; the shots match `tabs-1440` and `tabs-390` side by side; and the Film 1 walk passes. Target: merged Sat 19 18:00 IST. Stop after 3 tries on any step and report to the Lead (current_lead in CURRENT-LEAD.md) with the refused text word for word.

## Added by Lead 20, 18 Dec 16:5x IST (new account)
Item: R1.80

Model: Opus 5.5, effort: medium (P-608, P-788).

**Do it yourself:** use your own tools: git (fetch, commit, push to this lane's branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`. Before any write, `git fetch` and check that no commit on the branch is under 30 minutes old; if one is, another session may own it: stop and report. If a permission is refused, report the text word for word and stop that step.
